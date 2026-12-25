// El Relojero: su llave de cuerda, la aguja, el gran engranaje y todo lo que
// hace con el tiempo (ecos, burbuja, marca, retroceso y estela de estasis).
import * as THREE from 'three';
import { clamp, damp, easeOut, lerp } from '../core/math.ts';
import { LOOKS } from '../data/looks.ts';
import type { Game } from '../sim/game.ts';
import type { Clockmaker } from '../sim/kits/clockmaker.ts';
import type { Attack } from '../sim/kits/kit.ts';
import { inHand } from './harbor-view.ts';
import { buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { applyPose, type Pose, REST } from './pose.ts';
import { halo } from './props-view.ts';
import type { RideModel } from './rides.ts';
import { StaticKit } from './static-kit.ts';
import { sunnyAttack } from './sunny-view.ts';
import { toon, withOutline } from './toon.ts';

type Set = (o: Partial<Pose>) => void;
const PI = Math.PI, BRASS = '#c8962e', LIGHT = '#f2d27a', BLUE = '#9fd8ff';
export const KEY = 1.18;
/** Llave de cuerda: ojo de mariposa en la mano, caña y paletón. */
const key = (mats?: THREE.MeshToonMaterial[]): THREE.Group => inHand('llave del Relojero', (k) => {
  for (const s of [-1, 1]) { k.add(new THREE.TorusGeometry(0.062, 0.021, 8, 20).scale(1.12, 1, 1).rotateY(PI / 2), BRASS, [0, -0.13, s * 0.068]); k.ball(0.014, LIGHT, [0, -0.13, s * 0.142], [1, 1, 1], 7); } k.cyl(0.024, 0.026, 0.15, BRASS, [0, -0.06, 0], undefined, 10); k.cyl(0.034, 0.034, 0.026, LIGHT, [0, 0.075, 0], undefined, 12); k.cyl(0.03, 0.03, 0.018, '#7a5a1a', [0, 0.1, 0], undefined, 12);
  k.cyl(0.0165, 0.019, 1.02, LIGHT, [0, 0.6, 0], undefined, 10); for (const y of [0.3, 0.72]) k.cyl(0.027, 0.027, 0.03, BRASS, [0, y, 0], undefined, 12); k.cyl(0.028, 0.024, 0.06, BRASS, [0, 1.13, 0], undefined, 12); k.ball(0.026, LIGHT, [0, 1.17, 0], [1, 1, 1], 9);
  for (const [y, l] of [[1.06, 0.16], [0.97, 0.115], [0.88, 0.16]]) { k.box(0.024, 0.052, l, BRASS, [0, y, l / 2], undefined, { top: LIGHT }); k.box(0.028, 0.03, 0.03, LIGHT, [0, y, l]); }
}, mats);
export const clockKey = (): THREE.Group => key();
/** Manecilla de reloj, para el golpe hacia abajo. */
const needle = (): THREE.Group => inHand('aguja del Relojero', (k) => { k.ball(0.034, BRASS, [0, -0.02, 0], [1, 1, 1], 10); k.cyl(0.012, 0.018, 0.9, BRASS, [0, 0.42, 0], undefined, 8); k.add(new THREE.TorusGeometry(0.06, 0.014, 6, 4).rotateY(PI / 2), LIGHT, [0, 0.82, 0]); k.add(new THREE.ConeGeometry(0.034, 0.4, 4).scale(0.5, 1, 1), LIGHT, [0, 1.08, 0]); });

/** La llave en la mano o a la espalda, y la aguja cuando toca. */
export class ClockArms {
  readonly key: THREE.Group; private needle: THREE.Group; private back: THREE.Group; readonly gleam = halo(BLUE, 0.7, 0);
  constructor(m: HumanoidModel) { const B = m.rig.bones; B.handR.add(this.key = key(), this.needle = needle()); this.back = key(); this.back.children[0].rotation.set(0, PI / 2, 2.5, 'ZYX'); this.back.children[0].position.set(0, 0, 0); this.back.position.set(-0.02, 0.12, -0.175); this.back.scale.setScalar(0.72); B.chest.add(this.back); this.gleam.position.y = 1.08; this.key.children[0].add(this.gleam); }
  show(hand: 'llave' | 'aguja' | null, load: number, t: number): void { this.key.visible = hand === 'llave'; this.needle.visible = hand === 'aguja'; this.back.visible = hand === null; this.gleam.material.opacity = load * (0.7 + Math.sin(t * 26) * 0.15); this.gleam.scale.setScalar(0.4 + load * 0.9); this.key.children[0].rotation.y = load ? t * (6 + load * 16) : 0; }
}

/** Porte erguido: una mano atrás y la llave al costado, como un bastón. */
export const CLOCK_IDLE: Partial<Pose> = { sPitch: -0.03, hYaw: -0.06, nYaw: 0.05, lx: 0.075, lz: 0.03, lt: 0.35, rx: -0.085, rz: -0.02, rt: -0.4, Lx: 0.06, Ly: -0.3, Lz: -0.17, Le: 0.9, Rx: -0.13, Ry: -0.4, Rz: 0.1, Re: 0.5, bx: -0.12, by: -0.72, bz: 0.68 };
/** Golpes: horizontal, de abajo arriba y de arriba abajo. Devuelve si deja estela. */
export function clockAttack(a: Pick<Attack, 'type' | 't' | 'dur'>, set: Set, ground: boolean, still: boolean): boolean {
  const u = clamp(a.t / a.dur, 0, 1), as = (type: Attack['type']) => sunnyAttack({ ...a, type }, set, ground, still, 0, 0);
  switch (a.type) {
    case 'key1': return as('sab1'); case 'key2': return as('sab2'); case 'keyUp': return as('sabUp'); case 'needle': as('sabDown'); return false;
    default: { const s = easeOut(clamp((u - 0.14) / 0.34, 0, 1)), an = lerp(2.75, -0.42, s); set({ bx: lerp(-0.12, 0.1, s), by: Math.sin(an), bz: Math.cos(an), Rx: lerp(-0.09, 0.07, s), Ry: lerp(0.42, -0.26, s), Rz: lerp(0.08, 0.42, s), Re: 0.45, hYaw: lerp(-0.35, 0.16, s), sYaw: lerp(-0.28, 0.2, s), nYaw: lerp(0.4, -0.2, s), sPitch: lerp(-0.2, 0.42, s), nPitch: lerp(0.05, -0.22, s), hy: lerp(0.02, -0.24, s), Lx: 0.28, Ly: lerp(-0.1, -0.24, s), Lz: lerp(0.24, -0.26, s), Le: 0.8 }); if (ground && still) set({ lx: 0.13, lz: lerp(-0.05, 0.4, s), ly: Math.sin(s * PI) * 0.07, lt: 0.1, rx: -0.15, rz: -0.32, rt: -0.75, rp: 0.5 * s }); return u > 0.12 && u < 0.7; }
  }
}
export const clockCharge = (c: number, t: number, set: Set, still: boolean): void => { const q = Math.sin(t * 40) * 0.006 * c; set({ hYaw: -0.4, sYaw: -0.3, nYaw: 0.6, sPitch: 0.03, hy: -0.08 - c * 0.04, Rx: -0.02 + q, Ry: -0.12, Rz: 0.3, Re: 0.8, bx: 0.1, by: 0.32, bz: 0.9, Lx: 0.06, Ly: -0.14, Lz: 0.32, Le: 0.8 }); if (still) set({ lx: 0.13, lz: 0.18, rx: -0.14, rz: -0.2, rt: -0.7 }); };
/** De pie sobre el engranaje, en equilibrio. */
export const clockRide = (t: number, set: Set): void => { const w = Math.sin(t * 5) * 0.05; set({ hy: -0.1, hYaw: -0.75, sYaw: 0.2, nYaw: 0.5, sPitch: 0.16, sRoll: w * 0.6, lx: 0.02, lz: 0.17, lt: -0.4, rx: 0.02, rz: -0.17, rt: -0.9, lp: 0, rp: 0, Lx: 0.44, Ly: 0.14 + w, Lz: 0.06, Le: 0.5, Rx: -0.44, Ry: 0.1 - w, Rz: -0.02, Re: 0.5, bx: -0.95, by: 0.25, bz: 0.2 }); };

/** Rueda dentada de latón de más de un metro. */
export const GEAR_R = 0.62;
export function buildGear(): RideModel {
  const g = new THREE.Group(), w = new THREE.Group(), k = new StaticKit(), R = GEAR_R; k.sub(() => { k.add(new THREE.TorusGeometry(R * 0.8, R * 0.13, 8, 34).scale(1, 1, 1.7), BRASS); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; k.box(R * 0.17, R * 0.2, 0.24, i % 2 ? BRASS : LIGHT, [Math.sin(a) * R * 0.97, Math.cos(a) * R * 0.97, 0], [0, 0, -a]); } for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; k.box(R * 0.13, R * 0.62, 0.12, BRASS, [Math.sin(a) * R * 0.45, Math.cos(a) * R * 0.45, 0], [0, 0, -a]); } k.cyl(R * 0.25, R * 0.25, 0.3, LIGHT, [0, 0, 0], [PI / 2, 0, 0], 16); }, [0, 0, 0], [0, PI / 2, 0]);
  const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.5 })), 0.8); m.castShadow = true; w.add(m); w.position.y = R; g.add(w); const h = halo(BLUE, 1.8, 0.45); h.position.y = R; g.add(h); return { g, update(t, v) { w.rotation.x += v * 0.016 / R; h.material.opacity = 0.35 + Math.sin(t * 9) * 0.08; } };
}

/** Esfera de reloj luminosa con dos manecillas. */
export function dial(r: number, c: string, a = 0.9): { g: THREE.Group; long: THREE.Object3D; short: THREE.Object3D; mat: THREE.MeshBasicMaterial } {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), add = (q: THREE.BufferGeometry) => { const m = new THREE.Mesh(q, mat); g.add(m); return m; }; add(new THREE.RingGeometry(r * 0.94, r, 48)); add(new THREE.RingGeometry(r * 0.72, r * 0.735, 40)); for (let i = 0; i < 12; i++) { const an = i * PI / 6, L = i % 3 ? 0.09 : 0.18; const q = new THREE.PlaneGeometry(r * (i % 3 ? 0.025 : 0.05), r * L).translate(0, r * (0.92 - L / 2), 0).rotateZ(an); add(q); } const hand = (l: number, w: number) => { const o = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).translate(0, l * 0.42, 0), mat); o.add(m); g.add(o); return o; }; return { g, long: hand(r * 0.78, r * 0.045), short: hand(r * 0.5, r * 0.07), mat };
}
interface Pop { d: ReturnType<typeof dial>; t: number; T: number; r: number; flat: boolean; back: boolean }
/** Todo lo del tiempo que va suelto por el mundo. */
export class ClockFx {
  private g = new THREE.Group(); private marks: ReturnType<typeof dial>[] = []; private bubble: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private face = dial(1, BLUE, 0.55); private ghost: HumanoidModel; private gm = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.3, depthWrite: false }); private ring = dial(0.7, LIGHT, 0.9); private path: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private trail: THREE.InstancedMesh; private pops: Pop[] = []; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3(); private P = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); private k = 0;
  constructor(scene: THREE.Scene) {
    scene.add(this.g); for (let i = 0; i < 8; i++) { const d = dial(0.34, LIGHT); d.g.visible = false; this.marks.push(d); this.g.add(d.g); }
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 26), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 } }, vertexShader: 'varying vec3 n, v, p; void main(){ p = position; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n, v, p; uniform float t, a; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))); float an = atan(p.x, p.z), tick = smoothstep(0.93, 1.0, cos(an * 12.0)) * smoothstep(0.24, 0.14, abs(p.y)); float w = smoothstep(0.9, 1.0, sin(p.y * 16.0 - t * 1.6)); gl_FragColor = vec4(vec3(0.42, 0.74, 1.0) * (pow(f, 2.2) * 0.85 + 0.05 + tick * 0.6 + w * 0.12 * f), a); }' })); this.bubble.renderOrder = 6; this.face.g.rotation.x = -PI / 2; this.g.add(this.bubble, this.face.g);
    this.ghost = buildHumanoid(LOOKS.relojero, true); this.ghost.group.scale.setScalar(LOOKS.relojero.family.height); this.ghost.group.traverse((o) => { if (o instanceof THREE.Mesh) { if ((o.material as THREE.Material).side === THREE.BackSide) o.visible = false; else o.material = this.gm; o.castShadow = o.receiveShadow = false; } }); applyPose(this.ghost.rig, { ...REST, ...CLOCK_IDLE }); this.g.add(this.ghost.group, this.ring.g);
    this.path = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.g.add(this.path);
    this.trail = new THREE.InstancedMesh(new THREE.RingGeometry(0.34, 0.42, 22).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 60); this.trail.frustumCulled = false; this.g.add(this.trail); for (let i = 0; i < 5; i++) { const d = dial(1, BLUE); d.g.visible = false; this.g.add(d.g); this.pops.push({ d, t: 9, T: 1, r: 1, flat: false, back: false }); } this.hide();
  }
  /** Una esfera que se abre y se desvanece. */
  pop(x: number, y: number, z: number, r: number, T = 0.8, flat = false, back = false, c = BLUE): void { const q = this.pops.reduce((a, b) => (a.t / a.T > b.t / b.T ? a : b)); q.t = 0; q.T = T; q.r = r; q.flat = flat; q.back = back; q.d.mat.color.set(c); q.d.g.position.set(x, y, z); }
  private hide(): void { for (const m of this.marks) m.g.visible = false; this.bubble.visible = this.face.g.visible = this.ghost.group.visible = this.ring.g.visible = this.path.visible = false; this.trail.count = 0; }
  /** Para precalentar: todo a la vista un instante. */
  show(): void { this.g.traverse((o) => { o.visible = true; }); this.trail.count = 1; }
  update(dt: number, t: number, g: Game, cam: THREE.Camera): void {
    const K = g.player.kits.relojero as Clockmaker; this.hide(); K.echoes.slice(0, 8).forEach((e, i) => { const d = this.marks[i], u = clamp(e.t / 0.3, 0, 1); d.g.visible = true; d.g.position.set(e.at.x, e.at.y + 0.2, e.at.z); d.g.quaternion.copy(cam.quaternion); d.g.scale.setScalar(1 + u * 0.8); d.long.rotation.z = u * 6.3; d.short.rotation.z = u * 0.6; });
    const b = K.bubble; this.k = damp(this.k, b ? 1 : 0, b ? 16 : 7, dt); if (b) { this.bubble.position.set(b.pos.x, b.pos.y, b.pos.z); this.face.g.position.set(b.pos.x, b.pos.y - 0.84, b.pos.z); this.bubble.userData.r = b.r; } if (this.k > 0.02) { const r = (this.bubble.userData.r ?? 1) * (0.7 + 0.3 * this.k); this.bubble.visible = this.face.g.visible = true; this.bubble.scale.setScalar(r); this.face.g.scale.setScalar(r * 0.92); this.bubble.material.uniforms.t.value = t; this.bubble.material.uniforms.a.value = this.k * (b && b.life - b.t < 0.7 ? 0.6 + Math.sin(t * 30) * 0.3 : 1); this.face.mat.opacity = 0.4 * this.k; this.face.long.rotation.z = -t * 0.8; this.face.short.rotation.z = -t * 0.1; }
    const m = K.mark; if (m) { this.ghost.group.visible = this.ring.g.visible = this.path.visible = true; this.ghost.group.position.set(m.pos.x, m.pos.y, m.pos.z); this.ghost.group.rotation.y = m.yaw; this.gm.opacity = 0.38 + Math.sin(t * 6) * 0.07; this.ring.g.position.set(m.pos.x, m.pos.y + 2.5, m.pos.z); this.ring.g.quaternion.copy(cam.quaternion); this.ring.g.scale.setScalar(0.55); this.ring.long.rotation.z = (m.t % 1) * PI * 2; this.ring.short.rotation.z = m.t * 1.26; const c = g.player.center; this.line(m.pos.x, m.pos.y + 0.9, m.pos.z, c.x, c.y, c.z, 0.16); }
    if (K.rewind) { const r = K.rewind; this.path.visible = true; this.line(r.from.x, r.from.y, r.from.z, r.to.x, r.to.y, r.to.z, r.t * 0.9); }
    K.wake.slice(-60).forEach((w, i) => { const k = Math.min(1, w.t / 0.8); this.M.compose(this.P.set(w.x, w.y, w.z), this.Q.setFromAxisAngle(this.up, i), this.S.setScalar(0.6 + k * 0.9)); this.trail.setMatrixAt(i, this.M); }); this.trail.count = Math.min(60, K.wake.length); this.trail.instanceMatrix.needsUpdate = true;
    for (const q of this.pops) { q.t += dt; const u = q.t / q.T, d = q.d; d.g.visible = u < 1; if (u >= 1) continue; const e = easeOut(u); d.g.scale.setScalar(q.r * (0.25 + 0.75 * e)); if (q.flat) d.g.rotation.set(-PI / 2, 0, 0); else d.g.quaternion.copy(cam.quaternion); d.mat.opacity = (1 - u) * 0.9; d.long.rotation.z = (q.back ? 1 : -1) * e * 12; d.short.rotation.z = (q.back ? 1 : -1) * e * 1.6; }
  }
  private line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, a: number): void { const L = Math.hypot(bx - ax, by - ay, bz - az); this.path.position.set(ax, ay, az); this.path.lookAt(bx, by, bz); this.path.scale.set(1, 1, Math.max(0.01, L)); this.path.material.opacity = a; }
}
