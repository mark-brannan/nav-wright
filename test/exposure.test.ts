import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BLOOM_RADIUS,
  DEFAULT_BLOOM_THRESHOLD,
  MAX_BLOOM,
  MAX_EXPOSURE,
  bloomSettings,
  exposureGain,
  postEffectsOn,
} from '../src/exposure.js';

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

describe('bloomSettings', () => {
  it('passes values in range through', () => {
    expect(bloomSettings(1.5, 0.7, 0.3)).toEqual({ strength: 1.5, radius: 0.7, threshold: 0.3 });
  });

  it('clamps to the documented ranges', () => {
    expect(bloomSettings(50, -3, 9)).toEqual({ strength: MAX_BLOOM, radius: 0, threshold: 1 });
  });

  it('reads nonsense as the default', () => {
    expect(bloomSettings(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN)).toEqual({
      strength: 0,
      radius: DEFAULT_BLOOM_RADIUS,
      threshold: DEFAULT_BLOOM_THRESHOLD,
    });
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
