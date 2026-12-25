// Rule 21's four exported light colours used as a text colour: each reaches
// WCAG 2.x AA for normal text (4.5:1) against the two night grounds, the
// stylesheet's --sea-night and the bearing view's black sky. The library
// sets no text in a light colour itself; this holds the pairing for a
// consumer that does. Chromaticity is lightColours.test.ts's job.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { skyColor } from '../src/BearingView.js';
import { LIGHT_COLORS } from '../src/svg.js';
import { AA_NORMAL_TEXT, contrast } from './contrast.js';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const seaNight = /--sea-night:\s*(#[0-9a-fA-F]{6})\s*;/.exec(css)?.[1];

const GROUNDS: [string, string][] = [
  ['--sea-night', seaNight ?? ''],
  ['the bearing view black sky', skyColor(0)],
];

describe('light colours as text on the night ground (WCAG AA)', () => {
  it('reads the grounds', () => {
    expect(seaNight).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(skyColor(0)).toBe('#000000');
    expect(Object.keys(LIGHT_COLORS).sort()).toEqual(['green', 'red', 'white', 'yellow']);
  });

  it('checks contrast the WCAG way', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 6);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  describe.each(GROUNDS)('on %s (%s)', (_name, ground) => {
    it.each(Object.entries(LIGHT_COLORS))('%s %s reaches 4.5:1', (_light, fill) => {
      expect(contrast(fill, ground)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    });
  });
});
