// Lo común a todos los modelos de enemigo: aplastarse, girar, destellar.
import * as THREE from 'three';
import { damp } from '../core/math.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import type { Game } from '../sim/game.ts';
import type { MeshBuilder } from './geometry.ts';
import { toon, withOutline } from './toon.ts';

/** Ojo en rombo de los poseídos. */
function pupil(): THREE.Group {
  const g = new THREE.Group(), add = (c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), new THREE.MeshBasicMaterial({ color: c })); m.scale.set(x, y, z); g.add(m); }; add('#1a0a2a', 0.27, 0.15, 0.09); add('#4a1f7a', 0.225, 0.115, 0.1);
  const r = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#d9a8ff' })); r.scale.set(0.095, 0.14, 0.13); const k = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#12040e' })); k.scale.set(0.028, 0.085, 0.15); g.add(r, k); return g;
}
export abstract class EnemyView {
  readonly group = new THREE.Group();
  protected body = new THREE.Group();
  protected mats: THREE.MeshToonMaterial[] = [];
  protected t = Math.random() * 9; protected phase = 0;
  private mark: THREE.Group | null = null; private squash = 0; private lastFlash = 0; private spin = 0;
  e: Enemy;
  /** Tiempo pendiente de animar (de lejos se actualiza a saltos). */
  owed = 0; owedSim = 0;
  constructor(e: Enemy) { this.e = e; this.group.add(this.body); }
  /** El modelo pasa a otro enemigo del mismo tipo (ver `reserva` en view.ts). */
  adopt(e: Enemy): void { this.e = e; this.squash = this.lastFlash = this.spin = this.owed = this.owedSim = 0; this.group.visible = true; }
  protected part(parent: THREE.Object3D, b: MeshBuilder, x = 0, y = 0, z = 0, outline = 1): THREE.Group {
    const m = toon({ vertexColors: true }), mesh = withOutline(new THREE.Mesh(b.build(), m), outline); mesh.castShadow = mesh.receiveShadow = true;
    this.mats.push(m);
    const g = new THREE.Group(); g.position.set(x, y, z); g.add(mesh); parent.add(g); return g;
  }
  abstract animate(dt: number, g: Game): void;
  update(dt: number, simDt: number, g: Game): void {
    const e = this.e; this.t += simDt; this.phase += e.speed * simDt;
    this.group.position.set(e.pos.x, e.pos.y, e.pos.z); this.group.rotation.y = e.yaw; this.group.scale.setScalar(e.scale);
    if (e.flash > this.lastFlash) this.squash = 1; this.lastFlash = e.flash; this.squash = damp(this.squash, 0, 11, dt);
    const s = this.squash * Math.cos(this.squash * 9) * 0.2;
    this.body.scale.set(1 + s, 1 - s, 1 + s);
    this.spin = e.flung > 0 ? this.spin - simDt * 13 : damp(this.spin, 0, 12, dt);
    this.body.rotation.x = this.spin;
    this.body.rotation.z = e.stun > 0 && e.flung <= 0 ? Math.sin(this.t * 14) * 0.09 : 0;
    this.animate(simDt, g);
    const f = e.flash > 0 ? (e.type === 'gato' ? 0.09 : e.radius > 1.1 ? 0.24 : 0.85) : 0, // a los enormes les basta un destello: en blanco entero no se ve nada
       pr = e.parryT > 0 ? (e.type === 'titere' || e.type === 'gato' ? 0 : 0.55) : 0, po = e.haunted ? (0.09 + 0.05 * Math.sin(this.t * 4)) * (e.boss ? 0.3 : 1) : 0;
    for (const m of this.mats) m.emissive.setRGB(Math.max(f, pr, po * 0.6), Math.max(f, pr * 0.8, po * 0.1), Math.max(f, pr * 0.25, po * 1.5));
    // La pupila del Ojo, flotando sobre el poseído
    if (e.haunted && !this.mark) { this.group.add((this.mark = pupil())); if (e.boss) this.mark.scale.multiplyScalar(2); } if (this.mark) { this.mark.visible = e.haunted && !e.concealed; this.mark.position.y = (e.height ?? 1.4) + 0.42 + Math.sin(this.t * 3) * 0.05; this.mark.rotation.y = Math.sin(this.t * 1.3) * 0.5; }
  }
}
