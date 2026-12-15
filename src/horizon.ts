// The opt-in horizon of the 3D bearing view's sea (BearingModelView's
// `seascape`). No three.js here: the view builds a Horizon, the canvas draws it.

import { skyColor } from './BearingView.js';

/** The horizon brightness and haze height a seascape starts with. */
export const DEFAULT_HORIZON_GLOW = 0.5;
export const DEFAULT_HORIZON_HAZE = 0.4;

/** The sea runs from its own colour to `color` at its far edge, and a band of
 * haze stands on the horizon, `color` at the waterline fading to `sky` above. */
export interface Horizon {
  /** The horizon's colour. */
  color: string;
  /** The sky behind the haze: the band fades into it. */
  sky: string;
  /** The band's height, 0 (none) .. 1 (five of her lengths). */
  haze: number;
}

/** The horizon a view asks for: none unless `seascape` is on, and none by
 * day (day draws its own sea). `glow` reads as `sky` does (see skyColor); the
 * haze height is clamped to 0..1, nonsense reading as none. */
export function horizonFor(opts: {
  seascape: boolean;
  time: 'day' | 'night';
  horizonGlow: number;
  horizonHaze: number;
  sky: number;
}): Horizon | undefined {
  if (!opts.seascape || opts.time === 'day') return undefined;
  return {
    color: skyColor(opts.horizonGlow),
    sky: skyColor(opts.sky),
    haze: Number.isFinite(opts.horizonHaze) ? Math.min(1, Math.max(0, opts.horizonHaze)) : 0,
  };
}
