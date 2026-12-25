// Her own lights on her own hull (#118 B7, gap 14 of the realism review):
// each lantern lights the deck, rail and topsides round it, in its own
// colour, on its own side of its screens, so at night a lit hull shows red
// on the port bow, green on the starboard, white on the foredeck under the
// masthead light and on her stern under the sternlight. Pure, so a test can
// pin which way each lantern casts; HullLight in ModelCanvas mounts the
// three.js light.
//
// A lantern's arc is horizontal, three's spot cone is round, and every
// lantern is seated on the surface it would light, so a cone the width of
// the arc, level, would only graze her and light nothing. The cast is
// therefore a spot aimed down the middle of the arc but tipped CAST_DIP
// below the horizon, full strength within half the arc of its axis and
// fading out CAST_FADE further on, cast from just proud of its seat
// (castFrom). What lies on the screened side of a lantern stays dark (the
// sternlight never lights her deckhouse); the price is that the cone is
// round, not a horizontal fan, so near the horizon it reaches a few degrees
// past the arc. An all-round light, or one with no arc, is a point light.

import type { Arc } from 'colregs-engine/schema';
import { HALO_RADIUS } from './halo.js';

/** How one lantern casts on her: a screened hemisphere, or all round. */
export type LightCast =
  | { kind: 'point' }
  | {
      kind: 'spot';
      /** Unit vector in her frame (+x the bow, +y up, +z starboard): down
       *  the middle of the arc, CAST_DIP below the horizon. */
      direction: [number, number, number];
      /** three's cone half-angle, radians: half the arc plus CAST_FADE, a
       *  hemisphere at most. */
      angle: number;
      /** three's penumbra, 0..1: full strength within half the arc of the
       *  axis, fading to nothing CAST_FADE further out. */
      penumbra: number;
    };

const DEG = Math.PI / 180;

/** How far below the horizon each screened lantern is aimed, degrees: her
 *  hull lies below her lanterns, and above them is only her own rig. */
export const CAST_DIP = 30;
/** Degrees past full strength over which a screened lantern's cast fades
 *  out: full within half its arc of the axis, gone CAST_FADE further on.
 *  Never past a hemisphere. */
export const CAST_FADE = 10;

/** How a lantern with this arc casts on her. Bearings are relative, 0 ahead,
 * 90 her starboard beam, as everywhere else (see bearingInArc). */
export function lightCast(arc: Arc | null | undefined): LightCast {
  if (arc == null) return { kind: 'point' };
  let extent = arc.to_deg - arc.from_deg;
  if (extent <= 0) extent += 360;
  if (extent >= 360) return { kind: 'point' };
  const mid = (arc.from_deg + extent / 2) * DEG;
  const dip = CAST_DIP * DEG;
  const level = Math.cos(dip);
  const angle = Math.min(90, extent / 2 + CAST_FADE);
  const full = Math.min(extent / 2, angle - CAST_FADE);
  return {
    kind: 'spot',
    direction: [Math.cos(mid) * level, -Math.sin(dip), Math.sin(mid) * level],
    angle: angle * DEG,
    penumbra: 1 - full / angle,
  };
}

/** How far out from its seat a screened lantern casts, in bead radii: the
 * edge of its drawn halo (HALO_RADIUS), level, towards the middle of its arc. */
export const CAST_STANDOFF = HALO_RADIUS;

/** Where a lantern casts from: its seat, or, behind a screen, CAST_STANDOFF
 * beads out from it towards its arc. Cast from the seat itself, a lantern
 * only grazes the rail or transom it sits on and lights none of it; on the
 * stand-in meshes nothing stands before it to catch the light, as a pulpit
 * or a stern rail would. */
export function castFrom(
  seat: [number, number, number],
  cast: LightCast,
  bead: number,
): [number, number, number] {
  if (cast.kind === 'point') return seat;
  const [x, , z] = cast.direction;
  const out = (CAST_STANDOFF * bead) / Math.hypot(x, z);
  return [seat[0] + out * x, seat[1], seat[2] + out * z];
}

/** The distance, as a fraction of her length, at which a lantern at
 * `lightsOnHull` 1 lights a face square-on as brightly as the full moon's
 * key light does at night. Nearer is brighter, by 1/d². */
export const HULL_LIGHT_REACH = 0.3;
/** The night key light's intensity at full moon (ModelCanvas). */
export const MOON_KEY = 0.35;
/** Past this fraction of her length a lantern lights nothing: it lights her,
 * not the sea round her. */
export const HULL_LIGHT_CUTOFF = 0.8;

/**
 * A lantern's three.js intensity, in candela, for `lightsOnHull` 0..1 on a
 * hull `worldLength` long in world units: at HULL_LIGHT_REACH of her length
 * it lights a face as the full moon's key light does, times `lightsOnHull`.
 * Nonsense or below zero is off; above 1 is held at 1.
 */
export function hullLightIntensity(lightsOnHull: number, worldLength: number): number {
  const s = Number.isFinite(lightsOnHull) ? Math.min(1, Math.max(0, lightsOnHull)) : 0;
  if (!(worldLength > 0) || !Number.isFinite(worldLength)) return 0;
  const reach = HULL_LIGHT_REACH * worldLength;
  return s * MOON_KEY * reach * reach;
}

/** The night lights' share of themselves at `moon`, 0 (a moonless night,
 * where only her own lights light her) .. 1 (the full moon, the default).
 * Nonsense reads as the default. */
export function moonShare(moon: number | undefined): number {
  if (moon === undefined || !Number.isFinite(moon)) return 1;
  return Math.min(1, Math.max(0, moon));
}
