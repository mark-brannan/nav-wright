// The opt-in horizon of the 3D bearing view's sea (BearingModelView's
// `seascape`). No three.js here: the view builds a Horizon, the canvas draws it.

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
