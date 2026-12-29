// Frascos con patas y cepillos de fregar: los criados de la casa de la bruja.
import * as THREE from 'three';
import { clamp, damp } from '../core/math.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import type { Brush, Phial } from '../sim/enemies/lair.ts';
import { EnemyView } from './enemy-base.ts';
import { piece } from './forge-view.ts';
import { limb } from './harbor-buildings.ts';
import { halo } from './props-view.ts';
import type { StaticKit } from './static-kit.ts';

type V = [number, number, number];
const PI = Math.PI, GLASS = '#b8ccd4', GOLD = '#c5a059', WIRE = '#4a4856', BRISTLE = '#d8b878', WOOD = '#9a5f3e', WOOD2 = '#b87850';

/** Frasco: panza de cristal con el líquido vivo, corcho calado como una gorra y patas de alambre. */
export class PhialView extends EnemyView {
  private pot: THREE.Group; private liquid: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private glow = halo('#ff5a3a', 2, 0.35); private legs: THREE.Group[] = []; private eyes: THREE.Mesh[] = []; private cork: THREE.Group; private bubbles: THREE.Mesh[] = [];
  constructor(e: Enemy) {
    super(e); const P = (key: string, to: THREE.Object3D, f: (k: StaticKit) => void, p: V = [0, 0, 0], o = 0.7) => piece('frasco ' + key, to, this.mats, f, p, o); this.pot = new THREE.Group(); this.pot.position.y = 0.36; this.body.add(this.pot);
    P('cristal', this.pot, (k) => { k.add(new THREE.LatheGeometry([[0.36, 0.5], [0.24, 0.66], [0.16, 0.74], [0.155, 0.9], [0.21, 0.92], [0.21, 0.98], [0.15, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 22), GLASS); k.add(new THREE.SphereGeometry(0.44, 22, 8, 0, PI * 2, 2.35, 0.8).translate(0, 0.36, 0), GLASS); k.add(new THREE.TorusGeometry(0.165, 0.03, 6, 20).rotateX(PI / 2), GOLD, [0, 0.8, 0]); k.add(limb([[-0.36, 0.52, 0.16], [-0.4, 0.38, 0.2], [-0.36, 0.22, 0.2]], 0.025, 0.012, 8, 5), '#ffffff'); });
    this.liquid = new THREE.Mesh(new THREE.SphereGeometry(0.43, 22, 16), new THREE.MeshBasicMaterial({ color: '#ff4a2a' })); this.liquid.position.y = 0.36; this.glow.position.y = 0.4; this.pot.add(this.liquid, this.glow); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 })); this.bubbles.push(b); this.pot.add(b); }
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 11).scale(0.9, 1.15, 0.5), new THREE.MeshBasicMaterial({ color: '#fff8e4' })), b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8).scale(0.9, 1.2, 0.5), new THREE.MeshBasicMaterial({ color: '#1a1016' })); b.position.z = 0.045; w.add(b); w.position.set(s * 0.15, 0.44, 0.38); this.eyes.push(w); this.pot.add(w); const l = P('ceja', this.pot, (k) => k.box(0.17, 0.045, 0.05, '#2a1a20', [0, 0, 0]), [s * 0.16, 0.6, 0.4], 0); l.rotation.z = -s * 0.42; }
    this.cork = P('corcho', this.pot, (k) => { k.cyl(0.18, 0.14, 0.2, '#c09262', [0, 0.06, 0], undefined, 14, { top: '#d8ae7c' }); for (let i = 0; i < 5; i++) k.ball(0.022, '#8a6240', [Math.sin(i * 2.4) * 0.15, 0.04 + (i % 3) * 0.04, Math.cos(i * 2.4) * 0.15], [1, 1, 1], 5); }, [0, 1.0, 0]);
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + PI / 3; this.legs.push(P('pata', this.body, (k) => { k.add(limb([[0, 0, 0], [0, 0.04, 0.16], [0, -0.2, 0.24], [0, -0.44, 0.17]], 0.03, 0.024, 12, 6), WIRE); k.ball(0.055, WIRE, [0, -0.43, 0.19], [1, 0.6, 1.5], 8); }, [Math.sin(a) * 0.2, 0.46, Math.cos(a) * 0.2])); this.legs[i].rotation.y = a; }
  }
  animate(dt: number): void {
    const e = this.e as Phial, t = this.t, c = e.sour ? '#7ae04a' : '#ff4a2a', hot = e.swell; this.liquid.material.color.set(c); if (hot > 0.1 && Math.sin(t * 40) > 0) this.liquid.material.color.set('#fff0c0'); this.glow.material.color.set(c); this.glow.material.opacity = 0.32 + hot * 0.5; this.glow.scale.setScalar(2 + hot * 1.6); const air = !e.onGround, v = e.vel.y, fl = e.state === 'flung'; this.pot.scale.set(1 + hot * 0.28 - (air ? 0.06 : 0), 1 + hot * 0.16 + (air ? 0.1 : -0.06), 1 + hot * 0.28 - (air ? 0.06 : 0)); if (fl) { this.pot.rotation.x -= dt * 16; this.pot.position.y = 0.2; } else { this.pot.rotation.x = damp(this.pot.rotation.x % (PI * 2), clamp(v * 0.02, -0.25, 0.25), 12, dt); this.pot.position.y = 0.36; } this.pot.rotation.z = Math.sin(t * (4 + hot * 30)) * (0.05 + hot * 0.05); this.legs.forEach((l, i) => { l.rotation.x = air ? -0.5 : e.speed > 0.5 ? Math.sin(t * 15 + i * 2.1) * 0.4 : 0; }); this.eyes.forEach((q) => { q.scale.y = t % 3.7 < 0.1 ? 0.1 : hot > 0.2 ? 1.25 : 1; }); this.cork.position.y = 1 + hot * 0.07 * Math.abs(Math.sin(t * 24)); this.bubbles.forEach((b, i) => { const u = (t * (0.5 + hot * 2) + i * 0.27) % 1; b.position.set(Math.sin(i * 2.6 + t) * 0.2, 0.16 + u * 0.46, 0.3 + Math.cos(i * 3) * 0.08); b.scale.setScalar(0.5 + u); });
  }
}
/** Cepillo: madera barnizada, cerdas que se erizan y ojos en los tornillos. */
export class BrushView extends EnemyView {
  private back = new THREE.Group(); private hair: THREE.Group[] = []; private eyes: THREE.Group[] = []; private feet: THREE.Group[] = [];
  constructor(e: Enemy) {
    super(e); const P = (key: string, to: THREE.Object3D, f: (k: StaticKit) => void, p: V = [0, 0, 0], o = 0.75) => piece('cepillo ' + key, to, this.mats, f, p, o); this.body.add(this.back); this.back.position.y = 0.82; P('lomo', this.back, (k) => { const S = new THREE.Shape(); S.moveTo(-0.44, -0.9); S.quadraticCurveTo(-0.6, 0, -0.44, 0.88); S.quadraticCurveTo(0, 1.16, 0.44, 0.88); S.quadraticCurveTo(0.6, 0, 0.44, -0.9); S.quadraticCurveTo(0, -1.12, -0.44, -0.9); k.add(new THREE.ExtrudeGeometry(S, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3, curveSegments: 14 }).rotateX(PI / 2).translate(0, 0.14, 0), WOOD, [0, 0, 0], undefined, { top: WOOD2, grain: (x, _y, z) => 0.92 + 0.12 * Math.sin(x * 22 + Math.sin(z * 4) * 2) }); k.add(new THREE.SphereGeometry(1, 20, 10).scale(0.4, 0.16, 0.72), WOOD2, [0, 0.2, -0.05]); k.add(new THREE.TorusGeometry(0.1, 0.035, 6, 14).rotateX(PI / 2), GOLD, [0, 0.24, -0.82]); });
    for (let j = 0; j < 5; j++) { const z = -0.76 + j * 0.38; this.hair.push(P('cerdas ' + (j % 2), this.back, (k) => { for (let i = 0; i < 7; i++) { const x = -0.42 + i * 0.14, w = Math.sin(i * 3 + j) * 0.05; k.add(limb([[x * 0.86, 0, 0], [x, -0.3, w], [x * 1.22, -0.72, w * 2.4]], 0.085, 0.05, 6, 6), i % 2 ? BRISTLE : '#c8a464'); } }, [0, -0.06, z], 0.6)); }
    for (const s of [-1, 1]) { const g = P('ojo', this.back, (k) => { k.cyl(0.17, 0.19, 0.12, '#8a8898', [0, 0, 0], [PI / 2, 0, 0], 16); }, [s * 0.24, 0.12, 0.98], 0.5), w = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10).scale(1, 1, 0.5), new THREE.MeshBasicMaterial({ color: '#fff4c8' })), b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#1a1016' })); w.position.z = 0.05; b.position.z = 0.115; g.add(w, b); g.rotation.z = s * 0.4; this.eyes.push(g); }
    P('boca', this.back, (k) => { for (let i = 0; i < 6; i++) k.add(new THREE.ConeGeometry(0.05, 0.15, 4), '#f4ead0', [-0.25 + i * 0.1, -0.1, 1], [PI, 0, 0]); }, [0, 0, 0], 0.4);
  }
  animate(dt: number): void {
    const e = this.e as Brush, t = this.t, up = e.state === 'windup' ? 1 : 0, go = e.state === 'charge' ? 1 : 0, k = clamp(e.over, 0, 1), run = Math.min(1, e.speed / 6); this.back.rotation.set(damp(this.back.rotation.x, -up * 0.42 + go * 0.16, 12, dt), 0, k * PI + Math.sin(t * 9) * 0.08 * (k > 0.5 ? 1 : 0)); this.back.position.y = 0.82 - k * 0.42 + Math.abs(Math.sin(t * 16)) * 0.06 * run * (1 - k) + up * 0.12; this.back.position.x = up * Math.sin(t * 50) * 0.03; this.hair.forEach((h, i) => { h.rotation.x = (go ? 0.5 : Math.sin(t * 17 + i * 1.3) * 0.34 * run) + up * (i < 2 ? 0.3 : -0.3) + (k > 0.5 ? Math.sin(t * 13 + i * 2) * 0.4 : 0); h.scale.set(1 + up * 0.18, 1 + up * 0.1, 1); }); this.eyes.forEach((g, i) => { g.children[g.children.length - 1].rotation.z = k > 0.5 ? t * 7 * (i ? 1 : -1) : 0; }); void this.feet;
  }
}
