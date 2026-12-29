// El mar: el de fuera (hasta el horizonte, con barcos fantasma y bancos de
// niebla), la superficie vista desde abajo y la luz que se cuela en el agua.
import * as THREE from 'three';
import { hash } from '../data/terrain.ts';
import type { Level } from '../sim/level.ts';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';
import { StaticKit } from './static-kit.ts';

/** Dónde deja de ser bahía y empieza el mar de fuera (0…1). La misma cuenta que `openSea` en data/harbor.ts. */
export const OPEN_SEA = 'float openSea(vec2 p){ return smoothstep(0.0, 1.0, (max(-934.0 - p.x, abs(p.y + 432.0) - 164.0) + 16.0) / 40.0); }';
/** Lo que comparten todas las aguas del mar: hora y ánimo. `gloom` 1 = pueblo tomado; `night` 1 = noche del banquete. */
export const seaU = { t: { value: 0 }, gloom: { value: 1 }, night: { value: 0 } };
const FOG_V = '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); w = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}';
/** Entra por debajo del agua de la bahía y la releva poco a poco: así no hay costura en el borde de la tierra. */
function outer(all = false): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ fog: true, transparent: true, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: noiseTexture() } }, vertexShader: FOG_V,
    fragmentShader: `#include <fog_pars_fragment>
      varying vec3 w; uniform float t, gloom, night; ${noiseGLSL('n')} ${OPEN_SEA}
      void main(){ float a = ${all ? '1.0' : 'openSea(w.xz)'}; if (a < 0.004) discard; vec3 v = normalize(cameraPosition - w); float d = distance(cameraPosition, w), fr = pow(1.0 - abs(v.y), 4.0); vec2 p = w.xz * vec2(0.16, 0.09); float r = n(p + vec2(t * 0.10, t * 0.05)) * 0.6 + n(p * 2.7 - vec2(t * 0.16, 0.0)) * 0.4; vec3 c = mix(vec3(0.08, 0.35, 0.47), vec3(0.11, 0.44, 0.55), smoothstep(0.35, 0.65, r)); c = mix(c, vec3(0.68, 0.84, 0.92), fr * 0.62);
        c += vec3(0.14) * smoothstep(0.012, 0.0, abs(r - 0.56)) * smoothstep(120.0, 20.0, d); c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.72, 0.94, 0.92), gloom * 0.72); c = mix(c, c * vec3(0.16, 0.22, 0.46) + vec3(0.42, 0.5, 0.86) * fr * 0.3, night); vec3 h = normalize(v + normalize(vec3(0.43, 0.8, -0.5))); c += mix(vec3(1.0, 0.95, 0.82), vec3(0.7, 0.8, 1.0), night) * smoothstep(0.62, 0.72, n(w.xz * vec2(0.9, 0.5) + t * 0.3)) * pow(max(h.y, 0.0), 18.0) * 0.5 * (1.0 - gloom * 0.8);
        if (cameraPosition.y < w.y) c = mix(c, vec3(0.05, 0.30, 0.38), 0.7); gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` }); m.uniforms.t = seaU.t; m.uniforms.gloom = seaU.gloom; m.uniforms.night = seaU.night; return m;
}
/** El océano que rodea las tierras del este: todo lo que queda fuera de sus cuadros, y una franja por debajo de cada playa. */
function ocean(l: Level): THREE.Mesh {
  const S = 60, M = 1100, big = l.regions.filter((r) => r.size > 400), solid = (x: number, z: number) => { for (const r of l.regions) { const a = r.size / 2; if (Math.abs(x - r.cx) < a && Math.abs(z - r.cz) < a) return !(r.size > 400 && l.hazards.some((h) => h.sea && Math.abs(x - h.x) < h.w / 2 && Math.abs(z - h.z) < h.d / 2)); } return x < -541 && Math.abs(z + 432) < 900; };
  const x0 = Math.min(...big.map((r) => r.cx - r.size / 2)) - M, x1 = Math.max(...big.map((r) => r.cx + r.size / 2)) + M, z0 = Math.min(...big.map((r) => r.cz - r.size / 2)) - M, z1 = Math.max(...big.map((r) => r.cz + r.size / 2)) + M, p: number[] = [];
  for (let x = x0; x < x1; x += S) for (let z = z0; z < z1; ) { if (solid(x + S / 2, z + S / 2)) { z += S; continue; } let e = z; while (e < z1 && !solid(x + S / 2, e + S / 2)) e += S; p.push(x, 0, z, x, 0, e, x + S, 0, z, x + S, 0, z, x, 0, e, x + S, 0, e); z = e; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const mat = outer(true); mat.uniforms.gloom = { value: 0 }; mat.uniforms.night = { value: 0 }; const m = new THREE.Mesh(g, mat); m.position.y = -0.05; m.frustumCulled = false; m.renderOrder = 0; return m;
}
let mistTex: THREE.CanvasTexture | null = null;
/** Banco de niebla: borrones alargados que se funden por los bordes. */
export function mistTexture(): THREE.CanvasTexture { if (mistTex) return mistTex; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d')!; for (let i = 0; i < 26; i++) { const px = 40 + hash(i, 1) * 176, py = 26 + hash(i, 2) * 18, r = 16 + hash(i, 3) * 20, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 64); } return (mistTex = new THREE.CanvasTexture(c)); }
type V = [number, number, number];
const quad = (k: StaticKit, a: V, b: V, c: V, d: V, col: string): void => { for (const q of [[a, b, c, b, d, c], [a, c, b, b, c, d]]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3)); g.computeVertexNormals(); k.add(g, col); } };
/** Barcos fantasma, mar adentro, siempre en el mismo sitio y con las velas puestas. */
function ghosts(): THREE.Mesh {
  const k = new StaticKit(), C = '#5c7078', S = '#8fa4a6'; for (const [x, z, s, yaw] of [[-1052, -534, 1.5, 0.5], [-1096, -420, 1.2, -0.4], [-1034, -310, 1.05, 1.1], [-884, -684, 1.25, 1.7]] as const) {
    k.at(x, 0, z, yaw, s); const row = (u: number): V[] => { const W = 4.6 * Math.sqrt(Math.max(0.02, 1 - (u * 2 - 1) ** 4)), z0 = (u - 0.5) * 32, y = 3.6 + (u * 2 - 1) ** 2 * 3; return [[-W, y, z0], [-W * 0.7, -0.5, z0], [W * 0.7, -0.5, z0], [W, y, z0]]; }; for (let i = 0; i < 6; i++) { const A = row(i / 6), B = row((i + 1) / 6); for (let j = 0; j < 3; j++) quad(k, A[j], A[j + 1], B[j], B[j + 1], C); } k.box(8, 0.4, 30, C, [0, 3.4, 0]); k.box(8, 4, 6, C, [0, 6.4, -12.6]);
    for (const [q, h] of [[-8, 21], [1, 26], [9, 20]] as const) { k.cyl(0.2, 0.34, h, C, [0, 3 + h / 2, q], undefined, 5); for (const f of [0.42, 0.68, 0.88]) { const w = (1.25 - f) * 8, y = 3 + h * f; quad(k, [-w, y, q + 0.3], [w, y, q + 0.3], [-w * 0.94, y - h * 0.19, q + 1.4], [w * 0.94, y - h * 0.19, q + 1.4], S); } }
  } const m = new THREE.Mesh(k.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.frustumCulled = false; return m;
}
/** La superficie desde abajo: una ventana de cielo encima de ti y, alrededor, el reflejo del fondo. */
function ceiling(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uNoise: { value: noiseTexture() }, t: seaU.t, deep: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, far: { value: 40 } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform float t, far; uniform vec3 deep, sky; ${noiseGLSL('n')}
      void main(){ vec3 v = w - cameraPosition; float d = length(v); v /= d; vec2 p = w.xz * 0.35; float r = n(p + vec2(t * 0.12, t * 0.07)) * 0.6 + n(p * 2.6 - vec2(t * 0.2, 0.0)) * 0.4, k = smoothstep(0.52, 0.74, v.y + (r - 0.5) * 0.42); vec3 c = mix(mix(deep, sky, 0.16 + 0.2 * r), sky * 1.12, k); c += sky * smoothstep(0.022, 0.0, abs(r - 0.52)) * (0.35 + 0.5 * k); c += vec3(1.0) * smoothstep(0.86, 0.98, dot(v, normalize(vec3(0.43, 0.8, -0.5))) + (r - 0.5) * 0.12) * 0.55;
        gl_FragColor = vec4(mix(c, deep, smoothstep(far * 0.25, far, d)), 0.93);
        #include <colorspace_fragment>
      }` });
}
/** Haces de sol: láminas altas que siempre miran a la cámara. */
function rays(n = 22): THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.InstancedBufferGeometry(), s = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < s.length; i++) s[i] = hash(i, 77); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: seaU.t, c: { value: new THREE.Vector3() }, y: { value: 0 }, col: { value: new THREE.Color('#bff4ff') }, a: { value: 1 } },
    vertexShader: 'attribute vec4 seed; uniform float t, y; uniform vec3 c; varying vec2 u; varying float k; void main(){ vec2 R = vec2(52.0), q = c.xz + mod(seed.xy * R - c.xz, R) - R * 0.5; vec3 b = vec3(q.x, y, q.y); vec2 e = normalize(c.xz - q); float H = 13.0 + seed.z * 7.0, W = 0.7 + seed.w * 1.9; vec3 p = b + vec3(-0.43, -0.8, 0.5) * (1.0 - position.y) * H + vec3(-e.y, 0.0, e.x) * position.x * W * (1.6 - position.y * 0.6); u = vec2(position.x, position.y); k = (0.45 + 0.55 * sin(t * (0.35 + seed.z * 0.4) + seed.w * 30.0)) * smoothstep(26.0, 13.0, distance(q, c.xz)) * smoothstep(2.0, 6.0, distance(q, c.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform vec3 col; uniform float a; varying vec2 u; varying float k; void main(){ float v = a * max(k, 0.0) * (1.0 - u.x * u.x) * (1.0 - u.x * u.x) * u.y * smoothstep(1.0, 0.8, u.y) * 0.3; gl_FragColor = vec4(col * v, 1.0); }' })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; return m;
}

export class Sea {
  readonly group = new THREE.Group(); private outer: THREE.Mesh; private ships = ghosts(); private banks: THREE.Sprite[] = []; private fogMat = new THREE.SpriteMaterial({ map: mistTexture(), color: '#e4eeee', transparent: true, opacity: 0.7, depthWrite: false });
  private roof = new THREE.Mesh(new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2), ceiling()); private rays = rays(); private lamp = halo2();
  /** El océano del este. */ private ocean: THREE.Mesh | null = null;
  constructor(l?: Level) {
    if (l) { this.ocean = ocean(l); this.group.add(this.ocean); }
    this.outer = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1800).rotateX(-Math.PI / 2), outer()); this.outer.position.set(-541 - 600, -0.03, -432); this.outer.renderOrder = 0; this.roof.visible = false; this.roof.frustumCulled = false; this.roof.renderOrder = 2; this.group.add(this.outer, this.ships, this.roof, this.rays, this.lamp);
    for (let i = 0; i < 16; i++) { const m = new THREE.Sprite(this.fogMat), a = i / 15; m.position.set(i < 11 ? -1000 - hash(i, 51) * 90 : -700 - (i - 11) * 60, 3 + hash(i, 52) * 5, i < 11 ? -688 + a * 700 + hash(i, 53) * 20 : i % 2 ? -670 : -196); m.scale.set(130 + hash(i, 54) * 70, 24 + hash(i, 55) * 14, 1); m.renderOrder = 2; this.banks.push(m); this.group.add(m); }
  }
  /** `sub`: altura del agua si la cámara está debajo. */
  update(t: number, cam: THREE.Vector3, sub: number | null, deep: THREE.Color, sky: THREE.Color, far: number, sun: number): void {
    seaU.t.value = t; const near = cam.x < -330 && cam.z < -140; this.outer.visible = this.ships.visible = this.lamp.visible = near; for (const b of this.banks) b.visible = near && sub === null; this.fogMat.opacity = 0.34 + 0.4 * seaU.gloom.value; this.fogMat.color.set('#e4eeee').lerp(N, seaU.night.value);
    this.roof.visible = sub !== null; this.rays.visible = sub !== null && sun > 0.03; if (sub === null) return; this.roof.position.set(cam.x, sub, cam.z); const u = this.roof.material.uniforms; u.deep.value.copy(deep); u.sky.value.copy(sky); u.far.value = far; const r = this.rays.material.uniforms; r.c.value.copy(cam); r.y.value = sub; r.a.value = sun;
  }
  samples(): THREE.Object3D { const g = new THREE.Group(); g.add(new THREE.Mesh(this.roof.geometry, this.roof.material), new THREE.Mesh(this.rays.geometry, this.rays.material)); return g; }
}
const N = new THREE.Color('#5a68a8');
/** El farol verde del más lejano de los barcos fantasma. */
function halo2(): THREE.Sprite { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture(), color: '#6aff9a', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(-1062, 17, -542); s.scale.set(22, 12, 1); return s; }
