// Rule 24 from the engine's display to placed lights: 24(a)(i)'s masthead
// lights in a vertical line, two and three past 200 m, and every towing
// light a display counts (US Inland 24(c) gives two).

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { evaluateSignals } from 'colregs-engine';
import type { DisplayLight, FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import { metresPerZ } from '../src/annexI.js';
import { allHulls } from '../src/hulls.js';
import { placeLights, type PlacedLight } from '../src/placement.js';

const load = <T>(p: string) =>
  JSON.parse(readFileSync(createRequire(import.meta.url).resolve(p), 'utf8')) as T;
const geometry = load<GeometryData>('colregs/data/geometry.json');
const lightsData = load<LightsData>('colregs/data/lights.json');

const towing = (towM: number) =>
  ({
    'fact:position': 'position:underway',
    'fact:making_way': true,
    'fact:propulsion': 'propulsion:power',
    'fact:activity': 'activity:towing',
    'fact:length_m': 30,
    'fact:tow_length_m': towM,
  }) as FactRecord;

const hulls = Object.entries(allHulls);
const forwardMasthead = (ls: PlacedLight[], hull: (typeof allHulls)[keyof typeof allHulls]) =>
  ls.filter((l) => l.lightId === 'light:masthead' && l.fx === hull.spec.mastX);

describe('Rule 24(a)(i): masthead lights of a power-driven vessel towing', () => {
  it.each([
    [150, 2],
    [200, 2],
    [250, 3],
  ])('a %i m tow draws %i masthead lights', (towM, count) => {
    const f = towing(towM);
    const display = evaluateSignals(f).displays[0]!;
    for (const [, hull] of hulls) {
      for (const geo of [undefined, geometry]) {
        const ls = placeLights(display.lights, hull.spec, f, lightsData, geo);
        const mast = forwardMasthead(ls, hull);
        expect(mast).toHaveLength(count);
        // one vertical line, each light distinct and below the one above
        expect(new Set(mast.map((l) => l.fx)).size).toBe(1);
        expect(new Set(mast.map((l) => l.py)).size).toBe(1);
        const zs = mast.map((l) => l.z);
        for (let i = 1; i < zs.length; i++) expect(zs[i]).toBeLessThan(zs[i - 1]);
        expect(new Set(mast.map((l) => l.key)).size).toBe(count);
      }
    }
  });
});

const dl = (light: string, extra: Record<string, unknown> = {}): DisplayLight =>
  ({
    source_entry: 'test',
    modality: 'modality:shall',
    spec: { light, ...extra },
  }) as unknown as DisplayLight;

describe('towing lights: every one a display counts', () => {
  // US Inland 24(c)(iii): two towing lights in a vertical line in place of the sternlight
  const inlandPushing = [
    dl('light:masthead', { count: 2, arrangement: 'vertical' }),
    dl('light:sidelights'),
    dl('light:towing', { count: 2, arrangement: 'vertical' }),
  ];
  // 24(a): one towing light above the sternlight
  const intlTowing = [...inlandPushing.slice(0, 2), dl('light:sternlight'), dl('light:towing')];
  const facts = { 'fact:propulsion': 'propulsion:power', 'fact:length_m': 30 } as FactRecord;

  it.each(hulls)('%s: two towing lights, one above the other', (_n, hull) => {
    for (const geo of [undefined, geometry]) {
      const tow = placeLights(inlandPushing, hull.spec, facts, lightsData, geo).filter(
        (l) => l.lightId === 'light:towing',
      );
      expect(tow).toHaveLength(2);
      expect(tow.every((l) => l.color === 'yellow')).toBe(true);
      expect([tow[0].fx, tow[0].py]).toEqual([tow[1].fx, tow[1].py]);
      expect(tow[1].z).toBeGreaterThan(tow[0].z);
      expect(new Set(tow.map((l) => l.key)).size).toBe(2);
      if (geo) {
        // no sternlight here: Annex I 2(i) still spaces the line, 2 m at 30 m
        expect((tow[1].z - tow[0].z) * metresPerZ(30)).toBeCloseTo(2, 6);
        for (const l of tow) expect(l.basis).toContain('AnxI.2(i)(i)');
      }
    }
  });

  it.each(hulls)('%s: with a sternlight, towing lights stack 2(i) apart above it', (_n, hull) => {
    const two = [...intlTowing.slice(0, 3), dl('light:towing', { count: 2 })];
    const ls = placeLights(two, hull.spec, facts, lightsData, geometry);
    const stern = ls.find((l) => l.lightId === 'light:sternlight')!;
    const tow = ls.filter((l) => l.lightId === 'light:towing');
    const m = (l: PlacedLight) => (l.z - stern.z) * metresPerZ(30);
    expect(tow.map(m).map((x) => Number(x.toFixed(6)))).toEqual([2, 4]);
  });

  it.each(hulls)('%s: one towing light stays one', (_n, hull) => {
    const ls = placeLights(intlTowing, hull.spec, facts, lightsData, geometry);
    expect(ls.filter((l) => l.lightId === 'light:towing')).toHaveLength(1);
  });
});
