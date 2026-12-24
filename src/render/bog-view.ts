// Modelos del Pantano: goblin, slime verde (y el Gran Slime, con olla de
// sombrero), mosquito, y la rana del coro.
import * as THREE from 'three';
import { clamp, damp, easeOut, lerp } from '../core/math.ts';
import { LOOKS } from '../data/looks.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import { EnemyView } from './enemy-base.ts';
import { MeshBuilder, once, type Weight } from './geometry.ts';
import { type Look, buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { stride } from './player-view.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';
import { halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

const W: Weight = [[0, 1]];
const ball = (r: number, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);

export class GoblinView extends EnemyView {
  protected m: HumanoidModel; private pose: Pose = { ...REST }; private total = 0.4; private was = '';
  /** Gesto propio de un goblin especial: devuelve la velocidad de la postura, o null. */
  protected gesture(_set: (o: Partial<Pose>) => void, _u: number): number | null { return null; }
  constructor(e: Enemy, unarmed = false, L: Look = LOOKS.goblin) {
    super(e); this.m = buildHumanoid(L, true); this.m.group.scale.setScalar(L.family.height); this.body.add(this.m.group); this.mats.push(...this.m.materials); const B = this.m.rig.bones, n = L === LOOKS.goblin ? e.id % 3 : 2;
    // Orejas de murciélago, narizota, colmillo suelto y casco de cazuela según a quién le toque
    const b = new MeshBuilder(); for (const s of [1, -1]) { b.strand([s * 0.13, 0.13, -0.01], [s * 0.3, 0.2, -0.03], [s * 0.47, 0.29, -0.11], [0.07, 0.066, 0.004], L.skin, W, { flat: 0.4, seg: 8, steps: 8 }); b.strand([s * 0.16, 0.135, 0.012], [s * 0.29, 0.195, 0], [s * 0.4, 0.255, -0.06], [0.035, 0.036, 0.003], '#d88a6a', W, { flat: 0.3, seg: 6, steps: 6 }); } b.strand([0, 0.13, 0.14], [0, 0.1, 0.25], [0, 0.055, 0.25], [0.034, 0.042, 0.02], L.skin, W, { seg: 8, steps: 6 }); b.strand([0.04, 0.035, 0.135], [0.046, 0.06, 0.15], [0.042, 0.1, 0.15], [0.014, 0.012, 0.002], '#f4ecd0', W, { seg: 5, steps: 3 });
    if (n === 0) b.add(ball(0.175, 18, 10), '#6a6e78', W, { at: [0, 0.2, -0.01], scale: [1, 0.7, 1], deform: (v) => { if (v.y < 0) v.y = 0; } }).add(new THREE.TorusGeometry(0.175, 0.016, 6, 20), '#8a8e98', W, { at: [0, 0.2, -0.01], rot: [Math.PI / 2, 0, 0] }).strand([0.17, 0.2, 0], [0.28, 0.22, 0], [0.36, 0.2, 0], [0.016, 0.016, 0.02], '#6a6e78', W, { seg: 5, steps: 3 }); else if (n === 1) for (let i = 0; i < 5; i++) b.strand([0, 0.26, -0.02 - i * 0.02], [0, 0.4 - i * 0.02, -0.06 - i * 0.03], [0.02, 0.44 - i * 0.05, -0.14 - i * 0.04], [0.03, 0.028, 0.003], '#c23a4a', W, { flat: 0.4, seg: 6, steps: 5 });
    const h = withOutline(new THREE.Mesh(b.build(), toon({ vertexColors: true })), 0.5); h.castShadow = true; B.head.add(h);
    if (unarmed) return; const k = new StaticKit(); k.cyl(0.024, 0.03, 0.5, '#6a4c33', [0, 0.1, 0], undefined, 7); k.add(new THREE.CylinderGeometry(0.095, 0.055, 0.42, 9), '#8a6243', [0, 0.52, 0], [0, 0, 0.03]); for (let i = 0; i < 6; i++) { const a = i * 2.4; k.add(new THREE.ConeGeometry(0.022, 0.09, 5), '#d8d0bc', [Math.sin(a) * 0.09, 0.42 + i * 0.05, Math.cos(a) * 0.09], [Math.cos(a) * 1.4, 0, -Math.sin(a) * 1.4]); } const c = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.5 })), 0.6), q = new THREE.Group(); c.castShadow = true; q.add(c); q.rotation.x = Math.PI / 2; q.position.set(0, -0.07, 0.02); B.handR.add(q);
  }
  animate(dt: number): void {
    const e = this.e, T: Pose = { ...REST }, set = (o: Partial<Pose>) => Object.assign(T, o), sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), vx = e.vel.x * cos - e.vel.z * sin, vz = e.vel.x * sin + e.vel.z * cos; let rate = 16; if (e.state !== this.was) { this.was = e.state; this.total = Math.max(0.05, e.timer); } const u = clamp(1 - e.timer / this.total, 0, 1), up = e.state !== 'idle' && e.state !== 'return';
    set({ hy: -0.1 + Math.abs(Math.sin(this.t * (up ? 6 : 2))) * (up ? 0.03 : 0.01), sPitch: 0.26, nPitch: -0.24, nYaw: Math.sin(this.t * 1.3) * (up ? 0 : 0.5), lx: 0.16, rx: -0.16, Lx: 0.2, Ly: -0.2, Lz: 0.16, Le: 0.9, Rx: -0.2, Ry: up ? 0.02 : -0.28, Rz: 0.1, Re: 0.8, bx: -0.3, by: up ? 1 : -0.4, bz: up ? 0.1 : 0.7 });
    if (!e.onGround) { set({ hy: 0, ly: 0.36, lz: 0.2, lp: 0.6, ry: 0.22, rz: -0.2, rp: 1, Lx: 0.34, Ly: 0.3, Lz: 0, Rx: -0.2, Ry: 0.4, Rz: 0 }); rate = 18; }
    else if (e.speed > 0.6) { stride(this.phase / 0.42, vx / e.speed, vz / e.speed, 0.32, 0.2, 0.12, T); T.sRoll = Math.sin(this.phase / 0.42) * 0.14; T.hy = -0.1 + Math.abs(Math.sin(this.phase / 0.42)) * 0.08; if (e.state === 'flee') set({ Lx: 0.3, Ly: 0.34, Lz: 0.05, Rx: -0.3, Ry: 0.34, Rz: 0.05, nPitch: -0.4 }); }
    if (e.state === 'windup') { const s = Math.sin(this.t * 55) * 0.012; set({ hYaw: -0.45, sYaw: -0.5, nYaw: 0.8, sPitch: -0.14, Rx: -0.12 + s, Ry: 0.44, Rz: -0.24, Re: 0.6, bx: -0.2, by: 0.5, bz: -0.9, Lx: 0.14, Ly: 0.02, Lz: 0.34, lz: 0.24, rz: -0.22, hy: -0.14 }); rate = 18; }
    if (e.state === 'axe') { const q = easeOut(clamp(u * 1.6, 0, 1)); set({ hYaw: lerp(-0.4, 0.4, q), sYaw: lerp(-0.5, 0.6, q), nYaw: lerp(0.6, -0.5, q), sPitch: lerp(0, 0.6, q), Rx: lerp(-0.15, 0.2, q), Ry: lerp(0.44, -0.24, q), Rz: lerp(0, 0.44, q), Re: 0.3, bx: lerp(0, 0.4, q), by: lerp(0.8, -0.7, q), bz: lerp(-0.3, 0.8, q), Lx: 0.24, Ly: -0.2, Lz: -0.24, lz: 0.3, rz: -0.28, hy: -0.2 }); rate = 48; }
    if (e.state === 'recover') set({ sPitch: 0.5, hy: -0.18, Rx: -0.1, Ry: -0.34, Rz: 0.24, by: -0.8, bz: 0.5 }); if (e.stun > 0) set({ sPitch: 0.45, nPitch: 0.35, nRoll: Math.sin(this.t * 9) * 0.2, Ly: -0.4, Ry: -0.4, hy: -0.18, by: -0.8, bz: 0.4 });
    const own = this.gesture(set, u); if (own !== null) rate = own; const f = 1 - Math.exp(-rate * dt); for (const k of KEYS) this.pose[k] += (T[k] - this.pose[k]) * f; applyPose(this.m.rig, this.pose);
  }
}

/** Gelatina: borde claro, corazón denso y burbujas que suben. */
export function jelly(color: string, light: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) }, l: { value: new THREE.Color(light) }, w: { value: 0 }, h: { value: 0 }, k: { value: 1 } },
    vertexShader: 'uniform float t, w; varying vec3 p, n, v; void main(){ p = position; vec3 q = position; float a = atan(q.x, q.z); q.xz *= 1.0 + w * 0.12 * sin(a * 3.0 + t * 7.0) + 0.03 * sin(a * 5.0 + t * 3.0 + q.y * 4.0); n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(q, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform float t, h, k; uniform vec3 c, l; varying vec3 p, n, v; float r(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5); } void main(){ vec3 N = normalize(n); float f = 1.0 - abs(dot(N, normalize(v))); vec3 q = mix(c * 0.72, c, smoothstep(0.0, 0.9, p.y)); q = mix(q, l, smoothstep(0.5, 0.86, f) * 0.85); q += l * smoothstep(0.93, 0.97, dot(N, normalize(vec3(0.35, 0.8, 0.5)))) * 0.9; vec2 g = vec2(p.x * 5.0 + p.z * 3.0, p.y * 6.0 - t * 1.1), i = floor(g); float b = length(fract(g) - 0.5 - (vec2(r(i), r(i + 7.0)) - 0.5) * 0.4); q += l * smoothstep(0.05, 0.0, abs(b - 0.13)) * step(0.7, r(i + 3.0)) * 0.5; q = mix(q, vec3(1.0), h); gl_FragColor = vec4(q, (0.8 + 0.2 * f) * k);\n#include <colorspace_fragment>\n}' });
}
const drop = () => once('gota de slime', () => { const g = new THREE.SphereGeometry(1, 30, 20), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = y < 0 ? 1 + 0.16 * Math.min(1, -y * 1.6) : 1 - 0.14 * y * y; x *= f; z *= f; y = y < -0.55 ? -0.55 - (y + 0.55) * 0.12 : y; p.setXYZ(i, x, (y + 0.55) * 0.66, z); } g.computeVertexNormals(); return g; });
export class SlimeView extends EnemyView {
  private mat = jelly('#4fc45e', '#d8ffb0'); private blob: THREE.Mesh; private face = new THREE.Group(); private lids: THREE.Mesh[] = []; private stretch = 0; private hat: THREE.Group | null = null; private big: boolean;
  constructor(e: Enemy) {
    super(e); this.big = !!e.spawn.elite; this.blob = new THREE.Mesh(drop(), this.mat); this.blob.scale.setScalar(0.62); this.blob.castShadow = true; this.body.add(this.blob, this.face);
    const dark = new THREE.MeshBasicMaterial({ color: '#17301a' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }); for (const s of [1, -1]) { const y = new THREE.Mesh(ball(0.085), dark); y.scale.set(0.85, 1.3, 0.5); y.position.set(s * 0.19, 0.37, 0.545); const w = new THREE.Mesh(ball(0.03, 8, 6), white); w.position.set(s * 0.19 - 0.02, 0.42, 0.59); this.face.add(y, w); this.lids.push(y); } const m = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 14, Math.PI), dark); m.rotation.z = this.big ? 0 : Math.PI; m.position.set(0, this.big ? 0.17 : 0.25, 0.615); this.face.add(m);
    if (this.big) {
      // Lo que se ha tragado: huesos, una cuchara… y la olla por sombrero
      const k = new StaticKit(); k.cyl(0.03, 0.03, 0.5, '#e6dcc4', [0.16, 0.35, -0.1], [0.4, 0, 1.1], 6); for (const s of [-1, 1]) k.ball(0.05, '#e6dcc4', [0.16 + s * 0.22, 0.35 + s * 0.11, -0.1], [1, 1, 1], 7); k.cyl(0.02, 0.02, 0.4, '#8a6243', [-0.2, 0.42, 0.05], [0.3, 0, -0.5], 6); k.ball(0.09, '#8a6243', [-0.11, 0.6, 0.11], [1, 0.5, 1.2], 8); this.body.add(new THREE.Mesh(k.build(), toon({ vertexColors: true })));
      const q = new StaticKit(); q.cyl(0.3, 0.24, 0.3, '#4a4c52', [0, 0.12, 0], undefined, 18); q.add(new THREE.TorusGeometry(0.3, 0.035, 7, 22), '#6a6e78', [0, 0.27, 0], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) q.add(new THREE.TorusGeometry(0.07, 0.02, 6, 12), '#4a4c52', [s * 0.32, 0.15, 0], [0, Math.PI / 2, 0]); this.hat = new THREE.Group(); const o = withOutline(new THREE.Mesh(q.build(), toon({ vertexColors: true, rim: 0.6 })), 0.7); o.castShadow = true; this.hat.add(o); this.body.add(this.hat);
    }
  }
  animate(dt: number): void {
    const e = this.e, u = this.mat.uniforms, air = !e.onGround, load = e.state === 'mark'; this.stretch = damp(this.stretch, load ? -0.42 : air ? clamp(Math.abs(e.vel.y) * 0.022, 0, 0.4) : 0, load ? 9 : 14, dt);
    const w = Math.sin(this.t * 5) * 0.035, s = this.stretch + w * (air ? 0 : 1); this.body.scale.set(this.body.scale.x * (1 - s * 0.5), this.body.scale.y * (1 + s), this.body.scale.z * (1 - s * 0.5)); u.t.value = this.t; u.w.value = damp(u.w.value, load ? 1.2 : air ? 0.2 : 0.5, 8, dt); u.h.value = e.flash > 0 ? 0.75 : e.parryT > 0 ? 0.4 : 0;
    const blink = this.t % 3.4 < 0.12 ? 0.1 : 1; for (const y of this.lids) y.scale.y = 1.3 * blink; this.face.position.y = Math.sin(this.t * 5 + 1) * 0.015; if (this.hat) { this.hat.position.set(0, 0.5, -0.06); this.hat.rotation.set(-0.12, 0, 0.16 + Math.sin(this.t * 4) * 0.05); }
  }
}
export class BugView extends EnemyView {
  private wings: THREE.Mesh[] = []; private wm: THREE.MeshBasicMaterial; private legs: THREE.Group; private belly: THREE.Mesh; private fat = 0;
  constructor(e: Enemy) {
    super(e); const A = '#9ab840', D = '#3f4a1c', b = new MeshBuilder().add(ball(0.13), A, W, { at: [0, 0.34, 0.06], scale: [1, 1, 1.15] }).add(ball(0.11), D, W, { at: [0, 0.36, 0.24], scale: [1, 0.95, 0.95] }); for (const s of [1, -1]) { b.add(ball(0.066, 10, 8), '#ff6a3a', W, { at: [s * 0.075, 0.39, 0.3], scale: [0.8, 1.1, 0.8] }).add(ball(0.018, 6, 5), '#ffffff', W, { at: [s * 0.085, 0.425, 0.345] }); b.strand([s * 0.04, 0.45, 0.27], [s * 0.09, 0.58, 0.33], [s * 0.2, 0.6, 0.42], [0.01, 0.009, 0.004], D, W, { seg: 4, steps: 4 }); } b.strand([0, 0.33, 0.33], [0, 0.27, 0.5], [0, 0.2, 0.66], [0.026, 0.017, 0.002], '#e8e0c8', W, { seg: 6, steps: 4 });
    this.part(this.body, b, 0, 0, 0, 0.7); const mat = toon({ vertexColors: true }), k = new MeshBuilder(); for (let i = 0; i < 6; i++) k.add(ball(0.12 - Math.abs(i - 1.5) * 0.014, 12, 8), i % 2 ? D : A, W, { at: [0, -i * 0.035, -0.08 - i * 0.085], scale: [1, 0.95, 0.62] }); this.belly = withOutline(new THREE.Mesh(k.build(), mat), 0.6); this.belly.castShadow = true; this.belly.position.set(0, 0.32, -0.04); this.mats.push(mat); this.body.add(this.belly);
    const l = new MeshBuilder(); for (const s of [1, -1]) for (let i = 0; i < 3; i++) l.strand([s * 0.07, 0, 0.1 - i * 0.09], [s * 0.26, 0.05, 0.12 - i * 0.15], [s * 0.24, -0.26, 0.08 - i * 0.2], [0.012, 0.01, 0.004], D, W, { seg: 4, steps: 5 }); this.legs = this.part(this.body, l, 0, 0.27, 0.02, 0.4);
    this.wm = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }); for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14).scale(0.42, 1, 1).translate(0, 0.3, 0), this.wm); w.position.set(s * 0.05, 0.42, 0.02); w.rotation.set(-1, 0, s * -0.9); this.wings.push(w); this.body.add(w); }
  }
  animate(dt: number): void {
    const e = this.e, latch = e.state === 'latch', load = e.state === 'windup'; this.fat = damp(this.fat, latch ? 1 : e.state === 'recover' ? 0.6 : 0, 3, dt); this.wings.forEach((w, i) => { w.rotation.x = -1 + Math.sin(this.t * (latch ? 20 : 70) + i) * (latch ? 0.15 : 0.55); }); this.body.rotation.x += e.state === 'dive' ? 0.75 : load ? -0.55 : latch ? 0.5 : 0.1; this.body.position.y = latch ? 0 : Math.sin(this.t * 9) * 0.05; this.legs.rotation.x = e.state === 'dive' ? 0.6 : latch ? -0.7 : Math.sin(this.t * 6) * 0.1; const f = 1 + this.fat * (0.6 + Math.sin(this.t * 12) * 0.06); this.belly.scale.set(f, f, f); if (load) this.wm.opacity = 0.9; else this.wm.opacity = 0.55;
  }
}

export const FROG_COLORS = ['#ff8a5a', '#ffd04a', '#6fd878', '#6ab0ff'];
/** Rana del coro: enorme, con papada que se hincha al cantar. */
export function choirFrog(i: number): { g: THREE.Group; sing(k: number, t: number): void } {
  const c = FROG_COLORS[i], g = new THREE.Group(), b = new MeshBuilder(), D = '#' + new THREE.Color(c).multiplyScalar(0.7).getHexString(), L = '#fff4d0'; b.add(ball(1, 22, 15), c, W, { at: [0, 0.62, -0.1], scale: [0.86, 0.62, 0.95] }).add(ball(1, 18, 12), L, W, { at: [0, 0.46, 0.18], scale: [0.72, 0.44, 0.72] }).add(ball(1, 20, 13), c, W, { at: [0, 0.98, 0.34], scale: [0.68, 0.38, 0.6] });
  for (const s of [1, -1]) { b.add(ball(0.23, 14, 10), c, W, { at: [s * 0.4, 1.3, 0.34] }).add(ball(0.17, 14, 10), '#fffbe8', W, { at: [s * 0.43, 1.33, 0.46] }).add(ball(0.085, 10, 8), '#1c1a22', W, { at: [s * 0.44, 1.33, 0.6], scale: [1.3, 0.8, 0.5] }); b.add(ball(1, 14, 10), D, W, { at: [s * 0.78, 0.42, -0.3], scale: [0.3, 0.36, 0.55] }).strand([s * 0.62, 0.62, 0.42], [s * 0.8, 0.3, 0.6], [s * 0.66, 0.04, 0.74], [0.17, 0.12, 0.09], c, W, { seg: 8, steps: 6 }); for (let j = 0; j < 3; j++) { b.add(ball(0.08, 8, 6), c, W, { at: [s * (0.56 + j * 0.13), 0.04, 0.86 - Math.abs(j - 1) * 0.05], scale: [0.8, 0.5, 1.4] }); b.add(ball(0.09, 8, 6), D, W, { at: [s * (0.8 + j * 0.12), 0.04, 0.1 - j * 0.06], scale: [0.8, 0.5, 1.6] }); } } for (let j = 0; j < 7; j++) { const a = j * 2.2, r = 0.3 + (j % 3) * 0.14; b.add(ball(0.09 + (j % 2) * 0.04, 9, 6), D, W, { at: [Math.sin(a) * r, 1.18 - r * 0.32, -0.35 + Math.cos(a) * r], scale: [1, 0.4, 1] }); } b.strand([-0.5, 0.93, 0.76], [0, 0.82, 1.02], [0.5, 0.93, 0.76], [0.014, 0.024, 0.014], '#5a2a2a', W, { seg: 5, steps: 10 });
  const m = withOutline(new THREE.Mesh(b.build(), toon({ vertexColors: true, rim: 0.7 })), 1); m.castShadow = m.receiveShadow = true; const sac = new THREE.Mesh(ball(0.34, 18, 12), toon({ color: '#ffe8d0', rim: 1 })); sac.position.set(0, 0.66, 0.66); const h = halo(c, 3.4, 0); h.position.y = 1; g.add(m, sac, h); return { g, sing(k, t) { sac.scale.setScalar(0.85 + k * 0.95 + Math.sin(t * 2.4 + i) * 0.03); m.scale.set(1 + k * 0.06, 1 - k * 0.05 + Math.sin(t * 2.4 + i) * 0.012, 1 + k * 0.06); (h.material as THREE.SpriteMaterial).opacity = k * 0.8; } };
}
