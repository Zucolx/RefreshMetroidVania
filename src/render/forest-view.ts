// Modelos de los enemigos del Bosque mágico.
import * as THREE from 'three';
import { clamp, damp } from '../core/math.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import type { Fairy, Spider, Treant } from '../sim/enemies/forest.ts';
import { bushGeometry } from './decor.ts';
import { EnemyView } from './enemy-base.ts';
import { MeshBuilder, type Weight } from './geometry.ts';
import { halo } from './props-view.ts';
import { leafDepth, leafMaterial } from './trees.ts';

const W: Weight = [[0, 1]];
const ball = (r: number, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);

export class TreantView extends EnemyView {
  private crown = new THREE.Group(); private trunk: THREE.Group; private arms: THREE.Group[] = []; private legs: THREE.Group[] = []; private berries: THREE.Mesh[] = []; private rise = 0; private leaf: THREE.MeshToonMaterial; private eyes: THREE.Mesh[] = [];
  constructor(e: Enemy) {
    super(e); const B = '#94684a', D = '#6f4a36';
    const t = new MeshBuilder().strand([0, 0.35, 0], [0.05, 0.95, 0.03], [0, 1.6, 0], [0.42, 0.36, 0.3], B, W, { seg: 11, steps: 7 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; t.strand([Math.sin(a) * 0.33, 0.45, Math.cos(a) * 0.33], [Math.sin(a + 0.2) * 0.4, 0.95, Math.cos(a + 0.2) * 0.4], [Math.sin(a) * 0.3, 1.5, Math.cos(a) * 0.3], [0.05, 0.075, 0.03], D, W, { seg: 5, steps: 4 }); }
    t.strand([-0.24, 1.17, 0.3], [0, 1.3, 0.42], [0.24, 1.17, 0.3], [0.03, 0.075, 0.03], D, W, { seg: 6 }).strand([-0.17, 0.8, 0.34], [0, 0.72, 0.42], [0.17, 0.82, 0.34], [0.015, 0.05, 0.015], '#1c1214', W, { seg: 6 });
    this.trunk = this.part(this.body, t);
    for (const s of [1, -1]) { const y = new THREE.Mesh(ball(0.085), new THREE.MeshBasicMaterial({ color: '#ffd84a' })); y.position.set(s * 0.145, 1.06, 0.335); y.scale.set(1.15, 0.75, 0.6); y.rotation.z = -s * 0.35; this.trunk.add(y); this.eyes.push(y);
      const a = new MeshBuilder().strand([0, 0, 0], [s * 0.45, 0.1, 0.08], [s * 0.72, -0.28, 0.22], [0.12, 0.09, 0.075], B, W, { seg: 7 }); for (let i = 0; i < 3; i++) a.strand([s * 0.7, -0.25, 0.2], [s * (0.76 + i * 0.05), -0.42, 0.24 + i * 0.05], [s * (0.68 + i * 0.09), -0.6, 0.3 + (i - 1) * 0.12], [0.05, 0.035, 0.008], B, W, { seg: 5, steps: 3 }); a.add(ball(0.13), '#6fa656', W, { at: [s * 0.4, 0.13, 0.04], scale: [1.2, 0.7, 1] }); this.arms.push(this.part(this.body, a, s * 0.32, 1.22, 0.02));
      const l = new MeshBuilder().strand([0, 0.1, 0], [s * 0.12, -0.18, 0.02], [s * 0.1, -0.42, 0.04], [0.17, 0.13, 0.12], D, W, { seg: 7 }); for (let i = 0; i < 4; i++) { const q = i * 1.1 - 1.6; l.strand([s * 0.1, -0.36, 0.04], [s * 0.1 + Math.sin(q) * 0.16, -0.4, 0.04 + Math.cos(q) * 0.16], [s * 0.1 + Math.sin(q) * 0.3, -0.47, 0.04 + Math.cos(q) * 0.3], [0.06, 0.05, 0.01], D, W, { seg: 5, steps: 2 }); } this.legs.push(this.part(this.body, l, s * 0.2, 0.47, 0)); }
    this.leaf = leafMaterial(); const m = new THREE.Mesh(bushGeometry(), this.leaf); m.customDepthMaterial = leafDepth(); m.castShadow = true; this.crown.add(m); const bm = [new THREE.MeshBasicMaterial({ color: '#ffd02a' }), new THREE.MeshBasicMaterial({ color: '#ff9a2a' })];
    for (let i = 0; i < 8; i++) { const a = i * 2.4, y = 0.55 + (i % 4) * 0.2, r = 0.98 - (i % 4) * 0.13, b = new THREE.Mesh(ball(0.105, 9, 7), bm[i % 2]); b.position.set(Math.sin(a) * r, y, Math.cos(a) * r); this.crown.add(b); this.berries.push(b); }
    this.body.add(this.crown);
  }
  animate(dt: number): void {
    const e = this.e as Treant, up = e.state === 'hidden' ? 0 : 1; this.rise = damp(this.rise, up, 7, dt); const k = this.rise, ph = this.phase * 3.4;
    this.trunk.scale.set(k, Math.max(0.001, k), k); this.trunk.visible = k > 0.03; for (const a of [...this.arms, ...this.legs]) { a.visible = k > 0.1; a.scale.setScalar(k); }
    const sh = e.state === 'reveal' ? Math.sin(this.t * 60) * 0.05 : e.state === 'chain' ? Math.sin(this.t * 80) * 0.09 : 0; this.crown.position.set(sh, 1.3 * k + (k > 0.5 ? Math.abs(Math.sin(ph)) * 0.05 : 0), 0); this.crown.scale.setScalar(1.05); this.crown.rotation.z = Math.sin(this.t * 1.4) * 0.03 + Math.sin(ph) * 0.05 * k;
    this.legs.forEach((l, i) => { const a = ph + i * Math.PI, m = e.speed > 0.2 ? 1 : 0; l.rotation.x = Math.sin(a) * 0.4 * m; l.position.y = 0.47 + Math.max(0, Math.cos(a)) * 0.12 * m; }); this.body.rotation.y = Math.sin(ph) * 0.08 * k;
    this.arms.forEach((a, i) => { a.rotation.x = Math.sin(this.t * 1.7 + i * 2) * 0.2 - (e.state === 'chain' ? 1.6 : 0); a.rotation.z = Math.sin(this.t * 1.3 + i) * 0.1; });
    this.berries.forEach((b, i) => { b.visible = e.state !== 'chain' || i < e.chain; b.scale.setScalar(1 + Math.sin(this.t * 3 + i) * 0.1); }); const f = e.flash > 0 ? 0.6 : 0; this.leaf.emissive.setRGB(f, f, f);
  }
}

export class SpiderView extends EnemyView {
  private legs: THREE.Group[] = []; private thread: THREE.Mesh; private belly: THREE.Group; private aim = 0;
  constructor(e: Enemy) {
    super(e); const small = e.type === 'spiderling', A = small ? '#a066c8' : '#8250a8', D = '#503468';
    const b = new MeshBuilder().add(ball(1, 18, 13), A, W, { at: [0, 0.62, -0.32], scale: [0.5, 0.48, 0.58] }).add(ball(1, 14, 10), D, W, { at: [0, 0.5, 0.3], scale: [0.29, 0.24, 0.28] }); for (const [y, z, s] of [[1.03, -0.25, 1], [0.98, -0.52, 0.8]]) b.add(new THREE.OctahedronGeometry(0.12), '#ff4a5e', W, { at: [0, y, z], scale: [s, 0.4, s * 1.3] });
    for (const s of [1, -1]) { b.strand([s * 0.1, 0.42, 0.5], [s * 0.15, 0.32, 0.64], [s * 0.05, 0.2, 0.62], [0.06, 0.045, 0.005], '#e8dcc8', W); for (let i = 0; i < 4; i++) b.strand([s * 0.3, 0.75, -0.15 - i * 0.14], [s * 0.42, 0.9, -0.2 - i * 0.15], [s * 0.44, 1.0, -0.3 - i * 0.16], [0.03, 0.02, 0.002], '#a27ac0', W, { seg: 5, steps: 3 }); }
    this.belly = this.part(this.body, b); for (const [x, y, r] of [[0.1, 0.56, 0.055], [-0.1, 0.56, 0.055], [0.19, 0.62, 0.035], [-0.19, 0.62, 0.035], [0.05, 0.67, 0.03], [-0.05, 0.67, 0.03]]) { const m = new THREE.Mesh(ball(r, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a6e' })); m.position.set(x, y, 0.53 - Math.abs(x) * 0.3); this.belly.add(m); }
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const z = 0.32 - i * 0.2, q = (1.5 - i) * 0.32, l = new MeshBuilder().strand([0, 0, 0], [s * 0.42, 0.5, q * 0.6], [s * 0.72, 0.18, q], [0.06, 0.05, 0.042], D, W, { seg: 6, steps: 5 }).strand([s * 0.72, 0.18, q], [s * 0.9, -0.05, q * 1.2], [s * 0.94, -0.52, q * 1.35], [0.042, 0.032, 0.008], A, W, { seg: 6, steps: 4 }); this.legs.push(this.part(this.body, l, s * 0.2, 0.5, z)); }
    this.body.scale.setScalar(1); this.thread = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#f4f2ff', transparent: true, opacity: 0.85 })); this.thread.visible = !small; this.group.add(this.thread); if (small) this.base = 0.44;
  }
  private base = 0.95;
  animate(dt: number): void {
    const e = this.e, hang = e.type === 'spider', s = e as Spider; this.aim = damp(this.aim, e.state === 'aim' || e.state === 'mark' ? 1 : e.state === 'down' ? -0.8 : 0, 12, dt); this.body.scale.multiplyScalar(this.base);
    this.legs.forEach((l, i) => { const w = hang ? Math.sin(this.t * 4 + i * 1.3) * 0.12 : Math.sin(this.phase * 7 + (i % 2) * Math.PI + (i > 3 ? 1.5 : 0)) * 0.5; l.rotation.y = w; l.rotation.z = (i < 4 ? 1 : -1) * ((hang ? 0.15 : 0) + this.aim * 0.35 + Math.abs(w) * 0.25); });
    this.belly.rotation.x = hang ? -0.15 - this.aim * 0.5 + Math.sin(this.t * 1.6) * 0.05 : 0; if (hang) { this.thread.position.set(0, 0.95, -0.25); this.thread.scale.y = Math.max(0.1, s.anchor - e.pos.y - 0.9); this.group.visible = this.group.visible && !(e.state === 'hiding' && e.pos.y > s.anchor - 0.9); }
  }
}

export class FairyView extends EnemyView {
  private wings: THREE.Mesh[] = []; private h: THREE.Sprite; private arm: THREE.Group; private wm: THREE.MeshBasicMaterial; private dark = false;
  constructor(e: Enemy) {
    super(e); const dark = e.type === 'blackFairy', S = dark ? '#8f7fb0' : '#cfeaff', D = dark ? '#2c2440' : '#ffffff', HA = dark ? '#3a3050' : '#eef0ff', HB = dark ? '#4a3f66' : '#e4e6ff'; this.dark = dark;
    const b = new MeshBuilder().tube([{ y: 0.72, rx: 0.035, rz: 0.035, w: W }, { y: 0.64, rx: 0.085, rz: 0.06, w: W }, { y: 0.52, rx: 0.06, rz: 0.05, w: W }, { y: 0.4, rx: 0.13, rz: 0.12, w: W }, { y: 0.16, rx: 0.25, rz: 0.23, w: W }], D, { seg: 14 }).add(ball(0.135, 18, 14), S, W, { at: [0, 0.85, 0] });
    b.add(ball(0.148, 16, 12), HA, W, { at: [0, 0.875, -0.02], deform: (v) => { if (v.z > 0.02 && v.y < 0.05) v.z *= 0.3; } }); for (let i = 0; i < 7; i++) { const a = 1.7 + i * 0.48; b.strand([Math.sin(a) * 0.1, 0.9, Math.cos(a) * 0.1], [Math.sin(a) * 0.2, 0.7, Math.cos(a) * 0.2], [Math.sin(a) * 0.15, 0.42 + (i % 2) * 0.07, Math.cos(a) * 0.19 - 0.05], [0.05, 0.045, 0.004], HB, W, { flat: 0.6, steps: 6 }); }
    for (const a of [-0.6, -0.15, 0.35]) b.strand([Math.sin(a) * 0.08, 0.98, 0.09], [Math.sin(a) * 0.15, 0.95, 0.15], [Math.sin(a * 1.5) * 0.14, 0.86, 0.13], [0.025, 0.03, 0.002], HA, W, { flat: 0.5 });
    for (const s of [1, -1]) b.strand([s * 0.06, 0.2, 0], [s * 0.07, 0.06, 0.02], [s * 0.05, -0.1, -0.03], [0.035, 0.028, 0.01], S, W); b.strand([-0.08, 0.63, 0], [-0.17, 0.52, 0.06], [-0.05, 0.47, 0.17], [0.025, 0.022, 0.02], S, W);
    this.part(this.body, b, 0, 0, 0, 0.7); for (const s of [1, -1]) { const m = new THREE.Mesh(ball(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: dark ? '#ff4a6a' : '#2a4a9a' })); m.position.set(s * 0.05, 0.84, 0.122); m.scale.set(0.8, 1.4, 0.5); this.body.add(m); }
    this.arm = this.part(this.body, new MeshBuilder().strand([0, 0, 0], [0.1, -0.1, 0.08], [0.02, -0.14, 0.2], [0.025, 0.022, 0.018], S, W), 0.08, 0.63, 0, 0.7); const ly = new MeshBuilder(); for (const s of [1, -1]) ly.strand([0, -0.12, 0], [s * 0.16, 0, 0], [s * 0.07, 0.15, 0], [0.02, 0.018, 0.012], '#e8c860', W); ly.strand([-0.08, 0.12, 0], [0, 0.12, 0], [0.08, 0.12, 0], [0.012, 0.012, 0.012], '#e8c860', W); this.part(this.body, ly, 0, 0.5, 0.21, 0.6);
    this.wm = new THREE.MeshBasicMaterial({ color: dark ? '#5a4a80' : '#dff2ff', transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }); const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.bezierCurveTo(0.25, 0.5, 0.7, 0.5, 0.6, 0.12); ws.bezierCurveTo(0.5, -0.05, 0.2, -0.05, 0, 0); ws.bezierCurveTo(0.2, -0.1, 0.45, -0.25, 0.32, -0.38); ws.bezierCurveTo(0.15, -0.42, 0.02, -0.2, 0, 0);
    for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.ShapeGeometry(ws, 10).scale(s, 1, 1), this.wm); w.position.set(s * 0.03, 0.62, -0.08); this.wings.push(w); this.body.add(w); } this.h = halo(dark ? '#a04ae0' : '#cfe8ff', 2, 0.45); this.h.position.y = 0.6; this.body.add(this.h);
  }
  animate(): void { const e = this.e as Fairy, a = e.angry; this.wings.forEach((w, i) => { w.rotation.y = (i ? 1 : -1) * (0.35 + Math.abs(Math.sin(this.t * 26)) * 0.95); }); this.body.position.y = Math.sin(this.t * 4) * 0.06; this.body.rotation.x = clamp(e.speed * 0.05, 0, 0.4); this.arm.rotation.y = Math.sin(this.t * 7) * 0.3; (this.h.material as THREE.SpriteMaterial).color.set(this.dark ? '#a04ae0' : '#cfe8ff').lerp(R, a); this.wm.color.set(this.dark ? '#5a4a80' : '#dff2ff').lerp(R, a * 0.7); this.h.scale.setScalar(2 + a * 0.8); }
}
const R = new THREE.Color('#5a7aff');
