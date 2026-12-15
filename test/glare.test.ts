// Closing glare (#118 B4): the halo grows as she closes, by 1/d², not by
// the light's rated reach. Strength 0 leaves today's picture.

import { describe, expect, it } from 'vitest';
import {
  closingGlare,
  GLARE_REF_NM,
  GLARE_WASH,
  glareSize,
  glareHalo,
  MAX_GLARE,
} from '../src/glare.js';
import { FLAT_HALO } from '../src/halo.js';
import type { PlacedLight } from '../src/placement.js';
import { FLAT_GLOW, glowProfile, LIGHT_COLORS } from '../src/svg.js';

const green: PlacedLight = {
  key: 'k',
  lightId: 'light:sidelight_starboard',
  color: 'green',
  character: 'steady',
  arc: { from_deg: 0, to_deg: 112.5 },
  fx: 0.5,
  py: 1,
  z: 0.5,
  sourceEntry: 'rule:23a',
};

describe('glareSize, 1/d²', () => {
  it('is the original halo at the reference range', () => {
    expect(glareSize(GLARE_REF_NM)).toBeCloseTo(1);
  });

  it('grows all the way in, and never past MAX_GLARE', () => {
    let last = 0;
    for (let d = 5; d > 0.05; d -= 0.05) {
      const g = glareSize(d);
      expect(g).toBeGreaterThan(last);
      expect(g).toBeLessThan(MAX_GLARE);
      last = g;
    }
    expect(glareSize(0)).toBe(glareSize(-1));
  });

  it('far off, a light is a point', () => {
    expect(glareSize(5)).toBeLessThan(0.06);
  });

  it('falls as the square of the range while it is small', () => {
    expect(glareSize(4) / glareSize(2)).toBeCloseTo(0.25, 1);
  });
});

describe('closingGlare', () => {
  const none = { glow: FLAT_GLOW, wash: 0, falloff: 0 };

  it('strength 0 is today: the glow it is given, unwashed and unsoftened', () => {
    expect(closingGlare(undefined, 0.3, 0)).toEqual(none);
    const reach = glowProfile(6, 0.3);
    expect(closingGlare(reach, 0.3, 0)).toEqual({ ...none, glow: reach });
  });

  it('without a range there is no glare', () => {
    expect(closingGlare(undefined, undefined, 1)).toEqual(none);
    expect(closingGlare(undefined, Number.NaN, 1)).toEqual(none);
  });

  it('at full strength the reach drops out: a 6 nm and a 1 nm light glare alike', () => {
    const masthead = closingGlare(glowProfile(6, 0.3), 0.3, 1);
    const sidelight = closingGlare(glowProfile(1, 0.3), 0.3, 1);
    expect(masthead.glow.scale).toBeCloseTo(sidelight.glow.scale);
    expect(masthead.glow.scale).toBeCloseTo(glareSize(0.3));
  });

  it('close up the halo is wide, full and washed; far off it is a faint point', () => {
    const near = closingGlare(undefined, 0.2, 1);
    expect(near.glow.scale).toBeGreaterThan(3);
    expect(near.glow.opacity).toBe(1);
    expect(near.wash).toBeGreaterThan(0.3);
    expect(near.wash).toBeLessThan(GLARE_WASH);
    const far = closingGlare(undefined, 4, 1);
    expect(far.glow.scale).toBeLessThan(0.1);
    expect(far.glow.opacity).toBeLessThan(0.1);
    expect(far.wash).toBe(0);
    expect(near.falloff).toBe(1);
  });

  it('half strength sits between today and the full law', () => {
    const half = closingGlare(undefined, 0.2, 0.5);
    expect(half.glow.scale).toBeGreaterThan(1);
    expect(half.glow.scale).toBeLessThan(closingGlare(undefined, 0.2, 1).glow.scale);
  });
});

describe('glareHalo', () => {
  const glare = (wash: number, falloff = 0) => ({ glow: FLAT_GLOW, wash, falloff });

  it('no glare is the halo as given', () => {
    expect(glareHalo(green, FLAT_HALO, glare(0))).toBe(FLAT_HALO);
  });

  it('washes the light towards white', () => {
    expect(glareHalo(green, FLAT_HALO, glare(1)).color).toBe('#ffffff');
    const half = glareHalo(green, FLAT_HALO, glare(0.5)).color!;
    expect(half).not.toBe(LIGHT_COLORS.green);
    expect(parseInt(half.slice(1, 3), 16)).toBeGreaterThan(0x70);
  });

  it('washes a colour something else set, not the lens', () => {
    expect(glareHalo(green, { ...FLAT_HALO, color: '#000000' }, glare(0.5)).color).toBe('#808080');
  });

  it('softens the halo without washing it far off', () => {
    const far = glareHalo(green, FLAT_HALO, glare(0, 1));
    expect(far.falloff).toBe(1);
    expect(far.color).toBeUndefined();
    expect(glareHalo(green, { ...FLAT_HALO, falloff: 0.5 }, glare(0, 0.5)).falloff).toBe(0.75);
  });
});
