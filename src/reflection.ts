// Water reflection on the 3D bearing view (#118 B6; #93; gaps 2 and 4 of
// the light realism review): each light glitters on the sea in a column
// that runs from under her towards the viewer, broken up by chop.
//
// A wave facet reflects a light to the eye only when its slope is the one
// that bisects the light and the eye; how many facets have that slope is a
// Gaussian in it (the sun-glitter model). So calm water shows a mirror
// point, chop a long broken column. A facet catches the ray that left the
// lantern at the facet's own bearing from the lantern, not the viewer's, so
// at the vessel's end of the column the light mixes across every arc edge:
// dead ahead, red and green both reach the eye in the sheen. Pure: the
// shader is WaterReflection.tsx.

import type { PlacedLight } from './placement.js';
import { bearingInArc } from './placement.js';
import type { LightIntensity } from './sectorProfile.js';

/** The streak's greatest stretch towards the viewer, as a multiple of calm. */
export const MAX_STREAK = 6;
/** The widest the centreline blend scatters a facet's bearing, degrees. */
export const MAX_REFLECTION_BLEND = 10;
/** Chop when only the reflection is turned up: a light breeze's. */
export const DEFAULT_CHOP = 0.4;
/** The streak when only the reflection is turned up. */
export const DEFAULT_STREAK = 2;
/** Samples of bearing per light in the reflection's arc table: half-degrees. */
export const ARC_SAMPLES = 720;
/** Lights the shader carries; a display has fewer. */
export const MAX_REFLECTED = 16;

/** The calm sea's slope spread: a mirror image the size of the lantern. */
const CALM_ROUGHNESS = 0.012;
/** The fine roughness full chop adds to each facet's spread. */
const CHOP_ROUGHNESS = 0.05;
/** The rms wave slope at full chop: a fresh breeze's (Cox and Munk). */
const CHOP_SLOPE = 0.22;

/** The reflection as the canvas draws it. */
export interface WaterReflection {
  /** How bright the reflection is, 0 (none) .. 1. */
  strength: number;
  /** The waves, 0 (a flat calm, a mirror) .. 1 (a fresh breeze, broken up). */
  chop: number;
  /** How far the column stretches towards the viewer, 1 .. MAX_STREAK. */
  streak: number;
  /** Degrees by which spray and chop scatter the bearing a facet catches,
   *  0 .. MAX_REFLECTION_BLEND: red and green mix wider across the bow. */
  blend: number;
}

const clampOr = (n: number, lo: number, hi: number, fallback: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;

/** The reflection held to its ranges, or undefined when it draws nothing. */
export function waterReflection(
  strength: number,
  chop: number = DEFAULT_CHOP,
  streak: number = DEFAULT_STREAK,
  blend = 0,
): WaterReflection | undefined {
  const s = clampOr(strength, 0, 1, 0);
  if (s === 0) return undefined;
  return {
    strength: s,
    chop: clampOr(chop, 0, 1, DEFAULT_CHOP),
    streak: clampOr(streak, 1, MAX_STREAK, DEFAULT_STREAK),
    blend: clampOr(blend, 0, MAX_REFLECTION_BLEND, 0),
  };
}

/** The shader's slope terms: each facet's own spread (`roughness`), the rms
 *  slope of the waves under it (`waves`), and the stretch towards the viewer
 *  applied to both. */
export function glitterKernel(r: WaterReflection): {
  roughness: number;
  waves: number;
  stretch: number;
} {
  return {
    roughness: CALM_ROUGHNESS + CHOP_ROUGHNESS * r.chop,
    waves: CHOP_SLOPE * r.chop,
    stretch: r.streak,
  };
}

/** The relative bearing, degrees 0..360, of a point `dx` ahead of and `dz`
 *  to starboard of a light: the bearing the ray to it left the lantern at,
 *  on orbitPosition's convention (0 ahead, 90 the starboard beam). */
export function facetBearing(dx: number, dz: number): number {
  const deg = (Math.atan2(dz, dx) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** A position heeled `heel` degrees about her fore-and-aft axis (+x), as the
 *  canvas heels her: positive puts the starboard side (+z) down. */
export function heeled(
  p: readonly [number, number, number],
  heel: number,
): [number, number, number] {
  if (!heel || !Number.isFinite(heel)) return [p[0], p[1], p[2]];
  const a = (heel * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}

/** Each light's brightness by the bearing it shines at, ARC_SAMPLES to the
 *  turn, one row per light, as bytes 0..255 (the shader's arc table). It is
 *  `intensity` where the view has one, so the sector profile, range dropout
 *  and the defects reach the sheen too; else the hard arc. */
export function arcTable(
  placed: readonly PlacedLight[],
  intensity?: LightIntensity,
  samples = ARC_SAMPLES,
): Uint8Array {
  const out = new Uint8Array(placed.length * samples);
  placed.forEach((light, row) => {
    for (let i = 0; i < samples; i++) {
      const at = (i * 360) / samples;
      const k = intensity ? intensity(light, at) : Number(bearingInArc(at, light.arc));
      out[row * samples + i] = Math.round(255 * Math.min(1, Math.max(0, k || 0)));
    }
  });
  return out;
}
