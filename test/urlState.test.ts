import { describe, expect, it } from 'vitest';
import { DEFAULT_TILT } from '../src/tilt.js';
import { airHaze, loomReach } from '../src/sectorProfile.js';
import { MAX_REFLECTION_BLEND, MAX_STREAK } from '../src/reflection.js';
import {
  MIN_K,
  URL_DEFAULTS,
  decodeUrlState,
  encodeUrlState,
  type UrlState,
} from '../playground/urlState.js';

const options = {
  views: ['3d', 'silhouette', 'profile', 'bearing'],
  variants: ['all', 'mesh', 'soft'],
  unlawful: ['reversed-sidelights', 'masthead-out'],
};

const changed: UrlState = {
  view: 'silhouette',
  variant: 'soft',
  unlawful: 'reversed-sidelights',
  theta: 112.5,
  tilt: -20,
  hullHint: 0.25,
  range: 2.4,
  sky: 0.6,
  sea: 0.35,
  seascape: true,
  horizonGlow: 0.8,
  horizonHaze: 0.2,
  reflection: 0.7,
  chop: 0.85,
  streak: 3.5,
  reflectionBlend: 4,
  lightsOnHull: 0.65,
  moon: 0.2,
  glowSize: 1.5,
  glowFalloff: 0.4,
  closingGlare: 0.75,
  transmissivity: 0.5,
  whiteLoom: 0.6,
  haze: 0.3,
  heel: -15,
  filamentBleed: 4.5,
  screenSkew: -6.5,
  saltedLens: 0.4,
  tiredBulb: 0.7,
  exposure: -1.5,
  bloom: 1.2,
  bloomRadius: 0.8,
  bloomThreshold: 0.25,
  day: true,
  unlitDay: true,
  singleLantern: true,
  rangeGlow: true,
  flashRateOn: true,
  flashOnSeconds: 0.8,
  verticalSector: true,
};

describe('playground url state', () => {
  it('keeps defaults out of the URL', () => {
    expect(encodeUrlState(URL_DEFAULTS)).toBe('');
    expect(decodeUrlState('', options)).toEqual(URL_DEFAULTS);
    expect(URL_DEFAULTS.tilt).toBe(DEFAULT_TILT);
  });

  it('round-trips every control', () => {
    const search = encodeUrlState(changed);
    expect(decodeUrlState(search, options)).toEqual(changed);
  });

  it('round-trips each control alone', () => {
    for (const k of Object.keys(changed) as (keyof UrlState)[]) {
      const state = { ...URL_DEFAULTS, [k]: changed[k] };
      const search = encodeUrlState(state);
      expect(search).not.toBe('');
      expect(decodeUrlState(search, options)).toEqual(state);
    }
  });

  it('clamps heel to the slider', () => {
    expect(decodeUrlState('?heel=80', options).heel).toBe(45);
    expect(decodeUrlState('?heel=-80', options).heel).toBe(-45);
  });

  it('clamps the defect knobs to their sliders', () => {
    expect(decodeUrlState('?screen=40', options).screenSkew).toBe(10);
    expect(decodeUrlState('?screen=-40', options).screenSkew).toBe(-10);
    expect(decodeUrlState('?salt=2&bulb=-1', options)).toMatchObject({
      saltedLens: 1,
      tiredBulb: 0,
    });
  });

  it('clamps exposure and bloom to their sliders', () => {
    expect(decodeUrlState('?ev=9&bloom=-1&bloomr=3&bloomt=-2', options)).toMatchObject({
      exposure: 4,
      bloom: 0,
      bloomRadius: 1,
      bloomThreshold: 0,
    });
    expect(decodeUrlState('?ev=-9&bloom=9', options)).toMatchObject({ exposure: -4, bloom: 3 });
  });

  it('clamps closing glare to its slider', () => {
    expect(decodeUrlState('?glare=3', options).closingGlare).toBe(1);
    expect(decodeUrlState('?glare=-1', options).closingGlare).toBe(0);
  });

  it('clamps the reflection and its waves to their sliders', () => {
    expect(decodeUrlState('?refl=2&chop=-1&streak=40&rblend=99', options)).toMatchObject({
      reflection: 1,
      chop: 0,
      streak: MAX_STREAK,
      reflectionBlend: MAX_REFLECTION_BLEND,
    });
    expect(decodeUrlState('?streak=0&rblend=-3', options)).toMatchObject({
      streak: 1,
      reflectionBlend: 0,
    });
  });

  it('clamps her own lights on her hull and the moon to their sliders, moon 0 kept', () => {
    expect(decodeUrlState('?onhull=3&moon=-1', options)).toMatchObject({
      lightsOnHull: 1,
      moon: 0,
    });
    expect(decodeUrlState('?onhull=-2&moon=9', options)).toMatchObject({
      lightsOnHull: 0,
      moon: 1,
    });
    expect(encodeUrlState({ ...URL_DEFAULTS, moon: 0 }, '')).toContain('moon=0');
  });

  it('clamps the filament bleed to the slider', () => {
    expect(decodeUrlState('?bleed=40', options).filamentBleed).toBe(10);
    expect(decodeUrlState('?bleed=-1', options).filamentBleed).toBe(0);
  });

  it('writes the switches as bare flags, so ?day still works', () => {
    expect(encodeUrlState({ ...URL_DEFAULTS, day: true })).toBe('day');
    expect(decodeUrlState('?day', options).day).toBe(true);
  });

  it('leaves keys it does not own, and drops a control back to default', () => {
    expect(encodeUrlState(URL_DEFAULTS, '?yaw&compare&theta=90&day')).toBe('yaw&compare');
  });

  it('falls back on junk, clamps out-of-range numbers and wraps tilt like theta', () => {
    const s = decodeUrlState(
      '?view=nope&variant=x&unlawful=nope&theta=abc&tilt=500&range=-3&sky=&hint=9',
      options,
    );
    expect(s).toEqual({ ...URL_DEFAULTS, tilt: 140, range: 0, hullHint: 1 });
    expect(decodeUrlState('?theta=-90', options).theta).toBe(270);
    expect(decodeUrlState('?halo=9&falloff=-1&k=0&haze=2&loom=3', options)).toEqual({
      ...URL_DEFAULTS,
      glowSize: 4,
      glowFalloff: 0,
      transmissivity: MIN_K,
      haze: 1,
      whiteLoom: 1,
    });
  });

  it('the K slider floor reaches fog: full air haze, so full loom', () => {
    expect(airHaze(MIN_K)).toBe(1);
    expect(loomReach(3, 'white', MIN_K, 1)).toBe(6);
  });
});
