// A .glb read into a three scene under Node, and its vertices.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { isGear } from '../src/sceneProfile.js';

// three's texture path reaches for browser globals. The tests read geometry
// only, so stub them rather than decode an image; GLTFLoader still warns about
// the texture it could not fetch, which is harmless.
const g = globalThis as Record<string, unknown>;
g.self ??= globalThis;
g.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });

export function loadGlb(file: string): Promise<THREE.Object3D> {
  const buf = readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(ab as ArrayBuffer, '', (gltf) => resolve(gltf.scene), reject);
  });
}

export interface Points {
  xyz: number[];
  index: number[];
}

/** Which way is up in a file. Raw kit files are glTF Y-up; everything
 * shipped in models/ is baked into the Benchy convention, Z up with the bow
 * on +X (MODELS.md), and is read through (x, y, z) -> (x, z, -y). */
export type MeshUp = 'y' | 'z';

/** Every mesh's vertices in scene coordinates, turned Y-up, with one merged
 * triangle index so sampleEdges() sees the real edges rather than the seams
 * between the parts. */
export function meshPoints(scene: THREE.Object3D, up: MeshUp): Points {
  scene.updateMatrixWorld(true);
  const xyz: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || isGear(mesh)) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const base = xyz.length / 3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(mesh.matrixWorld);
      if (up === 'z') xyz.push(v.x, v.z, -v.y);
      else xyz.push(v.x, v.y, v.z);
    }
    const idx = mesh.geometry.getIndex();
    if (idx) for (let i = 0; i < idx.count; i++) index.push(base + idx.getX(i));
    else for (let i = 0; i < pos.count; i++) index.push(base + i);
  });
  return { xyz, index };
}
