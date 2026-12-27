// Every light a flat view draws stands inside its frame. Annex I heights are
// metres, so a short vessel's upper lights stand high in hull units: cut one
// off and the viewer is shown a different signal.

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { evaluateSignals } from 'colregs-engine';
import type { FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import geometryJson from 'colregs/data/geometry.json' with { type: 'json' };
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import { BearingScene } from '../src/BearingView.js';
import { ProfileView } from '../src/ProfileView.js';
import { SCENE_FRAME, frameHolding } from '../src/frame.js';
import { selectHull } from '../src/hulls.js';
import { placeLights } from '../src/placement.js';
import type { PlacedLight } from '../src/placement.js';
import { TowProfileView, towGroupFromRecords } from '../src/towScene.js';

const lights = lightsJson as unknown as LightsData;
const geometry = geometryJson as unknown as GeometryData;

type Drawn = { frame: number[]; lamps: { x: number; y: number; r: number }[] };

/** A view's frame, and each lamp in it: a Glow's white centre is 0.45 of her lamp. */
function drawn(view: ReactElement): Drawn {
  const html = renderToStaticMarkup(view);
  const frame = /viewBox="([^"]+)"/.exec(html)![1]!.split(' ').map(Number);
  const lamps = [
    ...html.matchAll(/<circle cx="([-\d.e]+)" cy="([-\d.e]+)" r="([\d.]+)" fill="#ffffff"/g),
  ].map((m) => ({ x: Number(m[1]), y: Number(m[2]), r: Number(m[3]) / 0.45 }));
  return { frame, lamps };
}

/** The lamps a frame cuts, even in part. */
const cut = ({ frame: [x, y, w, h], lamps }: Drawn) =>
  lamps.filter(
    (l) => l.y - l.r < y! || l.y + l.r > y! + h! || l.x - l.r < x! || l.x + l.r > x! + w!,
  );

const vessel = (facts: Record<string, unknown>) => {
  const f = { 'fact:propulsion': 'propulsion:power', ...facts } as FactRecord;
  const hull = selectHull(f);
  const placed = placeLights(
    evaluateSignals(f).displays[0]!.lights,
    hull.spec,
    f,
    lights,
    geometry,
  );
  return { facts: f, hull, placed };
};
const bearing = (v: ReturnType<typeof vessel>, theta: number, placed = v.placed) =>
  drawn(
    <BearingScene hull={v.hull} placed={placed} theta={theta} onTheta={() => {}} hullHint={0} />,
  );

const ACTIVITIES = [
  'none',
  'trawling',
  'fishing',
  'nuc',
  'ram',
  'ram_underwater',
  'diving',
  'mine',
  'cbd',
  'pilot',
  'towing',
  'pushing',
];
const LENGTHS = [5, 7, 12, 20, 25, 30, 40, 50, 100, 300];
const sweep = ACTIVITIES.flatMap((a) =>
  ['underway', 'anchored', 'aground'].map((p) => [a, p] as const),
);

describe('one vessel', () => {
  it.each(sweep)('%s, %s: no light is cut at any length', (activity, position) => {
    for (const m of LENGTHS) {
      const v = vessel({
        'fact:activity': `activity:${activity}`,
        'fact:position': `position:${position}`,
        'fact:making_way': position === 'underway',
        'fact:length_m': m,
      });
      for (const side of ['starboard', 'port'] as const) {
        const p = drawn(<ProfileView {...v} side={side} />);
        expect(p.lamps, `profile, ${m} m`).toHaveLength(v.placed.length);
        expect(cut(p), `profile ${side}, ${m} m`).toEqual([]);
      }
      for (const theta of [0, 60, 90, 180, 270])
        expect(cut(bearing(v, theta)), `bearing ${theta}, ${m} m`).toEqual([]);
    }
  });

  const fishing5m = vessel({
    'fact:activity': 'activity:fishing',
    'fact:position': 'position:underway',
    'fact:making_way': true,
    'fact:length_m': 5,
  });

  it('the bearing frame holds still as the viewer moves round, whatever is in view', () => {
    // the high light alone given an arc, so some bearings do not see it
    const top = Math.max(...fishing5m.placed.map((l) => l.z));
    const placed: PlacedLight[] = fishing5m.placed.map((l) =>
      l.z === top ? { ...l, arc: { from_deg: 0, to_deg: 90 } } : l,
    );
    const seen = bearing(fishing5m, 45, placed);
    const unseen = bearing(fishing5m, 200, placed);
    expect(seen.lamps.length).toBeGreaterThan(0);
    expect(unseen.lamps.length).not.toBe(seen.lamps.length);
    expect(unseen.frame).toEqual(seen.frame);
    expect(seen.frame[1]).toBeLessThan(0);
  });

  it('a vessel that fits keeps the frame she had', () => {
    const v = vessel({
      'fact:activity': 'activity:none',
      'fact:position': 'position:underway',
      'fact:making_way': true,
      'fact:length_m': 55,
    });
    expect(bearing(v, 0).frame).toEqual([0, 0, 440, 240]);
    expect(drawn(<ProfileView {...v} />).frame).toEqual([0, 0, 440, 240]);
  });
});

describe('a tow or a pushed group from abeam', () => {
  const underway = { 'fact:position': 'position:underway', 'fact:making_way': true };
  const record = (facts: Record<string, unknown>, lengthM?: number) => {
    const f = { ...underway, ...facts } as FactRecord;
    return { facts: f, display: evaluateSignals(f).displays[0]!, lengthM };
  };
  const pushed = (pusherM: number, bargeM: number, composite: boolean) =>
    towGroupFromRecords(
      record(
        {
          'fact:propulsion': 'propulsion:power',
          'fact:activity': 'activity:pushing',
          'fact:composite_unit': composite,
          'fact:length_m': composite ? pusherM + bargeM : pusherM,
        },
        pusherM,
      ),
      [record({ 'fact:activity': 'activity:being_towed', 'fact:length_m': bargeM })],
      { lights, geometry },
    );

  const LENGTHS_M = [10, 15, 20, 25, 30, 40, 60, 100, 200];
  it.each([true, false])('no light is cut, composite unit %s', (composite) => {
    for (const p of LENGTHS_M)
      for (const b of LENGTHS_M) {
        const group = pushed(p, b, composite);
        const d = drawn(<TowProfileView group={group} />);
        const carried = [group.lead, ...group.members.map((m) => m.vessel)];
        expect(d.lamps, `${p} m + ${b} m`).toHaveLength(
          carried.reduce((n, v) => n + v.placed.length, 0),
        );
        expect(cut(d), `${p} m + ${b} m`).toEqual([]);
      }
  });

  it('a unit that fits keeps the frame she had', () => {
    const { frame } = drawn(<TowProfileView group={pushed(20, 60, true)} />);
    expect(frame).toEqual([0, 0, 800, 240]);
  });
});

describe('frameHolding', () => {
  it('returns the frame itself when every light is inside', () => {
    expect(frameHolding(SCENE_FRAME, [{ y: 7.5, r: 5 }])).toBe(SCENE_FRAME);
    expect(frameHolding(SCENE_FRAME, [])).toBe(SCENE_FRAME);
  });
  it('grows upward and about its centre, keeping its foot and its shape', () => {
    const f = frameHolding(SCENE_FRAME, [{ y: -112.5, r: 5 }]);
    expect(f).toEqual({ x: -110, y: -120, w: 660, h: 360 });
  });
});
