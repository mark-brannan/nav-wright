// Exposure and bloom on the 3D canvas (#118 B2). Mounted by ModelCanvas only
// when either is off its default (postEffectsOn), so the default picture is
// drawn with no pass in the way.
//
// While mounted it takes over the canvas's render. The scene is drawn to the
// canvas exactly as without it, then that finished picture is copied out,
// bloomed in linear light, scaled by the exposure and written back. Working
// on the finished picture, rather than drawing the scene into a linear
// target, keeps today's blending and tone mapping, so the first notch of
// either slider moves the picture by that notch and no more.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { bloomSettings, exposureGain } from './exposure.js';

const VERTEX = /* glsl */ `
precision highp float;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
attribute vec3 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** The canvas's sRGB picture, as linear light. */
const DECODE = /* glsl */ `
precision highp float;
uniform sampler2D tFrame;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tFrame, vUv).rgb;
  gl_FragColor = vec4(mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)), 1.0);
}`;

/** Linear light times the exposure, clipped as a sensor clips, back to sRGB. */
const OUTPUT = /* glsl */ `
precision highp float;
uniform sampler2D tLinear;
uniform float gain;
varying vec2 vUv;
void main() {
  vec3 c = clamp(texture2D(tLinear, vUv).rgb * gain, 0.0, 1.0);
  gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
}`;

interface Buffers {
  /** The canvas's finished picture, sRGB, 8 bits. */
  frame: THREE.FramebufferTexture;
  /** The same in linear light, half-float, which the bloom adds to. */
  linear: THREE.WebGLRenderTarget;
  w: number;
  h: number;
}

function makeBuffers(width: number, height: number): Buffers {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  return {
    frame: new THREE.FramebufferTexture(w, h),
    linear: new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }),
    w,
    h,
  };
}

const drawn = new THREE.Vector2();

export function PostEffects({
  exposure,
  bloom,
  bloomRadius,
  bloomThreshold,
}: {
  /** Stops either side of none (exposureGain). */
  exposure: number;
  /** Bloom strength; 0 skips the bloom. */
  bloom: number;
  bloomRadius: number;
  bloomThreshold: number;
}): null {
  const fx = useMemo(() => {
    const decode = new THREE.RawShaderMaterial({
      uniforms: { tFrame: { value: null } },
      vertexShader: VERTEX,
      fragmentShader: DECODE,
    });
    const output = new THREE.RawShaderMaterial({
      uniforms: { tLinear: { value: null }, gain: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: OUTPUT,
    });
    return {
      decode,
      output,
      decodeQuad: new FullScreenQuad(decode),
      outputQuad: new FullScreenQuad(output),
      bloom: new UnrealBloomPass(new THREE.Vector2(1, 1), 0, 0, 0),
    };
  }, []);
  useEffect(
    () => () => {
      fx.decodeQuad.dispose();
      fx.outputQuad.dispose();
      fx.decode.dispose();
      fx.output.dispose();
      fx.bloom.dispose();
    },
    [fx],
  );

  // Sized to the drawing buffer, and remade in the frame that finds it resized.
  const held = useRef<Buffers | null>(null);
  useEffect(
    () => () => {
      held.current?.frame.dispose();
      held.current?.linear.dispose();
      held.current = null;
    },
    [],
  );

  // A positive priority: the canvas's own render is skipped for ours.
  useFrame(({ gl, scene, camera }, delta) => {
    gl.getDrawingBufferSize(drawn);
    let buffers = held.current;
    // Against the clamped size, so a zero-sized canvas (a collapsed panel, a
    // hidden tab) keeps its 1x1 buffers rather than remaking them every frame.
    if (!buffers || buffers.w !== Math.max(1, drawn.x) || buffers.h !== Math.max(1, drawn.y)) {
      buffers?.frame.dispose();
      buffers?.linear.dispose();
      buffers = makeBuffers(drawn.x, drawn.y);
      fx.bloom.setSize(buffers.w, buffers.h);
      held.current = buffers;
    }

    gl.setRenderTarget(null);
    gl.render(scene, camera);
    gl.copyFramebufferToTexture(buffers.frame);

    fx.decode.uniforms['tFrame']!.value = buffers.frame;
    gl.setRenderTarget(buffers.linear);
    fx.decodeQuad.render(gl);

    const glare = bloomSettings(bloom, bloomRadius, bloomThreshold);
    if (glare.strength > 0) {
      fx.bloom.strength = glare.strength;
      fx.bloom.radius = glare.radius;
      fx.bloom.threshold = glare.threshold;
      fx.bloom.render(gl, buffers.linear, buffers.linear, delta, false);
    }

    fx.output.uniforms['tLinear']!.value = buffers.linear.texture;
    fx.output.uniforms['gain']!.value = exposureGain(exposure);
    gl.setRenderTarget(null);
    fx.outputQuad.render(gl);
  }, 1);
  return null;
}
