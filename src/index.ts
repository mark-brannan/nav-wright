// The public surface of nav-wright. Names are exactly the ones the modules
// carry inside searoom, where they were built; extraction is not the moment
// to rename anything.

// Rendering primitives
export {
  Glow,
  LIGHT_COLORS,
  declaredFlashRate,
  flashPeriodSeconds,
  glowProfile,
  lightFill,
  lightRangesFor,
  polar,
  sectorPath,
  UNLIT_COLORS,
  UNLIT_RIM,
  UnlitLantern,
  unlitFill,
} from './svg.js';
export type { GlowProfile } from './svg.js';
export { mergeLanterns } from './lantern.js';

// Vessel models
export { PX, PZ, allHulls, selectHull } from './hulls.js';
export type { Hull, HullSpec } from './hulls.js';

// The mesh catalog: one record per shipped .glb, what it depicts and where
// her lights mount (docs/design/mesh-catalog.md)
export { meshCatalog } from './meshCatalog.js';
export { meshRecordSchema, meshSidecarSchema } from './meshRecord.js';
export type { MeshRecord, MeshSidecar } from './meshRecord.js';

// Hull styles: every style paints every hull; a view given none draws the
// base drawing. The `projected` style draws each hull's mesh projection.
export { DAY_GROUND, hullStyleIds, hullStyles, meshDrawing } from './hullStyles.js';
export type {
  Fill,
  Hatch,
  HullStyle,
  HullStyleDay,
  HullStyleId,
  MeshDrawing,
  MeshDrawingView,
  Paint,
} from './hullStyles.js';
export { meshDrawings } from './meshDrawings.js';

// Light placement and arc geometry
export { bearingInArc, lightsInView, placeLights } from './placement.js';
export {
  airHaze,
  ANNEX_I_PROFILE,
  FOG_NM,
  K_PRESCRIBED,
  LOOM_REACH,
  loomCore,
  loomReach,
  rangeVisibility,
  sectorIntensity,
  visibilityNm,
} from './sectorProfile.js';
export type { EdgeProfile, LightIntensity, SectorProfile } from './sectorProfile.js';
export { FLAT_HALO, HALO_OPACITY, HALO_RADIUS, haloProfile, haloShells } from './halo.js';
export type { HaloProfile, LightGlow } from './halo.js';
export {
  closingGlare,
  GLARE_REF_NM,
  GLARE_WASH,
  glareHalo,
  glareSize,
  MAX_GLARE,
  MIN_GLARE_NM,
} from './glare.js';
export type { Glare } from './glare.js';
export {
  lightElevation,
  VERTICAL_SECTORS,
  VERTICAL_TAIL_DEG,
  verticalIntensity,
  verticalSectorFor,
} from './verticalSector.js';
export type { VerticalBand, VerticalSectorEntry } from './verticalSector.js';
export {
  filamentDivisions,
  filamentIntensity,
  filamentShare,
  MAX_FILAMENT_BLEED,
} from './filament.js';
export type { Division } from './filament.js';
export {
  defectHalo,
  defectIntensity,
  isSidelight,
  MAX_SCREEN_SKEW,
  mixHex,
  SALT_DIM,
  SALT_SPREAD,
  screenArc,
  TIRED_DIM,
  TIRED_WHITE,
} from './defects.js';
export type { PlacedLight } from './placement.js';

// Day shapes (Rule 20(d), Annex I 6): placement from colregs' shapes.json and
// geometry.json passed in as data, and the drawing
export { placeShapes } from './shapes.js';
export type { PlacedShape, ShapesData } from './shapes.js';
export { PlanShapes, ProfileShapes, ShapeMark } from './shapeMarks.js';

// Scene labels (the i18n seam: English defaults, consumer-supplied catalog)
export { defaultSceneLabels } from './labels.js';
export type { Aspect, PlanSectorLight, SceneLabels } from './labels.js';

// Naming a relative bearing
export { bearingLabel } from './bearing.js';

// Scene views
export { BearingView, SEA_FOOT, SEA_LIGHT, SKY_LIGHT, seaColor, skyColor } from './BearingView.js';
export { PlanView, planRings, planThetaForKey, PLAN_THETA_SHIFT_STEP } from './PlanView.js';
export { ProfileView } from './ProfileView.js';
export { SceneView } from './SceneView.js';
export type { SceneVessel, SceneViewProps } from './SceneView.js';

// A colregs situation record (ADR 0005 self/other/pair) read as SceneView's
// props; θ for BearingView is bearingTheta(situationPair(s))
export { situationPair, situationToScene } from './sceneSituation.js';
export type { SituationVessel } from './sceneSituation.js';

// Tows and pushed groups (Rule 24): several hulls on one centreline, each
// with her own display, and 24(a)(i)'s tow-length threshold read from data
export {
  TowBearingView,
  TowPlanView,
  TowProfileView,
  towGroupFromRecords,
  towLayout,
} from './towScene.js';
export type { TowGroup, TowRecord, TowVessel } from './towScene.js';
export { layoutTow, towThreshold } from './towGeometry.js';
export type { TowHullInput, TowHullPlace, TowLayout, TowThreshold, TowTie } from './towGeometry.js';
export {
  bearingTheta,
  fitScale,
  pairFromPositions,
  pairLayout,
  toScreen,
} from './sceneGeometry.js';
export type { LatLon, PairInput, PairLayout } from './sceneGeometry.js';

// The relative-bearing dial, shared by BearingView and the 3D view, and the
// drag-to-rotate gesture behind it; θ wraps through 359 back to 0
export { ThetaControl } from './ThetaControl.js';
export { thetaAfterDrag, thetaAtPoint, useDragRotate, wrapDegrees } from './rotate.js';

// The 3D scene view ships from its own entry point, `nav-wright/model`,
// so three.js stays out of this one. The station-profile math it's built
// on, plus the scene-to-profile pipeline, ships from `nav-wright/profile`
// instead — no React or @react-three/fiber there, only three.js.
