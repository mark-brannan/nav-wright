// The playground's controls as a query string: a pasted link reopens the same
// look. Pure (no window, no React) so a test can round-trip it. Defaults stay
// out of the URL, so a bare link is unchanged. Keys it does not own are left
// as they are.

import { DEFAULT_HORIZON_GLOW, DEFAULT_HORIZON_HAZE } from '../src/horizon.js';
import { K_PRESCRIBED } from '../src/sectorProfile.js';
import { FLASH_ON_S } from '../src/lantern.js';
import { DEFAULT_TILT, MAX_TILT, MIN_TILT } from '../src/tilt.js';
import { MAX_FILAMENT_BLEED } from '../src/filament.js';
import { MAX_SCREEN_SKEW } from '../src/defects.js';
import {
  DEFAULT_BLOOM_RADIUS,
  DEFAULT_BLOOM_THRESHOLD,
  MAX_BLOOM,
  MAX_EXPOSURE,
} from '../src/exposure.js';
import {
  DEFAULT_CHOP,
  DEFAULT_STREAK,
  MAX_REFLECTION_BLEND,
  MAX_STREAK,
} from '../src/reflection.js';

export interface UrlState {
  view: string;
  variant: string;
  /** An unlawful display preset's id (unlawfulDisplays.ts), or '' for none. */
  unlawful: string;
  theta: number;
  tilt: number;
  hullHint: number;
  range: number;
  sky: number;
  sea: number;
  /** The 3D view's opt-in sea and horizon (BearingModelView's seascape). */
  seascape: boolean;
  horizonGlow: number;
  horizonHaze: number;
  /** The lights' reflection on the sea, 0..1, and its waves, on the 3D view. */
  reflection: number;
  chop: number;
  streak: number;
  reflectionBlend: number;
  /** Her own lanterns lighting her hull, 0..1, and the moon, 0 (none) ..1, on the 3D view. */
  lightsOnHull: number;
  moon: number;
  glowSize: number;
  glowFalloff: number;
  /** Glare that grows as she closes, 0..1, on the 3D view. */
  closingGlare: number;
  transmissivity: number;
  /** How far a white light looms past its point in thick air, 0..1, on the 3D view. */
  whiteLoom: number;
  haze: number;
  heel: number;
  filamentBleed: number;
  screenSkew: number;
  saltedLens: number;
  tiredBulb: number;
  /** Stops, on the 3D view. */
  exposure: number;
  bloom: number;
  bloomRadius: number;
  bloomThreshold: number;
  day: boolean;
  /** By day, the profile view draws its lights as unlit lanterns (option B). */
  unlitDay: boolean;
  singleLantern: boolean;
  rangeGlow: boolean;
  flashRateOn: boolean;
  /** Seconds each flash stays lit on the 3D view. */
  flashOnSeconds: number;
  verticalSector: boolean;
}

export const URL_DEFAULTS: UrlState = {
  view: '3d',
  variant: 'all',
  unlawful: '',
  theta: 45,
  tilt: DEFAULT_TILT,
  hullHint: 0.5,
  range: 0.5,
  sky: 0,
  sea: 0.1,
  seascape: false,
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
  day: false,
  unlitDay: false,
  singleLantern: false,
  rangeGlow: false,
  flashRateOn: false,
  flashOnSeconds: FLASH_ON_S,
  verticalSector: false,
};

/** Which values a view, variant or unlawful preset may take. */
export interface UrlOptions {
  views: readonly string[];
  variants: readonly string[];
  unlawful?: readonly string[];
}

const NUMBERS = {
  theta: 'theta',
  tilt: 'tilt',
  hullHint: 'hint',
  range: 'range',
  sky: 'sky',
  sea: 'sea',
  horizonGlow: 'hglow',
  horizonHaze: 'hhaze',
  reflection: 'refl',
  chop: 'chop',
  streak: 'streak',
  reflectionBlend: 'rblend',
  lightsOnHull: 'onhull',
  moon: 'moon',
  glowSize: 'halo',
  glowFalloff: 'falloff',
  closingGlare: 'glare',
  transmissivity: 'k',
  whiteLoom: 'loom',
  haze: 'haze',
  flashOnSeconds: 'flashon',
  heel: 'heel',
  filamentBleed: 'bleed',
  screenSkew: 'screen',
  saltedLens: 'salt',
  tiredBulb: 'bulb',
  exposure: 'ev',
  bloom: 'bloom',
  bloomRadius: 'bloomr',
  bloomThreshold: 'bloomt',
} as const;
const FLAGS = {
  day: 'day',
  unlitDay: 'unlit',
  singleLantern: 'lantern',
  rangeGlow: 'glow',
  flashRateOn: 'flash',
  verticalSector: 'vsector',
  seascape: 'seascape',
} as const;

/** The heel slider's reach either way, degrees. */
export const MAX_HEEL = 45;
/** The visibility K slider's floor: fog, about 0.52 nm (visibilityNm), past
 *  FOG_NM so the slider reaches full air haze and full loom. */
export const MIN_K = 0.003;
/** The flash on-time slider's reach, seconds. */
export const FLASH_ON_BOUNDS = { min: 0.05, max: 2 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const wrap360 = (n: number) => (((Math.round(n * 2) / 2) % 360) + 360) % 360;
const NUMBER_BOUNDS: Record<keyof typeof NUMBERS, (n: number) => number> = {
  theta: wrap360,
  tilt: (n) => clamp(n, MIN_TILT, MAX_TILT),
  hullHint: (n) => clamp(n, 0, 1),
  range: (n) => clamp(n, 0, 5),
  sky: (n) => clamp(n, 0, 1),
  sea: (n) => clamp(n, 0, 1),
  horizonGlow: (n) => clamp(n, 0, 1),
  horizonHaze: (n) => clamp(n, 0, 1),
  reflection: (n) => clamp(n, 0, 1),
  chop: (n) => clamp(n, 0, 1),
  streak: (n) => clamp(n, 1, MAX_STREAK),
  reflectionBlend: (n) => clamp(n, 0, MAX_REFLECTION_BLEND),
  lightsOnHull: (n) => clamp(n, 0, 1),
  moon: (n) => clamp(n, 0, 1),
  glowSize: (n) => clamp(n, 0, 4),
  glowFalloff: (n) => clamp(n, 0, 1),
  closingGlare: (n) => clamp(n, 0, 1),
  transmissivity: (n) => clamp(n, MIN_K, 1),
  whiteLoom: (n) => clamp(n, 0, 1),
  haze: (n) => clamp(n, 0, 1),
  flashOnSeconds: (n) => clamp(n, FLASH_ON_BOUNDS.min, FLASH_ON_BOUNDS.max),
  heel: (n) => clamp(n, -MAX_HEEL, MAX_HEEL),
  filamentBleed: (n) => clamp(n, 0, MAX_FILAMENT_BLEED),
  screenSkew: (n) => clamp(n, -MAX_SCREEN_SKEW, MAX_SCREEN_SKEW),
  saltedLens: (n) => clamp(n, 0, 1),
  tiredBulb: (n) => clamp(n, 0, 1),
  exposure: (n) => clamp(n, -MAX_EXPOSURE, MAX_EXPOSURE),
  bloom: (n) => clamp(n, 0, MAX_BLOOM),
  bloomRadius: (n) => clamp(n, 0, 1),
  bloomThreshold: (n) => clamp(n, 0, 1),
};

/** Read the playground state out of a query string; anything missing or
 *  unreadable falls back to its default. */
export function decodeUrlState(search: string, options: UrlOptions): UrlState {
  const q = new URLSearchParams(search);
  const state: UrlState = { ...URL_DEFAULTS };
  const view = q.get('view');
  if (view !== null && options.views.includes(view)) state.view = view;
  const variant = q.get('variant');
  if (variant !== null && options.variants.includes(variant)) state.variant = variant;
  const unlawful = q.get('unlawful');
  if (unlawful !== null && options.unlawful?.includes(unlawful)) state.unlawful = unlawful;
  for (const k of Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]) {
    const raw = q.get(NUMBERS[k]);
    if (raw === null || raw.trim() === '') continue;
    const n = Number(raw);
    if (Number.isFinite(n)) state[k] = NUMBER_BOUNDS[k](n);
  }
  for (const k of Object.keys(FLAGS) as (keyof typeof FLAGS)[]) state[k] = q.has(FLAGS[k]);
  return state;
}

/** Write the state into a query string: set what differs from the default,
 *  delete what matches it, leave every other key (yaw, compare) alone. */
export function encodeUrlState(state: UrlState, search = ''): string {
  const q = new URLSearchParams(search);
  const text = (key: string, v: string, fallback: string) =>
    v === fallback ? q.delete(key) : q.set(key, v);
  text('view', state.view, URL_DEFAULTS.view);
  text('variant', state.variant, URL_DEFAULTS.variant);
  text('unlawful', state.unlawful, URL_DEFAULTS.unlawful);
  for (const k of Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]) {
    text(NUMBERS[k], String(state[k]), String(URL_DEFAULTS[k]));
  }
  for (const k of Object.keys(FLAGS) as (keyof typeof FLAGS)[]) {
    if (state[k]) q.set(FLAGS[k], '');
    else q.delete(FLAGS[k]);
  }
  return q.toString().replace(/=(&|$)/g, '$1');
}
