// Glare that grows as she closes (#118 B4; gap 13 of the light realism
// review): the halo round each light on the 3D bearing view sized by how
// much of the light reaches the eye, which falls as 1/d² with the range to
// her, not by the light's rated reach. Close up a light dazzles: a wide halo,
// its colour washed towards white. At range every light is a point, and only
// brightness and colour tell one from another.
//
// Strength 0 draws the halo the view draws today; 1 is the 1/d² law alone,
// in place of the reach-sized glow (glowProfile).

import type { PlacedLight } from './placement.js';
import type { HaloProfile } from './halo.js';
import type { GlowProfile } from './svg.js';
import { FLAT_GLOW, lightFill } from './svg.js';
import { mixHex } from './defects.js';

/** The range, nm, at which full glare draws the original halo. */
export const GLARE_REF_NM = 1;
/** The widest the glare draws a halo, as a multiple of the original. */
export const MAX_GLARE = 6;
/** Ranges closer than this, nm, read as this: point-blank has no 1/d². */
export const MIN_GLARE_NM = 0.05;
/** How far towards white full glare washes a dazzling light's colour. */
export const GLARE_WASH = 0.6;

const unit = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** How wide the glare is at `rangeNm`, as a multiple of the original halo:
 *  the light at the eye, (GLARE_REF_NM / range)², eased to MAX_GLARE so it
 *  keeps growing all the way in. 1 at GLARE_REF_NM. */
export function glareSize(rangeNm: number): number {
  const d = Math.max(MIN_GLARE_NM, rangeNm);
  const e = (GLARE_REF_NM / d) ** 2;
  return (MAX_GLARE * e) / (MAX_GLARE - 1 + e);
}

/** One light's glare: its glow, how far its colour washes towards white,
 *  and the least falloff its halo takes (see haloProfile). */
export interface Glare {
  glow: GlowProfile;
  wash: number;
  falloff: number;
}

/** One light's glow with closing glare at `strength` 0..1 mixed in: scale
 *  and opacity go from `glow` (today's: flat, or sized by reach) at 0 to the
 *  1/d² glare at 1; `wash` is how far its colour goes towards white; and the
 *  halo fades from its centre by `strength`, as glare does, rather than
 *  drawing a flat disc. Without a range there is no glare. */
export function closingGlare(
  glow: GlowProfile = FLAT_GLOW,
  rangeNm: number | undefined,
  strength: number,
): Glare {
  const s = unit(strength);
  if (s === 0 || rangeNm === undefined || !Number.isFinite(rangeNm)) {
    return { glow, wash: 0, falloff: 0 };
  }
  const g = glareSize(rangeNm);
  return {
    glow: {
      scale: glow.scale ** (1 - s) * g ** s,
      opacity: glow.opacity ** (1 - s) * Math.min(1, g) ** s,
    },
    wash: g > 1 ? GLARE_WASH * s * (1 - 1 / g) : 0,
    falloff: s,
  };
}

/** The halo with the glare's falloff and wash on it: softened towards its
 *  edge, and its colour, bead and halo alike, washed towards white, as the
 *  dazzle swamps the lens's colour. */
export function glareHalo(light: PlacedLight, halo: HaloProfile, glare: Glare): HaloProfile {
  const w = unit(glare.wash);
  const f = unit(glare.falloff);
  if (w === 0 && f === 0) return halo;
  return {
    ...halo,
    falloff: 1 - (1 - halo.falloff) * (1 - f),
    ...(w > 0 ? { color: mixHex(halo.color ?? lightFill(light.color), '#ffffff', w) } : {}),
  };
}
