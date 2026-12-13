// How bright a light reads from a bearing and a range, 0..1, for the 3D
// bearing view's prototype tuning surface (#118). Leaving it off keeps the
// exam's hard cut: in arc or not (bearingInArc).
//
// Horizontal: Annex I §9(a). An arc edge on the bow (a sidelight's forward
// limit) holds full intensity to the limit and cuts off 1 to 3 degrees
// outside it (§9(a)(i)). Every other edge (masthead, sternlight, towing, a
// sidelight's aft limit) holds full to 5 degrees inside, may fall by half at
// the limit, and cuts off at most 5 degrees outside (§9(a)(ii)). The fall is
// linear: "shall decrease steadily".
//
// Range: Annex I §8. A light of luminous range D sits exactly at the eye's
// threshold at D in the air §8 prescribes (K_PRESCRIBED). In air of
// transmissivity K, at d, its illuminance over the threshold is
// (D/d)^2 * K^d / K_PRESCRIBED^D, so it fades out past its reach instead of
// holding a floor, and thicker air brings the reach in.
//
// Visibility: one value, K, is the air. It sets the range dropout above and
// the haze round each light (airHaze), and in thick air a white light looms
// past the reach of its point while a coloured one does not (loomReach).

import type { Arc } from 'colregs-engine/schema';
import type { PlacedLight } from './placement.js';

/** How bright a light reads, 0..1, from relative bearing `theta`. */
export type LightIntensity = (light: PlacedLight, theta: number) => number;

/** One arc edge, in degrees of bearing from the limit. */
export interface EdgeProfile {
  /** Degrees inside the limit where the fall towards the limit begins. */
  inside: number;
  /** Intensity at the limit itself, 0..1. */
  atLimit: number;
  /** Degrees outside the limit where the light is gone. */
  outside: number;
}

export interface SectorProfile {
  /** An edge on the bow: the sidelights' forward limit, §9(a)(i). */
  forward: EdgeProfile;
  /** Every other edge, §9(a)(ii). */
  aft: EdgeProfile;
}

/** Annex I's envelope, with the open choices set mid-way: a 2 degree cut-off
 *  forward (1 to 3 allowed); the full 50% fall and a 5 degree tail aft. */
export const ANNEX_I_PROFILE: SectorProfile = {
  forward: { inside: 0, atLimit: 1, outside: 2 },
  aft: { inside: 5, atLimit: 0.5, outside: 5 },
};

/** Annex I §8 atmospheric transmissivity for prescribed lights. */
export const K_PRESCRIBED = 0.8;

const norm = (deg: number) => ((deg % 360) + 360) % 360;
const onBow = (deg: number) => norm(deg) === 0;

function insideEdge(d: number, p: EdgeProfile): number {
  if (d >= p.inside) return 1;
  return p.atLimit + ((1 - p.atLimit) * d) / p.inside;
}

function outsideEdge(d: number, p: EdgeProfile): number {
  if (!(p.outside > 0) || d >= p.outside) return 0;
  return p.atLimit * (1 - d / p.outside);
}

/** Intensity 0..1 of a light with `arc` seen from relative `bearing`. A null
 *  arc (torch, deck lights) and a full circle are 1 everywhere. `fitted` is
 *  the arc whose edges say which is forward, when `arc` has had an edge
 *  moved off the bow (a skewed screen, defects.ts). */
export function sectorIntensity(
  bearing: number,
  arc: Arc | null | undefined,
  profile: SectorProfile = ANNEX_I_PROFILE,
  fitted: Arc = arc ?? { from_deg: 0, to_deg: 360 },
): number {
  if (arc == null) return 1;
  const { from_deg: f, to_deg: t } = arc;
  let extent = t - f;
  if (extent <= 0) extent += 360;
  if (extent >= 360) return 1;
  const fromEdge = onBow(fitted.from_deg) ? profile.forward : profile.aft;
  const toEdge = onBow(fitted.to_deg) ? profile.forward : profile.aft;
  const rel = norm(bearing - f);
  if (rel <= extent) return Math.min(insideEdge(rel, fromEdge), insideEdge(extent - rel, toEdge));
  return Math.max(outsideEdge(rel - extent, toEdge), outsideEdge(360 - rel, fromEdge));
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Opacity 0..1 of a light of luminous range `reachNm` seen at `viewingNm`
 *  through air of transmissivity `k`. At K_PRESCRIBED: full well inside the
 *  reach, faint at it (the eye's threshold), gone a little beyond; thicker
 *  air loses it sooner. Unknown reach or range: 1. */
export function rangeVisibility(
  reachNm: number | undefined,
  viewingNm: number | undefined,
  k: number = K_PRESCRIBED,
): number {
  if (reachNm === undefined || !(reachNm > 0)) return 1;
  if (viewingNm === undefined || !Number.isFinite(viewingNm)) return 1;
  if (viewingNm <= 0) return 1;
  const overThreshold = ((reachNm / viewingNm) ** 2 * k ** viewingNm) / K_PRESCRIBED ** reachNm;
  // log2: 8x the threshold is full, the threshold itself about 0.16, half of it nothing
  return smoothstep(-1, 3, Math.log2(overThreshold));
}

/** The contrast at which a dark object is lost against the sky, for
 *  meteorological visibility (Koschmieder's 5%). */
const CONTRAST_THRESHOLD = 0.05;

/** Fog: meteorological visibility under 1 km, in nautical miles. */
export const FOG_NM = 1 / 1.852;

/** Meteorological visibility in nautical miles for transmissivity `k` per
 *  nautical mile: where a dark object's contrast falls to 5%. K_PRESCRIBED
 *  is about 13.4 nm; clear air (k 1 or more) is Infinity. */
export function visibilityNm(k: number): number {
  if (!Number.isFinite(k) || k >= 1) return Infinity;
  if (!(k > 0)) return 0;
  return Math.log(CONTRAST_THRESHOLD) / Math.log(k);
}

/** The visibility of the air the luminous ranges assume, in nautical miles. */
const PRESCRIBED_NM = visibilityNm(K_PRESCRIBED);

/** The haze, 0..1, that air of transmissivity `k` lays round each light:
 *  none at K_PRESCRIBED or clearer, the air the luminous ranges assume,
 *  rising with the log of the visibility lost to 1 in fog (FOG_NM). The
 *  curve between is a tuning choice for the halo, not a measured law. */
export function airHaze(k: number = K_PRESCRIBED): number {
  const v = visibilityNm(k);
  if (v >= PRESCRIBED_NM) return 0;
  if (v <= FOG_NM) return 1;
  return Math.log(PRESCRIBED_NM / v) / Math.log(PRESCRIBED_NM / FOG_NM);
}

/** How much further than its point a white light looms at full `loom` in
 *  fog: 1 + LOOM_REACH times its luminous range. */
export const LOOM_REACH = 1;

/** The reach in nautical miles of what a light of luminous range `reachNm`
 *  and colour `color` shows in air of transmissivity `k`. In mist, white
 *  looms beyond its range while colour does not (gap 6 of
 *  docs/research/2026-10-17-nav-light-realism-gaps): a tuning model, not a
 *  measured one, that stretches a white light's reach with airHaze(k) and
 *  `loom` 0..1, up to 1 + LOOM_REACH times, and leaves any other colour's
 *  reach its own. Loom 0, the default, or air at K_PRESCRIBED or clearer:
 *  the reach itself. Feed the result to rangeVisibility for the glow; the
 *  point stays rangeVisibility(reachNm). */
export function loomReach(
  reachNm: number | undefined,
  color: string,
  k: number = K_PRESCRIBED,
  loom = 0,
): number | undefined {
  if (reachNm === undefined || color !== 'white') return reachNm;
  const l = Number.isFinite(loom) ? Math.min(1, Math.max(0, loom)) : 0;
  return reachNm * (1 + LOOM_REACH * l * airHaze(k));
}

/** The point's share, 0..1, of what a looming light shows at `viewingNm`:
 *  rangeVisibility of its own reach over that of its loomReach. 1 where it
 *  does not loom; under 1 where the glow outlasts the point; 0 where only
 *  the glow is left. */
export function loomCore(
  reachNm: number | undefined,
  color: string,
  viewingNm: number | undefined,
  k: number = K_PRESCRIBED,
  loom = 0,
): number {
  const glow = rangeVisibility(loomReach(reachNm, color, k, loom), viewingNm, k);
  const point = rangeVisibility(reachNm, viewingNm, k);
  return glow > point ? point / glow : 1;
}
