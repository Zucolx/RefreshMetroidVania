// Orco y Caudillo: humanoides robustos con hacha, colmillos y rocas.
import * as THREE from 'three';
import { clamp, easeOut, lerp } from '../core/math.ts';
import { LOOKS } from '../data/looks.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import { EnemyView } from './enemy-base.ts';
import { buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { stride } from './player-view.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';
import { Chain } from './springs.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

function axe(chief: boolean): THREE.Group {
  const k = new StaticKit(), L = chief ? 1.5 : 1.15, s = new THREE.Shape(); s.moveTo(0.03, 0.13); s.lineTo(0.2, 0.2); s.quadraticCurveTo(0.42, 0, 0.2, -0.26); s.lineTo(0.03, -0.1); s.closePath(); k.cyl(0.028, 0.034, L, '#6a4c33', [0, L / 2 - 0.25, 0], undefined, 8); for (const y of [0, 0.12]) k.cyl(0.04, 0.04, 0.05, '#b9a27c', [0, y, 0], undefined, 8);
  const blade = () => new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 7 }).translate(0, 0, -0.018); k.add(blade(), '#b8bcc8', [0, L - 0.42, 0]); if (chief) k.add(blade(), '#b8bcc8', [0, L - 0.42, 0], [0, Math.PI, 0]); else k.add(new THREE.ConeGeometry(0.05, 0.2, 6), '#8f95a3', [-0.12, L - 0.4, 0], [0, 0, Math.PI / 2]);
  const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.6 })), 0.7), g = new THREE.Group(), w = new THREE.Group(); m.castShadow = true; g.add(m); g.rotation.x = Math.PI / 2; g.position.set(0, -0.07, 0.02); w.add(g); return w;
}

export class OrcView extends EnemyView {
  private m: HumanoidModel; private pose: Pose = { ...REST }; private rock: THREE.Mesh; private chains: Chain[] = []; private total = 0.5; private was = '';
  constructor(e: Enemy) {
    super(e); const chief = !!e.spawn.elite, L = chief ? LOOKS.caudillo : LOOKS.orco; this.m = buildHumanoid(L, true); this.m.group.scale.setScalar(L.family.height); this.body.add(this.m.group); this.mats.push(...this.m.materials); const B = this.m.rig.bones; B.handR.add(axe(chief));
    // Colmillos, orejas y hombreras de hueso
    const k = new StaticKit(); for (const s of [1, -1]) { k.add(new THREE.ConeGeometry(0.017, 0.08, 6), '#f4ecd8', [s * 0.042, 0.055, 0.125], [0.25, 0, s * -0.12]); k.add(new THREE.ConeGeometry(0.035, 0.17, 6), L.skin, [s * 0.18, 0.14, -0.01], [0, 0, s * -1.25]); } if (chief) for (const s of [1, -1]) k.add(new THREE.ConeGeometry(0.035, 0.24, 7), '#e6dcc8', [s * 0.12, 0.29, 0.02], [0, 0, s * -0.55]); const h = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true })), 0.5); B.head.add(h);
    for (const [b, s] of [['armL', 1], ['armR', -1]] as const) { const q = new StaticKit(); q.ball(0.13, chief ? '#5a5564' : '#8a7a68', [s * 0.02, 0.01, 0], [1.1, 0.8, 1.1], 10); for (let i = 0; i < (chief ? 3 : 1); i++) q.add(new THREE.ConeGeometry(0.03, 0.15, 6), '#e6dcc8', [s * 0.06, 0.12, (i - (chief ? 1 : 0)) * 0.07], [0, 0, -s * 0.5]); const o = withOutline(new THREE.Mesh(q.build(), toon({ vertexColors: true })), 0.5); (B as unknown as Record<string, THREE.Object3D>)[b]?.add(o); }
    const o = { gravity: 26, drag: 2.3, back: 0.12, flutter: 1 }; if (chief) this.chains.push(new Chain(this.m.rig, ['capeL1', 'capeL2', 'capeL3', 'capeL4'], o), new Chain(this.m.rig, ['capeR1', 'capeR2', 'capeR3', 'capeR4'], o));
    const r = new StaticKit(); r.add(new THREE.DodecahedronGeometry(0.3), '#8a8278', [0, 0, 0], [0.4, 0.3, 0], { top: '#a39a8c' }); this.rock = withOutline(new THREE.Mesh(r.build(), toon({ vertexColors: true })), 0.7); this.rock.position.set(0, 2.45, 0.1); this.rock.visible = false; this.body.add(this.rock);
  }
  animate(dt: number): void {
    const e = this.e, T: Pose = { ...REST }, set = (o: Partial<Pose>) => Object.assign(T, o), sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), vx = e.vel.x * cos - e.vel.z * sin, vz = e.vel.x * sin + e.vel.z * cos; let rate = 14;
    if (e.state !== this.was) { this.was = e.state; this.total = Math.max(0.05, e.timer); } const u = clamp(1 - e.timer / this.total, 0, 1), hunting = e.state !== 'idle' && e.state !== 'return';
    set({ hy: -0.07 + Math.sin(this.t * 1.7) * 0.01, sPitch: 0.2, nPitch: -0.16, lx: 0.17, rx: -0.17, lz: 0.08, rz: -0.08, Lx: 0.16, Ly: -0.3, Lz: 0.12, Le: 0.7, Rx: -0.2, Ry: hunting ? -0.12 : -0.34, Rz: 0.16, Re: 0.7, bx: -0.25, by: hunting ? 0.9 : 0.2, bz: 0.4 });
    if (!e.onGround || e.state === 'leap') { set({ hy: 0, ly: 0.36, lz: 0.22, lp: 0.6, ry: 0.2, rz: -0.2, rp: 1, sPitch: 0.3, Lx: 0.2, Ly: 0.34, Lz: 0.05, Rx: -0.05, Ry: 0.46, Rz: -0.05, bx: 0, by: 0.5, bz: -0.9 }); rate = 18; }
    else if (e.speed > 0.6) { stride(this.phase / 0.62, vx / e.speed, vz / e.speed, 0.34, 0.16, 0.11, T); T.sRoll = Math.sin(this.phase / 0.62) * 0.08; T.hy = -0.09 + Math.abs(Math.sin(this.phase / 0.62)) * 0.05; }
    if (e.state === 'windup') { const s = Math.sin(this.t * 50) * 0.01; set({ hYaw: -0.5, sYaw: -0.6, nYaw: 0.9, sPitch: -0.12, Rx: -0.2 + s, Ry: 0.42, Rz: -0.22, Re: 0.5, bx: -0.2, by: 0.45, bz: -0.9, Lx: 0.1, Ly: 0.05, Lz: 0.36, lz: 0.26, rz: -0.24, hy: -0.12 }); rate = 16; }
    if (e.state === 'axe') { const q = easeOut(clamp(u * 1.6, 0, 1)); set({ hYaw: lerp(-0.4, 0.4, q), sYaw: lerp(-0.5, 0.6, q), nYaw: lerp(0.6, -0.5, q), sPitch: lerp(0, 0.55, q), Rx: lerp(-0.15, 0.2, q), Ry: lerp(0.42, -0.2, q), Rz: lerp(0, 0.44, q), Re: 0.3, bx: lerp(0, 0.5, q), by: lerp(0.8, -0.6, q), bz: lerp(-0.3, 0.8, q), Lx: 0.2, Ly: -0.3, Lz: -0.2, lz: 0.32, rz: -0.28, hy: -0.18 }); rate = 45; }
    if (e.state === 'aim') { const q = clamp(u * 1.4, 0, 1); set({ sPitch: lerp(0.2, -0.25, q), nPitch: 0.1, Lx: 0.14, Ly: lerp(0, 0.48, q), Lz: lerp(0.2, 0.02, q), Rx: -0.14, Ry: lerp(0, 0.48, q), Rz: lerp(0.2, 0.02, q), bx: -1, by: 0.3, bz: 0 }); }
    if (e.state === 'summon') set({ sPitch: -0.3, nPitch: -0.5, Lx: 0.34, Ly: 0.3, Lz: 0.1, Rx: -0.3, Ry: 0.46, Rz: 0, bx: 0, by: 1, bz: 0 }); if (e.state === 'mark') { set({ hy: -0.3, sPitch: 0.5, nPitch: -0.5, Lx: 0.26, Ly: -0.3, Lz: -0.2, Rx: -0.26, Ry: -0.25, Rz: -0.2 }); rate = 18; }
    if (e.stun > 0) set({ sPitch: 0.5, nPitch: 0.4, Ly: -0.42, Ry: -0.42, Lz: 0.12, Rz: 0.12, hy: -0.2, by: -0.8, bz: 0.4 }); if (e.state === 'recover' && e.spawn.elite) set({ sPitch: 0.42, hy: -0.2, Ry: -0.36, by: -0.7, bz: 0.6 });
    this.rock.visible = e.state === 'aim' && u > 0.15; const f = 1 - Math.exp(-rate * dt); for (const k of KEYS) this.pose[k] += (T[k] - this.pose[k]) * f; applyPose(this.m.rig, this.pose); if (this.chains.length) { this.m.group.updateMatrixWorld(true); for (const c of this.chains) c.update(dt, this.t); }
  }
}
