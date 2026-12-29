// Brisaclara, la pradera y el Bosque mágico: un solo terreno sin cortes.
// Orientación: +z es el este (hacia el bosque y el Ojo) y +x es el norte.
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import { disc, PLAIN, type Block, type Hazard, type Level, type Paint, type Region, type TreeKind } from '../sim/level.ts';
import { moved, SHIFT, type Land } from './atlas.ts';
import { BORDERS, SEAMS } from './borders.ts';
import { plant } from './crystals.ts';
import { frontier } from './frontier.ts';
import { wilds } from './wilds.ts';
import { assemble, type Plan } from './continent.ts';
import { bakeHeights, CELL, distTo, emptyParts, fbm, HALF, hash, noise, placer, ridge, rim, roomy, segDist, shore, SIZE, SMALL, SMALL_HALF, type P2, type Parts, type Shore } from './terrain.ts';
import { BOGLAND, bogRegion, COAST as BOG_COAST } from './plano/bog.ts';
import { COAST as SLIME_COAST, SLIMELAND, slimeRegion } from './plano/slimes.ts';
import { COAST as GLADE_COAST, GLADE, gladeRegion } from './plano/glade.ts';
import { COAST as VALLEY_COAST, VALLEY, valleyRegion } from './plano/valley.ts';
import { COAST as CAPE, FAIR, theaterRegion } from './plano/theater.ts';
import { COAST as THORN_COAST, THORNLAND, thornRegion } from './plano/thorn.ts';
import { LAIR_ZONES, lairHouse } from './plano/lair.ts';
import { FORGELAND, forgeRegion } from './plano/forge.ts';
import { MOORLAND, moorRegion } from './plano/moor.ts';
import { HARBORLAND, harborRegion } from './plano/harbor.ts';
export { hash, noise } from './terrain.ts';
import { DROWNED, TEXTS } from './story.ts';

// --- Lugares ---
export const PLACES = {
  town: [0, -122], arch: [62, -122], mill: [-46, -138], tree: [8, 62], mound: [84, 14], trunk: [-74, 30], hall: [54, 124],
  lake: [-86, 92], ruins: [-60, 134], pillar: [118, 58], exit: [-20, 224], west: [0, -219], north: [221, -108],
  quarry: [-128, -118], spire: [-84, -150], nest: [-140, 40], pit1: [-40, 58], pit2: [-58, -78], tower: [58, -4], perch: [46, 86],
} satisfies Record<string, P2>;
const [TX, TZ] = PLACES.tree, [MX, MZ] = PLACES.mound, [LX, LZ] = PLACES.trunk, [HX, HZ] = PLACES.hall, [WX, WZ] = PLACES.lake, [RX, RZ] = PLACES.ruins, [QX, QZ] = PLACES.quarry, [VX, VZ] = PLACES.spire, [NX, NZ] = PLACES.nest;
export const PITS: { id: string; x: number; z: number; y: number }[] = [{ id: 'hondo1', x: PLACES.pit1[0], z: PLACES.pit1[1], y: 4 }, { id: 'hondo2', x: PLACES.pit2[0], z: PLACES.pit2[1], y: 7.3 }];

/** Al sur, una playa larga donde desemboca el río. */
export const COAST: Shore = { sides: 's', cliff: 0.2, dx: 0, dz: 0, cx: 0, cz: 0 };
export const PATHS: P2[][] = [
  [[0, -242], [0, -178], [1, -150], [0, -122], [0, -86], [7, -62], [2, -42], [2, -13], [12, 6], [4, 26], [-10, 44], [-12, 66], [-8, 90], [-22, 118], [-20, 150], [-20, 182], [-20, 242]],
  [[12, 6], [30, 2], [46, 11], [60, 13]], [[12, 6], [-20, 10], [-48, 22], [-66, 28]],
  [[-8, 90], [0, 102], [8, 106]], [[0, -122], [26, -122], [46, -122], [58, -122]],
  [[26, -122], [40, -106], [76, -102], [120, -108], [180, -108], [242, -108]], [[-22, 118], [-40, 130], [-52, 133]],
  [[-12, 66], [-36, 74], [-62, 86]],
  [[0, -122], [-12, -127], [-30, -121], [-62, -112], [-88, -116], [-112, -117]], [[-62, -112], [-70, -128], [-76, -141]], [[-66, 28], [-86, 38], [-102, 43], [-122, 42]],
];
export const pathDist = distTo(PATHS);
export const riverZ = (x: number) => -31.3 + 9 * Math.sin(x * 0.035) + 4 * Math.sin(x * 0.09 + 1);
/** El río baja del tajo y sale al mar: están al mismo nivel. */
export const WATER = { river: 0, lake: 2, hall: -9.7 };

/** Altura general según el avance hacia el este: aldea en alto, pradera, bosque. */
const slope = (z: number) => z < -86 ? 8 : z < -48 ? lerp(8, 2.2, smooth((z + 86) / 38)) : z < 0 ? 2.2 : z < 60 ? lerp(2.2, 4, z / 60) : lerp(4, 7, clamp((z - 60) / 100, 0, 1));

function terrain(x: number, z: number): number {
  const base = slope(z), amp = z < -48 ? 0.35 : lerp(0.35, 1, clamp((z + 20) / 50, 0, 1));
  let h = base + (fbm(x / 46, z / 46) - 0.5) * 11 * amp + (noise(x / 9, z / 9) - 0.5) * 0.9 * amp;
  const pd = pathDist(x, z);
  h = lerp(h, base, smooth(clamp(1.25 - pd / 14, 0, 1)) * 0.85);
  // Al oeste, el macizo de la Fragua: un pie suave y, encima, pared de roca. Solo lo corta la cañada del camino
  if (z < -130) h += ridge(x, z, -z - 44 + (noise(x / 18, z / 18) - 0.5) * 12) * (1 - smooth(clamp((13 - Math.abs(x)) / 7, 0, 1))) * smooth(clamp((222 - Math.abs(x)) / 26, 0, 1));
  h = lerp(h, 8, disc(x, z, 0, -126, 47, 13));
  h = lerp(h, 16, disc(x, z, 62, -122, 9, 24)); h = lerp(h, 13, disc(x, z, -46, -138, 7, 18));
  // Cantera, peñón, nido y pozos (fase 3)
  h = lerp(h, 9, disc(x, z, VX, VZ, 17, 7));
  const wallN = (noise(x / 7, z / 7) - 0.5) * 5;
  h = lerp(h, 27 + wallN, disc(x, z, QX, QZ, 28, 3)); h = lerp(h, 8, disc(x, z, QX, QZ, 20, 2.5)); const qc = segDist(x, z, [-84, -115], [QX, QZ]); h = lerp(h, 8, smooth(clamp((5.6 - qc.d) / 1.8, 0, 1)));
  h = lerp(h, 24 + wallN, disc(x, z, NX, NZ, 25, 3)); h = lerp(h, 3.5, disc(x, z, NX, NZ, 17, 2.5)); const nc = segDist(x, z, [-98, 44], [NX, NZ]); h = lerp(h, 3.5, smooth(clamp((5.4 - nc.d) / 1.8, 0, 1)));
  // Río: el cauce se cierra en las montañas
  const rv = smooth(clamp((13.4 - Math.abs(z - riverZ(x))) / 9.6, 0, 1));
  h = lerp(h, 1.6, Math.max(disc(x, z, 2, -42, 5, 5), disc(x, z, 2, -13, 5, 5)));
  h = lerp(h, -3, rv);
  // Montículo con su hueco y la grieta de entrada
  h = lerp(h, 14, disc(x, z, MX, MZ, 13, 18)); h = lerp(h, 2.2, disc(x, z, MX, MZ, 8, 2.5));
  const gap = segDist(x, z, [44, 11], [MX, MZ]); h = lerp(h, 2.2, smooth(clamp((5 - gap.d) / 2, 0, 1)));
  h = lerp(h, 3.2, disc(x, z, LX, LZ, 25, 8)); h = lerp(h, 4.5, disc(x, z, TX, TZ, 12, 9));
  h = lerp(h, 3.2, disc(x, z, WX, WZ, 23, 8)); h = lerp(h, 5.6, disc(x, z, RX, RZ, 14, 7));
  // Laguna con islote
  h = lerp(h, -1.6, disc(x, z, WX, WZ, 14, 6)); h = lerp(h, 3.1, disc(x, z, WX, WZ, 2.6, 2));
  // Gran sala: hondonada con foso de agua, isla y rampa de bajada
  h = lerp(h, 9, disc(x, z, HX, HZ, 29, 14)); h = lerp(h, -9, disc(x, z, HX, HZ, 23, 4));
  h -= 2.8 * (disc(x, z, HX, HZ, 13, 1.5) - disc(x, z, HX, HZ, 6.5, 1.5)); h += 1 * disc(x, z, HX, HZ, 6.5, 1.5);
  const rp = segDist(x, z, [5, 105], [36, 119]);
  for (const p of PITS) { h = lerp(h, p.y, disc(x, z, p.x, p.z, 11, 4)); h = lerp(h, p.y - 9, disc(x, z, p.x, p.z, 5.8, 0.9)); }
  if (rp.d < 6.5) h = lerp(h, lerp(5.2, -9, rp.t), smooth(clamp((6 - rp.d) / 2.5, 0, 1)));
  return shore(COAST, x, z, h);
}

function paint(x: number, z: number): Paint {
  const n = noise(x / 5, z / 5), pd = pathDist(x, z), path = smooth(clamp((2.6 + (n - 0.5) * 1.8 - pd) / 1.1, 0, 1));
  const stone = disc(x, z, 0, -122, 13.5 + n * 1.5, 1.2), forest = smooth(clamp((z + 14 + (noise(x / 12, z / 12) - 0.5) * 22) / 26, 0, 1));
  const bare = Math.max(disc(x, z, RX, RZ, 9, 6) * 0.7, disc(x, z, HX, HZ, 24, 3), disc(x, z, 62, -122, 5, 3) * 0.6, disc(x, z, MX, MZ, 7, 2) * 0.6, disc(x, z, QX, QZ, 21, 3), disc(x, z, NX, NZ, 18, 3) * 0.9, ...PITS.map((p) => disc(x, z, p.x, p.z, 7.5, 1.2)));
  // Cantera: tierra batida, no pradera
  const dig = disc(x, z, QX, QZ, 18.5 + (n - 0.5) * 3, 2.5);
  return { path: Math.max(path, dig * (0.72 + n * 0.28)), stone, forest: forest * (1 - dig), grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (0.72 + n * 0.5), 0, 1) };
}

/** Altura del agua en un punto, o -99. */
const water = (x: number, z: number) => Math.abs(z + 31) < 26 ? WATER.river : Math.hypot(x - WX, z - WZ) < 24 ? WATER.lake : Math.hypot(x - HX, z - HZ) < 24 ? WATER.hall : -99;

/** Brisaclara, la pradera y el Bosque mágico. */
function homeRegion(o: Parts): Region {
  const { node, height, grid } = bakeHeights(0, 0, terrain);
  const { blocks, solids, posts, props, trees, spawns, arenas, tables } = o;
  const { local, wall, build, prop, pillar, chest, ring, bounce, table, npc, foe, vault, tower } = placer(height, o);
  const cottage = (x: number, z: number, yaw: number, color: string, roof: string) => { const b = build('cottage', x, z, yaw, { color, roof }); wall(b, 0, -1, 0, 7.4, 4.6, 6.2); roofSolid(b, 8.4, 7.4, 3.4, 2.9); return b; };
  /** Tejado a dos aguas (cumbrera a lo largo de x). */
  const roofSolid = (b: Parameters<typeof local>[0], w: number, d: number, y: number, rise: number) => {
    const a = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2);
    for (const s of [1, -1]) { const p = local(b, 0, y + rise / 2, (s * d) / 4); solids.push({ ...p, w, h: 0.3, d: len, yaw: b.yaw + (s < 0 ? Math.PI : 0), pitch: a, kind: 'stone' }); }
  };

  // ================= Brisaclara =================
  cottage(13, -160, -Math.PI / 2, '#efe0c4', '#8d4a3c'); cottage(-15, -156, Math.PI / 2, '#dfe3cf', '#4f6d86'); cottage(-25, -135, Math.PI / 2, '#f0d9b8', '#7a1c33');
  cottage(-23, -98, 2.2, '#e6dccb', '#8a5a3a'); cottage(21, -92, -2.3, '#e9d3c0', '#5a6a8a'); cottage(33, -148, -1.1, '#e3e0d0', '#a0623a');
  const tav = build('tavern', 25, -121, -Math.PI / 2, { sign: 'EL PAN TIERNO' }); wall(tav, 0, -1, 0, 13, 7.6, 8.4); roofSolid(tav, 14.4, 10, 6.4, 3.8);
  for (const s of [-1, 1]) posts.push({ ...local(tav, s * 6, 1.6, 9.6), r: 0.18, h: 3.4, kind: 'wood', thin: true });
  for (const [x, z, y, c] of [[-14.5, -119, 1.45, '#c23a4a'], [-13, -109.5, 2, '#5a9a6a']] as const) { const b = build('stall', x, z, y, { color: c }); wall(b, 0, 0, 0.2, 3, 1, 1.1); for (const s of [-1, 1]) wall(b, s * 1.55, 0, -0.6, 0.2, 2.6, 1.8); }
  build('fountain', 0, -122); posts.push({ x: 0, y: 8.45, z: -122, r: 2.5, h: 0.9, kind: 'stone' }, { x: 0, y: 9.6, z: -122, r: 0.5, h: 3.4, kind: 'stone', thin: true });
  const mill = build('mill', ...PLACES.mill, 0.75); posts.push({ x: mill.x, y: mill.y + 6, z: mill.z, r: 2.7, h: 13, kind: 'stone' }, { x: mill.x, y: mill.y + 5.2, z: mill.z, r: 4.4, h: 0.4, kind: 'wood' });
  const arch = build('arch', ...PLACES.arch, -Math.PI / 2); for (const s of [-1, 1]) wall(arch, s * 3, -0.5, 0, 1.4, 5.5, 1.5); wall(arch, 0, 4.6, 0, 7.6, 1.6, 1.4); wall(arch, 0, 0, 0, 4.8, 5, 0.5);
  build('caldron', -11, -99.5, 0.6); posts.push({ x: -11, y: 8.6, z: -99.5, r: 0.7, h: 1.2, kind: 'stone', thin: true });
  const counter = build('counter', 17, -112.6, -Math.PI / 2 - 0.25); wall(counter, 0, 0, 0, 2.6, 1.05, 0.8);
  for (const [x, z] of [[8, -136], [-8, -138], [9.5, -106], [-9, -104.5], [5, -86], [-5.5, -86], [32, -117], [6, -168]] as P2[]) { build('lamp', x, z); posts.push({ x, y: height(x, z) + 1.6, z, r: 0.14, h: 3.4, kind: 'wood', thin: true }); }
  for (const [x, z, y, len] of [[6.5, -78, 1.35, 9], [-3, -78, 1.75, 9], [-12, -90, 0.35, 10], [14, -84, 2.7, 9], [-31, -148, 0.1, 9], [30, -133, 0.5, 8], [44, -113, 0.35, 10], [-34, -110, 1.5, 9]] as const) { const b = build('fence', x, z, y, { len }); wall(b, 0, -0.4, 0, len, 1.5, 0.2); }
  prop('inspect', 'arco', arch.x - 2.4, arch.z, { text: TEXTS.arch, name: 'Arco viejo', r: 3 });

  // ================= Río =================
  const bz = -27.5, len = 27, n = 8;
  build('bridge', 2, bz, 0, { y: 1.5, len });
  for (let i = 0; i < n; i++) { const Y = (u: number) => 1.55 + 1.5 * Math.sin(u * Math.PI), a = Y(i / n), b = Y((i + 1) / n), dz = len / n; solids.push({ x: 2, y: (a + b) / 2 - 0.2, z: bz - len / 2 + (i + 0.5) * dz, w: 4.2, h: 0.4, d: Math.hypot(dz, b - a) + 0.1, pitch: -Math.atan2(b - a, dz), kind: 'wood' }); }
  for (const s of [-1, 1]) solids.push({ x: 2 + s * 2.1, y: 2.9, z: bz, w: 0.2, h: 2.2, d: len - 5, kind: 'wood' });
  for (const x of [-78, 90]) for (let i = -2; i <= 2; i++) pillar(x + (i % 2) * 1.2, 0.15 + (i & 1) * 0.15, riverZ(x) + i * 3.9, 1.3, 3.6, 'rock');

  // ================= Bosque =================
  // Gran Árbol: repisas en espiral, plataformas de las copas y rama alta
  build('greatTree', TX, TZ, 0, { y: 4.5 }); posts.push({ x: TX, y: 24, z: TZ, r: 5.6, h: 42, kind: 'bark' });
  const shelf = (i: number): V3 => { const a = -2.2 + i * 0.86; return { x: TX + Math.sin(a) * 8, y: 4.5 + 2.9 * (i + 1), z: TZ + Math.cos(a) * 8 }; };
  for (let i = 0; i < 9; i++) { const s = shelf(i); pillar(s.x, s.y, s.z, 2.5, 0.6, 'shelf'); }
  const top = 33.5; // cinco plataformas: el hueco deja sitio para saltar desde las últimas repisas
  for (let i = 0; i < 5; i++) { const a = -2.2 + 9 * 0.86 + i * 0.86; pillar(TX + Math.sin(a) * 8.6, top - (i % 2) * 0.12, TZ + Math.cos(a) * 8.6, 4.6, 1.1, 'moss'); }
  const ba = -2.2 + 11.5 * 0.86, bx = Math.sin(ba), bzz = Math.cos(ba); // rama alta hacia fuera
  blocks.push({ x: TX + bx * 18, y: top - 0.5, z: TZ + bzz * 18, w: 1.9, h: 0.9, d: 14, yaw: ba, kind: 'bark' });
  pillar(TX + bx * 31, top + 1.5, TZ + bzz * 31, 3, 1.2, 'moss'); posts.push({ x: TX + bx * 31, y: 18, z: TZ + bzz * 31, r: 0.8, h: 32, kind: 'bark' }); trees.push({ x: TX + bx * 31, y: height(TX + bx * 31, TZ + bzz * 31), z: TZ + bzz * 31, s: 2.6, yaw: 1, kind: 'tall' });
  // Tronco caído: túnel hueco por el que se pasa por dentro y por encima
  const ty = 0.62, tr = build('fallenTrunk', LX, LZ, ty, { y: 3.2, len: 44 }), R = 5, cy = 3.6;
  for (let i = 0; i < 7; i++) { const a = -2.1 + (i * 4.2) / 6, p = local(tr, Math.sin(a) * R, cy + Math.cos(a) * R, 0); addTilted(p, a, 44); }
  function addTilted(p: V3, a: number, d: number): void { solids.push({ ...p, w: 3.7, h: 0.8, d, yaw: ty, roll: -a, kind: 'bark' } as Block); }
  const ramp = local(tr, 1.5, 3.9, -26); blocks.push({ ...ramp, w: 2.4, h: 0.8, d: 19, yaw: ty, pitch: -0.5, kind: 'bark' });
  // Montículo: arcos de raíz sobre la grieta y seta para salir
  for (const x of [55, 62, 69]) build('roots', x, lerp(11, MZ, (x - 44) / (MX - 44)), Math.PI / 2, { s: 0.8, y: 2.2 });
  // Pilar de roca con setas saltarinas
  const [PX, PZ] = PLACES.pillar, py = height(PX, PZ); pillar(PX, py + 17, PZ, 4.6, 20, 'rock'); pillar(PX - 7.4, py + 9, PZ + 2.5, 2.6, 12, 'rock');
  // Laguna: nenúfares
  for (const [x, z] of [[-70, 88], [-74.4, 91.5], [-79.5, 89.8]] as P2[]) pillar(x, WATER.lake + 0.12, z, 1.35, 0.35, 'lily');
  build('ruins', RX, RZ, 0.4); for (let i = 0; i < 7; i++) { const a = 0.4 + (i / 7) * Math.PI * 2; posts.push({ x: RX + Math.sin(a) * 11, y: height(RX + Math.sin(a) * 11, RZ + Math.cos(a) * 11) + 1.5, z: RZ + Math.cos(a) * 11, r: 0.75, h: 3 + (i % 3) * 1.6, kind: 'stone', thin: true }); }
  // Gran sala: raíces gigantes por encima
  for (const [a, s] of [[0.5, 1], [1.7, 1.15], [2.9, 0.95]] as const) build('roots', HX, HZ, a, { y: -9, s: s * 5.2 });
  // ================= Fase 3 =================
  // Cantera: derrumbe (bombas), yunque de Dura y Forja fría
  build('quarry', QX, QZ); prop('rubble', 'cantera', -104.5, -117, { yaw: Math.PI / 2, r: 5.4, h: 8 }); prop('anvil', 'dura', -111.6, -108.6, { yaw: 2.2 }); posts.push({ x: -111.6, y: 8.5, z: -108.6, r: 0.7, h: 1.2, kind: 'stone', thin: true });
  arenas.push({ id: 'forja', name: 'La Forja fría', x: -134.5, y: 8, z: -120, r: 12.5, waves: [
    [{ type: 'patroller', x: -5, z: 4 }, { type: 'patroller', x: -6, z: -4 }, { type: 'patroller', x: 1, z: 7 }, { type: 'wolf', x: -8, z: 0 }],
    [{ type: 'shooter', x: -8, z: 5 }, { type: 'shooter', x: -8, z: -5 }, { type: 'patroller', x: 0, z: -7 }, { type: 'patroller', x: 0, z: 7 }],
    [{ type: 'wolf', x: -7, z: 4 }, { type: 'wolf', x: -7, z: -4 }, { type: 'wolf', x: -9, z: 0 }, { type: 'shooter', x: -2, z: 9 }],
  ] });
  prop('amulet', 'fuego', -134.5, -120, { needs: 'arena:forja' }); chest('forja', -143, -120, 1.57, { gives: 'heart', lock: 'arena:forja' });
  // Peñón del Viento: anillas en espiral
  pillar(VX, 40, VZ, 5.4, 36, 'rock'); [[0.75, 18.5, 10], [1.75, 26.5, 10], [2.8, 34.5, 10], [3.8, 43.5, 7]].forEach(([a, y, rr], i) => ring('penon' + i, VX + Math.sin(a) * rr, y, VZ + Math.cos(a) * rr));
  props.push({ kind: 'amulet', id: 'viento', x: VX, y: 40, z: VZ }); props.push({ kind: 'chest', id: 'penon', x: VX - 3, y: 40, z: VZ - 1.5, yaw: 1.2, gives: 'heart' }); posts.push({ x: VX - 3, y: 40.4, z: VZ - 1.5, r: 0.55, h: 0.8, kind: 'wood', thin: true });
  // Nido de la Tejedora: telaraña (fuego) y sala
  build('nest', -114, 42.7, 1.47, { s: 1.45, y: 3.5 }); prop('web', 'nido', -114, 42.7, { yaw: 1.47, r: 5.2, h: 8, y: 3.5 });
  arenas.push({ id: 'nido', name: 'El Nido de la Tejedora', x: NX, y: 3.5, z: NZ, r: 14, waves: [
    [{ type: 'spider', x: -6, z: 3, y: 11 }, { type: 'spiderling', x: -4, z: -5 }, { type: 'spiderling', x: 3, z: 7 }, { type: 'spiderling', x: -8, z: 0 }],
    [{ type: 'spider', x: -5, z: -6, y: 11 }, { type: 'spider', x: -5, z: 7, y: 11 }, { type: 'fairy', x: 2, z: -8 }, { type: 'spiderling', x: -8, z: 2 }],
    [{ type: 'spider', x: -3, z: 0, y: 13, elite: true }, { type: 'spiderling', x: 4, z: 7 }, { type: 'spiderling', x: 4, z: -7 }],
  ] });
  prop('amulet', 'tierra', NX, NZ, { needs: 'arena:nido' }); chest('nido', NX - 10, NZ, 1.57, { gives: 'mana', lock: 'arena:nido' });
  // Pozos bajo suelo agrietado
  for (const p of PITS) { props.push({ kind: 'slab', id: p.id, x: p.x, y: p.y + 0.08, z: p.z, r: 7.6, h: 1 }); props.push({ kind: 'bounce', id: p.id, x: p.x + 3.4, y: p.y - 9, z: p.z - 2.6, v: 42 }); posts.push({ x: p.x + 3.4, y: p.y - 8.55, z: p.z - 2.6, r: 1.05, h: 0.9, kind: 'shelf', thin: true }); }
  chest('hondo1', PITS[0].x - 3, PITS[0].z + 1.5, 1.2, { gives: 'heart', coins: 60 }); chest('hondo2', PITS[1].x - 3, PITS[1].z + 1.5, 1.2, { gives: 'heart', coins: 60 }); prop('gem', 'hondo', PITS[1].x + 0.5, PITS[1].z + 3);
  // Torre del río: anillas sobre el agua y una gema arriba
  const [AX, AZ] = PLACES.tower, ay = height(AX, AZ); pillar(AX, ay + 22, AZ, 3.8, 26, 'rock'); ring('rio1', 62, 9.5, -44); ring('rio2', 60, 11, -29); ring('rio3', 52, 13, -14); ring('torre1', AX - 8, ay + 17, AZ - 5); ring('torre2', AX - 4, ay + 25, AZ + 5.5); props.push({ kind: 'gem', id: 'torre', x: AX, y: ay + 22, z: AZ });
  // Atajo al Gran Árbol y copa lejana (solo planeando)
  { const a = -2.73, at = (rr: number, y: number, i: number) => ring('arbol' + i, TX + Math.sin(a) * rr, y, TZ + Math.cos(a) * rr); at(13, 14.5, 0); at(12.5, 22.5, 1); at(12, 30, 2); at(9.5, 38, 3); }
  const [CX, CZ] = PLACES.perch; pillar(CX, 21, CZ, 3.2, 1.2, 'moss'); posts.push({ x: CX, y: 12, z: CZ, r: 0.8, h: 17, kind: 'bark' }); trees.push({ x: CX, y: height(CX, CZ), z: CZ, s: 1.75, yaw: 2, kind: 'tall' }); props.push({ kind: 'chest', id: 'copa', x: CX + 1.4, y: 21, z: CZ, yaw: -1.57, gives: 'mana' }); posts.push({ x: CX + 1.4, y: 21.4, z: CZ, r: 0.55, h: 0.8, kind: 'wood', thin: true });

  // --- Setas saltarinas y corrientes ---
  bounce('b1', PX - 12.5, PZ - 1.5, 37); bounce('b2', PX - 7.6, PZ + 2.8, 37, py + 9); bounce('b3', MX + 5.4, MZ - 3.4, 45); bounce('b4', TX - 15, TZ - 9, 40); bounce('b5', 26, -4, 36); bounce('b6', -58, 118, 38);
  prop('wind', 'v1', HX + 14.5, HZ + 12, { r: 2.4, h: 23, needs: 'sala' });

  // --- Mesas ---
  const dk = (k: number, r = 8.6) => { const a = -2.2 + (9 + k) * 0.86; return { x: TX + Math.sin(a) * r, z: TZ + Math.cos(a) * r }; };
  const t2 = dk(4), k2 = dk(2.6, 10), f2 = dk(0.4, 11);
  table('Taberna de Brisaclara', 13.5, -127.5, -1.2); table('Puente del río', 9, -45, 0.4); table('Entrada del bosque', 19, 9, 2.2); table('Copas', t2.x, t2.z, 1, top); table('Gran sala', HX - 17.5, HZ + 6, 0.8); table('Salida del bosque', -13, 154, 0.5); table('Cantera', -115, -127, 0.6); table('Peñón del Viento', VX + 2.4, VZ + 2, 2, 40);

  // --- Misión y secretos ---
  prop('crystal', 'monticulo', MX - 2, MZ + 2); props.push({ kind: 'crystal', id: 'copas', x: k2.x, y: top, z: k2.z }); prop('crystal', 'tronco', LX + 1, LZ + 1.4);
  prop('ingredient', 'seta', MX + 1, MZ + 6); props.push({ kind: 'ingredient', id: 'flor', x: f2.x, y: top, z: f2.z }); prop('ingredient', 'baya', HX - 4, HZ - 19);
  prop('amulet', 'agua', HX, HZ);
  chest('aldea', -21, -164, 1, { coins: 20 }); props.push({ kind: 'chest', id: 'molino', x: mill.x - 2.4, y: mill.y + 5.4, z: mill.z - 2.5, yaw: 0.75 + Math.PI, coins: 40 });
  chest('hada-pradera', -73, -60, 1.4, { coins: 40, lock: 'wisp:w1' }); chest('campo-pradera', 50, -51, 3.4, { coins: 30, lock: 'camp:c1' });
  chest('lobos', 118, -76, -2.2, { gives: 'heart', lock: 'camp:c2' }); chest('campo-bosque', 100, 96, 3.6, { coins: 60, lock: 'camp:c3' });
  chest('ruinas', RX, RZ, 0.4 + Math.PI, { gives: 'mana', lock: 'bell:ruinas' }); chest('hada-bosque', -58, 102, -0.6, { gives: 'mana', lock: 'wisp:w2' });
  prop('heart', 'pilar', PX, PZ, { y: py + 17 }); prop('heart', 'islote', WX, WZ); const lt = local(tr, 0, cy + R + 0.4, 18); props.push({ kind: 'heart', id: 'tronco', ...lt });
  props.push({ kind: 'mana', id: 'rama', x: TX + bx * 31, y: top + 1.5, z: TZ + bzz * 31 }); prop('score', 'bosque', HX + 6, HZ + 19);
  const w = (list: [number, number][]): V3[] => list.map(([x, z]) => ({ x, y: Math.max(height(x, z), z < -10 ? WATER.river : height(x, z)) + 1.3, z }));
  const p1 = w([[-24, -70], [-38, -60], [-52, -56], [-64, -54], [-71, -58]]), p3 = w([[-18, 82], [-32, 88], [-44, 98], [-52, 106], [-57, 104]]);
  props.push({ kind: 'wisp', id: 'w1', ...p1[0], path: p1 }, { kind: 'wisp', id: 'w2', ...p3[0], path: p3 });
  for (const [i, a, h] of [[0, 0.9, 3.4], [1, 2.9, 2], [2, 5, 4.6]] as const) props.push({ kind: 'bell', id: 'campana' + i, group: 'ruinas', x: RX + Math.sin(a) * 8.6, y: height(RX, RZ) + h, z: RZ + Math.cos(a) * 8.6 });
  prop('magicDoor', 'puerta', 19.6, -129.2, { yaw: -Math.PI / 2 }); prop('shop', 'tienda', counter.x - 1.3, counter.z - 0.3, { name: 'Tienda', r: 2.4 });

  // Bodega sellada con una reja oxidada (la abre el ácido del Alquimista)
  tower('brisa', 84, -88, -1.2, 14, { gives: 'mana', coins: 50 }); vault('estoque', 134, -16, -1.9, 'thornlock', { gives: 'heart', coins: 40 }); vault('bodega', 58, -90, 2.4, 'rust', { gives: 'mana', coins: 40 }); vault('madriguera', -94, -144, 1.36, 'crack', { gives: 'mana', coins: 30 }); vault('molino', -84, -120, 1.5, 'volt', { gives: 'heart', coins: 30 });

  // --- Vecinos ---
  npc('nela', 'Abuela Nela', 'nela', 8, -152, -2.2); npc('panadero', 'Panadero', 'panadero', -16.2, -119.2, 1.45); npc('guardia', 'Guardia', 'guardia', 34, -109.5, -2); npc('lenadora', 'Leñadora', 'lenadora', 4.5, -90, -2.6);
  npc('maga', 'Maga', 'maga', 14.2, -118.6, -1.9, 'mage'); npc('artificiero', 'Artificiero', 'artificiero', 13.8, -121.4, -1.3, 'artificer'); npc('alquimista', 'Alquimista', 'alquimista', -9.4, -101.2, 0.3, 'alchemist');

  npc('dura', 'Dura la minera', 'dura', -112.6, -110.4, 1.2, 'dwarf');

  // --- Enemigos ---
  foe('patroller', 45, -61, { camp: 'c1' }); foe('patroller', 53, -62, { camp: 'c1' }); foe('patroller', 49, -56, { camp: 'c1' }); foe('patroller', -20, -66); foe('patroller', -30, -72); foe('patroller', 22, -52);
  foe('wolf', 110, -74, { camp: 'c2' }); foe('wolf', 116, -68, { camp: 'c2' }); foe('wolf', 120, -80, { camp: 'c2' });
  foe('treant', -4, 14); foe('treant', 34, 12); foe('treant', -34, 6); foe('treant', -22, 50); foe('treant', 20, 92); foe('treant', -30, 108); foe('treant', -8, 134); foe('treant', HX - 6, HZ + 19); foe('treant', RX + 4, RZ - 6);
  foe('treant', 94, 90, { camp: 'c3' }); foe('treant', 106, 94, { camp: 'c3' }); foe('fairy', 98, 100, { camp: 'c3' }); foe('fairy', 104, 86, { camp: 'c3' });
  foe('fairy', 12, 34); foe('fairy', -76, 76); foe('fairy', dk(3, 15).x, dk(3, 15).z, { y: top + 2.5 }); foe('fairy', HX + 12, HZ - 14); foe('fairy', -26, 136);
  const up = (z: number) => local(tr, 0, cy + R - 0.6, z); for (const z of [-9, 11]) { const p = up(z); foe('spider', p.x, p.z, { y: p.y }); }
  for (const [x, z] of [[MX + 3, MZ - 2], [-50, 44], [30, 70], [-46, 92], [6, 118], [70, 36]] as P2[]) { const g = height(x, z); foe('spider', x, z, { y: g + 9.5 }); if (x !== MX + 3) { trees.push({ x: x + 2.3, y: height(x + 2.3, z + 1.2), z: z + 1.2, s: 1.25, yaw: x, kind: 'tall' }); } }
  for (const [x, z] of [[HX - 12, HZ + 15], [HX + 17, HZ - 3]] as P2[]) foe('spider', x, z, { y: 3.5 });

  // --- Árboles ---
  const clear: [number, number, number][] = [[0, -122, 40], [62, -122, 15], [-46, -138, 14], [TX, TZ, 17], [MX, MZ, 13], [LX, LZ, 13], [HX, HZ, 30], [WX, WZ, 22], [RX, RZ, 16], [PX, PZ, 12], [PX - 12, PZ, 6], [100, 93, 12], [114, -74, 12], [49, -57, 9], [QX, QZ, 30], [VX, VZ, 17], [NX, NZ, 27], [-112, 43, 9], [-40, 58, 10], [-58, -78, 10], [AX, AZ, 11], [CX, CZ, 6], [-96, -116, 8], [TX + bx * 31, TZ + bzz * 31, 6]];
  for (const p of props) if (p.kind !== 'wisp') clear.push([p.x, p.z, 5]);
  for (const s of spawns) clear.push([s.x, s.z, s.type === 'spider' ? 2.6 : 3]);
  for (const t of tables) clear.push([t.x, t.z, 4]);
  const axis = { x: Math.sin(ty), z: Math.cos(ty) };
  const step = 5.4;
  for (let i = -9; i < SMALL / step + 9; i++) for (let j = -9; j < SMALL / step + 9; j++) {
    const r = hash(i + 900, j + 77), x = -SMALL_HALF + (i + 0.15 + 0.7 * hash(i, j + 500)) * step, z = -SMALL_HALF + (j + 0.15 + 0.7 * hash(i + 300, j)) * step, e = Math.max(Math.abs(x), Math.abs(z));
    if (e > HALF - 3) continue;
    const forest = z > -6, dens = forest ? 0.2 + 0.55 * smooth(clamp((noise(x / 21 + 9, z / 21) - 0.3) * 2.2, 0, 1)) : z < -90 ? 0.12 : 0.05;
    if (r > dens || pathDist(x, z) < 7 || !roomy(trees, x, z) || Math.abs(z - riverZ(x)) < 12 || clear.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr)) continue;
    const al = (x - LX) * axis.x + (z - LZ) * axis.z, ac = Math.abs((x - LX) * axis.z - (z - LZ) * axis.x); if (Math.abs(al) < 38 && ac < 9) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (y < 1.4 || sl > 0.75) continue;
    const q = hash(i + 31, j + 41), kind: TreeKind = z < -90 ? (q < 0.45 ? 'blossom' : 'oak') : forest ? (q < 0.5 ? 'tall' : q < 0.88 ? 'oak' : 'pine') : 'oak';
    trees.push({ x, y: y - 0.1, z, s: 0.92 + hash(i + 5, j + 8) * 0.6, yaw: q * 40, kind });
  }
  for (const t of trees) if (t.s < 2) posts.push({ x: t.x, y: t.y + 3, z: t.z, r: (t.kind === 'tall' ? 0.42 : 0.38) * t.s, h: 7, kind: 'bark', thin: true });

  return { id: 'brisaclara', name: 'Brisaclara y su bosque', cx: 0, cz: 0, size: SIZE, grid, node, height, paint, water };
}

/** ¿Se pasa de una a otra? */
const joined = (a: Region, b: Region): boolean => [...BORDERS, ...MASSIF].some((q) => q.a === a.id && q.b === b.id || q.a === b.id && q.b === a.id);
const MASSIF: { a: Land; b: Land }[] = [{ a: 'fragua', b: 'paramo' }, { a: 'paramo', b: 'puerto' }];
/** Todo el exterior: las tierras comparten borde, sin cortes ni cargas. */
export function buildWorld(): Level {
  const o = emptyParts(), plans: Plan[] = [], plan = (draw: (q: Parts) => Region, coast?: Shore): Region => { const parts = emptyParts(), region = draw(parts); for (const d of DROWNED) if (d.land === region.id) parts.props.push({ kind: 'chest', id: d.id, x: d.x, y: region.height(d.x, d.z), z: d.z, yaw: d.x, gives: d.gives, coins: d.coins }); plans.push({ region, parts, ...(coast ? { rim: (x: number, z: number) => rim(coast, x, z) } : {}) }); return region; };
  plan(homeRegion, COAST); plan(valleyRegion, VALLEY_COAST); plan(gladeRegion, GLADE_COAST); plan(bogRegion, BOG_COAST); plan(slimeRegion, SLIME_COAST); plan((q) => { const r = thornRegion(q); lairHouse(q); return r; }, THORN_COAST); plan(theaterRegion, CAPE);
  const fragua = plan(forgeRegion), paramo = plan((q) => moorRegion(q, fragua)); plan((q) => harborRegion(q, paramo));
  const regions = assemble(plans, o), edge = 6, box = (r: Region, m: number, x: number, z: number) => Math.abs(x - r.cx) <= r.size / 2 - m && Math.abs(z - r.cz) <= r.size / 2 - m;
  /** Región de un punto; fuera del continente, la más cercana. */
  let last = regions[0]; const at = (x: number, z: number): Region => {
    if (box(last, 0.01, x, z)) return last; let best = regions[0], bd = Infinity; for (const q of regions) { const d = Math.max(Math.abs(x - q.cx), Math.abs(z - q.cz)) - q.size / 2; if (d < bd) { bd = d; best = q; } } return (last = best);
  };
  frontier(o, (x, z) => at(x, z).height(x, z)); wilds(o, (x, z) => at(x, z).height(x, z), (x, z) => at(x, z).water(x, z), (x, z) => at(x, z).paint(x, z).path); plant(o, { height: (x, z) => at(x, z).height(x, z), path: (x, z) => at(x, z).paint(x, z).path, water: (x, z) => at(x, z).water(x, z), land: (x, z) => at(x, z).id });
  const put = <T,>(land: Land, v: T): T => moved(v, SHIFT[land]), sea = regions.flatMap((r, k): Hazard[] => { const c = [COAST, VALLEY_COAST, GLADE_COAST, BOG_COAST, SLIME_COAST, THORN_COAST, CAPE][k]; return c ? [...c.sides].map((q) => { const d = r.size / 2 - 30, x = q === 'n' ? 1 : q === 's' ? -1 : 0, z = q === 'e' ? 1 : q === 'o' ? -1 : 0; return { kind: 'water', x: r.cx + x * d, z: r.cz + z * d, w: x ? 60 : r.size, d: z ? 60 : r.size, y: 0, sea: true }; }) : []; });
  return {
    ...PLAIN, ...o, name: 'Continente', style: 'mundo', size: SIZE, cells: SIZE / CELL, limit: SIZE / 2 - edge, regions, region: at, signs: [],
    joined: (a, b) => joined(a, b), height: (x, z) => at(x, z).height(x, z), node: regions[0].node, paint: (x, z) => at(x, z).paint(x, z), water: (x, z) => at(x, z).water(x, z), mud: (x, z) => at(x, z).mud?.(x, z) ?? 0, slick: (x, z) => at(x, z).slick?.(x, z) ?? 0, lava: (x, z) => at(x, z).lava?.(x, z) ?? -99,
    inside: (x, z) => {
      const r = regions.find((q) => box(q, 0, x, z)); if (!r) return false; const L = r.size / 2 - edge, a = x - r.cx, b = z - r.cz, open = (u: number, v: number) => regions.some((q) => q !== r && joined(r, q) && box(q, 0, u, v));
      return (Math.abs(a) <= L || open(x + Math.sign(a) * edge * 1.5, z)) && (Math.abs(b) <= L || open(x, z + Math.sign(b) * edge * 1.5));
    },
    hazards: [
      { kind: 'water', x: 12, z: -31, w: 384, d: 50, y: WATER.river }, { kind: 'water', x: WX, z: WZ, w: 44, d: 44, y: WATER.lake }, { kind: 'water', x: HX, z: HZ, w: 32, d: 32, y: WATER.hall }, ...sea, ...SEAMS.map((s): Hazard => ({ kind: 'water', ...s })),
      ...put('valle', VALLEY.water), ...put('claro', GLADE.water), ...put('pantano', BOGLAND.water), ...put('slimes', SLIMELAND.water), ...put('espinoso', THORNLAND.water), ...put('fragua', FORGELAND.lava), ...put('paramo', MOORLAND.water), ...put('puerto', HARBORLAND.water),
    ],
    zones: [
      ...put('espinoso', LAIR_ZONES),
      { name: 'Cantera', x: QX, z: QZ, r: 24 }, { name: 'Peñón del Viento', x: VX, z: VZ, r: 14 }, { name: 'Nido de la Tejedora', x: NX, z: NZ, r: 22 }, { name: 'Torre del río', x: PLACES.tower[0], z: PLACES.tower[1], r: 10 },
      ...put('teatro', FAIR.zones), ...put('valle', VALLEY.zones), ...put('claro', GLADE.zones), ...put('pantano', BOGLAND.zones), ...put('slimes', SLIMELAND.zones), ...put('espinoso', THORNLAND.zones), ...put('fragua', FORGELAND.zones), ...put('paramo', MOORLAND.zones), ...put('puerto', HARBORLAND.zones),
      { name: 'Copas del bosque', x: TX, z: TZ, r: 40, y: 26 }, { name: 'Gran Árbol', x: TX, z: TZ, r: 22 }, { name: 'Gran sala', x: HX, z: HZ, r: 27, below: 3 }, { name: 'Mirador del arco', x: 62, z: -122, r: 16 }, { name: 'Molino de la brisa', x: -46, z: -138, r: 15 },
      { name: 'Aldea de Brisaclara', x: 0, z: -124, r: 48 }, { name: 'Montículo', x: MX, z: MZ, r: 26 }, { name: 'Claro del tronco caído', x: LX, z: LZ, r: 27 }, { name: 'Laguna callada', x: WX, z: WZ, r: 27 }, { name: 'Ruinas de las campanas', x: RX, z: RZ, r: 18 },
      { name: 'Pilar de las setas', x: PLACES.pillar[0], z: PLACES.pillar[1], r: 18 }, { name: 'Senda del velo', x: -20, z: 200, r: 34 }, { name: 'Camino del valle', x: 150, z: -96, r: 60 }, { name: 'Linde del bosque', x: 12, z: 8, r: 26 }, { name: 'Pradera del río', x: 0, z: -55, r: 90, below: 30 },
    ],
    start: { x: 2, y: 8, z: -156, yaw: 0 },
  };
}
