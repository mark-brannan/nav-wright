// The playground's unlawful display presets (#117 item 5) are data over the
// lawful display: each one changes a power-driven vessel's lights, and only
// in the way its name says.

import { describe, expect, it } from 'vitest';
import { evaluateSignals } from 'colregs-engine';
import type { FactRecord } from 'colregs-engine';
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import geometryJson from 'colregs/data/geometry.json' with { type: 'json' };
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import { allHulls } from '../src/hulls.js';
import { placeLights } from '../src/placement.js';
import {
  UNLAWFUL_DISPLAYS,
  applyUnlawful,
  changesDisplay,
  unlawfulDisplay,
} from '../playground/unlawfulDisplays.js';

const lightsData = lightsJson as unknown as LightsData;
const geometryData = geometryJson as unknown as GeometryData;

const display = (facts: FactRecord, hull = allHulls.powerSmall) =>
  placeLights(
    evaluateSignals(facts).displays[0]!.lights,
    hull.spec,
    facts,
    lightsData,
    geometryData,
  );

const power = display({
  'fact:propulsion': 'propulsion:power',
  'fact:activity': 'activity:none',
  'fact:position': 'position:underway',
  'fact:making_way': true,
  'fact:length_m': 12,
});
const colourOf = (ls: { lightId: string; color: string }[], id: string) =>
  ls.filter((l) => l.lightId === id).map((l) => l.color);
const ids = (ls: { lightId: string }[]) => ls.map((l) => l.lightId).sort();

describe('unlawful display presets', () => {
  it('have unique ids, a label and a one-line note each', () => {
    expect(new Set(UNLAWFUL_DISPLAYS.map((d) => d.id)).size).toBe(UNLAWFUL_DISPLAYS.length);
    for (const d of UNLAWFUL_DISPLAYS) {
      expect(d.label.trim()).not.toBe('');
      expect(d.note.trim()).not.toBe('');
      expect(d.note).not.toContain('\n');
    }
  });

  it.each(UNLAWFUL_DISPLAYS.map((d) => [d.id] as const))(
    '%s changes a power-driven vessel underway',
    (id) => {
      expect(changesDisplay(power, unlawfulDisplay(id)!)).toBe(true);
    },
  );

  it('reverses the sidelights and leaves every other light as it was', () => {
    const after = applyUnlawful(power, unlawfulDisplay('reversed-sidelights')!);
    expect(colourOf(after, 'light:sidelight_starboard')).toEqual(['red']);
    expect(colourOf(after, 'light:sidelight_port')).toEqual(['green']);
    expect(ids(after)).toEqual(ids(power));
    for (const l of after.filter((l) => !l.lightId.startsWith('light:sidelight')))
      expect(power).toContain(l);
  });

  it('leaves out only the light that is out', () => {
    const after = applyUnlawful(power, unlawfulDisplay('port-sidelight-out')!);
    expect(ids(after)).toEqual(ids(power).filter((id) => id !== 'light:sidelight_port'));
  });

  it('keeps only the masthead light for masthead-only', () => {
    const after = applyUnlawful(power, unlawfulDisplay('masthead-only')!);
    expect(after.length).toBeGreaterThan(0);
    expect(new Set(ids(after))).toEqual(new Set(['light:masthead']));
  });

  it('says so when a display has nothing for the preset to change', () => {
    const sail = display(
      {
        'fact:propulsion': 'propulsion:sail',
        'fact:activity': 'activity:none',
        'fact:position': 'position:underway',
        'fact:making_way': true,
        'fact:length_m': 12,
      },
      allHulls.sailSmall,
    );
    expect(ids(sail)).not.toContain('light:masthead');
    expect(changesDisplay(sail, unlawfulDisplay('masthead-out')!)).toBe(false);
    expect(applyUnlawful(sail, unlawfulDisplay('masthead-out')!)).toEqual(sail);
  });
});
