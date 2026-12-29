// Lo que se levanta en las fronteras: el puente del tajo y los matorrales de espino.
import * as THREE from 'three';
import { hash } from '../data/terrain.ts';
import type { Building } from '../sim/level.ts';
import type { StaticKit } from './static-kit.ts';
import { bud, tangle } from './thorn-buildings.ts';

const PI = Math.PI, STONE = '#8f8b95', DARK = '#6f6b78', TIMBER = '#6b4a35';
/** Puente de piedra y tablones: dos arcos y un pilar en mitad del agua. */
function span(k: StaticKit, b: Building): void {
  const L = b.len!, H = L / 2; k.at(b.x, b.y, b.z, b.yaw);
  for (let i = 0, n = Math.round(L / 0.62); i < n; i++) { const z = -H + (i + 0.5) * (L / n); k.box(4.3 + (hash(i, 1) - 0.5) * 0.2, 0.14, L / n - 0.05, i % 3 ? '#a87f57' : '#967049', [0, -0.07, z], [0, (hash(i, 6) - 0.5) * 0.03, 0], { jitter: 0.14 }); }
  for (const s of [-1, 1]) {
    k.box(0.5, 0.42, L, DARK, [s * 1.9, -0.36, 0]); for (let i = 0; i <= 12; i++) { const z = -H + 0.6 + (i / 12) * (L - 1.2); k.box(0.3, 1.1, 0.3, STONE, [s * 2.3, 0.5, z], undefined, { jitter: 0.08 }); if (i % 4 === 0) k.box(0.46, 0.2, 0.46, '#a7a3ad', [s * 2.3, 1.14, z]); } k.box(0.2, 0.18, L - 1, TIMBER, [s * 2.3, 0.92, 0]); k.box(0.14, 0.14, L - 1, TIMBER, [s * 2.3, 0.5, 0]);
    // Arcos: dovelas de pilar a orilla
    for (const e of [-1, 1]) for (let i = 0; i < 11; i++) { const a = PI * (i + 0.5) / 11, c = e * H * 0.42, r = H * 0.36; k.box(0.9, 0.8, 1.5, i % 2 ? STONE : DARK, [s * 1.7, -5.4 + Math.sin(a) * 4.6, c + Math.cos(a) * r], [-(a - PI / 2) * 0.8, 0, 0], { jitter: 0.1, top: '#8fa27a' }); }
  }
  k.box(4.6, 11, 3.2, STONE, [0, -6.2, 0], undefined, { jitter: 0.1 }); k.box(5.2, 0.6, 3.8, DARK, [0, -0.9, 0]); for (const e of [-1, 1]) { k.box(4.8, 7, 3, DARK, [0, -4.2, e * (H - 1.2)], undefined, { jitter: 0.1 }); k.add(new THREE.ConeGeometry(1.7, 9, 4), STONE, [e * 2.6, -7, 0], [0, PI / 4, 0]); }
}
export function frontierBuilding(k: StaticKit, b: Building): boolean {
  if (b.type === 'spanbridge') { span(k, b); return true; }
  if (b.type === 'thicket') { const s = b.s ?? 1, i = b.len ?? 0; k.at(b.x, b.y, b.z, b.yaw, s); tangle(k, 2.1, 1.5, 6, 0.22, i, true, undefined, undefined, true); for (let q = 0; q < 3; q++) { const a = hash(i, q + 3) * 6.28; if (hash(i, q + 9) > 0.45) bud(k, [Math.sin(a) * 2, 1.6 + hash(i, q) * 1.6, Math.cos(a) * 2], 0.34, [1.2, a, 0]); } return true; }
  return false;
}
