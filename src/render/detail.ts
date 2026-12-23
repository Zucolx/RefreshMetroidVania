// Nivel de detalle de personajes: de lejos sobran el contorno y la sombra propia.
import * as THREE from 'three';

interface Parts { lines: THREE.Object3D[]; casters: THREE.Object3D[]; fine: THREE.Object3D[]; level: number; near: boolean }
const cache = new WeakMap<THREE.Object3D, Parts>();
/** Cejas y boca hasta 18 m, contorno hasta 24 y sombra hasta 34 (con holgura para que no parpadee). */
export function detail(o: THREE.Object3D, d: number): void {
  let p = cache.get(o); if (!p) { p = { lines: [], casters: [], fine: [], level: 0, near: true }; const q = p; o.traverse((m) => { if (m.userData.line) q.lines.push(m); else if (m.castShadow) q.casters.push(m); if (m.userData.fine) q.fine.push(m); }); cache.set(o, p); }
  const fine = d < (p.near ? 19 : 17); if (fine !== p.near) { p.near = fine; for (const m of p.fine) m.visible = fine; }
  const near = p.level === 0 ? 26 : 23, mid = p.level < 2 ? 36 : 33, level = d < near ? 0 : d < mid ? 1 : 2; if (level === p.level) return;
  p.level = level; for (const m of p.lines) m.visible = level === 0; for (const m of p.casters) m.castShadow = level < 2;
}
