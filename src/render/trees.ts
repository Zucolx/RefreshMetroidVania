// Árboles: tronco por código y copa de «cartas» que siempre miran a la cámara,
// con normales de esfera. Da el aspecto esponjoso de los árboles de animación.
import * as THREE from 'three';
import { hash } from '../data/world.ts';
import type { Level, TreeKind } from '../sim/level.ts';
import { MeshBuilder, type Weight } from './geometry.ts';
import { seeThrough, toon } from './toon.ts';

const W: Weight = [[0, 1]];
let leaf: THREE.CanvasTexture | null = null;
export function leafTexture(): THREE.CanvasTexture {
  if (leaf) return leaf;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // Racimo de hojas, más denso en el centro; las de encima, más claras.
  for (let i = 0; i < 120; i++) { const q = Math.sqrt(r()) * 96, a = r() * 6.283, px = 128 + Math.cos(a) * q, py = 128 + Math.sin(a) * q, v = Math.round(178 + 77 * (i / 120)); x.save(); x.translate(px, py); x.rotate(a + (r() - 0.5) * 1.8); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-19, 0); x.quadraticCurveTo(0, -14, 21, 0); x.quadraticCurveTo(0, 14, -19, 0); x.fill(); x.restore(); }
  leaf = new THREE.CanvasTexture(c); leaf.colorSpace = THREE.SRGBColorSpace; leaf.anisotropy = 4; return leaf;
}

export interface Blob { x: number; y: number; z: number; r: number }
/** Copa: cartas repartidas por la superficie de varias esferas. La primera mitad basta de lejos. */
export function foliage(blobs: Blob[], n: number, size: number, dark: THREE.ColorRepresentation, light: THREE.ColorRepresentation, seed = 1): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], C: number[] = [], K: number[] = [], U: number[] = [], I: number[] = [], D = new THREE.Color(dark), L = new THREE.Color(light), c = new THREE.Color(), nr = new THREE.Vector3();
  const total = blobs.reduce((a, b) => a + b.r ** 2, 0), y0 = Math.min(...blobs.map((b) => b.y - b.r)), y1 = Math.max(...blobs.map((b) => b.y + b.r)), cx = blobs.reduce((a, b) => a + b.x * b.r, 0) / blobs.reduce((a, b) => a + b.r, 0);
  for (let i = 0; i < n; i++) {
    let q = hash(i * 7 + seed, 3) * total, b = blobs[0]; for (const k of blobs) { q -= k.r ** 2; if (q <= 0) { b = k; break; } }
    const u = hash(i + seed, 11) * 2 - 0.85, a = hash(i + seed, 23) * 6.283, uu = Math.max(-1, Math.min(1, u)), h = Math.sqrt(1 - uu * uu), rr = b.r * (0.72 + 0.28 * hash(i, 31 + seed)), x = b.x + Math.sin(a) * h * rr, y = b.y + uu * rr * 0.9, z = b.z + Math.cos(a) * h * rr;
    nr.set(Math.sin(a) * h, uu, Math.cos(a) * h).multiplyScalar(0.6).add(new THREE.Vector3(x - cx, (y - y0) / (y1 - y0) * 1.6 - 0.4, z).multiplyScalar(0.35)).normalize();
    const t = THREE.MathUtils.clamp((y - y0) / (y1 - y0) * 0.75 + uu * 0.3 + (hash(i, 5) - 0.5) * 0.18, 0, 1); c.copy(D).lerp(L, t); const s = size * (0.8 + 0.45 * hash(i, 41)), ro = hash(i, 51) * 6.283, k = P.length / 3;
    for (const [ex, ey] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, z); N.push(nr.x, nr.y, nr.z); C.push(c.r, c.g, c.b); U.push((ex + 1) / 2, (ey + 1) / 2); K.push((ex * Math.cos(ro) - ey * Math.sin(ro)) * s, (ex * Math.sin(ro) + ey * Math.cos(ro)) * s, i / n); }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('corner', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeBoundingSphere(); if (g.boundingSphere) g.boundingSphere.radius += size * 2; return g;
}
export const windU = { value: 0 };
const spread = (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.uniforms.uWind = windU;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 corner; uniform float uWind;').replace('#include <project_vertex>', `
    vec4 mvPosition = vec4(transformed, 1.0); float isc = 1.0;
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition; isc = length(instanceMatrix[0].xyz);
    #endif
    vec4 wq = modelMatrix * mvPosition; float wv = sin(uWind * 1.6 + wq.x * 0.4 + wq.z * 0.3) + 0.5 * sin(uWind * 3.4 + corner.z * 30.0);
    mvPosition = modelViewMatrix * mvPosition; float ca = cos(wv * 0.05), sa = sin(wv * 0.05);
    mvPosition.xy += mat2(ca, sa, -sa, ca) * corner.xy * isc + vec2(wv * 0.035 * isc, 0.0); gl_Position = projectionMatrix * mvPosition;`);
};
/** Material de copa. `fade`: se vuelve de trama si la cámara está dentro. */
export function leafMaterial(): THREE.MeshToonMaterial {
  const m = toon({ vertexColors: true, map: leafTexture(), side: THREE.DoubleSide, rim: 0, key: 'copa', patch: (s) => {
    const base = s.vertexShader; spread(s);
    if (base.includes('vWorldP =')) s.vertexShader = s.vertexShader.replace('vWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;', 'vWorldP = wq.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nfloat nd = smoothstep(1.2, 3.6, length(vViewPosition)); if (nd < 0.999 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > nd) discard;'); seeThrough(s, '#include <alphatest_fragment>');
  } });
  m.alphaTest = 0.42; return m;
}
export function leafDepth(): THREE.MeshDepthMaterial { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTexture(), alphaTest: 0.5, side: THREE.DoubleSide }); d.onBeforeCompile = spread; d.customProgramCacheKey = () => 'copa-sombra'; return d; }
export const strip = (g: THREE.BufferGeometry): THREE.BufferGeometry => { g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g; };

type Def = { trunk: THREE.BufferGeometry; pole: THREE.BufferGeometry; near: THREE.BufferGeometry; far: THREE.BufferGeometry; tint: [number, number, number][] };
let kinds: Record<TreeKind, Def> | null = null;
function archetypes(): Record<TreeKind, Def> { return (kinds ??= grow()); }
function grow(): Record<TreeKind, Def> {
  const bark = '#7a5a44', deep = '#5d4650', H = (h: number) => new THREE.Color(h).toArray() as [number, number, number];
  const oak = new MeshBuilder().strand([0, -0.4, 0], [0.12, 1.6, 0.05], [0.05, 3.4, 0], [0.46, 0.27, 0.17], bark, W, { seg: 8, steps: 5 }).strand([0.08, 2.1, 0], [0.7, 2.9, 0.2], [1.2, 3.7, 0.35], [0.14, 0.1, 0.05], bark, W, { seg: 6, steps: 3 }).strand([0.05, 2.4, 0], [-0.6, 3.1, -0.2], [-1.1, 3.9, -0.3], [0.13, 0.09, 0.05], bark, W, { seg: 6, steps: 3 });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.3; oak.strand([Math.sin(a) * 0.2, 0.55, Math.cos(a) * 0.2], [Math.sin(a) * 0.5, 0.12, Math.cos(a) * 0.5], [Math.sin(a) * 0.95, -0.25, Math.cos(a) * 0.95], [0.16, 0.13, 0.03], bark, W, { seg: 4, steps: 2 }); }
  const tall = new MeshBuilder().strand([0, -0.5, 0], [0.35, 4, 0.2], [-0.1, 9.2, 0], [0.58, 0.32, 0.16], deep, W, { seg: 8, steps: 7 }).strand([0.15, 5.2, 0.1], [1.1, 6.6, 0.4], [1.9, 7.6, 0.6], [0.16, 0.11, 0.05], deep, W, { seg: 6, steps: 3 }).strand([0.1, 6, 0], [-0.9, 7.2, -0.5], [-1.6, 8.4, -0.8], [0.15, 0.1, 0.05], deep, W, { seg: 6, steps: 3 });
  for (let i = 0; i < 4; i++) { const a = i * 1.57; tall.strand([Math.sin(a) * 0.25, 0.9, Math.cos(a) * 0.25], [Math.sin(a) * 0.6, 0.2, Math.cos(a) * 0.6], [Math.sin(a) * 1.35, -0.3, Math.cos(a) * 1.35], [0.2, 0.15, 0.03], deep, W, { seg: 4, steps: 2 }); }
  const pine = new MeshBuilder().strand([0, -0.5, 0], [0, 4, 0], [0, 9.5, 0], [0.34, 0.2, 0.04], '#5a4238', W, { seg: 7, steps: 4 });
  const pineBlobs: Blob[] = Array.from({ length: 7 }, (_, i) => ({ x: 0, y: 2.6 + i * 1.12, z: 0, r: 2.05 - i * 0.26 }));
  const ob: Blob[] = [{ x: 0.1, y: 4.7, z: 0, r: 1.9 }, { x: 1.35, y: 4.1, z: 0.4, r: 1.3 }, { x: -1.25, y: 4.25, z: -0.3, r: 1.35 }, { x: 0.1, y: 4.1, z: 1.25, r: 1.2 }, { x: 0, y: 4.0, z: -1.25, r: 1.2 }];
  const tb: Blob[] = [{ x: 0, y: 10, z: 0, r: 2.3 }, { x: 1.9, y: 8.3, z: 0.6, r: 1.6 }, { x: -1.7, y: 9, z: -0.8, r: 1.7 }, { x: 0.4, y: 8.6, z: 1.7, r: 1.4 }, { x: 0, y: 8.8, z: -1.7, r: 1.4 }];
  // De lejos basta un poste de cinco caras.
  const pole = (h: number, r: number, c: string) => strip(new MeshBuilder().strand([0, -0.4, 0], [0.1, h / 2, 0], [0, h, 0], [r, r * 0.65, r * 0.4], c, W, { seg: 5, steps: 2 }).build()), PO = pole(3.6, 0.42, bark), PT = pole(9, 0.5, deep), PP = pole(8, 0.32, '#5a4238');
  const dead = '#6a5a58', cypress = new MeshBuilder().strand([0, -0.5, 0], [0, 3, 0], [0, 9, 0], [0.24, 0.16, 0.03], '#5a4640', W, { seg: 6, steps: 4 }), PC = pole(8, 0.24, '#5a4640'), PB = pole(4.6, 0.3, dead);
  const bare = new MeshBuilder().strand([0, -0.4, 0], [0.3, 1.9, 0.1], [-0.15, 4.6, 0], [0.36, 0.22, 0.05], dead, W, { seg: 7, steps: 6 }); for (const [a, y, l] of [[0.4, 1.9, 1.7], [2.6, 2.4, 1.5], [4.4, 2.9, 1.3], [1.5, 3.3, 1], [5.6, 3.7, 0.8]]) { const X = Math.sin(a), Z = Math.cos(a); bare.strand([X * 0.1, y, Z * 0.1], [X * l * 0.6, y + 0.5, Z * l * 0.6], [X * l, y + 1.5, Z * l], [0.13, 0.08, 0.02], dead, W, { seg: 5, steps: 4 }).strand([X * l * 0.6, y + 0.5, Z * l * 0.6], [X * l * 0.9 + Z * 0.3, y + 0.7, Z * l * 0.9 - X * 0.3], [X * l * 1.1 + Z * 0.6, y + 1.2, Z * l * 1.1 - X * 0.6], [0.06, 0.04, 0.01], dead, W, { seg: 4, steps: 3 }); }
  // Mangle: tronco en el aire sobre zancos de raíz
  const stilt = new MeshBuilder().strand([0, 1.3, 0], [0.14, 3, 0.06], [0, 4.6, 0], [0.36, 0.26, 0.17], '#6f5a48', W, { seg: 8, steps: 4 }).strand([0.06, 3, 0], [0.8, 3.9, 0.3], [1.4, 4.7, 0.4], [0.14, 0.1, 0.05], '#6f5a48', W, { seg: 6, steps: 3 }).strand([0.05, 3.2, 0], [-0.7, 4, -0.3], [-1.3, 4.9, -0.4], [0.13, 0.09, 0.05], '#6f5a48', W, { seg: 6, steps: 3 }); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2, q = 0.95 + (i % 2) * 0.4; stilt.strand([Math.sin(a) * 0.14, 1.9, Math.cos(a) * 0.14], [Math.sin(a) * q * 0.9, 1.5, Math.cos(a) * q * 0.9], [Math.sin(a) * q * 1.25, -0.5, Math.cos(a) * q * 1.25], [0.13, 0.11, 0.07], '#6f5a48', W, { seg: 5, steps: 5 }); }
  // Árbol de luna: corteza de plata y copa en dos pisos
  const silver = '#a9a6c8', moon = new MeshBuilder().strand([0, -0.5, 0], [-0.4, 3.2, 0.2], [0.2, 7.4, 0], [0.42, 0.24, 0.1], silver, W, { seg: 8, steps: 6 }).strand([-0.15, 3.2, 0.1], [1, 4.2, 0.5], [1.9, 4.6, 0.8], [0.15, 0.1, 0.05], silver, W, { seg: 6, steps: 3 }).strand([-0.1, 4, 0], [-1, 5, -0.4], [-1.8, 5.5, -0.7], [0.14, 0.09, 0.05], silver, W, { seg: 6, steps: 3 }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.9; moon.strand([Math.sin(a) * 0.2, 0.6, Math.cos(a) * 0.2], [Math.sin(a) * 0.5, 0.15, Math.cos(a) * 0.5], [Math.sin(a) * 1.05, -0.25, Math.cos(a) * 1.05], [0.16, 0.12, 0.03], silver, W, { seg: 4, steps: 2 }); }
  const pale = '#e8c8b8', candy = new MeshBuilder().strand([0, -0.5, 0], [0.16, 2, 0.08], [0, 4.6, 0], [0.36, 0.24, 0.16], pale, W, { seg: 8, steps: 5 }).strand([0.06, 2.6, 0], [0.6, 3.5, 0.2], [1.1, 4.4, 0.4], [0.12, 0.09, 0.05], pale, W, { seg: 6, steps: 3 }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.8; candy.strand([Math.sin(a) * 0.16, 0.45, Math.cos(a) * 0.16], [Math.sin(a) * 0.4, 0.1, Math.cos(a) * 0.4], [Math.sin(a) * 0.72, -0.25, Math.cos(a) * 0.72], [0.13, 0.1, 0.03], pale, W, { seg: 4, steps: 2 }); } const PC2 = pole(4.4, 0.36, pale);
  // Espino: tronco oscuro que se retuerce, con púas, y copa ancha y baja. El rosal es el mismo, florido.
  const dusk = '#5a3f48', espino = new MeshBuilder().strand([0, -0.5, 0], [0.55, 2.2, 0.25], [-0.15, 5.4, 0], [0.5, 0.3, 0.17], dusk, W, { seg: 8, steps: 7 }).strand([0.28, 2.3, 0.12], [1.4, 3.5, 0.5], [2.3, 4.2, 0.4], [0.18, 0.13, 0.05], dusk, W, { seg: 6, steps: 4 }).strand([0.1, 3.2, 0.05], [-1, 4.2, -0.6], [-2, 4.7, -0.7], [0.17, 0.11, 0.05], dusk, W, { seg: 6, steps: 4 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; espino.strand([Math.sin(a) * 0.2, 0.7, Math.cos(a) * 0.2], [Math.sin(a) * 0.6, 0.2, Math.cos(a) * 0.6], [Math.sin(a) * 1.25, -0.3, Math.cos(a) * 1.25], [0.19, 0.14, 0.03], dusk, W, { seg: 4, steps: 2 }); } for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.9 + i * 0.42, X = 0.16 + Math.sin(y * 0.6) * 0.22; espino.strand([X + Math.sin(a) * 0.22, y, Math.cos(a) * 0.22], [X + Math.sin(a) * 0.42, y + 0.06, Math.cos(a) * 0.42], [X + Math.sin(a) * 0.62, y + 0.2, Math.cos(a) * 0.62], [0.06, 0.035, 0.004], '#d8c8a8', W, { seg: 4, steps: 2 }); }
  const eb: Blob[] = [{ x: -0.1, y: 6.2, z: 0, r: 1.9 }, { x: 1.9, y: 5, z: 0.4, r: 1.5 }, { x: -1.9, y: 5.5, z: -0.6, r: 1.6 }, { x: 0.3, y: 5.5, z: 1.7, r: 1.35 }, { x: 0, y: 5.4, z: -1.7, r: 1.35 }], PE = pole(5, 0.42, dusk);
  const mb: Blob[] = [{ x: 0.2, y: 8, z: 0, r: 1.9 }, { x: 2, y: 5.2, z: 0.8, r: 1.35 }, { x: -1.9, y: 6.1, z: -0.7, r: 1.4 }, { x: 0.3, y: 6.9, z: 1.3, r: 1.2 }, { x: 0.1, y: 7, z: -1.4, r: 1.2 }], PM = pole(7.2, 0.4, silver);
  // Cardón: columna acanalada con brazos en candelabro y flores arriba. Drago: tronco que se abre como un paraguas de copa plana.
  const cac = '#5f8a4e', cac2 = '#7aa35c', cardon = new MeshBuilder().strand([0, -0.4, 0], [0.05, 2.6, 0], [0, 5.6, 0], [0.42, 0.46, 0.3], cac, W, { seg: 10, steps: 8 }).add(new THREE.SphereGeometry(1, 9, 7), cac2, W, { at: [0, 5.6, 0], scale: [0.3, 0.26, 0.3] }); for (const [a, y, l, h] of [[0.5, 1.9, 1.15, 2.1], [3.4, 2.6, 1.05, 1.6], [2, 3.2, 0.9, 1.1]]) { const X = Math.sin(a), Z = Math.cos(a); cardon.strand([X * 0.3, y, Z * 0.3], [X * l * 0.86, y - 0.05, Z * l * 0.86], [X * l, y + 0.55, Z * l], [0.24, 0.27, 0.27], cac, W, { seg: 8, steps: 5 }).strand([X * l, y + 0.45, Z * l], [X * l * 1.02, y + h * 0.6, Z * l * 1.02], [X * l, y + h, Z * l], [0.27, 0.27, 0.2], cac, W, { seg: 8, steps: 4 }).add(new THREE.SphereGeometry(1, 9, 7), cac2, W, { at: [X * l, y + h, Z * l], scale: [0.2, 0.18, 0.2] }).add(new THREE.SphereGeometry(1, 9, 7), '#ff7a9a', W, { at: [X * l, y + h + 0.18, Z * l], scale: [0.13, 0.09, 0.13] }); }
  for (let i = 0; i < 10; i++) { const a = i * 0.628; for (let j = 0; j < 3; j++) { const y = 0.5 + j * 1.7; cardon.strand([Math.sin(a) * 0.42, y, Math.cos(a) * 0.42], [Math.sin(a) * 0.49, y + 0.8, Math.cos(a) * 0.49], [Math.sin(a) * 0.44, y + 1.6, Math.cos(a) * 0.44], [0.02, 0.05, 0.02], '#8fb86a', W, { seg: 4, steps: 3 }); } } for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; cardon.add(new THREE.SphereGeometry(1, 9, 7), i % 2 ? '#ffd0dc' : '#ff7a9a', W, { at: [Math.sin(a) * 0.17, 5.84, Math.cos(a) * 0.17], scale: [0.13, 0.1, 0.13] }); }
  const dry = '#8a6a50', drago = new MeshBuilder().strand([0, -0.5, 0], [0.28, 1.6, 0.1], [0, 3.1, 0], [0.5, 0.32, 0.3], dry, W, { seg: 8, steps: 6 }); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, l = 1.7 + (i % 2) * 0.5; drago.strand([Math.sin(a) * 0.1, 2.9, Math.cos(a) * 0.1], [Math.sin(a) * l * 0.55, 3.9, Math.cos(a) * l * 0.55], [Math.sin(a) * l, 4.7 + (i % 3) * 0.14, Math.cos(a) * l], [0.19, 0.13, 0.07], dry, W, { seg: 6, steps: 4 }); } for (let i = 0; i < 4; i++) { const a = i * 1.57; drago.strand([Math.sin(a) * 0.2, 0.6, Math.cos(a) * 0.2], [Math.sin(a) * 0.6, 0.12, Math.cos(a) * 0.6], [Math.sin(a) * 1.15, -0.3, Math.cos(a) * 1.15], [0.2, 0.14, 0.03], dry, W, { seg: 4, steps: 2 }); }
  // Palmera: tronco anillado que se vence hacia un lado y hojas de verdad, con el nervio doblado. Olivo: tronco viejo y retorcido, copa de plata.
  const husk = '#a5835c', palm = (fronds: number, seg: number, rings: boolean) => {
    const b = new MeshBuilder(), lean = 1.25, H0 = 7.4; b.strand([0, -0.5, 0], [0.1, H0 * 0.5, 0], [lean, H0, 0], [0.34, 0.2, 0.17], husk, W, { seg: rings ? 8 : 5, steps: rings ? 8 : 3 }); if (rings) for (let i = 0; i < 11; i++) { const t = (i + 0.6) / 11.4, x = 2 * (1 - t) * t * 0.1 + t * t * lean, y = -0.5 * (1 - t) ** 2 + 2 * (1 - t) * t * H0 * 0.5 + t * t * H0; b.add(new THREE.TorusGeometry(0.3 - t * 0.1, 0.035, 4, 9).rotateX(Math.PI / 2), i % 2 ? '#8a6a48' : '#c2a078', W, { at: [x, y, 0] }); }
    for (let i = 0; i < fronds; i++) {
      const a = i * 2.4 + 0.2, up = 0.95 - (i % 3) * 0.55, L = 2.9 + (i % 4) * 0.25, p: number[] = [], pt = (t: number, s: number): [number, number, number] => { const r = L * t, y = up * r - (0.16 + up * 0.13) * r * r * 0.9, w = 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) * (1 - t * 0.25), dy = -Math.abs(s) * w * 0.55; return [Math.sin(a) * r + Math.cos(a) * s * w, y + dy, Math.cos(a) * r - Math.sin(a) * s * w]; };
      for (let k = 0; k < seg; k++) { const t0 = k / seg, t1 = (k + 1) / seg, m = (t0 + t1) / 2; for (const s of [-1, 1]) { const A = pt(t0, 0), B = pt(t1, 0), C2 = pt(m + 0.05, s), D = pt(Math.max(0, t0 - 0.02), s * 0.35); for (const tri of [[A, B, C2], [A, C2, D]]) { p.push(...tri.flat()); p.push(...[tri[0], tri[2], tri[1]].flat()); } } }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); b.add(q, i % 3 === 0 ? '#6fae4a' : i % 3 === 1 ? '#4f9648' : '#8cc25a', W, { at: [lean, H0 - 0.05, 0] });
    }
    if (rings) for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.5; b.add(new THREE.SphereGeometry(1, 8, 6), '#7a5232', W, { at: [lean + Math.sin(a) * 0.26, H0 - 0.22, Math.cos(a) * 0.26], scale: [0.17, 0.2, 0.17] }); } return b;
  };
  const old = '#8c7a68', olive = new MeshBuilder().strand([0, -0.5, 0], [0.5, 0.9, 0.2], [-0.1, 2.5, 0], [0.62, 0.4, 0.3], old, W, { seg: 9, steps: 6 }).strand([0.1, -0.3, 0.2], [-0.4, 1, 0.1], [0.25, 2.3, -0.1], [0.4, 0.24, 0.16], '#9c8a76', W, { seg: 7, steps: 5 }); for (const [a, l, y] of [[0.4, 1.7, 3.6], [2.4, 1.5, 3.9], [4.3, 1.8, 3.5], [5.5, 1.2, 4.1]]) olive.strand([0, 2.2, 0], [Math.sin(a) * l * 0.4, y - 0.7, Math.cos(a) * l * 0.4], [Math.sin(a) * l, y, Math.cos(a) * l], [0.22, 0.14, 0.05], old, W, { seg: 6, steps: 4 });
  const mk = (P: THREE.BufferGeometry, t: MeshBuilder, b: Blob[], n: number, s: number, d: string, l: string, tint: Def['tint'], seed: number): Def => ({ trunk: strip(t.build()), pole: P, near: foliage(b, n, s, d, l, seed), far: foliage(b, Math.round(n * 0.34), s * 1.55, d, l, seed), tint });
  return {
    oak: mk(PO, oak, ob, 66, 0.9, '#3f7f4a', '#b4d667', [H(0xffffff), H(0xf0ffe0), H(0xfff2c8), H(0xd8f5e4)], 1),
    tall: mk(PT, tall, tb, 74, 1.05, '#24696c', '#8fd39a', [H(0xffffff), H(0xe2ffff), H(0xfff6d8), H(0xe8dcff)], 2),
    pine: mk(PP, pine, pineBlobs, 62, 0.8, '#1f5a57', '#6fae7c', [H(0xffffff), H(0xe6fff4), H(0xf2f6d8)], 3),
    blossom: mk(PO, oak, ob, 66, 0.9, '#c9607f', '#ffdbe2', [H(0xffffff), H(0xfff0f4), H(0xffe6d8)], 4),
    autumn: mk(PO, oak, ob, 62, 0.9, '#a8452a', '#f2b04a', [H(0xffffff), H(0xffe2c0), H(0xffd0c0), H(0xfff6c8)], 5),
    cypress: mk(PC, cypress, Array.from({ length: 7 }, (_, i) => ({ x: 0, y: 1.6 + i * 1.25, z: 0, r: 0.95 - Math.abs(i - 2) * 0.13 })), 58, 0.62, '#2a4a3c', '#7a9a5c', [H(0xffffff), H(0xf0ffe8)], 6),
    luna: mk(PM, moon, mb, 70, 0.95, '#1d5f86', '#9ff5ea', [H(0xffffff), [1.15, 1.2, 1.25], H(0xd8e4ff), [0.95, 1.2, 1.15]], 8),
    lila: mk(PO, oak, [...ob, { x: 1.7, y: 3.1, z: 0.5, r: 0.9 }, { x: -1.6, y: 3.2, z: -0.4, r: 0.95 }, { x: 0.2, y: 3, z: 1.7, r: 0.85 }], 74, 0.88, '#5b3c9c', '#f0b4ff', [H(0xffffff), H(0xe8dcff), [1.2, 1.05, 1.15], H(0xffe0f0)], 9),
    mangle: mk(PO, stilt, [{ x: 0, y: 5.6, z: 0, r: 1.8 }, { x: 1.7, y: 5.1, z: 0.5, r: 1.35 }, { x: -1.6, y: 5.3, z: -0.4, r: 1.4 }, { x: 0.2, y: 5, z: 1.6, r: 1.25 }, { x: -0.1, y: 5, z: -1.6, r: 1.25 }], 66, 0.92, '#2c5a3c', '#a8c05a', [H(0xffffff), H(0xf0ffd8), H(0xe0f0e8)], 10),
    sauce: mk(PO, oak, [{ x: 0, y: 5.2, z: 0, r: 1.7 }, ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.698, q = i % 2 ? 2 : 1.55; return { x: Math.sin(a) * q, y: 3.9 - (i % 3) * 0.55, z: Math.cos(a) * q, r: 0.85 }; }), ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.3; return { x: Math.sin(a) * 2.1, y: 2.2 + (i % 2) * 0.5, z: Math.cos(a) * 2.1, r: 0.55 }; })], 92, 0.74, '#4a6a3a', '#cdd87a', [H(0xffffff), H(0xf4ffe0), H(0xfff4d0)], 11),
    // Copas de algodón de azúcar: bolas grandes y redondas sobre un tronco claro
    chicle: mk(PC2, candy, [{ x: 0, y: 5.9, z: 0, r: 2.05 }, { x: 1.35, y: 4.9, z: 0.5, r: 1.15 }, { x: -1.3, y: 5, z: -0.5, r: 1.2 }, { x: 0.2, y: 4.8, z: -1.35, r: 1 }], 76, 0.84, '#ee8cc4', '#fff0fa', [H(0xffffff), H(0xffe8fa), [1.05, 0.98, 1.12], H(0xfff2dc)], 12),
    menta: mk(PC2, candy, [{ x: 0, y: 4.3, z: 0, r: 1.75 }, { x: 0, y: 5.9, z: 0, r: 1.4 }, { x: 0, y: 7.2, z: 0, r: 0.95 }, { x: 0.05, y: 8.1, z: 0, r: 0.5 }], 80, 0.76, '#3fa89c', '#d6fff0', [H(0xffffff), H(0xe4fffa), [0.96, 1.04, 1.1], H(0xf4ffe4)], 13),
    espino: mk(PE, espino, eb, 74, 1, '#1f4244', '#7f9f78', [H(0xffffff), H(0xf4e4ea), H(0xe4f4ee), [1.02, 0.94, 0.98]], 14),
    rosal: mk(PE, espino, eb, 78, 0.94, '#8f2450', '#ffb4c4', [H(0xffffff), H(0xffe8f0), [1.06, 0.92, 0.98], H(0xfff0e4)], 15),
    brasa: mk(PB, bare, [{ x: 0.9, y: 4, z: 0.2, r: 1.15 }, { x: -1, y: 4.5, z: -0.3, r: 1.05 }, { x: 0.1, y: 5.2, z: 0.4, r: 1 }, { x: 0.3, y: 3.6, z: -0.9, r: 0.85 }], 26, 0.62, '#6e1a12', '#ff9a42', [H(0xffffff), H(0xffe0c8), [1.06, 0.9, 0.86]], 17),
    cardon: mk(pole(5.6, 0.62, cac), cardon, [{ x: 0, y: 5.95, z: 0, r: 0.12 }], 2, 0.13, '#ffd0dc', '#fff0f4', [H(0xffffff)], 21),
    drago: mk(pole(4.2, 0.5, dry), drago, [{ x: 0, y: 5.1, z: 0, r: 1.35 }, ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.898, q = 1.75 + (i % 2) * 0.35; return { x: Math.sin(a) * q, y: 4.95 + (i % 3) * 0.12, z: Math.cos(a) * q, r: 0.92 }; })], 60, 0.72, '#6a7a3a', '#cdc66a', [H(0xffffff), H(0xfff0d0), H(0xf0ffe0)], 22),
    palmera: mk(strip(palm(8, 3, false).build()), palm(13, 6, true), [{ x: 1.25, y: 7.5, z: 0, r: 0.14 }], 3, 0.3, '#3f7a3c', '#a8d068', [H(0xffffff), H(0xf6ffe0)], 23),
    olivo: mk(pole(3.4, 0.55, old), olive, [{ x: 0, y: 4.6, z: 0, r: 1.35 }, { x: 1.5, y: 4, z: 0.5, r: 1.1 }, { x: -1.3, y: 4.2, z: -0.5, r: 1.15 }, { x: 0.2, y: 3.9, z: 1.5, r: 0.95 }, { x: 0, y: 4.1, z: -1.5, r: 1 }], 70, 0.7, '#4f6a4c', '#c9d6a4', [H(0xffffff), H(0xf0f4e4), H(0xe4f0ec)], 24),
    bare: mk(PB, bare, [{ x: 1.1, y: 3.7, z: 0.2, r: 0.5 }, { x: -1.0, y: 4.4, z: -0.3, r: 0.45 }], 7, 0.45, '#7a4a34', '#c98a4a', [H(0xffffff), H(0xe8dcd0)], 7),
  };
}

interface Cell { kind: TreeKind; x: number; z: number; leaves: THREE.InstancedMesh; trunks: THREE.InstancedMesh; near: boolean }
/** Cerca, un sector por malla con todo el detalle y sombra. Lejos, una sola malla por especie. */
export class Trees {
  readonly group = new THREE.Group();
  private cells: Cell[] = []; private far = new Map<TreeKind, { leaves: THREE.InstancedMesh; trunks: THREE.InstancedMesh }>(); private reach = 1; private key = '';
  constructor(l: { trees: Level['trees'] }) {
    const A = archetypes(), mat = leafMaterial(), depth = leafDepth(), bark = toon({ vertexColors: true, rim: 0.25, key: 'tronco', patch: (s) => seeThrough(s, '#include <color_fragment>') }), S = 48, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), by = new Map<string, Level['trees']>(), total = new Map<TreeKind, number>();
    for (const t of l.trees) { const k = `${t.kind}|${Math.floor(t.x / S)}|${Math.floor(t.z / S)}`; (by.get(k) ?? by.set(k, []).get(k)!).push(t); total.set(t.kind, (total.get(t.kind) ?? 0) + 1); }
    for (const [k, list] of by) {
      const [kind, i, j] = k.split('|'), a = A[kind as TreeKind], tr = new THREE.InstancedMesh(a.trunk, bark, list.length), lv = new THREE.InstancedMesh(a.near, mat, list.length); lv.customDepthMaterial = depth;
      list.forEach((t, n) => { M.compose(new THREE.Vector3(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.yaw), new THREE.Vector3(t.s, t.s * (0.92 + hash(n, 3) * 0.2), t.s)); tr.setMatrixAt(n, M); lv.setMatrixAt(n, M); const c = a.tint[Math.floor(hash(Math.round(t.x), Math.round(t.z)) * a.tint.length)]; lv.setColorAt(n, C.setRGB(c[0], c[1], c[2])); });
      for (const m of [tr, lv]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); }
      this.cells.push({ kind: kind as TreeKind, x: (+i + 0.5) * S, z: (+j + 0.5) * S, leaves: lv, trunks: tr, near: true });
    }
    for (const [kind, n] of total) {
      const a = A[kind], lv = new THREE.InstancedMesh(a.far, mat, n), tr = new THREE.InstancedMesh(a.pole, bark, n); lv.setColorAt(0, C.set('#ffffff'));
      // Se dibujan detrás de lo cercano: casi todo lo que tapa lo cercano ni se pinta.
      for (const m of [lv, tr]) { m.frustumCulled = false; m.receiveShadow = false; m.renderOrder = 5; m.count = 0; this.group.add(m); } this.far.set(kind, { leaves: lv, trunks: tr });
    }
  }
  quality(q: string): void { this.reach = q === 'baja' ? 0.72 : 1; this.key = ''; }
  update(t: number, cam: THREE.Vector3, limit = 1e9, dir?: THREE.Vector3): void {
    void t; const N = 58 * this.reach, max = limit + 34; let key = '';
    // Rumbo de la cámara a saltos de 20°: lo que queda claramente a la espalda no entra en las mallas lejanas.
    const q = dir ? Math.round(Math.atan2(dir.x, dir.z) / 0.35) * 0.35 : 0, sx = Math.sin(q), sz = Math.cos(q), flat = !!dir && Math.abs(dir.y) < 0.6;
    for (const c of this.cells) { const d = Math.max(Math.abs(c.x - cam.x), Math.abs(c.z - cam.z)); c.near = d < (c.near ? N + 4 : N); c.leaves.visible = c.trunks.visible = c.near; const ex = c.x - cam.x, ez = c.z - cam.z, back = flat && (ex * sx + ez * sz) < -0.2 * Math.hypot(ex, ez); key += c.near ? '1' : d < max && !back ? '0' : '-'; }
    // Los lejanos solo se recolocan cuando algún sector cambia de grupo.
    if (key === this.key) return; this.key = key; const n = new Map<TreeKind, number>();
    // De cerca a lejos: lo tapado se descarta antes de calcular su color.
    const near = (c: Cell) => (c.x - cam.x) ** 2 + (c.z - cam.z) ** 2; for (const c of this.cells.filter((_, i) => key[i] === '0').sort((a, b) => near(a) - near(b))) { const f = this.far.get(c.kind)!, at = n.get(c.kind) ?? 0; f.leaves.instanceMatrix.array.set(c.leaves.instanceMatrix.array, at * 16); f.leaves.instanceColor!.array.set(c.leaves.instanceColor!.array, at * 3); f.trunks.instanceMatrix.array.set(c.trunks.instanceMatrix.array, at * 16); n.set(c.kind, at + c.leaves.count); }
    for (const [k, f] of this.far) { const q = n.get(k) ?? 0; for (const m of [f.leaves, f.trunks]) { m.count = q; m.visible = q > 0; m.instanceMatrix.needsUpdate = true; } f.leaves.instanceColor!.needsUpdate = true; }
  }
}
