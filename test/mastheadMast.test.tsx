// Every masthead light stands on a mast: wherever Annex I puts a required
// masthead light at any length its hull is drawn at, the profile draws an
// upright spar through that point, and the spar's foot stands on the vessel.

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { evaluateSignals, type Display, type FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import { allHulls, PX, PZ, selectHull, type Hull } from '../src/hulls.js';
import { meshCatalog } from '../src/meshCatalog.js';
import { placeLights } from '../src/placement.js';
import { hullFacts, type HullKey } from '../playground/hullFacts.js';

const json = (id: string) =>
  JSON.parse(readFileSync(createRequire(import.meta.url).resolve(id), 'utf8')) as unknown;
const lightsData = json('colregs/data/lights.json') as LightsData;
const geometry = json('colregs/data/geometry.json') as GeometryData;

type Pt = [x: number, y: number];
type Seg = [Pt, Pt];

/** The profile's rig lines and filled shapes, in SVG units. */
function drawn(hull: Hull): { rig: Seg[]; solids: Pt[][] } {
  const rig: Seg[] = [];
  const solids: Pt[][] = [];
  for (const m of renderToStaticMarkup(<hull.Profile />).matchAll(/<(line|path)\b[^>]*>/g)) {
    const attr = (n: string) => new RegExp(`\\s${n}="([^"]*)"`).exec(m[0])?.[1] ?? '';
    const pts: Pt[] =
      m[1] === 'line'
        ? [
            [+attr('x1'), +attr('y1')],
            [+attr('x2'), +attr('y2')],
          ]
        : [...attr('d').matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((p) => [+p[1]!, +p[2]!]);
    if (attr('fill') === 'var(--hull-fill)') solids.push(pts);
    else if (attr('stroke') === 'var(--rig-stroke)')
      for (let i = 1; i < pts.length; i++) rig.push([pts[i - 1]!, pts[i]!]);
  }
  return { rig, solids };
}

/** How far a point lies from a segment. */
function distance([px, py]: Pt, [[ax, ay], [bx, by]]: Seg): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Whether a point is inside a closed shape or on its edge. */
function within(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    if (distance(p, [a, b]) <= DRAWN) return true;
    if (a[1] > p[1] !== b[1] > p[1])
      if (p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside;
  }
  return inside;
}

// Paths round to 0.1 SVG units; a mast is 2 wide.
const DRAWN = 0.5;
const upright = ([a, b]: Seg) => Math.abs(a[0] - b[0]) < 0.1;

/** Lengths across the band the hull is drawn at, with the lengths Annex I
 * and Rule 23 turn on, leaving out those selectHull gives another drawing. */
function lengthsOf(name: HullKey, hull: Hull): number[] {
  const [lo, hi] = meshCatalog.find((m) => m.file === `loft-${hull.spec.id}.glb`)!.fitLengthM!;
  const own = hullFacts[name];
  const chosen = selectHull(own) === hull;
  return [
    ...Array.from({ length: 9 }, (_, i) => lo + ((hi - lo) * i) / 8),
    ...[12, 19.9, 20, 49.9, 50].filter((L) => L >= lo && L <= hi),
    own['fact:length_m'] as number,
  ].filter((L) => !chosen || selectHull({ ...own, 'fact:length_m': L }) === hull);
}

/** The hull's own facts, making way and stopped, and the tows that add lights. */
const work: Partial<Record<HullKey, FactRecord[]>> = {
  tug: [{ 'fact:tow_length_m': 250 }],
  pusher: [{ 'fact:composite_unit': true }],
};
const records = (name: HullKey): FactRecord[] =>
  [{}, ...(work[name] ?? [])].flatMap((extra) =>
    [true, false].map((way) => ({ ...hullFacts[name], ...extra, 'fact:making_way': way })),
  );

/** Every required masthead light on the hull, as [label, x, y] in the profile. */
function mastheads(name: HullKey, hull: Hull): { label: string; at: Pt }[] {
  return lengthsOf(name, hull).flatMap((L) =>
    records(name).flatMap((record) => {
      const facts = { ...record, 'fact:length_m': L };
      return evaluateSignals(facts).displays.flatMap((display: Display) =>
        placeLights(display.lights, hull.spec, facts, lightsData, geometry)
          // a light over the top edge of the picture is not drawn at all
          .filter((l) => l.lightId === 'light:masthead' && PZ(l.z) >= 0)
          .map((l) => ({
            label: `${L} m, ${l.fx === hull.spec.mastX ? 'forward' : 'after'} light at z ${l.z.toFixed(3)}`,
            at: [PX(l.fx), PZ(l.z)] as Pt,
          })),
      );
    }),
  );
}

const hulls = Object.entries(allHulls) as [HullKey, Hull][];
const lit = hulls.filter(([name, hull]) => mastheads(name, hull).length > 0);

describe('masthead lights stand on masts', () => {
  it('covers the hulls that carry masthead lights', () => {
    expect(lit.length).toBeGreaterThanOrEqual(15);
  });

  it.each(lit)('%s: a mast is drawn at every masthead light', (name, hull) => {
    const masts = drawn(hull).rig.filter(upright);
    const floating = mastheads(name, hull)
      .filter(({ at }) => !masts.some((m) => distance(at, m) <= DRAWN))
      .map(({ label }) => label);
    expect([...new Set(floating)]).toEqual([]);
  });

  it.each(lit)('%s: each of those masts has its foot on the vessel', (name, hull) => {
    const { rig, solids } = drawn(hull);
    const lights = mastheads(name, hull);
    const masts = rig.filter((m) => upright(m) && lights.some((l) => distance(l.at, m) <= DRAWN));
    for (const m of masts) {
      const foot = m[0][1] > m[1][1] ? m[0] : m[1];
      const held =
        solids.some((s) => within(foot, s)) ||
        rig.some((r) => r !== m && distance(foot, r) <= DRAWN);
      expect(held, `foot at x ${foot[0].toFixed(1)}, y ${foot[1].toFixed(1)}`).toBe(true);
    }
  });
});
