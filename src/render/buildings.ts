// Edificios y construcciones del mundo. Las medidas coinciden con los cuerpos
// de data/world.ts: lo que se ve es lo que se pisa.
import * as THREE from 'three';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';
import { hash, noise } from '../data/world.ts';
import { frontierBuilding } from './frontier-buildings.ts';
import type { Building, Level } from '../sim/level.ts';
import { StaticKit } from './static-kit.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bogBuilding } from './bog-buildings.ts';
import { gelToon, wire } from './gel.ts';
import { gladeBuilding, halos, type Lit } from './glade-buildings.ts';
import { jellyPillar, slimeBuilding, type SlimeLive } from './slime-buildings.ts';
import { bushes, thornBuilding, thornhall, type Bush } from './thorn-buildings.ts';
import { valleyBuilding } from './valley-buildings.ts';
import { castleLive, drawCastle } from './castle-view.ts';
import { cellAt } from './theater-sight.ts';
import { drawLair, lairLive, witchHouse } from './lair-view.ts';
import { drawTheater, HALLS, sortRooms, theaterBuilding, theaterLive, type Hall } from './theater-view.ts';
import { forgeBuilding, forgeLive } from './forge-buildings.ts';
import { moorBuilding, moorLive, spire } from './moor-buildings.ts';
import { harborBuilding, harborLive } from './harbor-buildings.ts';
import { seeThrough, toon } from './toon.ts';
import { foliage, leafDepth, leafMaterial, type Blob } from './trees.ts';

const TIMBER = '#6b4a35', STONE = '#a7a3a6', DARK = '#4b3a34', GOLD = '#c5a059', WINE = '#7a1c33';
const PI = Math.PI;

/** Tejado de tejas en hileras, a dos aguas. Cumbrera a lo largo de x. */
function roof(k: StaticKit, w: number, d: number, y: number, rise: number, color: string): void {
  const a = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2), rows = Math.round(len / 0.52), C = new THREE.Color(color);
  for (const s of [1, -1]) for (let i = 0; i < rows; i++) {
    const t = (i + 0.5) / rows, col = C.clone().multiplyScalar(0.86 + 0.24 * t + (i % 2) * 0.05);
    for (let j = 0; j < 6; j++) k.box(w / 6 - 0.02, 0.13, len / rows + 0.14, col, [-w / 2 + (j + 0.5) * w / 6, y + rise * t + 0.12 + hash(i, j) * 0.03, s * d / 2 * (1 - t)], [s * a + (s > 0 ? 0.05 : -0.05), 0, 0], { jitter: 0.1 });
  }
  k.cyl(0.16, 0.16, w + 0.3, C.clone().multiplyScalar(0.7), [0, y + rise + 0.2, 0], [0, 0, PI / 2], 8);
  for (const s of [-1, 1]) for (const q of [1, -1]) k.box(0.16, 0.24, len + 0.35, TIMBER, [s * (w / 2 + 0.03), y + rise / 2 + 0.05, q * d / 4], [q * a, 0, 0]);
}
/** Frontón triangular. */
function gable(k: StaticKit, w: number, d: number, y: number, rise: number, color: string): void {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, rise * 0.97); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w - 0.3, bevelEnabled: false }); g.translate(0, 0, -(w - 0.3) / 2);
  k.add(g, color, [0, y, 0], [0, PI / 2, 0]); for (const q of [-1, 1]) { k.box(0.1, rise * 0.8, 0.16, TIMBER, [q * (w / 2 - 0.1), y + rise * 0.4, 0]); k.box(0.1, 0.16, d * 0.5, TIMBER, [q * (w / 2 - 0.1), y + rise * 0.42, 0]); }
}
function windowAt(k: StaticKit, glow: StaticKit, x: number, y: number, z: number, ry: number, shutter: string, flowers = true): void {
  const w = 0.9, h = 1.05;
  k.sub(() => {
    k.box(w + 0.24, h + 0.24, 0.12, TIMBER, [0, 0, 0]); for (const s of [-1, 1]) k.box(0.42, h + 0.1, 0.07, shutter, [s * (w / 2 + 0.36), 0, 0.06], [0, s * 0.22, 0]); k.box(0.07, h, 0.05, TIMBER, [0, 0, 0.09]); k.box(w, 0.07, 0.05, TIMBER, [0, 0.05, 0.09]);
    if (flowers) { k.box(w + 0.3, 0.2, 0.28, '#8a5a3c', [0, -h / 2 - 0.2, 0.16]); for (let i = 0; i < 7; i++) k.ball(0.1, ['#e8637c', '#ffd35a', '#ffffff', '#5a9a4a'][i % 4], [-0.45 + i * 0.15, -h / 2 - 0.05 + (i % 2) * 0.06, 0.18 + (i % 3) * 0.05], [1, 1, 1], 7); }
  }, [x, y, z], [0, ry, 0]);
  glow.sub(() => glow.box(w, h, 0.03, '#ffdf94', [0, 0, 0.07]), [x, y, z], [0, ry, 0]);
}
/** Entramado de madera sobre el yeso de una fachada (en su plano local). */
function frame(k: StaticKit, w: number, h: number, y: number, z: number, ry: number, cols: number, off: number): void {
  k.sub(() => {
    for (let i = 0; i <= cols; i++) k.box(0.2, h, 0.1, TIMBER, [-w / 2 + (i * w) / cols, y + h / 2, 0]);
    for (const q of [0.06, 1]) k.box(w + 0.2, 0.2, 0.11, TIMBER, [0, y + h * q, 0]);
    for (const i of [0, cols - 1]) k.box(0.14, Math.hypot(h, w / cols), 0.08, TIMBER, [-w / 2 + ((i + 0.5) * w) / cols, y + h / 2, 0], [0, 0, (i ? 1 : -1) * Math.atan2(w / cols, h)]);
  }, [Math.sin(ry) * off, 0, Math.cos(ry) * off + (ry === 0 ? 0 : z)], [0, ry, 0]);
}
function door(k: StaticKit, x: number, z: number, color: string, h = 2.2): void {
  k.box(1.5, h + 0.2, 0.18, TIMBER, [x, h / 2, z]); k.box(1.15, h, 0.14, color, [x, h / 2, z + 0.06]); for (const i of [-0.35, 0, 0.35]) k.box(0.04, h, 0.02, DARK, [x + i, h / 2, z + 0.14]); k.ball(0.06, GOLD, [x + 0.42, h * 0.48, z + 0.18]); k.box(1.9, 0.16, 0.7, STONE, [x, 0.02, z + 0.4]);
}

function cottage(k: StaticKit, glow: StaticKit, b: Building): void {
  k.at(b.x, b.y, b.z, b.yaw); glow.at(b.x, b.y, b.z, b.yaw);
  const w = 7.4, d = 6.2, c = b.color!, sh = b.roof!;
  k.box(w + 0.2, 1.7, d + 0.2, STONE, [0, -0.2, 0], undefined, { top: '#c4c0c0' }); for (let i = 0; i < 26; i++) { const s = i % 4, u = hash(i, 9) - 0.5; k.box(0.5 + hash(i, 2) * 0.35, 0.3, 0.1, i % 2 ? '#8f8b90' : '#b9b4b4', s < 2 ? [u * (w - 0.6), 0.05 + hash(i, 4) * 0.5, (s ? 1 : -1) * (d / 2 + 0.1)] : [(s === 2 ? 1 : -1) * (w / 2 + 0.1), 0.05 + hash(i, 4) * 0.5, u * (d - 0.6)], [0, s < 2 ? 0 : PI / 2, 0]); }
  k.box(w, 3, d, c, [0, 2.1, 0]); frame(k, w, 2.9, 0.68, 0, 0, 4, d / 2 + 0.02); frame(k, w, 2.9, 0.68, 0, PI, 4, d / 2 + 0.02); for (const s of [1, -1]) frame(k, d, 2.9, 0.68, 0, s * PI / 2, 3, w / 2 + 0.02);
  gable(k, w, d, 3.55, 2.45, c); roof(k, 8.4, 7.4, 3.4, 2.9, sh); door(k, -1, d / 2 + 0.02, sh);
  windowAt(k, glow, 1.9, 2, d / 2 + 0.05, 0, sh); windowAt(k, glow, w / 2 + 0.05, 2, 0, PI / 2, sh); windowAt(k, glow, -w / 2 - 0.05, 2, 0.2, -PI / 2, sh); windowAt(k, glow, w / 2 - 0.05, 4.5, 0, PI / 2, sh, false);
  k.box(0.9, 2.6, 0.9, STONE, [2.3, 5.8, -1.4]); k.box(1.1, 0.25, 1.1, '#8a8488', [2.3, 7.1, -1.4]); k.cyl(0.2, 0.24, 0.5, '#8a5a3c', [2.3, 7.4, -1.4]);
  k.cyl(0.4, 0.36, 0.8, '#8a6243', [3.2, 0.4, d / 2 + 0.7]); k.cyl(0.42, 0.42, 0.07, '#5a5a62', [3.2, 0.6, d / 2 + 0.7]); k.box(0.8, 0.6, 0.6, '#a77c52', [2.2, 0.3, d / 2 + 0.7], [0, 0.3, 0]);
}

export function text(t: string, w: number, h: number, bg = '#5a3f2a', fg = '#f4e6c4'): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d')!; x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = GOLD; x.lineWidth = 10; x.strokeRect(12, 12, c.width - 24, c.height - 24); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 90; do x.font = `800 ${s--}px Georgia, serif`; while (x.measureText(t).width > c.width - 80 || s > c.height * 0.62); x.fillText(t, c.width / 2, c.height / 2 + 4);
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon({ map: T, rim: 0 }));
}

function tavern(k: StaticKit, glow: StaticKit, b: Building, g: THREE.Group): void {
  k.at(b.x, b.y, b.z, b.yaw); glow.at(b.x, b.y, b.z, b.yaw);
  const w = 13, d = 8.4, c = b.color ?? '#f3e2c0', R = b.roof ?? WINE;
  k.box(w + 0.3, 1.9, d + 0.3, STONE, [0, -0.1, 0], undefined, { top: '#c4c0c0' }); k.box(w, 5.8, d, c, [0, 3.7, 0]);
  frame(k, w, 2.6, 0.85, 0, 0, 7, d / 2 + 0.02); frame(k, w, 2.9, 3.6, 0, 0, 7, d / 2 + 0.02); frame(k, w, 5.6, 0.85, 0, PI, 7, d / 2 + 0.02); for (const s of [1, -1]) { frame(k, d, 2.6, 0.85, 0, s * PI / 2, 4, w / 2 + 0.02); frame(k, d, 2.9, 3.6, 0, s * PI / 2, 4, w / 2 + 0.02); }
  gable(k, w, d, 6.5, 3.4, c); roof(k, 14.4, 10, 6.4, 3.8, R); door(k, 0, d / 2 + 0.05, WINE, 2.5);
  for (const x of [-4.6, -2.75, 2.75, 4.6]) { windowAt(k, glow, x, 2.2, d / 2 + 0.06, 0, WINE); windowAt(k, glow, x, 5.05, d / 2 + 0.06, 0, WINE); } windowAt(k, glow, 0, 5.05, d / 2 + 0.06, 0, WINE); for (const s of [1, -1]) for (const z of [-2, 2]) { windowAt(k, glow, s * (w / 2 + 0.05), 2.2, z, s * PI / 2, WINE); windowAt(k, glow, s * (w / 2 + 0.05), 5.05, z, s * PI / 2, WINE); }
  // Porche con vigas, parra y farolillos
  k.box(w + 1, 0.12, 5.6, '#a47b52', [0, 0.02, d / 2 + 2.8], undefined, { jitter: 0.02 }); for (let i = 0; i < 13; i++) k.box(0.05, 0.02, 5.6, '#7a583a', [-6.5 + i * 1.05, 0.09, d / 2 + 2.8]);
  for (const x of [-6, 6]) { k.cyl(0.17, 0.2, 3.3, TIMBER, [x, 1.65, d / 2 + 5.4], undefined, 8); k.box(0.12, 1, 0.12, TIMBER, [x - Math.sign(x) * 0.35, 2.9, d / 2 + 5.4], [0, 0, Math.sign(x) * 0.8]); k.box(0.2, 0.24, 5.8, TIMBER, [x, 3.35, d / 2 + 2.7]); }
  k.box(w + 0.4, 0.26, 0.24, TIMBER, [0, 3.4, d / 2 + 5.4]); for (let i = 0; i < 12; i++) k.box(0.12, 0.16, 6, '#7d5a40', [-5.8 + i * 1.055, 3.58, d / 2 + 2.8]);
  for (let i = 0; i < 9; i++) { const x = -5.4 + i * 1.35, y = 3.05 - Math.sin((i / 8) * PI) * 0.3; k.cyl(0.02, 0.02, 0.4, DARK, [x, y + 0.3, d / 2 + 5.4], undefined, 5); glow.ball(0.17, ['#ffd27a', '#ff9a6a', '#ffe9b0'][i % 3], [x, y, d / 2 + 5.4], [1, 1.2, 1], 10); }
  for (const [x, z, h] of [[-5.2, 6.2, 0], [-4.4, 5.6, 0], [-4.8, 5.9, 0.95], [5.3, 5.2, 0]] as const) { k.cyl(0.42, 0.38, 0.95, '#8a6243', [x, 0.55 + h, z]); for (const q of [-0.28, 0.28]) k.cyl(0.44, 0.44, 0.07, '#5a5a62', [x, 0.55 + h + q, z]); }
  k.box(0.14, 0.14, 1.5, DARK, [4, 4.1, d / 2 + 0.7]); const sg = text(b.sign!, 2.7, 0.8); for (const [z, r] of [[0.06, 0], [-0.06, PI]]) { const m = sg.clone(); m.rotation.y = r; m.position.z = z; const q = new THREE.Group(); q.add(m); q.position.set(b.x, b.y, b.z); q.rotation.y = b.yaw; const h = new THREE.Group(); h.position.set(0, 3.95, d / 2 + 5.62); h.add(m); q.add(h); g.add(q); }
  k.box(1.1, 3.2, 1.1, STONE, [-4.5, 8.8, -2]); k.box(1.3, 0.3, 1.3, '#8a8488', [-4.5, 10.4, -2]);
}

function stall(k: StaticKit, b: Building): void {
  k.at(b.x, b.y, b.z, b.yaw); const bread = b.color === '#c23a4a';
  k.box(3, 0.9, 1.1, '#9a6f48', [0, 0.45, 0.2]); k.box(3.2, 0.1, 1.35, '#c39a68', [0, 0.95, 0.2]); for (const x of [-1.5, 1.5]) for (const z of [-1.3, 0.75]) k.cyl(0.08, 0.09, 2.7, TIMBER, [x, 1.35, z], undefined, 7);
  for (let i = 0; i < 8; i++) { k.box(0.42, 0.06, 2.5, i % 2 ? '#f6efe0' : b.color!, [-1.47 + i * 0.42, 2.72, -0.2], [0.16, 0, 0]); k.box(0.42, 0.3, 0.05, i % 2 ? '#f6efe0' : b.color!, [-1.47 + i * 0.42, 2.38, 1.03]); }
  for (let i = 0; i < 12; i++) { const x = -1.25 + (i % 6) * 0.5, z = -0.05 + Math.floor(i / 6) * 0.42; if (bread) k.ball(0.17, i % 3 ? '#d99a4e' : '#b8743a', [x, 1.08, z], [i % 2 ? 1.5 : 1, 0.75, 1], 9, { top: '#f0c98a' }); else k.ball(0.14, ['#d8433a', '#e8a23a', '#6aa84a', '#8a4aa0'][i % 4], [x, 1.1, z], [1, 1, 1], 8); }
  for (const x of [-2.1, 2.2]) k.box(0.7, 0.5, 0.6, '#a77c52', [x, 0.25, 0.7], [0, x, 0]);
}

function arch(k: StaticKit, glow: StaticKit, b: Building): void {
  k.at(b.x, b.y, b.z, b.yaw); glow.at(b.x, b.y, b.z, b.yaw); const A = '#8b8793', D = '#6d6976';
  for (const s of [-1, 1]) { k.box(1.9, 0.7, 2, D, [s * 3, 0.2, 0]); for (let i = 0; i < 6; i++) k.box(1.4 - (i % 2) * 0.08, 0.82, 1.5 - (i % 2) * 0.06, i % 2 ? A : D, [s * 3, 0.95 + i * 0.82, 0], [0, (hash(i, 3) - 0.5) * 0.06, 0], { top: '#8fa27a', jitter: 0.12 }); k.ball(0.5, '#6f9a55', [s * 3.3, 0.6, 0.7], [1.3, 0.6, 0.8], 9); }
  for (let i = 0; i < 11; i++) { const a = PI * (i + 0.5) / 11; k.box(1.2, 1, 1.45, i % 2 ? A : D, [Math.cos(a) * 3, 5.6 + Math.sin(a) * 2.5, 0], [0, 0, a - PI / 2], { jitter: 0.12, top: '#8fa27a' }); }
  for (let i = 0; i < 9; i++) { const a = PI * (i + 1) / 10, p: [number, number, number] = [Math.cos(a) * 3, 5.6 + Math.sin(a) * 2.5, 0.78], on = i === 4; (on ? glow : k).add(new THREE.OctahedronGeometry(0.2), on ? '#ff8a8f' : '#2f2a38', p); }
  k.box(4.6, 5.4, 0.3, '#3a3644', [0, 2.9, 0]); k.add(new THREE.CircleGeometry(2.3, 20, 0, PI), '#3a3644', [0, 5.6, 0.15]); k.add(new THREE.CircleGeometry(2.3, 20, 0, PI), '#3a3644', [0, 5.6, -0.15], [0, PI, 0]);
}

function bridge(k: StaticKit, b: Building): void {
  k.at(b.x, 0, b.z); const L = b.len!, Y = (u: number) => 1.55 + 1.5 * Math.sin(u * PI), n = 46;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, sl = Math.cos(u * PI) * 1.5 * PI / L; k.box(4.1 + (hash(i, 1) - 0.5) * 0.25, 0.14, L / n - 0.05, i % 3 ? '#a87f57' : '#967049', [0, Y(u) - 0.07, (u - 0.5) * L], [-sl, (hash(i, 6) - 0.5) * 0.04, 0], { jitter: 0.14 }); }
  for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, z = (u - 0.5) * (L - 1.5), y = Y((z / L) + 0.5); k.box(0.2, 1.15, 0.2, TIMBER, [s * 2, y + 0.5, z]); k.ball(0.14, GOLD, [s * 2, y + 1.14, z], [1, 0.8, 1], 8); if (i < 8) { const z2 = ((i + 1.5) / 9 - 0.5) * (L - 1.5), y2 = Y(z2 / L + 0.5), dz = z2 - z; for (const h of [0.5, 0.95]) k.box(0.1, 0.12, Math.hypot(dz, y2 - y), '#8a6243', [s * 2, (y + y2) / 2 + h, (z + z2) / 2], [-Math.atan2(y2 - y, dz), 0, 0]); } }
    for (const z of [-6, 0, 6]) k.cyl(0.24, 0.3, 6, DARK, [s * 1.6, -0.6, z], undefined, 8); }
}

function passage(k: StaticKit, glow: StaticKit, b: Building): void {
  k.at(b.x, b.y, b.z, b.yaw); glow.at(b.x, b.y, b.z, b.yaw);
  if (b.sign === 'west') for (let i = 0; i < 46; i++) { const u = hash(i, 71) - 0.5; if (Math.abs(u) * 24 < 5) continue; const r = 0.9 + hash(i, 72) * 1.7, y = hash(i, 73) * 7 * (1 - Math.abs(u) * 0.5); k.add(new THREE.DodecahedronGeometry(r), i % 3 ? '#8a8690' : '#6f6b76', [u * 24, y, -1.6 - hash(i, 74) * 1.8 + (7 - y) * 0.12], [i, i * 2, i * 3], { top: '#a3a59a', jitter: 0.14 }); }
  else if (b.sign === 'north') {
    for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) k.box(5.4, 0.98, 3.2, i % 2 ? '#8f8b95' : '#7d7984', [s * 5.6, 0.4 + i, -1.6], undefined, { jitter: 0.08 }); for (let i = 0; i < 4; i++) k.box(0.9, 1, 3.4, '#8f8b95', [s * 5.6 - 2.1 + i * 1.4, 10.7, -1.6]); k.box(1.5, 3.6, 0.1, WINE, [s * 5.4, 5.8, 0.08]); k.add(new THREE.OctahedronGeometry(0.42), GOLD, [s * 5.4, 6, 0.14]); }
    k.box(6, 2.4, 3.2, '#7d7984', [0, 9, -1.6]); 
  } else {
    for (const s of [-1, 1]) { k.cyl(0.9, 1.5, 11, '#7a6470', [s * 5, 5, -1.5], [0, 0, s * 0.14], 10); for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.5, 2.6, 6), '#6a5563', [s * (5.6 + i * 1.3), 1, -1.5 + (i % 2)], [0.2, 0, s * 0.5]); }
    k.add(new THREE.TorusGeometry(5, 0.75, 8, 20, PI), '#7a6470', [0, 9.6, -1.5]); for (let i = 0; i < 9; i++) { const a = PI * (i + 0.5) / 9; glow.ball(0.24, i % 2 ? '#ffd9f0' : '#c9f5ff', [Math.cos(a) * 4.6, 9.4 + Math.sin(a) * 4.6, -0.9], [1, 1, 1], 8); }
  }
}

function roots(k: StaticKit, b: Building): void {
  k.at(b.x, b.y, b.z, b.yaw, b.s ?? 1); const pts = Array.from({ length: 9 }, (_, i) => { const a = PI * i / 8; return new THREE.Vector3(Math.cos(a) * 5.2, Math.sin(a) * 4.6 - 0.5, Math.sin(i * 1.7) * 0.7); });
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.52, 7), '#6d5361', [0, 0, 0], undefined, { top: '#6f8f5c' }); const p2 = pts.map((p, i) => new THREE.Vector3(p.x * 0.96, p.y * 0.9 + Math.sin(i * 2) * 0.35, p.z + 0.75)); k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p2), 26, 0.26, 6), '#7d6170');
  const big = (b.s ?? 1) > 3, f = big ? 0.32 : 1; for (let i = 0; i < 7; i++) { const p = pts[1 + i], h = (1.2 + (i % 3) * 0.7) * (big ? 0.6 : 1); if (big && i % 2) continue; k.cyl(0.05 * f, 0.015 * f, h, '#7fa06a', [p.x, p.y - 0.4 - h / 2, p.z], undefined, 5); }
}

/** Vetas alargadas en la corteza. */
const grain = (a: number, l: number) => 0.8 + 0.42 * noise(a, l) * (0.6 + 0.8 * noise(a * 2.6 + 5, l * 0.6));
/** Corteza: cilindro irregular con surcos. */
function trunkGeo(r: (h: number) => number, h: number, seg: number, rows: number, ridge: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, 1, h, seg, rows, true), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + h / 2, a = Math.atan2(p.getX(i), p.getZ(i)), n = noise(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + y * 0.09), f = r(y) * (1 + ridge * Math.sin(a * 9 + Math.sin(y * 0.22) * 1.6) * 0.5 + (n - 0.5) * 0.2); p.setX(i, Math.sin(a) * f); p.setZ(i, Math.cos(a) * f); }
  g.computeVertexNormals(); return g;
}
function greatTree(k: StaticKit, b: Building, g: THREE.Group): void {
  k.at(b.x, b.y, b.z); const B1 = '#7d6272', B2 = '#66505f';
  k.add(trunkGeo((h) => 5.1 + 3.4 * Math.exp(-h / 3.2) + 1.6 * Math.max(0, (h - 32) / 12) ** 2, 44, 44, 26, 0.09, 3), B1, [0, 21, 0], undefined, { top: '#6f9a63', jitter: 0, grain: (x, y, z) => grain(Math.atan2(x, z) * 7, y * 0.16) });
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35, L = 11 + hash(i, 8) * 6, s = Math.sin(a), c = Math.cos(a), pts = [[4.5, 4.2], [7, 1.9], [L * 0.8, 0.5], [L, -1]].map(([r, y]) => new THREE.Vector3(s * r + c * Math.sin(r) * 0.6, y, c * r - s * Math.sin(r) * 0.6)); k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 1.05, 8), B2, [0, 0, 0], undefined, { top: '#6f9a63' }); }
  const blobs: Blob[] = [];
  for (let i = 0; i < 9; i++) { const a = i * 0.698, L = 15 + hash(i, 5) * 6, y = 44 + hash(i, 6) * 8, s = Math.sin(a), c = Math.cos(a); k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[2, 36], [6, 40.5], [L * 0.7, y - 2], [L, y]].map(([r, h]) => new THREE.Vector3(s * r, h, c * r))), 12, 1.0, 7), B1); blobs.push({ x: s * L, y: y + 1.5, z: c * L, r: 7.4 + hash(i, 7) * 2 }); blobs.push({ x: s * L * 0.55, y: y + 6, z: c * L * 0.55, r: 7.2 }); }
  blobs.push({ x: 0, y: 59, z: 0, r: 9.5 });
  const m = new THREE.Mesh(foliage(blobs, 620, 3.3, '#1c6f72', '#cdeb9a', 9), leafMaterial()); m.customDepthMaterial = leafDepth(); m.position.set(b.x, b.y, b.z); m.castShadow = true; m.name = 'copa-grande'; g.add(m);
}
function fallenTrunk(k: StaticKit, b: Building): void {
  k.at(b.x, b.y, b.z, b.yaw); const L = b.len!, R = 5.35, cy = 3.6, s0 = 2.32;
  // Cáscara abierta por abajo: exterior, interior y bordes rotos.
  for (const [r, side, c] of [[R, 1, '#7b6256'], [R - 0.75, -1, '#8a6c60']] as const) {
    const g = new THREE.CylinderGeometry(r, r, L, 44, 30, true, -s0, s0 * 2), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), f = 1 + (side > 0 ? 0.035 * Math.sin(a * 14 + Math.sin(y * 0.4)) + (noise(a * 2 + 9, y * 0.25) - 0.5) * 0.07 : 0); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); if (Math.abs(y) > L / 2 - 0.1) p.setY(i, y + Math.sin(a * 5 + y) * 1.5); }
    g.rotateX(PI / 2); g.rotateZ(PI); if (side < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const q = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, q); } } g.computeVertexNormals(); k.add(g, c, [0, cy, 0], undefined, { jitter: 0, grain: (x, y, z) => grain(Math.atan2(x, y - cy) * 6 + side, z * 0.2), ...(side > 0 ? { top: '#86a765' } : {}) });
  }
  for (const e of [-1, 1]) for (let i = 0; i < 16; i++) { const a = -s0 + (i / 15) * s0 * 2; k.box(0.9, 0.85, 1, '#b08c6a', [Math.sin(a) * (R - 0.38), cy + Math.cos(a) * (R - 0.38), e * (L / 2 - 0.35 + Math.sin(a * 5) * 0.3)], [0, 0, -a]); }
  for (const [x, y, z, r] of [[-5.3, 5, 8, 0.7], [-5.6, 3.4, 9.4, 0.5], [5.4, 4.6, -6, 0.8], [5.7, 3, -4.8, 0.55], [5.2, 5.6, 14, 0.6]] as const) k.cyl(r, r * 0.4, 0.22, '#d98a3f', [x, y, z], undefined, 12, { top: '#f2c06a' });
}

export class Buildings {
  readonly group = new THREE.Group(); private sails: THREE.Object3D[] = []; private water: THREE.Mesh[] = [];
  /** Con nivel, se construye del todo; sin él, hay que recorrer `build` poco a poco. */
  constructor(l?: Level) { if (l) for (const _ of this.build(l)); }
  *build(l: Level): Generator<void> {
    const lit: Lit[] = [], wglow = new Map<string, StaticKit>(), g = this.group, wilds = new Map<string, StaticKit>(), gels = new Map<string, StaticKit>(), live: SlimeLive = { wires: new Map() }, leafy: Bush[] = [];
    // Lo de fuera de la aldea va por sectores, para no dibujar lo que no se ve.
    // Por sectores: lo que queda fuera de la imagen o más allá de la niebla no se dibuja.
    const cell = (m: Map<string, StaticKit>, x: number, z: number) => { const k = `${Math.floor(x / 40)},${Math.floor(z / 40)}`; return m.get(k) ?? m.set(k, new StaticKit()).get(k)!; }, wildAt = (x: number, z: number) => cell(wilds, x, z);
    for (const b of l.buildings) {
      yield;
      const k = wildAt(b.x, b.z), G = cell(wglow, b.x, b.z);
      if (b.type === 'castle') { yield* drawCastle(k, G, b, this.castle); continue; }
      if (b.type === 'lairhouse') { yield* drawLair(this.lair, g); continue; } if (b.type === 'witchhouse') { witchHouse(k, G, b, lit); continue; }
      if (b.type === 'thornhall') { yield* thornhall(k, G, leafy, b, lit); continue; }
      if (b.type === 'theater') { yield* drawTheater(k, G, b, this.theater); continue; }
      if (frontierBuilding(k, b) || theaterBuilding(k, G, b, g, lit, this.theater)) continue;
      if (valleyBuilding(k, G, b, l) || gladeBuilding(k, G, b, l, g, lit) || bogBuilding(k, G, b, g, lit) || slimeBuilding(k, G, cell(gels, b.x, b.z), b, l, g, lit, live) || thornBuilding(k, G, b, l, lit, leafy) || forgeBuilding(k, G, b, l, g, lit, this.forge) || moorBuilding(k, G, b, l, g, lit, this.moor) || harborBuilding(k, G, b, l, g, lit, this.harbor)) continue; k.at(0, 0, 0); G.at(0, 0, 0);
      switch (b.type) {
        case 'cottage': cottage(k, G, b); break; case 'tavern': tavern(k, G, b, g); break; case 'stall': stall(k, b); break; case 'arch': arch(k, G, b); break; case 'bridge': bridge(k, b); break; case 'passage': passage(k, G, b); break; case 'roots': roots(k, b); break; case 'greatTree': greatTree(k, b, g); break; case 'fallenTrunk': fallenTrunk(k, b); break;
        case 'block': { k.at(b.x, b.y, b.z, b.yaw); const w = b.w!, h = b.h!, d = b.d!, wood = b.color === 'wood'; k.box(w, h, d, wood ? '#9a6e48' : '#9a96a0', [0, h / 2, 0], undefined, { top: wood ? '#b98c5e' : '#b8b4ba' }); if (wood) for (let x = -w / 2 + 0.5; x < w / 2; x += 0.6) k.box(0.05, 0.03, d + 0.02, '#6b4a35', [x, h, 0]); else { k.box(w + 0.16, 0.18, d + 0.16, '#a9a5ae', [0, h - 0.09, 0], undefined, { top: '#c2bfc4' }); k.box(w + 0.12, 0.3, d + 0.12, '#85818c', [0, 0.05, 0]); } break; }
        case 'signpost': k.at(b.x, b.y, b.z, b.yaw); k.cyl(0.07, 0.09, 1.7, TIMBER, [0, 0.8, 0], undefined, 7); k.box(1.25, 0.72, 0.09, '#b98c5e', [0, 1.35, 0.08]); for (const y of [1.04, 1.68]) k.box(1.35, 0.09, 0.13, '#7a5236', [0, y, 0.08]); for (let i = 0; i < 3; i++) k.box(0.85 - i * 0.18, 0.05, 0.02, '#5a3a28', [-i * 0.09, 1.52 - i * 0.16, 0.135]); break;
        case 'lamp': k.at(b.x, b.y, b.z); G.at(b.x, b.y, b.z); k.cyl(0.07, 0.1, 3, DARK, [0, 1.5, 0], undefined, 8); k.cyl(0.2, 0.26, 0.25, STONE, [0, 0.1, 0], undefined, 8); k.box(0.42, 0.06, 0.42, DARK, [0, 3, 0]); k.add(new THREE.ConeGeometry(0.36, 0.3, 4), DARK, [0, 3.65, 0], [0, PI / 4, 0]); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.box(0.04, 0.5, 0.04, DARK, [x * 0.17, 3.26, z * 0.17]); G.box(0.28, 0.42, 0.28, '#ffe09a', [0, 3.26, 0]); break;
        case 'fence': k.at(b.x, b.y, b.z, b.yaw); for (let i = 0; i <= 5; i++) { const x = -b.len! / 2 + (i * b.len!) / 5, w = { x: b.x + x * Math.cos(b.yaw), z: b.z - x * Math.sin(b.yaw) }, y = l.height(w.x, w.z) - b.y; k.box(0.16, 1.4, 0.16, TIMBER, [x, y + 0.5, 0], [0, 0, (hash(i, 2) - 0.5) * 0.1]); if (i < 5) { const x2 = x + b.len! / 5, y2 = l.height(b.x + x2 * Math.cos(b.yaw), b.z - x2 * Math.sin(b.yaw)) - b.y; for (const h of [0.45, 0.9]) k.box(Math.hypot(b.len! / 5, y2 - y), 0.13, 0.07, '#9a7350', [(x + x2) / 2, (y + y2) / 2 + h, 0.05], [0, 0, Math.atan2(y2 - y, x2 - x)]); } } break;
        case 'fountain': { k.at(b.x, b.y, b.z); k.cyl(2.5, 2.7, 0.85, '#b9b3b2', [0, 0.42, 0], undefined, 12); k.cyl(2.62, 2.62, 0.16, '#d6d0cc', [0, 0.88, 0], undefined, 12); k.cyl(2.2, 2.2, 0.05, '#7c868c', [0, 0.72, 0], undefined, 12); k.cyl(0.34, 0.5, 2.2, '#b9b3b2', [0, 1.6, 0], undefined, 8); k.cyl(1.15, 0.45, 0.42, '#d6d0cc', [0, 2.35, 0], undefined, 12); k.cyl(0.18, 0.28, 0.8, '#b9b3b2', [0, 2.9, 0], undefined, 8); k.add(new THREE.OctahedronGeometry(0.34), GOLD, [0, 3.5, 0]);
          const wm = new THREE.MeshBasicMaterial({ color: '#8fdcea', transparent: true, opacity: 0.75 }); for (const [r, y] of [[2.2, 0.8], [1.05, 2.52]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24).rotateX(-PI / 2), wm); m.position.set(b.x, b.y + y, b.z); g.add(m); }
          for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.sin(a) * 1.05, 2.5, Math.cos(a) * 1.05), new THREE.Vector3(Math.sin(a) * 1.6, 2.5, Math.cos(a) * 1.6), new THREE.Vector3(Math.sin(a) * 1.75, 0.82, Math.cos(a) * 1.75)), m = new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.07, 5), new THREE.MeshBasicMaterial({ color: '#d9f6fb', transparent: true, opacity: 0.8 })); m.position.set(b.x, b.y, b.z); g.add(m); this.water.push(m); } break; }
        case 'mill': { k.at(b.x, b.y, b.z, b.yaw); G.at(b.x, b.y, b.z, b.yaw); k.cyl(2.75, 3, 1.4, STONE, [0, 0.4, 0], undefined, 12); k.cyl(1.95, 2.7, 10, '#f3ead6', [0, 5.9, 0], undefined, 12); for (let i = 0; i < 12; i++) { const a = i * PI / 6; k.box(0.12, 9.9, 0.12, TIMBER, [Math.sin(a) * 2.38, 5.9, Math.cos(a) * 2.38], [-0.075 * Math.cos(a), 0, 0.075 * Math.sin(a)]); } k.add(new THREE.ConeGeometry(2.6, 3, 12), WINE, [0, 12.3, 0]); k.cyl(2.65, 2.65, 0.25, TIMBER, [0, 10.85, 0], undefined, 12); k.ball(0.25, GOLD, [0, 13.9, 0]);
          k.cyl(4.4, 4.4, 0.24, '#a47b52', [0, 5.28, 0], undefined, 16); for (let i = 0; i < 16; i++) { const a = i * PI / 8; if (i === 2) continue; k.box(0.1, 0.9, 0.1, TIMBER, [Math.sin(a) * 4.25, 5.8, Math.cos(a) * 4.25]); k.box(1.7, 0.09, 0.09, TIMBER, [Math.sin(a + PI / 16) * 4.2, 6.22, Math.cos(a + PI / 16) * 4.2], [0, a + PI / 16, 0]); if (i % 2) k.box(0.14, 2.2, 0.14, TIMBER, [Math.sin(a) * 3.5, 4.4, Math.cos(a) * 3.5], [0.75 * Math.cos(a), 0, -0.75 * Math.sin(a)]); }
          door(k, 0, 2.75, WINE); windowAt(k, G, 0, 8.6, 2.2, 0, WINE, false); windowAt(k, G, 2.55, 3.4, 0, PI / 2, WINE); const s = new StaticKit(); s.at(0, 0, 0); s.cyl(0.35, 0.35, 0.7, DARK, [0, 0, 0], [PI / 2, 0, 0]); for (let i = 0; i < 4; i++) s.sub(() => { s.box(0.2, 7.2, 0.16, TIMBER, [0, 3.8, 0]); s.box(1.5, 5.4, 0.05, '#fbf6ea', [0.8, 4.5, 0.02]); for (let q = 0; q < 6; q++) s.box(1.6, 0.08, 0.1, TIMBER, [0.8, 1.9 + q * 1.05, 0.05]); s.box(0.08, 5.4, 0.1, TIMBER, [1.55, 4.5, 0.05]); }, [0, 0, 0], [0, 0, i * PI / 2]);
          const sm = new THREE.Mesh(s.build(), toon({ vertexColors: true, rim: 0.1, side: THREE.DoubleSide })); sm.castShadow = true; const h = new THREE.Group(), o = new THREE.Group(); h.position.set(b.x, b.y, b.z); h.rotation.y = b.yaw; o.position.set(0, 10.2, 2.9); o.add(sm); h.add(o); g.add(h); this.sails.push(sm); break; }
        case 'caldron': k.at(b.x, b.y, b.z, b.yaw); G.at(b.x, b.y, b.z, b.yaw); k.ball(0.72, '#3a3a46', [0, 0.85, 0], [1, 0.85, 1], 16); k.cyl(0.62, 0.62, 0.12, '#4d4d5a', [0, 1.35, 0], undefined, 16); G.cyl(0.54, 0.54, 0.04, '#8dffa0', [0, 1.4, 0], undefined, 16); for (let i = 0; i < 3; i++) { const a = i * 2.1; k.cyl(0.07, 0.07, 0.9, DARK, [Math.sin(a) * 0.6, 0.3, Math.cos(a) * 0.6], [0.3 * Math.cos(a), 0, -0.3 * Math.sin(a)], 6); k.cyl(0.09, 0.09, 1, '#7a5236', [0, 0.1, 0], [PI / 2, a, 0], 6); } G.ball(0.22, '#ffae4a', [0, 0.2, 0], [1.3, 0.8, 1.3], 8);
          k.box(2, 0.9, 0.8, '#8a6243', [1.9, 0.45, -0.6]); for (let i = 0; i < 6; i++) { const x = 1.1 + i * 0.3; G.cyl(0.07, 0.1, 0.22, ['#ff7a8a', '#7affc0', '#ffd86a', '#8ab8ff'][i % 4], [x, 1.02, -0.6 + (i % 2) * 0.24], undefined, 8); k.cyl(0.035, 0.035, 0.1, '#a77c52', [x, 1.18, -0.6 + (i % 2) * 0.24], undefined, 6); } break;
        case 'counter': { k.at(b.x, b.y, b.z, b.yaw); k.box(2.6, 1, 0.8, '#8a6243', [0, 0.5, 0]); k.box(2.9, 0.1, 1.05, '#c39a68', [0, 1.05, 0]); for (const x of [-1.25, 1.25]) k.box(0.12, 2.9, 0.12, TIMBER, [x, 1.45, -0.3]); for (let i = 0; i < 6; i++) k.box(0.5, 0.06, 1.7, i % 2 ? '#f6efe0' : b.color ?? WINE, [-1.25 + i * 0.5, 2.9, 0.1], [0.2, 0, 0]); for (let i = 0; i < 4; i++) { k.ball(0.13, '#e8304a', [-0.9 + i * 0.36, 1.24, 0.1], [1, 1, 1], 9); k.cyl(0.04, 0.05, 0.12, '#f4efe4', [-0.9 + i * 0.36, 1.4, 0.1], undefined, 7); } k.add(new THREE.OctahedronGeometry(0.2), '#ff7aa8', [0.95, 1.36, 0.1]);
          const t = text('TIENDA', 1.7, 0.45); const h = new THREE.Group(); h.position.set(b.x, b.y, b.z); h.rotation.y = b.yaw; t.position.set(0, 2.45, 0.62); h.add(t); g.add(h); break; }
        case 'ruins': { k.at(b.x, b.y, b.z, b.yaw); const S = '#a9aaa2'; k.cyl(6.4, 6.6, 0.5, '#8f9389', [0, -0.08, 0], undefined, 24, { top: '#a7b096' }); k.cyl(4.4, 4.4, 0.06, '#b9bcae', [0, 0.2, 0], undefined, 24); for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2, h = 3 + (i % 3) * 1.6, r = 11, x = Math.sin(a) * r, z = Math.cos(a) * r, y = l.height(b.x + x * Math.cos(b.yaw) + z * Math.sin(b.yaw), b.z - x * Math.sin(b.yaw) + z * Math.cos(b.yaw)) - b.y; k.box(1.9, 0.5, 1.9, '#8f9389', [x, y + 0.1, z], [0, a, 0]); for (let q = 0; q < h; q++) k.cyl(0.68, 0.72, 0.96, q % 2 ? S : '#989a92', [x, y + 0.8 + q, z], [0, 0, (hash(i, q) - 0.5) * 0.05], 10, { top: '#8fa878' }); if (i % 3 === 2) k.box(1.8, 0.45, 1.8, S, [x, y + h + 0.5, z], [0, a, 0], { top: '#8fa878' }); } for (let i = 0; i < 9; i++) k.box(0.7 + hash(i, 1), 0.5, 0.6, '#989a92', [Math.sin(i * 2.2) * (7.5 + (i % 3)), 0.1, Math.cos(i * 2.2) * (7.5 + (i % 3))], [hash(i, 2), i, hash(i, 3)], { top: '#8fa878' }); break; }
        case 'quarry': {
          k.at(b.x, 8, b.z); G.at(b.x, 8, b.z); for (let i = 0; i < 30; i++) { const a = i * 2.39, r = 14 + hash(i, 1) * 4.5; if (Math.sin(a) > 0.75) continue; const s = 0.5 + hash(i, 2) * 0.9; k.box(s * 1.6, s, s * 1.3, i % 2 ? '#9a96a0' : '#85818c', [Math.sin(a) * r, s * 0.45, Math.cos(a) * r], [0, i, 0], { top: '#b8b4ba', jitter: 0.12 }); }
          // Campamento enano: tienda, cajas, raíl con vagoneta y grúa
          k.sub(() => { for (const s of [-1, 1]) k.box(3.4, 0.1, 2.5, s > 0 ? '#c9a227' : '#b8901f', [0, 1.05, s * 0.85], [s * 0.88, 0, 0]); for (const x of [-1.7, 1.7]) k.box(0.1, 2.2, 0.1, TIMBER, [x, 1.05, 0]); k.box(3.7, 0.12, 0.12, TIMBER, [0, 2.1, 0]); }, [19, 0, 13.5], [0, 0.9, 0]);
          for (const [x, z, y, w] of [[13, 13, 0, 0.8], [13.8, 13.8, 0, 0.7], [13.4, 13.3, 0.75, 0.6]]) k.box(w, w * 0.9, w, '#a77c52', [x, y + w * 0.45, z], [0, x, 0]); for (let i = 0; i < 9; i++) { k.box(1.5, 0.08, 0.25, '#6b4a35', [10 - i * 1.1, 0.06, -8 - i * 0.35], [0, 1.25, 0]); } k.sub(() => { k.box(1.5, 0.75, 1, '#5a6070', [0, 0.75, 0]); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) k.cyl(0.2, 0.2, 0.1, '#3a3a44', [x, 0.25, z], [PI / 2, 0, 0], 10); for (let i = 0; i < 6; i++) k.add(new THREE.DodecahedronGeometry(0.24), i % 2 ? '#c98a4a' : '#8a8690', [-0.5 + i * 0.2, 1.2, (i % 3 - 1) * 0.25], [i, i, 0]); }, [7, 0.05, -9.2], [0, 0.32, 0]);
          k.cyl(0.18, 0.24, 7, TIMBER, [-1, 3.5, 15.5], undefined, 8); k.box(0.22, 0.22, 6, TIMBER, [-1, 6.6, 13.4], [0.25, 0, 0]); k.cyl(0.03, 0.03, 3.2, '#3a3a44', [-1, 5.6, 10.8], undefined, 5); k.box(1, 0.8, 1, '#9a96a0', [-1, 3.7, 10.8]);
          for (const [x, z] of [[8, 16], [-2, -15], [12, -14]]) { k.cyl(0.35, 0.22, 0.4, '#5a6070', [x, 1, z], undefined, 8); k.cyl(0.06, 0.09, 0.9, '#3a3a44', [x, 0.45, z], undefined, 6); G.ball(0.26, '#ffb04a', [x, 1.35, z], [1, 1.5, 1], 8); }
          // Forja fría: círculo de piedra con runas azules
          k.at(-134.5, 8, -120); G.at(-134.5, 8, -120); k.cyl(12.4, 12.6, 0.12, '#77737f', [0, 0.02, 0], undefined, 40, { top: '#8a8692' }); k.cyl(4, 4.1, 0.16, '#6a6672', [0, 0.05, 0], undefined, 24, { top: '#97939f' }); for (let i = 0; i < 12; i++) { const a = i * PI / 6; G.box(0.5, 0.04, 1.3, i % 2 ? '#7fd8ff' : '#b8ecff', [Math.sin(a) * 9.4, 0.1, Math.cos(a) * 9.4], [0, a, 0]); if (i % 3 === 0) { k.cyl(0.6, 0.85, 5.5, '#6f6b78', [Math.sin(a + 0.26) * 13.4, 2.7, Math.cos(a + 0.26) * 13.4], undefined, 8, { top: '#a5a3ac' }); G.ball(0.36, '#8fe0ff', [Math.sin(a + 0.26) * 13.4, 5.8, Math.cos(a + 0.26) * 13.4], [1, 1.3, 1], 8); } } break;
        }
        case 'nest': { k.at(b.x, b.y, b.z, b.yaw, b.s ?? 1); for (let i = 0; i < 20; i++) { const a = -2.6 + (i / 19) * 5.2; k.add(new THREE.DodecahedronGeometry(1.3 + hash(i, 3) * 0.8), '#77737e', [Math.sin(a) * 3.4, 1.8 + Math.cos(a) * 3, -0.8 - hash(i, 4)], [i, i, i], { top: '#7f9a6a', jitter: 0.12 }); } // Dosel de telaraña sobre el nido y capullos colgando
          k.at(-140, 3.5, 40); G.at(-140, 3.5, 40); for (let i = 0; i < 9; i++) { const a = i * 0.72 + 0.2, r = 9 + hash(i, 5) * 5; k.ball(0.6 + hash(i, 6) * 0.4, '#ece6f8', [Math.sin(a) * r, 5 + hash(i, 7) * 4, Math.cos(a) * r], [0.7, 1.35, 0.7], 10); k.cyl(0.03, 0.03, 9, '#f4f2ff', [Math.sin(a) * r, 11 + hash(i, 7) * 2, Math.cos(a) * r], undefined, 4); } for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 15 + hash(i, 8) * 1.8; if (Math.sin(a) > 0.7) continue; k.ball(0.35 + hash(i, 9) * 0.35, i % 2 ? '#d8c8f0' : '#efe6ff', [Math.sin(a) * r, 0.25, Math.cos(a) * r], [1, 0.9, 1], 9); }
          const pts: number[] = []; const R = 21; for (let i = 0; i < 12; i++) { const a = i * PI / 6; pts.push(0, 13, 0, Math.sin(a) * R, 19, Math.cos(a) * R); for (let q = 1; q < 12; q++) { const r = q * 1.75, a2 = a + PI / 6, y = 13 + 6 * (r / R) ** 2; pts.push(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a2) * r, y, Math.cos(a2) * r); } } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const ln = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#f4f2ff', transparent: true, opacity: 0.85 })); ln.position.set(-140, 3.5, 40); g.add(ln); break; }
      }
    }
    // Plataformas sueltas (repisas, copas, rocas, nenúfares y vigas)
    for (const p of l.pillars) {
      const y = p.y + p.h / 2, k = wildAt(p.x, p.z); k.at(p.x, y, p.z, p.x); if (p.kind === 'jelly') { const J = cell(gels, p.x, p.z); J.at(p.x, y, p.z, p.x); jellyPillar(J, p.r, p.h, p.x); continue; }
      if (p.kind === 'shelf') { const g2 = new THREE.SphereGeometry(p.r, 18, 6, 0, PI * 2, 0, PI / 2); g2.scale(1, 0.12, 1); k.add(g2, '#d9853c', [0, -0.06 - p.r * 0.06, 0], undefined, { top: '#f0b45c' }); k.cyl(p.r * 0.985, p.r * 0.45, 0.75, '#f3e2c4', [0, -0.5, 0], undefined, 18); for (let i = 0; i < 5; i++) k.cyl(0.24 + hash(i, 3) * 0.16, 0.24, 0.03, '#fbe6bd', [Math.sin(i * 1.4) * p.r * 0.62, 0.04, Math.cos(i * 1.4) * p.r * 0.62], undefined, 8); }
      else if (p.kind === 'sandstone') { k.sub(() => spire(k, p.r, p.h, Math.round(p.x * 3) & 31, p.y - p.h, 13), [0, -p.h, 0]); }
      else if (p.kind === 'basalt') { for (let i = 0; i < 7; i++) { const a = i * 1.047, d = i ? p.r * 0.62 : 0; k.cyl(p.r * 0.42, p.r * 0.44, p.h, i % 2 ? '#3a3034' : '#4c3f43', [Math.sin(a) * d, -p.h / 2 - (i ? hash(i, Math.round(p.x)) * 0.1 : 0), Math.cos(a) * d], [0, p.x, 0], 6, { top: '#7a6a68' }); } }
      else if (p.kind === 'moss') { k.cyl(p.r, p.r * 0.82, p.h, '#6f5866', [0, -p.h / 2, 0], undefined, 18, { top: '#83ad5e' }); k.cyl(p.r * 0.97, p.r, 0.12, '#83ad5e', [0, 0, 0], undefined, 18, { top: '#93bd66' }); for (let i = 0; i < 10; i++) { const a = i * 0.63; k.cyl(0.05, 0.01, 1 + hash(i, 1) * 1.6, '#7fa86a', [Math.sin(a) * p.r * 0.95, -0.9, Math.cos(a) * p.r * 0.95], undefined, 5); k.ball(0.22, '#8fbd62', [Math.sin(a + 0.3) * p.r * 0.88, 0.02, Math.cos(a + 0.3) * p.r * 0.88], [1.4, 0.7, 1.4], 7); } }
      else if (p.kind === 'lily') { k.add(new THREE.CylinderGeometry(p.r, p.r * 0.9, 0.12, 22, 1, false, 0.3, 5.8), '#4f9a5a', [0, -0.06, 0], undefined, { top: '#7cc46a' }); k.ball(0.2, '#ffb7d0', [0.6, 0.12, 0.4], [1, 0.8, 1], 8); }
      else { const g3 = new THREE.CylinderGeometry(p.r, p.r * 1.08, p.h, 14, Math.max(2, Math.round(p.h / 1.6))), q = g3.getAttribute('position'); for (let i = 0; i < q.count; i++) { const qy = q.getY(i); if (qy > p.h / 2 - 0.05) continue; const a = Math.atan2(q.getX(i), q.getZ(i)), f = 1 + (noise(Math.sin(a) * 2 + p.x, qy * 0.6 + Math.cos(a) * 2) - 0.5) * 0.24; q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } const f3 = g3.toNonIndexed(); f3.computeVertexNormals(); k.add(f3, '#8a8590', [0, -p.h / 2, 0], undefined, { top: p.h > 6 ? '#8fb35f' : '#b3b0b2' }); }
    }
    for (const b of l.blocks) { const wild = wildAt(b.x, b.z); wild.at(b.x, b.y, b.z, b.yaw ?? 0); wild.add(new THREE.CylinderGeometry(b.w * 0.56, b.w * 0.62, b.d, 9, 4).rotateX(PI / 2).scale(1, b.h / b.w * 0.95, 1), '#7b6256', [0, 0, 0], [b.pitch ?? 0, 0, 0], { top: '#83a862' }); }
    const mat = toon({ vertexColors: true, rim: 0.12, key: 'obra', patch: (s) => {
      // Trazo de pincel muy leve: quita el aspecto plano a paredes, corteza y roca.
      s.uniforms.uNoise = { value: noiseTexture() }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + noiseGLSL('on'))
        .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 wa = abs(vWorldN); vec2 wq = wa.y > 0.7 ? vWorldP.xz : vec2(wa.x > wa.z ? vWorldP.z : vWorldP.x, vWorldP.y); float br = on(wq * vec2(5.0, 1.3)) * 0.6 + on(wq * vec2(14.0, 3.0) + 7.0) * 0.4; diffuseColor.rgb *= 0.91 + 0.18 * br;');
    } }), gm = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const [k, m] of [...[...wilds.values()].map((w) => [w, mat] as const), ...[...wglow.values()].map((w) => [w, gm] as const)]) if (!k.empty) { const o = new THREE.Mesh(k.build(), m), b = o.geometry.boundingSphere!; if (m === mat) o.castShadow = o.receiveShadow = true; g.add(o); this.lots.push({ m: o, x: b.center.x, z: b.center.z, r: b.radius }); yield; }
    if ([...gels.values()].some((q) => !q.empty)) { const jm = gelToon(); for (const J of gels.values()) if (!J.empty) { const o = new THREE.Mesh(J.build(), jm); o.castShadow = o.receiveShadow = true; o.renderOrder = 1; g.add(o); yield; } }
    for (const [i, q] of live.wires) { const o = new THREE.Mesh(mergeGeometries(q), wire()); this.wires[i] = o.material; g.add(o); }
    if (leafy.length) { g.add(bushes(leafy)); yield; }
    if (lit.length) g.add(halos(lit));
    const poleMat = toon({ vertexColors: true, rim: 0.12, key: 'palo', patch: (s) => seeThrough(s, '#include <color_fragment>') });
    if (this.castle.kits) {
      const C = this.castle, K = C.kits!, put = (q: StaticKit, to: THREE.Object3D, m: THREE.Material) => { if (q.empty) return; const o = new THREE.Mesh(q.build(), m); if (m !== gm) o.castShadow = o.receiveShadow = true; to.add(o); }; put(K.inner, C.inner, mat); yield; put(K.glow, C.inner, gm); put(K.poles, C.inner, poleMat); yield;
      for (let i = 0; i < C.still.length; i++) { put(K.still[i], C.still[i], mat); put(K.stillGlow[i], C.still[i], gm); put(K.alive[i], C.alive[i], mat); put(K.aliveGlow[i], C.alive[i], gm); for (const [j, to] of [C.still[i], C.alive[i]].entries()) if (K.lits[i * 2 + j].length) to.add(halos(K.lits[i * 2 + j])); C.alive[i].visible = false; C.inner.add(C.still[i], C.alive[i]); yield; }
      for (const h of C.hands) { const m = (h.userData.spin as THREE.Group).children[0] as THREE.Mesh; m.material = mat; g.add(h); } g.add(C.inner); C.kits = null;
    }
    if (this.theater.kits) {
      const T = this.theater, K = T.kits!, put = (q: StaticKit, to: THREE.Object3D, m: THREE.Material) => { if (q.empty) return; const o = new THREE.Mesh(q.build(), m); if (m !== gm) o.castShadow = o.receiveShadow = true; to.add(o); }; { // Cada triángulo, con la sala a la que mira: así la fachada y las salas que no se ven se apagan enteras
        const parts: { from: Hall | 'fuera'; g: THREE.BufferGeometry }[] = [{ from: 'fuera', g: K.shell.build() }]; yield; for (const h of HALLS) if (!K.rooms[h].empty) { parts.push({ from: h, g: K.rooms[h].build() }); yield; } const sorted = yield* sortRooms(parts); for (const [h, q] of sorted) { const o = new THREE.Mesh(q, mat); o.castShadow = o.receiveShadow = true; if (h === 'fuera') g.add((T.shell = o)); else T.halls[h as Hall].add(o); } for (const h of HALLS) { put(K.glow[h], T.halls[h], gm); T.inner.add(T.halls[h]); } yield; } put(K.lamps, T.lamps, gm); T.lamps.add(halos(K.lits)); T.inner.add(halos(K.dim)); T.inner.add(T.lamps); g.add(T.inner); T.kits = null; const H = l.buildings.find((b) => b.type === 'theater')!;
      for (const s of T.signs) { const m = text(s.t, s.w, s.h, s.bg, s.fg), big = s.t.startsWith('GRAN'); if (big) { m.position.set(H.x - s.p[2], H.y + s.p[1], H.z + s.p[0]); m.rotation.y = H.yaw; } else { m.position.set(...s.p); m.rotation.y = s.yaw; m.translateZ(0.14); if (s.t.startsWith('ÚNICA')) { const o = m.clone(); o.rotation.y += PI; o.translateZ(0.28); g.add(o); } } const c = cellAt(m.position); (c === 'fuera' ? g : T.halls[c]).add(m); } yield;
    }
    if (this.harbor.kits) { const H = this.harbor, K = H.kits!; for (const [q, to, m] of [[K.shut, H.shut, mat], [K.free, H.free, mat], [K.night, H.night, mat], [K.nightGlow, H.night, gm], [K.grim, H.grim, mat], [K.heart, H.heart, mat], [K.heartGlow, H.heart, gm], [K.lid, H.lid, mat], [K.poles, g, poleMat]] as const) if (!q.empty) { const o = new THREE.Mesh(q.build(), m); if (m !== gm) o.castShadow = o.receiveShadow = true; to.add(o); yield; } if (H.lamps.length) H.night.add(halos(H.lamps)); H.free.visible = H.night.visible = H.heart.visible = H.lid.visible = false; g.add(H.shut, H.free, H.night, H.grim, H.heart, H.lid); H.kits = null; }
  }
  /** Las dos caras de cada ala del castillo. */ readonly castle = castleLive(); /** Interior del Gran Teatro y sus luces de sala. */ readonly theater = theaterLive();
  /** La casa de la bruja por dentro. */ readonly lair = lairLive();
  /** Canal y horno de la Fragua enana. */ readonly forge = forgeLive(); /** Rueda de la caravana del Páramo. */ readonly moor = moorLive(); /** Tablones, banderines y farolillos del puerto. */ readonly harbor = harborLive();
  /** Trozos en que se reparte lo construido. */ private lots: { m: THREE.Mesh; x: number; z: number; r: number }[] = [];
  /** Lo que la niebla ya tapa del todo no se dibuja. */
  cull(cam: { x: number; z: number }, reach: number): void { for (const q of this.lots) q.m.visible = Math.hypot(q.x - cam.x, q.z - cam.z) - q.r < reach; }
  /** Gira el molino (0 parado … 1). */ wind = 0; private turn = 0; private lastT = 0;
  /** Tendidos de las bobinas: 1 mientras llevan corriente. */ readonly wires: THREE.ShaderMaterial[] = [];
  update(t: number): void { this.turn += Math.min(0.1, t - this.lastT) * 0.45 * this.wind; this.lastT = t; for (const s of this.sails) s.rotation.z = 0.4 - this.turn; this.water.forEach((w, i) => { (w.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(t * 9 + i * 2) * 0.2; }); }
}
