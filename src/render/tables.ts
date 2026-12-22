// Mesas de descanso: pan, zumo, una vela y un estandarte que se ve de lejos.
import * as THREE from 'three';
import type { Level } from '../sim/level.ts';
import { toon, withOutline } from './toon.ts';

export function buildTables(l: Level): { group: THREE.Group; update(t: number): void } {
  const group = new THREE.Group(), flames: THREE.Mesh[] = [];
    for (const t of l.tables) {
      const g = new THREE.Group(); g.position.set(t.x, l.style === 'gris' && t.y < 1 ? l.height(t.x, t.z) : t.y, t.z); g.rotation.y = t.yaw;
      const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => { const m = withOutline(new THREE.Mesh(geo, toon({ color, rim: 0.2 })), 0.8); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      add(new THREE.CylinderGeometry(0.75, 0.72, 0.08, 28), '#7d5a3c', 0, 0.62, 0); add(new THREE.CylinderGeometry(0.11, 0.17, 0.6, 12), '#5a3f2a', 0, 0.3, 0); add(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 20), '#5a3f2a', 0, 0.03, 0);
      const cloth = add(new THREE.CylinderGeometry(0.5, 0.5, 0.012, 24), '#7a1c33', 0, 0.668, 0); cloth.children[0].visible = false;
      for (const a of [0.6, 2.7]) { add(new THREE.CylinderGeometry(0.27, 0.25, 0.07, 18), '#c5a059', Math.sin(a) * 1.15, 0.38, Math.cos(a) * 1.15); add(new THREE.CylinderGeometry(0.06, 0.08, 0.36, 8), '#5a3f2a', Math.sin(a) * 1.15, 0.18, Math.cos(a) * 1.15); }
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10), '#f4f0e6', 0.08, 0.77, 0.05);
      add(new THREE.LatheGeometry([[0, 0], [0.11, 0.01], [0.13, 0.08], [0.09, 0.16], [0.05, 0.19], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 16), '#e8eaf0', -0.22, 0.675, 0.1);
      add(new THREE.CylinderGeometry(0.05, 0.036, 0.075, 12), '#ffb347', -0.02, 0.71, 0.3);
      const loaf = add(new THREE.SphereGeometry(0.13, 14, 9), '#d9974a', 0.24, 0.72, -0.12); loaf.scale.set(1.35, 0.7, 0.9); loaf.rotation.y = 0.5;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffb02e' })); fl.position.set(0.08, 0.93, 0.05); g.add(fl); flames.push(fl);
      // Estandarte para verla de lejos
      add(new THREE.CylinderGeometry(0.035, 0.04, 3.2, 8), '#5a3f2a', -0.9, 1.6, -0.9);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.25, 4, 6), toon({ color: '#7a1c33', side: THREE.DoubleSide, rim: 0 })); f.position.set(-0.53, 2.48, -0.9); f.castShadow = true; g.add(f);
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.17, 4), toon({ color: '#c5a059', side: THREE.DoubleSide, rim: 0 })); d.position.set(-0.53, 2.55, -0.89); g.add(d); const d2 = d.clone(); d2.position.z = -0.91; g.add(d2);
      group.add(g);
    }  return { group, update(t) { for (const [i, f] of flames.entries()) f.scale.set(1, 1.5 + Math.sin(t * 13 + i) * 0.35, 1); } };
}
