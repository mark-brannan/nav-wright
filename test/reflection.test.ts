import { describe, expect, it } from 'vitest';
import type { PlacedLight } from '../src/placement.js';
import { orbitPosition } from '../src/modelTransform.js';
import {
  ARC_SAMPLES,
  DEFAULT_CHOP,
  DEFAULT_STREAK,
  MAX_REFLECTION_BLEND,
  MAX_STREAK,
  arcTable,
  facetBearing,
  glitterKernel,
  heeled,
  waterReflection,
} from '../src/reflection.js';

const light = (
  key: string,
  color: string,
  from_deg: number,
  to_deg: number,
  py = 0,
): PlacedLight => ({
  key,
  lightId: key,
  color,
  character: 'steady',
  arc: { from_deg, to_deg },
  fx: 0.8,
  py,
  z: 0.3,
  sourceEntry: 'test',
});
const starboard = light('g', 'green', 0, 112.5, 0.2);
const port = light('r', 'red', 247.5, 360, -0.2);

/** The arc table's value, 0..1, for row `row` at bearing `b`. */
const lit = (table: Uint8Array, row: number, b: number) =>
  table[
    row * ARC_SAMPLES + (Math.round((((b % 360) + 360) % 360) * (ARC_SAMPLES / 360)) % ARC_SAMPLES)
  ]! / 255;

describe('waterReflection', () => {
  it('draws nothing at strength 0 or nonsense, so the default picture is untouched', () => {
    expect(waterReflection(0)).toBeUndefined();
    expect(waterReflection(NaN)).toBeUndefined();
    expect(waterReflection(-1)).toBeUndefined();
  });

  it('holds each knob to its range, and takes the defaults when only strength is given', () => {
    expect(waterReflection(0.5)).toEqual({
      strength: 0.5,
      chop: DEFAULT_CHOP,
      streak: DEFAULT_STREAK,
      blend: 0,
    });
    expect(waterReflection(3, 2, 99, 99)).toEqual({
      strength: 1,
      chop: 1,
      streak: MAX_STREAK,
      blend: MAX_REFLECTION_BLEND,
    });
    expect(waterReflection(1, -1, 0, -5)).toMatchObject({ chop: 0, streak: 1, blend: 0 });
  });
});

describe('glitterKernel', () => {
  const at = (chop: number, streak = 1) => glitterKernel(waterReflection(1, chop, streak)!);

  it('a flat calm has no waves: a mirror point', () => {
    expect(at(0).waves).toBe(0);
    expect(at(0).roughness).toBeGreaterThan(0);
  });

  it('chop adds waves and roughness, so the column grows and breaks up', () => {
    expect(at(1).waves).toBeGreaterThan(at(0.5).waves);
    expect(at(1).roughness).toBeGreaterThan(at(0).roughness);
  });

  it('the streak stretches towards the viewer only', () => {
    expect(at(0.5, 4).stretch).toBe(4);
    expect(at(0.5, 4).roughness).toBe(at(0.5, 1).roughness);
  });
});

describe('facetBearing', () => {
  it.each([0, 30, 90, 112.5, 180, 247.5, 300, 359])(
    'agrees with the camera: a viewer at %s° is at that bearing from her',
    (theta) => {
      const [x, , z] = orbitPosition(theta, 0);
      expect(facetBearing(x, z)).toBeCloseTo(theta, 6);
    },
  );
});

describe('heeled', () => {
  it('upright leaves a light where it is', () => {
    expect(heeled([1, 2, 3], 0)).toEqual([1, 2, 3]);
  });

  it('a heel to starboard puts the starboard side down and the port side up', () => {
    const [, starboardY] = heeled([0, 1, 1], 20);
    const [, portY] = heeled([0, 1, -1], 20);
    expect(starboardY).toBeLessThan(1);
    expect(portY).toBeGreaterThan(1);
  });
});

describe('arcTable', () => {
  const table = arcTable([starboard, port]);

  it('lights each row across its own arc and nowhere else', () => {
    expect(lit(table, 0, 45)).toBe(1);
    expect(lit(table, 0, 300)).toBe(0);
    expect(lit(table, 1, 300)).toBe(1);
    expect(lit(table, 1, 45)).toBe(0);
  });

  it('takes the view’s intensity where it has one: a sector profile reaches the sheen', () => {
    const half = arcTable([starboard], () => 0.5);
    expect(lit(half, 0, 200)).toBeCloseTo(0.5, 2);
  });

  it('dead ahead, facets either side of her bow catch red and green', () => {
    // A facet just off the bow, to port and to starboard of the stem.
    const toPort = facetBearing(5, -1);
    const toStarboard = facetBearing(5, 1);
    expect(lit(table, 1, toPort)).toBe(1);
    expect(lit(table, 0, toPort)).toBe(0);
    expect(lit(table, 0, toStarboard)).toBe(1);
    expect(lit(table, 1, toStarboard)).toBe(0);
  });
});
