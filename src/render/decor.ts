// Sotobosque: arbustos, helechos, setas y rocas repetidos por sectores.
import * as THREE from 'three';
import { hash, noise, pathDist, PLACES as P, WATER } from '../data/world.ts';
import type { Level } from '../sim/level.ts';
import { StaticKit } from './static-kit.ts';
import { toon } from './toon.ts';
import { foliage, leafDepth, leafMaterial, type Blob } from './trees.ts';

export const BUSH: Blob[] = [{ x: 0, y: 0.62, z: 0, r: 0.72 }, { x: 0.55, y: 0.45, z: 0.15, r: 0.5 }, { x: -0.5, y: 0.48, z: -0.12, r: 0.55 }, { x: 0.05, y: 0.45, z: 0.5, r: 0.48 }];
export const bushGeometry = () => foliage(BUSH, 46, 0.36, '#2f7a52', '#a8d06a', 21);

function fern(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], n: number[] = [], A = new THREE.Color('#2f7f4f'), B = new THREE.Color('#9fd070'), C = new THREE.Color();
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + (i % 2) * 0.2, s = Math.sin(a), q = Math.cos(a), L = 0.75 + (i % 3) * 0.14, at = (t: number, w: number): [number, number, number] => [s * t * L + q * w, 0.62 * Math.sin(t * 2.2) * L, q * t * L - s * w];
    for (let j = 0; j < 4; j++) { const t0 = j / 4, t1 = (j + 1) / 4, w0 = 0.15 * Math.sin((t0 * 0.85 + 0.12) * 3.14), w1 = j === 3 ? 0 : 0.15 * Math.sin((t1 * 0.85 + 0.12) * 3.14); for (const [t, w] of [[t0, -w0], [t0, w0], [t1, -w1], [t0, w0], [t1, w1], [t1, -w1]]) { p.push(...at(t, w)); n.push(0, 1, 0); C.copy(A).lerp(B, t); c.push(C.r, C.g, C.b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
function mushrooms(cap: string, top: string): THREE.BufferGeometry {
  const k = new StaticKit(); for (const [x, z, s] of [[0, 0, 1], [0.24, 0.12, 0.62], [-0.16, 0.2, 0.48]]) { k.cyl(0.04 * s, 0.065 * s, 0.34 * s, '#f6ecd8', [x, 0.16 * s, z], undefined, 6); const g = new THREE.SphereGeometry(0.19 * s, 10, 5, 0, 6.3, 0, 1.6); g.scale(1, 0.8, 1); k.add(g, cap, [x, 0.3 * s, z], undefined, { top }); k.cyl(0.185 * s, 0.07 * s, 0.04 * s, '#f3dfc2', [x, 0.29 * s, z], undefined, 10); } return k.build();
}
function rock(): THREE.BufferGeometry { const k = new StaticKit(); k.add(new THREE.DodecahedronGeometry(0.6).scale(1.2, 0.8, 1), '#8f8b94', [0, 0.25, 0], [0.3, 0.5, 0.2], { top: '#a9b58e' }); k.add(new THREE.DodecahedronGeometry(0.34), '#85818b', [0.65, 0.12, 0.3], [1, 0.5, 0.2], { top: '#a9b58e' }); return k.build(); }
function crystals(): THREE.BufferGeometry { const k = new StaticKit(); for (let i = 0; i < 6; i++) { const a = i * 1.05, h = 0.5 + hash(i, 4) * 0.9; const g = new THREE.CylinderGeometry(0.03, 0.13, h, 5); k.add(g, ['#7ff2e4', '#a6fff0', '#8ad6ff'][i % 3], [Math.sin(a) * 0.24, h * 0.42, Math.cos(a) * 0.24], [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4]); } return k.build(); }

type Kind = 'bush' | 'fern' | 'shroom' | 'glow' | 'rock' | 'crystal';
export class Decor {
  readonly group = new THREE.Group(); private cells: { m: THREE.InstancedMesh; x: number; z: number; reach: number }[] = []; private range = 1;
  constructor(l: Level) {
    const plain = toon({ vertexColors: true, rim: 0.15 }), leaf = leafMaterial(), flat = toon({ vertexColors: true, side: THREE.DoubleSide, rim: 0, key: 'helecho', patch: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); } }), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
    const def: Record<Kind, { g: THREE.BufferGeometry; m: THREE.Material; reach: number; shadow: boolean }> = { bush: { g: bushGeometry(), m: leaf, reach: 85, shadow: true }, fern: { g: fern(), m: flat, reach: 45, shadow: false }, shroom: { g: mushrooms('#c8503f', '#ec7a58'), m: plain, reach: 45, shadow: false }, glow: { g: mushrooms('#4fd6c8', '#a8fff0'), m: lit, reach: 80, shadow: false }, rock: { g: rock(), m: plain, reach: 110, shadow: true }, crystal: { g: crystals(), m: lit, reach: 90, shadow: false } };
    const S = 56, by = new Map<string, THREE.Matrix4[]>(), put = (k: Kind, x: number, z: number, s: number, seed: number) => { const key = `${k}|${Math.floor(x / S)}|${Math.floor(z / S)}`; (by.get(key) ?? by.set(key, []).get(key)!).push(new THREE.Matrix4().compose(new THREE.Vector3(x, l.height(x, z) - 0.04, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), seed * 6.28), new THREE.Vector3(s, s, s))); };
    const spots = [...l.props.filter((p) => p.kind !== 'wisp'), ...l.tables, ...l.npcs, ...l.spawns], step = 3.1, H = l.size / 2;
    for (let i = 0; i < l.size / step; i++) for (let j = 0; j < l.size / step; j++) {
      const x = -H + (i + hash(i, j + 3)) * step, z = -H + (j + hash(i + 7, j)) * step, r = hash(i + 91, j + 13), a = hash(i + 5, j + 55); if (Math.max(Math.abs(x), Math.abs(z)) > 178) continue;
      const pd = pathDist(x, z), h = l.height(x, z), hall = Math.hypot(x - P.hall[0], z - P.hall[1]), hole = Math.hypot(x - P.mound[0], z - P.mound[1]), sl = Math.hypot(l.height(x + 1, z) - l.height(x - 1, z), l.height(x, z + 1) - l.height(x, z - 1)) / 2; if (sl > 0.7) continue;
      const wl = Math.abs(z + 31) < 26 ? WATER.river : Math.hypot(x - P.lake[0], z - P.lake[1]) < 24 ? WATER.lake : hall < 24 ? WATER.hall : -99; if (h < wl + 0.25) continue;
      if (spots.some((s) => Math.abs(s.x - x) < 1.7 && Math.abs(s.z - z) < 1.7) || l.buildings.some((b) => (b.type === 'cottage' || b.type === 'tavern' || b.type === 'mill' || b.type === 'fountain' || b.type === 'stall') && Math.hypot(b.x - x, b.z - z) < (b.type === 'tavern' ? 10.5 : 6))) continue;
      if (Math.hypot(x - P.trunk[0], z - P.trunk[1]) < 20 && Math.abs((x - P.trunk[0]) * Math.cos(0.62) - (z - P.trunk[1]) * Math.sin(0.62)) < 4.2) { if (r < 0.22) put('glow', x, z, 0.8 + a, a); continue; }
      if (hall < 24 || hole < 8) { if (r < 0.16) put('glow', x, z, 0.9 + a * 1.6, a); else if (r < 0.22) put('crystal', x, z, 0.7 + a * 0.9, a); else if (r < 0.3) put('rock', x, z, 0.6 + a, a); continue; }
      if (l.arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 3.5)) { if (r < 0.05 && z > 0) put('glow', x, z, 0.8 + a, a); continue; }
      if (z < -90 && l.paint(x, z).path > 0.45) { if (r > 0.94) put('rock', x, z, 0.4 + a * 0.8, a); continue; }
      if (pd < 2.7 || Math.hypot(x, z + 122) < 16) continue; const n = noise(x / 11 + 3, z / 11), wood = z > -4;
      if (wood) { if (r < 0.08 + n * 0.12) put('bush', x, z, 0.8 + a * 0.7, a); else if (r < 0.34 + n * 0.2) put('fern', x, z, 0.8 + a * 0.6, a); else if (r > 0.95) put('shroom', x, z, 0.8 + a * 1.1, a); else if (r > 0.925) put('rock', x, z, 0.5 + a * 1.1, a); else if (r > 0.905 && z > 40) put('glow', x, z, 0.6 + a * 0.7, a); }
      else if (r < 0.035) put('bush', x, z, 0.7 + a * 0.6, a); else if (r > 0.978) put('rock', x, z, 0.4 + a * 0.9, a);
    }
    for (const [key, list] of by) { const [k, i, j] = key.split('|'), d = def[k as Kind], m = new THREE.InstancedMesh(d.g, d.m, list.length); list.forEach((q, n) => m.setMatrixAt(n, q)); if (k === 'bush') m.customDepthMaterial = leafDepth(); m.castShadow = d.shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); this.cells.push({ m, x: (+i + 0.5) * S, z: (+j + 0.5) * S, reach: d.reach }); }
  }
  quality(q: string): void { this.range = q === 'alta' ? 1 : q === 'media' ? 0.8 : 0.5; }
  update(_t: number, cam: THREE.Vector3): void { for (const c of this.cells) c.m.visible = Math.max(Math.abs(c.x - cam.x), Math.abs(c.z - cam.z)) < c.reach * this.range; }
}
