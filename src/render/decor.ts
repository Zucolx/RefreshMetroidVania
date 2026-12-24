// Sotobosque: arbustos, helechos, setas y rocas repetidos por sectores.
import * as THREE from 'three';
import { hash, noise } from '../data/terrain.ts';
import { WALKS } from '../data/bog.ts';
import { GP } from '../data/glade.ts';
import { slickAt, SP } from '../data/slimes.ts';
import { TP } from '../data/thorn.ts';
import { FP, LAIR, VC } from '../data/forge.ts';
import { briar, rose } from './thorn-buildings.ts';
import { pathDist, PLACES as P } from '../data/world.ts';
import type { Building, Level, Region } from '../sim/level.ts';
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

/** Hueco sin plantas alrededor de cada edificio. */
const SPACE: Partial<Record<Building['type'], number>> = { dwarfhouse: 5.6, dwarfforge: 7, hatchery: 6.6, brazier: 1.4, minegate: 12, clawtower: 4.6, obsidian: 2, bonepile: 2.6, slimedome: 5.4, slimeinn: 8, jellyfount: 6, bubblevent: 2.6, starthoop: 2.6, conveyor: 4.4, goblincrane: 3, scrapheap: 4, crusher: 6, rainbench: 4, cable: 1, cottage: 6, tavern: 10.5, mill: 6, fountain: 6, stall: 6, vault: 4.6, ruinhouse: 5.6, belfry: 6, well: 2.6, tent: 3, bonfire: 2.4, watchtower: 2.6, cart: 2.2, castle: 22, watchruin: 5.4, hay: 1.8, brokenbridge: 6, mushhouse: 4.8, lightfount: 6, bloomlamp: 1.4, dewtree: 9, bigshroom: 1.8, crystals: 2.6, boat: 2, thorngate: 14, mudgate: 14, stilthouse: 6.4, mangrove: 17, stump: 3, biglog: 2.4, vent: 3.2, umbrella: 1.6, mudcave: 17, mudpillar: 2, gobhut: 3.4, gobtower: 6, cauldron: 4, workgate: 14, rosebush: 1.7, hedge: 2.4, roundstone: 1.5, stems: 7, elfhouse: 5, rosetemper: 3, elflamp: 1 };
type Put = (k: Kind, x: number, z: number, s: number, seed: number) => void;
/** Espigas de trigo en manojo. */
function wheat(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], n: number[] = [], A = new THREE.Color('#a8842f'), B = new THREE.Color('#f2cf6a'), D = new THREE.Color();
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i), x = Math.sin(a) * r, z = Math.cos(a) * r, lx = Math.sin(a) * 0.16, lz = Math.cos(a) * 0.16, h = 0.8 + (i % 3) * 0.12, q = Math.cos(a * 3) * 0.016, w = Math.sin(a * 3) * 0.016; const tri = (v: number[][], k: number[]) => v.forEach((u, j) => { p.push(...u); n.push(0, 1, 0); D.copy(A).lerp(B, k[j]); c.push(D.r, D.g, D.b); });
    tri([[x - q, 0, z - w], [x + q, 0, z + w], [x + lx * 0.7, h, z + lz * 0.7]], [0, 0, 0.6]); const X = x + lx * 0.7, Z = z + lz * 0.7; tri([[X - q * 3.4, h * 0.92, Z - w * 3.4], [X + q * 3.4, h * 0.92, Z + w * 3.4], [X + lx * 0.35, h + 0.26, Z + lz * 0.35]], [0.8, 0.9, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
/** Juncos con sus puros. */
function reeds(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], n: number[] = [], A = new THREE.Color('#5a6a34'), Q = new THREE.Color('#b8c06a'), F = new THREE.Color('#6a4228'), D = new THREE.Color(); const tri = (v: number[][], k: (number | THREE.Color)[]) => v.forEach((u, j) => { p.push(...u); n.push(0, 1, 0); const q = k[j]; if (typeof q === 'number') D.copy(A).lerp(Q, q); else D.copy(q); c.push(D.r, D.g, D.b); });
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.1 * Math.sqrt(i), x = Math.sin(a) * r, z = Math.cos(a) * r, lx = Math.sin(a) * 0.22, lz = Math.cos(a) * 0.22, h = 1.1 + (i % 4) * 0.22, q = Math.cos(a * 3) * 0.03, w = Math.sin(a * 3) * 0.03; tri([[x - q, 0, z - w], [x + q, 0, z + w], [x + lx, h, z + lz]], [0, 0, 1]); if (i % 3 === 0) { const X = x * 0.6, Z = z * 0.6, H = h + 0.35; tri([[X - 0.012, 0, Z], [X + 0.012, 0, Z], [X, H, Z]], [0.2, 0.2, 0.6]); for (const [dx, dz] of [[0.045, 0], [0, 0.045]]) { tri([[X - dx, H - 0.3, Z - dz], [X + dx, H - 0.3, Z + dz], [X + dx, H, Z + dz]], [F, F, F]); tri([[X - dx, H - 0.3, Z - dz], [X + dx, H, Z + dz], [X - dx, H, Z - dz]], [F, F, F]); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
const pads = () => { const k = new StaticKit(); for (const [x, z, r] of [[0, 0, 0.62], [0.95, 0.35, 0.44], [-0.5, 0.85, 0.38]]) k.add(new THREE.CylinderGeometry(r, r * 0.94, 0.05, 14, 1, false, x + 0.4, 5.75), '#4f7a3a', [x, 0.02, z], undefined, { top: '#8ab04a' }); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add(new THREE.SphereGeometry(0.13, 7, 5).scale(0.5, 0.3, 1.1), '#f4c8dc', [0.12 + Math.sin(a) * 0.11, 0.12, Math.cos(a) * 0.11], [-0.7, a, 0], { top: '#fff0f6' }); } k.ball(0.05, '#ffe08a', [0.12, 0.15, 0]); return k.build(); };
const pumpkin = () => { const k = new StaticKit(); for (const [x, z, s] of [[0, 0, 1], [0.6, 0.3, 0.7]]) { for (let i = 0; i < 6; i++) { const a = i * 1.047; k.ball(0.2 * s, '#e08a34', [x + Math.sin(a) * 0.15 * s, 0.2 * s, z + Math.cos(a) * 0.15 * s], [0.9, 1.1, 0.9], 7, { top: '#f0a850' }); } k.cyl(0.03, 0.05, 0.16 * s, '#6a7a3a', [x, 0.44 * s, z], [0.2, 0, 0.1], 5); } return k.build(); };

/** Gotas de gelatina, piruletas de campo y la menuda chatarra del patio. */
const drops = () => { const k = new StaticKit(); for (const [x, z, s, c] of [[0, 0, 1, '#8fd8ff'], [0.42, 0.2, 0.62, '#ffe26a'], [-0.3, 0.34, 0.5, '#ffb0dc']] as const) { k.add(new THREE.SphereGeometry(0.27 * s, 12, 8), c, [x, 0.16 * s, z], undefined, { top: '#ffffff', jitter: 0 }); k.add(new THREE.ConeGeometry(0.15 * s, 0.3 * s, 10), c, [x, 0.45 * s, z], undefined, { jitter: 0 }); } return k.build(); };
const lollies = () => { const k = new StaticKit(); for (const [x, z, h, c, d] of [[0, 0, 1.05, '#ff8ac0', '#fff0f8'], [0.34, 0.18, 0.72, '#7fd8ff', '#f0fbff'], [-0.26, 0.28, 0.86, '#ffd24a', '#fff8dc']] as const) { k.cyl(0.02, 0.026, h, '#e9f2e0', [x, h / 2, z], [0, 0, x * 0.2], 5); k.sub(() => { k.cyl(0.2, 0.2, 0.09, c, [0, 0, 0], [Math.PI / 2, 0, 0], 16); k.add(new THREE.TorusGeometry(0.11, 0.028, 5, 14), d, [0, 0, 0.05]); k.ball(0.045, d, [0, 0, 0.06]); k.add(new THREE.TorusGeometry(0.11, 0.028, 5, 14), d, [0, 0, -0.05]); }, [x - x * h * 0.1, h + 0.12, z], [0, x * 5, 0]); } return k.build(); };
const junk = () => { const k = new StaticKit(); k.cyl(0.3, 0.3, 0.09, '#a8643a', [0, 0.06, 0], [0.2, 0, 0.1], 14); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.box(0.13, 0.08, 0.12, '#a8643a', [Math.sin(a) * 0.33, 0.06 - Math.cos(a) * 0.06, Math.cos(a) * 0.33], [0, a, 0]); } k.box(0.5, 0.07, 0.3, '#8a96a8', [0.42, 0.1, 0.24], [0.3, 0.5, 0.2]); k.cyl(0.07, 0.07, 0.4, '#565e6c', [-0.34, 0.1, 0.24], [1.4, 0, 0.6], 7); return k.build(); };

/** Brote de zarza y corro de rosas silvestres. */
const sprig = () => { const k = new StaticKit(); // Una guía que repta por la hierba, con hojas y una flor
  briar(k, [[-0.9, -0.05, 0.1], [-0.5, 0.26, -0.12], [-0.1, 0.05, 0.02], [0.32, 0.34, 0.16], [0.75, 0.1, -0.05], [1, 0.16, -0.22]], 0.032, 2, 12, '#46603f', '#7f9f5e'); briar(k, [[-0.2, -0.05, -0.2], [0.05, 0.3, 0.05], [-0.02, 0.44, 0.42], [-0.26, 0.24, 0.72], [-0.3, -0.06, 0.95]], 0.026, 5, 9); for (let i = 0; i < 8; i++) { const x = -0.75 + i * 0.22, s = i % 2 ? 1 : -1; k.add(new THREE.SphereGeometry(0.11, 6, 4).scale(0.65, 0.14, 1.2), '#3f7a4a', [x, 0.13 + (i % 3) * 0.05, s * 0.12], [0.3 * s, s * 0.6 + i, 0], { top: '#6fa85e' }); } rose(k, [0.34, 0.37, 0.16], 0.11, [0.5, 1, 0]); return k.build(); };
const roses = () => { const k = new StaticKit(); for (const [i, [x, z, h]] of ([[0, 0, 0.5], [0.26, 0.14, 0.36], [-0.2, 0.22, 0.42]] as const).entries()) { k.cyl(0.014, 0.018, h, '#3f7a4a', [x, h / 2, z], undefined, 5); k.add(new THREE.SphereGeometry(0.1, 6, 4).scale(0.6, 0.14, 1.2), '#4a8a4e', [x + 0.08, h * 0.45, z], [0.3, i, 0.2]); rose(k, [x, h, z], 0.12, [0.45, i * 2, 0], ...(i === 1 ? ['#f4c6d0', '#ffe4ea'] : []) as []); } return k.build(); };
/** Columnas de basalto rotas y piedras con el corazón al rojo. */
const basalts = () => { const k = new StaticKit(); for (let i = 0; i < 6; i++) { const a = i * 1.9, r = i ? 0.42 : 0, h = 0.9 - i * 0.12; k.cyl(0.24, 0.25, h, i % 2 ? '#3a3034' : '#4e4246', [Math.sin(a) * r, h / 2 - 0.1, Math.cos(a) * r], [Math.cos(a) * r * 0.2, i, -Math.sin(a) * r * 0.2], 6, { top: '#84746e' }); } return k.build(); };
const slag = () => { const k = new StaticKit(); for (const [x, z, s] of [[0, 0, 0.42], [0.5, 0.2, 0.26], [-0.34, 0.36, 0.22]]) { k.add(new THREE.DodecahedronGeometry(s), '#3e2e2e', [x, s * 0.45, z], [s * 9, x * 4, z * 5], { top: '#6a5450' }); for (let i = 0; i < 3; i++) k.box(s * 0.9, 0.035, 0.05, '#ff7a2a', [x + Math.sin(i * 2) * s * 0.5, s * (0.4 + i * 0.16), z + Math.cos(i * 2) * s * 0.72], [0.4, i * 2, i * 0.7 - 0.5]); } return k.build(); };
const ashrock = () => { const k = new StaticKit(); k.add(new THREE.DodecahedronGeometry(0.6).scale(1.2, 0.8, 1), '#54474a', [0, 0.25, 0], [0.3, 0.5, 0.2], { top: '#8d7f7c' }); k.add(new THREE.DodecahedronGeometry(0.34), '#4a3e42', [0.65, 0.12, 0.3], [1, 0.5, 0.2], { top: '#8d7f7c' }); return k.build(); };
type Kind = 'ashrock' | 'basalt' | 'slag' | 'sprig' | 'roses' | 'drop' | 'lolly' | 'junk' | 'puff' | 'bush' | 'fern' | 'shroom' | 'glow' | 'rock' | 'crystal' | 'wheat' | 'pumpkin' | 'dry' | 'night' | 'murk' | 'reed' | 'pad';
const near2 = (x: number, z: number, a: readonly number[], b: readonly number[]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export class Decor {
  readonly group = new THREE.Group(); private cells: { m: THREE.InstancedMesh; x: number; z: number; reach: number }[] = []; private range = 1;
  *build(l: Level, R: Region): Generator<void> {
    const plain = toon({ vertexColors: true, rim: 0.15 }), leaf = leafMaterial(), depth = leafDepth(), flat = toon({ vertexColors: true, side: THREE.DoubleSide, rim: 0, key: 'helecho', patch: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <color_fragment>', '#include <color_fragment>\nfloat nd = smoothstep(1.0, 3.2, length(vViewPosition)); if (nd < 0.999 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > nd) discard;'); } }), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
    const def: Record<Kind, { g: THREE.BufferGeometry; m: THREE.Material; reach: number; shadow: boolean }> = { ashrock: { g: ashrock(), m: plain, reach: 75, shadow: true }, basalt: { g: basalts(), m: plain, reach: 70, shadow: true }, slag: { g: slag(), m: plain, reach: 55, shadow: false }, bush: { g: bushGeometry(), m: leaf, reach: 85, shadow: true }, fern: { g: fern(), m: flat, reach: 45, shadow: false }, shroom: { g: mushrooms('#c8503f', '#ec7a58'), m: plain, reach: 45, shadow: false }, glow: { g: mushrooms('#4fd6c8', '#a8fff0'), m: lit, reach: 80, shadow: false }, rock: { g: rock(), m: plain, reach: 110, shadow: true }, wheat: { g: wheat(), m: flat, reach: 75, shadow: false }, pumpkin: { g: pumpkin(), m: plain, reach: 60, shadow: false }, murk: { g: foliage(BUSH, 44, 0.36, '#3a5a34', '#a8b45a', 25), m: leaf, reach: 80, shadow: true }, sprig: { g: sprig(), m: plain, reach: 60, shadow: false }, roses: { g: roses(), m: plain, reach: 55, shadow: false }, drop: { g: drops(), m: plain, reach: 60, shadow: false }, lolly: { g: lollies(), m: plain, reach: 60, shadow: false }, junk: { g: junk(), m: plain, reach: 60, shadow: false }, puff: { g: foliage(BUSH, 46, 0.36, '#c86aa0', '#ffd8ee', 27), m: leaf, reach: 80, shadow: true }, reed: { g: reeds(), m: flat, reach: 62, shadow: false }, pad: { g: pads(), m: plain, reach: 70, shadow: false }, night: { g: foliage(BUSH, 44, 0.36, '#4a4a9c', '#c8a8f4', 23), m: leaf, reach: 80, shadow: true }, dry: { g: foliage(BUSH, 40, 0.34, '#8a5a34', '#e0b060', 22), m: leaf, reach: 80, shadow: true }, crystal: { g: crystals(), m: lit, reach: 90, shadow: false } };
    const S = 56, by = new Map<string, THREE.Matrix4[]>(), put = (k: Kind, x: number, z: number, s: number, seed: number) => { const key = `${k}|${Math.floor(x / S)}|${Math.floor(z / S)}`; (by.get(key) ?? by.set(key, []).get(key)!).push(new THREE.Matrix4().compose(new THREE.Vector3(x, k === 'pad' ? R.water(x, z) + 0.02 : l.height(x, z) - 0.04, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), seed * 6.28), new THREE.Vector3(s, s, s))); };
    const all = [...l.props.filter((p) => p.kind !== 'wisp'), ...l.tables, ...l.npcs, ...l.spawns], step = 3.1, H = l.size / 2;
    const home = R.id === 'brisaclara', near = (b: { x: number; z: number }) => Math.abs(b.x - R.cx) < H && Math.abs(b.z - R.cz) < H, spots = all.filter(near), houses = l.buildings.filter((b) => near(b) && b.type in SPACE), arenas = l.arenas.filter(near);
    for (let i = 0; i < l.size / step; i++) { if (i % 2) yield; for (let j = 0; j < l.size / step; j++) {
      const x = R.cx - H + (i + hash(i, j + 3)) * step, z = R.cz - H + (j + hash(i + 7, j)) * step, r = hash(i + 91, j + 13), a = hash(i + 5, j + 55); if (Math.max(Math.abs(x - R.cx), Math.abs(z - R.cz)) > (home ? 178 : 184)) continue;
      const h = R.height(x, z), sl = Math.hypot(R.height(x + 1, z) - R.height(x - 1, z), R.height(x, z + 1) - R.height(x, z - 1)) / 2; if (sl > 0.7 || R.lava && R.lava(x, z) > h - 0.4 || h < R.water(x, z) + 0.25 && (R.id !== 'pantano' || h < R.water(x, z) - 1.2)) continue;
      if (spots.some((s) => Math.abs(s.x - x) < 1.7 && Math.abs(s.z - z) < 1.7) || houses.some((b) => Math.hypot(b.x - x, b.z - z) < SPACE[b.type]!)) continue;
      if (home) this.home(l, put, x, z, r, a); else if (R.id === 'pantano') this.bog(R, put, x, z, h, r, a, arenas); else if (R.id === 'espinoso') this.thorn(R, put, x, z, r, a, arenas); else if (R.id === 'fragua') this.ash(R, put, x, z, r, a, arenas); else if (R.id === 'slimes') this.candy(R, put, x, z, r, a, arenas); else if (R.id === 'claro') this.glade(R, put, x, z, h, r, a, arenas); else this.valley(R, put, x, z, h, r, a, arenas);
    } }
    for (const [key, list] of by) { const [k, i, j] = key.split('|'), d = def[k as Kind], m = new THREE.InstancedMesh(d.g, d.m, list.length); list.forEach((q, n) => m.setMatrixAt(n, q)); if (d.m === leaf) m.customDepthMaterial = depth; m.castShadow = d.shadow; m.receiveShadow = true; m.computeBoundingSphere(); this.group.add(m); this.cells.push({ m, x: (+i + 0.5) * S, z: (+j + 0.5) * S, reach: d.reach }); }
  }
  private home(l: Level, put: Put, x: number, z: number, r: number, a: number): void {
    const hall = Math.hypot(x - P.hall[0], z - P.hall[1]), hole = Math.hypot(x - P.mound[0], z - P.mound[1]);
      if (Math.hypot(x - P.trunk[0], z - P.trunk[1]) < 20 && Math.abs((x - P.trunk[0]) * Math.cos(0.62) - (z - P.trunk[1]) * Math.sin(0.62)) < 4.2) { if (r < 0.22) put('glow', x, z, 0.8 + a, a); return; }
      if (hall < 24 || hole < 8) { if (r < 0.16) put('glow', x, z, 0.9 + a * 1.6, a); else if (r < 0.22) put('crystal', x, z, 0.7 + a * 0.9, a); else if (r < 0.3) put('rock', x, z, 0.6 + a, a); return; }
      if (l.arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 3.5)) { if (r < 0.05 && z > 0) put('glow', x, z, 0.8 + a, a); return; }
      if (z < -90 && l.paint(x, z).path > 0.45) { if (r > 0.94) put('rock', x, z, 0.4 + a * 0.8, a); return; }
      if (pathDist(x, z) < 2.7 || Math.hypot(x, z + 122) < 16) return; const n = noise(x / 11 + 3, z / 11), wood = z > -4;
      if (wood) { if (r < 0.08 + n * 0.12) put('bush', x, z, 0.8 + a * 0.7, a); else if (r < 0.34 + n * 0.2) put('fern', x, z, 0.8 + a * 0.6, a); else if (r > 0.95) put('shroom', x, z, 0.8 + a * 1.1, a); else if (r > 0.925) put('rock', x, z, 0.5 + a * 1.1, a); else if (r > 0.905 && z > 40) put('glow', x, z, 0.6 + a * 0.7, a); }
      else if (r < 0.035) put('bush', x, z, 0.7 + a * 0.6, a); else if (r > 0.978) put('rock', x, z, 0.4 + a * 0.9, a);
  }
  /** Ciénaga: juncos en la orilla, nenúfares en el agua, helechos grandes y setas de sombra. */
  private bog(R: Region, put: Put, x: number, z: number, h: number, r: number, a: number, arenas: Level['arenas']): void {
    const p = R.paint(x, z), wet = R.water(x, z) - h; if (p.stone > 0.4 || arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1) || WALKS.some((w) => w.some((q, i) => i > 0 && near2(x, z, w[i - 1], q) < 3))) return; if (p.path > 0.45) { if (r > 0.96) put('rock', x, z, 0.35 + a * 0.5, a); return; }
    if (wet > -0.45) { if (r < 0.4) put('reed', x, z, 0.8 + a * 0.6, a); else if (r > 0.86 && wet > 0.1) put('pad', x, z, 0.7 + a * 0.9, a); return; }
    const n = noise(x / 12 + 190, z / 12); if (r < 0.05 + n * 0.12) put('fern', x, z, 1 + a * 0.9, a); else if (r < 0.2 + n * 0.1) put('fern', x, z, 0.6 + a * 0.4, a); else if (r > 0.965) put('rock', x, z, 0.4 + a, a); else if (r > 0.93) put('murk', x, z, 0.7 + a * 0.6, a); else if (r > 0.905) put('shroom', x, z, 0.7 + a * 1.4, a); else if (r > 0.885 && p.forest > 0.3) put('reed', x, z, 0.7 + a * 0.4, a);
  }
  /** Noche luminosa: setas que brillan por corros, helechos, cristales junto al jardín y juncos en la orilla. */
  private glade(R: Region, put: Put, x: number, z: number, h: number, r: number, a: number, arenas: Level['arenas']): void {
    const p = R.paint(x, z); if (p.stone > 0.4 || arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1)) return; if (p.path > 0.45) { if (r > 0.965) put('rock', x, z, 0.35 + a * 0.5, a); return; }
    const near = (q: readonly number[], d: number) => Math.hypot(x - q[0], z - q[1]) < d; if (near(GP.garden, 25)) { if (r < 0.2) put('crystal', x, z, 0.6 + a * 1.2, a); else if (r > 0.94) put('glow', x, z, 0.6 + a * 0.6, a); return; }
    if (near(GP.shroom, 30)) { if (r < 0.2) put('glow', x, z, 0.8 + a * 1.4, a); else if (r < 0.34) put('shroom', x, z, 0.9 + a * 1.5, a); else if (r > 0.9) put('fern', x, z, 0.8 + a * 0.6, a); return; }
    const n = noise(x / 12 + 90, z / 12); if (r < p.forest * 0.16) put('glow', x, z, 0.5 + a * 0.8, a); else if (r > 0.86 - n * 0.14 && r < 0.95) put('fern', x, z, 0.7 + a * 0.6, a); else if (r > 0.972) put('rock', x, z, 0.4 + a, a); else if (r > 0.95) put('night', x, z, 0.7 + a * 0.6, a); else if (r > 0.45 && r < 0.46) put('crystal', x, z, 0.4 + a * 0.5, a);
  }
  /** Gotas y piruletas por corros, arbustos de algodón, chatarra junto al portón y cristales en el cuarzo. */
  private candy(R: Region, put: Put, x: number, z: number, r: number, a: number, arenas: Level['arenas']): void {
    const p = R.paint(x, z), near = (q: readonly number[], d: number) => Math.hypot(x - q[0], z - q[1]) < d; if (slickAt(x, z) > 0 || arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 5) || near(SP.book, 14) || near(SP.lab, 14)) return; if (near(SP.yard, 24) || near(SP.crusher, 30) || near(SP.work, 40)) { if (r > 0.88) put('junk', x, z, 0.8 + a * 0.9, a); return; } if (p.stone > 0.3) return; if (p.path > 0.45) { if (r > 0.975) put('drop', x, z, 0.6 + a * 0.3, a); return; }
    if (near(SP.quartz, 20)) { if (r < 0.1) put('crystal', x, z, 0.5 + a, a); return; } const n = noise(x / 12 + 330, z / 12); if (r < 0.02 + n * 0.1) put('lolly', x, z, 0.8 + a * 0.6, a); else if (r > 0.955 - n * 0.05) put('drop', x, z, 0.7 + a * 0.9, a); else if (r > 0.86 && r < 0.86 + p.forest * 0.05 + 0.012) put('puff', x, z, 0.75 + a * 0.6, a); else if (r > 0.45 && r < 0.47) put('bush', x, z, 0.7 + a * 0.5, a);
  }
  /** Zarzas bajas y helechos en lo sombrío, rosas silvestres en los claros; en la guarida, casi nada. */
  private thorn(R: Region, put: Put, x: number, z: number, r: number, a: number, arenas: Level['arenas']): void {
    const p = R.paint(x, z), near = (q: readonly number[], d: number) => Math.hypot(x - q[0], z - q[1]) < d; if (arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1) || near(TP.cima, 31) || p.stone > 0.4) return; if (p.path > 0.45) { if (r > 0.972) put('rock', x, z, 0.35 + a * 0.4, a); return; }
    const n = noise(x / 12 + 410, z / 12); if (near(TP.pueblo, 56)) { if (r < 0.05 + n * 0.1) put('roses', x, z, 0.9 + a * 0.6, a); else if (r > 0.97) put('bush', x, z, 0.6 + a * 0.5, a); return; }
    if (r < 0.03 + n * 0.09) put('sprig', x, z, 0.8 + a * 0.9, a); else if (r < 0.16 + n * 0.12) put('fern', x, z, 0.7 + a * 0.6, a); else if (r > 0.967) put('rock', x, z, 0.4 + a, a); else if (r > 0.92 - n * 0.05 && r < 0.945) put('roses', x, z, 0.9 + a * 0.7, a); else if (r > 0.45 && r < 0.475) put('murk', x, z, 0.6 + a * 0.6, a); else if (r > 0.6 && r < 0.612) put('shroom', x, z, 0.7 + a * 0.8, a);
  }
  /** Ceniza: piedras, basalto roto, escoria al rojo y matas secas cerca del pueblo. */
  private ash(R: Region, put: Put, x: number, z: number, r: number, a: number, arenas: Level['arenas']): void {
    const p = R.paint(x, z), rv = Math.hypot(x - VC.x, z - VC.z), inner = rv < 90; if (p.stone > 0.4 || arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1) || Math.hypot(x - LAIR.x, z - LAIR.z) < 30 || Math.abs(x) < 9 && z < -306 && z > -360) return; if (p.path > 0.45) { if (r > 0.965) put('ashrock', x, z, 0.35 + a * 0.4, a); return; }
    const n = noise(x / 12 + 510, z / 12); if (inner) { if (r < 0.05 + n * 0.05) put('slag', x, z, 0.7 + a * 0.9, a); else if (r > 0.94) put('basalt', x, z, 0.7 + a * 0.8, a); else if (r > 0.91) put('ashrock', x, z, 0.4 + a * 0.7, a); return; }
    if (Math.hypot(x - FP.obsidian[0], z - FP.obsidian[1]) < 24) { if (r < 0.1) put('basalt', x, z, 0.6 + a, a); return; } if (r < 0.02 + p.grass * 0.1) put('dry', x, z, 0.6 + a * 0.6, a); else if (r < 0.05 + p.grass * 0.16) put('fern', x, z, 0.5 + a * 0.4, a); else if (r > 0.955) put('ashrock', x, z, 0.4 + a * 1.1, a); else if (r > 0.935) put('basalt', x, z, 0.6 + a * 0.8, a); else if (r > 0.915 && z < -290) put('slag', x, z, 0.7 + a * 0.6, a);
  }
  private valley(R: Region, put: Put, x: number, z: number, h: number, r: number, a: number, arenas: Level['arenas']): void {
    const p = R.paint(x, z); if (p.stone > 0.4 || arenas.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1)) return; if (p.path > 0.45) { if (r > 0.95) put('rock', x, z, 0.4 + a * 0.6, a); return; }
    if (h < 2) { if (r < 0.1) put('fern', x, z, 0.8 + a * 0.6, a); else if (r > 0.88) put('rock', x, z, 0.6 + a * 1.3, a); return; }
    if (p.forest > 0.3) { for (let i = 0; i < 7; i++) { const u = hash(Math.round(x * 9) + i, Math.round(z * 7)), v = hash(Math.round(x * 5), Math.round(z * 11) + i); put('wheat', x + (u - 0.5) * 3.2, z + (v - 0.5) * 3.2, 0.9 + u * 0.45, v); } return; }
    const n = noise(x / 13 + 60, z / 13); if (r < 0.02 + n * 0.06) put('dry', x, z, 0.7 + a * 0.7, a); else if (r < 0.1 + n * 0.05) put('fern', x, z, 0.6 + a * 0.4, a); else if (r > 0.965) put('rock', x, z, 0.4 + a * 1.1, a); else if (r > 0.952 && x < 370) put('pumpkin', x, z, 0.8 + a * 0.6, a);
  }
  quality(q: string): void { this.range = q === 'alta' ? 1 : q === 'media' ? 0.8 : 0.5; }
  update(_t: number, cam: THREE.Vector3): void { for (const c of this.cells) c.m.visible = Math.max(Math.abs(c.x - cam.x), Math.abs(c.z - cam.z)) < c.reach * this.range; }
}
