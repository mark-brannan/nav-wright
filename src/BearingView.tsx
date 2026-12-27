// The exam-critical view: lights only, on black, seen from relative
// bearing theta. Sidelight and masthead light sector limits show live as
// theta sweeps — arcs come straight from lights.json via placement. With a
// sectorProfile the edges soften per Annex I §9(a) (sectorProfile.ts), the
// same profile the 3D view draws; without one, the exam's hard cut.
// The night seascape (horizon, sea, hull hint) is an opt-in extra, kept in
// its own block at the bottom of this file. By day (`time="day"`) the view
// is the daylit scene instead: sky, sea and hull in daylight colours, and
// the lights in view drawn unlit.

import { useId } from 'react';
import type { ReactElement } from 'react';
import { SCENE_FRAME, frameHolding, viewBox } from './frame.js';
import type { Hull } from './hulls.js';
import type { PlacedLight } from './placement.js';
import { lightsInView } from './placement.js';
import type { SceneLabels } from './labels.js';
import { defaultSceneLabels } from './labels.js';
import { ThetaControl } from './ThetaControl.js';
import { useDragRotate } from './rotate.js';
import { mergeLanterns } from './lantern.js';
import { Glow, glowProfile, UnlitLantern } from './svg.js';
import type { SectorProfile } from './sectorProfile.js';
import { sectorIntensity } from './sectorProfile.js';
import type { HullStyle } from './hullStyles.js';
import { useHullStylePaint } from './hullStyles.js';

const CX = 220;
const HORIZON = 150;
const SCALE = 150;
const ZSCALE = 95;
const LAMP_R = 5.5;

/** Where a hull stands in a bearing picture: the pixel her origin and
 *  waterline fall on, and px per fx/py unit and per z unit. */
export interface BearingFrame {
  x: number;
  horizon: number;
  scale: number;
  zScale: number;
}

const FRAME: BearingFrame = { x: CX, horizon: HORIZON, scale: SCALE, zScale: ZSCALE };

/** A point on a hull as seen from relative bearing theta. From ahead her
 *  starboard side is on the viewer's left. */
export function bearingPoint(
  p: { fx: number; py: number; z: number },
  theta: number,
  frame: BearingFrame = FRAME,
): [number, number] {
  const rad = (theta * Math.PI) / 180;
  return [
    frame.x + (p.fx * Math.sin(rad) - p.py * Math.cos(rad)) * frame.scale,
    frame.horizon - p.z * frame.zScale,
  ];
}

/** The lights in view from theta: by the hard cut, or with a sectorProfile
 *  each with the intensity it reads at there. */
export function lightsSeen(
  placed: PlacedLight[],
  theta: number,
  sectorProfile?: SectorProfile,
): (PlacedLight & { intensity?: number })[] {
  return sectorProfile
    ? placed
        .map((l) => ({ ...l, intensity: sectorIntensity(theta, l.arc, sectorProfile) }))
        .filter((l) => l.intensity > 0)
    : lightsInView(placed, theta);
}

type BearingSceneProps = {
  hull: Hull;
  placed: PlacedLight[];
  theta: number;
  onTheta: (t: number) => void;
  /** Hull hint strength, 0 (off) .. 1 (plain to see); range fades it further. */
  hullHint: number;
  /** Range to her in nautical miles; fades the hull hint (see hullHintOpacity). */
  range?: number;
  /** Background, 0 (black, the exam default) .. 1 (a lighter night blue). See skyColor. Night only. */
  sky?: number;
  /** Opt-in night seascape: a horizon and a sea under the lights. Default: lights only on black. Day always draws its sea. */
  seascape?: boolean;
  /** The seascape's sea, 0 (black) .. 1 (deep navy), as BearingModelView's
   *  `sea` (see seaColor). Default: the seascape's own palette, or the
   *  style's. Night only. */
  sea?: number;
  /** `day` draws the daylit scene: daylight sky, sea and hull (the style's
   *  day palette, or the stylesheet's day tokens) at full strength, and the
   *  lights in view unlit. Default: night. */
  time?: 'day' | 'night';
  /** Draw a combined fixture (tricolor) as one lantern in the colour facing the viewer. Default off: one dot per sector. */
  singleLantern?: boolean;
  /** Scale each glow by the light's range (`lightRangesNm`, by lightId) and the viewing `range`. Default off: every glow alike. */
  rangeGlow?: boolean;
  /** Rule 22 range in nautical miles by lightId, from lights.json visibility. Used by rangeGlow. */
  lightRangesNm?: Record<string, number>;
  /** Annex I §9(a) edge profiles (see sectorProfile.ts, ANNEX_I_PROFILE): each
   *  light fades across its arc limits instead of cutting hard. Default: the
   *  hard cut, in arc or not. */
  sectorProfile?: SectorProfile;
  /** Flash rate in flashes per minute for flashing lights (see declaredFlashRate). Default: the stylesheet's cycle. */
  flashesPerMinute?: number;
  labels?: SceneLabels;
  /** Paint the hull hint and seascape in one of `hullStyles`. Default: the base look. At night the lights and sky are the same in every style. */
  style?: HullStyle;
};

export function BearingView({
  controls = true,
  ...props
}: BearingSceneProps & {
  /** Draw the dial under the picture. False when the page places one itself. */
  controls?: boolean;
}): ReactElement {
  const { hull, theta, onTheta, labels = defaultSceneLabels } = props;
  return (
    <div className="bearing-view">
      <BearingScene {...props} />
      {controls && (
        <ThetaControl theta={theta} onTheta={onTheta} labels={labels} plan={hull.plan} />
      )}
    </div>
  );
}

/** The bearing view's picture without its dial: what the 3D bearing view
 *  shows while three.js and the model load. */
export function BearingScene({
  hull,
  placed,
  theta,
  onTheta,
  hullHint,
  range,
  sky = 0,
  seascape = false,
  sea,
  time = 'night',
  singleLantern = false,
  rangeGlow = false,
  lightRangesNm,
  sectorProfile,
  flashesPerMinute,
  labels = defaultSceneLabels,
  style,
}: BearingSceneProps): ReactElement {
  const drag = useDragRotate<SVGSVGElement>(theta, onTheta);
  const day = time === 'day';
  const paint = useHullStylePaint(style, 'bearing', time);
  const visible = lightsSeen(placed, theta, sectorProfile);
  const projected = (singleLantern ? mergeLanterns(visible, theta) : visible).map((l) => {
    const [x, y] = bearingPoint(l, theta);
    return { light: l, x, y, intensity: l.intensity ?? 1 };
  });

  // a light's height on the picture does not turn with theta: every light
  // placed is held, seen from here or not
  const f = frameHolding(
    SCENE_FRAME,
    placed.map((l) => ({ y: bearingPoint(l, theta)[1], r: LAMP_R })),
  );

  return (
    <svg
      viewBox={viewBox(f)}
      role="img"
      aria-label={labels.bearingAlt(Math.round(theta))}
      className="scene-svg scene-svg-black"
      style={{ touchAction: 'pan-y', cursor: 'grab', ...paint.vars }}
      {...drag}
    >
      {paint.defs}
      <rect
        className="bearing-sky"
        x={f.x}
        y={f.y}
        width={f.w}
        height={f.h}
        fill={day ? 'var(--bearing-sky)' : skyColor(sky)}
      />
      {day ? (
        <Seascape fill="var(--bearing-sea)" horizon="var(--bearing-horizon)" x={f.x} width={f.w} />
      ) : (
        seascape && <Seascape sea={sea} x={f.x} width={f.w} />
      )}
      {day ? (
        <HullHint hull={hull} theta={theta} strength={1} styled />
      ) : (
        hullHint > 0 && (
          <HullHint hull={hull} theta={theta} range={range} strength={hullHint} styled={!!style} />
        )
      )}
      {projected.map((p) =>
        day ? (
          <UnlitLantern key={p.light.key} x={p.x} y={p.y} color={p.light.color} />
        ) : (
          <Glow
            key={p.light.key}
            x={p.x}
            y={p.y}
            color={p.light.color}
            flashing={p.light.character === 'flashing'}
            flashesPerMinute={flashesPerMinute}
            glow={rangeGlow ? glowProfile(lightRangesNm?.[p.light.lightId], range) : undefined}
            intensity={p.intensity}
            r={LAMP_R}
          />
        ),
      )}
      {projected.length === 0 && !day && (
        <text x={CX} y={f.y + f.h / 2} textAnchor="middle" className="bearing-empty">
          {labels.bearingNoLights}
        </text>
      )}
    </svg>
  );
}

// --- seascape (opt-in) ------------------------------------------------------
// Everything that turns the lights-only view into a night at sea lives in
// this block: the sky, the horizon, the sea, and the range-faded hull
// silhouette. The sky is black unless the viewer lifts it, so the lights stay
// the only spectacle by default. BearingView above only decides whether to
// mount these.

/** The sky at full brightness: a lighter night blue. Black is brightness 0. */
export const SKY_LIGHT: readonly [number, number, number] = [0x3a, 0x65, 0x93];

/** Background colour for a sky brightness 0..1 (clamped): black to SKY_LIGHT. */
export function skyColor(brightness: number): string {
  const t = Number.isFinite(brightness) ? Math.min(1, Math.max(0, brightness)) : 0;
  return `#${SKY_LIGHT.map((c) =>
    Math.round(c * t)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`;
}

/** The sea at full brightness: a deep navy. Black is brightness 0. */
export const SEA_LIGHT: readonly [number, number, number] = [0x16, 0x38, 0x78];

/** Sea colour for a brightness 0..1 (clamped): black to SEA_LIGHT. */
export function seaColor(brightness: number): string {
  const t = Number.isFinite(brightness) ? Math.min(1, Math.max(0, brightness)) : 0;
  return `#${SEA_LIGHT.map((c) =>
    Math.round(c * t)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`;
}

/** Moonlight reaches this far: the hull hint is at full strength here and nearer. */
export const HULL_HINT_NEAR_NM = 0.5;
/** ... and is gone by this range. */
export const HULL_HINT_FAR_NM = 3;

/** Hull hint opacity for a range in nautical miles: 1 at 0.5 nm and nearer,
 *  falling linearly to 0 at 3 nm and beyond. No range given: full strength. */
export function hullHintOpacity(rangeNm?: number): number {
  if (rangeNm === undefined || Number.isNaN(rangeNm)) return 1;
  const t = (HULL_HINT_FAR_NM - rangeNm) / (HULL_HINT_FAR_NM - HULL_HINT_NEAR_NM);
  return Math.min(1, Math.max(0, t));
}

/** The hull's silhouette as seen from relative bearing theta, in the view's
 *  coordinates, standing on the waterline (the frame's horizon). The plan outline
 *  projects to a horizontal extent: her length abeam, her beam end-on. The
 *  bow end rakes in proportion to how far abeam she is, so the shape reads
 *  as bow or stern before any light is read. */
export function hullSilhouette(
  hull: Hull,
  theta: number,
  frame: BearingFrame = FRAME,
): [number, number][] {
  const sin = Math.sin((theta * Math.PI) / 180);
  const xs = hull.plan.map(([fx, py]) => bearingPoint({ fx, py, z: 0 }, theta, frame)[0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const height = hull.spec.sideLightZ * frame.zScale * 0.8;
  const extent = maxX - minX;
  const tuck = Math.min(extent * 0.1, height * 0.4);
  const rake = Math.min(extent * 0.25, height * 1.2) * Math.abs(sin);
  const bowRight = sin >= 0;
  const left = tuck + (bowRight ? 0 : rake);
  const right = tuck + (bowRight ? rake : 0);
  const top = frame.horizon - height;
  return [
    [minX, frame.horizon],
    [minX + left, top],
    [maxX - right, top],
    [maxX, frame.horizon],
  ];
}

/** How much darker the seascape's sea is at the foot of the view than at
 *  the horizon, as a share of its brightness: the default palette's ratio. */
export const SEA_FOOT = 0.3;

/** The sea and its horizon. `fill` paints the sea in one paint (the day
 *  palette); otherwise it shades from the horizon down, from `sea` (see
 *  seaColor) or, without one, the seascape's custom properties. */
export function Seascape({
  sea,
  fill,
  horizon = 'var(--bearing-horizon, #1b2a42)',
  x = 0,
  width = 440,
  height = 240,
  y = HORIZON,
}: {
  sea?: number;
  fill?: string;
  horizon?: string;
  /** the picture's left edge, width and foot, and the y its horizon stands at */
  x?: number;
  width?: number;
  height?: number;
  y?: number;
}): ReactElement {
  const id = `${useId()}-sea`;
  const shaded = sea === undefined || !Number.isFinite(sea);
  return (
    <>
      {fill === undefined && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0"
              stopColor={shaded ? 'var(--bearing-sea-near, #0a1424)' : seaColor(sea)}
            />
            <stop
              offset="1"
              stopColor={shaded ? 'var(--bearing-sea-far, #03060b)' : seaColor(sea * SEA_FOOT)}
            />
          </linearGradient>
        </defs>
      )}
      <rect
        className="bearing-sea"
        x={x}
        y={y}
        width={width}
        height={height - y}
        fill={fill ?? `url(#${id})`}
      />
      <line
        className="bearing-horizon"
        x1={x}
        y1={y}
        x2={x + width}
        y2={y}
        stroke={horizon}
        strokeWidth={1}
      />
    </>
  );
}

export function HullHint({
  hull,
  theta,
  range,
  strength,
  styled,
  frame,
}: {
  hull: Hull;
  theta: number;
  range?: number;
  strength: number;
  styled: boolean;
  frame?: BearingFrame;
}): ReactElement | null {
  const opacity = Math.min(1, strength) * hullHintOpacity(range);
  if (opacity <= 0) return null;
  const d = hullSilhouette(hull, theta, frame)
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  return (
    <path
      className="bearing-hull-hint"
      d={`${d} Z`}
      fill={styled ? 'var(--hint-fill)' : '#3a4a60'}
      stroke={styled ? 'var(--hint-stroke)' : '#607898'}
      strokeWidth={1}
      opacity={opacity.toFixed(3)}
    />
  );
}
// --- end seascape -----------------------------------------------------------
