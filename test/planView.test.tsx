// The plan view as a chart inset: the rose, the labelled 112.5° and 247.5°
// lines, the named sectors and the keyboard-driven sightline. The engine
// supplies the display; nothing here is hand-placed.

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { evaluateSignals } from 'colregs-engine';
import type { FactRecord } from 'colregs-engine';
import type { LightsData } from 'colregs-engine/schema';
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import { PlanView, planRings, planThetaForKey } from '../src/PlanView.js';
import { DAY_GROUND, hullStyles } from '../src/hullStyles.js';
import { defaultSceneLabels } from '../src/labels.js';
import type { PlacedShape } from '../src/shapes.js';
import { selectHull } from '../src/hulls.js';
import { placeLights } from '../src/placement.js';
import { AA_NORMAL_TEXT, contrast } from './contrast.js';

const lightsData = lightsJson as unknown as LightsData;
const facts = {
  'fact:propulsion': 'propulsion:power',
  'fact:position': 'position:underway',
  'fact:making_way': true,
  'fact:activity': 'activity:none',
  'fact:length_m': 30,
} as FactRecord;

const scene = () => {
  const hull = selectHull(facts);
  const display = evaluateSignals(facts).displays[0]!;
  return { hull, placed: placeLights(display.lights, hull.spec, facts, lightsData) };
};

describe('PlanView chart inset', () => {
  it('names every arc sector from lights.json', () => {
    const rings = planRings(scene().placed);
    const names = rings.map((r) => r.names);
    expect(names).toContain('white masthead light');
    expect(names.some((n) => n.includes('sidelight'))).toBe(true);
    expect(names.some((n) => n.includes('sternlight'))).toBe(true);
  });

  it('draws the rose, the labelled aft sector limits and the sightline at θ', () => {
    const { hull, placed } = scene();
    const html = renderToStaticMarkup(
      <PlanView hull={hull} placed={placed} theta={45} onTheta={() => {}} />,
    );
    for (const n of ['000', '090', '180', '270', '330']) expect(html).toContain(`>${n}<`);
    expect(html).toContain('>112.5°<');
    expect(html).toContain('>247.5°<');
    expect(html.match(/22\.5° abaft the beam/g)).toHaveLength(2);
    expect(html).toContain('role="slider"');
    expect(html).toContain('aria-valuenow="45"');
    expect(html).toContain('θ 045°');
    expect(html).toContain('aria-label="white masthead light, 247.5° to 112.5°"');
  });

  it('keeps many rings inside the rose words and ticks', () => {
    const { hull, placed } = scene();
    const base = placed.find((l) => l.arc !== null)!;
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...base,
      key: `ring-${i}`,
      arc: { from_deg: i * 20, to_deg: i * 20 + 90 },
    }));
    const html = renderToStaticMarkup(
      <PlanView hull={hull} placed={many} theta={0} onTheta={() => {}} />,
    );
    const radii = [...html.matchAll(/A([\d.]+),/g)].map((m) => Number(m[1]));
    expect(radii).toHaveLength(24);
    expect(Math.max(...radii)).toBeLessThanOrEqual(170);
  });

  it('draws no sector-limit captions by day, when no sector shows', () => {
    const { hull, placed } = scene();
    const html = renderToStaticMarkup(
      <PlanView hull={hull} placed={placed} theta={0} onTheta={() => {}} time="day" />,
    );
    expect(html).not.toContain('abaft the beam');
  });

  it('hands planSector each light by id and colour, so a consumer can name it', () => {
    const { hull, placed } = scene();
    const finnish: Record<string, string> = {
      'light:masthead': 'mastovalo',
      'light:sidelight_starboard': 'sivuvalo',
      'light:sidelight_port': 'sivuvalo',
      'light:sternlight': 'perävalo',
    };
    const colours: Record<string, string> = {
      white: 'valkoinen',
      green: 'vihreä',
      red: 'punainen',
    };
    const html = renderToStaticMarkup(
      <PlanView
        hull={hull}
        placed={placed}
        theta={0}
        onTheta={() => {}}
        labels={{
          ...defaultSceneLabels,
          planSector: (_names, from, to, lights) =>
            `${lights.map((l) => `${colours[l.color]} ${finnish[l.id]}`).join(', ')}, ${from}–${to}`,
        }}
      />,
    );
    expect(html).toContain('aria-label="valkoinen mastovalo, 247.5–112.5"');
    expect(html).toContain('aria-label="vihreä sivuvalo, 0–112.5"');
    expect(html).toContain('aria-label="punainen sivuvalo, 247.5–360"');
    expect(html).toContain('aria-label="valkoinen perävalo, 112.5–247.5"');
  });

  it("lists a ring's lights once each, in the order of its names", () => {
    const base = scene().placed.find((l) => l.arc !== null)!;
    const [ring] = planRings([
      base,
      { ...base, key: 'again' },
      { ...base, key: 'other', lightId: 'light:other', name: 'other light' },
    ]);
    expect(ring!.lights).toEqual([
      { id: base.lightId, color: base.color },
      { id: 'light:other', color: base.color },
    ]);
    expect(ring!.names.split(', ')).toHaveLength(2);
  });

  it('keeps the day-shape legend clear of the θ readout', () => {
    const { hull, placed } = scene();
    const shape = (i: number) =>
      ({
        key: `s${i}`,
        shapeId: 'shape:cone',
        term: `shape ${i}`,
        svg: '',
        fx: 0,
        py: 0,
        z: 0,
        widthM: 0.6,
        halfLengthM: 15,
      }) as PlacedShape;
    const html = renderToStaticMarkup(
      <PlanView
        hull={hull}
        placed={placed}
        theta={45}
        onTheta={() => {}}
        time="day"
        shapes={[0, 1, 2, 3].map(shape)}
      />,
    );
    const legend = [...html.matchAll(/<text x="12" y="([\d.]+)"[^>]*>●/g)].map((m) => Number(m[1]));
    expect(legend).toEqual([463, 478, 493, 508]);
    // the bearing numbers nearest that corner end above the first line
    const lowest = Math.max(
      ...[...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(?:θ|on her|210|240)/g)].map((m) =>
        Number(m[2]),
      ),
    );
    expect(lowest).toBeLessThan(legend[0]! - 11);
  });

  it.each([
    ['no style', DAY_GROUND.sea, DAY_GROUND.ink],
    ...Object.values(hullStyles).map((s) => [
      s.id,
      s.day!.plan.sea,
      s.day!.plan.ink ?? DAY_GROUND.ink,
    ]),
  ] as [string, string, string][])(
    'by day the rose ink reads on the ground: %s',
    (_id, sea, ink) => {
      expect(contrast(ink, sea)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    },
  );

  it('by day the shape legend takes the same ink, and a style with none takes the day ink', () => {
    const { hull, placed } = scene();
    const { ink: _, ...plan } = hullStyles.plate.day!.plan;
    const style = { ...hullStyles.plate, day: { ...hullStyles.plate.day!, plan } };
    const shape = { key: 's', shapeId: 'shape:ball', term: 'ball', svg: '', fx: 0, py: 0, z: 0 };
    const html = renderToStaticMarkup(
      <PlanView
        hull={hull}
        placed={placed}
        theta={0}
        onTheta={() => {}}
        time="day"
        style={style}
        shapes={[{ ...shape, widthM: 0.6, halfLengthM: 15 } as PlacedShape]}
      />,
    );
    expect(html).toContain('--accent-soft:var(--accent-soft-day, #0b1526)');
    expect(html).toMatch(/<text [^>]*fill="var\(--accent-soft\)"[^>]*>● ball/);
  });

  it('by day the rose is drawn in that ink at full strength, by night as before', () => {
    const { hull, placed } = scene();
    const rose = (time: 'day' | 'night') => {
      const html = renderToStaticMarkup(
        <PlanView hull={hull} placed={placed} theta={0} onTheta={() => {}} time={time} />,
      );
      return { html, g: /<g class="plan-rose".*?<\/g>/s.exec(html)![0] };
    };
    expect(rose('day').html).toContain('--accent-soft:var(--accent-soft-day, #0b1526)');
    expect(rose('day').g).not.toMatch(/opacity="0/);
    expect(rose('night').html).not.toContain('--accent-soft:');
    expect(rose('night').g).toMatch(/opacity="0/);
  });

  it('moves θ with the arrow keys, wrapping through 0', () => {
    expect(planThetaForKey(0, 'ArrowRight')).toBe(1);
    expect(planThetaForKey(0, 'ArrowLeft')).toBe(359);
    expect(planThetaForKey(355, 'ArrowUp', true)).toBe(5);
    expect(planThetaForKey(5, 'ArrowDown', true)).toBe(355);
    expect(planThetaForKey(90, 'Home')).toBe(0);
    expect(planThetaForKey(90, 'Enter')).toBeNull();
  });
});
