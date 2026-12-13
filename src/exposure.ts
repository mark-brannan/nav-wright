// Exposure and bloom on the 3D canvas (#118 B2): the camera's exposure, in
// stops, and the glare a lens spreads round a bright light. At their defaults
// the canvas draws as it always has, with no post-processing pass at all; see
// PostEffects.tsx for the pass itself.

/** Exposure in stops either side of none; each stop doubles or halves the light. */
export const MAX_EXPOSURE = 4;
/** How far the bloom spreads, 0 (tight round the light) .. 1 (wide). */
export const DEFAULT_BLOOM_RADIUS = 0.4;
/** The luminance, 0..1, below which nothing blooms. 0: everything blooms in
 *  proportion to its brightness, as a lens scatters it. */
export const DEFAULT_BLOOM_THRESHOLD = 0;
export const MAX_BLOOM = 3;

/** The linear gain for an exposure in stops; nonsense reads as none. */
export function exposureGain(stops: number): number {
  if (!Number.isFinite(stops)) return 1;
  return 2 ** Math.min(MAX_EXPOSURE, Math.max(-MAX_EXPOSURE, stops));
}

function clampOr(n: number, lo: number, hi: number, fallback: number): number {
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
}

/** The bloom's strength (0..MAX_BLOOM), radius and threshold (0..1), held to
 *  their ranges; nonsense reads as the default. */
export function bloomSettings(
  strength: number,
  radius: number,
  threshold: number,
): { strength: number; radius: number; threshold: number } {
  return {
    strength: clampOr(strength, 0, MAX_BLOOM, 0),
    radius: clampOr(radius, 0, 1, DEFAULT_BLOOM_RADIUS),
    threshold: clampOr(threshold, 0, 1, DEFAULT_BLOOM_THRESHOLD),
  };
}

/** Whether the canvas needs the post-processing pass: only when the exposure
 *  or the bloom moves off its default, so the default picture is untouched. */
export function postEffectsOn(exposure: number, bloom: number): boolean {
  return exposureGain(exposure) !== 1 || (Number.isFinite(bloom) && bloom > 0);
}
