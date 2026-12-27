// The model view's labels. Deliberately an extension of SceneLabels
// rather than three more fields on it: the 3D view ships from its own
// subpath (nav-wright/model), and a consumer who only renders the SVG
// views should not have to supply an alt text for a canvas they never
// mount. ModelView passes the whole object down to ProfileView for its
// 2D fallback, which is why this extends rather than stands alone.

import type { SceneLabels } from './labels.js';
import { defaultSceneLabels } from './labels.js';

export interface ModelLabels extends SceneLabels {
  modelAlt: string;
  modelTiltLabel: string;
  modelTiltValue: (tilt: number) => string;
}

export const defaultModelLabels: ModelLabels = {
  ...defaultSceneLabels,
  modelAlt: 'Model view: the vessel as a 3D model with her lights, free to orbit',
  modelTiltLabel: 'Elevation',
  modelTiltValue: (tilt) =>
    tilt > 90
      ? `${180 - tilt} degrees above the waterline, over the top, upside down`
      : tilt < -90
        ? `${180 + tilt} degrees below the waterline, under her, upside down`
        : tilt < 0
          ? `${-tilt} degrees below the waterline`
          : `${tilt} degrees above the waterline`,
};
