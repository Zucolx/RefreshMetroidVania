import * as THREE from 'three';
import type { Enemy } from '../sim/enemies/enemy.ts';
import { EnemyView } from './enemy-base.ts';
import { MeshBuilder, type Weight } from './geometry.ts';

const W: Weight = [[0, 1]];
/** Rana hechizada, con un gorrito de maga. */
export class FrogView extends EnemyView {
  private legs: THREE.Group[] = [];
  constructor(e: Enemy) {
    super(e); const G = '#6fc24a', L = '#d8f0a0', b = new MeshBuilder().add(new THREE.SphereGeometry(1, 16, 11), G, W, { at: [0, 0.27, 0], scale: [0.29, 0.22, 0.33] }).add(new THREE.SphereGeometry(1, 14, 9), L, W, { at: [0, 0.2, 0.05], scale: [0.25, 0.16, 0.3] });
    for (const s of [1, -1]) b.add(new THREE.SphereGeometry(0.09, 10, 8), G, W, { at: [s * 0.14, 0.45, 0.14] }).add(new THREE.SphereGeometry(0.06, 9, 7), '#ffffff', W, { at: [s * 0.15, 0.46, 0.2] }).add(new THREE.SphereGeometry(0.032, 8, 6), '#1a1a2a', W, { at: [s * 0.15, 0.46, 0.25] });
    b.strand([0, 0.46, 0], [0.02, 0.62, -0.02], [-0.05, 0.72, -0.1], [0.1, 0.055, 0.005], '#4a3a9a', W, { seg: 10 }).add(new THREE.CylinderGeometry(0.17, 0.18, 0.02, 14), '#4a3a9a', W, { at: [0, 0.46, 0] }); this.part(this.body, b);
    for (const s of [1, -1]) this.legs.push(this.part(this.body, new MeshBuilder().strand([0, 0.05, 0], [s * 0.2, 0.12, -0.12], [s * 0.14, -0.14, 0.06], [0.1, 0.07, 0.05], G, W).add(new THREE.SphereGeometry(1, 8, 6), G, W, { at: [s * 0.15, -0.16, 0.12], scale: [0.07, 0.025, 0.12] }), s * 0.2, 0.18, -0.12));
  }
  animate(): void { const up = !this.e.onGround; for (const l of this.legs) l.rotation.x = up ? 0.9 : Math.sin(this.t * 9) * 0.05; this.body.rotation.x += up ? -0.3 : 0; }
}
