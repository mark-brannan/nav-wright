// The lights' reflection on the sea (#118 B6), drawn by ModelCanvas over its
// sea plane when a WaterReflection is given. The model and its knobs are in
// reflection.ts; this is the shader. Every fragment of the sea asks, for
// each light, how likely a wave facet there is to have the slope that sends
// that light to the eye, and how bright the light shines at the bearing
// from the lantern to that facet (the arc table), and adds the two up.

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlacedLight } from './placement.js';
import type { LightIntensity } from './sectorProfile.js';
import type { LightGlow } from './halo.js';
import { lightFill } from './svg.js';
import { flashLit, prefersReducedMotion } from './lantern.js';
import { lightPosition } from './modelTransform.js';
import type { WaterReflection as Reflection } from './reflection.js';
import { ARC_SAMPLES, MAX_REFLECTED, arcTable, glitterKernel, heeled } from './reflection.js';

const VERTEX = /* glsl */ `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
#define MAX_REFLECTED ${MAX_REFLECTED}
uniform vec3 uCamera;
uniform int uCount;
uniform vec3 uPos[MAX_REFLECTED];
uniform vec3 uColor[MAX_REFLECTED];
uniform float uOn[MAX_REFLECTED];
uniform sampler2D uArcs;
uniform float uStrength;
uniform float uRough;
uniform float uWaves;
uniform float uStretch;
uniform float uBlend;
uniform float uWavelength;
uniform float uTime;
varying vec3 vPos;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y) * 2.0 - 1.0;
}

// The sea's slope: crossing wave trains and a little noise, rms about 1.
vec2 waveSlope(vec2 p, float t) {
  vec2 s = vec2(0.0);
  s += vec2(0.98, 0.20) * cos(dot(p, vec2(0.98, 0.20)) * 6.1 - t * 1.9);
  s += vec2(0.62, -0.78) * cos(dot(p, vec2(0.62, -0.78)) * 9.7 - t * 2.4 + 1.3);
  s += vec2(-0.31, 0.95) * cos(dot(p, vec2(-0.31, 0.95)) * 14.3 - t * 2.9 + 2.1);
  s += vec2(0.85, 0.53) * cos(dot(p, vec2(0.85, 0.53)) * 21.7 - t * 3.6 + 0.4);
  s *= 0.63;
  s += 0.45 * vec2(noise(p * 31.0 + t * 0.7), noise(p * 31.0 + 17.0 - t * 0.6));
  return s;
}

void main() {
  vec3 col = vec3(0.0);
  if (uCamera.y > 0.0) {
    vec3 V = normalize(uCamera - vPos);
    vec2 along = normalize(V.xz + vec2(1e-6, 0.0));
    vec2 across = vec2(-along.y, along.x);
    vec2 w = waveSlope(vPos.xz / uWavelength, uTime) * uWaves;
    float wa = dot(w, along) * uStretch;
    float wc = dot(w, across);
    float ra = uRough * uStretch;
    // spray and chop: a facet catches the light a little off its own bearing
    float scatter = noise(vPos.xz / uWavelength * 23.0 + vec2(5.0, 11.0) + uTime) * uBlend;
    for (int i = 0; i < MAX_REFLECTED; i++) {
      if (i >= uCount) break;
      vec3 L = uPos[i];
      if (L.y <= 0.0 || uOn[i] <= 0.0) continue;
      vec3 H = normalize(V + normalize(L - vPos));
      vec2 need = -H.xz / H.y;
      float da = (dot(need, along) - wa) / ra;
      float dc = (dot(need, across) - wc) / uRough;
      float g = exp(-0.5 * (da * da + dc * dc));
      if (g < 0.002) continue;
      vec2 r = vPos.xz - L.xz;
      float b = atan(r.y, r.x) / 6.28318531 + scatter / 360.0;
      float k = texture2D(uArcs, vec2(fract(b), (float(i) + 0.5) / float(uCount))).r;
      col += uColor[i] * (g * k * uOn[i]);
    }
  }
  gl_FragColor = vec4(col * uStrength, 1.0);
  #include <colorspace_fragment>
}`;

/** How much of a light's own colour the sheen carries at full strength. */
const SHEEN = 0.85;
/** The waves' length scale, as a fraction of her length. */
const WAVELENGTH = 0.35;

export function WaterReflection({
  reflection,
  placed,
  positions,
  lengthMeters,
  heel = 0,
  lightIntensity,
  lightGlow,
  flashesPerMinute,
  flashOnSeconds,
}: {
  reflection: Reflection;
  placed: PlacedLight[];
  /** Each light's seat, as Hull placed it (before heel); a gap falls back to lightPosition. */
  positions?: readonly ([number, number, number] | undefined)[] | null;
  lengthMeters: number;
  heel?: number;
  lightIntensity?: LightIntensity;
  lightGlow?: LightGlow;
  flashesPerMinute?: number;
  flashOnSeconds?: number;
}): ReactElement | null {
  const mesh = useRef<THREE.Mesh>(null);
  const lights = useMemo(() => placed.slice(0, MAX_REFLECTED), [placed]);
  const geometry = useMemo(() => {
    const size = lengthMeters * 200;
    return new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  }, [lengthMeters]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const arcs = useMemo(() => {
    const t = new THREE.DataTexture(
      arcTable(lights, lightIntensity),
      ARC_SAMPLES,
      Math.max(1, lights.length),
      THREE.RedFormat,
      THREE.UnsignedByteType,
    );
    t.wrapS = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, [lights, lightIntensity]);
  useEffect(() => () => arcs.dispose(), [arcs]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          uCamera: { value: new THREE.Vector3() },
          uCount: { value: 0 },
          uPos: { value: Array.from({ length: MAX_REFLECTED }, () => new THREE.Vector3()) },
          uColor: { value: Array.from({ length: MAX_REFLECTED }, () => new THREE.Color()) },
          uOn: { value: new Array<number>(MAX_REFLECTED).fill(0) },
          uArcs: { value: null },
          uStrength: { value: 0 },
          uRough: { value: 1 },
          uWaves: { value: 0 },
          uStretch: { value: 1 },
          uBlend: { value: 0 },
          uWavelength: { value: 1 },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  // Before paint, so the first frame draws the sheen it was given.
  useLayoutEffect(() => {
    const u = material.uniforms;
    const kernel = glitterKernel(reflection);
    u.uStrength!.value = reflection.strength * SHEEN;
    u.uRough!.value = kernel.roughness;
    u.uWaves!.value = kernel.waves;
    u.uStretch!.value = kernel.stretch;
    u.uBlend!.value = reflection.blend;
    u.uWavelength!.value = lengthMeters * WAVELENGTH;
    u.uArcs!.value = arcs;
    u.uCount!.value = lights.length;
    lights.forEach((light, i) => {
      const at = positions?.[i] ?? lightPosition(light, lengthMeters);
      (u.uPos!.value as THREE.Vector3[])[i]!.set(...heeled(at, heel));
      (u.uColor!.value as THREE.Color[])[i]!.set(
        lightGlow?.(light).color ?? lightFill(light.color),
      );
    });
  }, [material, reflection, arcs, lights, positions, lengthMeters, heel, lightGlow]);

  const camera = useMemo(() => new THREE.Vector3(), []);
  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    const u = material.uniforms;
    (u.uCamera!.value as THREE.Vector3).copy(m.worldToLocal(camera.copy(state.camera.position)));
    const still = prefersReducedMotion();
    const t = state.clock.elapsedTime;
    u.uTime!.value = still ? 0 : t;
    const on = u.uOn!.value as number[];
    lights.forEach((light, i) => {
      on[i] =
        light.character !== 'flashing' || flashLit(t, flashesPerMinute, flashOnSeconds, still)
          ? 1
          : 0;
    });
  });

  if (lights.length === 0) return null;
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={2} />;
}
