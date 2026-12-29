// Bosque espinoso: al norte del Claro. Una montaña en cuatro alturas que se sube
// entre rosales: la Linde, la Rosaleda, el Zarzal alto y la Cima, con la guarida
// de la bruja. A media altura, tras un muro de zarzas, el Pueblo de las Rosas.
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import { disc, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, segDist, SIZE, type P2, type Parts } from './terrain.ts';

const CX = 384, CZ = 384;
/** Agua de la Poza de los pétalos. */
export const PETAL = 9.6;
export const TP = {
  pass: [196, 404], linde: [236, 404], arena: [256, 504], poza: [252, 298], garden: [336, 330], house: [354, 498], zarzal: [414, 330], cima: [476, 392], rosal: [512, 304], pueblo: [448, 520], pit: [394, 362], gate: [432.4, 486],
} satisfies Record<string, P2>;
const [, EZ] = TP.pass, [LX, LZ] = TP.linde, [AX, AZ] = TP.arena, [PX, PZ] = TP.poza, [GX, GZ] = TP.garden, [HX, HZ] = TP.house, [ZX, ZZ] = TP.zarzal, [WX, WZ] = TP.cima, [RX, RZ] = TP.rosal, [VX, VZ] = TP.pueblo, [SX, SZ] = TP.pit, [MX, MZ] = TP.gate;
/** Alturas de cada terraza. */
export const LEVELS = [11.5, 20, 31, 46] as const;
/** Puerta de zarzas de la guarida, en el anillo de espinos. */
export const LAIR = { r: 27, a: 3.04, door: 5.5 };

type P3 = [number, number, number];
const GRADED: P3[][] = [
  [[188, 404, 11], [214, 404, 11.2], [236, 404, 11.5], [258, 412, 12.2], [280, 428, 14], [298, 442, 17], [316, 440, 20], [326, 420, 20.4], [330, 392, 20.2], [334, 358, 20]],
  [[236, 404, 11.5], [240, 372, 11.6], [246, 340, 11.5], [250, 326, 11.2]], [[258, 412, 12.2], [259, 440, 12.4], [257, 470, 12.2], [256, 487, 12]],
  [[338, 303, 20], [346, 285, 20.4], [362, 276, 22.5], [378, 280, 26], [392, 288, 29.5], [404, 300, 31]], [[326, 420, 20.4], [332, 452, 20.2], [342, 480, 20.6]],
  [[404, 300, 31], [416, 322, 31], [414, 350, 31.2], [408, 382, 31], [410, 414, 30.8], [418, 446, 30.4], [428, 474, 30], [436, 496, 30]],
  [[416, 322, 31], [434, 307, 34.5], [452, 302, 39.5], [466, 307, 44], [477, 320, 46], [482, 338, 46], [479, 362, 46]], [[477, 320, 46], [490, 312, 46], [500, 308, 46]],
];
export const ROADS: P2[][] = GRADED.map((r) => r.map(([x, z]) => [x, z]));
const pathDist = distTo(ROADS);
function grade(x: number, z: number): { d: number; y: number } { let d = 99, y = 0; for (const r of GRADED) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], s = segDist(x, z, [a[0], a[1]], [b[0], b[1]]); if (s.d < d) { d = s.d; y = lerp(a[2], b[2], s.t); } } return { d, y }; }

/** Tallos gigantes por los que se camina: el que sube de la Rosaleda al Zarzal y el que rodea el Rosal ancestral. */
const helix = (x: number, y: number, z: number, r: number, turns: number, up: number, a0: number): V3[] => Array.from({ length: Math.round(turns * 18) + 1 }, (_, i) => { const k = i / Math.round(turns * 18), a = a0 + k * turns * Math.PI * 2, q = r * (1 + 0.3 * smooth(clamp(1 - k * 9, 0, 1)) - 0.07 * smooth(clamp(k * 10 - 9, 0, 1))); return { x: x + Math.sin(a) * q, y: y + up * k - 0.35 * (1 - Math.min(1, k * 12)), z: z + Math.cos(a) * q }; });
export const ROSE_TOP = 25;
export const STEMS: { path: V3[]; w: number }[] = [
  { w: 4.6, path: [[335, 19.8, 466], [340, 20.8, 474], [348, 22.2, 480], [357, 23.9, 482.5], [366, 25.8, 480.5], [373, 27.8, 475], [378.5, 29.6, 467.5], [383, 31, 459.5], [388, 31.3, 451], [394, 31.1, 443]].map(([x, y, z]) => ({ x, y, z })) },
  { w: 3.6, path: helix(RX, LEVELS[3], RZ, 8.6, 1.75, ROSE_TOP, -1.9) },
];

/** Terreno del bosque; quien lo rodee lo usa para coincidir en el borde. */
export const thornTerrain = (x: number, z: number): number => own(x, z);
function own(x: number, z: number): number {
  // Terrazas alrededor de la cima, con el borde mordido
  const d = Math.hypot(x - WX, (z - WZ) * 0.74) + (noise(x / 26 + 5, z / 26 + 9) - 0.5) * 13, step = (at: number, w: number) => smooth(clamp((at - d) / w + 0.5, 0, 1)), [t0, t1, t2, t3] = LEVELS;
  let h = t0 + (t1 - t0) * step(163, 4.6) + (t2 - t1) * step(106, 5.4) + (t3 - t2) * step(52, 7) + (fbm(x / 40 + 17, z / 40 + 3) - 0.5) * 5;
  const g = grade(x, z), e = Math.max(Math.abs(x - CX), Math.abs(z - CZ)) + (noise(x / 18, z / 18) - 0.5) * 12, pass = x < 236 ? clamp((13 - Math.abs(z - EZ)) / 7, 0, 1) : 0;
  h += ridge(x - CX, z - CZ, e) * (1 - smooth(pass));
  h = lerp(h, g.y, smooth(clamp(1.35 - g.d / 9.5, 0, 1)) * 0.98);
  // Lomas que cierran el pueblo: solo se entra por el camino
  { const q = Math.hypot(x - VX, z - VZ); if (q > 28 && q < 48) h = lerp(h, Math.max(h, 59 + noise(x / 9, z / 9) * 5), smooth(clamp((q - 29) / 6, 0, 1)) * smooth(clamp((47 - q) / 9, 0, 1)) * smooth(clamp((g.d - 5.5) / 3.5, 0, 1))); }
  h = lerp(h, t0, disc(x, z, LX - 2, LZ - 6, 11, 9)); h = lerp(h, 12, disc(x, z, AX, AZ, 18, 8)); h = lerp(h, 20, disc(x, z, GX, GZ, 27, 7)); h = lerp(h, 20.8, disc(x, z, HX, HZ, 14, 9)); h = lerp(h, 31, disc(x, z, ZX, ZZ, 9, 7));
  h = lerp(h, 46, disc(x, z, WX, WZ, 30, 5)); h = lerp(h, 46, disc(x, z, RX, RZ, 15, 6)); h = lerp(h, 30, disc(x, z, VX, VZ, 26, 5));
  // Poza con su islote, y el hoyo bajo suelo agrietado
  h = lerp(h, 11.3, disc(x, z, PX, PZ, 27, 8)); h = lerp(h, 4, disc(x, z, PX, PZ, 14, 11)); h = lerp(h, 10.7, disc(x, z, PX, PZ, 3.4, 8));
  h = lerp(h, 31, disc(x, z, SX, SZ, 10, 5)); h = lerp(h, 23, disc(x, z, SX, SZ, 5.6, 0.9));
  return h;
}
const water = (x: number, z: number) => (Math.hypot(x - PX, z - PZ) < 25 ? PETAL : -99);

export const THORNLAND = {
  water: [{ kind: 'water', x: PX, z: PZ, w: 50, d: 50, y: PETAL }] as Hazard[],
  zones: [
    { name: 'Corola del Rosal ancestral', x: RX, z: RZ, r: 12, y: 60 }, { name: 'Guarida de la bruja', x: WX, z: WZ, r: 27 }, { name: 'Rosal ancestral', x: RX, z: RZ, r: 20 }, { name: 'Pueblo de las Rosas', x: VX, z: VZ, r: 30 }, { name: 'Claro de las zarzas', x: AX, z: AZ, r: 20 },
    { name: 'Poza de los pétalos', x: PX, z: PZ, r: 28 }, { name: 'Rosaleda', x: GX, z: GZ, r: 30 }, { name: 'El jardín vacío', x: HX, z: HZ, r: 20 }, { name: 'El Gran Tallo', x: 366, z: 472, r: 20, y: 23 }, { name: 'Cima espinosa', x: 474, z: 322, r: 22 },
    { name: 'Zarzal alto', x: ZX, z: ZZ, r: 30 }, { name: 'Zarzal alto', x: 412, z: 400, r: 42 }, { name: 'Linde espinosa', x: LX, z: LZ, r: 36 },
  ] as Zone[],
};

/** Corazones de zarza: los tres que sujetan la puerta de la cima. */
export const ROOTS: Record<string, { name: string; at: P2 }> = { linde: { name: 'el del Claro de las zarzas', at: [AX + 4, AZ + 12] }, rosaleda: { name: 'el de la Rosaleda', at: [GX, GZ] }, zarzal: { name: 'el del Zarzal alto', at: [404, 396] } };
/** Mechas: hileras de zarzas que llevan el fuego de una rosa de brasa a su corazón. */
export const FUSES: Record<string, { ember: P2; path: P2[] }> = {
  linde: { ember: [AX - 6, AZ + 12.5], path: [[AX - 3, AZ + 12.6], [AX + 0.6, AZ + 12.4]] },
  rosaleda: { ember: [GX - 22.5, GZ + 11], path: [[GX - 19.4, GZ + 9.4], [GX - 16.4, GZ + 7.6], [GX - 13.4, GZ + 5.7], [GX - 10.3, GZ + 4.2], [GX - 7.1, GZ + 3], [GX - 3.8, GZ + 1.6]] },
  zarzal: { ember: [417, 425], path: [[416.6, 421.6], [416, 418.2], [415, 414.9], [413.4, 411.8], [411.6, 408.8], [409.6, 405.9], [407.6, 403], [405.8, 399.8]] },
};
/** Recuerdos de Rosaura: lo que la bruja fue antes de serlo. */
export const MEMORIES = 4;
/** Setos de la Rosaleda: [radio, desde, hasta] en ángulo. */
export const HEDGES: [number, number, number][] = [[12.5, 0.5, 1.9], [12.5, 2.45, 4.1], [12.5, 4.6, 5.9], [20.5, -0.25, 0.75], [20.5, 1.3, 2.5], [20.5, 3.35, 4.55], [20.5, 5.35, 5.75]];

export function thornRegion(o: Parts, claro: Region, valle: Region): Region {
  // Al sur (−x) manda el borde del Claro y al oeste (−z), el del Valle: las mallas coinciden.
  const near = (d: number) => { const k = smooth(clamp(d / 22, 0, 1)); return (1 - k) / Math.max(k, 1e-6); };
  const { node, height } = bakeHeights(CX, CZ, (x, z) => { const a = near(x - (CX - HALF)), b = near(z - (CZ - HALF)); return a + b <= 0 ? own(x, z) : (own(x, z) + (a ? claro.height(CX - HALF, z) * a : 0) + (b ? valle.height(x, CZ - HALF) * b : 0)) / (1 + a + b); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), path = smooth(clamp((2.3 + (n - 0.5) * 1.8 - pathDist(x, z)) / 1.1, 0, 1)), stone = Math.max(disc(x, z, VX, VZ, 9 + n * 2, 1.4), disc(x, z, WX, WZ, 21 + n * 2, 3) * 0.55), bare = Math.max(disc(x, z, AX, AZ, 13, 5) * 0.8, disc(x, z, WX, WZ, 25, 3) * 0.85, disc(x, z, SX, SZ, 5.6, 1) * 0.9, disc(x, z, GX, GZ, 5, 2) * 0.7);
    const petals = smooth(clamp((noise(x / 13 + 40, z / 13 + 8) - 0.42) * 3.4, 0, 1));
    return { path: Math.max(path, bare * 0.8 * (1 - stone)), stone, forest: petals * (1 - path * 0.8) * (1 - stone), grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (0.55 + n * 0.55), 0, 1) };
  };
  const { wall, build, prop, post, pillar, chest, ring, bounce, table, npc, foe, vault, tower, local } = placer(height, o), { props, trees, arenas, solids, spawns } = o;
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const memory = (id: string, x: number, z: number, y = height(x, z)) => props.push({ kind: 'memory', id, x, y, z });

  // --- Zarzas: las mechas, y las que cortan el paso ---
  for (const [id, f] of Object.entries(FUSES)) { prop('ember', id, ...f.ember, { r: 1 }); prop('root', id, ...ROOTS[id].at, { r: 1.7, needs: id === 'linde' ? 'arena:zarzas' : undefined }); post(...([ROOTS[id].at[0], height(...ROOTS[id].at), ROOTS[id].at[1]] as const), 1.5, 2.8, false); for (const [x, z] of f.path) foe('bramble', x, z, { unless: 'raiz:' + id, fuse: true }); }
  for (const [x, z] of [[272, 420], [276, 416], [308, 446], [306, 438], [348, 290], [352, 296], [384, 281], [394, 292], [440, 302], [443, 307], [412, 372], [404, 370]] as P2[]) foe('bramble', x, z);
  for (const [id, x, z] of [['paso', 300, 452], ['subida', 372, 270], ['repisa', 449, 298]] as const) prop('ember', id, x, z, { r: 1 });
  /** Rosales: en el Bosque, uno de cada tantos respira. */
  const BUSHES: [number, number, number][] = [[222, 418, 1], [226, 380, 1.2], [250, 392, 0.9], [262, 398, 1.1], [270, 446, 1], [248, 438, 1.2], [246, 356, 1], [262, 334, 1.1], [232, 322, 0.9], [286, 408, 1.2], [322, 460, 1], [346, 408, 1.1], [318, 398, 0.9], [352, 462, 1.2], [360, 466, 1], [338, 512, 1.1], [370, 512, 0.9], [372, 300, 1], [356, 264, 1.1], [398, 312, 1.2], [426, 338, 1], [402, 352, 0.9], [424, 366, 1.1], [398, 414, 1], [426, 432, 1.2], [406, 456, 1], [466, 330, 1.1], [488, 326, 0.9], [494, 344, 1.2]];
  for (const [x, z, s] of BUSHES) { build('rosebush', x, z, x * 7 + z, { s, len: Math.floor(hash(x, z) * 3) }); post(x, height(x, z) - 0.5, z, 0.8 * s, 1.9 * s, true); }

  // --- Linde: el campamento del Esgrimista ---
  build('tent', LX - 9, LZ - 15, 0.9, { color: '#7ad8ff' }); build('bonfire', LX - 4, LZ - 12); npc('esgri_linde', 'Esgrimista', 'esgrimista', LX - 6.4, LZ - 8.6, -1.2, 'fencer'); prop('inspect', 'linde', LX - 11, LZ + 4.6, { name: 'Cartel tachado', r: 2.6, text: 'Decía «Pueblo de las Rosas, media jornada». Alguien ha tachado el pueblo con carbón y ha escrito encima, con una letra muy cuidada: «Marchaos. No es por vosotros».' }); build('signpost', LX - 11, LZ + 5.4, 1.3);
  chest('linde', 238, 456, 1.2, { coins: 45, lock: 'camp:t0' }); foe('palegob', 246, 450, { camp: 't0' }); foe('palegob', 238, 447, { camp: 't0' }); foe('vinetreant', 246, 460, { camp: 't0' });
  { const path = ([[250, 380], [262, 366], [274, 350], [286, 328], [290, 300], [282, 276]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w7', ...path[0], path }); chest('petalo', 280, 270, 0.4, { gives: 'mana', lock: 'wisp:w7' }); }

  // --- Poza de los pétalos ---
  memory('cinta', PX + 0.6, PZ - 0.8); chest('poza-petalos', PX - 1.6, PZ + 1.8, 0.6, { coins: 60 }); for (const [x, z, r] of [[PX - 10.5, PZ + 8, 1.5], [PX - 6.4, PZ + 12.6, 1.3], [PX + 11, PZ - 6, 1.4]] as const) pillar(x, PETAL + 0.12, z, r, 0.35, 'lily');

  // --- Claro de las zarzas: sala de desafío ---
  arenas.push({ id: 'zarzas', name: 'Claro de las zarzas', x: AX, y: 12, z: AZ, r: 16, waves: [
    [{ type: 'palegob', x: -7, z: 5 }, { type: 'palegob', x: 7, z: 4 }, { type: 'vinetreant', x: 0, z: 9 }], [{ type: 'vinetreant', x: -8, z: 2 }, { type: 'vinetreant', x: 8, z: 3 }, { type: 'blackFairy', x: 0, z: 7, y: 2.4 }], [{ type: 'palegob', x: -9, z: 0 }, { type: 'palegob', x: 9, z: 0 }, { type: 'vinetreant', x: 0, z: 9 }, { type: 'fairy', x: -4, z: 6, y: 2.4 }, { type: 'blackFairy', x: 4, z: 6, y: 2.4 }],
  ] }); prop('gem', 'zarzas', AX - 11, AZ + 4, { needs: 'arena:zarzas' }); chest('zarzas', AX + 11, AZ + 3, -1.4, { gives: 'mana', coins: 60, lock: 'arena:zarzas' });
  for (let i = 0; i < 11; i++) { const a = 0.5 + i * 0.53, r = 21 + (i % 3); build('rosebush', AX + Math.sin(a) * r, AZ + Math.cos(a) * r, a, { s: 1.3, len: i % 3 }); }

  // --- Rosaleda: setos en anillo y, dentro, el segundo corazón ---
  for (const [i, [r, a, b]] of HEDGES.entries()) { const n = Math.max(1, Math.round(((b - a) * r) / 4)); for (let k = 0; k < n; k++) { const q = a + ((k + 0.5) / n) * (b - a), w = ((b - a) * r) / n + 0.5, h = build('hedge', GX + Math.sin(q) * r, GZ + Math.cos(q) * r, q, { w, len: i * 7 + k }); wall(h, 0, -1, 0, w, 3.7, 1.5); } }
  build('roundstone', GX + 9, GZ + 1, 1.2); prop('inspect', 'rosaleda', GX + 8.4, GZ + 1.4, { name: 'Losa entre los setos', r: 2.4, text: '«Aquí plantó Rosaura la primera rosa. Prometió regarla cada mañana hasta que él volviera». La fecha es de hace cuarenta años. La tierra sigue húmeda.' });
  chest('rosaleda', GX + 3, GZ - 9, 0.2, { gives: 'heart' }); foe('vinetreant', GX - 16, GZ - 2); foe('vinetreant', GX + 15.5, GZ + 5); foe('vinetreant', GX + 2, GZ + 16.4); foe('palegob', GX - 6, GZ + 8); foe('palegob', GX + 6, GZ - 7); npc('jardinero', 'Elfo jardinero', 'jardinero', GX - 7, GZ + 30.5, 2.6);

  // --- El jardín vacío: la casa de antes ---
  const home = build('ruinhouse', HX, HZ, -2.4, { color: '#cbb0a4' }); wall(home, 0, -1, -3.1, 8, 5.2, 0.4); wall(home, -3.8, -1, 0, 0.4, 5.2, 6.2); wall(home, 3.8, -1, -1.2, 0.4, 3.6, 3.8); wall(home, -2.6, -1, 3.1, 2.8, 5.2, 0.4); wall(home, 2.7, -1, 3.1, 2.6, 2.6, 0.4); wall(home, -1.9, 3, 0, 4, 0.25, 6.4);
  { const p = local(home, 1.2, 0, 0.4); memory('caballito', p.x, p.z, home.y + 0.05); } build('grave', HX - 9, HZ + 7, -2.2, { s: 0.8 }); prop('tomb', 'lino', HX - 9.8, HZ + 6.2, { r: 2.6, name: 'Una lápida pequeña' }); for (const [x, z] of [[HX - 12, HZ + 4], [HX - 11, HZ + 10], [HX - 6, HZ + 10.4]] as P2[]) build('rosebush', x, z, x, { s: 0.7, len: 2 });
  foe('blackFairy', HX + 8, HZ - 8); foe('palegob', HX - 14, HZ - 8); chest('huerto', 372, 488, -1.7, { coins: 50 });

  // --- El Gran Tallo y el Rosal ancestral: caminos que crecieron solos ---
  build('stems', RX, RZ, 0); for (const s of STEMS) for (let i = 1; i < s.path.length; i++) { const a = s.path[i - 1], b = s.path[i], dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, l = Math.hypot(dx, dz); solids.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 0.5, z: (a.z + b.z) / 2, w: s.w, h: 1, d: Math.hypot(l, dy) + 0.9, yaw: Math.atan2(dx, dz), pitch: -Math.atan2(dy, l), kind: 'wood' }); }
  pillar(379.4, 30.6, 476.4, 2.3, 0.5, 'shelf'); memory('carta', 379.6, 476.8, 30.6); post(RX, 44, RZ, 4.4, ROSE_TOP + 1, false, 'bark'); const top = LEVELS[3] + ROSE_TOP; pillar(RX, top + 0.1, RZ, 6.6, 0.9, 'shelf'); props.push({ kind: 'amulet', id: 'espinas', x: RX, y: top + 0.1, z: RZ, color: '#ff6a9a' }); { const x = RX - 3.6, z = RZ - 2.6; props.push({ kind: 'chest', id: 'corola', x, y: top + 0.1, z, yaw: 0.9, gives: 'heart' }); post(x, top + 0.1, z, 0.55, 0.8); }

  // --- Zarzal alto ---
  prop('slab', 'zarzal', SX, SZ, { r: 5.7 }); props[props.length - 1].y = 31; { const y = height(SX, SZ); props.push({ kind: 'score', id: 'espinas', x: SX + 1.4, y, z: SZ }); chest('hoyo', SX - 2.2, SZ - 1.6, 0.8, { coins: 70 }); } bounce('hoyo', SX + 2.4, SZ + 2.8, 34);
  foe('palegob', 420, 344); foe('palegob', 398, 322); foe('vinetreant', 424, 312); foe('blackFairy', 416, 384); foe('palegob', 400, 420, { camp: 't1' }); foe('vinetreant', 398, 438, { camp: 't1' }); foe('palegob', 410, 440, { camp: 't1' }); chest('zarzal', 394, 432, 1.7, { gives: 'heart', coins: 40, lock: 'camp:t1' }); memory('peonza', 430, 330); chest('mirador', 398, 334, 1.5, { coins: 55 });

  // --- Cima: la guarida de la bruja ---
  const lair = build('thornhall', WX, WZ, 0); for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, q = Math.abs(Math.atan2(Math.sin(a - LAIR.a), Math.cos(a - LAIR.a))); if (q < 0.24) continue; solids.push({ x: WX + Math.sin(a) * LAIR.r, y: lair.y + 7, z: WZ + Math.cos(a) * LAIR.r, w: 6.2, h: 17, d: 2, yaw: a, kind: 'stone' }); }
  { const x = WX + Math.sin(LAIR.a) * LAIR.r, z = WZ + Math.cos(LAIR.a) * LAIR.r; prop('thorndoor', 'cima', x, z, { yaw: LAIR.a, r: LAIR.door, h: 11 }); npc('esgri_cima', 'Esgrimista', 'esgrimista', x + 7.4, z - 6, -2.4, 'fencer'); }
  arenas.push({ id: 'bruja', name: 'La bruja del bosque espinoso', x: WX, y: 46, z: WZ, r: 23, boss: 'Vuela alto. La jaula, no tanto', needs: 'bruja_lista', waves: [[{ type: 'witch', x: 0, z: 9, elite: true }]] }); prop('hat', 'bruja', WX + 2, WZ + 7, { needs: 'arena:bruja', r: 2.4 }); chest('guarida', WX - 9, WZ + 15, 2.6, { gives: 'heart', coins: 90, lock: 'arena:bruja' }); npc('cardo_cima', 'Cardo', 'cardo', WX + 1.4, WZ - 1.2, -0.6); npc('esgri_fin', 'Esgrimista', 'esgrimista', WX - 0.5, WZ - 0.2, 1.4, 'fencer'); prop('gem', 'guarida', WX + 11, WZ + 14, { needs: 'arena:bruja' });
  chest('barranco', 492, 252, 0.6, { coins: 60, lock: 'camp:t2' }); foe('palegob', 486, 258, { camp: 't2' }); foe('palegob', 498, 260, { camp: 't2' }); foe('vinetreant', 492, 264, { camp: 't2' }); foe('blackFairy', 512, 448); foe('palegob', 516, 462); foe('vinetreant', 522, 470); foe('vinetreant', 471, 313); foe('blackFairy', 486, 330, { y: 48.6 }); foe('palegob', 492, 336);

  // --- Pueblo de las Rosas: cerrado mientras viva la bruja ---
  prop('thorndoor', 'rosas', MX, MZ, { yaw: 0.36, r: 9, h: 10 });
  for (const [x, z, s, c] of [[430, 512, 1, '#5a8ad0'], [434, 536, 0.9, '#c84a7a'], [464, 538, 1.08, '#c5a059'], [468, 514, 0.92, '#7ab87a']] as const) { const b = build('elfhouse', x, z, face(x, z, VX, VZ), { s, color: c }); post(x, b.y - 1, z, 3.1 * s, 8, false); }
  const inn = build('tavern', VX + 1, VZ + 21, Math.PI, { s: 0.72, sign: 'LA ROSA DE PLATA', color: '#e6d2cc', roof: '#3f7a55' }); wall(inn, 0, -1, 0, 12.4, 9, 7.4); { const d = local(inn, -2.6, 0, 4.4); prop('magicDoor', 'rosas', d.x, d.z, { yaw: Math.PI }); const s = local(inn, 5.4, 0, 6.2), c = build('counter', s.x, s.z, Math.PI, { color: '#c8305a' }); wall(c, 0, 0, 0, 2.6, 1.05, 0.8); const q = local(c, 0, 0, 1.1); prop('shop', 'tienda-rosas', q.x, q.z, { name: 'Tienda', r: 2.4 }); }
  build('rosetemper', VX, VZ); post(VX, 30, VZ, 1.5, 2.4, false); prop('temper', 'rosas', VX, VZ - 2.4, { r: 3 }); for (const [x, z] of [[438, 504], [456, 505], [436.4, 523.6], [458, 528], [448, 538]] as P2[]) build('elflamp', x, z);
  npc('espina', 'Maestra Espina', 'espina', VX + 3.4, VZ - 1.6, -2.4); npc('zarzamora', 'Anciana Zarzamora', 'zarzamora', VX - 8, VZ + 7, 1.4); npc('cartero2', 'El cartero', 'cartero', VX + 9, VZ - 9, -0.6); npc('guarda2', 'El guardabosques', 'guardabosques', VX - 12, VZ - 3, 1.2); npc('jardinero2', 'Elfo jardinero', 'jardinero', VX + 12, VZ + 3, -1.8); npc('cardo', 'Cardo', 'cardo', VX - 3.4, VZ - 6.6, 2.8); chest('pueblo', 470, 526, -1.6, { coins: 80 }); chest('corral', 428, 524, 1.4, { gives: 'mana' });

  // --- Casetas y salidas ---
  tower('espinas', 348, 368, -2.2, 15, { gives: 'heart', coins: 70 }); vault('esqueje', 292, 246, 0.5, 'rust', { gives: 'heart', coins: 40 }); vault('trepadora', 290, 302, 1.2, 'crack', { gives: 'mana', coins: 50 }); vault('sepia', 430, 246, 0.4, 'veil', { gives: 'heart', coins: 50 }); vault('dedal', 324, 534, -2.4, 'thornlock', { gives: 'heart', coins: 60 }); vault('corchete', 470, 454, 3.0, 'thornlock', { gives: 'mana', coins: 70 }); ring('tallo', 372, 38, 462);

  // --- Mesas ---
  table('Linde espinosa', LX - 1.5, LZ - 11.5, 0.5); table('Poza de los pétalos', 259, 337, 2.2); table('Rosaleda', GX - 11, GZ + 31, 1.2); table('El jardín vacío', 340, 488, 0.9); table('Zarzal alto', ZX + 5, ZZ - 9, 2.4); table('Cima espinosa', 484, 331, -0.6); table('Pueblo de las Rosas', VX - 5, VZ + 13, 1.1);

  // --- Criaturas sueltas ---
  for (const [x, z] of [[268, 372], [286, 480], [316, 278], [318, 500], [360, 418]] as P2[]) foe('palegob', x, z); for (const [x, z] of [[250, 393.5], [287, 409], [319, 463], [373, 301], [347, 409], [271, 447]] as P2[]) foe('vinetreant', x, z); for (const [x, z] of [[300, 360], [370, 400]] as P2[]) foe('fairy', x, z); for (const [x, z] of [[300, 520], [352, 246]] as P2[]) foe('blackFairy', x, z);

  // --- Árboles ---
  const own_ = (q: { x: number; z: number }) => Math.abs(q.x - CX) < HALF && Math.abs(q.z - CZ) < HALF, clear: [number, number, number][] = [[LX - 4, LZ - 8, 17], [AX, AZ, 21], [PX, PZ, 27], [GX, GZ, 30], [HX, HZ, 16], [ZX, ZZ, 12], [WX, WZ, 34], [RX, RZ, 19], [VX, VZ, 33], [SX, SZ, 10], [MX, MZ, 11], [410, 420, 13]];
  for (const p of props) if (own_(p) && p.kind !== 'wisp') clear.push([p.x, p.z, 5]); for (const s of spawns) if (own_(s)) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (own_(t)) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (own_(b)) clear.push([b.x, b.z, 5]);
  const stem = distTo([STEMS[0].path.map((p) => [p.x, p.z] as P2)]), step = 5.8;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = CX - HALF + (i + 0.15 + 0.7 * hash(i + 431, j + 3203)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 1217, j + 359)) * step, e = Math.max(Math.abs(x - CX), Math.abs(z - CZ)); if (e > 187 || x < CX - HALF + 6 || z < CZ - HALF + 6) continue;
    const far = e > 150, r = hash(i + 3340, j + 1971), grove = smooth(clamp((noise(x / 24 + 61, z / 24 + 19) - 0.34) * 2.4, 0, 1)); if (r > (far ? 0.5 : 0.08 + 0.42 * grove)) continue;
    if (pathDist(x, z) < 7 || stem(x, z) < 8 || !far && !roomy(trees, x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (far ? 1.1 : 0.7)) continue;
    const q = hash(i + 157, j + 1767), kind: TreeKind = q < 0.6 ? 'espino' : q < 0.88 ? 'rosal' : 'tall'; trees.push({ x, y: y - 0.1, z, s: (far ? 0.85 : 0.95) + hash(i + 715, j + 598) * 0.55, yaw: q * 40, kind });
  }
  for (const t of trees) if (own_(t) && Math.max(Math.abs(t.x - CX), Math.abs(t.z - CZ)) < 180) post(t.x, t.y - 0.5, t.z, 0.4 * t.s, 7, true, 'bark');
  return { id: 'espinoso', name: 'Bosque espinoso', cx: CX, cz: CZ, node, height, paint, water };
}
