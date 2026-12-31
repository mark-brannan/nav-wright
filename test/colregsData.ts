// The colregs data files, typed as the renderer takes them.
import type { GeometryData, LightsData } from 'colregs-engine/schema';
import geometryJson from 'colregs/data/geometry.json' with { type: 'json' };
import lightsJson from 'colregs/data/lights.json' with { type: 'json' };
import shapesJson from 'colregs/data/shapes.json' with { type: 'json' };
import type { ShapesData } from '../src/shapes.js';

export const geometry = geometryJson as unknown as GeometryData;
export const lightsData = lightsJson as unknown as LightsData;
export const shapesData = shapesJson as unknown as ShapesData;
