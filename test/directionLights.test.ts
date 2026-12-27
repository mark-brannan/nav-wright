// Annex I 4: where the lights and shapes that point at something stand across
// the deck. 4(a): the 26(c)(ii) gear light, on the gear's side of the red and
// white. 4(b): the 27(d) pairs beside the 27(b) stack. The limits are read
// from geometry.json.

import { describe, expect, it } from 'vitest';
import { evaluateSignals } from 'colregs-engine';
import type { FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import geometryJson from 'colregs/data/geometry.json' with { type: 'json' };
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import shapesJson from 'colregs/data/shapes.json' with { type: 'json' };
import { selectHull } from '../src/hulls.js';
import { placeLights } from '../src/placement.js';
import { placeShapes, type ShapesData } from '../src/shapes.js';

const geometry = geometryJson as unknown as GeometryData;
const lightsData = lightsJson as unknown as LightsData;
const shapesData = shapesJson as unknown as ShapesData;

const ruleFor = (entry: string) =>
  geometry.direction_indicating!.find((e) => e.applies_to_entries?.includes(entry))!;
const gearLimits = ruleFor('rule:26c_ii').horizontal_from_identity_lights_m!;
const sideMin = ruleFor('rule:27d').horizontal_from_ram_lights_m!.min!;

const lengths = [5, 8, 12, 15, 20, 30, 60, 100, 250];
const underway = {
  'fact:propulsion': 'propulsion:power',
  'fact:position': 'position:underway',
  'fact:making_way': true,
};
const fishing = (len?: number) =>
  ({
    ...underway,
    'fact:activity': 'activity:fishing',
    'fact:gear_extent_m': 200,
    ...(len === undefined ? {} : { 'fact:length_m': len }),
  }) as FactRecord;
const dredging = (len?: number, side = 'port') =>
  ({
    ...underway,
    'fact:activity': 'activity:ram_underwater',
    'fact:obstruction_exists': true,
    'fact:obstruction_side': `obstruction_side:${side}`,
    ...(len === undefined ? {} : { 'fact:length_m': len }),
  }) as FactRecord;

type At = { fx: number; py: number; z: number; sourceEntry: string };
const across = (a: At, b: At, len: number) => (Math.hypot(a.fx - b.fx, a.py - b.py) * len) / 2;

/** 27(g) excuses a vessel under 12 m from Rule 27's lights unless she is
 *  diving, so a shorter one is lit here by a 12 m vessel's display. */
const displayOf = (facts: FactRecord) =>
  evaluateSignals({ ...facts, 'fact:length_m': Math.max(12, facts['fact:length_m'] ?? 12) })
    .displays[0]!;
const lightsOf = (facts: FactRecord, geo: GeometryData | null = geometry) =>
  placeLights(displayOf(facts).lights, selectHull(facts).spec, facts, lightsData, geo ?? undefined);
const shapesOf = (facts: FactRecord) => {
  const day = { ...facts, 'fact:time': 'time:day' } as FactRecord;
  return placeShapes(displayOf(day).shapes, selectHull(day).spec, day, shapesData, geometry);
};
const of = <T extends At>(ls: T[], entry: string) =>
  ls.filter((l) => l.sourceEntry.startsWith(entry));

describe('4(a): the 26(c)(ii) gear light', () => {
  it.each(lengths)('%s m: inside the limits from the red and white', (len) => {
    const ls = lightsOf(fishing(len));
    const [gear] = of(ls, 'rule:26c_ii');
    const pair = of(ls, 'rule:26c_i').filter((l) => l.sourceEntry === 'rule:26c_i');
    expect(pair).toHaveLength(2);
    for (const l of pair) {
      expect(across(gear, l, len)).toBeGreaterThanOrEqual(gearLimits.min! - 1e-9);
      expect(across(gear, l, len)).toBeLessThanOrEqual(gearLimits.max! + 1e-9);
    }
  });

  it.each(lengths)('%s m: toward the gear, which is drawn running astern', (len) => {
    const ls = lightsOf(fishing(len));
    const [gear] = of(ls, 'rule:26c_ii');
    const [white] = of(ls, 'rule:26c_i').filter((l) => l.color === 'white');
    expect(gear.fx).toBeLessThan(white.fx);
    expect(gear.py).toBe(0);
  });

  it.each(lengths)('%s m: the day cone stands where the light does', (len) => {
    const [gear] = of(lightsOf(fishing(len)), 'rule:26c_ii');
    const [cone] = of(shapesOf(fishing(len)), 'rule:26c_ii');
    expect([cone.fx, cone.py]).toEqual([gear.fx, gear.py]);
  });

  it('without a length or geometry the hand position stands, still toward the gear', () => {
    const hand = of(lightsOf(fishing(30), null), 'rule:26c_ii')[0];
    const noLength = of(lightsOf(fishing()), 'rule:26c_ii')[0];
    expect([noLength.fx, noLength.py]).toEqual([hand.fx, hand.py]);
    expect(hand.fx).toBeLessThan(selectHull(fishing(30)).spec.mastX);
    expect(hand.py).toBe(0);
  });
});

describe('4(b): the 27(d) pairs', () => {
  it.each(lengths)('%s m: at least the minimum abeam of the 27(b) lights', (len) => {
    const ls = lightsOf(dredging(len));
    const stack = of(ls, 'rule:27b');
    const sides = of(ls, 'rule:27d');
    expect(sides).toHaveLength(4);
    for (const s of sides) {
      expect((Math.abs(s.py) * len) / 2).toBeGreaterThanOrEqual(sideMin - 1e-9);
      for (const b of stack) expect(across(s, b, len)).toBeGreaterThanOrEqual(sideMin - 1e-9);
    }
  });

  it.each(['port', 'starboard'])('obstruction to %s: red there, green opposite', (side) => {
    const sign = side === 'port' ? -1 : 1;
    for (const l of of(lightsOf(dredging(8, side)), 'rule:27d'))
      expect(Math.sign(l.py)).toBe(l.color === 'red' ? sign : -sign);
  });

  it.each(lengths)('%s m: each day shape stands where its light does', (len) => {
    const at = (ls: At[]) => [...new Set(of(ls, 'rule:27d').map((l) => `${l.fx},${l.py}`))].sort();
    expect(at(shapesOf(dredging(len)))).toEqual(at(lightsOf(dredging(len))));
  });

  it.each(lengths)('%s m: the upper shape no higher than the lowest 27(b) shape', (len) => {
    const ss = shapesOf(dredging(len));
    const topOf = (s: (typeof ss)[number]) => s.z + (s.heightM / 2) * s.zPerM;
    const lowest = of(ss, 'rule:27b').sort((a, b) => a.z - b.z)[0]!;
    for (const s of of(ss, 'rule:27d')) expect(topOf(s)).toBeLessThanOrEqual(topOf(lowest) + 1e-9);
  });
});

describe.each([
  ['4(a)', 'rule:26c_ii', fishing],
  ['4(b)', 'rule:27d', dredging],
])('the day shapes cite %s only at a distance it sets', (_, entry, factsAt) => {
  const { cite } = ruleFor(entry);
  const basesAt = (len?: number) => of(shapesOf(factsAt(len)), entry).map((s) => s.basis);

  it.each(lengths)('%s m: cited', (len) => {
    const bases = basesAt(len);
    expect(bases.length).toBeGreaterThan(0);
    for (const basis of bases) expect(basis).toContain(cite);
  });

  it('no length: placed by hand, not cited', () => {
    const bases = basesAt();
    expect(bases.length).toBeGreaterThan(0);
    for (const basis of bases) expect(basis).not.toContain(cite);
  });
});
