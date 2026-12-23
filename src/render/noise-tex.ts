// Ruido de valores en una textura que se repite: mismo aspecto que calcularlo
// con senos en cada píxel, por una sola lectura.
import * as THREE from 'three';

const N = 128; let tex: THREE.DataTexture | null = null;
export function noiseTexture(): THREE.DataTexture {
  if (tex) return tex; const d = new Uint8Array(N * N); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = (s >>> 16) & 255; }
  tex = new THREE.DataTexture(d, N, N, THREE.RedFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; return tex;
}
/** Función GLSL con el nombre pedido (hace falta el uniforme `uNoise`). */
export const noiseGLSL = (name: string) => `uniform sampler2D uNoise;\nfloat ${name}(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return texture2D(uNoise, (i + f + 0.5) / ${N}.0).r; }`;
