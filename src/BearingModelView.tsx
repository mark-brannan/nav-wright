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
import { K_PRESCRIBED, rangeVisibility, sectorIntensity } from './sectorProfile.js';
import type { LightGlow } from './halo.js';
import { haloProfile } from './halo.js';
import { glowProfile } from './svg.js';
import { FLASH_ON_S, singleLanternIntensity } from './lantern.js';
import type { ModelLabels } from './modelLabels.js';
import { defaultModelLabels } from './modelLabels.js';
import type { SilhouetteVariant } from './silhouette.js';
import { DEFAULT_TILT } from './tilt.js';
import { lightElevation, verticalIntensity, verticalSectorFor } from './verticalSector.js';
import { filamentDivisions, filamentIntensity } from './filament.js';
import { defectHalo, defectIntensity, screenArc } from './defects.js';
import type { Horizon } from './ModelCanvas.js';
import { ThetaControl } from './ThetaControl.js';
import { TiltControl } from './TiltControl.js';

/** The mesh's opacity for a hull hint strength 0..1 at a range in nm. */
export function bearingHullOpacity(hullHint: number, rangeNm?: number): number {
  const s = Number.isFinite(hullHint) ? Math.min(1, Math.max(0, hullHint)) : 0;
  return s * hullHintOpacity(rangeNm);
}

/** The horizon brightness and haze height a seascape starts with. */
export const DEFAULT_HORIZON_GLOW = 0.5;
export const DEFAULT_HORIZON_HAZE = 0.4;

export function BearingModelView({
  modelUrl,
  hull,
  mesh,
  placed,
  facts,
  theta,
  onTheta,
  tilt = DEFAULT_TILT,
  onTilt,
  hullHint,
  range,
  sky = 0,
  sea = 0.1,
  seascape = false,
  horizonGlow = DEFAULT_HORIZON_GLOW,
  horizonHaze = DEFAULT_HORIZON_HAZE,
  time = 'night',
  silhouette,
  sectorProfile,
  rangeDropout = false,
  lightRangesNm,
  transmissivity = K_PRESCRIBED,
  glowSize = 1,
  glowFalloff = 0,
  rangeGlow = false,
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
  /** Relative bearing of the viewer, degrees. Decides which lights show. */
  theta: number;
  onTheta: (t: number) => void;
  /** Camera elevation above the waterline, degrees. Never changes which
   *  lights show: arcs are horizontal. With `verticalSector` it dims them. */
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
  /** Annex I §8's atmospheric transmissivity K, 0..1, per nautical mile:
   *  lower is thicker air, and rangeDropout loses a light sooner. Default
   *  K_PRESCRIBED, the value the luminous ranges are prescribed at. 3D only. */
  transmissivity?: number;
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
  /** Haze in the air, 0 (clear, the original) .. 1: widens each halo, up to
   *  three times, and softens it towards a full falloff. 3D only. */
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
  labels?: ModelLabels;
  /** Draw the dial and elevation slider under the picture. False when the page places its own. */
  controls?: boolean;
}): ReactElement {
  const [modelFailed, setModelFailed] = useState(false);
  // The silhouette is drawn from the waterline's level, so its elevation is 0.
  const viewTilt = silhouette ? 0 : tilt;
  const vertical = verticalSector ? verticalSectorFor(facts) : undefined;
  const bleed = filamentBleed > 0 ? filamentBleed : 0;
  const divisions = useMemo(() => (bleed ? filamentDivisions(placed) : undefined), [bleed, placed]);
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
          ? rangeVisibility(lightRangesNm?.[light.lightId], range, transmissivity)
          : 1) *
        (vertical ? verticalIntensity(lightElevation(at, viewTilt, heel), vertical) : 1) *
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
    singleLantern,
    placed,
    vertical,
    viewTilt,
    heel,
    divisions,
    bleed,
    screenSkew,
    saltedLens,
    tiredBulb,
  ]);
  const horizon = useMemo(
    (): Horizon | undefined =>
      seascape && time !== 'day'
        ? {
            color: skyColor(horizonGlow),
            sky: skyColor(sky),
            haze: Number.isFinite(horizonHaze) ? Math.min(1, Math.max(0, horizonHaze)) : 0,
          }
        : undefined,
    [seascape, time, horizonGlow, horizonHaze, sky],
  );
  const lightGlow = useMemo((): LightGlow | undefined => {
    if (
      glowSize === 1 &&
      glowFalloff === 0 &&
      !rangeGlow &&
      haze === 0 &&
      !(saltedLens > 0) &&
      !(tiredBulb > 0)
    )
      return undefined;
    return (light) =>
      defectHalo(
        light,
        haloProfile({
          glowSize,
          glowFalloff,
          haze,
          glow: rangeGlow ? glowProfile(lightRangesNm?.[light.lightId], range) : undefined,
        }),
        saltedLens,
        tiredBulb,
      );
  }, [glowSize, glowFalloff, rangeGlow, haze, lightRangesNm, range, saltedLens, tiredBulb]);

  const flat = (
    <BearingView
      hull={hull}
      placed={placed}
      theta={theta}
      onTheta={onTheta}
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
      theta={theta}
      onTheta={onTheta}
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
      ? placed.every((l) => lightIntensity(l, theta) === 0)
      : lightsInView(placed, theta).length === 0;

  return (
    <ModelErrorBoundary fallback={flat} onError={() => setModelFailed(true)}>
      <div className="bearing-view model-view">
        <div
          className={`scene-3d-stack ${day ? 'scene-3d-day' : 'scene-3d-night'}`}
          role="img"
          aria-label={labels.bearingAlt(Math.round(theta))}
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
              onTilt={onTilt}
              hull={hull.spec}
              topZ={mesh ? meshTopZ(mesh.proportions.lengthHeight) : undefined}
              inViewAt={theta}
              hullOpacity={day ? 1 : bearingHullOpacity(hullHint, range)}
              background={background}
              night={!day}
              pan={false}
              unlit={day}
              sea={day ? DAY_GROUND.sea : seaColor(sea)}
              horizon={horizon}
              lightIntensity={lightIntensity}
              lightGlow={lightGlow}
              flashesPerMinute={flashesPerMinute}
              flashOnSeconds={flashOnSeconds}
              heel={heel}
              silhouette={silhouette}
              blockSpec={hull.spec}
              label={labels.bearingAlt(Math.round(theta))}
              fallback={blank}
              loading={standIn}
              onError={() => setModelFailed(true)}
            />
          </Suspense>
          {noneInView && <p className="bearing-empty-overlay">{labels.bearingNoLights}</p>}
        </div>
        {controls && (
          <ThetaControl theta={theta} onTheta={onTheta} labels={labels} plan={hull.plan} />
        )}
        {controls && onTilt && !silhouette && (
          <TiltControl tilt={tilt} onTilt={onTilt} labels={labels} />
        )}
      </div>
    </ModelErrorBoundary>
  );
}
