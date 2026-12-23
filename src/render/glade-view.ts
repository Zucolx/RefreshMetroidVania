// Modelos del Claro: la polilla (y la Polilla lunar) y el Esgrimista en duelo.
import * as THREE from 'three';
import { clamp, easeOut, lerp } from '../core/math.ts';
import { LOOKS } from '../data/looks.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import { EnemyView } from './enemy-base.ts';
import { MeshBuilder, once, type Weight } from './geometry.ts';
import { buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { stride } from './player-view.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';
import { halo } from './props-view.ts';
import { Chain } from './springs.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

const W: Weight = [[0, 1]];
/** Dibujo de las alas: polvo claro, borde oscuro y un ojo en cada una. */
function wingTexture(queen: boolean): THREE.CanvasTexture {
  return once('alas ' + queen, () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, A = queen ? ['#fbe9ff', '#c890f0', '#5a2f8a', '#ffd86a', '#2a1648'] : ['#f4f0ff', '#a9a0e0', '#4f4a8c', '#8ff5e6', '#231c48'];
    const g = x.createRadialGradient(20, 150, 10, 20, 150, 250); g.addColorStop(0, A[0]); g.addColorStop(0.45, A[1]); g.addColorStop(0.82, A[2]); g.addColorStop(1, A[4]); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(8, 150); x.quadraticCurveTo(110, 150 - (i - 4) * 14, 250, 150 - (i - 4) * 46); x.stroke(); }
    for (const [cx, cy, r] of [[158, 82, 30], [116, 206, 24]]) { for (const [k, col] of [[1.3, A[4]], [1.05, A[3]], [0.72, A[2]], [0.42, A[4]]] as const) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, r * k, r * k * 0.86, 0.3, 0, 7); x.fill(); } x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx - r * 0.2, cy - r * 0.24, r * 0.16, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  });
}
/** Ala derecha (delantera y trasera) en el plano xz, con la raíz en el origen. */
function wingGeometry(): THREE.BufferGeometry {
  return once('ala de polilla', () => {
    const s = new THREE.Shape(); s.moveTo(0, 0.05); s.bezierCurveTo(0.3, 0.42, 0.85, 0.72, 1.1, 0.56); s.bezierCurveTo(1.12, 0.36, 0.96, 0.18, 0.74, 0.02); s.bezierCurveTo(0.9, -0.14, 0.84, -0.42, 0.58, -0.62); s.bezierCurveTo(0.44, -0.72, 0.3, -0.52, 0.18, -0.3); s.bezierCurveTo(0.1, -0.16, 0.02, -0.06, 0, 0.05);
    const g = new THREE.ShapeGeometry(s, 14), p = g.getAttribute('position'), u = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) { u.setXY(i, clamp(p.getX(i) / 1.14, 0, 1), clamp((p.getY(i) + 0.72) / 1.36, 0, 1)); } g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g;
  });
}
export class MothView extends EnemyView {
  private wings: THREE.Group[] = []; private wm: THREE.MeshBasicMaterial; private h: THREE.Sprite; private antennae: THREE.Group[] = []; private root = new THREE.Group(); private open = 0; private beat = 0;
  constructor(e: Enemy) {
    super(e); const q = !!e.spawn.elite, F = q ? '#f0dcff' : '#dcd8f4', D = q ? '#8a5ab8' : '#7a74b0', b = new MeshBuilder();
    // Tórax con gorguera de pelusa, abdomen a franjas y ojos grandes
    b.add(new THREE.SphereGeometry(0.2, 16, 12), F, W, { at: [0, 0.5, 0.08], scale: [1, 0.95, 1.1] }); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.strand([Math.sin(a) * 0.1, 0.5 + Math.cos(a) * 0.1, 0.2], [Math.sin(a) * 0.2, 0.5 + Math.cos(a) * 0.19, 0.2], [Math.sin(a) * 0.25, 0.49 + Math.cos(a) * 0.23, 0.1], [0.055, 0.05, 0.004], i % 2 ? '#ffffff' : F, W, { flat: 0.6, seg: 6, steps: 4 }); }
    for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(0.17 - i * 0.024, 14, 9), i % 2 ? D : F, W, { at: [0, 0.47 - i * 0.045, -0.12 - i * 0.12], scale: [1, 0.92, 0.72] }); b.add(new THREE.SphereGeometry(0.135, 14, 11), F, W, { at: [0, 0.52, 0.33], scale: [1.05, 0.95, 0.9] });
    for (const s of [1, -1]) { b.add(new THREE.SphereGeometry(0.068, 12, 9), q ? '#ffb03a' : '#1c1838', W, { at: [s * 0.088, 0.54, 0.395], scale: [0.85, 1.1, 0.8] }); b.add(new THREE.SphereGeometry(0.018, 6, 5), '#ffffff', W, { at: [s * 0.082, 0.575, 0.446] }); for (let i = 0; i < 3; i++) b.strand([s * 0.1, 0.38, 0.16 - i * 0.12], [s * 0.24, 0.3, 0.18 - i * 0.16], [s * 0.2, 0.1, 0.2 - i * 0.18], [0.024, 0.02, 0.007], D, W, { seg: 5, steps: 4 }); }
    this.part(this.body, b, 0, 0, 0, 0.8);
    for (const s of [1, -1]) { const a = new MeshBuilder().strand([0, 0, 0], [s * 0.12, 0.2, 0.1], [s * 0.3, 0.27, 0.12], [0.016, 0.013, 0.006], D, W, { seg: 5, steps: 6 }); for (let i = 1; i < 8; i++) { const t = i / 8, x = s * (0.24 * t * (1 - t) + 0.3 * t * t), y = 0.4 * t * (1 - t) + 0.27 * t * t, z = 0.2 * t * (1 - t) + 0.12 * t * t, l = 0.1 * Math.sin(t * 2.6 + 0.4); for (const k of [1, -1]) a.strand([x, y, z], [x + s * l * 0.4, y + k * l * 0.6, z], [x + s * l * 0.8, y + k * l, z - 0.01], [0.007, 0.006, 0.002], F, W, { seg: 4, steps: 2 }); } this.antennae.push(this.part(this.body, a, s * 0.05, 0.62, 0.36, 0.5)); }
    this.wm = new THREE.MeshBasicMaterial({ map: wingTexture(q), side: THREE.DoubleSide, color: '#e4e0ff' }); for (const s of [1, -1]) { const w = new THREE.Group(), m = new THREE.Mesh(wingGeometry(), this.wm); m.scale.set(s, 1, 1); m.castShadow = true; w.add(m); w.position.x = s * 0.1; this.wings.push(w); this.root.add(w); } this.root.position.set(0, 0.6, 0.04); this.body.add(this.root);
    this.h = halo(q ? '#e0a0ff' : '#b8c0ff', 2.6, 0.4); this.h.position.y = 0.5; this.body.add(this.h);
  }
  animate(dt: number): void {
    const e = this.e, rest = e.state === 'recover' || e.stun > 0, dive = e.state === 'dive', load = e.state === 'windup' || e.state === 'gust' || e.state === 'call', k = 1 - Math.exp(-12 * dt); this.open += ((rest ? 0.12 : dive ? 0.9 : load ? 0.75 : 0) - this.open) * k; this.beat += dt * (rest ? 4 : load ? 26 : dive ? 6 : e.spawn.elite ? 11 : 19);
    const f = Math.sin(this.beat), a = rest ? 0.2 + f * 0.22 : dive ? 0.75 : load ? 0.95 + f * 0.2 : 0.18 + f * 0.82; this.wings.forEach((w, i) => { const s = i ? -1 : 1; w.rotation.z = s * a; w.rotation.y = s * (this.open * 0.75 - 0.1); });
    // En vuelo se yergue y enseña el dibujo de las alas; en picado las pliega y se tumba
    this.root.rotation.x += ((rest ? 0.1 : dive ? 0 : 0.95) - this.root.rotation.x) * k; this.body.rotation.x += dive ? 0.5 : load ? -0.5 : rest ? 0 : -0.12; this.body.position.y = rest ? 0 : -f * 0.07; this.antennae.forEach((n, i) => { n.rotation.x = Math.sin(this.t * 3 + i) * 0.12 - (load ? 0.5 : 0); });
    const lit = e.parryT > 0 ? 1 : e.flash > 0 ? 0.8 : 0; this.wm.color.set('#d8d4f6').lerp(WHITE, lit).multiplyScalar(1 + lit * 0.6); this.h.scale.setScalar(2.6 + (load ? 1 : 0) + Math.sin(this.t * 3) * 0.2); (this.h.material as THREE.SpriteMaterial).opacity = load ? 0.75 : 0.38;
  }
}
const WHITE = new THREE.Color('#ffffff');

/** Ropera: hoja fina, lazo de plata y pomo. */
export function rapier(): THREE.Group {
  const k = new StaticKit(); k.cyl(0.016, 0.018, 0.2, '#3a2440', [0, 0, 0], undefined, 8); k.ball(0.032, '#d8dcec', [0, -0.12, 0], [1, 1, 1], 8); k.cyl(0.005, 0.013, 1.12, '#eef4ff', [0, 0.7, 0], undefined, 6); k.add(new THREE.TorusGeometry(0.075, 0.009, 6, 18, 4.4), '#d8dcec', [0.02, 0.05, 0], [0, 0, -1.2]); k.add(new THREE.SphereGeometry(0.07, 14, 6, 0, 6.3, 0, 1.4).scale(1, 0.55, 1), '#c5cbe0', [0, 0.1, 0]); k.box(0.24, 0.014, 0.014, '#c5a059', [0, 0.115, 0]);
  const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.8 })), 0.5), g = new THREE.Group(), w = new THREE.Group(); m.castShadow = true; g.add(m); g.rotation.x = Math.PI / 2; g.position.set(0, -0.07, 0.02); w.add(g); return w;
}
/** Orejas en punta (y, si se da su color, corona). */
export function elfEars(skin: string, crown?: string): THREE.Mesh {
  const b = new MeshBuilder(); for (const s of [1, -1]) b.strand([s * 0.118, 0.115, -0.012], [s * 0.168, 0.15, -0.04], [s * 0.225, 0.225, -0.085], [0.034, 0.03, 0.003], skin, W, { flat: 0.42, seg: 8, steps: 7 });
  if (crown) for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.3, h = 0.075 + 0.06 * Math.cos(a) ** 3, x = Math.sin(a) * 0.15, z = Math.cos(a) * 0.142 - 0.012; b.strand([x, 0.235, z], [x * 1.05, 0.25 + h * 0.5, z * 1.05], [x * 1.12, 0.25 + h, z * 1.1], [0.022, 0.017, 0.002], i % 2 ? '#fff3c4' : crown, W, { flat: 0.4, seg: 6, steps: 4 }); }
  const m = withOutline(new THREE.Mesh(b.build(), toon({ vertexColors: true, rim: 0.4 })), 0.6); m.castShadow = true; return m;
}
export class FencerView extends EnemyView {
  private m: HumanoidModel; private pose: Pose = { ...REST }; private chains: Chain[] = []; private total = 0.4; private was = ''; private tip: THREE.Sprite;
  constructor(e: Enemy) {
    super(e); const L = LOOKS.esgrimista; this.m = buildHumanoid(L); this.m.group.scale.setScalar(L.family.height); this.body.add(this.m.group); this.mats.push(...this.m.materials); const r = rapier(); this.m.rig.bones.handR.add(r); this.m.rig.bones.head.add(elfEars(L.skin)); this.tip = halo('#bfe8ff', 0.7, 0); this.tip.position.set(0, 1.25, 0); r.children[0].add(this.tip);
    const o = { gravity: 26, drag: 2.3, back: 0.12, flutter: 1 }; this.chains.push(new Chain(this.m.rig, ['scarfL1', 'scarfL2', 'scarfL3'], o), new Chain(this.m.rig, ['scarfR1', 'scarfR2', 'scarfR3'], o));
  }
  animate(dt: number): void {
    const e = this.e, T: Pose = { ...REST }, set = (o: Partial<Pose>) => Object.assign(T, o), sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), vx = e.vel.x * cos - e.vel.z * sin, vz = e.vel.x * sin + e.vel.z * cos; let rate = 16; if (e.state !== this.was) { this.was = e.state; this.total = Math.max(0.05, e.timer); } const u = clamp(1 - e.timer / this.total, 0, 1);
    // Guardia de perfil: brazo libre atrás, punta al frente. Con el pecho girado, «al frente» se calcula con `ahead`.
    const ahead = (turn: number, r: number, y: number, tip: number): Partial<Pose> => ({ Rx: -Math.sin(turn) * r, Ry: y, Rz: Math.cos(turn) * r, bx: -Math.sin(turn), by: tip, bz: Math.cos(turn) });
    const guard: Partial<Pose> = { hy: -0.1 + Math.sin(this.t * 3) * 0.012, hYaw: 0.75, sYaw: 0.2, nYaw: -0.9, sPitch: 0.04, lx: 0.1, lz: -0.26, lt: 0.9, rx: -0.02, rz: 0.28, rt: -0.7, ...ahead(0.95, 0.33, -0.1, 0.2), Re: 0.5, Lx: 0.16, Ly: 0.12, Lz: -0.3, Le: 1 }; set(guard);
    if (e.state === 'idle') set({ ...REST, Rx: -0.14, Ry: -0.3, Rz: 0.12, bx: 0.1, by: -0.9, bz: 0.3, Lx: 0.13, Ly: -0.35, Lz: 0.03, Le: 1, lx: 0.13, lt: 0.3, rx: -0.13, rt: -0.4, hy: -0.01 });
    else if (e.state === 'salute') { const q = Math.sin(clamp(u * 1.3, 0, 1) * Math.PI); set({ hYaw: 0.1, sYaw: 0, nYaw: 0, nPitch: 0.1 * q, Rx: 0.06, Ry: lerp(-0.2, 0.02, q), Rz: 0.26, bx: 0, by: 1, bz: 0.05, lz: 0.02, rz: 0, hy: -0.02 }); }
    else if (e.speed > 0.8 && e.state === 'chase') { stride(this.phase / 0.5, vx / e.speed, vz / e.speed, 0.2, 0.08, 0.1, T); T.hy = -0.1; }
    if (e.state === 'windup' || e.state === 'load') { const l = e.state === 'load', s = Math.sin(this.t * 50) * 0.008; set({ hy: l ? -0.24 : -0.15, lz: l ? -0.42 : -0.3, rz: 0.16, sPitch: l ? 0.16 : 0, ...ahead(0.95, (l ? 0.1 : 0.16) + s, 0.04, 0.05), Re: 0.9, Lx: 0.2, Ly: 0.2, Lz: -0.26 }); }
    if (e.state === 'thrust' || e.state === 'lunge') { const q = easeOut(clamp(u * 2.4, 0, 1)); set({ hy: -0.22, hz: 0.1, hYaw: 0.95, sYaw: 0.35, nYaw: -1.2, sPitch: 0.16, rz: lerp(0.3, 0.62, q), lz: -0.5, lp: 0.7, ...ahead(1.3, lerp(0.2, 0.48, q), 0.02, -0.02), Lx: 0.2, Ly: -0.12, Lz: -0.42, Le: 0.2 }); rate = 46; }
    if (e.state === 'recover') set({ hy: -0.2, sPitch: 0.34, nPitch: 0.1, ...ahead(0.95, 0.26, -0.26, -0.6) }); if (e.stun > 0) set({ sPitch: 0.42, nPitch: 0.3, Ry: -0.4, Rz: 0.1, by: -0.9, bz: 0.3, Ly: -0.36, Lz: 0.16, hy: -0.18 });
    (this.tip.material as THREE.SpriteMaterial).opacity = e.state === 'load' ? u : e.parryT > 0 ? 0.9 : e.state === 'lunge' ? 0.7 : 0; const f = 1 - Math.exp(-rate * dt); for (const k of KEYS) this.pose[k] += (T[k] - this.pose[k]) * f; applyPose(this.m.rig, this.pose); this.m.group.updateMatrixWorld(true); for (const c of this.chains) c.update(dt, this.t);
  }
}
