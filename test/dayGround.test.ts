// DAY_GROUND is style.css's day tokens as values, for the 3D canvas and the
// var() fallbacks; the 2D views read the stylesheet. Retune one without the
// other and the same scene by day has two skies.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_GROUND } from '../src/hullStyles.js';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const tokens: Record<keyof typeof DAY_GROUND, string> = {
  sky: 'sky-day',
  sea: 'sea-day',
  waterline: 'waterline-day',
  hullFill: 'hull-fill-day',
  hullStroke: 'hull-stroke-day',
  rig: 'rig-stroke-day',
  ink: 'accent-soft-day',
};

describe('DAY_GROUND', () => {
  it.each(Object.entries(tokens) as [keyof typeof DAY_GROUND, string][])(
    '%s is style.css --%s',
    (key, token) => {
      expect(css).toContain(`--${token}: ${DAY_GROUND[key]};`);
    },
  );
});
