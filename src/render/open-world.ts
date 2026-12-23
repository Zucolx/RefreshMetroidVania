// Mundo abierto: reúne suelo, árboles, edificios, agua y cielo, y cambia la luz
// y la niebla según la zona, sin cortes.
import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/math.ts';
import { PLACES } from '../data/world.ts';
import type { Level } from '../sim/level.ts';
import { Buildings } from './buildings.ts';
import { Decor } from './decor.ts';
import { Ground, waterMesh } from './ground.ts';
import { Sky } from './sky.ts';
import { buildTables } from './tables.ts';
import { heroU } from './toon.ts';
import { Trees } from './trees.ts';
import type { WorldLike } from './world.ts';

interface Mood { fog: string; near: number; far: number; hemi: string; under: string; amb: number; sun: string; power: number; top: string; low: string }
const MOODS: Record<'town' | 'forest' | 'hall' | 'high', Mood> = {
  town: { fog: '#cfe5ef', near: 70, far: 430, hemi: '#e6f1ff', under: '#d3c39c', amb: 1.4, sun: '#fff0cf', power: 2.45, top: '#4a90d8', low: '#d3e9f3' },
  forest: { fog: '#a5d3cc', near: 26, far: 260, hemi: '#cdeee6', under: '#6c9c74', amb: 1.35, sun: '#fff0c6', power: 2.35, top: '#4694c6', low: '#c2e6dd' },
  hall: { fog: '#3b7f86', near: 10, far: 120, hemi: '#8fd4da', under: '#2f5a5c', amb: 1.5, sun: '#d2f1f4', power: 1.35, top: '#3a86a8', low: '#8ccac8' },
  high: { fog: '#c6e4ea', near: 60, far: 420, hemi: '#e2f3ff', under: '#8fae7a', amb: 1.15, sun: '#fff0cc', power: 2.45, top: '#4590d4', low: '#d3ebf0' },
};

export class OpenWorld implements WorldLike {
  readonly sun = new THREE.DirectionalLight('#fff0cf', 2.4);
  readonly sky = new Sky(); readonly ground: Ground; private trees: Trees; private buildings: Buildings; private decor: Decor; private water: THREE.ShaderMaterial;
  private hemi = new THREE.HemisphereLight('#e6f1ff', '#c9b98f', 1.1); private fog = new THREE.Fog('#cfe5ef', 70, 430);
  private w = { town: 1, forest: 0, hall: 0, high: 0 }; private tables: ReturnType<typeof buildTables>; private motes: THREE.Points; private last = 0;
  /** Apertura del Ojo (la historia la cambia). */
  eye = 1;
  readonly shadowSpan = 64;
  set windy(v: number) { this.buildings.wind += (v - this.buildings.wind) * 0.01; }

  constructor(scene: THREE.Scene, l: Level) {
    scene.fog = this.fog; this.ground = new Ground(l); this.trees = new Trees(l); this.buildings = new Buildings(l); this.decor = new Decor(l); const w = waterMesh(l, this.ground.height); this.water = w.mat; this.tables = buildTables(l); this.motes = this.makeMotes();
    const c = this.sun.shadow.camera, s = this.shadowSpan / 2; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 170; this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.1;
    scene.add(this.hemi, this.sun, this.sun.target, this.sky.mesh, this.ground.group, this.trees.group, this.buildings.group, this.decor.group, w.group, this.tables.group, this.motes);
  }
  /** Polen de día, luciérnagas en lo hondo: puntos que envuelven a la cámara. */
  private makeMotes(): THREE.Points {
    const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 1 }, k: { value: new THREE.Color('#fff3c0') }, s: { value: 1 } },
      vertexShader: 'uniform float t, s; uniform vec3 c; varying float v; void main(){ vec3 R = vec3(30.0, 12.0, 30.0), q = position * R + vec3(sin(t * 0.3 + position.y * 40.0) * 1.4 + t * 0.35, sin(t * 0.5 + position.x * 60.0) * 0.8, cos(t * 0.27 + position.x * 30.0) * 1.4); vec3 w = c + mod(q - c, R) - R * 0.5; vec4 m = viewMatrix * vec4(w, 1.0); v = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 1.7 + position.z * 90.0), 2.0)) * smoothstep(15.0, 8.0, length(m.xyz)) * smoothstep(0.6, 2.0, -m.z); gl_Position = projectionMatrix * m; gl_PointSize = s * (38.0 + 30.0 * position.x) / max(1.0, -m.z); }',
      fragmentShader: 'uniform vec3 k; uniform float a; varying float v; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float f = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(mix(k, vec3(1.0), f * f * 0.6), (f * f * 0.8 + smoothstep(0.35, 0.2, d) * 0.5) * v * a); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
  }
  quality(q: string): void { this.ground.quality(q); this.decor.quality(q); this.trees.quality(q); this.motes.visible = q !== 'baja'; }

  update(t: number, focus: THREE.Vector3, cam: THREE.Vector3, dir?: THREE.Vector3): void {
    const dt = clamp(t - this.last, 0, 0.1); this.last = t; const p = focus, dh = Math.hypot(p.x - PLACES.hall[0], p.z - PLACES.hall[1]);
    const hall = smooth(clamp((29 - dh) / 7, 0, 1)) * smooth(clamp((3 - p.y) / 7, 0, 1)), high = smooth(clamp((p.y - 18) / 10, 0, 1)) * (p.z > 0 ? 1 : 0), forest = smooth(clamp((p.z + 14) / 34, 0, 1)) * (1 - hall) * (1 - high);
    const to = { hall, high: high * (1 - hall), forest, town: 0 }; to.town = Math.max(0, 1 - to.hall - to.high - to.forest);
    const jump = this.sky.mesh.position.distanceTo(cam) > 12, mix = (f: (m: Mood) => string, out: THREE.Color) => { out.setRGB(0, 0, 0); for (const k of ['town', 'forest', 'hall', 'high'] as const) { A.set(f(MOODS[k])); out.r += A.r * this.w[k]; out.g += A.g * this.w[k]; out.b += A.b * this.w[k]; } }, num = (f: (m: Mood) => number) => (['town', 'forest', 'hall', 'high'] as const).reduce((a, k) => a + f(MOODS[k]) * this.w[k], 0);
    for (const k of ['town', 'forest', 'hall', 'high'] as const) this.w[k] = jump ? to[k] : damp(this.w[k], to[k], 1.4, dt);
    mix((m) => m.fog, this.fog.color); this.fog.near = num((m) => m.near); this.fog.far = num((m) => m.far); mix((m) => m.hemi, this.hemi.color); mix((m) => m.under, this.hemi.groundColor); this.hemi.intensity = num((m) => m.amb); mix((m) => m.sun, this.sun.color); this.sun.intensity = num((m) => m.power);
    const u = this.sky.mat.uniforms; mix((m) => m.top, u.top.value); mix((m) => m.low, u.low.value); u.t.value = t; const b = (t % 19) / 0.35; u.open.value = damp(u.open.value, (b < 2 ? Math.abs(1 - b) : 1) * this.eye, 12, dt); this.sky.mesh.position.copy(cam);
    this.ground.update(t, cam, p); heroU.value.set(p.x, p.y + 0.95, p.z); this.trees.update(t, cam, this.fog.far, dir); this.decor.update(t, cam); this.buildings.update(t); this.tables.update(t, cam); this.water.uniforms.t.value = t; this.water.uniforms.glow.value = this.w.hall * 0.45;
    const mu = (this.motes.material as THREE.ShaderMaterial).uniforms; mu.t.value = t; mu.c.value.copy(cam); mu.s.value = this.w.hall * 1.5 + this.w.forest * 1.15 + this.w.town * 0.6 + this.w.high * 0.7; mu.a.value = 0.35 + this.w.forest * 0.3 + this.w.hall * 0.65; mu.k.value.set('#fff3c0').lerp(A.set('#8ffff0'), this.w.hall);
    // La sombra sigue al jugador a saltos de texel, para que no tiemble.
    const s = this.shadowSpan / this.sun.shadow.mapSize.x * 4, q = (v: number) => Math.round(v / s) * s; this.sun.target.position.set(q(p.x), q(p.y), q(p.z)); this.sun.position.set(q(p.x) + 38, q(p.y) + 74, q(p.z) - 46);
  }
}
const A = new THREE.Color();
