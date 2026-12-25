import { describe, expect, it } from 'vitest';
import { DEFAULT_TILT } from '../src/tilt.js';
import { formatLook, lookComponent, lookProps } from '../playground/copyProps.js';
import { URL_DEFAULTS, type UrlState } from '../playground/urlState.js';

const at = (over: Partial<UrlState>): UrlState => ({ ...URL_DEFAULTS, ...over });

describe('lookProps', () => {
  it('a bare 3d view carries only the required props', () => {
    expect(lookProps(URL_DEFAULTS)).toEqual({
      component: 'BearingModelView',
      props: { theta: 45, hullHint: 0.5, range: 0.5 },
    });
  });

  it('carries the seascape only when on, and its look only off its defaults', () => {
    expect(lookProps(at({ horizonGlow: 0.9 }))?.props).not.toHaveProperty('seascape');
    expect(lookProps(at({ seascape: true }))?.props).toMatchObject({ seascape: true });
    expect(lookProps(at({ seascape: true }))?.props).not.toHaveProperty('horizonGlow');
    expect(
      lookProps(at({ seascape: true, horizonGlow: 0.9, horizonHaze: 0.1 }))?.props,
    ).toMatchObject({
      seascape: true,
      horizonGlow: 0.9,
      horizonHaze: 0.1,
    });
  });

  it('omits tilt, sky and sea at the component defaults and keeps them otherwise', () => {
    const same = lookProps(at({ tilt: DEFAULT_TILT, sky: 0, sea: 0.1 }));
    expect(same?.props).not.toHaveProperty('tilt');
    expect(same?.props).not.toHaveProperty('sky');
    expect(same?.props).not.toHaveProperty('sea');
    const moved = lookProps(at({ theta: 112.5, tilt: -20, hullHint: 0.25, sky: 0.4, sea: 0.8 }));
    expect(moved?.props).toEqual({
      theta: 112.5,
      hullHint: 0.25,
      range: 0.5,
      tilt: -20,
      sky: 0.4,
      sea: 0.8,
    });
  });

  it('carries the reflection and its waves on the 3D view only, and the waves only with it', () => {
    const waves = { chop: 0.9, streak: 4, reflectionBlend: 3 };
    expect(lookProps(at(waves))?.props).not.toHaveProperty('chop');
    const look = at({ reflection: 0.6, ...waves });
    expect(lookProps(look)?.props).toMatchObject({ reflection: 0.6, ...waves });
    expect(lookProps(at({ reflection: 0.6 }))?.props).not.toHaveProperty('streak');
    expect(lookProps({ ...look, view: 'silhouette' })?.props).not.toHaveProperty('reflection');
    expect(lookProps({ ...look, view: 'bearing' })?.props).not.toHaveProperty('reflection');
  });

  it('carries her own lights on her hull and the moon on the 3D view only, at their defaults not at all', () => {
    expect(lookProps(at({ lightsOnHull: 0, moon: 1 }))?.props).not.toHaveProperty('moon');
    const look = at({ lightsOnHull: 0.8, moon: 0 });
    expect(lookProps(look)?.props).toMatchObject({ lightsOnHull: 0.8, moon: 0 });
    expect(lookProps({ ...look, view: 'silhouette' })?.props).not.toHaveProperty('lightsOnHull');
    expect(lookProps({ ...look, view: 'bearing' })?.props).not.toHaveProperty('moon');
  });

  it('carries day as the time prop on both bearing views, and night not at all', () => {
    expect(lookProps(at({ day: true }))?.props.time).toBe('day');
    expect(lookProps(at({ view: 'bearing', day: true }))?.props.time).toBe('day');
    expect(lookProps(at({ view: 'bearing' }))?.props).not.toHaveProperty('time');
  });

  it('a silhouette variant becomes the silhouette prop; "all" is not one look', () => {
    expect(lookProps(at({ view: 'silhouette', variant: 'soft' }))?.props.silhouette).toBe('soft');
    expect(lookProps(at({ view: 'silhouette', variant: 'all' }))?.props).not.toHaveProperty(
      'silhouette',
    );
    expect(lookProps(at({ view: '3d', variant: 'soft' }))?.props).not.toHaveProperty('silhouette');
  });

  it('the bearing view takes its flags and the flash rate, not tilt or sea', () => {
    const look = lookProps(
      at({
        view: 'bearing',
        sky: 0.3,
        sea: 0.9,
        tilt: 30,
        singleLantern: true,
        rangeGlow: true,
        flashRateOn: true,
      }),
      30,
    );
    expect(look).toEqual({
      component: 'BearingView',
      props: {
        theta: 45,
        hullHint: 0.5,
        range: 0.5,
        sky: 0.3,
        singleLantern: true,
        rangeGlow: true,
        flashesPerMinute: 30,
      },
    });
    expect(lookProps(at({ view: 'bearing' }))?.props).toEqual({
      theta: 45,
      hullHint: 0.5,
      range: 0.5,
    });
  });

  it('the 3D view carries glow, falloff, range glow, K and haze off their defaults', () => {
    const bare = lookProps(at({ glowSize: 1, glowFalloff: 0, transmissivity: 0.8, haze: 0 }));
    expect(bare?.props).toEqual({ theta: 45, hullHint: 0.5, range: 0.5 });
    const look = lookProps(
      at({ glowSize: 1.5, glowFalloff: 0.4, rangeGlow: true, transmissivity: 0.5, haze: 0.3 }),
    );
    expect(look).toEqual({
      component: 'BearingModelView',
      props: {
        theta: 45,
        hullHint: 0.5,
        range: 0.5,
        glowSize: 1.5,
        glowFalloff: 0.4,
        transmissivity: 0.5,
        haze: 0.3,
        rangeGlow: true,
      },
    });
    expect(lookProps(at({ view: 'bearing', haze: 0.3, glowSize: 2 }))?.props).toEqual({
      theta: 45,
      hullHint: 0.5,
      range: 0.5,
    });
  });

  it('carries rangeDropout when the dropout toggle is on, on the 3D view only', () => {
    expect(lookProps(at({ transmissivity: 0.5 }), undefined, true)?.props).toEqual({
      theta: 45,
      hullHint: 0.5,
      range: 0.5,
      transmissivity: 0.5,
      rangeDropout: true,
    });
    expect(lookProps(at({}), undefined, false)?.props).not.toHaveProperty('rangeDropout');
    expect(lookProps(at({}))?.props).not.toHaveProperty('rangeDropout');
    for (const view of ['silhouette', 'bearing']) {
      expect(lookProps(at({ view }), undefined, true)?.props).not.toHaveProperty('rangeDropout');
    }
  });

  it('the 3d view carries single lantern, flash rate and flash on-time, at their defaults left out', () => {
    expect(
      lookProps(at({ singleLantern: true, flashRateOn: true, flashOnSeconds: 0.2 }), 120)?.props,
    ).toEqual({
      theta: 45,
      hullHint: 0.5,
      range: 0.5,
      singleLantern: true,
      flashesPerMinute: 120,
      flashOnSeconds: 0.2,
    });
    const bare = lookProps(at({}), undefined)?.props;
    expect(bare).not.toHaveProperty('singleLantern');
    expect(bare).not.toHaveProperty('flashesPerMinute');
    expect(bare).not.toHaveProperty('flashOnSeconds');
    expect(lookProps(at({ view: 'bearing', flashOnSeconds: 0.2 }))?.props).not.toHaveProperty(
      'flashOnSeconds',
    );
  });

  it('the 3D view carries heel off upright and the vertical sector when on', () => {
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('heel');
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('verticalSector');
    expect(lookProps(at({ heel: 20, verticalSector: true }))?.props).toMatchObject({
      heel: 20,
      verticalSector: true,
    });
    const flat = lookProps(at({ view: 'bearing', heel: 20, verticalSector: true }))?.props;
    expect(flat).not.toHaveProperty('heel');
    expect(flat).not.toHaveProperty('verticalSector');
  });

  it('the 3D view carries the defect knobs off zero', () => {
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('screenSkew');
    expect(
      lookProps(at({ screenSkew: -4, saltedLens: 0.5, tiredBulb: 0.25 }))?.props,
    ).toMatchObject({ screenSkew: -4, saltedLens: 0.5, tiredBulb: 0.25 });
  });

  it('the 3D view carries the filament bleed off zero', () => {
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('filamentBleed');
    expect(lookProps(at({ filamentBleed: 3 }))?.props).toMatchObject({ filamentBleed: 3 });
    expect(lookProps(at({ view: 'bearing', filamentBleed: 3 }))?.props).not.toHaveProperty(
      'filamentBleed',
    );
  });

  it('the 3D view carries exposure and bloom off their defaults, and the flat view none', () => {
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('exposure');
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('bloomRadius');
    const look = at({ exposure: 1.5, bloom: 0.8, bloomRadius: 0.7, bloomThreshold: 0.2 });
    expect(lookProps(look)?.props).toMatchObject({
      exposure: 1.5,
      bloom: 0.8,
      bloomRadius: 0.7,
      bloomThreshold: 0.2,
    });
    expect(lookProps({ ...look, view: 'bearing' })?.props).not.toHaveProperty('bloom');
  });

  it('the 3D view carries closing glare off its default, and the flat view none', () => {
    expect(lookProps(URL_DEFAULTS)?.props).not.toHaveProperty('closingGlare');
    const look = at({ closingGlare: 0.6 });
    expect(lookProps(look)?.props).toMatchObject({ closingGlare: 0.6 });
    expect(lookProps({ ...look, view: 'bearing' })?.props).not.toHaveProperty('closingGlare');
  });

  it('the 3D view carries white loom off its default with range dropout, else none', () => {
    expect(lookProps(URL_DEFAULTS, undefined, true)?.props).not.toHaveProperty('whiteLoom');
    const look = at({ whiteLoom: 0.5, transmissivity: 0.1 });
    expect(lookProps(look, undefined, true)?.props).toMatchObject({
      rangeDropout: true,
      whiteLoom: 0.5,
      transmissivity: 0.1,
    });
    // without range dropout the loom does nothing, so the look carries none
    expect(lookProps(look)?.props).not.toHaveProperty('whiteLoom');
    expect(lookProps({ ...look, view: 'bearing' }, undefined, true)?.props).not.toHaveProperty(
      'whiteLoom',
    );
  });

  it('the profile view has no component', () => {
    expect(lookComponent('profile')).toBeNull();
    expect(lookProps(at({ view: 'profile' }))).toBeNull();
  });
});

describe('formatLook', () => {
  it('prints a pasteable object literal', () => {
    const look = lookProps(at({ view: 'silhouette', variant: 'block', theta: 10 }))!;
    expect(formatLook(look)).toBe(
      "{\n  theta: 10,\n  hullHint: 0.5,\n  range: 0.5,\n  silhouette: 'block',\n}",
    );
  });
});
