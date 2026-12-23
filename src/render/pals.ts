// Hadas aliadas y rastro de mariposas de la Maga.
import * as THREE from 'three';
import type { Game } from '../sim/game.ts';
import { MeshBuilder, type Weight } from './geometry.ts';
import { halo } from './props-view.ts';
import { strip } from './trees.ts';
import { toon } from './toon.ts';

const W: Weight = [[0, 1]];
export const WING_COLORS = ['#7fd8ff', '#c08bff', '#ffffff', '#ff9ad8', '#9fffe0', '#ffe08a', '#a8b8ff', '#d8a8ff', '#ffe14a'];
export function wingGeometry(): THREE.ShapeGeometry { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.1, 0.28, 0.36, 0.3, 0.32, 0.08); s.bezierCurveTo(0.28, -0.02, 0.12, -0.02, 0, 0); s.bezierCurveTo(0.1, -0.05, 0.24, -0.14, 0.17, -0.23); s.bezierCurveTo(0.08, -0.24, 0.02, -0.1, 0, 0); return new THREE.ShapeGeometry(s, 8); }
let wings: THREE.ShapeGeometry | null = null;
export class Butterfly {
  readonly g = new THREE.Group(); private w: THREE.Mesh[] = [];
  constructor(c: string, size = 1) { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }), geo = (wings ??= wingGeometry()); for (const s of [1, -1]) { const w = new THREE.Mesh(geo, m); w.scale.x = s; w.rotation.x = -Math.PI / 2; const h = new THREE.Group(); h.add(w); this.g.add(h); this.w.push(w); } this.g.add(halo(c, 0.8, 0.4)); this.g.scale.setScalar(size); }
  flap(t: number): void { this.g.children[0].rotation.z = Math.sin(t * 26) * 0.9; this.g.children[1].rotation.z = -Math.sin(t * 26) * 0.9; }
}

export class PalsView {
  private fairies: { g: THREE.Group; wings: THREE.Mesh[]; h: THREE.Sprite }[] = []; private orbs: Butterfly[] = [];
  constructor(scene: THREE.Scene) {
    for (const dress of ['#8ff0a0', '#ffe27a']) {
      const g = new THREE.Group(), b = new MeshBuilder().tube([{ y: 0.42, rx: 0.02, rz: 0.02, w: W }, { y: 0.36, rx: 0.05, rz: 0.04, w: W }, { y: 0.24, rx: 0.05, rz: 0.045, w: W }, { y: 0.06, rx: 0.13, rz: 0.12, w: W }], dress, { seg: 10 }).add(new THREE.SphereGeometry(0.08, 12, 9), '#cfeaff', W, { at: [0, 0.5, 0] }).add(new THREE.SphereGeometry(0.088, 12, 9), dress, W, { at: [0, 0.52, -0.015], deform: (v) => { if (v.z > 0.01 && v.y < 0.03) v.z *= 0.3; } }); b.strand([0, 0.58, -0.05], [0, 0.66, -0.1], [0, 0.5, -0.17], [0.03, 0.03, 0.004], dress, W);
      const m = new THREE.Mesh(strip(b.build()), toon({ vertexColors: true, rim: 0.6 })); g.add(m); const wm = new THREE.MeshBasicMaterial({ color: '#eaf8ff', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }), wings = [1, -1].map((s) => { const w = new THREE.Mesh(wingGeometry(), wm); w.scale.set(s, 1.1, 1); w.position.set(0, 0.36, -0.05); g.add(w); return w; }), h = halo(dress, 1.3, 0.6); h.position.y = 0.3; g.add(h); g.visible = false; scene.add(g); this.fairies.push({ g, wings, h });
    }
    for (let i = 0; i < 8; i++) { const b = new Butterfly(WING_COLORS[i]); b.g.visible = false; scene.add(b.g); this.orbs.push(b); }
  }
  update(t: number, g: Game): void {
    const k = g.player.kits.maga, c = g.player.center;
    this.fairies.forEach((f, i) => { const s = k.fairies?.list[i]; f.g.visible = !!s; if (!s) return; f.g.position.set(s.pos.x, s.pos.y - 0.3 + Math.sin(t * 4 + i) * 0.05, s.pos.z); f.g.rotation.y = Math.atan2(c.x - s.pos.x, c.z - s.pos.z) + (s.role === 'ataca' ? Math.PI : 0); f.wings.forEach((w, q) => { w.rotation.y = (q ? 1 : -1) * (0.3 + Math.abs(Math.sin(t * 30)) * 0.9); }); f.h.scale.setScalar(1.3 + s.glow * 1.2); (f.h.material as THREE.SpriteMaterial).opacity = 0.5 + s.glow * 0.4 + (k.fairies!.life < 3 ? Math.sin(t * 18) * 0.3 : 0); });
    const tr = k.trail; this.orbs.forEach((o, i) => { o.g.visible = !!tr && i < tr.n; if (!tr || i >= tr.n) return; const a = tr.spin + (i / Math.max(1, tr.n)) * Math.PI * 2; o.g.position.set(c.x + Math.sin(a) * 1.25, c.y + Math.sin(a * 2 + i) * 0.5, c.z + Math.cos(a) * 1.25); o.g.rotation.y = a + Math.PI / 2; o.flap(t + i); });
  }
}
