// The deck line: the datum Annex I measures "above the hull" from (1(a): the
// uppermost continuous deck, vertically beneath the light). Each hull's
// `deck` must follow its own drawing, and every light station must stand on
// or above it, so every placed light has a height above the hull to check.

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { allHulls, deckZAt, type Hull } from '../src/hulls.js';

const hulls = Object.entries(allHulls);

/** The drawing's shell: its lowest hull-filled shape, as the lofter reads it. */
function shellOf(hull: Hull): [number, number][] {
  const svg = renderToStaticMarkup(<hull.Profile />);
  const solids: [number, number][][] = [];
  for (const m of svg.matchAll(/<path\b[^>]*>/g)) {
    if (!m[0].includes('fill="var(--hull-fill)"')) continue;
    const d = /\sd="([^"]*)"/.exec(m[0])?.[1] ?? '';
    const pts = [...d.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map(
      (p) => [(+p[1] - 220) / 185, (185 - +p[2]) / 150] as [number, number],
    );
    if (pts.length >= 3) solids.push(pts);
  }
  const low = (p: [number, number][]) => Math.min(...p.map((q) => q[1]));
  return solids.sort((a, b) => low(a) - low(b))[0];
}

/** Where the vertical line at fx crosses the shell: [bottom, top]. */
function extentAt(poly: [number, number][], fx: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    if (fx < Math.min(x1, x2) || fx > Math.max(x1, x2)) continue;
    const z = x1 === x2 ? Math.max(z1, z2) : z1 + ((fx - x1) / (x2 - x1)) * (z2 - z1);
    lo = Math.min(lo, x1 === x2 ? Math.min(z1, z2) : z);
    hi = Math.max(hi, z);
  }
  return [lo, hi];
}

// The drawing is in whole SVG units rounded to 0.1, so about 0.001 in z.
const DRAWN = 0.002;

describe('hull deck line', () => {
  it('deckZAt interpolates and is level beyond the ends', () => {
    const spec = {
      deck: [
        [-0.8, 0.2],
        [0, 0.1],
        [0.8, 0.3],
      ] as const,
    };
    expect(deckZAt(spec, -1)).toBe(0.2);
    expect(deckZAt(spec, -0.4)).toBeCloseTo(0.15, 12);
    expect(deckZAt(spec, 0.4)).toBeCloseTo(0.2, 12);
    expect(deckZAt(spec, 1)).toBe(0.3);
  });

  it.each(hulls)('%s: the deck runs stern to bow', (_n, hull) => {
    const xs = hull.spec.deck.map(([x]) => x);
    expect(xs.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });

  it.each(hulls)('%s: the deck lies in the drawn hull and is its top amidships', (_n, hull) => {
    const s = hull.spec;
    const shell = shellOf(hull);
    const xs = shell.map(([x]) => x);
    // stern to bow, inside the drawn hull (a station may sit at its very end)
    const aft = Math.max(s.sternX, Math.min(...xs) + 1e-6);
    const fwd = Math.min(s.bowX, Math.max(...xs) - 1e-6);
    for (let i = 0; i <= 40; i++) {
      const fx = aft + ((fwd - aft) * i) / 40;
      const [lo, hi] = extentAt(shell, fx);
      const z = deckZAt(s, fx);
      expect(z, `fx ${fx.toFixed(3)}`).toBeLessThanOrEqual(hi + DRAWN);
      expect(z, `fx ${fx.toFixed(3)}`).toBeGreaterThanOrEqual(lo - DRAWN);
    }
    // the sheer amidships is the deck: no hull draws a raised part there
    expect(deckZAt(s, 0)).toBeCloseTo(extentAt(shell, 0)[1], 2);
  });

  it.each(hulls)('%s: every light station stands on or above the deck', (_n, hull) => {
    const s = hull.spec;
    const stations: [string, number, number][] = [
      ['stern', s.sternX, s.sternZ],
      ['sidelights', s.sideLightX, s.sideLightZ],
      ['masthead', s.mastX, s.mastTopZ],
      ['after masthead', s.aftMastX, s.aftMastTopZ],
    ];
    for (const [name, fx, z] of stations)
      expect(z, name).toBeGreaterThanOrEqual(deckZAt(s, fx) - 1e-12);
  });
});
