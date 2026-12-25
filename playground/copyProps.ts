// The playground's current look as a props object for BearingModelView or
// BearingView, to paste into a consumer: `<BearingModelView {...look} />`.
// Carries what the URL carries (urlState.ts) that the component takes as a
// prop; a prop at the component's own default is left out. Pure (no window,
// no React) so a test can pin it. The hull, placed lights, model URL and
// handlers are the consumer's own and are not here.

import { DEFAULT_HORIZON_GLOW, DEFAULT_HORIZON_HAZE } from '../src/horizon.js';
import { K_PRESCRIBED } from '../src/sectorProfile.js';
import { FLASH_ON_S } from '../src/lantern.js';
import { DEFAULT_TILT } from '../src/tilt.js';
import { DEFAULT_BLOOM_RADIUS, DEFAULT_BLOOM_THRESHOLD } from '../src/exposure.js';
import { DEFAULT_CHOP, DEFAULT_STREAK } from '../src/reflection.js';
import type { UrlState } from './urlState.js';

export type LookComponent = 'BearingModelView' | 'BearingView';

export interface Look {
  component: LookComponent;
  props: Record<string, number | boolean | string>;
}

/** The view tab's component, or null where the tab has none (the profile). */
export function lookComponent(view: string): LookComponent | null {
  if (view === '3d' || view === 'silhouette') return 'BearingModelView';
  if (view === 'bearing') return 'BearingView';
  return null;
}

// The components' own defaults. theta, hullHint and range are always given:
// the first two are required, and the playground always passes a range, where
// the component's default is none.
const MODEL_DEFAULTS = {
  tilt: DEFAULT_TILT,
  sky: 0,
  sea: 0.1,
  horizonGlow: DEFAULT_HORIZON_GLOW,
  horizonHaze: DEFAULT_HORIZON_HAZE,
  reflection: 0,
  chop: DEFAULT_CHOP,
  streak: DEFAULT_STREAK,
  reflectionBlend: 0,
  lightsOnHull: 0,
  moon: 1,
  glowSize: 1,
  glowFalloff: 0,
  closingGlare: 0,
  transmissivity: K_PRESCRIBED,
  whiteLoom: 0,
  haze: 0,
  heel: 0,
  filamentBleed: 0,
  screenSkew: 0,
  saltedLens: 0,
  tiredBulb: 0,
  exposure: 0,
  bloom: 0,
  bloomRadius: DEFAULT_BLOOM_RADIUS,
  bloomThreshold: DEFAULT_BLOOM_THRESHOLD,
} as const;
const BEARING_DEFAULTS = { sky: 0 } as const;

/**
 * @param flashesPerMinute the flash rate the playground passes when its flash
 *   toggle is on (declaredFlashRate); both components take it.
 * @param rangeDropout the playground's range dropout toggle, which is not in
 *   the URL; only the 3D view passes it, and without it K changes only the
 *   haze, and the white loom nothing.
 */
export function lookProps(
  state: UrlState,
  flashesPerMinute?: number,
  rangeDropout = false,
): Look | null {
  const component = lookComponent(state.view);
  if (component === null) return null;
  const props: Look['props'] = {
    theta: state.theta,
    hullHint: state.hullHint,
    range: state.range,
  };
  if (component === 'BearingModelView') {
    if (state.tilt !== MODEL_DEFAULTS.tilt) props.tilt = state.tilt;
    if (state.sky !== MODEL_DEFAULTS.sky) props.sky = state.sky;
    if (state.sea !== MODEL_DEFAULTS.sea) props.sea = state.sea;
    if (state.seascape) {
      props.seascape = true;
      if (state.horizonGlow !== MODEL_DEFAULTS.horizonGlow) props.horizonGlow = state.horizonGlow;
      if (state.horizonHaze !== MODEL_DEFAULTS.horizonHaze) props.horizonHaze = state.horizonHaze;
    }
    if (state.view === '3d') {
      if (state.reflection !== MODEL_DEFAULTS.reflection) {
        // the waves shape the reflection and nothing else; the silhouette, at tilt 0, sees none
        for (const k of ['reflection', 'chop', 'streak', 'reflectionBlend'] as const) {
          if (state[k] !== MODEL_DEFAULTS[k]) props[k] = state[k];
        }
      }
      // the flat silhouette takes no light, from her lanterns or the moon
      for (const k of ['lightsOnHull', 'moon'] as const) {
        if (state[k] !== MODEL_DEFAULTS[k]) props[k] = state[k];
      }
    }
    for (const k of [
      'glowSize',
      'glowFalloff',
      'closingGlare',
      'transmissivity',
      'haze',
      'heel',
      'filamentBleed',
      'screenSkew',
      'saltedLens',
      'tiredBulb',
      'exposure',
      'bloom',
      'bloomRadius',
      'bloomThreshold',
    ] as const) {
      if (state[k] !== MODEL_DEFAULTS[k]) props[k] = state[k];
    }
    if (state.rangeGlow) props.rangeGlow = true;
    if (state.verticalSector) props.verticalSector = true;
    if (rangeDropout && state.view === '3d') {
      props.rangeDropout = true;
      // the loom is part of range dropout: without it the prop does nothing
      if (state.whiteLoom !== MODEL_DEFAULTS.whiteLoom) props.whiteLoom = state.whiteLoom;
    }
    // the silhouette is drawn at tilt 0, so it carries none; 'all' is the playground's side-by-side of the three, not one look
    if (state.view === 'silhouette' && state.variant !== 'all') props.silhouette = state.variant;
    if (state.singleLantern) props.singleLantern = true;
    if (state.flashRateOn && flashesPerMinute !== undefined) {
      props.flashesPerMinute = flashesPerMinute;
    }
    if (state.flashOnSeconds !== FLASH_ON_S) props.flashOnSeconds = state.flashOnSeconds;
  } else {
    if (state.sky !== BEARING_DEFAULTS.sky) props.sky = state.sky;
    if (state.singleLantern) props.singleLantern = true;
    if (state.rangeGlow) props.rangeGlow = true;
    if (state.flashRateOn && flashesPerMinute !== undefined) {
      props.flashesPerMinute = flashesPerMinute;
    }
  }
  if (state.day) props.time = 'day';
  return { component, props };
}

/** The props as a pasteable object literal, one prop per line. */
export function formatLook(look: Look): string {
  const lines = Object.entries(look.props).map(
    ([k, v]) => `  ${k}: ${typeof v === 'string' ? `'${v}'` : String(v)},`,
  );
  return `{\n${lines.join('\n')}\n}`;
}
