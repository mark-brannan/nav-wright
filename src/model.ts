// The public surface of nav-wright/model: the 3D scene view.
//
// Its own entry point so `nav-wright` stays free of three.js. Everything
// reachable from here may pull in three, @react-three/fiber and
// @react-three/drei — which are optional peer dependencies, installed
// only by a consumer who imports this subpath.
//
// ModelCanvas itself is deliberately not re-exported: it lives behind
// ModelView's lazy() boundary, and naming it here would load three.js
// eagerly for anyone importing this module and undo the split.

// The scene views: the free-orbit model, and the bearing view in 3D (night,
// faint hull, only the lights in arc)
export { ModelView } from './ModelView.js';
export { BearingModelView, bearingHullOpacity } from './BearingModelView.js';

// The silhouette: BearingModelView's flat variants
export { SILHOUETTE_VARIANTS } from './silhouette.js';
export type { SilhouetteVariant } from './silhouette.js';

// Camera elevation: the range TiltControl and a consumer's URL state
// clamp against, and the bearing view's tilt that wraps past the poles
export {
  DEFAULT_TILT,
  MAX_TILT,
  MIN_TILT,
  WRAP_TILT,
  thetaFor,
  viewerAt,
  wrapTilt,
} from './tilt.js';
export type { ViewerAt } from './tilt.js';

// Exposure and bloom: the ranges and defaults a consumer's sliders clamp against
export {
  DEFAULT_BLOOM_RADIUS,
  DEFAULT_BLOOM_THRESHOLD,
  MAX_BLOOM,
  MAX_EXPOSURE,
} from './exposure.js';

// The water reflection: the ranges and defaults a consumer's sliders clamp against
export { DEFAULT_CHOP, DEFAULT_STREAK, MAX_REFLECTION_BLEND, MAX_STREAK } from './reflection.js';

// The controls, for a consumer laying out its own chrome
export { TiltControl } from './TiltControl.js';

// Degrading a failed model load to something other than a blank pane
export { ModelErrorBoundary } from './ModelErrorBoundary.js';

// Warming the model cache ahead of mounting (three.js loads on call, not
// on import)
export { preloadModel } from './preload.js';

// Scene labels for the 3D view: SceneLabels plus the canvas's own
export { defaultModelLabels } from './modelLabels.js';
export type { ModelLabels } from './modelLabels.js';
