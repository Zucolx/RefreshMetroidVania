// Armas de la Maga y el Artificiero: bastón, cadena de eslabones y gancho.
import * as THREE from 'three';
import { clamp } from '../core/math.ts';
import type { Attack, Hook } from '../sim/kits/kit.ts';
import { halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

/** Bastón: el eje es la «hoja» de la mano (+z). */
export function buildStaff(): { group: THREE.Group; gem: THREE.Mesh; glow: THREE.Sprite } {
  const k = new StaticKit(); k.cyl(0.02, 0.026, 1.55, '#7a5a3a', [0, 0.18, 0], undefined, 8); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.add(new THREE.TorusGeometry(0.1, 0.014, 5, 10, 2), '#c5a059', [Math.sin(a) * 0.02, 1.02, Math.cos(a) * 0.02], [0, a, 0.4]); } k.cyl(0.03, 0.03, 0.05, '#c5a059', [0, 0.92, 0], undefined, 8);
  const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.4 })), 0.6); m.castShadow = true;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075).scale(0.8, 1.5, 0.8), new THREE.MeshBasicMaterial({ color: '#9fe8ff' })), glow = halo('#9fe8ff', 0.9, 0.7); gem.position.y = glow.position.y = 1.07;
  const g = new THREE.Group(), w = new THREE.Group(); g.add(m, gem, glow); g.rotation.x = Math.PI / 2; g.position.set(0, -0.07, 0.02); w.add(g); return { group: w, gem, glow };
}

/** Brocha grande de la Slime Rosa. `paint` es el pelo mojado. */
export function buildBrush(): { group: THREE.Group; paint: THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial>; glow: THREE.Sprite; length: number } {
  const k = new StaticKit(); k.cyl(0.022, 0.034, 1.05, '#c08a54', [0, 0.18, 0], undefined, 9); k.ball(0.036, '#8a5a34', [0, -0.36, 0], [1, 1, 1], 9); k.cyl(0.062, 0.04, 0.16, '#d8dce8', [0, 0.76, 0], undefined, 14); for (const y of [0.71, 0.8]) k.cyl(0.066, 0.066, 0.02, '#a8aebe', [0, y, 0], undefined, 14); const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.5 })), 0.6); m.castShadow = true;
  const g0 = new THREE.SphereGeometry(0.1, 18, 14), p = g0.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.1, a = Math.atan2(p.getX(i), p.getZ(i)), f = (y > 0 ? 1 - y * y * 0.55 : 0.9) * (1 + 0.07 * Math.sin(a * 9)); p.setXYZ(i, p.getX(i) * f, y > 0 ? y * 0.27 : y * 0.08, p.getZ(i) * f * 0.72); } g0.computeVertexNormals(); const paint = new THREE.Mesh(g0, toon({ color: '#ff5a7a', rim: 1 })); paint.position.y = 0.9; paint.castShadow = true; const glow = halo('#ff5a7a', 0.9, 0); glow.position.y = 1.02;
  const g = new THREE.Group(), w = new THREE.Group(); g.add(m, withOutline(paint, 0.6), glow); g.rotation.x = Math.PI / 2; g.position.set(0, -0.07, 0.02); w.add(g); return { group: w, paint, glow, length: 1.18 };
}

const LINKS = 70, V = () => new THREE.Vector3();
/** Cadena de eslabones a lo largo de una curva. */
export class ChainView {
  readonly mesh: THREE.InstancedMesh; readonly head: THREE.Mesh; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private Z = new THREE.Vector3(0, 0, 1); private D = V(); private R = new THREE.Quaternion(); private S = new THREE.Vector3(1, 1, 1);
  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.052, 0.017, 5, 9).scale(0.72, 1, 1).rotateX(Math.PI / 2), toon({ color: '#c3cad6', rim: 0.8 }), LINKS); this.mesh.frustumCulled = false; this.mesh.castShadow = true; scene.add(this.mesh);
    const k = new StaticKit(); k.add(new THREE.TorusGeometry(0.12, 0.035, 6, 12, 4.2), '#d9a441', [0, 0, 0.1], [0, 0, 2.2]); k.add(new THREE.ConeGeometry(0.06, 0.16, 6), '#eef2fa', [0.1, 0.09, 0.1], [0, 0, 1]); k.cyl(0.04, 0.04, 0.1, '#8a8f9a', [0, 0, -0.02], [Math.PI / 2, 0, 0], 8); this.head = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.6 })), 0.6); scene.add(this.head);
  }
  /** Coloca los eslabones: `at(s)` da el punto de la curva para s en 0…1. */
  draw(at: (s: number, out: THREE.Vector3) => void, length: number): void {
    const n = Math.min(LINKS, Math.max(2, Math.round(length / 0.115))), A = V(), B = V(); at(0, A);
    for (let i = 0; i < n; i++) { at((i + 1) / n, B); this.D.copy(B).sub(A); if (this.D.lengthSq() < 1e-8) this.D.set(0, 0, 1); this.D.normalize(); this.Q.setFromUnitVectors(this.Z, this.D).multiply(this.R.setFromAxisAngle(this.Z, i % 2 ? Math.PI / 2 : 0)); this.M.compose(A.lerp(B, 0.5), this.Q, this.S); this.mesh.setMatrixAt(i, this.M); A.copy(B); }
    this.mesh.count = n; this.mesh.visible = true; this.mesh.instanceMatrix.needsUpdate = true; this.head.visible = true; this.head.position.copy(B); this.head.quaternion.setFromUnitVectors(this.Z, this.D);
  }
  hide(): void { this.mesh.visible = this.head.visible = false; }

  /** Latigazos: la punta se retrasa al principio y restalla al final. */
  whip(a: Attack, hand: THREE.Vector3, yaw: number, range: number): void {
    const u = clamp(a.t / a.dur, 0, 1), e = 1 - (1 - u) ** 2, ext = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.86 + 0.14, L = range * (a.type === 'whip3' ? 1.12 : 1) * ext, F = V().set(Math.sin(yaw), 0, Math.cos(yaw)), X = V().set(Math.cos(yaw), 0, -Math.sin(yaw));
    if (a.type === 'lasso') { const sp = u * Math.PI * 5; this.draw((s, o) => { const q = sp - s * 1.5, r = s * 3.2 * ext; o.set(hand.x + Math.sin(q) * r, hand.y + 0.35 + s * 0.5, hand.z + Math.cos(q) * r); }, 3.2 * ext + 0.6); return; }
    const over = a.type === 'whip2', from = over ? 2.2 : a.type === 'whip1' ? -1.5 : 1.5, to = over ? -0.25 : a.type === 'whip1' ? 1.2 : -1.2, base = from + (to - from) * e, dir = Math.sign(to - from);
    this.draw((s, o) => { const q = base - dir * (1 - u) * 1.5 * s * s + Math.sin(s * 9 - u * 16) * 0.12 * (1 - u); o.copy(hand).addScaledVector(F, Math.cos(q) * L * s); if (over) o.y += Math.sin(q) * L * s; else { o.addScaledVector(X, Math.sin(q) * L * s); o.y += (a.type === 'whip3' ? 0.9 * s * e : -0.25 * s) + Math.sin(s * 3.1) * 0.12; } }, L + 0.3);
  }
  hook(h: Hook, hand: THREE.Vector3, t: number): void {
    const T = V().set(h.pos.x, h.pos.y, h.pos.z), d = T.distanceTo(hand), slack = h.phase === 'out' ? 0.35 : h.phase === 'back' ? 0.5 : 0.02;
    this.draw((s, o) => { o.copy(hand).lerp(T, s); const w = Math.sin(s * Math.PI) * slack; o.y += Math.sin(s * 13 - t * 40) * w; o.x += Math.cos(s * 11 - t * 36) * w * 0.7; }, d);
  }
}
