// Brújula Destinofortuna: flota junto al hombro y, ya cerca, un brillo dorado marca el tesoro.
import * as THREE from 'three';
import { damp } from '../core/math.ts';
import type { Game } from '../sim/game.ts';
import type { Find } from '../sim/compass.ts';
import { column, halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

export const FIND_COLORS: Record<Find, string> = { corazon: '#ff5a80', mana: '#5ab0ff', cofre: '#ffd27a', gema: '#d49aff', partitura: '#ffe9b0' };
export class CompassView {
  private g = new THREE.Group(); private needle: THREE.Group; private spark = new THREE.Group(); private ray: ReturnType<typeof column>; private glow: THREE.Sprite; private gem: THREE.Mesh; private k = 0; private a = 0;
  constructor(scene: THREE.Scene) {
    const b = new StaticKit(); b.cyl(0.15, 0.13, 0.05, '#c9973f', [0, 0, 0], undefined, 24); b.cyl(0.125, 0.125, 0.012, '#f7efdc', [0, 0.027, 0], undefined, 24); b.add(new THREE.TorusGeometry(0.142, 0.018, 8, 26), '#e8bf62', [0, 0.024, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.box(0.008, 0.006, i % 2 ? 0.02 : 0.036, '#7a1c33', [Math.sin(a) * 0.1, 0.035, Math.cos(a) * 0.1], [0, a, 0]); } b.add(new THREE.TorusGeometry(0.035, 0.011, 6, 14), '#e8bf62', [0, 0.005, -0.185], [Math.PI / 2, 0, 0]);
    const body = withOutline(new THREE.Mesh(b.build(), toon({ vertexColors: true, rim: 0.7 })), 0.5); this.needle = new THREE.Group(); const n = new StaticKit(); n.add(new THREE.ConeGeometry(0.022, 0.1, 4).rotateX(Math.PI / 2), '#7a1c33', [0, 0, 0.05]); n.add(new THREE.ConeGeometry(0.018, 0.075, 4).rotateX(-Math.PI / 2), '#8d93a3', [0, 0, -0.037]); this.needle.add(new THREE.Mesh(n.build(), toon({ vertexColors: true, rim: 0.6 }))); this.needle.position.y = 0.046; this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.02), new THREE.MeshBasicMaterial({ color: '#ffd27a' })); this.gem.position.y = 0.06;
    this.g.add(body, this.needle, this.gem, halo('#ffe2a0', 0.6, 0.35)); this.g.visible = false; scene.add(this.g); this.ray = column(0.7, 7, '#ffe2a0', 8); this.glow = halo('#ffe2a0', 3, 0.5); this.glow.position.y = 0.8; this.spark.add(this.ray, this.glow); this.spark.visible = false; scene.add(this.spark);
  }
  update(dt: number, t: number, g: Game): void {
    const c = g.compass, p = g.player, on = !!c.target && !p.dead && !p.kit.riding && g.aimT <= 0 && !g.story?.busy && !p.resting && !g.idle.solo; this.k = damp(this.k, on ? 1 : 0, 9, dt); this.g.visible = this.k > 0.03;
    if (c.target) {
      const o = c.target.pos, s = Math.sin(p.yaw), q = Math.cos(p.yaw); this.g.position.set(p.pos.x + q * 0.52 + s * 0.2, p.pos.y + 1.28 + Math.sin(t * 2.1) * 0.035, p.pos.z - s * 0.52 + q * 0.2); this.g.scale.setScalar(this.k * 1.05); this.g.rotation.set(0.42 * q, 0, -0.42 * s);
      const w = Math.atan2(o.x - p.pos.x, o.z - p.pos.z); this.a += Math.atan2(Math.sin(w - this.a), Math.cos(w - this.a)) * Math.min(1, dt * 9); this.needle.rotation.y = this.a + Math.sin(t * 13) * 0.05 * (0.3 + c.heat); const C = FIND_COLORS[c.find]; (this.gem.material as THREE.MeshBasicMaterial).color.set(C); this.gem.scale.setScalar(1 + c.heat * (0.6 + Math.sin(t * (6 + c.heat * 14)) * 0.4));
      const near = c.dist < 24; this.spark.visible = near; if (near) { this.spark.position.set(o.x, o.y, o.z); const a = Math.min(1, (24 - c.dist) / 8); this.ray.material.uniforms.t.value = t; this.ray.material.uniforms.a.value = 0.8 * a; this.ray.material.uniforms.c.value.set(C); this.glow.material.color.set(C); this.glow.material.opacity = (0.3 + Math.sin(t * 5) * 0.12) * a; }
    } else this.spark.visible = false;
  }
}
