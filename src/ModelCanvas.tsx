// Renders the vessel as a 3D model, for the model view and the 3D bearing
// view (BearingModelView: night, faint hull, lights in arc only). Every
// vessel uses the same stand-in mesh regardless of hull, size or mode of
// propulsion; only the length scaling varies.
//
// The lights are drawn in the scene rather than as a 2D overlay: the view
// orbits, so a flat annotation layer in profile coordinates would slide
// off the hull the moment you dragged it. They come from the same
// placeLights output the 2D views use, so there is still one
// light-placement implementation; what changes here is only where on the
// mesh each light is seated. The mesh's shape is read back as a station
// profile and each light snapped to the surface at its station (see
// anchorLights in modelTransform.ts), so a sidelight sits on the rail
// and a masthead light clears the cabin instead of landing inside it.
//
// Model: the caller supplies its URL. The .glb ships in this package
// (models/3dbenchy-lowpoly.glb) but is not imported here — a library
// cannot know how a consumer's bundler turns an asset into a URL, and
// reading one off import.meta.env would bind it to Vite. See MODELS.md
// for provenance, license and the bow-orientation check this component
// relies on (local +X is the bow). The scale/orientation math itself
// lives in modelTransform.ts, where it is unit-tested.

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef, ReactElement, ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ModelErrorBoundary } from './ModelErrorBoundary.js';
import { lightFill, UNLIT_RIM, unlitFill } from './svg.js';
import { flashLit, prefersReducedMotion } from './lantern.js';
import type { PlacedLight } from './placement.js';
import type { LightIntensity } from './sectorProfile.js';
import type { HaloProfile, LightGlow } from './halo.js';
import type { Horizon } from './horizon.js';
import { FLAT_HALO, haloShells } from './halo.js';
import {
  VIEW_FRAME,
  anchorLights,
  framedTo,
  lightPosition,
  lightRadius,
  orbitAngles,
  orbitPosition,
  seatsSeenFrom,
  viewFrame,
} from './modelTransform.js';
import type { HullStations } from './modelTransform.js';
import { placeScene, profileHullModel } from './sceneProfile.js';
import { blockTriangles, growPrism, specBlock } from './specBlock.js';
import type { BlockSpec } from './specBlock.js';
import type { SilhouetteVariant } from './silhouette.js';
import { SILHOUETTE_COLOR } from './silhouette.js';
import { DEFAULT_TILT, MAX_TILT, MIN_TILT } from './tilt.js';
import { PoleOrbitRig } from './PoleOrbitRig.js';
import { nearDegree } from './rotate.js';
import { DEFAULT_BLOOM_RADIUS, DEFAULT_BLOOM_THRESHOLD, postEffectsOn } from './exposure.js';
import { PostEffects } from './PostEffects.js';
import type { WaterReflection as Reflection } from './reflection.js';
import { WaterReflection } from './WaterReflection.js';
import {
  castFrom,
  HULL_LIGHT_CUTOFF,
  hullLightIntensity,
  lightCast,
  MOON_KEY,
  moonShare,
} from './ownLights.js';

const NO_HULL: HullStations = { beam: 0, mastX: NaN, aftMastX: NaN, sternX: NaN, bowX: NaN };

/** Her heel as a rotation about her fore-and-aft axis (+x, the bow):
 * positive heels her to starboard (+z), the starboard side down. The sea
 * stays level. */
function heelRotation(heel: number): [number, number, number] {
  return [Number.isFinite(heel) ? heel * DEG : 0, 0, 0];
}

/** The placed hull and her lights, seated on it. One component because
 * the lights need the mesh's profile, which only exists once the model
 * has loaded — so they arrive together, on the hull, rather than the
 * lights appearing first at their analytic positions and then jumping.
 * Everything is placed in metres and drawn in view units (viewFrame),
 * framed from her length and spec rather than the mesh, so she is the same
 * size on screen within her length band and whichever mesh is drawn for her. */
function Hull({
  modelUrl,
  lengthMeters,
  hull,
  placed,
  anchored,
  inViewAt,
  opacity,
  flat = false,
  sea,
  horizon,
  reflection,
  lightIntensity,
  lightGlow,
  unlit = false,
  flashesPerMinute,
  flashOnSeconds,
  heel = 0,
  lightsOnHull = 0,
  topZ,
  onReady,
}: {
  modelUrl: string;
  lengthMeters: number;
  hull: HullStations;
  placed: PlacedLight[];
  anchored: boolean;
  /** Draw only the lights whose arc holds this bearing; undefined draws all. */
  inViewAt?: number;
  /** Mesh opacity, 0 (hidden) .. 1. The lights are never faded. */
  opacity: number;
  /** One unlit colour on every face: the silhouette's mesh variant. */
  flat?: boolean;
  /** The sea's colour; undefined draws no sea. */
  sea?: string;
  horizon?: Horizon;
  /** See ModelCanvas. */
  reflection?: Reflection;
  lightIntensity?: LightIntensity;
  lightGlow?: LightGlow;
  unlit?: boolean;
  flashesPerMinute?: number;
  flashOnSeconds?: number;
  heel?: number;
  /** See ModelCanvas. */
  lightsOnHull?: number;
  /** Called once the model has loaded and the lights are on it. */
  topZ?: number;
  onReady: () => void;
}): ReactElement {
  const { scene } = useGLTF(modelUrl);
  useLayoutEffect(onReady, [onReady]);

  // The mesh is fitted to the spec's own bow-to-stern span, not the full
  // length, so it lands in the frame the spec's stations are drawn in. A
  // missing spec (NO_HULL's NaNs) falls back to the full-length fit.
  const { sternX, bowX } = hull;
  // Clone and materials are made together: the clone shares the cached GLTF's
  // materials, and fading those would fade every other view of the mesh.
  // `depth` is the same mesh writing depth only, so a faded hull shows its
  // nearest surface over the sky, not every face behind it.
  const { group, materials, depth } = useMemo(() => {
    const g = placeScene(scene, lengthMeters, { sternX, bowX });
    const materials = flat ? flatMaterial(g) : ownMaterials(g);
    const depth = g.clone(true);
    depth.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = DEPTH_ONLY;
    });
    return { group: g, materials, depth };
  }, [scene, lengthMeters, sternX, bowX, flat]);
  // The clones are this hull's alone; the loader's cache never sees them.
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials]);
  const faded = opacity < 1;
  // Before paint, so a freshly loaded hull never shows solid for a frame.
  useLayoutEffect(() => {
    for (const m of materials) {
      m.transparent = faded;
      m.opacity = opacity;
      m.depthWrite = !faded;
      m.needsUpdate = true;
    }
  }, [materials, opacity, faded]);
  const fit = useMemo(
    () => viewFrame(lengthMeters, framedTo(hull, topZ), placed),
    [lengthMeters, hull, topZ, placed],
  );
  const profile = useMemo(
    () => profileHullModel(scene, lengthMeters, { sternX, bowX }),
    [scene, lengthMeters, sternX, bowX],
  );

  const positions = useMemo(
    () =>
      profile ? anchorLights(placed, lengthMeters, hull, profile, lightRadius(lengthMeters)) : null,
    [placed, lengthMeters, hull, profile],
  );

  // Every light is seated first, on the whole hull, and only then culled to
  // its arc: a seat never depends on which other lights are lit, so none
  // jumps as the viewer walks round her.
  const seen = useMemo((): {
    light: PlacedLight;
    position?: [number, number, number];
    intensity?: number;
  }[] => {
    if (inViewAt === undefined)
      return placed.map((light, i) => ({ light, position: positions?.[i] }));
    if (!lightIntensity) return seatsSeenFrom(placed, positions, inViewAt);
    return placed
      .map((light, i) => ({
        light,
        position: positions?.[i],
        intensity: lightIntensity(light, inViewAt),
      }))
      .filter((s) => s.intensity > 0);
  }, [placed, positions, inViewAt, lightIntensity]);

  // Her lanterns light her shaded mesh only: by day they are unlit, and the
  // flat silhouette takes no light. On the shaded mesh they stay mounted, day
  // or night, at any `lightsOnHull`, dark by intensity: a change in the
  // scene's light count recompiles every lit material, and the slider would
  // hitch each time it crossed 0.
  const worldLength = fit.scale * lengthMeters;
  const cast = unlit || flat || opacity <= 0 ? 0 : hullLightIntensity(lightsOnHull, worldLength);

  return (
    <group scale={fit.scale} position={fit.position}>
      {sea && <Sea color={sea} lengthMeters={lengthMeters} horizon={horizon} />}
      {sea && reflection && !unlit && (
        <WaterReflection
          reflection={reflection}
          placed={placed}
          positions={positions}
          lengthMeters={lengthMeters}
          heel={heel}
          lightIntensity={lightIntensity}
          lightGlow={lightGlow}
          flashesPerMinute={flashesPerMinute}
          flashOnSeconds={flashOnSeconds}
        />
      )}
      <group rotation={heelRotation(heel)}>
        <primitive object={depth} visible={faded && opacity > 0} />
        <primitive object={group} visible={opacity > 0} />
        {seen.map(({ light, position, intensity }) => (
          <SceneLight
            key={light.key}
            light={light}
            lengthMeters={lengthMeters}
            position={position}
            intensity={intensity}
            glow={lightGlow?.(light)}
            unlit={unlit}
            flashesPerMinute={flashesPerMinute}
            flashOnSeconds={flashOnSeconds}
          />
        ))}
        {/* Every lantern, seen or not: one out of the viewer's arc still lights her. */}
        {!flat &&
          placed.map((light, i) => (
            <HullLight
              key={light.key}
              light={light}
              position={positions?.[i] ?? lightPosition(light, lengthMeters)}
              radius={lightRadius(lengthMeters)}
              intensity={cast}
              distance={HULL_LIGHT_CUTOFF * worldLength}
              flashesPerMinute={flashesPerMinute}
              flashOnSeconds={flashOnSeconds}
            />
          ))}
        {anchored && opacity > 0 && <AnchorCable lengthMeters={lengthMeters} />}
      </group>
      {sea && <Sea color={sea} lengthMeters={lengthMeters} horizon={horizon} />}
    </group>
  );
}

/** The silhouette's block variants: the hull built from her spec (see
 * specBlock), drawn flat, with her lights at their spec stations, where the
 * block is sure to hold them. `soft` feathers its edges: SOFT_LAYERS shells,
 * each a little larger, that sum to `opacity` inside the block and fade to
 * nothing SOFT_REACH beyond it. Needs no model, so it is ready at once. */
function BlockHull({
  lengthMeters,
  spec,
  hull,
  placed,
  anchored,
  inViewAt,
  opacity,
  soft,
  sea,
  horizon,
  reflection,
  lightIntensity,
  lightGlow,
  unlit = false,
  flashesPerMinute,
  flashOnSeconds,
  heel = 0,
  topZ,
  onReady,
}: {
  lengthMeters: number;
  spec: BlockSpec;
  hull: HullStations;
  placed: PlacedLight[];
  anchored: boolean;
  inViewAt?: number;
  opacity: number;
  soft: boolean;
  sea?: string;
  horizon?: Horizon;
  reflection?: Reflection;
  lightIntensity?: LightIntensity;
  lightGlow?: LightGlow;
  unlit?: boolean;
  flashesPerMinute?: number;
  flashOnSeconds?: number;
  heel?: number;
  topZ?: number;
  onReady: () => void;
}): ReactElement {
  useLayoutEffect(onReady, [onReady]);
  const fit = useMemo(
    () => viewFrame(lengthMeters, framedTo(hull, topZ), placed),
    [lengthMeters, hull, topZ, placed],
  );
  const geometries = useMemo(() => {
    const prisms = specBlock(spec, placed, lengthMeters);
    const reach = (SOFT_REACH * lengthMeters) / 2;
    const layers = soft
      ? Array.from({ length: SOFT_LAYERS }, (_, k) =>
          prisms.map((p) => growPrism(p, (reach * k) / SOFT_LAYERS)),
        )
      : [prisms];
    return layers.map((layer) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(blockTriangles(layer), 3));
      return g;
    });
  }, [spec, placed, lengthMeters, soft]);
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);

  const positions = useMemo(
    () => placed.map((l) => lightPosition(l, lengthMeters)),
    [placed, lengthMeters],
  );
  const seen = useMemo((): {
    light: PlacedLight;
    position?: [number, number, number];
    intensity?: number;
  }[] => {
    if (inViewAt === undefined)
      return placed.map((light, i) => ({ light, position: positions[i] }));
    if (!lightIntensity) return seatsSeenFrom(placed, positions, inViewAt);
    return placed
      .map((light, i) => ({
        light,
        position: positions[i],
        intensity: lightIntensity(light, inViewAt),
      }))
      .filter((s) => s.intensity > 0);
  }, [placed, positions, inViewAt, lightIntensity]);

  // Hard edges: a depth prepass, so the union draws each pixel once. Soft:
  // shells whose alphas compound to `opacity` where all of them overlap.
  const faded = opacity < 1;
  const alpha = soft ? 1 - Math.pow(1 - Math.min(opacity, 0.999), 1 / SOFT_LAYERS) : opacity;
  return (
    <group scale={fit.scale} position={fit.position}>
      <group rotation={heelRotation(heel)}>
        {!soft && faded && opacity > 0 && <mesh geometry={geometries[0]} material={DEPTH_ONLY} />}
        {opacity > 0 &&
          geometries.map((g, i) => (
            <mesh key={i} geometry={g}>
              <meshBasicMaterial
                color={SILHOUETTE_COLOR}
                transparent={soft || faded}
                opacity={alpha}
                depthWrite={!soft && !faded}
                toneMapped={false}
              />
            </mesh>
          ))}
        {seen.map(({ light, position, intensity }) => (
          <SceneLight
            key={light.key}
            light={light}
            lengthMeters={lengthMeters}
            position={position}
            intensity={intensity}
            glow={lightGlow?.(light)}
            unlit={unlit}
            flashesPerMinute={flashesPerMinute}
            flashOnSeconds={flashOnSeconds}
          />
        ))}
        {anchored && opacity > 0 && <AnchorCable lengthMeters={lengthMeters} />}
      </group>
      {sea && <Sea color={sea} lengthMeters={lengthMeters} horizon={horizon} />}
      {sea && reflection && !unlit && (
        <WaterReflection
          reflection={reflection}
          placed={placed}
          positions={positions}
          lengthMeters={lengthMeters}
          heel={heel}
          lightIntensity={lightIntensity}
          lightGlow={lightGlow}
          flashesPerMinute={flashesPerMinute}
          flashOnSeconds={flashOnSeconds}
        />
      )}
    </group>
  );
}

/** Shells in the soft variant, and how far the outermost reaches past the
 * block, as a fraction of her half-length. */
const SOFT_LAYERS = 8;
const SOFT_REACH = 0.08;

/** The sea's far edge, in her lengths: with a horizon the sea ends here,
 * inside the camera's far plane, and the haze stands round it. */
const HORIZON_REACH = 30;
/** The tallest haze band, in her lengths, at haze 1 (see Horizon). */
const HAZE_HEIGHT = 5;

/** The sea: one wide plane at the waterline, drawn from above only, so a
 * camera below it sees no water: the surface is clipped, not looked through.
 * Translucent, so the hull and her lights still read from above; it writes no
 * depth, so it never hides what the faded hull's prepass has drawn. With a
 * `horizon` the plane is a disc that ends HORIZON_REACH lengths out, its
 * colour running to the horizon's, under a band of haze. */
function Sea({
  color,
  lengthMeters,
  horizon,
}: {
  color: string;
  lengthMeters: number;
  horizon?: Horizon;
}): ReactElement {
  const reach = lengthMeters * HORIZON_REACH;
  const disc = useMemo(() => {
    if (!horizon) return undefined;
    const g = new THREE.RingGeometry(0, reach, 64, 12);
    const near = new THREE.Color(color);
    const far = new THREE.Color(horizon.color);
    const pos = g.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.hypot(pos.getX(i), pos.getY(i)) / reach;
      c.copy(near).lerp(far, t * t);
      c.toArray(colors, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, [horizon, color, reach]);
  const band = useMemo(() => {
    if (!horizon || !(horizon.haze > 0)) return undefined;
    const height = Math.min(1, horizon.haze) * HAZE_HEIGHT * lengthMeters;
    const g = new THREE.CylinderGeometry(reach, reach, height, 48, 1, true);
    g.translate(0, height / 2, 0);
    const low = new THREE.Color(horizon.color);
    const high = new THREE.Color(horizon.sky);
    const pos = g.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) (pos.getY(i) > 0 ? high : low).toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, [horizon, reach, lengthMeters]);
  useEffect(() => () => disc?.dispose(), [disc]);
  useEffect(() => () => band?.dispose(), [band]);
  if (disc)
    return (
      <>
        <mesh geometry={disc} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <meshBasicMaterial
            vertexColors
            side={THREE.FrontSide}
            transparent
            opacity={0.9}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {band && (
          <mesh geometry={band} renderOrder={1}>
            <meshBasicMaterial
              vertexColors
              side={THREE.BackSide}
              depthWrite={false}
              toneMapped={false}
              fog={false}
            />
          </mesh>
        )}
      </>
    );
  const size = lengthMeters * 200;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        color={color}
        side={THREE.FrontSide}
        transparent
        opacity={0.9}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/** One unlit material on every mesh under `root`, returned in a list so it
 * can be faded and disposed like ownMaterials'. */
function flatMaterial(root: THREE.Object3D): THREE.Material[] {
  const flat = new THREE.MeshBasicMaterial({ color: SILHOUETTE_COLOR, toneMapped: false });
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) mesh.material = flat;
  });
  return [flat];
}

/** Writes depth, draws nothing: the faded hull's prepass. */
const DEPTH_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false });

/** Give every mesh under `root` its own copy of its material(s), and return
 * them, so they can be changed without touching the loader's cache. */
function ownMaterials(root: THREE.Object3D): THREE.Material[] {
  const out: THREE.Material[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const own = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) =>
      m.clone(),
    );
    mesh.material = Array.isArray(mesh.material) ? own : own[0]!;
    out.push(...own);
  });
  return out;
}

/** One light: a small emissive bead inside an additive halo, so it reads
 * as a light source from any angle rather than as a coloured dot that
 * disappears edge-on.
 *
 * Drawn without depth testing, so a light is never swallowed by the
 * stand-in mesh's oversized superstructure — which is a cartoon's, not
 * this vessel's. Which lights are drawn at all is Hull's call: every one,
 * as the 2D profile does, or only those in arc (inViewAt), as the bearing
 * view does. */
function SceneLight({
  light,
  lengthMeters,
  position,
  intensity = 1,
  glow = FLAT_HALO,
  unlit = false,
  flashesPerMinute,
  flashOnSeconds,
}: {
  light: PlacedLight;
  lengthMeters: number;
  /** Where to seat it; falls back to the analytic position when the mesh
   * could not be profiled. */
  position?: [number, number, number];
  /** 0..1, dims the bead and the halo together. */
  intensity?: number;
  /** The halo's size and falloff, and the bead's share (see halo.ts). Default: the flat original. */
  glow?: HaloProfile;
  /** By day: the lens alone, unlit, with no halo and no flash. */
  unlit?: boolean;
  /** See ModelCanvas. */
  flashesPerMinute?: number;
  flashOnSeconds?: number;
}): ReactElement {
  const halo = useRef<THREE.Group>(null);
  const r = lightRadius(lengthMeters);
  const at = position ?? lightPosition(light, lengthMeters);
  const fill = glow.color ?? lightFill(light.color);

  useFrame(({ clock }) => {
    if (!halo.current) return;
    // Read each frame, so a change in the system setting lands without a remount.
    const on =
      light.character !== 'flashing' ||
      flashLit(clock.elapsedTime, flashesPerMinute, flashOnSeconds, prefersReducedMotion());
    halo.current.visible = on;
  });

  if (unlit) {
    return (
      <group position={at}>
        <mesh renderOrder={2}>
          <sphereGeometry args={[r, 12, 12]} />
          <meshBasicMaterial color={unlitFill(light.color)} depthTest={false} toneMapped={false} />
        </mesh>
        <mesh renderOrder={1}>
          <sphereGeometry args={[r * 1.25, 12, 12]} />
          <meshBasicMaterial color={UNLIT_RIM} depthTest={false} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  return (
    <group position={at}>
      <mesh renderOrder={2}>
        <sphereGeometry args={[r, 12, 12]} />
        {/* transparent so it joins the faded hull's pass and renderOrder puts it after */}
        <meshBasicMaterial
          color={fill}
          transparent
          opacity={intensity * (glow.core ?? 1)}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* after the core (2), or the core paints over the glow */}
      <group ref={halo}>
        {haloShells(glow).map((shell, i) => (
          <mesh key={i} renderOrder={3}>
            <sphereGeometry args={[r * shell.radius, 12, 12]} />
            <meshBasicMaterial
              color={fill}
              transparent
              opacity={shell.opacity * intensity}
              blending={THREE.AdditiveBlending}
              depthTest={false}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** One lantern's light on her own hull (see ownLights.ts): a hemisphere spot
 * down the middle of a screened arc, a point light for an all-round one, in
 * the lantern's colour, flashing with its halo. Dark during a flash's off-time by
 * intensity, not visibility, so the scene's light count never changes; Hull
 * mounts it on the shaded mesh whatever the light, for the same reason. */
function HullLight({
  light,
  position,
  radius,
  intensity,
  distance,
  flashesPerMinute,
  flashOnSeconds,
}: {
  light: PlacedLight;
  /** Its seat, in her metres. */
  position: [number, number, number];
  /** Its bead's radius, in her metres (see castFrom). */
  radius: number;
  /** Candela, from hullLightIntensity. */
  intensity: number;
  /** World units past which it lights nothing. */
  distance: number;
  flashesPerMinute?: number;
  flashOnSeconds?: number;
}): ReactElement {
  const cast = useMemo(() => lightCast(light.arc), [light.arc]);
  // The target rides as a child, so the cone turns with her heel.
  const lamp = useMemo(() => {
    if (cast.kind === 'point') return new THREE.PointLight();
    const s = new THREE.SpotLight();
    s.add(s.target);
    s.target.position.set(...cast.direction);
    s.angle = cast.angle;
    s.penumbra = cast.penumbra;
    return s;
  }, [cast]);
  useEffect(() => () => lamp.dispose(), [lamp]);
  useFrame(({ clock }) => {
    const on =
      light.character !== 'flashing' ||
      flashLit(clock.elapsedTime, flashesPerMinute, flashOnSeconds, prefersReducedMotion());
    lamp.intensity = on ? intensity : 0;
  });
  return (
    <primitive
      object={lamp}
      position={castFrom(position, cast, radius)}
      color={lightFill(light.color)}
      intensity={intensity}
      distance={distance}
      decay={2}
    />
  );
}

/** The anchor cable, when she is anchored: bow to the seabed, drawn in the
 * scene for the same reason the lights are. */
function AnchorCable({ lengthMeters }: { lengthMeters: number }): ReactElement {
  // One Line per length, not per render: Hull re-renders on every degree
  // the viewer walks round her.
  const line = useMemo(() => {
    const geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(lengthMeters / 2, lengthMeters * 0.08, 0),
      new THREE.Vector3(lengthMeters * 0.95, -lengthMeters * 0.35, 0),
    ]);
    const l = new THREE.Line(
      geometry,
      new THREE.LineDashedMaterial({
        color: '#7d8ea3',
        dashSize: lengthMeters * 0.03,
        gapSize: lengthMeters * 0.03,
      }),
    );
    l.computeLineDistances();
    return l;
  }, [lengthMeters]);
  useEffect(
    () => () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    },
    [line],
  );
  return <primitive object={line} />;
}

/** The in-canvas Suspense fallback: tells ModelCanvas a model is on its way,
 * so it can show its `loading` stand-in over the empty canvas meanwhile. */
function Pending({ onPending }: { onPending: (p: boolean) => void }): null {
  useLayoutEffect(() => {
    onPending(true);
    return () => onPending(false);
  }, [onPending]);
  return null;
}

const DAY_BACKGROUND = '#0a1622';

const DEG = Math.PI / 180;

// Straight down to straight up: tilt runs -90..90 (see tilt.ts).
const MIN_POLAR = 0;
const MAX_POLAR = 180 * DEG;
/** The furthest tilt OrbitRig seats at: short of the pole by far less than
 * the degree its reports round to. */
const POLE_SEAT = MAX_TILT - 1e-4;

/** Drives the camera from `theta` (relative bearing of the viewer, the
 * same angle the bearing view's slider carries) and `tilt` (elevation
 * above the waterline), and reports both back when the user drags, so
 * each stays one number rather than two. Works in view units (see
 * VIEW_FRAME), so it has no length to follow. */
function OrbitRig({
  theta,
  onTheta,
  tilt,
  onTilt,
  pan,
  level = false,
}: {
  theta: number;
  onTheta?: (t: number) => void;
  tilt: number;
  onTilt?: (t: number) => void;
  pan: boolean;
  /** Pin the camera to the waterline's level (tilt 0): the silhouette. */
  level?: boolean;
}): ReactElement {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera);
  // The last angles this component itself reported, or seated the camera at.
  // Without them, our own report comes back as a prop and re-seats the
  // camera mid-drag, and a seat at 112.5 echoes back rounded to 113.
  const reported = useRef<{ theta: number; tilt: number; seat?: boolean } | null>(null);

  useEffect(() => {
    const r = reported.current;
    // Seated where the camera can go, so a wrapped tilt from the bearing
    // view does not echo back clamped and pull that view in with it.
    const seated = Math.min(MAX_TILT, Math.max(MIN_TILT, tilt));
    if (r && !r.seat && nearDegree(r.theta, theta) && nearDegree(r.tilt, seated)) return;
    reported.current = { theta, tilt: seated, seat: true };
    // At theta 90 the bow falls to the right of the frame, as it does in
    // the 2D profile. A hair short of a pole, where the azimuth is still
    // defined: on it OrbitControls reads theta as 90, and a tilt seated at
    // 90 would drag theta round with it.
    camera.position.set(...orbitPosition(theta, Math.min(POLE_SEAT, Math.max(-POLE_SEAT, seated))));
    controls.current?.update();
  }, [theta, tilt, camera]);

  return (
    <OrbitControls
      ref={controls}
      target={[0, 0, 0]}
      enablePan={pan}
      enableZoom
      minDistance={VIEW_FRAME.minDistance}
      maxDistance={VIEW_FRAME.maxDistance}
      minPolarAngle={level ? MAX_POLAR : MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      onChange={() => {
        const c = controls.current;
        if (!c) return;
        const next = orbitAngles(c.getAzimuthalAngle(), c.getPolarAngle());
        const prev = reported.current;
        const sameTheta = prev !== null && nearDegree(prev.theta, next.theta);
        const sameTilt = prev !== null && nearDegree(prev.tilt, next.tilt);
        if (sameTheta && sameTilt) return;
        reported.current = next;
        if (!sameTheta) onTheta?.(next.theta);
        if (!sameTilt) onTilt?.(next.tilt);
      }}
    />
  );
}

export function ModelCanvas({
  modelUrl,
  lengthMeters,
  placed,
  anchored = false,
  theta = 90,
  onTheta,
  tilt = DEFAULT_TILT,
  onTilt,
  hull = NO_HULL,
  topZ,
  inViewAt,
  hullOpacity = 1,
  background = DAY_BACKGROUND,
  night = false,
  pan = !night,
  sea,
  horizon,
  reflection,
  silhouette,
  blockSpec,
  lightIntensity,
  lightGlow,
  unlit = false,
  flashesPerMinute,
  flashOnSeconds,
  heel = 0,
  lightsOnHull = 0,
  moon = 1,
  exposure = 0,
  bloom = 0,
  bloomRadius = DEFAULT_BLOOM_RADIUS,
  bloomThreshold = DEFAULT_BLOOM_THRESHOLD,
  overPole = false,
  label,
  fallback = <div className="scene-3d" />,
  loading,
  onError,
}: {
  /** URL of the .glb to render. This package ships one at
   * `nav-wright/models/3dbenchy-lowpoly.glb`; resolve it however your
   * bundler resolves assets and pass the result. */
  modelUrl: string;
  lengthMeters: number;
  placed: PlacedLight[];
  anchored?: boolean;
  /** Relative bearing of the viewer, in degrees — the same angle the
   * bearing view carries, so the two views agree on where you stand. */
  theta?: number;
  onTheta?: (t: number) => void;
  /** Camera elevation above the waterline, degrees. */
  tilt?: number;
  onTilt?: (t: number) => void;
  /** The hull spec's stations (half-beam, masts, stern and bow) in fx/py
   * units, so each light can be seated on the mesh's counterpart of where
   * the 2D profile put it, the mesh fitted to the spec's own bow-to-stern
   * span, and the view framed on her (mast heights too: pass the HullSpec). The default seats everything on the centreline and
   * fits the mesh to the full length. */
  hull?: HullStations;
  /** The mesh's top above the waterline in z units (meshTopZ, from her
   * catalog record), when she stands taller than the spec's masts: the
   * frame holds her rig instead of cropping it. */
  topZ?: number;
  /** Draw only the lights a viewer at this relative bearing can see (their
   * arc holds it), as the bearing view does. Undefined draws every light,
   * as the profile does. Pass `theta` here to keep the exam's meaning. */
  inViewAt?: number;
  /** The mesh's opacity, 0 (lights only) .. 1 (solid). */
  hullOpacity?: number;
  /** Canvas background colour. */
  background?: string;
  /** Moonlight rather than daylight on the mesh, and no panning: with the
   * orbit centre pinned to the vessel, the camera's azimuth is the viewer's
   * relative bearing and nothing else. */
  night?: boolean;
  /** Let the viewer pan the orbit centre off her. Default: by day only. */
  pan?: boolean;
  /** The sea's colour: a plane at the waterline, visible from below as well. Undefined draws none. */
  sea?: string;
  /** An opt-in horizon for the sea: see Horizon. Undefined draws the plain plane. */
  horizon?: Horizon;
  /** The lights' reflection on the sea (see reflection.ts), by night only.
   *  Undefined draws none. */
  reflection?: Reflection;
  /** With `inViewAt`: how bright each light reads, 0..1, from a bearing,
   *  in place of the hard in-arc cut. A light at 0 is not drawn. */
  lightIntensity?: LightIntensity;
  /** Each light's halo: size, brightness and falloff (see halo.ts).
   *  Undefined draws the flat original on every light. */
  lightGlow?: LightGlow;
  /** Draw each light as its lens by day, unlit: no glow, no halo, no flash. */
  unlit?: boolean;
  /** Flash rate for flashing lights, flashes per minute. Default: a 1.2 s period. */
  flashesPerMinute?: number;
  /** Seconds each flash stays lit, from the start of the period. Default 0.35. */
  flashOnSeconds?: number;
  /** Her heel, degrees: positive to starboard (the starboard side down),
   *  about her fore-and-aft axis at the waterline. The sea stays level, and
   *  the camera's tilt stays from the sea. Default 0, upright. */
  heel?: number;
  /** Her own lanterns lighting her deck, rail and topsides, each in its
   *  colour across its own arc (see ownLights.ts), 0 (none, the default) ..
   *  1: at 1, HULL_LIGHT_REACH of her length from a lantern is lit as
   *  brightly as the full moon lights her. The shaded model only, never by
   *  day (`unlit`). */
  lightsOnHull?: number;
  /** With `night`: the moonlight on her, 0 (a moonless night, only her own
   *  lights light her) .. 1 (the default, full moon). */
  moon?: number;
  /** The camera's exposure in stops: +1 doubles every pixel's light, sky
   *  and lights alike, -1 halves it. Default 0. */
  exposure?: number;
  /** Bloom: the glare round a bright light, 0 (none) .. MAX_BLOOM. Default 0. */
  bloom?: number;
  /** How far the bloom spreads, 0..1. Default DEFAULT_BLOOM_RADIUS. */
  bloomRadius?: number;
  /** The luminance, 0..1, below which nothing blooms. Default
   *  DEFAULT_BLOOM_THRESHOLD. */
  bloomThreshold?: number;
  /** Let `tilt` wrap past the poles (tilt.ts): the camera goes over her
   * and on, upside down, in the bearing view's own orbit (PoleOrbitRig)
   * rather than OrbitControls. `inViewAt` is then where the viewer stands:
   * pass viewerAt(theta, tilt).bearing. Default off: -90..90. */
  overPole?: boolean;
  /** Draw her flat, in one unlit colour, from the waterline's level (tilt
   * 0): her own mesh, or a block built from her spec (`blockSpec`). See
   * SilhouetteVariant. Undefined draws the shaded, orbitable model. */
  silhouette?: SilhouetteVariant;
  /** The spec the block variants are built from; a HullSpec fits. Without
   * it they draw the mesh. */
  blockSpec?: BlockSpec;
  /** Accessible name for the canvas. Comes from the caller's SceneLabels —
   * these views render without an IntlProvider, by design (searoom#20). */
  label?: string;
  /** Shown if the model or the WebGL context fails. */
  fallback?: ReactNode;
  /** Laid over the canvas while the model downloads (the lights ride on
   * it, so the canvas has nothing to show until then). Needs a positioned
   * parent, such as .scene-3d-stack. */
  loading?: ReactNode;
  onError?: (error: unknown) => void;
}): ReactElement {
  // Where the camera actually stands, for the arc cull: `inViewAt`, or the
  // orbit's own report while the viewer drags, so the cull is right even for
  // a caller that does not feed onTheta back in.
  const [seenFrom, setSeenFrom] = useState(inViewAt);
  const [lastInViewAt, setLastInViewAt] = useState(inViewAt);
  if (!Object.is(inViewAt, lastInViewAt)) {
    setLastInViewAt(inViewAt);
    setSeenFrom(inViewAt);
  }
  const [pending, setPending] = useState(true);
  const ready = useMemo(() => () => setPending(false), []);
  const level = silhouette !== undefined;
  const block = (silhouette === 'block' || silhouette === 'soft') && blockSpec !== undefined;
  const opacity = Math.min(1, Math.max(0, hullOpacity));
  const seenAt = inViewAt === undefined ? undefined : seenFrom;
  const moonlight = night ? moonShare(moon) : 1;
  return (
    <ModelErrorBoundary fallback={fallback} onError={onError}>
      <Canvas
        className="scene-3d"
        dpr={[1, 2]}
        gl={{ antialias: true }}
        camera={{ fov: VIEW_FRAME.fov, near: VIEW_FRAME.near, far: VIEW_FRAME.far }}
        role="img"
        aria-label={label}
      >
        <color attach="background" args={[background]} />
        <ambientLight intensity={night ? 0.12 * moonlight : 0.7} />
        <directionalLight
          position={[4, 6, 5]}
          intensity={night ? MOON_KEY * moonlight : 1.1}
          color={night ? '#8aa2c8' : '#ffffff'}
        />
        <directionalLight position={[-4, 3, -3]} intensity={night ? 0.06 * moonlight : 0.3} />
        {overPole ? (
          <PoleOrbitRig
            theta={theta}
            onTheta={onTheta}
            tilt={level ? 0 : tilt}
            onTilt={level ? undefined : onTilt}
            onSeen={(b) => {
              if (inViewAt !== undefined) setSeenFrom(b);
            }}
            level={level}
          />
        ) : (
          <OrbitRig
            theta={theta}
            onTheta={(t) => {
              if (inViewAt !== undefined) setSeenFrom(t);
              onTheta?.(t);
            }}
            tilt={level ? 0 : tilt}
            onTilt={level ? undefined : onTilt}
            pan={pan && !level}
            level={level}
          />
        )}
        <Suspense fallback={<Pending onPending={setPending} />}>
          {block ? (
            <BlockHull
              lengthMeters={lengthMeters}
              spec={blockSpec}
              hull={hull}
              placed={placed}
              anchored={anchored}
              inViewAt={seenAt}
              opacity={opacity}
              soft={silhouette === 'soft'}
              sea={sea}
              horizon={horizon}
              reflection={reflection}
              lightIntensity={lightIntensity}
              lightGlow={lightGlow}
              unlit={unlit}
              flashesPerMinute={flashesPerMinute}
              flashOnSeconds={flashOnSeconds}
              heel={heel}
              topZ={topZ}
              onReady={ready}
            />
          ) : (
            <Hull
              modelUrl={modelUrl}
              lengthMeters={lengthMeters}
              hull={hull}
              placed={placed}
              anchored={anchored}
              inViewAt={seenAt}
              opacity={opacity}
              flat={level}
              sea={sea}
              horizon={horizon}
              reflection={reflection}
              lightIntensity={lightIntensity}
              lightGlow={lightGlow}
              unlit={unlit}
              flashesPerMinute={flashesPerMinute}
              flashOnSeconds={flashOnSeconds}
              heel={heel}
              lightsOnHull={lightsOnHull}
              topZ={topZ}
              onReady={ready}
            />
          )}
        </Suspense>
        {postEffectsOn(exposure, bloom) && (
          <PostEffects
            exposure={exposure}
            bloom={bloom}
            bloomRadius={bloomRadius}
            bloomThreshold={bloomThreshold}
          />
        )}
      </Canvas>
      {pending && loading && (
        <div className="scene-3d-loading" style={{ position: 'absolute', inset: 0 }}>
          {loading}
        </div>
      )}
    </ModelErrorBoundary>
  );
}
