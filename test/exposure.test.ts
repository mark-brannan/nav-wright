import { describe, expect, it } from 'vitest';
import { MAX_EXPOSURE, exposureGain, postEffectsOn } from '../src/exposure.js';

describe('exposureGain', () => {
  it.each([
    [0, 1],
    [1, 2],
    [-1, 0.5],
    [2.5, 2 ** 2.5],
  ])('%s stops is a gain of %s', (stops, gain) => {
    expect(exposureGain(stops)).toBeCloseTo(gain);
  });

  it('clamps to the slider and reads nonsense as none', () => {
    expect(exposureGain(99)).toBe(2 ** MAX_EXPOSURE);
    expect(exposureGain(-99)).toBe(2 ** -MAX_EXPOSURE);
    expect(exposureGain(Number.NaN)).toBe(1);
  });
});

describe('postEffectsOn', () => {
  it('is off at the defaults, so the default picture takes no pass', () => {
    expect(postEffectsOn(0, 0)).toBe(false);
    expect(postEffectsOn(Number.NaN, Number.NaN)).toBe(false);
  });

  it('is on once either the exposure or the bloom moves', () => {
    expect(postEffectsOn(0.25, 0)).toBe(true);
    expect(postEffectsOn(-1, 0)).toBe(true);
    expect(postEffectsOn(0, 0.05)).toBe(true);
  });
});
