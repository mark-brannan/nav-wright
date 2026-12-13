// Every style paints every hull. A paint style only paints: the base drawing
// is inside the styled picture unchanged. The mesh style draws the hull's
// mesh projection instead. In every style the lights land where they land
// unstyled, and every paint the markup refers to is defined in it.

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { evaluateSignals } from 'colregs-engine';
import type { FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import geometryJson from 'colregs/data/geometry.json' with { type: 'json' };
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import { BearingScene } from '../src/BearingView.js';
import { PlanView } from '../src/PlanView.js';
import { ProfileView } from '../src/ProfileView.js';
import { allHulls } from '../src/hulls.js';
import { hasSails, hullStyleIds, hullStyles, meshDrawing } from '../src/hullStyles.js';
import { placeLights } from '../src/placement.js';
import { LIGHT_COLORS } from '../src/svg.js';

const lightsData = lightsJson as unknown as LightsData;
const geometryData = geometryJson as unknown as GeometryData;

const facts: FactRecord = {
  'fact:propulsion': 'propulsion:power',
  'fact:activity': 'activity:none',
  'fact:position': 'position:underway',
  'fact:making_way': true,
  'fact:length_m': 30,
};
const lights = evaluateSignals(facts).displays[0]!.lights;

const pairs = Object.entries(allHulls).flatMap(([name, hull]) =>
  hullStyleIds.map((id) => [name, id, hull, hullStyles[id]] as const),
);
/** The styles that only paint the line drawing, and the one that redraws it. */
const paintIds = hullStyleIds.filter((id) => !hullStyles[id].mesh);
const meshIds = hullStyleIds.filter((id) => hullStyles[id].mesh);

/** Light glows: the circles filled with a light colour, in render order. */
function glows(markup: string): string[] {
  const fills = new Set(Object.values(LIGHT_COLORS));
  return [...markup.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)" fill="([^"]+)"/g)]
    .filter((m) => fills.has(m[4]!))
    .map((m) => m.slice(1).join(' '));
}

/** Every url(#id) the markup points at has its id defined in the markup. */
function danglingRefs(markup: string): string[] {
  const ids = new Set([...markup.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
  return [...markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!).filter((id) => !ids.has(id));
}

describe('hull style registry', () => {
  it('ships at least three styles with distinct ids matching their keys', () => {
    expect(hullStyleIds.length).toBeGreaterThanOrEqual(3);
    expect(new Set(hullStyleIds).size).toBe(hullStyleIds.length);
    for (const id of hullStyleIds) expect(hullStyles[id].id).toBe(id);
    expect(new Set(hullStyleIds.map((id) => hullStyles[id].name)).size).toBe(hullStyleIds.length);
  });

  it('draws sails on every sailing hull', () => {
    for (const k of ['sailSmall', 'sailLarge', 'squareRigger'] as const)
      expect(hasSails(allHulls[k])).toBe(true);
  });
});

describe('style coverage', () => {
  // Styles are generic over allHulls: no style keeps a per-hull table, so a
  // hull added to the roster is painted by every style with no style edit.
  it.each([
    'mineClearance',
    'fishingGear',
    'aground',
    'diveSupport',
    'wingInGround',
    'restrictedAbility',
  ] as const)('paints %s, a hull added after the styles, in every style', (name) => {
    const covered = pairs.filter(([n]) => n === name).map(([, id]) => id);
    expect(covered).toEqual(hullStyleIds);
  });

  it('pairs every hull in allHulls with every style', () => {
    expect(pairs).toHaveLength(Object.keys(allHulls).length * hullStyleIds.length);
  });
});

describe('sails', () => {
  const hull = allHulls.sailSmall;
  const sail: FactRecord = { ...facts, 'fact:propulsion': 'propulsion:sail', 'fact:length_m': 12 };
  const profile = (f: FactRecord, id: (typeof hullStyleIds)[number]) =>
    renderToStaticMarkup(<ProfileView hull={hull} placed={[]} facts={f} style={hullStyles[id]} />);

  it.each(paintIds)('%s: set underway', (id) => {
    expect(profile(sail, id)).toContain('hull-sails');
  });

  it.each(meshIds)('%s: none, the mesh rig is what shows', (id) => {
    expect(profile(sail, id)).not.toContain('hull-sails');
  });

  it.each(
    hullStyleIds.flatMap((id) =>
      (['position:anchored', 'position:moored', 'position:aground'] as const).map(
        (p) => [id, p] as const,
      ),
    ),
  )('%s: furled when %s', (id, position) => {
    const f: FactRecord = { ...sail, 'fact:position': position, 'fact:making_way': false };
    expect(profile(f, id)).not.toContain('hull-sails');
  });
});

describe.each(pairs)('%s in %s', (_name, _id, hull, style) => {
  const placed = placeLights(lights, hull.spec, facts, lightsData, geometryData);

  const drawing = renderToStaticMarkup(<hull.Profile />);
  const mesh = style.mesh ? meshDrawing(hull) : undefined;

  it('profile: draws the base drawing or the mesh, and lights it where unstyled', () => {
    const base = renderToStaticMarkup(<ProfileView hull={hull} placed={placed} facts={facts} />);
    const styled = renderToStaticMarkup(
      <ProfileView hull={hull} placed={placed} facts={facts} style={style} />,
    );
    if (mesh) {
      expect(styled).not.toContain(drawing);
      expect(styled).toContain(`d="${mesh.profile.outline}"`);
    } else {
      expect(styled).toContain(drawing);
      expect(styled).not.toContain('hull-mesh');
    }
    expect(glows(styled)).toEqual(glows(base));
    expect(glows(styled).length).toBeGreaterThan(0);
    expect(danglingRefs(styled)).toEqual([]);
  });

  it('plan: the base outline or the mesh, same lights, paints defined', () => {
    const props = { hull, placed, theta: 45, onTheta: () => {} };
    const base = renderToStaticMarkup(<PlanView {...props} />);
    const styled = renderToStaticMarkup(<PlanView {...props} style={style} />);
    const outline = (m: string) => m.match(/<path d="([^"]+)" fill="var\(--hull-fill\)"/)?.[1];
    expect(outline(styled)).toBe(mesh ? mesh.plan.outline : outline(base));
    expect(glows(styled)).toEqual(glows(base));
    expect(danglingRefs(styled)).toEqual([]);
  });

  it("bearing by day: the style's day palette, paints defined", () => {
    const props = { hull, placed, theta: 60, onTheta: () => {}, hullHint: 0 };
    const html = renderToStaticMarkup(<BearingScene {...props} style={style} time="day" />);
    expect(html).toContain('var(--bearing-sky)');
    expect(html).toContain(`--bearing-horizon:${style.day?.waterline ?? style.waterline}`);
    expect(glows(html)).toEqual([]);
    expect(danglingRefs(html)).toEqual([]);
  });

  it('bearing: same lights, paints defined', () => {
    const props = { hull, placed, theta: 60, onTheta: () => {}, hullHint: 1, seascape: true };
    const base = renderToStaticMarkup(<BearingScene {...props} />);
    const styled = renderToStaticMarkup(<BearingScene {...props} style={style} />);
    expect(glows(styled)).toEqual(glows(base));
    expect(styled).toContain('var(--hint-fill)');
    expect(danglingRefs(styled)).toEqual([]);
  });
});

describe('no style', () => {
  it('leaves every view as it was: no defs, no scoped paint', () => {
    const hull = allHulls.powerSmall;
    const placed = placeLights(lights, hull.spec, facts, lightsData, geometryData);
    const profile = renderToStaticMarkup(<ProfileView hull={hull} placed={placed} facts={facts} />);
    const plan = renderToStaticMarkup(
      <PlanView hull={hull} placed={placed} theta={45} onTheta={() => {}} />,
    );
    for (const m of [profile, plan]) {
      expect(m).not.toContain('<defs');
      expect(m).not.toContain('style=');
    }
    const bearing = renderToStaticMarkup(
      <BearingScene hull={hull} placed={placed} theta={60} onTheta={() => {}} hullHint={1} />,
    );
    expect(bearing).toContain('fill="#3a4a60"');
  });
});
