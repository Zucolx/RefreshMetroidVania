// Sunny: su espada, su carabina, el cañón de mano, el loro de alas arcoíris y
// las posturas de cada arma. Las usan la jugable y la capitana a la que hay que vencer.
import * as THREE from 'three';
import { clamp, dampAngle, easeOut, lerp, smooth, type V3 } from '../core/math.ts';
import { LOOKS } from '../data/looks.ts';
import type { SunnyBoss } from '../sim/enemies/captain.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import type { Attack } from '../sim/kits/kit.ts';
import { EnemyView } from './enemy-base.ts';
import { horn, piece } from './forge-view.ts';
import { inHand } from './harbor-view.ts';
import type { Mood } from './head.ts';
import { buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { stride } from './player-view.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';
import { halo } from './props-view.ts';
import { Trail } from './trail.ts';
import { StaticKit } from './static-kit.ts';

type Set = (o: Partial<Pose>) => void; type V = [number, number, number];
const RAINBOW = ['#ff4a4a', '#ff9a2a', '#ffe14a', '#4ad04a', '#3a8aff', '#a85aff'], PI = Math.PI, GOLD = '#c9a227';
export const CUTLASS = 1.12;

/** Hoja ancha, algo curva y de punta recortada; cazoleta dorada y guardamano hasta el pomo. */
const cutlass = (mats?: THREE.MeshToonMaterial[]): THREE.Group => inHand('espada de Sunny', (k) => {
  k.cyl(0.017, 0.02, 0.17, '#3a2418', [0, 0, 0], undefined, 8); for (let i = 0; i < 4; i++) k.cyl(0.0205, 0.0205, 0.008, '#8a6a3a', [0, -0.05 + i * 0.034, 0], [0.25, 0, 0], 8); k.ball(0.026, '#d8b84a', [0, -0.1, 0], [1, 1, 1], 9);
  k.add(new THREE.SphereGeometry(0.082, 16, 8, 0, PI * 2, 0, 1.35).scale(0.82, 0.55, 1), GOLD, [0, 0.055, 0.012], undefined, { top: '#e8cc6a' }); k.box(0.02, 0.022, 0.2, GOLD, [0, 0.093, 0]); k.add(new THREE.TorusGeometry(0.092, 0.011, 6, 16, PI).rotateY(PI / 2), GOLD, [0, 0, 0.022], [PI / 2 + 0.05, 0, 0]);
  const L = 0.98, N = 16, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) { const u = i / N, z = -u * u * 0.1, clip = u > 0.88 ? (u - 0.88) / 0.12 : 0, back = -0.03 * (1 + u * 0.3) + clip * 0.03, edge = 0.036 * (1 + u * 0.75) - clip ** 2 * 0.035, y = 0.1 + u * L; pos.push(0, y, z + edge, 0.0085, y, z + back * 0.2, 0.006, y, z + back, -0.006, y, z + back, -0.0085, y, z + back * 0.2); }
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const a = i * 5 + j, b = i * 5 + (j + 1) % 5; idx.push(a, b, a + 5, b, b + 5, a + 5); } idx.push(N * 5, N * 5 + 1, N * 5 + 2, N * 5, N * 5 + 2, N * 5 + 3, N * 5, N * 5 + 3, N * 5 + 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); k.add(q, '#e8eef8'); for (const s of [1, -1]) k.box(0.0025, 0.62, 0.009, '#a8b4c8', [s * 0.0085, 0.46, -0.022]);
}, mats);
const carbine = (mats?: THREE.MeshToonMaterial[]): THREE.Group => inHand('carabina de Sunny', (k) => {
  k.box(0.046, 0.3, 0.075, '#6a4424', [0, -0.15, -0.035], [-0.22, 0, 0], { top: '#8a5c34' }); k.box(0.05, 0.03, 0.12, GOLD, [0, -0.3, -0.07], [-0.22, 0, 0]); k.box(0.044, 0.52, 0.06, '#7a5230', [0, 0.2, 0], undefined, { top: '#94683e' });
  k.cyl(0.02, 0.023, 0.84, '#3a3a44', [0, 0.44, 0.042], undefined, 10); k.cyl(0.029, 0.021, 0.07, GOLD, [0, 0.86, 0.042], undefined, 11); for (const y of [0.18, 0.42]) k.box(0.053, 0.03, 0.09, GOLD, [0, y, 0.012]); k.box(0.02, 0.06, 0.03, '#4a4c58', [0.03, 0.05, 0.05], [0.5, 0, 0]); k.box(0.014, 0.03, 0.05, '#4a4c58', [0.03, 0.02, 0.07]); k.add(new THREE.TorusGeometry(0.03, 0.006, 5, 12).rotateY(PI / 2), GOLD, [0, 0.03, -0.05]);
  // Una pluma del loro atada a la garganta de la culata
  k.add(new THREE.SphereGeometry(1, 7, 5).scale(0.006, 0.07, 0.016), '#3ab84a', [0.03, -0.06, -0.04], [0.3, 0, 0.5]);
}, mats);
const handCannon = (mats?: THREE.MeshToonMaterial[]): THREE.Group => inHand('cañón de mano', (k) => {
  k.cyl(0.075, 0.09, 0.5, '#2a2a32', [0, 0.2, 0], undefined, 16, { top: '#4a4c58' }); k.ball(0.09, '#2a2a32', [0, -0.05, 0], [1, 0.9, 1], 14); k.cyl(0.098, 0.088, 0.09, '#34363f', [0, 0.47, 0], undefined, 16); k.cyl(0.055, 0.055, 0.02, '#0c0c10', [0, 0.512, 0], undefined, 14); for (const y of [0.06, 0.3]) k.cyl(0.093, 0.093, 0.03, GOLD, [0, y, 0], undefined, 16);
  k.cyl(0.02, 0.024, 0.13, '#5a3a24', [0, -0.17, 0], undefined, 8); k.cyl(0.016, 0.016, 0.2, '#5a3a24', [0, 0.24, -0.13], [0, 0, PI / 2], 8); for (const s of [1, -1]) k.box(0.014, 0.03, 0.09, GOLD, [s * 0.05, 0.24, -0.095]); k.cyl(0.004, 0.004, 0.06, '#e8dcc0', [0.03, -0.06, 0.09], [0.6, 0, 0.3], 5); k.ball(0.011, '#ff8a3a', [0.022, -0.035, 0.115], [1, 1, 1], 6);
}, mats);

/** Las tres armas en sus manos, y la que no usa colgada: carabina a la espalda, espada en la vaina. */
export class SunnyArms {
  readonly sword: THREE.Group; readonly gun: THREE.Group; readonly cannon: THREE.Group; private back: THREE.Group; private hip: THREE.Group; private sheath: THREE.Mesh;
  constructor(m: HumanoidModel, mats?: THREE.MeshToonMaterial[]) {
    const B = m.rig.bones; B.handR.add(this.sword = cutlass(mats), this.gun = carbine(mats), this.cannon = handCannon(mats));
    this.back = carbine(mats); this.back.position.set(0.05, 0.06, -0.165); this.back.rotation.set(0, 0, 0); this.back.children[0].rotation.set(0, PI / 2, -0.62, 'ZYX'); this.back.children[0].position.set(0, 0, 0); this.back.scale.setScalar(0.9); B.chest.add(this.back);
    this.hip = cutlass(mats); this.hip.children[0].rotation.set(0, 0, 0); this.hip.children[0].position.set(0, 0, 0); this.hip.position.set(-0.165, 0.05, 0.06); this.hip.rotation.set(-2.25, 0, -0.12); this.hip.scale.setScalar(0.8); this.hip.children[0].scale.y = 0.9; B.hips.add(this.hip);
    this.sheath = piece('vaina de Sunny', B.hips, mats ?? [], (k) => { k.box(0.028, 0.92, 0.1, '#2a1a12', [0, 0.56, -0.012], undefined, { top: '#4a3020' }); for (const y of [0.16, 0.6]) k.box(0.032, 0.03, 0.1, GOLD, [0, y, 0]); k.box(0.034, 0.05, 0.104, GOLD, [0, 1.02, -0.012]); }, [-0.165, 0.05, 0.06], 0.6) as unknown as THREE.Mesh; this.sheath.rotation.copy(this.hip.rotation); this.sheath.scale.copy(this.hip.scale);
  }
  /** `hands`: qué lleva en la mano; `kick`: retroceso (0…1). */
  show(hands: 'espada' | 'carabina' | 'cañón' | null, gunner: boolean, kick = 0): void {
    this.sword.visible = hands === 'espada'; this.gun.visible = hands === 'carabina'; this.cannon.visible = hands === 'cañón'; this.back.visible = !gunner || hands === null; this.hip.visible = gunner || hands === null; this.gun.children[0].position.z = 0.02 - kick * 0.1; this.cannon.children[0].position.z = 0.02 - kick * 0.16;
  }
  /** Boca del arma en el mundo. */
  muzzle(out: THREE.Vector3): THREE.Vector3 { const g = this.cannon.visible ? this.cannon : this.gun; g.updateWorldMatrix(true, true); return g.children[0].localToWorld(out.set(0, this.cannon.visible ? 0.55 : 0.92, 0.03)); }
}

/** Loro verde con las alas arcoíris: vuela, se posa o la lleva colgada. */
export class RainbowParrot {
  readonly g = new THREE.Group(); private body = new THREE.Group(); private wings: THREE.Object3D[]; private head: THREE.Object3D; private tail: THREE.Object3D; private yaw = 0; readonly mats: THREE.MeshToonMaterial[] = [];
  constructor(scale = 1.5) {
    const ball = (x: number, y: number, z: number, n = 14) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(x, y, z), P = (key: string, to: THREE.Object3D, f: (k: StaticKit) => void, p: V = [0, 0, 0]) => piece('loro arcoíris ' + key, to, this.mats, f, p, 0.5); this.g.add(this.body);
    P('cuerpo', this.body, (k) => { k.add(ball(0.085, 0.082, 0.16, 18), '#3ab84a', [0, 0, 0], undefined, { top: '#6ad87a' }); k.add(ball(0.066, 0.055, 0.12), '#c8f08a', [0, -0.035, 0.03]); for (const s of [-1, 1]) for (const q of [-1, 0, 1]) k.add(horn([[s * 0.035, -0.075, -0.01], [s * 0.035 + q * 0.014, -0.11, 0.02], [s * 0.035 + q * 0.016, -0.135, 0.0]], 0.011, 0.004, 5, 5), '#8a7a6a'); });
    this.head = P('cabeza', this.body, (k) => { k.add(ball(0.078, 0.076, 0.082, 18), '#3ab84a', [0, 0, 0], undefined, { top: '#6ad87a' }); for (const s of [-1, 1]) { k.add(ball(0.018, 0.031, 0.031, 10), '#ffffff', [s * 0.062, 0.008, 0.03]); k.add(ball(0.009, 0.015, 0.015, 8), '#1a1420', [s * 0.0755, 0.01, 0.036]); } k.add(horn([[0, 0.012, 0.065], [0, 0.012, 0.12], [0, -0.042, 0.128]], 0.032, 0.006, 9, 8), '#f0d060', [0, 0, 0], undefined, { top: '#fff0a0' }); RAINBOW.slice(0, 4).forEach((c, i) => k.add(horn([[0, 0.06, 0.02 - i * 0.02], [(i - 1.5) * 0.014, 0.12 - i * 0.008, -0.01 - i * 0.026], [(i - 1.5) * 0.026, 0.14 - i * 0.018, 0.0 - i * 0.034]], 0.016, 0.004, 6, 5), c)); }, [0, 0.075, 0.15]);
    this.wings = [1, -1].map((s) => P('ala ' + s, this.body, (k) => { k.add(ball(0.1, 0.018, 0.062, 12), '#3ab84a', [s * 0.08, 0, 0.01], undefined, { top: '#6ad87a' }); RAINBOW.forEach((c, i) => { const a = 0.1 + i * 0.24, l = 0.24 - i * 0.02; k.add(ball(l * 0.56, 0.007, 0.027, 9), c, [s * (0.14 - i * 0.012 + Math.cos(a) * l * 0.5), -0.004 - i * 0.002, 0.005 - Math.sin(a) * l * 0.55 - i * 0.008], [0, s * a, 0]); }); }, [s * 0.07, 0.04, 0.02]));
    this.tail = P('cola', this.body, (k) => { for (let i = 0; i < 5; i++) k.add(ball(0.016, 0.008, 0.13 - Math.abs(i - 2) * 0.015, 7), RAINBOW[i + (i > 2 ? 1 : 0)], [(i - 2) * 0.022, 0, -0.12], [0, (i - 2) * -0.12, 0]); }, [0, 0.0, -0.12]); this.g.scale.setScalar(scale); this.g.visible = false;
  }
  /** `mode`: volando, llevándola colgada o posado. */
  update(dt: number, t: number, at: V3, yaw: number, mode: 'vuela' | 'cuelga' | 'posado', climb = 0): void {
    this.g.visible = true; this.g.position.set(at.x, at.y, at.z); this.yaw = dt > 0 ? dampAngle(this.yaw, yaw, 14, dt) : yaw; const f = mode === 'cuelga' ? 21 : 26, w = Math.sin(t * f); this.g.rotation.set(0, this.yaw, 0);
    this.body.rotation.set(mode === 'posado' ? -0.75 : clamp(-climb * 0.05, -0.7, 0.7) - (mode === 'cuelga' ? 0.35 : 0), 0, 0, 'YXZ'); this.body.position.y = mode === 'posado' ? 0.02 : -w * 0.03; this.head.rotation.set(mode === 'posado' ? 0.7 + Math.sin(t * 1.7) * 0.08 : 0.2, mode === 'posado' ? Math.sin(t * 0.9) * 0.6 : 0, 0); this.tail.rotation.x = mode === 'posado' ? 0.35 : 0.15 + w * 0.08;
    this.wings.forEach((o, i) => { const s = i ? -1 : 1; if (mode === 'posado') o.rotation.set(0, s * 1.25, s * -0.9); else o.rotation.set(0.1, 0, s * (0.2 + w * 0.85)); });
  }
  hide(): void { this.g.visible = false; }
}

/** Con el pecho girado `t` hacia su derecha, apoyar el arma larga y sujetarla con las dos manos hacia el frente. */
export function aimLong(elev: number, low = 0, kick = 0): Partial<Pose> {
  const T = 0.8, c = Math.cos(T), s = Math.sin(T), e = Math.cos(elev), u = Math.sin(elev), g = 0.07 - kick * 0.07;
  return { hYaw: -0.45, sYaw: -0.35, nYaw: 0.72, sPitch: 0.05 - elev * 0.25, nPitch: 0.06 - elev * 0.35, Rx: 0.03 + s * g * e, Ry: -0.1 - low + u * g, Rz: 0.12 + c * g * e, Re: 0.75, bx: s * e, by: u, bz: c * e, Lx: 0.03 + s * (g + 0.37) * e - 0.34 + 0.02, Ly: -0.12 - low + u * (g + 0.37), Lz: 0.12 + c * (g + 0.37) * e, Le: 0.4 };
}
const FWD: Partial<Pose> = { lx: 0.15, lz: 0.24, lt: 0.12, rx: -0.17, rz: -0.26, rt: -0.75 };

/** Gestos de ataque. Devuelve si deja estela. */
export function sunnyAttack(a: Pick<Attack, 'type' | 't' | 'dur'>, set: Set, ground: boolean, still: boolean, elev: number, kick: number): boolean {
  const u = clamp(a.t / a.dur, 0, 1), s = easeOut(clamp((u - 0.08) / 0.42, 0, 1)), step = ground && still;
  const chop = (q: number) => { const an = lerp(1.15, -1.0, q); set({ bx: lerp(-0.75, 0.75, q) * 0.8, by: Math.sin(an), bz: 0.35 + Math.cos(an) * 0.65, Rx: lerp(-0.16, 0.22, q), Ry: lerp(0.32, -0.28, q), Rz: lerp(0.06, 0.36, q), Re: 0.6, hYaw: lerp(-0.45, 0.35, q), sYaw: lerp(-0.45, 0.4, q), sRoll: lerp(-0.12, 0.12, q), nYaw: lerp(0.6, -0.45, q), sPitch: lerp(-0.08, 0.28, q), hy: -0.1, Lx: 0.27, Ly: -0.22, Lz: lerp(0.24, -0.24, q), Le: 0.8 }); };
  const rip = (q: number) => { const an = lerp(-0.95, 1.2, q); set({ bx: lerp(0.85, -0.7, q) * 0.8, by: Math.sin(an), bz: 0.35 + Math.cos(an) * 0.65, Rx: lerp(0.26, -0.14, q), Ry: lerp(-0.32, 0.26, q), Rz: lerp(0.22, 0.32, q), Re: 0.6, hYaw: lerp(0.4, -0.35, q), sYaw: lerp(0.45, -0.4, q), sRoll: lerp(0.12, -0.1, q), nYaw: lerp(-0.5, 0.45, q), sPitch: lerp(0.24, 0.02, q), hy: lerp(-0.18, -0.06, q), Lx: 0.27, Ly: -0.24, Lz: lerp(-0.22, 0.2, q), Le: 0.8 }); };
  switch (a.type) {
    case 'sab1': chop(s); if (step) set({ lx: 0.14, lz: lerp(-0.1, 0.32, s), ly: Math.sin(s * PI) * 0.06, lt: 0.1, rx: -0.16, rz: -0.24, rt: -0.7, rp: 0.4 * s }); return u > 0.06 && u < 0.72;
    case 'sab2': rip(s); if (step) set({ rx: -0.14, rz: lerp(-0.16, 0.32, s), ry: Math.sin(s * PI) * 0.06, rt: -0.1, lx: 0.16, lz: -0.24, lt: 0.7, lp: 0.4 * s }); return u > 0.06 && u < 0.72;
    case 'cross': { const h = u < 0.5 ? u * 2 : u * 2 - 1, q = easeOut(clamp((h - 0.06) / 0.5, 0, 1)); if (u < 0.5) chop(q); else rip(q); if (step) set({ ...FWD, hy: -0.18, lz: 0.4, rz: -0.36, rp: 0.5 }); return h > 0.04 && h < 0.86; }
    case 'lunge': { const e = easeOut(clamp(u / 0.3, 0, 1)) * (1 - 0.7 * smooth(clamp((u - 0.62) / 0.38, 0, 1))), T = 0.7 + 0.3 * e; set({ hy: -0.12 - 0.12 * e, hz: 0.08 * e, hYaw: 0.55 + 0.2 * e, sYaw: 0.15 + 0.15 * e, nYaw: -0.65 - 0.25 * e, sPitch: 0.1 + 0.14 * e, Rx: -Math.sin(T) * lerp(0.12, 0.47, e), Ry: 0.0, Rz: Math.cos(T) * lerp(0.12, 0.47, e), Re: 0.5, bx: -Math.sin(T), by: 0.02, bz: Math.cos(T), Lx: 0.22, Ly: lerp(0.1, -0.05, e), Lz: lerp(-0.2, -0.38, e), Le: 0.4 }); if (ground) set({ lx: 0.09, lz: lerp(-0.24, -0.46, e), lt: 0.9, lp: 0.6 * e, rx: -0.04, rz: lerp(0.18, 0.56, e), rt: -0.4 }); else set({ lx: 0.06, ly: 0.18, lz: -0.46, lp: 1.2, rx: -0.06, ry: 0.34, rz: 0.2, rp: 0.5 }); return u < 0.7; }
    case 'sabUp': { const an = lerp(-0.7, 1.9, s); set({ bx: -0.1, by: Math.sin(an), bz: Math.cos(an), Rx: 0.02, Ry: lerp(-0.38, 0.42, s), Rz: 0.12 + Math.cos(an * 0.8) * 0.3, Re: 0.4, hy: lerp(-0.26, 0.04, s), sPitch: lerp(0.4, -0.22, s), nPitch: lerp(-0.1, -0.35, s), hYaw: -0.2, Lx: 0.24, Ly: -0.26, Lz: -0.2 }); if (step) set({ ...FWD, rp: 0.5 * s }); return u < 0.75; }
    case 'sabDown': set({ bx: 0, by: -1, bz: 0.06, Rx: 0.12, Ry: -0.18, Rz: 0.3, Lx: 0.36, Ly: 0.14, Lz: -0.06, Le: 0.8, Re: 0.9, sPitch: 0.3, nPitch: 0.35, lx: 0.12, ly: 0.44, lz: 0.02, lp: 0.7, rx: -0.12, ry: 0.32, rz: -0.16, rp: 1 }); return true;
    case 'shot': { const k = 1 - clamp(u / 0.35, 0, 1); set(aimLong(elev, 0, k)); set({ sPitch: 0.05 - k * 0.12 }); if (step) set({ ...FWD, hy: -0.09 }); return false; }
    case 'shotDown': set({ hYaw: 0, sYaw: 0, nYaw: 0, sPitch: 0.32, nPitch: 0.4, Rx: 0.12, Ry: -0.2 + (1 - u) * 0.08, Rz: 0.24, Re: 0.8, bx: 0, by: -1, bz: 0.1, Lx: -0.12, Ly: -0.4, Lz: 0.26, Le: 0.7, lx: 0.14, ly: 0.4, lz: -0.1, lp: 0.9, rx: -0.14, ry: 0.32, rz: -0.24, rp: 1.1 }); return false;
    case 'cannon': set(aimLong(elev, 0.14, kick)); set({ sPitch: -0.04 - kick * 0.22, hy: -0.16 }); if (ground) set({ lx: 0.17, lz: 0.32, lt: 0.2, rx: -0.19, rz: -0.36, rt: -0.8, rp: 0.3 }); return false;
    case 'draw': { const q = Math.sin(u * PI); set({ hYaw: -0.25 * q, sYaw: -0.3 * q, nYaw: 0.4 * q, Rx: lerp(-0.09, -0.16, q), Ry: lerp(-0.3, -0.12, q), Rz: lerp(0.18, -0.12, q), Re: 0.9 }); return false; }
  }
  return false;
}
/** Con el arma cargando. */
export function sunnyCharge(c: number, gun: boolean, t: number, elev: number, set: Set, still: boolean): void {
  const q = Math.sin(t * 44) * 0.006 * c; if (gun) { set(aimLong(elev, 0.14)); set({ hy: -0.12 - c * 0.04, hx: q }); } else set({ hYaw: -0.55, sYaw: -0.45, nYaw: 0.85, sPitch: 0.1, hy: -0.13, Rx: -0.2 + q, Ry: 0.16, Rz: -0.14, Re: 0.8, bx: -0.35, by: 0.5, bz: -0.8, Lx: 0.02, Ly: -0.16, Lz: 0.38, Le: 0.6 }); if (still) set(FWD);
}

const PALE: Partial<Pose> = { hx: 0.02, hRoll: 0.04, hYaw: -0.2, sPitch: 0.06, nYaw: 0.15, lx: 0.14, lz: 0.16, lt: 0.15, rx: -0.16, rz: -0.18, rt: -0.7, hy: -0.09, Lx: 0.24, Ly: -0.16, Lz: 0.16, Le: 0.9, Rx: -0.06, Ry: -0.2, Rz: 0.24, Re: 0.7, bx: -0.15, by: 0.55, bz: 0.8 };
/** La capitana, como rival: mismo cuerpo y mismas armas que la jugable. */
export class CaptainView extends EnemyView {
  private m: HumanoidModel; private pose: Pose = { ...REST }; private arms: SunnyArms; private trail: Trail | null = null; private bird = new RainbowParrot(1.7); private base = new THREE.Vector3(); private tip = new THREE.Vector3(); private gleam = halo('#ffd84a', 0.9, 0); private scene: THREE.Object3D | null = null;
  constructor(e: Enemy) { super(e); const L = LOOKS.sunny; this.m = buildHumanoid(L); this.m.group.scale.setScalar(L.family.height); this.body.add(this.m.group); this.mats.push(...this.m.materials); this.arms = new SunnyArms(this.m, this.mats); this.arms.show('espada', false); this.gleam.position.set(0, CUTLASS, 0); this.arms.sword.children[0].add(this.gleam); }
  animate(dt: number): void {
    const e = this.e as SunnyBoss, t = this.t, T: Pose = { ...REST }, set = (o: Partial<Pose>) => Object.assign(T, o), sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), vx = e.vel.x * cos - e.vel.z * sin, vz = e.vel.x * sin + e.vel.z * cos, sp = e.speed, gun = e.mode === 'carabina', st = e.state; let rate = 18, slash = false, mood: Mood = 'fierce', pitch = 0;
    set(PALE); T.hy! += Math.sin(t * 4) * 0.012; if (gun) set({ ...aimLong(0, 0.1), hy: -0.08 });
    if (!e.onGround) { set(e.vel.y > 1 ? { hy: 0.04, lx: 0.1, ly: 0.34, lz: 0.22, lp: 0.3, rx: -0.1, ry: 0.12, rz: -0.2, rp: 1 } : { hy: 0, lx: 0.12, ly: 0.16, lz: 0.1, rx: -0.12, ry: 0.22, rz: -0.14, rp: 0.6 }); if (!gun) set({ Lx: 0.38, Ly: 0.12, Lz: 0.06 }); rate = 14; } else if (sp > 1.2 && st !== 'thrust' && st !== 'roll') { stride(this.phase * 1.15, vx / sp, vz / sp, Math.min(0.4, 0.14 + sp * 0.03), 0.12, 0.09, T); T.hy = -0.1 + Math.abs(Math.sin(this.phase * 1.15)) * 0.03; T.sPitch! += clamp(vz * 0.022, -0.12, 0.24); }
    if (st === 'guard') { set({ hy: -0.15, hYaw: -0.3, sYaw: -0.1, nYaw: 0.35, sPitch: 0.1, Rx: 0.14, Ry: 0.02 + Math.sin(t * 26) * 0.003, Rz: 0.32, Re: 0.8, bx: 0.8, by: 0.6, bz: 0.15, Lx: 0.26, Ly: -0.1, Lz: 0.14, Le: 0.9 }); rate = 26; }
    if (st === 'thrustWarn') { set({ hy: -0.2, hYaw: -0.75, sYaw: -0.5, nYaw: 1.1, sPitch: 0.16, Rx: -0.22 + Math.sin(t * 50) * 0.005, Ry: -0.04, Rz: -0.2, Re: 0.9, bx: 0.8, by: 0.02, bz: 0.6, Lx: 0.0, Ly: -0.08, Lz: 0.42, Le: 0.4, lx: 0.14, lz: 0.34, rx: -0.18, rz: -0.34, rt: -0.8 }); rate = 22; }
    if (st === 'cannonWarn') { sunnyCharge(e.load, true, t, 0.05, set, true); rate = 20; } else if (st === 'cross' && e.load > 0) { sunnyCharge(e.load, false, t, 0, set, true); rate = 22; } else if (e.atk) { slash = sunnyAttack({ ...e.atk, t: Math.max(0, e.atk.t) }, set, e.onGround, true, e.elev, e.kick); rate = e.atk.t < 0 ? 22 : 60; if (e.atk.t < 0) slash = false; }
    if (st === 'tired') { const b = Math.sin(t * 7); set({ hy: -0.16 + b * 0.012, hYaw: 0, sYaw: 0, nYaw: 0, sPitch: 0.62 + b * 0.04, nPitch: -0.12, lx: 0.15, lz: 0.08, rx: -0.15, rz: -0.06, rt: -0.4, Lx: 0.06, Ly: -0.38, Lz: 0.22, Le: 0.8, Rx: -0.06, Ry: -0.38, Rz: 0.24, Re: 0.8, bx: -0.1, by: -0.8, bz: 0.5 }); mood = 'pain'; rate = 10; }
    if (st === 'yield') { const b = Math.sin(t * 3); set({ hy: -0.44, hYaw: 0, sYaw: 0, nYaw: 0, sPitch: 0.24 + b * 0.02, nPitch: -0.16, lx: 0.15, lz: 0.3, lt: 0.2, rx: -0.12, rz: -0.34, ry: 0.03, rp: 1.15, Lx: 0.08, Ly: -0.22, Lz: 0.3, Le: 0.8, Rx: -0.14, Ry: -0.36, Rz: 0.18, Re: 0.6, bx: 0, by: -1, bz: 0.15 }); mood = 'normal'; rate = 8; }
    if (e.stun > 0) { set({ sPitch: -0.25, nPitch: 0.35, Lx: 0.3, Ly: -0.05, Lz: 0.18, Rx: -0.32, Ry: -0.05, Rz: 0.14 }); mood = 'pain'; rate = 30; }
    if (e.roll !== null) { set({ hy: -0.34, sPitch: 0.9, nPitch: 0.5, lx: 0.1, ly: 0.3, lz: 0.16, rx: -0.1, ry: 0.34, rz: 0.06, Lx: 0.06, Ly: -0.2, Lz: 0.3, Rx: -0.06, Ry: -0.2, Rz: 0.3 }); rate = 40; pitch = e.roll * PI * 2; }
    const f = 1 - Math.exp(-rate * dt); for (const k of KEYS) this.pose[k] += (T[k] - this.pose[k]) * f; this.m.tilt.position.y = pitch ? 0.6 : 0; this.m.rig.root.position.y = pitch ? -0.6 : 0; this.m.tilt.rotation.x = pitch; applyPose(this.m.rig, this.pose); this.m.expression(mood); this.m.blink(t % 3.4 < 0.12 ? 1 : 0);
    this.arms.show(st === 'cannonWarn' || st === 'recoil' ? 'cañón' : gun ? 'carabina' : 'espada', gun, e.kick); const lit = st === 'guard' ? 0.5 + Math.sin(t * 18) * 0.2 : st === 'thrustWarn' ? 0.9 : e.load > 0 && !gun ? 0.7 * e.load : 0; this.gleam.material.opacity = lit; this.gleam.scale.setScalar(0.5 + lit);
    // Lo que va suelto por el mundo: la estela y el loro
    if (!this.scene && this.group.parent) { this.scene = this.group.parent; this.trail = new Trail(this.scene as THREE.Scene); this.scene.add(this.bird.g); } if (this.trail) { const b = this.arms.sword.children[0]; b.updateWorldMatrix(true, false); b.localToWorld(this.base.set(0, 0.3, 0)); b.localToWorld(this.tip.set(0, CUTLASS, 0)); this.trail.update(dt, this.base, this.tip, (slash || st === 'thrust') && !gun && !e.dead, st === 'thrust' ? '#ff9a5a' : '#ffe9c8'); }
    if (e.bird && !e.dead) this.bird.update(dt, t, e.bird.pos, Math.atan2(e.bird.vel.x, e.bird.vel.z), 'vuela', e.bird.vel.y); else this.bird.hide();
  }
}
/** Cuando aún es una vecina: baja de la cofa colgada del loro. */
export class ArrivingSunny {
  private arms: SunnyArms; private bird = new RainbowParrot(1.7); private m: HumanoidModel; private added = false;
  constructor(m: HumanoidModel) { this.m = m; this.arms = new SunnyArms(m); this.arms.show('espada', false); }
  /** `w`: segundos desde que saltó. Devuelve lo que aún le falta por bajar. */
  update(dt: number, t: number, w: number, at: V3, yaw: number, pose: Pose): number {
    const k = clamp(1 - w / 1.5, 0, 1), y = k * 15; if (!this.added && this.m.group.parent) { this.added = true; this.m.group.parent.add(this.bird.g); } if (!this.m.group.visible) { this.bird.hide(); return y; }
    if (k > 0) { const q = Math.sin(t * 3) * 0.05; Object.assign(pose, { hy: 0, sPitch: -0.04, nPitch: 0.1, Lx: -0.05, Ly: 0.47, Lz: 0.03, Le: 0.3, Rx: -0.28, Ry: -0.2, Rz: 0.06, bx: -0.6, by: -0.4, bz: 0.5, lx: 0.08, ly: 0.12 + q, lz: -0.06, lp: 0.7, rx: -0.09, ry: 0.26 - q, rz: 0, rp: 0.8 }); applyPose(this.m.rig, pose); const h = this.m.rig.bones.handL.getWorldPosition(new THREE.Vector3()); this.bird.update(dt, t, { x: h.x, y: h.y + 0.16, z: h.z }, yaw, 'cuelga', -3); }
    else { const f = Math.min(1, (w - 1.5) / 2), a = yaw + 0.7; if (f < 1) this.bird.update(dt, t, { x: at.x + Math.sin(a) * f * 8, y: at.y + 2.3 + f * f * 9, z: at.z + Math.cos(a) * f * 8 }, a, 'vuela', 4); else this.bird.hide(); } return y;
  }
}
