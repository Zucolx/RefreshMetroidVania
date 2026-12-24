// Construcciones de la Fragua enana y del Volcán. Mismas medidas que sus cuerpos en data/forge.ts.
import * as THREE from 'three';
import { BONES, CANAL, cone, FALLS, HALLWAY, LAIR, LAMPS, LAVA, GAPS, polar, RAIL, ROOF, railAt, SHRINE, terrace, TUNNEL, VC } from '../data/forge.ts';
import { hash, noise } from '../data/terrain.ts';
import type { Building, Level, Region } from '../sim/level.ts';
import type { Lit } from './glade-buildings.ts';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';
import { StaticKit } from './static-kit.ts';

const PI = Math.PI, ROCK = '#4a3a3c', ROCK_HI = '#7a625c', DEEP = '#2e2226', BASALT = '#3a3034', BLOCK = '#857a78', BLOCK_HI = '#a89a92', IRON = '#4a4a56', STEEL = '#8a8fa0', TIMBER = '#6b4630', GOLD = '#c5a059', FIRE = '#ff8a3a', HOT = '#ffc46a';
type V = [number, number, number];
const curve = (p: V[]) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)));
const rockAt = (k: StaticKit, r: number, c: string, p: V, s: V = [1, 1, 1], seed = 0, top?: string) => k.add(new THREE.DodecahedronGeometry(r).scale(...s), c, p, [seed * 1.7, seed * 2.3, seed], { top, jitter: 0.14 });

// --- Lava ---
const LAVA_GLSL = `
  vec3 magma(vec2 p, float t, float shore){
    vec2 q = p + vec2(n(p * 1.6 + t * 0.018), n(p * 1.6 + 9.0 - t * 0.022)) * 1.1; float a = n(q * 1.9 + t * 0.012), b = n(q * 5.2 + vec2(-t * 0.03, t * 0.022)), v = abs(n(q * 2.7 + 4.0) - 0.5);
    float plate = smoothstep(0.40, 0.56, a * 0.66 + b * 0.34) * (1.0 - shore), vein = smoothstep(0.075, 0.0, v) * (0.75 + 0.25 * sin(t * 1.3 + p.x * 3.0));
    vec3 hot = mix(vec3(0.95, 0.16, 0.012), vec3(1.0, 0.52, 0.06), smoothstep(0.36, 0.72, b + shore * 0.35)); hot = mix(hot, vec3(1.0, 0.86, 0.36), smoothstep(0.66, 0.86, b + vein * 0.2 + shore * 0.22));
    vec3 c = mix(hot, vec3(0.055, 0.016, 0.014) + a * 0.03, plate * 0.94); c = mix(c, vec3(1.0, 0.46, 0.06), vein * plate * 0.9);
    // Burbujas que se hinchan y revientan
    vec2 g = p * 2.6, gi = floor(g); float h = fract(sin(dot(gi, vec2(127.1, 311.7))) * 43758.5), ph = fract(t * (0.12 + h * 0.16) + h * 9.0), r = length(fract(g) - 0.5 - (vec2(fract(h * 17.0), fract(h * 53.0)) - 0.5) * 0.4); c += vec3(1.0, 0.5, 0.1) * step(0.72, h) * smoothstep(0.06, 0.0, abs(r - ph * 0.34)) * (1.0 - ph) * 0.9;
    return c;
  }`;
const lavaMats: THREE.ShaderMaterial[] = [];
/** Superficie de la lava: placas oscuras, vetas al rojo y orilla más viva. */
function lakeMaterial(l: Level, r: Region | null, height: THREE.Texture | null): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: noiseTexture() }, t: { value: 0 }, uH: { value: height }, uSize: { value: l.size || 384 }, uN: { value: (l.cells || 256) + 1 }, uO: { value: new THREE.Vector2(r?.cx ?? 0, r?.cz ?? 0) } },
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); w = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>\nvarying vec3 w; uniform float t, uSize, uN; uniform sampler2D uH; uniform vec2 uO; ${noiseGLSL('n')} ${LAVA_GLSL}
      void main(){ float gy = texture2D(uH, (((w.xz - uO) / uSize + 0.5) * (uN - 1.0) + 0.5) / uN).r, dp = w.y - gy; if (dp < -0.02) discard; gl_FragColor = vec4(magma(w.xz * 0.17, t, smoothstep(0.9, 0.05, dp)), 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` });
  lavaMats.push(m); return m;
}
let fallMat: THREE.ShaderMaterial | null = null;
/** Lava que corre: cascadas y canal. `uv.y` baja con la corriente; `flow` descubre el cauce (0…1). */
function streamMaterial(own = false): THREE.ShaderMaterial {
  if (fallMat && !own) return fallMat; const m = new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: noiseTexture() }, t: { value: 0 }, flow: { value: 1 } },
    vertexShader: '#include <fog_pars_vertex>\nvarying vec2 q; void main(){ q = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>\nvarying vec2 q; uniform float t, flow; ${noiseGLSL('n')} void main(){ if (q.y > flow * 60.0 + (n(vec2(q.x * 7.0, 2.0)) - 0.5) * 1.5) discard; float a = n(vec2(q.x * 2.4, q.y * 0.34 - t * 0.5)), b = n(vec2(q.x * 6.5 + a, q.y * 0.9 - t * 1.25)); vec3 c = mix(vec3(0.82, 0.11, 0.01), vec3(1.0, 0.5, 0.05), smoothstep(0.3, 0.62, a)); c = mix(c, vec3(1.0, 0.86, 0.36), smoothstep(0.56, 0.8, b)); c = mix(c, vec3(0.10, 0.025, 0.02), smoothstep(0.66, 0.8, n(vec2(q.x * 3.3 + 7.0, q.y * 0.5 - t * 0.62))) * 0.85); gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` });
  lavaMats.push(m); if (!own) fallMat = m; return m;
}
/** Láminas de lava de una región. */
export function lavaMesh(l: Level, r: Region, height: THREE.Texture): THREE.Group {
  const g = new THREE.Group(); if (!r.lava) return g; const m = lakeMaterial(l, r, height); for (const z of l.hazards) if (z.kind === 'lava' && l.region(z.x, z.z) === r) { const o = new THREE.Mesh(new THREE.CircleGeometry(z.w / 2 + 1, 48).rotateX(-PI / 2), m); o.position.set(z.x, z.y, z.z); g.add(o); } return g;
}
/** Una muestra de cada material de lava, para prepararlos al cargar. */
export function lavaSamples(l: Level): THREE.Object3D { const g = new THREE.Group(), q = new THREE.PlaneGeometry(1, 1), t = new THREE.DataTexture(new Uint16Array([0]), 1, 1, THREE.RedFormat, THREE.HalfFloatType); t.needsUpdate = true; const a = lakeMaterial(l, null, t); lavaMats.pop(); g.add(new THREE.Mesh(q, a), new THREE.Mesh(q, streamMaterial()), new THREE.Mesh(q, plumeMaterial())); return g; }
export const lavaTime = (t: number): void => { for (const m of lavaMats) m.uniforms.t.value = t; };
let plume: THREE.ShaderMaterial | null = null;
/** Humo del volcán: una columna que se ve desde toda la comarca. */
function plumeMaterial(): THREE.ShaderMaterial {
  if (plume) return plume; plume = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uNoise: { value: noiseTexture() }, t: { value: 0 } },
    // Siempre de cara a la cámara, girando sobre su eje
    vertexShader: 'varying vec2 q; varying float far; void main(){ q = uv; vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 v = cameraPosition - o.xyz; vec2 d = normalize(v.xz + 0.001), s = vec2(d.y, -d.x); far = length(v.xz); vec3 w = o.xyz + vec3(s.x * position.x, position.y, s.y * position.x); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
    fragmentShader: `varying vec2 q; varying float far; uniform float t; ${noiseGLSL('n')} void main(){ float y = q.y, sway = (n(vec2(y * 1.6 - t * 0.02, 3.0)) - 0.5) * 0.34 * y + y * y * 0.16, wd = mix(0.13, 0.36, pow(y, 0.7)), x = (q.x - 0.5 - sway) / wd; float f = n(vec2(q.x * 3.2 - sway * 2.0, y * 3.4 - t * 0.055)) * 0.55 + n(vec2(q.x * 8.0, y * 8.5 - t * 0.11)) * 0.3 + n(vec2(q.x * 19.0, y * 19.0 - t * 0.17)) * 0.15; float a = smoothstep(1.0, 0.25, abs(x) + (0.5 - f) * 1.5) * smoothstep(0.0, 0.07, y) * smoothstep(1.0, 0.45, y);
      vec3 c = mix(vec3(0.20, 0.15, 0.17), vec3(0.52, 0.46, 0.48), smoothstep(0.25, 0.75, f + y * 0.2)); c = mix(c, vec3(1.0, 0.34, 0.08), smoothstep(0.34, 0.0, y) * smoothstep(0.35, 0.7, f) * 0.85); gl_FragColor = vec4(c, a * 0.86 * smoothstep(70.0, 130.0, far));
      #include <colorspace_fragment>
      }` });
  lavaMats.push(plume); return plume;
}

/** Tira de lava entre dos perfiles; `uv.y` son metros recorridos. */
function strip(p: V[], w: number, side: (i: number) => V): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], I: number[] = []; let s = 0; for (let i = 0; i < p.length; i++) { if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); const d = side(i); for (const q of [-0.5, 0, 0.5]) { const b = q ? 0 : 0.1 * w; P.push(p[i][0] + d[0] * q * w, p[i][1] + b * 0.3, p[i][2] + d[2] * q * w); U.push((q + 0.5) * w * 0.4, s); } }
  for (let i = 0; i < p.length - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/** Cambia con la historia: el canal por el que vuelve a bajar la lava. */
export interface ForgeLive { canal: THREE.ShaderMaterial | null; fires: THREE.Object3D[]; on: number }
export const forgeLive = (): ForgeLive => ({ canal: null, fires: [], on: -1 });
/** `lit`: si el pueblo ya tiene fuego. La primera vez, la lava baja poco a poco. */
export function kindle(live: ForgeLive, on: boolean, dt: number): void { if (!live.canal) return; if (live.on < 0) live.on = on ? 1 : 0; live.on += Math.sign((on ? 1 : 0) - live.on) * Math.min(Math.abs((on ? 1 : 0) - live.on), dt / 3.4); live.canal.uniforms.flow.value = live.on; for (const f of live.fires) f.visible = live.on > 0.85; }

/** Muro de sillares en el plano local, con las juntas a la vista. */
function masonry(k: StaticKit, w: number, h: number, d: number, p: V, seed: number, c = BLOCK, hi = BLOCK_HI, rowH = 0.8): void {
  const rows = Math.max(1, Math.round(h / rowH)), rh = h / rows; for (let i = 0; i < rows; i++) { const n = Math.max(1, Math.round(w / (rh * 1.9))), off = i % 2 ? 0.5 : 0; for (let j = -1; j < n + 1; j++) { const x0 = Math.max(0, (j + off) / n), x1 = Math.min(1, (j + 1 + off) / n); if (x1 - x0 < 0.08) continue; const s = 0.9 + hash(seed + i * 5, j + 9) * 0.16, col = '#' + new THREE.Color(c).multiplyScalar(s).getHexString(); k.box((x1 - x0) * w - 0.05, rh - 0.05, d + (hash(seed + j, i) - 0.5) * 0.12, col, [p[0] + ((x0 + x1) / 2 - 0.5) * w, p[1] + (i + 0.5) * rh, p[2]], undefined, { top: hi, jitter: 0.05 }); } }
}
/** Dónde arde un cuenco, para que lo vivo le ponga llamas: x, y, z y tamaño. */
export const hearths = (l: Level): V4[] => l.buildings.flatMap((b): V4[] => b.type === 'brazier' ? [[b.x, b.y + 1.32, b.z, 1]] : b.type === 'bonfire' ? [[b.x, b.y + 0.2, b.z, 1.45]] : b.type === 'fireshrine' ? [1.42, 4.86].map((a): V4 => { const x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6, c = Math.cos(b.yaw), w = Math.sin(b.yaw); return [b.x + x * c + z * w, b.y + 1.42, b.z + z * c - x * w, 1.35]; }) : []);
type V4 = [number, number, number, number];
/** Cuenco de fuego. Las llamas las pone quien dibuja lo vivo: aquí, un núcleo incandescente. */
function bowl(k: StaticKit, G: StaticKit, y: number, r: number): void { k.add(new THREE.LatheGeometry([[0.12, 0], [r * 0.7, 0.1], [r, 0.42], [r * 1.06, 0.46], [r * 0.9, 0.42], [r * 0.55, 0.2]].map(([a, b]) => new THREE.Vector2(a, b)), 14), IRON, [0, y, 0], undefined, { top: STEEL }); for (let i = 0; i < 7; i++) { const a = i * 0.9; G.add(new THREE.DodecahedronGeometry(r * 0.3), i % 2 ? FIRE : HOT, [Math.sin(a) * r * 0.5, y + 0.4, Math.cos(a) * r * 0.5], [i, i * 2, 0]); } }
/** Enano de piedra: `h` metros de alto. */
function stoneDwarf(k: StaticKit, h: number, c = BLOCK, hi = BLOCK_HI): void {
  const s = h / 4; k.sub(() => {
    for (const q of [-1, 1]) { k.box(0.72, 0.9, 0.95, c, [q * 0.46, 0.45, 0.06], undefined, { top: hi }); k.box(0.78, 0.36, 1.25, c, [q * 0.46, 0.18, 0.2], undefined, { top: hi }); }
    k.add(new THREE.LatheGeometry([[0.98, 0], [1.08, 0.5], [1.1, 1.1], [0.92, 1.65], [0.5, 1.85], [0, 1.9]].map(([a, b]) => new THREE.Vector2(a, b)), 12).scale(1.05, 1, 0.82), c, [0, 0.8, 0], undefined, { top: hi }); k.box(2.24, 0.26, 1.76, '#6a5a50', [0, 1.36, 0], undefined, { top: hi }); k.box(0.46, 0.4, 0.2, GOLD, [0, 1.36, 0.9]);
    // Cabeza hundida entre los hombros, barba en cuña y casco
    k.box(0.92, 0.72, 0.8, hi, [0, 2.95, 0.1]); k.box(0.3, 0.26, 0.24, hi, [0, 2.86, 0.6]); for (const q of [-1, 1]) { k.box(0.34, 0.1, 0.12, '#5a4a44', [q * 0.23, 3.08, 0.52]); k.box(0.16, 0.08, 0.05, '#2a2022', [q * 0.23, 2.98, 0.51]); }
    for (const [x, w, l] of [[0, 0.62, 1.5], [-0.42, 0.4, 1.1], [0.42, 0.4, 1.1]]) k.add(new THREE.ConeGeometry(w * 0.62, l, 4).scale(1, 1, 0.55), c, [x, 2.66 - l / 2, 0.72], [-0.12, PI / 4, PI], { top: hi }); k.add(new THREE.SphereGeometry(0.66, 14, 8, 0, PI * 2, 0, PI / 2).scale(1, 0.86, 0.94), '#7a6e6e', [0, 3.22, 0.04], undefined, { top: hi }); k.cyl(0.7, 0.72, 0.16, GOLD, [0, 3.22, 0.04], undefined, 14); k.box(0.16, 0.6, 0.2, GOLD, [0, 3.62, 0.3]);
    // Brazos cruzados sobre el mango del martillo
    for (const q of [-1, 1]) { k.add(new THREE.CapsuleGeometry(0.34, 0.75, 4, 8), c, [q * 1.06, 2.1, 0.16], [-0.35, 0, q * 0.24], { top: hi }); k.add(new THREE.CapsuleGeometry(0.27, 0.62, 4, 8), hi, [q * 0.66, 1.72, 0.74], [0.9, q * -0.9, 0]); k.ball(0.3, hi, [q * 0.24, 1.9, 1.02], [1, 0.9, 1], 9); }
    k.cyl(0.13, 0.15, 2.2, '#5a4a44', [0, 0.98, 1.08], undefined, 8); k.box(1.5, 0.76, 0.72, '#6e6468', [0, 0.38, 1.1], undefined, { top: hi }); for (const q of [-1, 1]) k.box(0.16, 0.86, 0.82, GOLD, [q * 0.62, 0.38, 1.1]);
  }, [0, 0, 0], [0, 0, 0]); void s;
}

/** Devuelve true si el edificio es de los suyos. */
export function forgeBuilding(k: StaticKit, G: StaticKit, b: Building, l: Level, g: THREE.Group, lit: Lit[], live: ForgeLive): boolean {
  const s = b.s ?? 1; k.at(b.x, b.y, b.z, b.yaw, b.type === 'dwarfhouse' || b.type === 'obsidian' || b.type === 'bonepile' ? s : 1); G.at(b.x, b.y, b.z, b.yaw, b.type === 'dwarfhouse' ? s : 1);
  const glow = (x: number, y: number, z: number, r: number, c = FIRE) => { const q = Math.cos(b.yaw), w = Math.sin(b.yaw); lit.push({ x: b.x + (x * q + z * w) * s, y: b.y + y * s, z: b.z + (z * q - x * w) * s, r, c }); }, hs = Math.round(b.x * 3 + b.z);
  switch (b.type) {
    case 'dwarfhouse': {
      // Casa baja de sillares gordos, medio enterrada, con tejado de losas y puerta redonda
      const roof = b.color!, dk = '#' + new THREE.Color(roof).multiplyScalar(0.72).getHexString(); masonry(k, 7, 2.9, 6, [0, -0.5, -0.4], hs); for (const x of [-1, 1]) for (const z of [-1, 1]) masonry(k, 1, 3.3, 1, [x * 3.4, -0.6, z * 2.9 - 0.4], hs + x + z, '#736866');
      for (const q of [1, -1]) for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; for (let j = 0; j < 5; j++) k.box(1.62, 0.24, 1.06, (i + j) % 2 ? roof : dk, [-3.28 + j * 1.64, 2.5 + t * 1.75 + hash(i + hs, j) * 0.06, q * 3.7 * (1 - t) - 0.4], [q * 0.46, 0, 0], { jitter: 0.1 }); } k.box(8.3, 0.4, 0.62, TIMBER, [0, 4.42, -0.4]); for (const x of [-1, 1]) { k.add(new THREE.CylinderGeometry(0.01, 3.4, 1.9, 4, 1).rotateY(PI / 4).scale(0.12, 1, 0.9), '#7d716e', [x * 3.36, 3.3, -0.4]); k.sub(() => { k.box(0.2, 0.9, 0.2, GOLD, [0, 0, 0], [0, 0, 0.78]); k.box(0.2, 0.9, 0.2, GOLD, [0, 0, 0], [0, 0, -0.78]); }, [x * 4.1, 4.5, -0.4], [0, PI / 2, 0]); }
      k.cyl(1.06, 1.06, 0.4, '#5f5452', [0, 0.92, 2.62], [PI / 2, 0, 0], 18); k.cyl(0.86, 0.86, 0.46, TIMBER, [0, 0.92, 2.64], [PI / 2, 0, 0], 18); for (const x of [-0.4, 0, 0.4]) k.box(0.05, 1.5, 0.02, '#3a2418', [x, 0.92, 2.88]); for (const y of [0.56, 1.28]) k.box(1.5, 0.12, 0.06, IRON, [0, y, 2.88]); k.ball(0.09, GOLD, [0.5, 0.9, 2.94], [1, 1, 1], 8);
      for (const x of [-2.2, 2.2]) { k.box(1.1, 1, 0.3, '#5f5452', [x, 1.35, 2.62]); G.box(0.78, 0.68, 0.34, HOT, [x, 1.35, 2.62]); k.box(0.08, 0.7, 0.38, IRON, [x, 1.35, 2.62]); k.box(0.8, 0.08, 0.38, IRON, [x, 1.35, 2.62]); glow(x, 1.35, 2.95, 1.1, HOT); } masonry(k, 1.2, 2.6, 1.2, [2.2, 3, -1.8], hs + 40, '#6a5f5e'); G.box(0.7, 0.1, 0.7, FIRE, [2.2, 5.62, -1.8]); return true;
    }
    case 'brazier': k.cyl(0.42, 0.52, 0.3, BLOCK, [0, 0.12, 0], undefined, 8, { top: BLOCK_HI }); k.cyl(0.13, 0.2, 0.7, IRON, [0, 0.6, 0], undefined, 8); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box(0.08, 0.7, 0.08, IRON, [Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.3], [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4]); } bowl(k, G, 0.92, 0.52); glow(0, 1.75, 0, 2.6); return true;
    case 'dwarfstatue': k.cyl(2, 2.3, 0.5, '#6f6462', [0, 0.2, 0], undefined, 8, { top: BLOCK_HI }); k.cyl(1.6, 1.75, 0.6, BLOCK, [0, 0.7, 0], undefined, 8, { top: BLOCK_HI }); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; k.sub(() => k.box(0.5, 0.34, 0.06, GOLD, [0, 0.7, 1.58]), [0, 0, 0], [0, a, 0]); } k.sub(() => stoneDwarf(k, 4), [0, 1, 0]); return true;
    case 'dwarfforge': {
      // Horno: torre redonda de sillares con tres bocas, campana de hierro y chimenea
      for (let i = 0; i < 9; i++) { const n = 14, r = 4.25 - i * 0.2, y = i * 0.95 - 0.8; for (let j = 0; j < n; j++) { const a = (j + (i % 2) * 0.5) * PI * 2 / n; if (i > 0 && i < 4 && [0, 2.094, 4.189].some((q) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) < (i === 3 ? 0.2 : 0.38))) continue; k.sub(() => k.box(PI * 2 * r / n - 0.06, 0.9, 1, '#' + new THREE.Color(i % 3 === 2 ? '#6f5a54' : BLOCK).multiplyScalar(0.88 + hash(i, j + hs) * 0.2).getHexString(), [0, y + 0.47, r - 0.45], undefined, { top: BLOCK_HI }), [0, 0, 0], [0, a, 0]); } }
      const fire = new StaticKit(); fire.at(b.x, b.y, b.z, b.yaw); for (const a of [0, 2.094, 4.189]) { k.sub(() => { for (let i = 0; i < 7; i++) { const q = PI * (i + 0.5) / 7; k.box(0.72, 0.6, 1.16, i === 3 ? GOLD : '#5f5452', [Math.cos(q) * 1.62, 1.62 + Math.sin(q) * 1.2, 3.75], [0, 0, q - PI / 2]); } for (const x of [-1, 1]) k.box(0.5, 1.6, 1.16, '#5f5452', [x * 1.66, 0.8, 3.75]); k.box(3.2, 0.2, 1.4, IRON, [0, 0.1, 3.85]); }, [0, 0, 0], [0, a, 0]); fire.sub(() => { fire.box(2.7, 2.2, 0.2, '#ff7a2a', [0, 1.25, 2.9]); for (let i = 0; i < 6; i++) fire.add(new THREE.ConeGeometry(0.34, 1.1 + (i % 3) * 0.35, 6), i % 2 ? HOT : FIRE, [-1.05 + i * 0.42, 0.75 + (i % 2) * 0.15, 3.2]); }, [0, 0, 0], [0, a, 0]); k.sub(() => { k.box(2.8, 2.3, 0.1, '#1e1618', [0, 1.25, 2.75]); for (let i = 0; i < 7; i++) rockAt(k, 0.32, '#2a2224', [-1 + i * 0.34, 0.35, 3.2 + (i % 2) * 0.2], [1, 0.8, 1], i); }, [0, 0, 0], [0, a, 0]); }
      k.add(new THREE.LatheGeometry([[2.95, 0], [3.05, 0.3], [2.2, 1.9], [1.25, 2.8], [1.15, 5.4], [1.35, 5.5], [1.35, 5.8], [0.9, 5.8]].map(([x, y]) => new THREE.Vector2(x, y)), 14), IRON, [0, 7.6, 0], undefined, { top: STEEL }); for (const y of [7.8, 10.3, 13]) k.cyl(y < 8 ? 3.12 : 1.42, y < 8 ? 3.12 : 1.42, 0.22, GOLD, [0, y, 0], undefined, 14); fire.cyl(0.9, 0.9, 0.1, FIRE, [0, 13.38, 0], undefined, 12);
      // Banco de trabajo con pila de temple, fuelle y herramientas
      masonry(k, 8.4, 1.3, 1.6, [0, -0.9, 4.6], hs + 9, '#6f6462'); k.box(8.7, 0.18, 1.9, TIMBER, [0, 1.36, 4.6], undefined, { top: '#9a6e48' }); k.box(1.9, 0.5, 1.2, IRON, [-2.9, 1.6, 4.6]); k.box(1.6, 0.06, 0.92, '#3a5a6a', [-2.9, 1.83, 4.6]); for (const [x, r] of [[-0.6, 0.2], [0.1, -0.3], [0.8, 0.5]]) { k.cyl(0.05, 0.05, 0.9, TIMBER, [x, 1.52, 4.6], [PI / 2, r, 0], 6); k.box(0.34, 0.24, 0.22, STEEL, [x + Math.sin(r) * 0.42, 1.54, 4.6 + Math.cos(r) * 0.42], [0, r, 0]); }
      k.sub(() => { k.add(new THREE.ConeGeometry(0.75, 2, 4).rotateY(PI / 4).scale(1, 1, 0.55), '#8a4a34', [0, 0, 0], [PI / 2, 0, 0]); k.box(1.4, 0.12, 1.3, TIMBER, [0, 0.42, -0.4], [0.18, 0, 0]); k.box(1.4, 0.12, 1.3, TIMBER, [0, -0.42, -0.4], [-0.18, 0, 0]); k.cyl(0.1, 0.16, 1, IRON, [0, 0, 1.4], [PI / 2, 0, 0], 7); }, [4.7, 1.4, 1.6], [0, -2, 0]);
      const m = new THREE.Mesh(fire.build(), new THREE.MeshBasicMaterial({ vertexColors: true })); g.add(m); live.fires.push(m); const fl = new THREE.Group(); for (const [x, y, z, r] of [[0, 1.6, 4.8, 6], [0, 13.6, 0, 5]]) { const q = new THREE.Sprite(new THREE.SpriteMaterial({ color: FIRE, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, map: blob() })); q.scale.setScalar(r); const c = Math.cos(b.yaw), w = Math.sin(b.yaw); q.position.set(b.x + x * c + z * w, b.y + y, b.z + z * c - x * w); fl.add(q); } g.add(fl); live.fires.push(fl); return true;
    }
    case 'lavacanal': {
      // Canal de piedra sobre dos pilas: lecho en forma de U y, dentro, la lava
      k.at(0, 0, 0); const q = curve(CANAL.map(([x, z, y]) => [x, y, z])), N = 26, pt = (u: number): V => { const p = q.getPointAt(u); return [p.x, p.y, p.z]; }, bed: V[] = []; for (let i = 0; i < N; i++) { const a = pt(i / N), c = pt((i + 1) / N), L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), yaw = Math.atan2(c[0] - a[0], c[2] - a[2]), pit = -Math.atan2(c[1] - a[1], Math.hypot(c[0] - a[0], c[2] - a[2])), col = '#' + new THREE.Color(BLOCK).multiplyScalar(0.88 + hash(i, 3) * 0.18).getHexString(); k.sub(() => { k.box(2.5, 0.5, L - 0.05, col, [0, -0.55, 0], undefined, { top: '#5a4a48' }); for (const s2 of [-1, 1]) k.box(0.5, 1, L - 0.05, col, [s2 * 1.05, -0.1, 0], undefined, { top: BLOCK_HI }); if (i % 5 === 2) for (const s2 of [-1, 1]) k.box(0.62, 1.2, 0.5, GOLD, [s2 * 1.08, -0.1, 0]); }, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [pit, yaw, 0]); }
      for (const [x, z, y] of CANAL.slice(1, 3)) { const h = l.height(x, z); for (let i = 0; i < Math.ceil((y - h) / 1.1); i++) { k.sub(() => k.box(1.9 - (i % 2) * 0.16, 1.06, 1.9 - (i % 2) * 0.16, i % 2 ? '#786c6a' : BLOCK, [0, 0, 0], undefined, { jitter: 0.08, top: BLOCK_HI }), [x, h - 0.3 + i * 1.1, z], [0, 0.18, 0]); } }
      rockAt(k, 2.4, ROCK, [CANAL[0][0] - 1.9, CANAL[0][2] - 1, CANAL[0][1] - 1], [1, 1.2, 1], 2, ROCK_HI); rockAt(k, 2, ROCK, [CANAL[0][0] + 2, CANAL[0][2] - 0.8, CANAL[0][1]], [1, 1, 1], 5, ROCK_HI);
      for (let i = 0; i <= 40; i++) { const p = pt(i / 40); bed.push([p[0], p[1] - 0.08, p[2]]); } { const e = bed[bed.length - 1]; bed.push([e[0] + 0.12, e[1] - 0.2, e[2] + 0.8], [e[0] + 0.15, e[1] - 1.3, e[2] + 1.15], [e[0] + 0.15, e[1] - 4, e[2] + 1.25]); } const mat = streamMaterial(true), m = new THREE.Mesh(strip(bed, 1.6, () => [1, 0, 0.12]), mat); g.add(m); live.canal = mat; return true;
    }
    case 'hatchery': {
      for (const [x, z, w, d] of [[0, -3.4, 9.4, 0.5], [-4.7, 0, 0.5, 6.8], [4.7, 0, 0.5, 6.8], [-3, 3.4, 3.6, 0.5], [3, 3.4, 3.6, 0.5]] as const) { const n = Math.round(Math.max(w, d) / 0.95); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5; rockAt(k, 0.62, i % 2 ? '#7d716e' : '#6a5f5e', [x + (w > d ? u * w : 0), 0.28, z + (d > w ? u * d : 0)], [1, 0.95, 0.9], i + x, BLOCK_HI); rockAt(k, 0.42, '#8a7e7a', [x + (w > d ? u * w + 0.3 : 0), 0.85, z + (d > w ? u * d + 0.3 : 0)], [1, 0.7, 0.9], i * 2 + z, BLOCK_HI); } }
      for (const x of [-1.25, 1.25]) { k.cyl(0.16, 0.2, 2.6, TIMBER, [x, 1.1, 3.4], undefined, 7); } k.box(3.1, 0.24, 0.3, TIMBER, [0, 2.42, 3.4]); k.box(1.9, 0.62, 0.1, '#9a6e48', [0, 1.98, 3.44]); k.add(new THREE.ConeGeometry(0.16, 0.36, 6), FIRE, [0, 2, 3.52]); for (const x of [-0.5, 0.5]) k.ball(0.1, '#e8622a', [x, 1.96, 3.52], [1.4, 0.8, 0.5], 8);
      // Piedras calientes y techado de paja en un rincón
      for (let i = 0; i < 12; i++) { const a = i * 2.4, r = Math.sqrt(i / 12) * 2.6; G.add(new THREE.DodecahedronGeometry(0.2 + hash(i, 4) * 0.14), i % 3 ? '#c84a1e' : FIRE, [Math.sin(a) * r, 0.06, Math.cos(a) * r - 0.5], [i, i, 0]); } for (const [x, z] of [[-4, -2.8], [-1.6, -2.8], [-4, -0.8], [-1.6, -0.8]]) k.cyl(0.1, 0.12, 2, TIMBER, [x, 0.9, z], undefined, 6); k.box(3.2, 0.24, 2.9, '#c9a45a', [-2.8, 2, -1.8], [0.16, 0, 0], { top: '#e0c07a' }); glow(0, 0.4, -0.4, 4.4, '#ff6a2a'); return true;
    }
    case 'minegate': {
      // Portada enana: dos colosos sujetando el dintel, y la roca que sigue a los lados
      for (const q of [-1, 1]) { masonry(k, 8.6, 8.2, 3.6, [q * 8.7, -1.2, -1.2], hs + q, '#6f6260', '#9a8a82', 1.15); for (let i = 0; i < 17; i++) rockAt(k, 1.5 + hash(i, 5 + q) * 1.5, i % 2 ? ROCK : '#5a4644', [q * (5.6 + hash(i, 6) * 8.4), 7.2 + hash(i, 7) * 10.6, -1.4 - hash(i, 8) * 1.4], [1.15, 1, 0.9], i + q, ROCK_HI); k.sub(() => { k.box(2.5, 1.1, 2.6, '#6a5e5c', [0, 0.2, 0], undefined, { top: BLOCK_HI }); k.sub(() => { k.at(b.x + (q * 5.9) * Math.cos(b.yaw), b.y + 0.75, b.z - (q * 5.9) * Math.sin(b.yaw) + 1.15, b.yaw - q * 0.2, 1.62); stoneDwarf(k, 6.4, '#7d706e', '#a3948c'); k.at(b.x, b.y, b.z, b.yaw); }, [0, 0, 0]); }, [q * 5.9, 0, 1.15]); }
      k.at(b.x, b.y, b.z, b.yaw); for (let i = 0; i < 9; i++) { const u = i - 4; k.box(1.55, 1.9 + (i === 4 ? 0.9 : 0), 3.9, i % 2 ? '#786a68' : '#867874', [u * 1.5, 8.5 + (i === 4 ? 0.3 : 0), -0.9], [0, 0, -u * 0.02], { top: BLOCK_HI }); } k.box(14.2, 0.5, 4.4, '#5f5250', [0, 9.75, -0.9], undefined, { top: BLOCK_HI }); for (let i = 0; i < 13; i++) k.box(0.42, 0.42, 0.14, GOLD, [-6 + i, 7.85, 1.12], [0, 0, PI / 4]);
      // Yunque y martillos dorados en la clave
      k.sub(() => { k.box(1.5, 0.42, 0.4, GOLD, [0, 0.34, 0]); k.box(0.6, 0.42, 0.36, GOLD, [0, -0.02, 0]); k.box(1, 0.2, 0.4, GOLD, [0, -0.3, 0]); for (const q of [-1, 1]) { k.cyl(0.07, 0.07, 1.8, STEEL, [q * 0.06, 0.95, 0.02], [0, 0, q * 0.8], 6); k.box(0.62, 0.36, 0.3, STEEL, [q * -0.62, 1.55, 0.02], [0, 0, q * 0.8]); } }, [0, 8.4, 1.22]); for (let i = 0; i < 14; i++) rockAt(k, 1.7 + hash(i, 15), i % 2 ? ROCK : '#5a4644', [-7.4 + i * 1.14, 10.6 + hash(i, 16) * 5, -1.6 - hash(i, 17)], [1.2, 1.1, 0.9], i + 30, ROCK_HI);
      for (const q of [-1, 1]) { k.box(0.16, 1, 0.16, IRON, [q * 4.05, 5.5, 1.5]); k.box(0.62, 0.8, 0.62, IRON, [q * 4.05, 4.7, 1.55]); G.box(0.44, 0.56, 0.68, HOT, [q * 4.05, 4.7, 1.55]); glow(q * 4.05, 4.7, 1.9, 3); } return true;
    }
    case 'minetunnel': {
      k.at(0, 0, 0); G.at(0, 0, 0); const T = TUNNEL, top = (z: number) => T.y(z) + T.h;
      for (let z = T.from - 2; z > T.to + 1; z -= 4.6) { const y = T.y(z); for (const q of [-1, 1]) { k.box(0.6, T.h - 0.2, 0.62, TIMBER, [q * 4.25, y + T.h / 2 - 0.2, z], [0, 0, q * 0.05], { top: '#8a6243' }); k.box(0.42, 2.2, 0.42, TIMBER, [q * 3.35, y + T.h - 1.15, z], [0, 0, q * 0.82]); } k.box(9.4, 0.72, 0.7, TIMBER, [0, y + T.h - 0.45, z], undefined, { top: '#8a6243' }); k.box(0.3, 0.9, 0.76, IRON, [0, y + T.h - 0.45, z]); k.cyl(0.02, 0.02, 1.3, IRON, [0, y + T.h - 1.4, z], undefined, 4); k.cyl(0.3, 0.36, 0.14, IRON, [0, y + T.h - 2.02, z], undefined, 8); G.cyl(0.2, 0.24, 0.44, HOT, [0, y + T.h - 2.3, z], undefined, 8); lit.push({ x: 0, y: y + T.h - 2.3, z, r: 3.4, c: FIRE }); }
      // Techo de roca, y por fuera la ladera que lo tapa
      for (let z = T.from - 1; z > T.to; z -= 1.9) for (let i = 0; i < 6; i++) { const x = -5.2 + i * 2.1; rockAt(k, 1.5, i % 2 ? '#3f3032' : DEEP, [x + hash(i, Math.round(z)) * 0.6, top(z) + 0.9 - Math.abs(x) * 0.1, z], [1.1, 0.75, 1], i + z); }
      { const NZ = 26, NX = 10, P: number[] = [], C: number[] = [], I: number[] = [], A = new THREE.Color('#4c4144'), B = new THREE.Color('#6e6060'), D = new THREE.Color(); for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NX; j++) { const z = T.from + 0.6 - (i / NZ) * 47.6, W = z > -320 ? 12.6 : 8.4 - (z < -346 ? 0.8 : 0), x = (j / NX - 0.5) * 2 * W, e = Math.abs(j / NX - 0.5) * 2, y = Math.max(cone(x, z), l.height(x, z)) + 0.35 - e ** 6 * 0.9 + noise(x / 2.4 + 9, z / 2.4) * 0.5; P.push(x, y, z); D.copy(A).lerp(B, noise(x / 5, z / 5)); C.push(D.r, D.g, D.b); } for (let i = 0; i < NZ; i++) for (let j = 0; j < NX; j++) { const a = i * (NX + 1) + j; I.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setIndex(I); m.computeVertexNormals(); k.add(m, '#55484a', [0, 0, 0], undefined, { top: '#6a5c5a', jitter: 0, grain: (x, _y, z) => 0.82 + 0.36 * noise(x / 4, z / 4) }); }
      for (let i = 0; i < 70; i++) { const z = T.from - 1 - hash(i, 55) * 46, W = z > -320 ? 12 : 8, x = (hash(i, 56) - 0.5) * 2 * W; rockAt(k, 0.9 + hash(i, 57) * 1.7, i % 3 ? '#4a3e42' : '#5c4e50', [x, Math.max(cone(x, z), l.height(x, z)) + 0.2, z], [1.2, 0.7, 1], i, '#7c6e6c'); }
      // Cara de dentro del cráter, sobre la boca de la galería
      for (let i = 0; i < 120; i++) { const x = (hash(i, 50) - 0.5) * 13.5, y = top(T.to) + 0.6 + hash(i, 51) * (VC.top - top(T.to) - 1); rockAt(k, 1.5 + hash(i, 52) * 0.9, i % 3 ? '#4f3a3a' : '#5e4640', [x, y, T.to + 0.6 + (y - top(T.to)) * 0.07], [1.1, 0.95, 0.8], i, ROCK_HI); } for (const q of [-1, 1]) { k.box(1.1, 7.6, 1.2, '#786a68', [q * 5.1, T.y(T.to) + 3.6, T.to - 0.4], undefined, { top: BLOCK_HI }); k.box(1.4, 0.5, 1.5, GOLD, [q * 5.1, T.y(T.to) + 7.2, T.to - 0.4]); } k.box(12, 1.3, 1.5, '#786a68', [0, T.y(T.to) + 8, T.to - 0.4], undefined, { top: BLOCK_HI }); return true;
    }
    case 'volcano': volcano(k, G, l, g, lit); return true;
    case 'railway': railway(k, l); return true;
    case 'fireshrine': {
      k.cyl(8.6, 9, 0.5, '#5f5250', [0, -0.12, 0], undefined, 32, { top: '#7d706c' }); k.cyl(6.2, 6.2, 0.06, '#4a3e3e', [0, 0.16, 0], undefined, 32, { top: '#6a5c58' }); for (let i = 0; i < 24; i++) { const a = i * PI / 12; k.sub(() => { k.box(0.2, 0.05, 1.7, i % 2 ? GOLD : '#4a3e3e', [0, 0.17, 7.2]); }, [0, 0, 0], [0, a, 0]); }
      // Cuatro enanos de piedra en corro, mirando al amuleto
      for (const a of [0.62, 2.2, 4.08, 5.66]) { const x = Math.sin(a) * 7.4, z = Math.cos(a) * 7.4, c = Math.cos(b.yaw), w = Math.sin(b.yaw); k.at(b.x + x * c + z * w, b.y, b.z + z * c - x * w, b.yaw + a + PI, 1.05); k.cyl(1.2, 1.35, 0.5, '#6a5e5c', [0, 0.2, 0], undefined, 8, { top: BLOCK_HI }); k.sub(() => stoneDwarf(k, 4.2, '#7a6c6a', '#9c8d86'), [0, 0.4, 0]); } k.at(b.x, b.y, b.z, b.yaw); for (const a of [1.42, 4.86]) { const x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6; k.sub(() => { k.cyl(0.4, 0.6, 1.1, '#6a5e5c', [0, 0.5, 0], undefined, 8); }, [x, 0, z]); const c = Math.cos(b.yaw), w = Math.sin(b.yaw); k.at(b.x + x * c + z * w, b.y, b.z + z * c - x * w); G.at(b.x + x * c + z * w, b.y, b.z + z * c - x * w); bowl(k, G, 1, 0.7); k.at(b.x, b.y, b.z, b.yaw); G.at(b.x, b.y, b.z, b.yaw); glow(x, 2, z, 3.4); } return true;
    }
    case 'bonepile': {
      const C = '#e6d8bc', D = '#bfae8e'; for (let i = 0; i < 6; i++) { const q = i * 0.62 - 1.6, h = 1.9 - Math.abs(i - 2.2) * 0.26; for (const s2 of [-1, 1]) k.add(new THREE.TubeGeometry(curve([[0, 0.12, q], [s2 * h * 0.75, h * 0.62, q], [s2 * h * 0.72, h * 1.22, q + 0.1], [s2 * h * 0.18, h * 1.5, q + 0.2]]), 10, 0.085, 6), i % 2 ? C : D, [0, 0, 0], undefined, { top: '#f6ecd6' }); k.ball(0.2, D, [0, 0.14, q], [1, 0.8, 1.2], 7); }
      // Cráneo de lagarto viejo
      k.sub(() => { k.add(new THREE.SphereGeometry(0.72, 14, 9).scale(1, 0.72, 0.95), C, [0, 0.55, 0], undefined, { top: '#f6ecd6' }); k.add(new THREE.SphereGeometry(0.5, 12, 8).scale(1, 0.56, 1.5), C, [0, 0.4, 0.8], undefined, { top: '#f6ecd6' }); for (const q of [-1, 1]) { k.ball(0.2, '#2a1c1a', [q * 0.42, 0.66, 0.42], [1, 1, 0.8], 10); k.add(new THREE.ConeGeometry(0.13, 0.8, 7), D, [q * 0.5, 1.05, -0.34], [-0.7, 0, -q * 0.4]); for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.05, 0.2, 5), '#f6ecd6', [q * (0.42 - i * 0.05), 0.16, 0.6 + i * 0.2], [PI, 0, 0]); } }, [0.3, 0, 2.3], [0.1, 0.35, 0.08]); for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 1 + hash(i, 3) * 1.6; k.sub(() => { k.cyl(0.06, 0.06, 0.8, i % 2 ? C : D, [0, 0, 0], [PI / 2, 0, 0.1], 6); for (const q of [-1, 1]) k.ball(0.1, C, [0, 0, q * 0.42], [1.3, 1, 1], 6); }, [Math.sin(a) * r, 0.1, Math.cos(a) * r], [0, i, 0]); } return true;
    }
    case 'magmahall': magmaHall(k, G, b, lit); return true;
    case 'oldforge': {
      k.cyl(16, 16.4, 0.3, '#5a4e4c', [0, -0.08, 0], undefined, 36, { top: '#786a64' }); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i / 60) * 15; k.sub(() => k.box(1.7, 0.08, 1.3, hash(i, 2) > 0.5 ? '#6a5c58' : '#5e5250', [0, 0.09, 0], undefined, { jitter: 0.1 }), [Math.sin(a) * r, 0, Math.cos(a) * r], [0, i * 0.7, 0]); }
      // Horno partido al fondo, cadenas y un yunque enorme volcado
      for (const [a, r] of [[0.5, 17.4], [1.5, 17], [2.5, 17.6], [3.6, 17.2], [5.4, 17]] as const) { const h = 3.2 + hash(Math.round(a * 10), 3) * 3.4; k.at(b.x + Math.sin(a) * r, b.y, b.z + Math.cos(a) * r, a); for (let i = 0; i < Math.ceil(h / 0.9); i++) k.box(1.9 - i * 0.05, 0.86, 1.9 - i * 0.05, i % 2 ? '#7a6c6a' : '#6a5c5a', [hash(i, 8) * 0.12, i * 0.9 + 0.3, 0], [0, hash(i, 9) * 0.3, 0], { top: BLOCK_HI }); if (hash(Math.round(a * 10), 5) > 0.4) k.box(2.4, 0.4, 2.4, GOLD, [0, Math.ceil(h / 0.9) * 0.9 + 0.05, 0], [0.05, 0, 0.07]); }
      k.at(b.x, b.y, b.z, b.yaw); k.sub(() => { masonry(k, 7, 3.4, 2, [0, -0.3, 0], hs, '#6f6260'); masonry(k, 3, 2.4, 1.9, [-2, 3.1, 0], hs + 4, '#6a5c5a'); k.box(2.6, 2, 0.4, '#1c1416', [0.4, 1.2, 1]); for (let i = 0; i < 8; i++) { const q = PI * (i + 0.5) / 8; k.box(0.62, 0.6, 0.7, '#574a48', [0.4 + Math.cos(q) * 1.5, 2 + Math.sin(q) * 1.1, 0.95], [0, 0, q - PI / 2]); } G.box(1.9, 0.2, 0.3, '#a8381a', [0.4, 0.42, 1.05]); }, [0, 0, -17.6]); glow(0.4, 0.6, -16.4, 2.4, '#ff5a2a');
      k.sub(() => { k.box(2.8, 0.9, 1.3, '#50505c', [0, 1, 0], undefined, { top: STEEL }); k.box(1.2, 0.8, 0.95, '#454550', [0, 0.3, 0]); k.box(2, 0.4, 1.25, '#50505c', [0, -0.2, 0]); k.add(new THREE.ConeGeometry(0.5, 1.6, 8), '#50505c', [2.1, 1.1, 0], [0, 0, -PI / 2], { top: STEEL }); }, [-9.6, 0.7, 13.6], [0, 0.9, 0.34]); return true;
    }
    case 'obsidian': for (let i = 0; i < 7; i++) { const a = i * 0.9 + hs, r = i ? 0.75 + hash(i, hs) * 0.5 : 0, h = i ? 1.2 + hash(i, 2) * 1.5 : 3.4; k.add(new THREE.CylinderGeometry(0.02, i ? 0.42 : 0.72, h, 5).translate(0, h / 2, 0), i % 2 ? '#1a1620' : '#26202e', [Math.sin(a) * r, -0.3, Math.cos(a) * r], [Math.cos(a) * 0.32 * (i ? 1 : 0.2), a, -Math.sin(a) * 0.32 * (i ? 1 : 0.2)], { top: '#6a5c84' }); } return true;
    case 'clawtower': {
      // Farallón: caras facetadas y mechones de hierba arriba; las marcas las dibuja la propia pared
      const h = b.h!; const R = l.region(b.x, b.z)?.id, c = R === 'fragua' ? ['#544649', '#7d6e6c', '#8d7f7c'] : R === 'claro' ? ['#6f6a94', '#a9a4c6', '#5fa58e'] : R === 'pantano' ? ['#5e5648', '#857a62', '#7f8c50'] : R === 'slimes' ? ['#9a90b4', '#cfd0e6', '#b9e2a4'] : R === 'espinoso' ? ['#7a6870', '#a4929a', '#8a9a66'] : ['#827c80', '#aaa4a2', '#92b652'];
      // Estratos que sobresalen y se meten; por delante, liso donde se trepa
      const g3 = new THREE.BoxGeometry(6.1, h + 3, 6.1, 8, Math.round(h * 1.4), 8), q = g3.getAttribute('position'), bed = (y: number) => noise(y * 0.62 + b.x, 3) - 0.5; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), front = z > 3 && Math.abs(x) < 2.9, n = noise(x * 0.7 + y * 0.3 + b.x, z * 0.7 + y * 0.45) - 0.5, t = (y + h / 2) / h, w = 1 + 0.12 * (1 - t) + n * 0.16 + bed(y) * 0.2, top = y > h / 2 + 1.4, c0 = 1 - 0.07 * Math.max(0, Math.min(Math.abs(x), Math.abs(z)) - 2) * 2; q.setXYZ(i, x * w * c0, top ? y : y + n * 0.3, front ? z - 0.02 + Math.max(0, bed(y)) * 0.1 : z * w * c0); } g3.computeVertexNormals(); k.add(g3, c[1], [0, h / 2 - 1.5, 0], undefined, { top: c[2], grain: (x, y, z) => { const s = noise(y * 1.25 + noise((x + z) * 0.35, y * 0.2) * 1.6, 7); return (s > 0.56 ? 1.02 : s > 0.42 ? 0.86 : 0.68) + (noise(x * 1.9 + z, y * 1.9) - 0.5) * 0.2; } });
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35; if (Math.cos(a) > 0.72) continue; rockAt(k, 0.9 + hash(i, hs) * 0.8, c[1], [Math.sin(a) * 3.5, 0.2, Math.cos(a) * 3.5], [1, 0.9, 1], i, c[2]); } for (let i = 0; i < 12; i++) { const a = i * 0.524; rockAt(k, 0.62, c[1], [Math.sin(a) * 2.9, h - 0.12, Math.cos(a) * 2.9 * (Math.cos(a) > 0.8 ? 0.94 : 1)], [1.1, 0.5, 1], i, c[2]); } return true;
    }
    default: return false;
  }
}
let blobT: THREE.CanvasTexture | null = null;
function blob(): THREE.CanvasTexture { if (blobT) return blobT; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobT = new THREE.CanvasTexture(c); return blobT; }

/** El cráter: bóveda anular con su ojo, estalactitas, cascadas de lava, humo y el pasillo de los gólems. */
function volcano(k: StaticKit, G: StaticKit, l: Level, g: THREE.Group, lit: Lit[]): void {
  k.at(0, 0, 0); G.at(0, 0, 0); const N = 104, yT = ROOF, inn = (i: number) => 46.6 + noise(i * 0.31 + 4, 2) * 2.4, geo = (up: boolean): THREE.BufferGeometry => {
    const P: number[] = [], I: number[] = [], M = up ? 7 : 9; for (let i = 0; i <= N; i++) { const a = (i % N) / N * PI * 2, r0 = inn(i % N); for (let j = 0; j <= M; j++) { const t = j / M, r = r0 + (92 - r0) * t, [x, z] = polar(a, r), n = noise(x / 5 + 60, z / 5), y = up ? yT(r) + n * 0.5 - 0.1 - (t > 0.99 ? 2.4 : 0) : yT(r) - 2.5 - n * 3.4 * Math.sin(Math.min(1, t * 1.4) * PI) - (t > 0.99 ? 1 : 0); P.push(x, y, z); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j, e = q + M + 1; if (up) I.push(q, q + 1, e, q + 1, e + 1, e); else I.push(q, e, q + 1, q + 1, e, e + 1); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setIndex(I); m.computeVertexNormals(); return m; };
  k.add(geo(true), '#54474a', [0, 0, 0], undefined, { top: '#7a6c68', jitter: 0, grain: (x, _y, z) => 0.8 + 0.4 * noise(x / 4, z / 4) }); k.add(geo(false), '#5a3a34', [0, 0, 0], undefined, { jitter: 0, grain: (x, _y, z) => 0.7 + 0.5 * noise(x / 3.4, z / 3.4) });
  for (let i = 0; i < N; i++) { const a = i / N * PI * 2, r = inn(i), [x, z] = polar(a, r + 0.7); rockAt(k, 1.7 + hash(i, 60) * 0.9, i % 2 ? '#5e4c4c' : '#4c3e42', [x, yT(r) - 1.2, z], [1, 0.95, 1], i, '#86726c'); }
  for (let i = 0; i < 74; i++) { const a = i / 74 * PI * 2, near = Math.hypot(...((p) => [p[0] - 66, p[1] + 495])(polar(a, 90)) as [number, number]) < 13, h = near ? 0 : noise(i * 0.37, 11); if (h < 0.3) continue; const [x, z] = polar(a, 90.5 + hash(i, 64) * 2.4); rockAt(k, 2.2 + h * 3.6, i % 2 ? '#4a3e42' : '#574a4c', [x, VC.top + h * 2.6, z], [1.05, 1.25, 0.9], i, '#7c6e6c'); }
  for (let i = 0; i < 96; i++) { const a = hash(i, 61) * PI * 2, r = 50 + hash(i, 62) * 26, [x, z] = polar(a, r), h = 2.2 + hash(i, 63) * 6.4; k.add(new THREE.ConeGeometry(0.45 + h * 0.13, h, 6), i % 2 ? '#4f3734' : '#64463e', [x, yT(r) - 4.2 - h / 2, z], [PI, i, 0.05]); if (i % 7 === 0) { G.add(new THREE.ConeGeometry(0.16, 0.8, 5), FIRE, [x, yT(r) - 4.6 - h, z], [PI, 0, 0]); lit.push({ x, y: yT(r) - 4.7 - h, z, r: 2.4, c: '#ff6a2a' }); } }
  // Cascadas de lava, y el resplandor que dan
  for (const [a, w, y] of FALLS) { const e = terrace(a).edge, p: V[] = [], s = Math.sin(a), c = Math.cos(a), at = (r: number, h: number): V => [VC.x + s * r, h, VC.z + c * r]; p.push(at(e + 6.5, y + 0.4), at(e + 3.4, y + 0.42)); for (let i = 0; i <= 8; i++) { const t = i / 8; p.push(at(e + 2.6 - t * 3.4 - Math.sin(t * PI) * 0.4, y + 0.1 + (LAVA - y - 0.1) * t)); } const m = new THREE.Mesh(strip(p, w, () => [c, 0, -s]), streamMaterial()); g.add(m); for (const h of [LAVA + 1, (LAVA + y) / 2]) { const q = at(e - 1.8, h); lit.push({ x: q[0], y: q[1], z: q[2], r: w * 1.7, c: '#ff5a1e' }); } for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const t = i / 5, b = at(e + 2.4 - t * 3, y - t * (y - LAVA)); rockAt(k, 0.9 + hash(i, 70 + q) * 0.7, i % 2 ? BASALT : '#54403e', [b[0] + c * q * (w / 2 + 0.7), b[1], b[2] - s * q * (w / 2 + 0.7)], [1, 1.1, 1], i + a, ROCK_HI); } }
  // Pretil y arcos del pasillo de los gólems
  for (let i = 0; i < 5; i++) { const a = 1.93 + i * 0.15, [x, z] = polar(a, 65.2); k.at(x, 0, z, a); k.box(6.9, 1.6, 11, '#6a5652', [0, 35.4, 0], undefined, { top: ROCK_HI }); for (const q of [-1, 1]) { k.box(1.1, 6.6, 1.2, '#7a6864', [0, 31, q * 3.6], undefined, { top: BLOCK_HI }); k.box(1.4, 0.4, 1.5, GOLD, [0, 34.2, q * 3.6]); } G.at(x, 0, z, a); G.box(0.36, 0.5, 0.36, HOT, [0, 33.9, 0]); lit.push({ x, y: 33.9, z, r: 2.8, c: FIRE }); for (let j = 0; j < 9; j++) k.box(0.7, 0.05, 0.2, GOLD, [0, 34.66, -2.8 + j * 0.7]); } k.at(0, 0, 0); G.at(0, 0, 0); void HALLWAY;
  // Hongos de humo en la boca y ascuas en el borde del lago
  for (let i = 0; i < 46; i++) { const a = i / 46 * PI * 2, e = terrace(a > PI ? a - PI * 2 : a), [x, z] = polar(a, e.edge - 0.7); if (e.y - LAVA > 2) rockAt(k, 1 + hash(i, 80), i % 2 ? BASALT : '#4a3636', [x, LAVA + 0.2, z], [1.2, 0.8, 1.2], i, '#5e4844'); if (i % 3 === 0) lit.push({ x, y: LAVA + 0.8, z, r: 6.5, c: '#ff4a14' }); } lit.push({ x: VC.x, y: LAVA + 2, z: VC.z, r: 38, c: '#c83a10' });
  // Fustes de columnas de basalto junto a los caminos
  for (const [a, r] of [[0.75, 74.6], [1.02, 75], [1.78, 74.8], [-0.7, 74.2], [-1.55, 75.6], [-2.05, 74.6], [-2.68, 73], [3.5, 74.6], [2.8, 60]] as const) { const [x, z] = polar(a, r), y = l.height(x, z); for (let i = 0; i < 9; i++) { const q = i * 2.4, d = Math.sqrt(i) * 0.62; k.cyl(0.5, 0.52, 3.4 - d * 1.1 + hash(i, 81) * 1.2, i % 2 ? BASALT : '#4c3f43', [x + Math.sin(q) * d, y + 0.8, z + Math.cos(q) * d], [0, i, 0], 6, { top: '#7a6a68' }); } }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(190, 150).translate(0, 75, 0), plumeMaterial()); m.position.set(VC.x, 60, VC.z); m.frustumCulled = false; m.renderOrder = 60; g.add(m); void BONES; void SHRINE;
}
/** Vía de la vagoneta sobre su castillete, con los tramos que faltan. */
function railway(k: StaticKit, l: Level): void {
  const gap = (s: number, m = 0) => GAPS.some(([a, b]) => s > a - m && s < b + m); for (let s = 0; s < RAIL.len; s += 0.8) { if (gap(s)) continue; const r = railAt(s); k.at(r.p.x, r.p.y, r.p.z, r.yaw); k.sub(() => { k.box(1.9, 0.14, 0.3, hash(Math.round(s * 5), 3) > 0.5 ? TIMBER : '#5a3a28', [0, -0.02, 0], [0, (hash(Math.round(s * 5), 4) - 0.5) * 0.08, 0]); for (const q of [-1, 1]) k.box(0.1, 0.14, 0.86, STEEL, [q * 0.62, 0.12, 0]); }, [0, 0, 0], [-r.pitch, 0, 0]); }
  for (const [a, b] of GAPS) for (const [s, d] of [[a, 1], [b, -1]] as const) { const r = railAt(s); k.at(r.p.x, r.p.y, r.p.z, r.yaw); for (const q of [-1, 1]) k.box(0.1, 0.14, 0.9, STEEL, [q * 0.62, 0.22, d * 0.4], [d * -0.4, q * 0.2, 0]); for (const q of [-1, 1]) { k.box(0.14, 1.5, 0.14, TIMBER, [q * 1.15, 0.6, 0]); k.box(0.5, 0.3, 0.06, '#ffd23a', [q * 1.15, 1.3, 0]); k.box(0.12, 0.32, 0.07, '#26222a', [q * 1.15, 1.3, 0], [0, 0, 0.5]); } }
  for (let s = 3; s < RAIL.len - 2; s += 6.2) { if (gap(s, 0.8)) continue; const r = railAt(s), y = Math.max(l.height(r.p.x, r.p.z), LAVA - 0.6), h = r.p.y - y; if (h < 0.8) continue; k.at(r.p.x, y, r.p.z, r.yaw); for (const q of [-1, 1]) k.box(0.26, h + 0.3, 0.26, TIMBER, [q * (0.75 + h * 0.03), h / 2 - 0.15, 0], [0, 0, q * 0.06]); k.box(2.1, 0.24, 0.3, TIMBER, [0, h - 0.18, 0]); for (let i = 1; i * 2.6 < h; i++) k.box(Math.hypot(1.7, 2) - 0.1, 0.13, 0.12, '#5a3a28', [0, i * 2.6 - 1.2, 0.12], [0, 0, i % 2 ? 0.86 : -0.86]); }
  // Postes de los faroles (el farol lo dibuja lo vivo)
  for (const [s, side] of LAMPS) { const r = railAt(s); k.at(r.p.x, r.p.y, r.p.z, r.yaw); k.box(0.16, 3.3, 0.16, TIMBER, [side * 2.95, 1.2, 0]); k.box(1, 0.12, 0.12, TIMBER, [side * 2.6, 2.8, 0]); k.box(2.2, 0.16, 0.3, TIMBER, [side * 1.9, -0.1, 0]); }
  for (const s of [0, RAIL.len]) { const r = railAt(s), d = s ? 1 : -1; k.at(r.p.x, r.p.y, r.p.z, r.yaw); for (const q of [-1, 1]) k.box(0.24, 1, 0.24, IRON, [q * 0.6, 0.4, d * 0.9]); k.box(1.7, 0.3, 0.24, '#b8402a', [0, 0.86, d * 0.9]); k.box(3.4, 0.2, 3, TIMBER, [0, -0.16, d * 1.4], undefined, { top: '#8a6243' }); }
}
/** Cámara del magma: pared de roca con vetas al rojo, bóveda y el nido quemado del Gran Lagarto. */
function magmaHall(k: StaticKit, G: StaticKit, b: Building, lit: Lit[]): void {
  const R = LAIR.r, open = -2.32 + PI; k.at(b.x, b.y, b.z); G.at(b.x, b.y, b.z);
  for (let i = 0; i < 118; i++) { const a = (i / 118) * PI * 2, q = Math.abs(Math.atan2(Math.sin(a - open), Math.cos(a - open))), n = noise(i * 0.42 + 3, 5), row = i % 2; if (q < 0.225) continue; const h = 5 + n * 13 + hash(i, 1) * 3 - row * 2.6, r = R + 0.62 - row * 0.5; k.cyl(0.88, 0.92, h + 2, ['#46383e', '#3a2f36', '#564449'][i % 3], [Math.sin(a) * r, h / 2 - 1, Math.cos(a) * r], [0, a, 0], 6, { top: '#8a7672' }); }
  // Vetas de magma que trepan por la pared
  for (let i = 0; i < 9; i++) { const a = open + 0.55 + i * 0.64, pts: V[] = Array.from({ length: 13 }, (_, j) => { const y = j * 1.15, r = R - 0.42, q = a + (hash(j, i + 40) - 0.5) * 0.1 + (noise(j * 0.3 + i * 5, 3) - 0.5) * 0.22; return [Math.sin(q) * r, y, Math.cos(q) * r]; }); G.add(new THREE.TubeGeometry(curve(pts), 40, 0.06 + (i % 3) * 0.025, 5), i % 2 ? '#ff6a1e' : FIRE); const m = pts[3]; lit.push({ x: b.x + m[0], y: b.y + m[1], z: b.z + m[2], r: 5.4, c: '#ff5a1e' }); }
  // Bóveda
  { const P: number[] = [], I: number[] = [], N = 40, M = 8; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = (i % N) / N * PI * 2, r = (j / M) * 27, x = Math.sin(a) * r, z = Math.cos(a) * r; P.push(x, 28.2 - (j / M) ** 3 * 11 - noise(x / 3 + 5, z / 3) * 3, z); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j, e = q + M + 1; I.push(q, e, q + 1, q + 1, e, e + 1); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setIndex(I); m.computeVertexNormals(); k.add(m, '#54383a', [0, 0, 0], undefined, { jitter: 0, grain: (x, _y, z) => 0.7 + 0.5 * noise(x / 3, z / 3) }); }
  for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 3 + Math.sqrt(i / 34) * 18, h = 2.4 + hash(i, 5) * 4.4; k.add(new THREE.ConeGeometry(0.4 + h * 0.13, h, 6), i % 2 ? '#4a3234' : '#5e4240', [Math.sin(a) * r, 24.6 - (r / 27) ** 3 * 11 - h / 2, Math.cos(a) * r], [PI, i, 0]); }
  // Suelo chamuscado con grietas y un corro de huesos en el fondo
  k.cyl(R - 0.4, R, 0.12, '#4a3a38', [0, -0.02, 0], undefined, 40, { top: '#5f4c4a' }); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 6.6; k.add(new THREE.CylinderGeometry(1.5, 1.6, 0.05, 7), i % 2 ? '#473839' : '#4f4040', [Math.sin(a) * r, 0.06 + (i % 5) * 0.006, Math.cos(a) * r], [0, i, 0], { jitter: 0.08 }); } for (let i = 0; i < 12; i++) { const a = i * 0.524 + 0.2, pts: V[] = Array.from({ length: 5 }, (_, j) => { const r = 6 + j * 3.2, q = a + (noise(j + i * 3, 9) - 0.5) * 0.36; return [Math.sin(q) * r, 0.05, Math.cos(q) * r]; }); G.add(new THREE.TubeGeometry(curve(pts), 12, 0.09, 4).scale(1, 0.4, 1), '#c8401a', [0, 0.02, 0]); }
}
