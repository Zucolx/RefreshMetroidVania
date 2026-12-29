// Mesas de descanso: pan, zumo, una vela y un estandarte que se ve de lejos.
import * as THREE from 'three';
import { awning, crystalView, type CrystalView } from './crystals.ts';
import { SEATS } from '../data/idles.ts';
import type { Level } from '../sim/level.ts';
import { StaticKit } from './static-kit.ts';
import { outlineMaterial, toon } from './toon.ts';

/** Todas las mesas comparten una sola geometría (y su contorno): dos dibujos por mesa en vez de treinta. */
/** Mesa a la que está sentado el equipo: su estandarte se quita de en medio. */
export const seated = { x: 1e9, z: 0 };
/** `awake`: ¿está despierto el cristal de esa mesa? */
export function buildTables(l: Level): { group: THREE.Group; update(t: number, cam?: THREE.Vector3, awake?: (name: string) => boolean): void } {
  const group = new THREE.Group(), flames: THREE.Mesh[] = [], gems: { v: CrystalView; name: string }[] = [], tent = l.tables.some((t) => t.crystal?.kind === 'torre') ? awning() : null, tents: { m: THREE.Object3D; x: number; z: number }[] = [], views: { g: THREE.Group; line: THREE.Object3D; pole: THREE.Object3D }[] = [];
  const k = new StaticKit(), cloth = new StaticKit(), pole = new StaticKit(), W = '#5a3f2a';
  k.cyl(0.75, 0.72, 0.08, '#7d5a3c', [0, 0.62, 0], undefined, 24); k.cyl(0.11, 0.17, 0.6, W, [0, 0.3, 0], undefined, 10); k.cyl(0.42, 0.46, 0.06, W, [0, 0.03, 0], undefined, 16);
  cloth.cyl(0.5, 0.5, 0.012, '#7a1c33', [0, 0.668, 0], undefined, 20);
  for (const a of SEATS) { k.cyl(0.27, 0.25, 0.07, '#c5a059', [Math.sin(a) * 1.15, 0.38, Math.cos(a) * 1.15], undefined, 16); k.cyl(0.06, 0.08, 0.36, W, [Math.sin(a) * 1.15, 0.18, Math.cos(a) * 1.15], undefined, 7); }
  k.cyl(0.055, 0.055, 0.2, '#f4f0e6', [0.08, 0.77, 0.05], undefined, 9); k.add(new THREE.LatheGeometry([[0, 0], [0.11, 0.01], [0.13, 0.08], [0.09, 0.16], [0.05, 0.19], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 12), '#e8eaf0', [-0.22, 0.675, 0.1]); k.cyl(0.05, 0.036, 0.075, '#ffb347', [-0.02, 0.71, 0.3], undefined, 10);
  k.add(new THREE.SphereGeometry(0.13, 12, 8).scale(1.35, 0.7, 0.9), '#d9974a', [0.24, 0.72, -0.12], [0, 0.5, 0]); pole.cyl(0.035, 0.04, 3.2, W, [-0.9, 1.6, -0.9], undefined, 7);
  // Estandarte para verla de lejos (dos caras)
  pole.box(0.7, 1.25, 0.012, '#7a1c33', [-0.53, 2.48, -0.9]); for (const s of [1, -1]) pole.add(new THREE.CircleGeometry(0.17, 4), '#c5a059', [-0.53, 2.55, -0.9 + s * 0.012], [0, s > 0 ? 0 : Math.PI, 0]);
  const base = k.build(), soft = cloth.build(), flag = pole.build(), mat = toon({ vertexColors: true, rim: 0.2 }), sail = toon({ vertexColors: true, rim: 0.1, side: THREE.DoubleSide }), line = outlineMaterial(0.8), fg = new THREE.SphereGeometry(0.035, 8, 8), fm = new THREE.MeshBasicMaterial({ color: '#ffb02e' });
  for (const t of l.tables) {
    const g = new THREE.Group(), m = new THREE.Mesh(base, mat), c = new THREE.Mesh(soft, mat), p = new THREE.Mesh(flag, mat), o = new THREE.Mesh(base, line), f = new THREE.Mesh(fg, fm); g.position.set(t.x, l.style === 'gris' && t.y < 1 ? l.height(t.x, t.z) : t.y, t.z); g.rotation.y = t.yaw;
    m.castShadow = m.receiveShadow = c.castShadow = p.castShadow = true; f.position.set(0.08, 0.93, 0.05); g.add(m, c, o, f); group.add(g); flames.push(f); views.push({ g, line: o, pole: p }); const K = t.crystal; if (K) { const v = crystalView(t, gems.length); group.add(v.group); gems.push({ v, name: t.name }); }
    // Junto a una torre, la mesa va bajo una tienda; en lo demás, con su estandarte
    if (K?.kind === 'torre' && tent) { const a = new THREE.Group(), w = new THREE.Mesh(tent.cloth, sail), q = new THREE.Mesh(tent.poles, mat), sx = K.x - t.x, sz = K.z - t.z; w.castShadow = q.castShadow = true; a.add(w, q); a.position.copy(g.position); a.rotation.y = Math.atan2(sx, sz) + Math.PI / 2; group.add(a); tents.push({ m: w, x: t.x, z: t.z }); } else g.add(p);
  }
  return { group, update(t, cam, awake) { for (const k of gems) k.v.update(t, cam, !!awake?.(k.name)); if (cam) for (const k of tents) k.m.visible = Math.hypot(k.x - seated.x, k.z - seated.z) > 0.5 && Math.hypot(k.x - cam.x, k.z - cam.z) > 3.4; for (const [i, f] of flames.entries()) f.scale.set(1, 1.5 + Math.sin(t * 13 + i) * 0.35, 1); if (cam) for (const v of views) { const d = Math.max(Math.abs(v.g.position.x - cam.x), Math.abs(v.g.position.z - cam.z)); v.g.visible = d < 130; v.pole.visible = Math.hypot(v.g.position.x - seated.x, v.g.position.z - seated.z) > 0.5; v.line.visible = d < 28; } } };
}
