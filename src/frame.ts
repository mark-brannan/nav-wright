// The frame of a flat view. Annex I sets a light's height in metres, so on a
// short vessel a light can stand far above her hull: a frame of fixed height
// would cut it off, and the viewer would read a different signal.

/** An SVG viewBox. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The profile's and the bearing view's frame. */
export const SCENE_FRAME: Frame = { x: 0, y: 0, w: 440, h: 240 };

/** `base`, grown upward and about its centre, at the same shape, until every
 *  light (centred at `y`, drawn at radius `r`) and its inner glow stand below
 *  the top edge; `base` itself when they already do. Pass every light placed,
 *  not only those in view, so the frame holds still as the viewer moves. */
export function frameHolding(base: Frame, lights: readonly { y: number; r: number }[]): Frame {
  const y = Math.min(base.y, ...lights.map((l) => l.y - 1.5 * l.r));
  if (y === base.y) return base;
  const h = base.y + base.h - y;
  const w = (h * base.w) / base.h;
  return { x: base.x - (w - base.w) / 2, y, w, h };
}

export function viewBox(f: Frame): string {
  return `${f.x} ${f.y} ${f.w} ${f.h}`;
}
