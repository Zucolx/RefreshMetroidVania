// Lo común a todos los modelos de enemigo: aplastarse, girar, destellar.
import * as THREE from 'three';
import { damp } from '../core/math.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import type { Game } from '../sim/game.ts';
import type { MeshBuilder } from './geometry.ts';
import { toon, withOutline } from './toon.ts';

export abstract class EnemyView {
  readonly group = new THREE.Group();
  protected body = new THREE.Group();
  protected mats: THREE.MeshToonMaterial[] = [];
  protected t = Math.random() * 9; protected phase = 0;
  private squash = 0; private lastFlash = 0; private spin = 0;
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
    const f = e.flash > 0 ? 0.85 : 0, pr = e.parryT > 0 ? 0.55 : 0;
    for (const m of this.mats) m.emissive.setRGB(Math.max(f, pr), Math.max(f, pr * 0.8), Math.max(f, pr * 0.25));
  }
}
