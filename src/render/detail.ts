// Nivel de detalle de personajes: de lejos sobran el contorno y la sombra propia.
import * as THREE from 'three';

interface Parts { lines: THREE.Object3D[]; casters: THREE.Object3D[]; level: number }
const cache = new WeakMap<THREE.Object3D, Parts>();
/** Contorno hasta 24 m y sombra hasta 34 m (con holgura para que no parpadee). */
export function detail(o: THREE.Object3D, d: number): void {
  let p = cache.get(o); if (!p) { p = { lines: [], casters: [], level: 0 }; const q = p; o.traverse((m) => { if (m.userData.line) q.lines.push(m); else if (m.castShadow) q.casters.push(m); }); cache.set(o, p); }
  const near = p.level === 0 ? 26 : 23, mid = p.level < 2 ? 36 : 33, level = d < near ? 0 : d < mid ? 1 : 2; if (level === p.level) return;
  p.level = level; for (const m of p.lines) m.visible = level === 0; for (const m of p.casters) m.castShadow = level < 2;
}
