// The bearing view and the 3D model in one: the vessel as a mesh you can
// grab and swing round, at night, with only the lights a viewer at that
// relative bearing would see. The exam's meaning is BearingView's: a light
// outside its arc is not drawn, whatever the mesh shows. The hull is a hint,
// faded by `hullHint` (0 is lights only) and by range, as in the 2D view.
//
// Falls back to the 2D BearingView, same props, if the model or WebGL fails:
// the fallback keeps the exam's meaning, where the model view's profile
// fallback would not. While three.js or the model loads, the 2D bearing
// scene stands in on the canvas, so the lights are never a blank wait.
//
// By day (`time="day"`) she is lit by daylight under a daylight sky, on a
// daylit sea, solid whatever the hull hint, and her lights in arc are drawn
// unlit, as the 2D bearing view draws them.

import { Suspense, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import type { FactRecord } from 'colregs-engine';
import { BearingScene, BearingView, hullHintOpacity, seaColor, skyColor } from './BearingView.js';
import type { Hull } from './hulls.js';
import { DAY_GROUND } from './hullStyles.js';
import type { MeshRecord } from './meshRecord.js';
import { meshTopZ } from './modelTransform.js';
import { LazyModelCanvas } from './lazyModel.js';
import { ModelErrorBoundary } from './ModelErrorBoundary.js';
import type { PlacedLight } from './placement.js';
import { bearingInArc, lightsInView } from './placement.js';
import type { LightIntensity, SectorProfile } from './sectorProfile.js';
import {
  airHaze,
  K_PRESCRIBED,
  loomCore,
  loomReach,
  rangeVisibility,
  sectorIntensity,
} from './sectorProfile.js';
import type { LightGlow } from './halo.js';
import { haloProfile } from './halo.js';
import { closingGlare as glareFor, glareHalo } from './glare.js';
import { glowProfile } from './svg.js';
import { FLASH_ON_S, singleLanternIntensity } from './lantern.js';
import type { ModelLabels } from './modelLabels.js';
import { defaultModelLabels } from './modelLabels.js';
import type { SilhouetteVariant } from './silhouette.js';
import { DEFAULT_TILT, thetaFor, viewerAt } from './tilt.js';
import { lightElevation, verticalIntensity, verticalSectorFor } from './verticalSector.js';
import { filamentDivisions, filamentIntensity } from './filament.js';
import { defectHalo, defectIntensity, screenArc } from './defects.js';
import { DEFAULT_HORIZON_GLOW, DEFAULT_HORIZON_HAZE, horizonFor } from './horizon.js';
import { DEFAULT_BLOOM_RADIUS, DEFAULT_BLOOM_THRESHOLD } from './exposure.js';
import { DEFAULT_CHOP, DEFAULT_STREAK, waterReflection } from './reflection.js';
import { ThetaControl } from './ThetaControl.js';
import { TiltControl } from './TiltControl.js';

/** The mesh's opacity for a hull hint strength 0..1 at a range in nm. */
export function bearingHullOpacity(hullHint: number, rangeNm?: number): number {
  const s = Number.isFinite(hullHint) ? Math.min(1, Math.max(0, hullHint)) : 0;
  return s * hullHintOpacity(rangeNm);
}

export function BearingModelView({
  modelUrl,
  hull,
  mesh,
  placed,
  facts,
  theta,
  onTheta,
  tilt: tiltProp = DEFAULT_TILT,
  onTilt,
  hullHint,
  range,
  sky = 0,
  sea = 0.1,
  seascape = false,
  horizonGlow = DEFAULT_HORIZON_GLOW,
  horizonHaze = DEFAULT_HORIZON_HAZE,
  reflection = 0,
  chop = DEFAULT_CHOP,
  streak = DEFAULT_STREAK,
  reflectionBlend = 0,
  lightsOnHull = 0,
  moon = 1,
  time = 'night',
  silhouette,
  sectorProfile,
  rangeDropout = false,
  lightRangesNm,
  transmissivity = K_PRESCRIBED,
  whiteLoom = 0,
  glowSize = 1,
  glowFalloff = 0,
  rangeGlow = false,
  closingGlare = 0,
  haze = 0,
  singleLantern = false,
  flashesPerMinute,
  flashOnSeconds = FLASH_ON_S,
  verticalSector = false,
  heel = 0,
  filamentBleed = 0,
  screenSkew = 0,
  saltedLens = 0,
  tiredBulb = 0,
  exposure = 0,
  bloom = 0,
  bloomRadius = DEFAULT_BLOOM_RADIUS,
  bloomThreshold = DEFAULT_BLOOM_THRESHOLD,
  labels = defaultModelLabels,
  controls = true,
}: {
  /** URL of the hull's .glb; a consumer resolves one per hull (see ModelView). */
  modelUrl: string;
  hull: Hull;
  /** The catalog record of the mesh at `modelUrl` (meshCatalog): the view is
   * framed to the mesh's own height, so a rig taller than the spec's masts
   * stays on the canvas. Without it the frame holds FRAME_HEADROOM. */
  mesh?: MeshRecord;
  placed: PlacedLight[];
  facts: FactRecord;
  /** Relative bearing of the viewer, degrees. Decides which lights show,
   *  with `tilt` within the poles; past one the viewer stands at theta +
   *  180 (viewerAt), and that is the bearing the lights, the dial and the
   *  2D fallback read. */
  theta: number;
  onTheta: (t: number) => void;
  /** Camera elevation, degrees, wrapping like theta (tilt.ts): 0 at the
   *  waterline, 90 straight down, and past it on over her, upside down,
   *  to 180 at the far waterline. Only past a pole does it change which
   *  lights show: arcs are horizontal. With `verticalSector` it dims them.
   *  Without `onTilt` it is where the view starts, and a drag goes on from
   *  there. With it, a parent that clamps at a pole stops the orbit there;
   *  a clamp anywhere else does not hold the camera. */
  tilt?: number;
  onTilt?: (t: number) => void;
  /** Hull visibility, 0 (lights only) .. 1 (plain to see); range fades it further. */
  hullHint: number;
  /** Range to her in nautical miles; fades the hull (see hullHintOpacity). */
  range?: number;
  /** Background, 0 (black) .. 1 (a lighter night blue). See skyColor. Night only. */
  sky?: number;
  /** The sea, always drawn above the waterline: 0 (black) .. 1 (deep navy). See seaColor. Night only. */
  sea?: number;
  /** Opt-in horizon: the sea runs out to a horizon, lighter with distance,
   *  under a band of haze that fades into the sky. Default off: the sea
   *  plane alone. Night only (day draws its own sea); `sea` sets the sea's
   *  colour near her. 3D only. */
  seascape?: boolean;
  /** The seascape's horizon brightness, 0 (black) .. 1 (a lighter night
   *  blue, as `sky`). Default 0.5. 3D only. */
  horizonGlow?: number;
  /** The height of the haze standing on the horizon, 0 (none) .. 1 (five of
   *  her lengths). Default 0.4. 3D only. */
  horizonHaze?: number;
  /** The lights' reflection on the sea, 0 (none, the default) .. 1: each
   *  light glitters in a column from under her towards the viewer, by the
   *  bearing each wave facet catches (see reflection.ts). Night only. 3D only. */
  reflection?: number;
  /** The waves under the reflection, 0 (a flat calm: a mirror point) .. 1
   *  (a fresh breeze: a long, broken column). Default DEFAULT_CHOP. */
  chop?: number;
  /** How far the reflection's column stretches towards the viewer, 1 ..
   *  MAX_STREAK. Default DEFAULT_STREAK. */
  streak?: number;
  /** Degrees, 0 .. MAX_REFLECTION_BLEND, by which spray and chop scatter the
   *  bearing a facet catches, so the colours either side of an arc edge mix
   *  wider in the sheen: red and green dead ahead. Default 0: only the
   *  geometry's own mix, at her end of the column. */
  reflectionBlend?: number;
  /** Her own lanterns lighting her deck, rail and topsides, each in its
   *  colour and only across its own arc, whether or not the viewer sees the
   *  lantern itself: 0 (none, the default) .. 1. See ownLights.ts. Night
   *  only, on the shaded model; the hull hint still fades her. 3D only. */
  lightsOnHull?: number;
  /** The moonlight on her, 0 (a moonless night: only her own lights light
   *  her) .. 1 (full moon, the default). Night only. 3D only. */
  moon?: number;
  /** `day` draws her by daylight: the day sky and sea (DAY_GROUND), the hull
   *  solid whatever `hullHint` and `range`, and the lights in arc unlit.
   *  `sky` and `sea` are night controls. Default: night. */
  time?: 'day' | 'night';
  /** Draw her as a flat silhouette from the waterline's level (tilt 0)
   * rather than a shaded model; see SilhouetteVariant. The hull hint, range,
   * sky and sea apply alike. Default: the model. */
  silhouette?: SilhouetteVariant;
  /** Annex I §9(a) edge profiles (see sectorProfile.ts): each light fades
   *  across its arc limits instead of cutting hard, in the 3D view and in
   *  the 2D fallback and stand-in alike. */
  sectorProfile?: SectorProfile;
  /** Annex I §8: a light past its luminous range (`lightRangesNm`, by
   *  lightId) at `range` fades out. 3D only. */
  rangeDropout?: boolean;
  /** Rule 22 range in nautical miles by lightId, from lights.json
   *  visibility. Used by rangeDropout and rangeGlow. */
  lightRangesNm?: Record<string, number>;
  /** Annex I §8's atmospheric transmissivity K, 0..1, per nautical mile: the
   *  one visibility value. Lower is thicker air: rangeDropout loses a light
   *  sooner, and each halo hazes as `haze` does (airHaze), on top of it.
   *  Default K_PRESCRIBED, the value the luminous ranges are prescribed at,
   *  and no haze of its own. 3D only. */
  transmissivity?: number;
  /** In air thicker than K_PRESCRIBED, how far a white light looms past its
   *  point, 0..1 (see loomReach): its glow on the haze outlasts the bead,
   *  while a coloured light is gone with its point. Needs `rangeDropout`.
   *  Default 0: white and colour drop out alike. 3D only. */
  whiteLoom?: number;
  /** The halo round each light, as a multiple of its original size
   *  (2.6 bead radii). Default 1. 3D only. */
  glowSize?: number;
  /** How the halo fades towards its edge: 0 (a flat disc, the original)
   *  .. 1 (fading from the centre out). Default 0. 3D only. */
  glowFalloff?: number;
  /** Scale each halo by the light's range (`lightRangesNm`, by lightId) and
   *  the viewing `range`, as BearingView's rangeGlow does. Default off:
   *  every halo alike. */
  rangeGlow?: boolean;
  /** Glare that grows as she closes (see glare.ts), 0..1: each halo sized
   *  by 1/d² of `range` and fading from its centre, wide and washed towards
   *  white close up, a point far off, in place of the glow `rangeGlow` sizes
   *  by the light's reach.
   *  0 (the default) is today's halo; 1 is the 1/d² law alone. Needs
   *  `range`. 3D only. */
  closingGlare?: number;
  /** Haze, 0 (clear, the original) .. 1: widens each halo, up to three
   *  times, and softens it towards a full falloff. Thick air (`transmissivity`)
   *  adds its own. 3D only. */
  haze?: number;
  /** Draw a combined fixture (tricolor) as one lantern, in the colour facing
   *  the viewer, as BearingView does. Default off: one dot per sector. */
  singleLantern?: boolean;
  /** Flash rate in flashes per minute for flashing lights (see declaredFlashRate), as BearingView. Default: a 1.2 s period on the 3D canvas, the stylesheet's cycle on the flat fallback. */
  flashesPerMinute?: number;
  /** Seconds each flash stays lit, from the start of its period. 3D only. Default 0.35. */
  flashOnSeconds?: number;
  /** Annex I §10 vertical sectors (see verticalSector.ts): each light dims
   *  as the viewer's elevation above her lights' horizontal plane (from
   *  `tilt` and `heel`) grows, by the paragraph her facts call for. Default
   *  off: elevation never dims a light. 3D only. */
  verticalSector?: boolean;
  /** Her heel, degrees, positive to starboard (the starboard side down);
   *  tips the model and, with `verticalSector`, her lights' horizontal
   *  plane. Default 0, upright. 3D only; the 2D fallback is drawn upright. */
  heel?: number;
  /** Annex I §5 (see filament.ts): degrees of bearing across each division
   *  of a combined lantern (a tricolour) over which its colours bleed into
   *  each other, the filament seen partly through each filter. At a
   *  division it stands in for `sectorProfile`. Default 0: the colours meet
   *  as they do today. 3D only. */
  filamentBleed?: number;
  /** A misaligned sidelight screen (see defects.ts): degrees the bow edge
   *  shows across the bow, positive the starboard light to port, negative
   *  the port light to starboard. Default 0. 3D only. */
  screenSkew?: number;
  /** Salt on the sidelights' lenses, 0..1: dimmer, with a wider, softer
   *  halo. Default 0. 3D only. */
  saltedLens?: number;
  /** A tired bulb in every white light, 0..1: dimmer and yellower.
   *  Default 0. 3D only. */
  tiredBulb?: number;
  /** The camera's exposure in stops, -MAX_EXPOSURE..MAX_EXPOSURE: +1 doubles
   *  the light in every pixel, sky, hull and lights alike. Default 0. 3D only. */
  exposure?: number;
  /** Bloom, the glare a lens spreads round a bright light: 0 (none) ..
   *  MAX_BLOOM. Default 0. 3D only. */
  bloom?: number;
  /** How far the bloom spreads, 0..1. Default DEFAULT_BLOOM_RADIUS. 3D only. */
  bloomRadius?: number;
  /** The luminance, 0..1, below which nothing blooms. Default
   *  DEFAULT_BLOOM_THRESHOLD: everything, in proportion to its brightness. 3D only. */
  bloomThreshold?: number;
  labels?: ModelLabels;
  /** Draw the dial and elevation slider under the picture. False when the page places its own. */
  controls?: boolean;
}): ReactElement {
  const [modelFailed, setModelFailed] = useState(false);
  // With no onTilt to answer a drag, the view keeps the tilt itself, from the
  // prop on, so the dial and the lights still read where the camera stands.
  const [own, setOwn] = useState({ from: tiltProp, tilt: tiltProp });
  if (!Object.is(own.from, tiltProp)) setOwn({ from: tiltProp, tilt: tiltProp });
  const tilt = onTilt ? tiltProp : own.tilt;
  const takeTilt = onTilt ?? ((t: number) => setOwn({ from: tiltProp, tilt: t }));
  // The silhouette is drawn from the waterline's level, so its elevation is 0.
  const viewTilt = silhouette ? 0 : tilt;
  const view = viewerAt(theta, viewTilt);
  const bearing = view.bearing;
  // The dial and the 2D views read where the viewer stands; past a pole that
  // is the far side of the orbit's own heading.
  const onBearing = view.inverted ? (b: number) => onTheta(thetaFor(b, viewTilt)) : onTheta;
  const elevation = view.elevation;
  const vertical = verticalSector ? verticalSectorFor(facts) : undefined;
  const bleed = filamentBleed > 0 ? filamentBleed : 0;
  const divisions = useMemo(() => (bleed ? filamentDivisions(placed) : undefined), [bleed, placed]);
  // One visibility value: K's haze on top of the haze knob, none at K_PRESCRIBED.
  const air = airHaze(transmissivity);
  const hazed = air > 0 ? 1 - (1 - Math.min(1, Math.max(0, haze || 0))) * (1 - air) : haze;
  const looming = rangeDropout && whiteLoom > 0 && air > 0;
  const lightIntensity = useMemo((): LightIntensity | undefined => {
    const defects = screenSkew !== 0 || saltedLens > 0 || tiredBulb > 0;
    if (
      !sectorProfile &&
      !rangeDropout &&
      !singleLantern &&
      !vertical &&
      !divisions?.size &&
      !defects
    )
      return undefined;
    const base: LightIntensity = (light, at) => {
      const arc = screenArc(light, screenSkew);
      return (
        (filamentIntensity(divisions?.get(light.key), arc, at, bleed) ??
          (sectorProfile
            ? sectorIntensity(at, arc, sectorProfile, light.arc ?? undefined)
            : Number(bearingInArc(at, arc)))) *
        (rangeDropout
          ? rangeVisibility(
              loomReach(lightRangesNm?.[light.lightId], light.color, transmissivity, whiteLoom),
              range,
              transmissivity,
            )
          : 1) *
        (vertical ? verticalIntensity(lightElevation(at, elevation, heel), vertical) : 1) *
        defectIntensity(light, saltedLens, tiredBulb)
      );
    };
    return singleLantern ? singleLanternIntensity(placed, base) : base;
  }, [
    sectorProfile,
    rangeDropout,
    lightRangesNm,
    range,
    transmissivity,
    whiteLoom,
    singleLantern,
    placed,
    vertical,
    elevation,
    heel,
    divisions,
    bleed,
    screenSkew,
    saltedLens,
    tiredBulb,
  ]);
  const horizon = useMemo(
    () => horizonFor({ seascape, time, horizonGlow, horizonHaze, sky }),
    [seascape, time, horizonGlow, horizonHaze, sky],
  );
  const sheen = useMemo(
    () => waterReflection(reflection, chop, streak, reflectionBlend),
    [reflection, chop, streak, reflectionBlend],
  );
  const lightGlow = useMemo((): LightGlow | undefined => {
    if (
      glowSize === 1 &&
      glowFalloff === 0 &&
      !rangeGlow &&
      !(closingGlare > 0) &&
      hazed === 0 &&
      !(saltedLens > 0) &&
      !(tiredBulb > 0) &&
      !looming
    )
      return undefined;
    return (light) => {
      const glare = glareFor(
        rangeGlow ? glowProfile(lightRangesNm?.[light.lightId], range) : undefined,
        range,
        closingGlare,
      );
      const halo = glareHalo(
        light,
        defectHalo(
          light,
          haloProfile({ glowSize, glowFalloff, haze: hazed, glow: glare.glow }),
          saltedLens,
          tiredBulb,
        ),
        glare,
      );
      if (!looming) return halo;
      // The intensity carries the loom; the bead keeps the point's share of it.
      const core = loomCore(
        lightRangesNm?.[light.lightId],
        light.color,
        range,
        transmissivity,
        whiteLoom,
      );
      return core < 1 ? { ...halo, core } : halo;
    };
  }, [
    glowSize,
    glowFalloff,
    rangeGlow,
    closingGlare,
    hazed,
    looming,
    transmissivity,
    whiteLoom,
    lightRangesNm,
    range,
    saltedLens,
    tiredBulb,
  ]);

  const flat = (
    <BearingView
      hull={hull}
      placed={placed}
      theta={bearing}
      onTheta={onBearing}
      hullHint={hullHint}
      range={range}
      sky={sky}
      time={time}
      rangeGlow={rangeGlow}
      lightRangesNm={lightRangesNm}
      singleLantern={singleLantern}
      flashesPerMinute={flashesPerMinute}
      sectorProfile={sectorProfile}
      labels={labels}
      controls={controls}
    />
  );
  if (modelFailed) return flat;

  const lengthMeters = typeof facts['fact:length_m'] === 'number' ? facts['fact:length_m'] : 12;
  const day = time === 'day';
  const background = day ? DAY_GROUND.sky : skyColor(sky);
  const standIn = (
    <BearingScene
      hull={hull}
      placed={placed}
      theta={bearing}
      onTheta={onBearing}
      hullHint={hullHint}
      range={range}
      sky={sky}
      time={time}
      rangeGlow={rangeGlow}
      lightRangesNm={lightRangesNm}
      singleLantern={singleLantern}
      flashesPerMinute={flashesPerMinute}
      sectorProfile={sectorProfile}
      labels={labels}
    />
  );
  const blank = <div className="scene-3d" style={{ background }} aria-hidden="true" />;
  const noneInView = day
    ? false
    : lightIntensity
      ? placed.every((l) => lightIntensity(l, bearing) === 0)
      : lightsInView(placed, bearing).length === 0;

  return (
    <ModelErrorBoundary fallback={flat} onError={() => setModelFailed(true)}>
      <div className="bearing-view model-view">
        <div
          className={`scene-3d-stack ${day ? 'scene-3d-day' : 'scene-3d-night'}`}
          role="img"
          aria-label={labels.bearingAlt(Math.round(bearing))}
          style={{ background }}
        >
          <Suspense fallback={standIn}>
            <LazyModelCanvas
              modelUrl={modelUrl}
              lengthMeters={lengthMeters}
              placed={placed}
              anchored={facts['fact:position'] === 'position:anchored'}
              theta={theta}
              onTheta={onTheta}
              tilt={tilt}
              onTilt={takeTilt}
              hull={hull.spec}
              topZ={mesh ? meshTopZ(mesh.proportions.lengthHeight) : undefined}
              inViewAt={bearing}
              overPole
              hullOpacity={day ? 1 : bearingHullOpacity(hullHint, range)}
              background={background}
              night={!day}
              pan={false}
              unlit={day}
              sea={day ? DAY_GROUND.sea : seaColor(sea)}
              horizon={horizon}
              reflection={sheen}
              lightIntensity={lightIntensity}
              lightGlow={lightGlow}
              flashesPerMinute={flashesPerMinute}
              flashOnSeconds={flashOnSeconds}
              heel={heel}
              lightsOnHull={lightsOnHull}
              moon={moon}
              exposure={exposure}
              bloom={bloom}
              bloomRadius={bloomRadius}
              bloomThreshold={bloomThreshold}
              silhouette={silhouette}
              blockSpec={hull.spec}
              label={labels.bearingAlt(Math.round(bearing))}
              fallback={blank}
              loading={standIn}
              onError={() => setModelFailed(true)}
            />
          </Suspense>
          {noneInView && <p className="bearing-empty-overlay">{labels.bearingNoLights}</p>}
        </div>
        {controls && (
          <ThetaControl theta={bearing} onTheta={onBearing} labels={labels} plan={hull.plan} />
        )}
        {controls && onTilt && !silhouette && (
          <TiltControl tilt={tilt} onTilt={onTilt} labels={labels} wrap />
        )}
      </div>
    </ModelErrorBoundary>
  );
}
