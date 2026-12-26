// El Titiritero, medio araña: cuatro brazos de quitina bajo la levita, cuatro
// ojillos carmesí en la frente, la cruceta rota al cuello y toda su seda
// (hilos que atan, latigazos, telares, capullos, el ancla y la vela).
import * as THREE from 'three';
import { clamp, damp, easeOut, lerp, type V3 } from '../core/math.ts';
import { CONFIG as C } from '../data/config.ts';
import type { Game } from '../sim/game.ts';
import type { Attack } from '../sim/kits/kit.ts';
import type { Puppeteer } from '../sim/kits/puppeteer.ts';
import { horn, piece } from './forge-view.ts';
import type { HumanoidModel } from './humanoid.ts';
import { REST, type Pose } from './pose.ts';
import { halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

type Set = (o: Partial<Pose>) => void; type P3 = { x: number; y: number; z: number };
const PI = Math.PI, SILK = new THREE.Color('#f2f4fa'), BLOOD = new THREE.Color('#ff3a5e'), WHITE = new THREE.Color('#ffffff');

/** Hebras de seda: segmentos finos en una sola malla. */
export class Threads {
  readonly mesh: THREE.InstancedMesh; private n = 0; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3(); private A = new THREE.Vector3(); private B = new THREE.Vector3(); private D = new THREE.Vector3(); private max: number;
  constructor(max = 900) { this.max = max; this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false }), max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.setColorAt(0, WHITE); }
  begin(): void { this.n = 0; }
  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, c = SILK): void { if (this.n >= this.max) return; this.A.set(ax, ay, az); this.D.set(bx - ax, by - ay, bz - az); const l = this.D.length(); if (l < 1e-4) return; this.Q.setFromUnitVectors(UP, this.D.divideScalar(l)); this.M.compose(this.A, this.Q, this.S.set(r, l, r)); this.mesh.setMatrixAt(this.n, this.M); this.mesh.setColorAt(this.n++, c); }
  /** Hilo con comba: `sag` cae hacia el suelo. */
  line(a: P3, b: P3, sag: number, r: number, c = SILK, n = 6): void { let px = a.x, py = a.y, pz = a.z; for (let i = 1; i <= n; i++) { const u = i / n, q = sag * 4 * u * (1 - u), x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u) - q, z = lerp(a.z, b.z, u); this.seg(px, py, pz, x, y, z, r, c); px = x; py = y; pz = z; } }
  ring(x: number, y: number, z: number, r: number, w: number, c = SILK, tilt = 0, n = 12): void { let px = 0, py = 0, pz = 0; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, qx = x + Math.sin(a) * r, qz = z + Math.cos(a) * r, qy = y + Math.sin(a) * tilt * r; if (i) this.seg(px, py, pz, qx, qy, qz, w, c); px = qx; py = qy; pz = qz; } }
  /** Tela de araña redonda, tendida o de pie (`u` y `v`: sus dos ejes). */
  web(o: P3, r: number, w: number, turn: number, u: P3 = { x: 1, y: 0, z: 0 }, v: P3 = { x: 0, y: 0, z: 1 }, c = SILK, spokes = 10): void { const at = (a: number, q: number): [number, number, number] => { const s = Math.sin(a) * q, k = Math.cos(a) * q; return [o.x + u.x * s + v.x * k, o.y + u.y * s + v.y * k, o.z + u.z * s + v.z * k]; }; for (let i = 0; i < spokes; i++) { const a = turn + i / spokes * PI * 2, b = a + PI * 2 / spokes; this.seg(o.x, o.y, o.z, ...at(a, r), w, c); for (const q of [0.28, 0.52, 0.76, 0.98]) { const m = at((a + b) / 2, r * q * 0.9); this.seg(...at(a, r * q), ...m, w * 0.8, c); this.seg(...m, ...at(b, r * q), w * 0.8, c); } } }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; void this.B; }
}
const UP = new THREE.Vector3(0, 1, 0);

/** Lo que hacen los brazos de araña. */
export type ArmMode = 'teje' | 'tira' | 'come' | 'zurce' | 'abre';
/** Brazos de quitina, ojillos, costuras de plata y la cruceta rota. */
export class WeaverParts {
  readonly mats: THREE.MeshToonMaterial[] = []; private arms: { up: THREE.Group; low: THREE.Group; s: number; i: number }[]; private eyes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; private glint = halo('#ff4a62', 0.4, 0); private k = 0;
  constructor(m: HumanoidModel) {
    const B = m.rig.bones, F = m.look.family, P = (key: string, to: THREE.Object3D, f: (k: StaticKit) => void, p: [number, number, number] = [0, 0, 0], o = 0.6) => piece('tejedor ' + key, to, this.mats, f, p, o);
    // Raíz bajo los omóplatos: dos pares
    this.arms = [0, 1].flatMap((i) => [1, -1].map((s) => { const up = P(`brazo ${i}`, B.chest, (k) => { k.ball(0.036, '#2a2230', [0, 0, 0], [1, 1, 1], 10); k.add(horn([[0, 0, 0], [0.015, -0.16, 0.012], [0, -0.33, 0]], 0.03, 0.02, 9, 7), '#17131b', [0, 0, 0], undefined, { top: '#4a3a52' }); for (let q = 0; q < 3; q++) k.add(new THREE.ConeGeometry(0.009, 0.045, 5), '#3a2a3e', [0, -0.09 - q * 0.08, -0.028], [-1.9, 0, 0]); }, [s * (0.07 - i * 0.015), 0.1 - i * 0.12, -0.115]), low = P('garfio', up, (k) => { k.ball(0.026, '#3a2a3e', [0, 0, 0], [1, 1, 1], 9); k.add(horn([[0, 0, 0], [0, -0.18, 0.016], [0, -0.35, 0]], 0.022, 0.011, 9, 6), '#17131b', [0, 0, 0], undefined, { top: '#4a3a52' }); k.add(horn([[0, -0.34, 0], [0, -0.41, 0.012], [0, -0.44, 0.06]], 0.014, 0.003, 8, 6), '#5a4a62'); }, [0, -0.33, 0]); up.rotation.order = low.rotation.order = 'YXZ'; return { up, low, s, i }; }));
    // Cuatro ojillos sobre las cejas
    const H = new THREE.Group(); H.scale.setScalar(F.head); B.head.add(H); this.eyes = [[-0.024, 0.196, 0.1235, 0.0078], [0.024, 0.196, 0.1235, 0.0078], [-0.05, 0.207, 0.112, 0.0064], [0.05, 0.207, 0.112, 0.0064]].map(([x, y, z, r]) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: '#a8243a' })); o.position.set(x, y, z); H.add(o); return o; }); this.glint.position.set(0, 0.2, 0.14); H.add(this.glint);
    P('cruceta rota', B.chest, (k) => { for (const s of [-1, 1]) k.add(horn([[s * 0.062, 0.155, 0.05], [s * 0.04, 0.09, 0.118], [0, 0.0, 0.142]], 0.0042, 0.0042, 10, 5), '#1e1414'); k.box(0.082, 0.017, 0.014, '#8a5a34', [0, -0.018, 0.146], [0, 0, 0.12]); k.box(0.017, 0.06, 0.013, '#a8744a', [0.006, -0.02, 0.15], [0, 0, 0.12]); k.box(0.03, 0.015, 0.013, '#8a5a34', [0.06, -0.034, 0.144], [0, 0, -0.9]); k.add(horn([[-0.036, -0.026, 0.148], [-0.05, -0.07, 0.146], [-0.036, -0.115, 0.142]], 0.0026, 0.0012, 8, 4), '#eef0f8'); }, [0, 0, 0], 0.35);
    // Zurcidos de seda en la levita
    P('zurcidos', B.chest, (k) => { for (const [x, y, z, a, n, ry] of [[-0.098, 0.03, 0.108, 0.8, 4, -0.5], [0.112, -0.04, 0.094, -0.7, 4, 0.62], [-0.1, -0.12, 0.092, 0.15, 3, -0.5]] as const) k.sub(() => { for (let i = 0; i < n; i++) { k.box(0.019, 0.0042, 0.004, '#e6eaf4', [0, (i - n / 2) * 0.017, 0], [0, 0, 0.35]); } k.box(0.003, n * 0.018, 0.003, '#c8cede', [0, -0.008, 0]); }, [x, y, z], [0, ry, a]); }, [0, 0, 0], 0);
  }
  /** `open`: 0 plegados bajo la levita, 1 desplegados. */
  update(dt: number, t: number, open: number, glow: number, mode: ArmMode): void {
    this.k = damp(this.k, open, 16, dt); const k = this.k; for (const { up, low, s, i } of this.arms) { up.visible = k > 0.05; const w = Math.sin(t * 6 + i * 2 + s) * 0.12, M = { teje: [-1.9 + i * 0.75 + w, s * 0.75, -1.25 - w], tira: [-1.35 + i * 0.5 + w * 0.5, s * 0.32, -0.35], come: [-1.05 + i * 0.35 + w, s * 0.95, -1.45 + w], zurce: [-1.25 + i * 0.55 + w * 2.4, s * 0.8, -1.5 - w * 3], abre: [-2.3 + i * 1.1 + w, s * 1.35, -0.75] }[mode]; up.rotation.set(lerp(0.12, M[0], k), lerp(s * 0.3, M[1], k), lerp(s * 0.1, s * 0.55, k)); low.rotation.set(lerp(2.75, M[2], k), 0, 0); const z = 0.35 + 0.65 * k; up.scale.setScalar(z); }
    const g = clamp(glow, 0, 1); for (const e of this.eyes) e.material.color.set('#a8243a').lerp(BLOOD, g); this.glint.material.opacity = g * 0.5;
  }
}

/** De pie: algo encorvado, las yemas juntas a la altura del pecho, como quien tensa un hilo. */
export const SILK_IDLE: Partial<Pose> = { sPitch: 0.09, hYaw: 0.05, nYaw: -0.04, nPitch: -0.03, lx: 0.08, lz: 0.05, lt: 0.4, rx: -0.085, rz: -0.04, rt: -0.35, Rx: 0.0, Ry: -0.25, Rz: 0.27, Re: 0.5, Lx: 0.02, Ly: -0.2, Lz: 0.28, Le: 0.5 };
export function silkAttack(a: Pick<Attack, 'type' | 't' | 'dur'>, set: Set, still: boolean): void {
  const u = clamp(a.t / a.dur, 0, 1), s = easeOut(clamp((u - 0.06) / 0.42, 0, 1)); switch (a.type) {
    // Abanico de derecha a izquierda, cruce al revés y tirón seco con las dos manos
    case 'silk1': set({ hYaw: lerp(-0.45, 0.3, s), sYaw: lerp(-0.4, 0.35, s), nYaw: lerp(0.6, -0.4, s), sPitch: 0.1, Rx: lerp(-0.42, 0.24, s), Ry: lerp(0.16, -0.04, s), Rz: lerp(0.1, 0.36, s), Re: 0.6, Lx: 0.16, Ly: -0.24, Lz: lerp(0.2, -0.12, s), Le: 0.8 }); break;
    case 'silk2': set({ hYaw: lerp(0.45, -0.3, s), sYaw: lerp(0.4, -0.35, s), nYaw: lerp(-0.6, 0.4, s), sPitch: 0.1, Lx: lerp(0.42, -0.24, s), Ly: lerp(0.16, -0.04, s), Lz: lerp(0.1, 0.36, s), Le: 0.6, Rx: -0.16, Ry: -0.24, Rz: lerp(0.2, -0.12, s), Re: 0.8 }); break;
    case 'silk3': { const out = easeOut(clamp(u / 0.34, 0, 1)), back = easeOut(clamp((u - 0.42) / 0.36, 0, 1)); set({ hYaw: 0, sPitch: lerp(lerp(0, 0.34, out), -0.16, back), nPitch: lerp(-0.1, 0.08, back), hy: lerp(-0.02, -0.12, out), Rx: -0.05, Ry: lerp(lerp(-0.1, 0.02, out), -0.16, back), Rz: lerp(lerp(0.1, 0.47, out), 0.12, back), Re: lerp(0.4, 0.9, back), Lx: 0.05, Ly: lerp(lerp(-0.1, 0.02, out), -0.16, back), Lz: lerp(lerp(0.1, 0.47, out), 0.12, back), Le: lerp(0.4, 0.9, back) }); break; }
    case 'silkUp': set({ sPitch: lerp(0.24, -0.2, s), nPitch: lerp(0.05, -0.32, s), Rx: lerp(-0.1, -0.16, s), Ry: lerp(-0.32, 0.43, s), Rz: lerp(0.3, 0.12, s), Re: 0.6, Lx: lerp(0.1, 0.16, s), Ly: lerp(-0.32, 0.4, s), Lz: lerp(0.3, 0.14, s), Le: 0.6 }); break;
    case 'anchor': { const up = clamp((u - 0.5) / 0.3, 0, 1); set({ sPitch: 0.3 - up * 0.3, nPitch: 0.35, Rx: 0.02, Ry: lerp(-0.42, 0.1, up), Rz: 0.2, Re: 0.6, Lx: 0.4, Ly: 0.12, Lz: -0.02, Le: 0.5, lx: 0.1, ly: 0.24 + up * 0.14, lz: 0.1, rx: -0.1, ry: 0.16 + up * 0.2, rz: -0.16 }); return; }
    default: set({ sPitch: lerp(-0.1, 0.62, s), nPitch: -0.1, hy: lerp(0, -0.2, s), Rx: lerp(-0.2, -0.24, s), Ry: lerp(0.2, -0.24, s), Rz: lerp(0.2, 0.36, s), Re: 0.6, Lx: lerp(0.2, 0.24, s), Ly: lerp(0.2, -0.24, s), Lz: lerp(0.2, 0.36, s), Le: 0.6 });
  }
  if (still) set({ lx: 0.13, lz: a.type === 'silk3' ? 0.26 : 0.16, rx: -0.14, rz: -0.24, rt: -0.7 });
}
/** Cargando el telar: teje entre las dos manos. */
export const silkCharge = (c: number, t: number, set: Set, still: boolean): void => { const w = Math.sin(t * 13) * 0.045, q = Math.cos(t * 13) * 0.04; set({ sPitch: 0.16, nPitch: 0.16, hy: -0.05 * c, Rx: 0.02 - c * 0.08 + w, Ry: -0.1 + q, Rz: 0.32, Re: 0.85, Lx: -0.02 + c * 0.08 + w, Ly: -0.1 - q, Lz: 0.32, Le: 0.85 }); if (still) set({ lx: 0.13, lz: 0.12, rx: -0.13, rz: -0.14 }); };
/** Habilidad: recoge los hilos hacia el pecho; mantenida, los tensa del todo. */
export const silkPull = (k: number, t: number, set: Set): void => { const q = Math.sin(t * 40) * 0.008 * k; set({ sPitch: 0.02 - k * 0.2, nPitch: 0.08, hy: -0.06 - k * 0.05, Rx: lerp(0.02, -0.2, k) + q, Ry: lerp(-0.02, 0.06, k), Rz: lerp(0.44, 0.2, k), Re: 0.9, Lx: lerp(-0.02, 0.2, k) - q, Ly: lerp(-0.02, 0.06, k), Lz: lerp(0.44, 0.2, k), Le: 0.9, lx: 0.13, lz: 0.2, rx: -0.14, rz: -0.24, rt: -0.7 }); };
export const silkFeed = (k: number, set: Set): void => { set({ sPitch: 0.6 * k, nPitch: 0.3 * k, hy: -0.18 * k, Rx: 0.0, Ry: -0.12, Rz: 0.4, Re: 0.7, Lx: 0, Ly: -0.12, Lz: 0.4, Le: 0.7, lz: 0.16, rz: -0.2 }); };
/** Colgado de la vela, un brazo en alto y el otro suelto. */
export const silkGlide = (t: number, set: Set): void => { const w = Math.sin(t * 2.6); set({ hy: 0, sPitch: 0.02, sRoll: w * 0.05, nPitch: 0.12, Rx: 0.03, Ry: 0.46, Rz: 0.07, Re: 0.3, Lx: -0.04, Ly: 0.45, Lz: 0.07, Le: 0.3, lx: 0.07, ly: 0.12 + w * 0.03, lz: -0.02 + w * 0.05, lp: 0.6, rx: -0.07, ry: 0.2 - w * 0.03, rz: -0.06 - w * 0.05, rp: 0.75 }); };

/** Capullo: huso de seda con sus vueltas. */
const cocoonMesh = (): THREE.Mesh => { const k = new StaticKit(); k.ball(1, '#e6e7ef', [0, 0.5, 0], [0.5, 0.5, 0.5], 22, { top: '#ffffff' }); for (let i = 0; i < 9; i++) { const y = 0.1 + i * 0.1, r = Math.sqrt(Math.max(0.01, 0.25 - (y - 0.5) ** 2)) * 1.01; k.add(new THREE.TorusGeometry(r, 0.016, 5, 26).rotateX(PI / 2), i % 2 ? '#c6c9da' : '#f8f9ff', [0, y, 0], [Math.sin(i * 2.3) * 0.22, 0, Math.cos(i * 1.7) * 0.22]); } for (let i = 0; i < 5; i++) { const a = i * 1.26; k.add(horn([[Math.sin(a) * 0.2, 0.06, Math.cos(a) * 0.2], [Math.sin(a) * 0.5, 0.05, Math.cos(a) * 0.5], [Math.sin(a) * 0.72, 0.0, Math.cos(a) * 0.72]], 0.02, 0.006, 6, 4), '#f0f1f8'); } const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.6 })), 0.7); m.castShadow = m.receiveShadow = true; m.visible = false; return m; };

/** Toda la seda suelta por el mundo. */
export class SilkFx {
  private lines = new Threads(); private pods: THREE.Mesh[]; private sail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private cords: { a: V3; b: V3; t: number; T: number; r: number; c: THREE.Color; sag: number }[] = []; private stars: { o: V3; r: number; t: number; seed: number }[] = []; private open = 0; private H = new THREE.Vector3(); private L = new THREE.Vector3();
  constructor(scene: THREE.Scene) { scene.add(this.lines.mesh); this.pods = Array.from({ length: 7 }, () => { const m = cocoonMesh(); scene.add(m); return m; }); this.sail = new THREE.Mesh(new THREE.SphereGeometry(1.25, 26, 9, 0, PI * 2, 0, 1.15).scale(1, 0.62, 1), new THREE.MeshBasicMaterial({ color: '#eef1fa', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); this.sail.visible = false; scene.add(this.sail); }
  /** Un hilo que brilla entre dos puntos y se desvanece. */
  cord(a: V3, b: V3, T = 0.3, r = 0.02, c = SILK, sag = 0): void { this.cords.push({ a: { ...a }, b: { ...b }, t: 0, T, r, c, sag }); if (this.cords.length > 30) this.cords.shift(); }
  /** Estallido: hebras en estrella. */
  star(o: V3, r: number): void { this.stars.push({ o: { ...o }, r, t: 0, seed: Math.random() * 6 }); if (this.stars.length > 8) this.stars.shift(); }
  on(e: { type: string; kind?: string; x: number; y: number; z: number; r?: number; to?: V3 }): void {
    if (e.type !== 'threads') return; const o = { x: e.x, y: e.y, z: e.z }; if (e.to) { const c = e.kind === 'corta' ? WHITE : e.kind === 'bebe' ? BLOOD : SILK; for (let i = -1; i <= 1; i++) this.cord({ ...o, y: o.y + i * 0.1 }, { ...e.to, y: e.to.y + i * 0.26 }, e.kind === 'corta' ? 0.22 : 0.32, e.kind === 'corta' ? 0.03 : 0.018, c); } else if (e.kind === 'onda' || e.kind === 'telar') this.star(o, e.r ?? 2); else if (e.kind === 'envuelve') this.star(o, 1.4); else if (e.kind === 'tiende') this.star(o, 1);
  }
  update(dt: number, t: number, g: Game, on: boolean, hands: { L: THREE.Object3D; R: THREE.Object3D }): void {
    const k = g.player.kits.titiritero as Puppeteer, p = g.player, W = this.lines; W.begin();
    for (const c of this.cords) { c.t += dt; if (c.t < c.T) W.line(c.a, c.b, c.sag, c.r * (1 - c.t / c.T), c.c, c.sag ? 6 : 2); } this.cords = this.cords.filter((c) => c.t < c.T);
    for (const s of this.stars) { s.t += dt; const u = s.t / 0.38; if (u >= 1) continue; const R = s.r * (0.35 + 0.65 * easeOut(u)), w = 0.026 * (1 - u); for (let i = 0; i < 13; i++) { const a = s.seed + i / 13 * PI * 2, y = Math.sin(i * 2.4) * 0.35; W.seg(s.o.x + Math.sin(a) * R * 0.25, s.o.y + y * 0.3, s.o.z + Math.cos(a) * R * 0.25, s.o.x + Math.sin(a + 0.22) * R * 0.65, s.o.y + y, s.o.z + Math.cos(a + 0.22) * R * 0.65, w); W.seg(s.o.x + Math.sin(a + 0.22) * R * 0.65, s.o.y + y, s.o.z + Math.cos(a + 0.22) * R * 0.65, s.o.x + Math.sin(a) * R, s.o.y + y * 0.6, s.o.z + Math.cos(a) * R, w * 0.7); } } this.stars = this.stars.filter((s) => s.t < 0.38);
    for (const l of k.looms) { const u = Math.min(1, (C.puppeteer.loomTime - l.t) * 5, l.t * 3); W.web({ x: l.pos.x, y: l.pos.y + 0.07, z: l.pos.z }, l.r * easeOut(clamp(u, 0, 1)), 0.022, l.pos.x, undefined, undefined, WHITE, 12); }
    for (const s of k.strands) W.line(s.a, s.b, 0.08, 0.016 * Math.min(1, s.t / 0.4), WHITE, 2);
    this.pods.forEach((m, i) => { const c = k.cocoons[i]; m.visible = !!c; if (!c) return; const dry = c.state === 'seco' ? 1 - c.t / 0.5 : 1, pop = c.state === 'roto' ? 1 + c.t * 1.6 : 1, blink = c.life < 1.5 && Math.floor(c.life * 8) % 2 === 0 ? 0.94 : 1; m.position.set(c.pos.x, c.pos.y, c.pos.z); m.rotation.set(Math.sin(t * 1.5 + i) * 0.03, c.yaw, Math.cos(t * 1.3 + i) * 0.03); const w = c.r * 1.8 * blink * pop; m.scale.set(w * (0.4 + 0.6 * dry), c.h * (c.state === 'roto' ? Math.max(0.05, 1 - c.t * 2) : 0.55 + 0.45 * dry), w * (0.4 + 0.6 * dry)); });
    this.open = damp(this.open, on && p.gliding ? 1 : 0, 9, dt); this.sail.visible = this.open > 0.04; if (!on) { W.end(); return; }
    hands.R.updateWorldMatrix(true, false); hands.L.updateWorldMatrix(true, false); const R = hands.R.localToWorld(this.H.set(0, -0.08, 0.01)), L = hands.L.localToWorld(this.L.set(0, -0.08, 0.01)), a = k.atk, y = p.faceYaw ?? p.yaw, sx = Math.sin(y), cz = Math.cos(y);
    // Hilos atados: carmesí cuando beben
    let n = 0; for (const e of k.tied) { if (e.dead || !e.silk) continue; const q = e.silk.n, m = e.center, c = k.pulse > 0 ? BLOOD : SILK, rr = e.radius * e.scale * 0.66 + 0.05, d = Math.hypot(m.x - R.x, m.z - R.z); for (let i = 0; i < q; i++) W.line((n + i) % 2 ? L : R, { x: m.x, y: m.y + (i - 1) * e.height * e.scale * 0.2, z: m.z }, k.spec ? 0.02 : Math.min(1, 0.2 + d * 0.06) + i * 0.14, 0.011 + (k.pulse > 0 ? 0.008 : 0), c, 6); for (let i = 0; i < q; i++) W.ring(m.x, m.y + (i - 1) * e.height * e.scale * 0.22, m.z, rr, 0.012, q >= C.puppeteer.maxThreads ? WHITE : SILK, Math.sin(i * 2 + 1) * 0.24); n++; }
    // Latigazos: hebras en abanico desde la muñeca
    if (a && (a.type === 'silk1' || a.type === 'silk2' || a.type === 'silk3' || a.type === 'silkUp')) { const u = clamp(a.t / a.dur, 0, 1), out = u < 0.18 ? u / 0.18 : u < 0.66 ? 1 : Math.max(0, 1 - (u - 0.66) / 0.26), len = C.puppeteer.reach * (a.type === 'silk3' ? 1.1 : 1) * out, o = a.type === 'silk2' ? L : R; if (out > 0.02) { if (a.type === 'silk3') { const pull = u > 0.42 ? 1 - (u - 0.42) * 0.7 : 1; for (let i = -1; i <= 1; i++) { const ax = y + i * 0.09; W.line(i > 0 ? L : R, { x: p.pos.x + Math.sin(ax) * len * pull, y: p.pos.y + 1.05 + i * 0.16, z: p.pos.z + Math.cos(ax) * len * pull }, Math.sin(u * 9 + i) * 0.16, 0.024, WHITE, 6); } } else if (a.type === 'silkUp') { for (let i = 0; i < 6; i++) { const q = lerp(-0.5, 2.3, easeOut(clamp(u * 1.3, 0, 1))) - i * 0.17; W.line(i % 2 ? L : R, { x: p.pos.x + sx * Math.cos(q) * 2.9 * out, y: p.pos.y + 1.1 + Math.sin(q) * 2.9 * out, z: p.pos.z + cz * Math.cos(q) * 2.9 * out }, 0.1, 0.024 - i * 0.002, WHITE, 5); } } else { const f = a.type === 'silk1' ? -1 : 1, q = lerp(-0.85, 0.85, easeOut(clamp(u * 1.35, 0, 1))) * -f; for (let i = 0; i < 7; i++) { const ax = y - q - i * 0.11 * f; W.line(o, { x: p.pos.x + Math.sin(ax) * len, y: p.pos.y + 0.75 + (i % 3) * 0.24, z: p.pos.z + Math.cos(ax) * len }, 0.16, 0.026 - i * 0.0025, WHITE, 5); } } } }
    if (k.anchor) { const q = k.anchor, w = 0.028 * (1 - q.t / 0.55); W.line(R, q.to, 0, w, WHITE, 1); W.line(L, q.to, 0, w, WHITE, 1); if (q.stuck) W.web({ ...q.to, y: q.to.y + 0.05 }, 0.75, 0.018 * (1 - q.t / 0.55), 0.3, undefined, undefined, WHITE, 8); }
    if (k.charging) { const c = clamp(k.charge / 0.8, 0, 1), o = { x: (R.x + L.x) / 2 + sx * 0.14, y: (R.y + L.y) / 2 + 0.04, z: (R.z + L.z) / 2 + cz * 0.14 }; W.web(o, 0.12 + c * 0.42, 0.009 + (k.charged ? 0.006 : 0), t * 2.4, { x: cz, y: 0, z: -sx }, { x: 0, y: 1, z: 0 }, WHITE, 8); }
    if (k.spec && k.tied.size) W.web({ x: (R.x + L.x) / 2, y: (R.y + L.y) / 2, z: (R.z + L.z) / 2 }, 0.22, 0.009, t * 4, { x: cz, y: 0, z: -sx }, { x: 0, y: 1, z: 0 }, WHITE, 6);
    if (this.open > 0.04) { const o = this.open, top = { x: p.pos.x + Math.sin(t * 1.4) * 0.14, y: p.pos.y + 3.15, z: p.pos.z + Math.cos(t * 1.2) * 0.14 }; this.sail.position.set(top.x, top.y - 0.35, top.z); this.sail.scale.setScalar(o); this.sail.rotation.y = t * 0.3; this.sail.material.opacity = 0.42 * o; W.ring(top.x, top.y - 0.06, top.z, 1.13 * o, 0.014, WHITE, 0, 18); for (let i = 0; i < 10; i++) { const q = i / 10 * PI * 2 + t * 0.3; W.line(i % 2 ? L : R, { x: top.x + Math.sin(q) * 1.13 * o, y: top.y - 0.06, z: top.z + Math.cos(q) * 1.13 * o }, 0, 0.0085, SILK, 1); } }
    if (p.entryT > 0.3) W.line({ x: p.pos.x, y: p.pos.y + 1.6 + (p.entryT - 0.3) * 26, z: p.pos.z }, { x: p.pos.x, y: p.pos.y + 24, z: p.pos.z }, 0, 0.02, WHITE, 1);
    W.end();
  }
}
export const silkRest = (): Pose => ({ ...REST, ...SILK_IDLE });
