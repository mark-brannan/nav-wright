// The `projected` style's drawings: one per hull, from the mesh the 3D view
// loads for it, matching that mesh's projection files, and laid over each
// view so the hull spans the spec's stern-to-bow as the 3D view fits it.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { allHulls, PX, PZ } from '../src/hulls.js';
import { hullStyles, meshDrawing, meshTransform, styleForTime } from '../src/hullStyles.js';
import { meshDrawings } from '../src/meshDrawings.js';
import { ProfileView } from '../src/ProfileView.js';

const MODELS = join(import.meta.dirname, '..', 'models');
const hulls = Object.entries(allHulls);

/** The outline path a projection file draws first. */
function svgOutline(file: string): string {
  return readFileSync(join(MODELS, file), 'utf8').match(/<path d="([^"]+)"/)![1]!;
}

/** Where a transform puts a point of the projection's path. */
function apply(transform: string, [x, y]: [number, number]): [number, number] {
  const m = transform.match(/^translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)$/)!;
  const [tx, ty, s] = m.slice(1).map(Number) as [number, number, number];
  return [tx + s * x, ty + s * y];
}

describe('meshDrawings', () => {
  it.each(hulls)('%s: drawn from its own loft, the mesh the 3D view loads', (_name, hull) => {
    const d = meshDrawing(hull)!;
    expect(d).toBeDefined();
    expect(d.mesh).toBe(`loft-${hull.spec.id}.glb`);
    expect(existsSync(join(MODELS, d.mesh))).toBe(true);
  });

  it.each(Object.entries(meshDrawings))(
    '%s: matches the projection files (run npm run projections if not)',
    (_id, d) => {
      const stem = d.mesh.slice(0, -4);
      expect(d.profile.outline).toBe(svgOutline(`${stem}-profile.svg`));
      expect(d.plan.outline).toBe(svgOutline(`${stem}-plan.svg`));
      expect(d.profile.layers.length).toBeGreaterThan(0);
    },
  );
});

describe('oars', () => {
  // Rowing oars on one side, plus steering oars.
  it.each([
    ['dragonBoat', 10 + 1],
    ['longship', 13 + 1],
    ['trireme', 36 + 1],
    ['tessarakonteres', 68 + 2],
  ] as const)('%s: every oar in her line drawing is in her mesh drawing', (name, oars) => {
    const hull = allHulls[name];
    const inDrawing = renderToStaticMarkup(<hull.Profile />).match(/data-oar=/g)!;
    expect(inDrawing).toHaveLength(oars);
    const lines = meshDrawing(hull)!.profile.lines.match(/M[^M]+/g)!;
    // The oars run down to the water; no spar does.
    const atWater = lines.filter((l) =>
      [...l.matchAll(/[ML]\S+ (\S+?)(?=L|$)/g)].some((m) => Math.abs(+m[1]!) < 0.02),
    );
    expect(atWater).toHaveLength(oars);
  });
});

describe('meshTransform', () => {
  it.each(hulls)('%s: profile spans stern to bow, waterline on the waterline', (_n, hull) => {
    const { sternX, bowX } = hull.spec;
    const t = meshTransform(hull.spec, 'profile', [PX(0), PZ(0)], PX(1) - PX(0));
    const [x0, y0] = apply(t, [-1, 0]);
    const [x1] = apply(t, [1, 0]);
    expect(x0).toBeCloseTo(PX(sternX), 1);
    expect(x1).toBeCloseTo(PX(bowX), 1);
    expect(y0).toBeCloseTo(PZ(0), 1);
    // one half-length up stands as high as one half-length along
    const [, yUp] = apply(t, [0, -1]);
    expect(PZ(0) - yUp).toBeCloseTo(x1 - (x0 + x1) / 2, 1);
  });

  it('plan: bow up, starboard right, on the line drawing frame', () => {
    const hull = allHulls.powerSmall;
    const { sternX, bowX } = hull.spec;
    const t = meshTransform(hull.spec, 'plan', [260, 260], 62);
    // the path holds -v, so the bow (v = 1) is y = -1
    expect(apply(t, [0, -1])[1]).toBeCloseTo(260 - bowX * 62, 1);
    expect(apply(t, [0, 1])[1]).toBeCloseTo(260 - sternX * 62, 1);
    expect(apply(t, [0.1, 0])[0]).toBeGreaterThan(260);
  });
});

describe('projected style', () => {
  const style = hullStyles.projected;
  const hull = allHulls.tug;
  const html = (time: 'day' | 'night') =>
    renderToStaticMarkup(
      <ProfileView hull={hull} placed={[]} facts={{}} style={style} time={time} />,
    );

  it("shows the mesh's paints dimmed at night and full by day", () => {
    expect(styleForTime(style, 'night').mesh?.paints).toBeLessThan(1);
    expect(styleForTime(style, 'day').mesh?.paints).toBe(1);
    expect(html('night')).toContain(`opacity="${style.mesh!.paints}"`);
    for (const l of meshDrawing(hull)!.profile.layers) expect(html('day')).toContain(l.fill);
  });

  it('mirrors its reflection with the mesh, not the drawing', () => {
    const night = html('night');
    expect(night.match(/class="hull-mesh"/g)).toHaveLength(2);
  });
});
