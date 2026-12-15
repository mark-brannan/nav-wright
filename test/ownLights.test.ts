// Which way each of her lanterns casts on her own hull, and how bright
// (#118 B7). The three.js light itself needs WebGL; what is pinned here is
// the cone each arc makes, where it is cast from, and the intensity law.

import { describe, expect, it } from 'vitest';
import {
  CAST_DIP,
  CAST_FADE,
  CAST_STANDOFF,
  HULL_LIGHT_REACH,
  MOON_KEY,
  castFrom,
  hullLightIntensity,
  lightCast,
  moonShare,
} from '../src/ownLights.js';
import { bearingInArc } from '../src/placement.js';

const DEG = Math.PI / 180;
const arc = (from_deg: number, to_deg: number) => ({ from_deg, to_deg });

/** The relative bearing a cast's direction points at, 0..360. */
const bearingOf = (d: [number, number, number]) => (Math.atan2(d[2], d[0]) / DEG + 360) % 360;
/** three's spot: full strength within angle·(1 - penumbra) of the axis. */
const fullDeg = (c: { angle: number; penumbra: number }) => (c.angle * (1 - c.penumbra)) / DEG;

describe('lightCast', () => {
  it.each([
    ['starboard sidelight', arc(0, 112.5), 56.25],
    ['port sidelight', arc(247.5, 360), 303.75],
    ['sternlight', arc(112.5, 247.5), 180],
    ['masthead light', arc(247.5, 112.5), 0],
  ])('aims the %s down the middle of its arc, dipped below the horizon', (_, a, mid) => {
    const cast = lightCast(a);
    if (cast.kind !== 'spot') throw new Error('expected a spot');
    expect(bearingOf(cast.direction)).toBeCloseTo(mid, 6);
    expect(bearingInArc(bearingOf(cast.direction), a)).toBe(true);
    expect(Math.hypot(...cast.direction)).toBeCloseTo(1, 9);
    expect(Math.asin(-cast.direction[1]) / DEG).toBeCloseTo(CAST_DIP, 9);
  });

  it.each([
    ['sidelight', arc(0, 112.5), 56.25],
    ['sternlight', arc(112.5, 247.5), 67.5],
  ])('holds the %s at full strength across half its arc, gone CAST_FADE further', (_, a, half) => {
    const cast = lightCast(a);
    if (cast.kind !== 'spot') throw new Error('expected a spot');
    expect(fullDeg(cast)).toBeCloseTo(half, 9);
    expect(cast.angle / DEG).toBeCloseTo(half + CAST_FADE, 9);
  });

  it('never casts past a hemisphere: the masthead light (225°) stops at its own transverse plane', () => {
    const cast = lightCast(arc(247.5, 112.5));
    if (cast.kind !== 'spot') throw new Error('expected a spot');
    expect(cast.angle).toBeCloseTo(Math.PI / 2, 9);
    expect(fullDeg(cast)).toBeCloseTo(90 - CAST_FADE, 9);
  });

  it('sends the starboard sidelight to starboard (+z) and the port to port (-z), both forward', () => {
    const stbd = lightCast(arc(0, 112.5));
    const port = lightCast(arc(247.5, 360));
    if (stbd.kind !== 'spot' || port.kind !== 'spot') throw new Error('expected spots');
    expect(stbd.direction[2]).toBeGreaterThan(0);
    expect(port.direction[2]).toBeLessThan(0);
    expect(stbd.direction[0]).toBeGreaterThan(0);
    expect(port.direction[0]).toBeGreaterThan(0);
  });

  it('keeps the sternlight off her deckhouse: nothing forward of its beam is lit', () => {
    const cast = lightCast(arc(112.5, 247.5));
    if (cast.kind !== 'spot') throw new Error('expected a spot');
    // straight forward and level, and forward and down to her deck
    for (const to of [
      [1, 0, 0],
      [Math.cos(20 * DEG), -Math.sin(20 * DEG), 0],
    ]) {
      const cos = to[0]! * cast.direction[0] + to[1]! * cast.direction[1];
      expect(Math.acos(cos)).toBeGreaterThan(cast.angle);
    }
  });

  it('casts an all-round light, and a light with no arc, all round', () => {
    expect(lightCast(arc(0, 360)).kind).toBe('point');
    expect(lightCast(arc(90, 90)).kind).toBe('point');
    expect(lightCast(null).kind).toBe('point');
    expect(lightCast(undefined).kind).toBe('point');
  });
});

describe('castFrom', () => {
  it('casts a screened lantern from CAST_STANDOFF beads out, level, towards its arc', () => {
    const seat: [number, number, number] = [2, 1, 0.5];
    const at = castFrom(seat, lightCast(arc(112.5, 247.5)), 0.1);
    expect(at[0]).toBeCloseTo(2 - CAST_STANDOFF * 0.1, 9);
    expect(at[1]).toBe(1);
    expect(at[2]).toBeCloseTo(0.5, 9);
    const side = castFrom(seat, lightCast(arc(0, 112.5)), 0.1);
    expect(Math.hypot(side[0] - 2, side[2] - 0.5)).toBeCloseTo(CAST_STANDOFF * 0.1, 9);
    expect(side[2]).toBeGreaterThan(0.5);
  });

  it('casts an all-round light from its seat', () => {
    const seat: [number, number, number] = [2, 1, 0.5];
    expect(castFrom(seat, lightCast(null), 0.1)).toBe(seat);
  });
});

describe('hullLightIntensity', () => {
  it('lights a face at the reach as brightly as the full moon, at full strength', () => {
    const length = 1.3;
    const d = HULL_LIGHT_REACH * length;
    expect(hullLightIntensity(1, length) / (d * d)).toBeCloseTo(MOON_KEY, 9);
  });

  it('scales with the slider and with her length squared, so she looks the same at any size', () => {
    expect(hullLightIntensity(0.5, 2)).toBeCloseTo(hullLightIntensity(1, 2) / 2, 12);
    expect(hullLightIntensity(1, 2)).toBeCloseTo(4 * hullLightIntensity(1, 1), 12);
  });

  it('is off at 0, below it, for nonsense and for no length, and held at 1 above it', () => {
    expect(hullLightIntensity(0, 1)).toBe(0);
    expect(hullLightIntensity(-1, 1)).toBe(0);
    expect(hullLightIntensity(NaN, 1)).toBe(0);
    expect(hullLightIntensity(1, 0)).toBe(0);
    expect(hullLightIntensity(1, NaN)).toBe(0);
    expect(hullLightIntensity(5, 1)).toBe(hullLightIntensity(1, 1));
  });
});

describe('moonShare', () => {
  it('is full moon by default and for nonsense, none at 0, and clamped to 0..1', () => {
    expect(moonShare(undefined)).toBe(1);
    expect(moonShare(NaN)).toBe(1);
    expect(moonShare(0)).toBe(0);
    expect(moonShare(0.4)).toBe(0.4);
    expect(moonShare(-1)).toBe(0);
    expect(moonShare(3)).toBe(1);
  });
});
