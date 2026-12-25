// nav-wright's own page: every hull, every view, every prop as a plain
// control, fed by colregs-engine directly. Imports ../src, not dist.
// The 3D model is the primary view; the silhouette and the 2D views are
// one click away, and every view is in the grid below.

import { StrictMode, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { formatLook, lookProps } from './copyProps.js';
import {
  decodeUrlState,
  encodeUrlState,
  FLASH_ON_BOUNDS,
  MAX_HEEL,
  MIN_K,
  type UrlState,
} from './urlState.js';
import { K_PRESCRIBED, visibilityNm } from '../src/sectorProfile.js';
import { lightElevation, verticalIntensity, verticalSectorFor } from '../src/verticalSector.js';
import { filamentDivisions, filamentShare, MAX_FILAMENT_BLEED } from '../src/filament.js';
import { isSidelight, MAX_SCREEN_SKEW, SALT_DIM, TIRED_DIM } from '../src/defects.js';
import { MAX_BLOOM, MAX_EXPOSURE } from '../src/exposure.js';
import { MAX_REFLECTION_BLEND, MAX_STREAK } from '../src/reflection.js';
import { evaluateSignals } from 'colregs-engine';
import type { DisplayEvaluation, FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import type { PlacedLight, PlacedShape, SectorProfile, ShapesData } from '../src/index.js';
import geometryJson from 'colregs/data/geometry.json' with { type: 'json' };
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import shapesJson from 'colregs/data/shapes.json' with { type: 'json' };
import {
  BearingView,
  declaredFlashRate,
  lightRangesFor,
  PlanView,
  ProfileView,
  allHulls,
  bearingLabel,
  defaultSceneLabels,
  placeLights,
  placeShapes,
  selectHull,
  wrapDegrees,
} from '../src/index.js';
import {
  BearingModelView,
  ModelView,
  SILHOUETTE_VARIANTS,
  WRAP_TILT,
  defaultModelLabels,
  thetaFor,
  viewerAt,
} from '../src/model.js';
import type { SilhouetteVariant } from '../src/model.js';
import '../src/style.css';
import './playground.css';
import { hullFacts } from './hullFacts.js';
import type { HullKey } from './hullFacts.js';
import {
  UNLAWFUL_DISPLAYS,
  applyUnlawful,
  changesDisplay,
  unlawfulDisplay,
  unlawfulDisplayIds,
} from './unlawfulDisplays.js';

const lightsData = lightsJson as unknown as LightsData;
const geometryData = geometryJson as unknown as GeometryData;
const shapesData = shapesJson as unknown as ShapesData;

const hullKeys = Object.keys(allHulls) as HullKey[];

// Every .glb the package ships, by file name.
const modelUrls = import.meta.glob<string>('../models/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
});
const models = Object.fromEntries(
  Object.entries(modelUrls).map(([path, url]) => [path.split('/').pop()!, url]),
);
const modelNames = Object.keys(models).sort();

function defaultModel(hullId: string): string {
  const loft = `loft-${hullId}.glb`;
  return loft in models ? loft : '3dbenchy-lowpoly.glb';
}

const PROPULSIONS = ['propulsion:power', 'propulsion:sail', 'propulsion:oars'];
const ACTIVITIES = [
  'activity:none',
  'activity:fishing',
  'activity:trawling',
  'activity:towing',
  'activity:pushing',
  'activity:being_towed',
  'activity:nuc',
  'activity:ram',
  'activity:ram_underwater',
  'activity:cbd',
  'activity:mine',
  'activity:pilot',
  'activity:diving',
];
const POSITIONS = ['position:underway', 'position:anchored', 'position:aground', 'position:moored'];

// The primary pane: which view, and for the silhouette which variant (or all
// three side by side). Both live in the URL, with theta, so a link opens the
// same picture: ?view=silhouette&variant=soft&theta=90.
const VIEWS = {
  '3d': '3D model',
  silhouette: 'Silhouette',
  profile: 'Profile (2D)',
  bearing: 'Bearing (2D)',
} as const;
type ViewKey = keyof typeof VIEWS;
const VARIANTS = ['all', ...SILHOUETTE_VARIANTS] as const;
type VariantKey = (typeof VARIANTS)[number];
const VARIANT_LABELS: Record<VariantKey, string> = {
  all: 'All three',
  mesh: 'A: mesh',
  block: 'B: spec block',
  soft: 'C: soft',
};

const query = new URLSearchParams(location.search);
const initial = decodeUrlState(location.search, {
  views: Object.keys(VIEWS),
  variants: VARIANTS,
  unlawful: unlawfulDisplayIds,
});
const initialView = initial.view as ViewKey;
const initialVariant = initial.variant as VariantKey;

/** Her heading's swing in a seaway, degrees: two sines a little out of step,
 *  so it never settles into a metronome. */
function useYaw(on: boolean, amplitude: number, periodS: number): number {
  const [yaw, setYaw] = useState(0);
  useEffect(() => {
    if (!on) {
      setYaw(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const w = (2 * Math.PI) / periodS;
      setYaw(amplitude * (0.75 * Math.sin(w * t) + 0.25 * Math.sin(1.618 * w * t + 1)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [on, amplitude, periodS]);
  return yaw;
}

/** Keep every control in the address bar, leaving other keys (yaw, compare)
 * alone. Debounced: theta changes on every degree of a drag. */
function useUrlState(state: UrlState) {
  useEffect(() => {
    const t = setTimeout(() => {
      const search = encodeUrlState(state, location.search);
      try {
        history.replaceState(null, '', search ? `?${search}` : location.pathname);
      } catch {
        // a browser rate-limiting replaceState: the next change catches up
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, Object.values(state));
}

/** What the vertical sector does here and now: the §10 paragraph her facts
 *  call for, the viewer's elevation from her lights, and what it reads. */
function verticalReadout(
  on: boolean,
  facts: FactRecord,
  theta: number,
  tilt: number,
  heel: number,
): string {
  const entry = verticalSectorFor(facts);
  if (!entry) return 'no §10 paragraph for these facts';
  const bands = entry.bands
    .map((b) => `${Math.round(b.min_fraction * 100)}% to ±${b.within_deg}°`)
    .join(', ');
  const e = lightElevation(theta, tilt, heel);
  const pct = Math.round(verticalIntensity(e, entry) * 100);
  const reads = on ? `reads ${pct}%` : `off, so 100% (on, ${pct}%)`;
  return `${entry.cite.replace('AnxI.', 'Annex I §')}: ${bands}. Seen ${e.toFixed(1)}° off her lights' plane: ${reads}. Figures hand-typed until colregs#228 reaches nav-wright.`;
}

/** K as a visibility in nautical miles, for the slider's label. */
function visibilityLabel(k: number): string {
  const v = visibilityNm(k);
  return Number.isFinite(v) ? `${v < 10 ? v.toFixed(1) : Math.round(v)} nm` : 'clear';
}

/** What the filament bleed does here and now: each combined lantern's
 *  colours and the share of the filament each shows from `theta`. */
function bleedReadout(placed: PlacedLight[], theta: number, bleed: number): string {
  const divisions = filamentDivisions(placed);
  if (divisions.size === 0) return 'No combined lantern (a tricolour, Rule 25(b)) on this line.';
  if (bleed === 0) return 'Off: the colours cut at each division.';
  const near = placed.filter(
    (l) => filamentShare(divisions.get(l.key), theta, bleed) !== undefined,
  );
  if (near.length === 0)
    return `Seen from ${theta}°, no division within ±${bleed / 2}°: one colour, as without bleed.`;
  const shares = near
    .map(
      (l) => `${l.color} ${Math.round(filamentShare(divisions.get(l.key), theta, bleed)! * 100)}%`,
    )
    .join(', ');
  return `Seen from ${theta}°, the filament shows ${shares}.`;
}

/** What the defect knobs do to this line's lights. */
function defectReadout(
  placed: PlacedLight[],
  screenSkew: number,
  saltedLens: number,
  tiredBulb: number,
): string {
  const parts: string[] = [];
  const own = (id: string) => placed.some((l) => l.lightId === id && !l.combined);
  if (screenSkew > 0)
    parts.push(
      own('light:sidelight_starboard')
        ? `green shows ${screenSkew}° across the bow, to port`
        : 'no starboard sidelight in its own lantern to skew',
    );
  if (screenSkew < 0)
    parts.push(
      own('light:sidelight_port')
        ? `red shows ${-screenSkew}° across the bow, to starboard`
        : 'no port sidelight in its own lantern to skew',
    );
  if (saltedLens > 0)
    parts.push(
      placed.some(isSidelight)
        ? `sidelights at ${Math.round((1 - SALT_DIM * saltedLens) * 100)}%, halo spread`
        : 'no sidelight to salt',
    );
  if (tiredBulb > 0)
    parts.push(
      placed.some((l) => l.color === 'white')
        ? `white lights at ${Math.round((1 - TIRED_DIM * tiredBulb) * 100)}%, yellowed`
        : 'no white light to tire',
    );
  return parts.length ? `${parts.join('; ')}.` : 'Off: every light as fitted.';
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Select({
  value,
  options,
  onChange,
}: {
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function Range({
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <span className="range">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output>{value}</output>
    </span>
  );
}

function Playground() {
  const [hullKey, setHullKey] = useState<HullKey>('powerSmall');
  const [facts, setFacts] = useState<FactRecord>(hullFacts.powerSmall);
  // The rule line last picked; the lights it calls for are drawn until one is toggled.
  const [lineIndex, setLineIndex] = useState(0);
  // The drawn lights once one is toggled by hand (null: follow the picked line).
  // Drawing a set no rule calls for is unlawful: no line matches it.
  const [drawnOverride, setDrawnOverride] = useState<string[] | null>(null);
  // An unlawful display preset (unlawfulDisplays.ts) over the lights drawn, or ''.
  const [unlawfulId, setUnlawfulId] = useState(initial.unlawful);
  const [model, setModel] = useState(defaultModel(allHulls.powerSmall.spec.id));
  const [theta, setTheta] = useState(initial.theta);
  const [view, setView] = useState<ViewKey>(initialView);
  const [variant, setVariant] = useState<VariantKey>(initialVariant);
  // ?yaw and ?compare, so a render has a link
  const [profileOn, setProfileOn] = useState(true);
  const [fwdTail, setFwdTail] = useState(2);
  const [aftInside, setAftInside] = useState(5);
  const [aftAtLimit, setAftAtLimit] = useState(0.5);
  const [aftTail, setAftTail] = useState(5);
  const [dropout, setDropout] = useState(true);
  const [yawOn, setYawOn] = useState(() => query.has('yaw'));
  const [yawAmp, setYawAmp] = useState(7);
  const [yawPeriod, setYawPeriod] = useState(8);
  const [compare, setCompare] = useState(() => query.has('compare'));
  const yaw = useYaw(yawOn, yawAmp, yawPeriod);
  const shownTheta = (((theta + yaw) % 360) + 360) % 360;
  // a drag reports the yawed bearing; keep the course, not the swing
  const dragTheta = (t: number) => {
    if (Math.abs(t - shownTheta) > 0.75) setTheta((((t - yaw) % 360) + 360) % 360);
  };
  const sectorProfile = useMemo(
    (): SectorProfile | undefined =>
      profileOn
        ? {
            forward: { inside: 0, atLimit: 1, outside: fwdTail },
            aft: { inside: aftInside, atLimit: aftAtLimit, outside: aftTail },
          }
        : undefined,
    [profileOn, fwdTail, aftInside, aftAtLimit, aftTail],
  );
  const [tilt, setTilt] = useState(initial.tilt);
  // Where the 3D viewer stands: past a pole, the far side of the orbit.
  const seen = view === '3d' ? viewerAt(shownTheta, tilt) : { bearing: shownTheta, elevation: 0 };
  // The same on the course, without the yaw: what the 2D views beside the 3D
  // one draw, and the heading a drag on one of them sets.
  const overPole = view === '3d' && viewerAt(theta, tilt).inverted;
  const standing = overPole ? viewerAt(theta, tilt).bearing : theta;
  const setStanding = overPole ? (b: number) => setTheta(thetaFor(b, tilt)) : setTheta;
  const [hullHint, setHullHint] = useState(initial.hullHint);
  // Range to her in nm; fades the hull hint (full strength at 0.5 nm and nearer)
  const [range, setRange] = useState(initial.range);
  const [sky, setSky] = useState(initial.sky);
  const [sea, setSea] = useState(initial.sea);
  const [seascape, setSeascape] = useState(initial.seascape);
  const [horizonGlow, setHorizonGlow] = useState(initial.horizonGlow);
  const [horizonHaze, setHorizonHaze] = useState(initial.horizonHaze);
  const [reflection, setReflection] = useState(initial.reflection);
  const [chop, setChop] = useState(initial.chop);
  const [streak, setStreak] = useState(initial.streak);
  const [reflectionBlend, setReflectionBlend] = useState(initial.reflectionBlend);
  const [lightsOnHull, setLightsOnHull] = useState(initial.lightsOnHull);
  const [moon, setMoon] = useState(initial.moon);
  const [glowSize, setGlowSize] = useState(initial.glowSize);
  const [glowFalloff, setGlowFalloff] = useState(initial.glowFalloff);
  const [closingGlare, setClosingGlare] = useState(initial.closingGlare);
  const [transmissivity, setTransmissivity] = useState(initial.transmissivity);
  const [whiteLoom, setWhiteLoom] = useState(initial.whiteLoom);
  const [haze, setHaze] = useState(initial.haze);
  const [heel, setHeel] = useState(initial.heel);
  const [verticalSector, setVerticalSector] = useState(initial.verticalSector);
  const [filamentBleed, setFilamentBleed] = useState(initial.filamentBleed);
  const [screenSkew, setScreenSkew] = useState(initial.screenSkew);
  const [saltedLens, setSaltedLens] = useState(initial.saltedLens);
  const [tiredBulb, setTiredBulb] = useState(initial.tiredBulb);
  const [exposure, setExposure] = useState(initial.exposure);
  const [bloom, setBloom] = useState(initial.bloom);
  const [bloomRadius, setBloomRadius] = useState(initial.bloomRadius);
  const [bloomThreshold, setBloomThreshold] = useState(initial.bloomThreshold);
  const lightRangesNm = useMemo(
    () => lightRangesFor(lightsData, Number(facts['fact:length_m'] ?? 12)),
    [facts],
  );
  const [singleLantern, setSingleLantern] = useState(initial.singleLantern);
  const [rangeGlow, setRangeGlow] = useState(initial.rangeGlow);
  const [flashRateOn, setFlashRateOn] = useState(initial.flashRateOn);
  const [flashOnSeconds, setFlashOnSeconds] = useState(initial.flashOnSeconds);
  const [labelsOn, setLabelsOn] = useState(true);
  // every control above is in the URL (see urlState.ts), ?day included
  const [day, setDay] = useState(initial.day);
  const [unlitDay, setUnlitDay] = useState(initial.unlitDay);
  const urlState: UrlState = {
    view,
    variant,
    unlawful: unlawfulId,
    theta,
    tilt,
    hullHint,
    range,
    sky,
    sea,
    seascape,
    horizonGlow,
    horizonHaze,
    reflection,
    chop,
    streak,
    reflectionBlend,
    lightsOnHull,
    moon,
    glowSize,
    glowFalloff,
    closingGlare,
    transmissivity,
    whiteLoom,
    haze,
    heel,
    filamentBleed,
    screenSkew,
    saltedLens,
    tiredBulb,
    exposure,
    bloom,
    bloomRadius,
    bloomThreshold,
    day,
    unlitDay,
    singleLantern,
    rangeGlow,
    flashRateOn,
    flashOnSeconds,
    verticalSector,
  };
  useUrlState(urlState);

  const hull = allHulls[hullKey];

  const flashRate = flashRateOn ? declaredFlashRate(lightsData, 'light:flashing') : undefined;
  const look = lookProps(urlState, flashRate, dropout);
  const [copied, setCopied] = useState(false);
  const copyLook = () => {
    if (!look) return;
    navigator.clipboard
      .writeText(formatLook(look))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };

  // The preset stays: it is a fault in any display, so it follows a new hull.
  const resetRule = () => {
    setLineIndex(0);
    setDrawnOverride(null);
  };

  const pickHull = (k: HullKey) => {
    setHullKey(k);
    setFacts(hullFacts[k]);
    resetRule();
    setModel(defaultModel(allHulls[k].spec.id));
  };

  const patchFacts = (p: Partial<Record<string, string | number | boolean | undefined>>) => {
    const next: Record<string, unknown> = { ...facts, ...p };
    // making_way refines position:underway; the engine refuses it otherwise
    if (next['fact:position'] !== 'position:underway') delete next['fact:making_way'];
    else if (next['fact:making_way'] === undefined) next['fact:making_way'] = true;
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    setFacts(next as FactRecord);
    resetRule();
  };

  // Day states fact:time, which is what makes the engine return shapes.
  const dayFacts = useMemo(
    () => (day ? ({ ...facts, 'fact:time': 'time:day' } as FactRecord) : facts),
    [day, facts],
  );
  const evaln = useMemo((): { ok?: DisplayEvaluation; err?: string } => {
    try {
      return { ok: evaluateSignals(dayFacts) };
    } catch (e) {
      return { err: String(e) };
    }
  }, [dayFacts]);

  const displays = evaln.ok?.displays ?? [];
  const additions = evaln.ok?.optionalAdditions ?? [];

  // One line per rule set that could apply: each display, and each display
  // with any combination of its optional additions. Placed per line, because
  // a light's position depends on what else is on the mast.
  const lines = useMemo(() => {
    const out: {
      label: string;
      placed: PlacedLight[];
      shapes: PlacedShape[];
      keys: Set<string>;
    }[] = [];
    for (const d of displays) {
      for (let mask = 0; mask < 1 << additions.length; mask++) {
        const extra = additions.filter((_, i) => mask & (1 << i));
        const placed = placeLights(
          [...d.lights, ...extra.flatMap((a) => a.lights)],
          hull.spec,
          facts,
          lightsData,
          geometryData,
        );
        const shapes = placeShapes(
          [...d.shapes, ...extra.flatMap((a) => a.shapes)],
          hull.spec,
          dayFacts,
          shapesData,
          geometryData,
        );
        const rules = [...d.entries, ...extra.map((a) => a.id)].join(' + ');
        out.push({
          label: `${rules}${d.chosen.length > 0 ? ` (${d.chosen.join(', ')})` : ''}${extra.length > 0 ? ' (optional)' : ''}`,
          placed,
          shapes,
          keys: new Set(placed.map((l) => l.key)),
        });
      }
    }
    return out;
  }, [displays, additions, hull, facts, dayFacts]);

  const picked = lines[Math.min(lineIndex, Math.max(0, lines.length - 1))];
  // Every light any rule draws, the picked line's first, in its own placement.
  const allLights = useMemo(() => {
    const byKey = new Map<string, PlacedLight>();
    for (const l of [...(picked ? [picked] : []), ...lines].flatMap((line) => line.placed))
      if (!byKey.has(l.key)) byKey.set(l.key, l);
    return [...byKey.values()];
  }, [picked, lines]);
  const drawnKeys = useMemo(
    () => new Set(drawnOverride ?? (picked ? [...picked.keys] : [])),
    [drawnOverride, picked],
  );
  const preset = unlawfulDisplay(unlawfulId);
  const lawfulDrawn = useMemo(
    () => allLights.filter((l) => drawnKeys.has(l.key)),
    [allLights, drawnKeys],
  );
  const presetBites = preset ? changesDisplay(lawfulDrawn, preset) : false;
  const placed = useMemo(
    () => (preset ? applyUnlawful(lawfulDrawn, preset) : lawfulDrawn),
    [lawfulDrawn, preset],
  );
  const placedKeys = useMemo(() => new Set(placed.map((l) => l.key)), [placed]);
  // The line whose lights are exactly the ones drawn; none means unlawful,
  // as does a preset that changed what is drawn.
  const matched = presetBites
    ? -1
    : lines.findIndex(
        (line) =>
          line.keys.size === placedKeys.size && [...line.keys].every((k) => placedKeys.has(k)),
      );
  const unlawful = matched < 0;
  const inEffect = matched >= 0 ? lines[matched]! : picked;
  const placedShapes = inEffect?.shapes ?? [];

  // "Labels off" blanks every label string, to see the views without text.
  const labels = useMemo(() => {
    if (labelsOn) return defaultModelLabels;
    const blank = Object.fromEntries(
      Object.entries(defaultModelLabels).map(([k, v]) => [
        k,
        typeof v === 'function' ? () => '' : typeof v === 'string' ? '' : v,
      ]),
    );
    return {
      ...blank,
      aspect: Object.fromEntries(Object.keys(defaultSceneLabels.aspect).map((a) => [a, ''])),
    } as typeof defaultModelLabels;
  }, [labelsOn]);

  const num = (k: string) =>
    typeof facts[k as keyof FactRecord] === 'number'
      ? (facts[k as keyof FactRecord] as number)
      : '';

  return (
    <div className="pg">
      <header>
        <h1>nav-wright playground</h1>
        <span className="muted">selectHull(facts) → {selectHull(facts).spec.id}</span>
        <nav className="tabs">
          <a href="./index.html" aria-current="page">
            Playground
          </a>
          <a href="./gallery.html">Gallery</a>
          <a href="./scenes.html">Scenes</a>
          <a href="./vessels.html">Vessels</a>
        </nav>
      </header>

      <section className="stage">
        <div className="primary">
          <div className="tabs" role="group" aria-label="View">
            {(Object.keys(VIEWS) as ViewKey[]).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
                {VIEWS[v]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="copy-look"
            disabled={!look}
            onClick={copyLook}
            title={
              look
                ? `Copy this look as props for ${look.component}, ready to paste into searoom`
                : 'The profile view has no bearing props'
            }
          >
            {copied
              ? 'Copied'
              : look
                ? `Copy as ${look.component} props`
                : 'No props for this view'}
          </button>
          {view === 'silhouette' && (
            <div className="tabs tabs-sub" role="group" aria-label="Silhouette variant">
              {VARIANTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={variant === v}
                  onClick={() => setVariant(v)}
                >
                  {VARIANT_LABELS[v]}
                </button>
              ))}
            </div>
          )}
          {view === '3d' && (
            <div className={compare ? 'compare' : undefined}>
              {compare && (
                <figure>
                  <figcaption>today: hard cut, no dropout</figcaption>
                  <BearingModelView
                    key={`${model}-today`}
                    modelUrl={models[model]!}
                    hull={hull}
                    placed={placed}
                    facts={facts}
                    theta={shownTheta}
                    onTheta={dragTheta}
                    tilt={tilt}
                    onTilt={setTilt}
                    hullHint={hullHint}
                    range={range}
                    sky={sky}
                    sea={sea}
                    seascape={seascape}
                    horizonGlow={horizonGlow}
                    horizonHaze={horizonHaze}
                    time={day ? 'day' : 'night'}
                    labels={labels}
                    controls={false}
                  />
                </figure>
              )}
              <figure>
                <figcaption>
                  {compare
                    ? `sector profile ${profileOn ? 'on' : 'off'}, range dropout ${dropout ? 'on' : 'off'}`
                    : `BearingModelView (${model})`}
                </figcaption>
                <BearingModelView
                  key={model}
                  modelUrl={models[model]!}
                  hull={hull}
                  placed={placed}
                  facts={facts}
                  theta={shownTheta}
                  onTheta={dragTheta}
                  tilt={tilt}
                  onTilt={setTilt}
                  hullHint={hullHint}
                  range={range}
                  sky={sky}
                  sea={sea}
                  seascape={seascape}
                  horizonGlow={horizonGlow}
                  horizonHaze={horizonHaze}
                  reflection={reflection}
                  chop={chop}
                  streak={streak}
                  reflectionBlend={reflectionBlend}
                  lightsOnHull={lightsOnHull}
                  moon={moon}
                  time={day ? 'day' : 'night'}
                  sectorProfile={sectorProfile}
                  rangeDropout={dropout}
                  lightRangesNm={lightRangesNm}
                  transmissivity={transmissivity}
                  whiteLoom={whiteLoom}
                  glowSize={glowSize}
                  glowFalloff={glowFalloff}
                  rangeGlow={rangeGlow}
                  closingGlare={closingGlare}
                  haze={haze}
                  singleLantern={singleLantern}
                  flashesPerMinute={flashRate}
                  flashOnSeconds={flashOnSeconds}
                  verticalSector={verticalSector}
                  heel={heel}
                  filamentBleed={filamentBleed}
                  screenSkew={screenSkew}
                  saltedLens={saltedLens}
                  tiredBulb={tiredBulb}
                  exposure={exposure}
                  bloom={bloom}
                  bloomRadius={bloomRadius}
                  bloomThreshold={bloomThreshold}
                  labels={labels}
                  controls={false}
                />
              </figure>
            </div>
          )}
          {view === 'silhouette' && (
            <div className={variant === 'all' ? 'silhouettes' : undefined}>
              {(variant === 'all' ? SILHOUETTE_VARIANTS : [variant as SilhouetteVariant]).map(
                (v) => (
                  <figure key={v}>
                    <figcaption>
                      Silhouette {VARIANT_LABELS[v]}
                      {v === 'mesh' && ` (${model})`}
                    </figcaption>
                    <BearingModelView
                      key={v === 'mesh' ? model : v}
                      modelUrl={models[model]!}
                      hull={hull}
                      placed={placed}
                      facts={facts}
                      theta={theta}
                      onTheta={setTheta}
                      hullHint={hullHint}
                      range={range}
                      sky={sky}
                      sea={sea}
                      seascape={seascape}
                      horizonGlow={horizonGlow}
                      horizonHaze={horizonHaze}
                      time={day ? 'day' : 'night'}
                      silhouette={v}
                      lightRangesNm={lightRangesNm}
                      transmissivity={transmissivity}
                      glowSize={glowSize}
                      glowFalloff={glowFalloff}
                      rangeGlow={rangeGlow}
                      closingGlare={closingGlare}
                      haze={haze}
                      singleLantern={singleLantern}
                      flashesPerMinute={flashRate}
                      flashOnSeconds={flashOnSeconds}
                      verticalSector={verticalSector}
                      heel={heel}
                      filamentBleed={filamentBleed}
                      screenSkew={screenSkew}
                      saltedLens={saltedLens}
                      tiredBulb={tiredBulb}
                      exposure={exposure}
                      bloom={bloom}
                      bloomRadius={bloomRadius}
                      bloomThreshold={bloomThreshold}
                      labels={labels}
                      controls={false}
                    />
                  </figure>
                ),
              )}
            </div>
          )}
          {view === 'profile' && (
            <figure>
              <figcaption>ProfileView</figcaption>
              <ProfileView
                hull={hull}
                placed={placed}
                facts={dayFacts}
                labels={labels}
                time={day ? 'day' : 'night'}
                shapes={placedShapes}
                dayLights={unlitDay ? 'unlit' : 'hidden'}
              />
            </figure>
          )}
          {view === 'bearing' && (
            <figure>
              <figcaption>BearingView</figcaption>
              <BearingView
                hull={hull}
                placed={placed}
                theta={theta}
                onTheta={setTheta}
                hullHint={hullHint}
                range={range}
                sky={sky}
                seascape={false}
                time={day ? 'day' : 'night'}
                singleLantern={singleLantern}
                rangeGlow={rangeGlow}
                lightRangesNm={lightRangesNm}
                sectorProfile={sectorProfile}
                flashesPerMinute={flashRate}
                labels={labels}
              />
            </figure>
          )}
        </div>
        <aside className="side">
          <figure>
            <figcaption>Benchy</figcaption>
            <ModelView
              modelUrl={models['3dbenchy-lowpoly.glb']!}
              hull={hull}
              placed={placed}
              facts={facts}
              theta={theta}
              onTheta={setTheta}
              tilt={tilt}
              onTilt={setTilt}
              labels={labels}
              controls={false}
            />
          </figure>
          <figure>
            <figcaption>Arc/Bearing View</figcaption>
            <div className="arc-body">
              <PlanView
                hull={hull}
                placed={placed}
                theta={standing}
                onTheta={setStanding}
                labels={labels}
                time={day ? 'day' : 'night'}
                shapes={placedShapes}
              />
              <p className="arc-readout" aria-live="polite">
                <span className="muted">{labels.bearingThetaLabel}</span>
                <strong>{Math.round(wrapDegrees(standing)) % 360}°</strong>
                <span>{labels.aspect[bearingLabel(Math.round(wrapDegrees(standing)) % 360)]}</span>
              </p>
            </div>
          </figure>
        </aside>
      </section>

      <section className="controls">
        <fieldset>
          <legend>Hull</legend>
          <Field label="allHulls">
            <Select value={hullKey} options={hullKeys} onChange={(v) => pickHull(v as HullKey)} />
          </Field>
          <Field label="3D model">
            <Select value={model} options={modelNames} onChange={setModel} />
          </Field>
          <Field label="camera elevation">
            <Range value={tilt} min={1 - WRAP_TILT} max={WRAP_TILT} onChange={setTilt} />
          </Field>
          <Field label="hullHint">
            <Range value={hullHint} min={0} max={1} step={0.05} onChange={setHullHint} />
          </Field>
          <Field label="range nm (fades hull)">
            <Range value={range} min={0} max={5} step={0.1} onChange={setRange} />
          </Field>
        </fieldset>

        <fieldset>
          <legend>Facts</legend>
          <Field label="propulsion">
            <Select
              value={String(facts['fact:propulsion'])}
              options={PROPULSIONS}
              onChange={(v) => patchFacts({ 'fact:propulsion': v })}
            />
          </Field>
          <Field label="activity">
            <Select
              value={String(facts['fact:activity'])}
              options={ACTIVITIES}
              onChange={(v) => patchFacts({ 'fact:activity': v })}
            />
          </Field>
          <Field label="position">
            <Select
              value={String(facts['fact:position'])}
              options={POSITIONS}
              onChange={(v) => patchFacts({ 'fact:position': v })}
            />
          </Field>
          {facts['fact:position'] === 'position:underway' && (
            <Field label="making way">
              <input
                type="checkbox"
                checked={facts['fact:making_way'] === true}
                onChange={(e) => patchFacts({ 'fact:making_way': e.target.checked })}
              />
            </Field>
          )}
          {(['fact:length_m', 'fact:tow_length_m', 'fact:max_speed_kn'] as const).map((k) => (
            <Field key={k} label={k.replace('fact:', '')}>
              <input
                type="number"
                value={num(k)}
                onChange={(e) =>
                  patchFacts({
                    [k]: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
              />
            </Field>
          ))}
        </fieldset>

        <fieldset>
          <legend>Display</legend>
          {evaln.err && <p className="err">{evaln.err}</p>}
          {lines.map((line, i) => (
            <label key={line.label} className="radio">
              <input
                type="radio"
                name="rule-in-effect"
                checked={i === matched}
                onChange={() => {
                  setLineIndex(i);
                  setDrawnOverride(null);
                  setUnlawfulId('');
                }}
              />
              <span>{line.label}</span>
            </label>
          ))}
          <label className="radio">
            <input type="radio" name="rule-in-effect" checked={unlawful} onChange={() => {}} />
            <span>unlawful / unconstrained</span>
          </label>
          <p className="muted">
            {unlawful
              ? 'Selected: the lights drawn match no rule. Toggle them under Lights drawn.'
              : 'Picking a rule draws its lights.'}
          </p>
          <Field label="unlawful preset">
            <select value={unlawfulId} onChange={(e) => setUnlawfulId(e.target.value)}>
              <option value="">none</option>
              {UNLAWFUL_DISPLAYS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          {preset && (
            <p className="muted">
              {presetBites ? preset.note : `${preset.label}: nothing to change on this display.`}
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend>Sector profile, 3D (#118)</legend>
          <Field label="profile">
            <input
              type="checkbox"
              checked={profileOn}
              onChange={(e) => setProfileOn(e.target.checked)}
            />
          </Field>
          <Field label="bow tail °">
            <Range value={fwdTail} min={0} max={3} step={0.5} onChange={setFwdTail} />
          </Field>
          <Field label="aft taper °">
            <Range value={aftInside} min={0} max={10} step={0.5} onChange={setAftInside} />
          </Field>
          <Field label="aft at limit">
            <Range value={aftAtLimit} min={0} max={1} step={0.05} onChange={setAftAtLimit} />
          </Field>
          <Field label="aft tail °">
            <Range value={aftTail} min={0} max={5} step={0.5} onChange={setAftTail} />
          </Field>
          <Field label="range dropout">
            <input
              type="checkbox"
              checked={dropout}
              onChange={(e) => setDropout(e.target.checked)}
            />
          </Field>
          <Field label="yaw">
            <input type="checkbox" checked={yawOn} onChange={(e) => setYawOn(e.target.checked)} />
          </Field>
          <Field label="yaw ± °">
            <Range value={yawAmp} min={0} max={15} step={0.5} onChange={setYawAmp} />
          </Field>
          <Field label="yaw period s">
            <Range value={yawPeriod} min={2} max={20} step={0.5} onChange={setYawPeriod} />
          </Field>
          <Field label="compare with today">
            <input
              type="checkbox"
              checked={compare}
              onChange={(e) => setCompare(e.target.checked)}
            />
          </Field>
          <p className="muted">bearing shown {seen.bearing.toFixed(1)}°</p>
        </fieldset>

        <fieldset>
          <legend>View</legend>
          <Field label="theta">
            <Range value={theta} min={0} max={359.5} step={0.5} onChange={setTheta} />
          </Field>
          <Field label="single lantern">
            <input
              type="checkbox"
              checked={singleLantern}
              onChange={(e) => setSingleLantern(e.target.checked)}
            />
          </Field>
          <Field label="range glow">
            <input
              type="checkbox"
              checked={rangeGlow}
              onChange={(e) => setRangeGlow(e.target.checked)}
            />
          </Field>
          <Field label="declared flash rate">
            <input
              type="checkbox"
              checked={flashRateOn}
              onChange={(e) => setFlashRateOn(e.target.checked)}
            />
          </Field>
          <Field label="flash on s">
            <Range
              value={flashOnSeconds}
              {...FLASH_ON_BOUNDS}
              step={0.05}
              onChange={setFlashOnSeconds}
            />
          </Field>
          <Field label="labels">
            <input
              type="checkbox"
              checked={labelsOn}
              onChange={(e) => setLabelsOn(e.target.checked)}
            />
          </Field>
        </fieldset>

        <fieldset>
          <legend>Sky, sea and day</legend>
          <Field label="sky">
            <Range value={sky} min={0} max={1} step={0.05} onChange={setSky} />
          </Field>
          <Field label="sea">
            <Range value={sea} min={0} max={1} step={0.05} onChange={setSea} />
          </Field>
          <Field label="seascape (3D)">
            <input
              type="checkbox"
              checked={seascape}
              onChange={(e) => setSeascape(e.target.checked)}
            />
          </Field>
          <Field label="horizon glow">
            <Range value={horizonGlow} min={0} max={1} step={0.05} onChange={setHorizonGlow} />
          </Field>
          <Field label="horizon haze">
            <Range value={horizonHaze} min={0} max={1} step={0.05} onChange={setHorizonHaze} />
          </Field>
          <Field label="day">
            <input type="checkbox" checked={day} onChange={(e) => setDay(e.target.checked)} />
          </Field>
          <Field label="unlit lights by day (profile)">
            <input
              type="checkbox"
              checked={unlitDay}
              onChange={(e) => setUnlitDay(e.target.checked)}
            />
          </Field>
        </fieldset>

        <fieldset>
          <legend>Her own lights and the moon, 3D (#118)</legend>
          <Field label="lights on her hull">
            <Range value={lightsOnHull} min={0} max={1} step={0.05} onChange={setLightsOnHull} />
          </Field>
          <Field label="moon (0 is none)">
            <Range value={moon} min={0} max={1} step={0.05} onChange={setMoon} />
          </Field>
          <p className="muted">
            Each lantern lights her deck and topsides in its own colour, across its own arc, seen or
            not. Take the moon down to see her by her own lights alone; raise the hull hint to see
            more of her.
          </p>
        </fieldset>

        <fieldset>
          <legend>Reflection on the water, 3D (#118)</legend>
          <Field label="reflection">
            <Range value={reflection} min={0} max={1} step={0.05} onChange={setReflection} />
          </Field>
          <Field label="chop">
            <Range value={chop} min={0} max={1} step={0.05} onChange={setChop} />
          </Field>
          <Field label="streak length">
            <Range value={streak} min={1} max={MAX_STREAK} step={0.25} onChange={setStreak} />
          </Field>
          <Field label={`blend across arc edges (${reflectionBlend}°)`}>
            <Range
              value={reflectionBlend}
              min={0}
              max={MAX_REFLECTION_BLEND}
              step={0.5}
              onChange={setReflectionBlend}
            />
          </Field>
          <p className="muted">
            Calm water is a mirror; chop breaks it into a column towards you. Each facet catches the
            light at its own bearing from the lantern, so dead ahead red and green share the sheen.
          </p>
        </fieldset>

        <fieldset>
          <legend>Lights drawn</legend>
          {allLights.length === 0 && <p className="muted">no lights</p>}
          {allLights.map((l) => (
            <Field
              key={l.key}
              label={`${l.lightId.replace('light:', '')} · ${l.sourceEntry}${l.color ? ` · ${l.color}` : ''}`}
            >
              <input
                type="checkbox"
                checked={placedKeys.has(l.key)}
                onChange={(e) => {
                  // a hand toggle takes over from the preset, from what is drawn
                  setUnlawfulId('');
                  setDrawnOverride(
                    e.target.checked
                      ? [...placedKeys, l.key]
                      : [...placedKeys].filter((k) => k !== l.key),
                  );
                }}
              />
            </Field>
          ))}
          <p className="muted">
            {placed.length} of {allLights.length} drawn
          </p>
        </fieldset>

        <fieldset>
          <legend>Glow and haze, 3D (#118)</legend>
          <Field label="glow size">
            <Range value={glowSize} min={0} max={4} step={0.05} onChange={setGlowSize} />
          </Field>
          <Field label="glow falloff">
            <Range value={glowFalloff} min={0} max={1} step={0.05} onChange={setGlowFalloff} />
          </Field>
          <Field label="closing glare">
            <Range value={closingGlare} min={0} max={1} step={0.05} onChange={setClosingGlare} />
          </Field>
          <Field label="haze">
            <Range value={haze} min={0} max={1} step={0.05} onChange={setHaze} />
          </Field>
          <Field label={`visibility K (${visibilityLabel(transmissivity)})`}>
            <Range
              value={transmissivity}
              min={MIN_K}
              max={1}
              step={0.001}
              onChange={setTransmissivity}
            />
          </Field>
          <Field label="white loom">
            <Range value={whiteLoom} min={0} max={1} step={0.05} onChange={setWhiteLoom} />
          </Field>
          <p className="muted">
            K drives range dropout and, below {K_PRESCRIBED}, haze on top of the haze slider; white
            loom lets a white light&apos;s glow outlast its point in that air, colour not. Range
            glow (under View) drives both views. Closing glare sizes each halo by the range (1/d²)
            in place of range glow.
          </p>
        </fieldset>

        <fieldset>
          <legend>Exposure and bloom, 3D (#118)</legend>
          <Field label="exposure (stops)">
            <Range
              value={exposure}
              min={-MAX_EXPOSURE}
              max={MAX_EXPOSURE}
              step={0.25}
              onChange={setExposure}
            />
          </Field>
          <Field label="bloom">
            <Range value={bloom} min={0} max={MAX_BLOOM} step={0.05} onChange={setBloom} />
          </Field>
          <Field label="bloom radius">
            <Range value={bloomRadius} min={0} max={1} step={0.05} onChange={setBloomRadius} />
          </Field>
          <Field label="bloom threshold">
            <Range
              value={bloomThreshold}
              min={0}
              max={1}
              step={0.05}
              onChange={setBloomThreshold}
            />
          </Field>
        </fieldset>

        <fieldset>
          <legend>Vertical sectors and heel, 3D (#118)</legend>
          <Field label="vertical sectors">
            <input
              type="checkbox"
              checked={verticalSector}
              onChange={(e) => setVerticalSector(e.target.checked)}
            />
          </Field>
          <Field label="heel ° (+ starboard)">
            <Range value={heel} min={-MAX_HEEL} max={MAX_HEEL} step={1} onChange={setHeel} />
          </Field>
          <p className="muted">
            {verticalReadout(verticalSector, facts, seen.bearing, seen.elevation, heel)}
          </p>
        </fieldset>

        <fieldset>
          <legend>Filament bleed, tricolour, 3D (#118)</legend>
          <Field label="bleed ° across a division">
            <Range
              value={filamentBleed}
              min={0}
              max={MAX_FILAMENT_BLEED}
              step={0.5}
              onChange={setFilamentBleed}
            />
          </Field>
          <p className="muted">{bleedReadout(placed, seen.bearing, filamentBleed)}</p>
          <p className="muted">
            Annex I §5: a combined lantern has a single vertical filament and a very narrow
            division, so near 0°, 112.5° and 247.5° it shows both colours at once. At a division the
            bleed stands in for the sector profile above.
          </p>
        </fieldset>

        <fieldset>
          <legend>Defects, 3D (#117)</legend>
          <Field label="screen ° across the bow (+ green, − red)">
            <Range
              value={screenSkew}
              min={-MAX_SCREEN_SKEW}
              max={MAX_SCREEN_SKEW}
              step={0.5}
              onChange={setScreenSkew}
            />
          </Field>
          <Field label="salted lens, sidelights">
            <Range value={saltedLens} min={0} max={1} step={0.05} onChange={setSaltedLens} />
          </Field>
          <Field label="tired bulb, white lights">
            <Range value={tiredBulb} min={0} max={1} step={0.05} onChange={setTiredBulb} />
          </Field>
          <p className="muted">{defectReadout(placed, screenSkew, saltedLens, tiredBulb)}</p>
          <p className="muted">
            Unlawful, but common: a bent sidelight screen, spray dried on a lens, an incandescent
            run down. Looks, not Annex I.
          </p>
        </fieldset>
      </section>

      <h2 className="views-heading">Every view</h2>
      <section className="views">
        {(['starboard', 'port'] as const).map((side) => (
          <figure key={side}>
            <figcaption>Profile, {side}</figcaption>
            <ProfileView
              hull={hull}
              placed={placed}
              facts={dayFacts}
              labels={labels}
              time={day ? 'day' : 'night'}
              shapes={placedShapes}
              dayLights={unlitDay ? 'unlit' : 'hidden'}
              side={side}
            />
          </figure>
        ))}
        <figure>
          <figcaption>BearingView</figcaption>
          <BearingView
            hull={hull}
            placed={placed}
            theta={standing}
            onTheta={setStanding}
            hullHint={hullHint}
            range={range}
            sky={sky}
            seascape
            sea={sea}
            time={day ? 'day' : 'night'}
            singleLantern={singleLantern}
            rangeGlow={rangeGlow}
            lightRangesNm={lightRangesNm}
            sectorProfile={sectorProfile}
            flashesPerMinute={flashRate}
            labels={labels}
            controls={false}
          />
        </figure>
      </section>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);
