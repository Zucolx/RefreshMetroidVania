// Fragua enana y Volcán: al oeste de Brisaclara, tras el desprendimiento. Al
// pie, el pueblo de los enanos; detrás, un volcán hueco. Se entra por la mina y
// por dentro es una chimenea enorme: un lago de lava y galerías a varias alturas.
// Los ángulos del cráter se miden desde el este (+z, donde está la mina) hacia el norte (+x).
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import { disc, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, segDist, SIZE, type P2, type Parts } from './terrain.ts';

const CX = 0, CZ = -384, PI = Math.PI;
/** Centro del volcán y sus radios: pared interior, labio y falda. */
export const VC = { x: 0, z: -430, wall: 77, lip: 88, foot: 136, top: 64 };
/** Superficie del lago de lava y de la charca de fuera. */
export const LAVA = 6, POOL = 8.4;
export const FP = { pass: [0, -200], town: [0, -264], forge: [-23, -279], gate: [0, -308], hatch: [25, -281], old: [104, -262], pool: [-106, -262], obsidian: [-112, -334] } satisfies Record<string, P2>;
const [TX, TZ] = FP.town, [OX, OZ] = FP.old, [PX, PZ] = FP.pool, [GX, GZ] = FP.gate, [BX0, BZ0] = FP.obsidian;
/** Punto del cráter: ángulo y distancia al centro. */
export const polar = (a: number, r: number): P2 => [VC.x + Math.sin(a) * r, VC.z + Math.cos(a) * r];
export const wrapA = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Cámara del magma: donde duerme el Gran Lagarto. `a`: por dónde se entra. */
const [LX, LZ] = polar(-2.32, 113); export const LAIR = { x: LX, z: LZ, r: 22, y: 9 };
/** Osario: sala de desafío de la galería inferior. */
export const BONES = (() => { const [x, z] = polar(-1.72, 62); return { x, z, r: 11.5 }; })();
/** Cámara del amuleto, en lo alto del oeste. */
export const SHRINE = (() => { const [x, z] = polar(3.18, 66); return { x, z }; })();

type P3 = [number, number, number];
/** Terrazas del cráter: ángulo, altura del suelo, dónde acaba por dentro y dónde empieza la pared. */
const RING: [number, number, number, number][] = [
  [-PI, 33, 56, 77], [-2.82, 33, 56, 77], [-2.76, 10, 38, 77], [-1.3, 10, 37, 77], [-1.12, 10.4, 44, 77], [-0.62, 16, 55, 77], [0.6, 16, 55, 77], [1.18, 28, 57, 77], [1.72, 28, 57, 77], [1.82, 28, 56, 69.5], [2.62, 28, 56, 69.5], [2.72, 28.4, 56, 77], [2.94, 33, 56, 77], [PI, 33, 56, 77],
];
function ring(a: number): { y: number; edge: number; wall: number } { for (let i = 1; i < RING.length; i++) if (a <= RING[i][0]) { const p = RING[i - 1], q = RING[i], t = (a - p[0]) / (q[0] - p[0]); return { y: lerp(p[1], q[1], t), edge: lerp(p[2], q[2], t), wall: lerp(p[3], q[3], t) }; } return { y: 33, edge: 56, wall: 77 }; }
/** Pretil del pasillo de los gólems: no hay por dónde rodearlos. */
export const HALLWAY = { from: 1.84, to: 2.6, in: 61.4, out: 69 };
/** Caminos de fuera (x, z, altura). */
const GRADED: P3[][] = [
  [[0, -186, 8.1], [0, -212, 8.3], [0, -238, 9], [0, -264, 9], [0, -290, 9], [0, -308, 9]],
  [[0, -264, 9], [30, -262, 9], [58, -264, 9.6], [82, -278, 11], [96, -302, 13], [100, -330, 17], [102, -364, 26], [112, -404, 38], [105, -449, 50], [84, -480, 61], [68, -493, 64]],
  [[58, -264, 9.6], [80, -260, 11], [92, -260, 12]],
  [[0, -264, 9], [-30, -262, 9], [-60, -268, 9.4], [-82, -282, 10], [-98, -306, 11], [-108, -326, 12]],
];
/** Grieta que se abrió al caer el Gran Lagarto: del fondo de la galería inferior a la ladera del Páramo. */
export const RIFT: P3[] = [[...polar(-1.535, 73), 10], [-110, -421, 11.4], [-150, -425, 13.6], [-192, -412, 16.6], [-224, -403, 18.6]] as P3[];
/** Paso exterior al Páramo, por el Campo de obsidiana. */
export const PASS: P3[] = [[-98, -306, 11], [-124, -303, 12.5], [-152, -306, 14.5], [-176, -311, 16.5], [-198, -314, 18]];
const arc = (a: number, b: number, r: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => polar(a + ((b - a) * i) / n, r));
export const ROADS: P2[][] = [...GRADED.map((r) => r.map(([x, z]) => [x, z] as P2)), PASS.slice(0, 4).map(([x, z]) => [x, z] as P2), [[0, -308], [0, -330], [0, -352], [0, -362]], arc(0.1, 1.7, 66, 9), arc(1.72, 2.72, 65.2, 6), arc(2.72, 3.18, 66, 3), arc(-0.1, -1.14, 65, 6), [...arc(-1.14, -1.3, 58, 1), ...arc(-1.42, -2.06, 45.5, 5), ...arc(-2.2, -2.3, 56, 1)], [polar(-2.3, 56), polar(-2.31, 80), [LAIR.x + (VC.x - LAIR.x) * 0.16, LAIR.z + (VC.z - LAIR.z) * 0.16]]];
const pathDist = distTo([...ROADS, RIFT.map(([x, z]) => [x, z] as P2)]), outDist = distTo(ROADS.slice(0, 5));
function grade(x: number, z: number): { d: number; y: number } { let d = 99, y = 0; for (const r of [...GRADED, PASS]) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], s = segDist(x, z, [a[0], a[1]], [b[0], b[1]]); if (s.d < d) { d = s.d; y = lerp(a[2], b[2], s.t); } } return { d, y }; }
/** Suelo de la galería de la mina. */
export const TUNNEL = { from: -308, to: -354, half: 4.6, h: 7.4, y: (z: number) => lerp(9, 16, clamp((-308 - z) / 40, 0, 1)) };

/** El cono sin perforar: con esto se tapa la mina por arriba. */
export function cone(x: number, z: number): number {
  const dx = x - VC.x, dz = z - VC.z, r = Math.hypot(dx, dz), a = Math.atan2(dx, dz), g = noise(a * 7 + 40, r / 40) * 7 * clamp((r - 92) / 20, 0, 1), t = clamp((r - 93) / (VC.foot - 93), 0, 1); return lerp(VC.top + (noise(x / 11, z / 11) - 0.5) * 5, 9, 1 - (1 - t) ** 1.32) - g * (1 - t);
}
function inside(x: number, z: number, r: number): number {
  const a = Math.atan2(x - VC.x, z - VC.z), k = ring(a), n = (noise(x / 6, z / 6) - 0.5) * 2.4, up = smooth(clamp((r - k.wall - n * 0.6) / 6.5, 0, 1)), flat = k.y + (noise(x / 9, z / 9) - 0.5) * 0.5; let h = lerp(1.2, flat, smooth(clamp((r - k.edge - n) / 3.4, 0, 1)));
  const H = HALLWAY; if (a > H.from - 0.06 && a < H.to + 0.06) { const q = smooth(clamp((a - H.from + 0.06) / 0.06, 0, 1)) * smooth(clamp((H.to + 0.06 - a) / 0.06, 0, 1)); h = lerp(h, 39, q * smooth(clamp((r - 56.5) / 1.6, 0, 1)) * smooth(clamp((H.in - 0.2 - r) / 1.2, 0, 1))); }
  h = lerp(h, 10, disc(x, z, BONES.x, BONES.z, 11.5, 4) * smooth(clamp((r - 40) / 4, 0, 1))); return lerp(h, VC.top, up);
}
export const forgeTerrain = (x: number, z: number): number => own(x, z);
function own(x: number, z: number): number {
  const e = Math.max(Math.abs(x - CX), Math.abs(z - CZ)) + (noise(x / 18, z / 18) - 0.5) * 12, pass = z > -240 ? clamp((13 - Math.abs(x)) / 7, 0, 1) : 0, r = Math.hypot(x - VC.x, z - VC.z), g = grade(x, z);
  let h = 10.5 + (fbm(x / 34 + 11, z / 34 + 23) - 0.5) * 9 + (noise(x / 8, z / 8) - 0.5) * 0.8;
  h += ridge(x - CX, z - CZ, e) * (1 - smooth(pass));
  // Falda y labio del volcán; a su sombra, el cono de la Cámara del magma
  if (r < VC.foot) h = lerp(h, Math.max(h, cone(x, z)), smooth(clamp((VC.foot - r) / 5, 0, 1)));
  const rb = Math.hypot(x - LAIR.x, z - LAIR.z); if (rb < 58) h = Math.max(h, lerp(47 + (noise(x / 7, z / 7) - 0.5) * 5, h, smooth(clamp((rb - 31) / 24, 0, 1))));
  // Detrás del volcán el macizo es más alto: la colina de la cámara no sirve de escalón
  { const d = Math.min(segDist(x, z, [-176, -440], [-176, -560]).d, segDist(x, z, [-176, -560], [110, -560]).d), q = smooth(clamp((62 - d) / 24, 0, 1)); if (q > 0) h = Math.max(h, lerp(h, 70 + (noise(x / 10, z / 10) - 0.5) * 12, q * smooth(clamp((Math.max(Math.abs(x), CZ - z) - 157 + (noise(x / 14, z / 14) - 0.5) * 6) / 13, 0, 1)))); }
  h = lerp(h, g.y, smooth(clamp(1.35 - g.d / (r < VC.foot ? 6.4 : 9.5), 0, 1)) * 0.98);
  h = lerp(h, 9, disc(x, z, TX, TZ, 29, 10)); h = lerp(h, 12, disc(x, z, OX, OZ, 17, 8)); h = lerp(h, 12.2, disc(x, z, BX0, BZ0, 13, 9)); h = lerp(h, 9, disc(x, z, GX, GZ + 4, 10, 6));
  h = lerp(h, 10.4, disc(x, z, PX, PZ, 23, 8)); h = lerp(h, 4, disc(x, z, PX, PZ, 14, 6)); h = lerp(h, 9.6, disc(x, z, PX, PZ, 3, 9)); h = lerp(h, 64, disc(x, z, 66, -495, 9.5, 6));
  if (r < VC.lip) h = Math.min(h > 60 ? 99 : 99, inside(x, z, r));
  // Paso a la Cámara del magma y su suelo
  { const p = polar(-2.31, 66), s = segDist(x, z, p, [LAIR.x, LAIR.z]); if (s.t > 0.02) h = lerp(h, lerp(10, LAIR.y, s.t), smooth(clamp((4.4 - s.d) / 1.6, 0, 1))); } h = lerp(h, LAIR.y, disc(x, z, LAIR.x, LAIR.z, LAIR.r + (noise(x / 5, z / 5) - 0.5) * 1.6, 2.6));
  // La mina: una zanja que luego se cubre
  if (z < TUNNEL.from + 6 && z > TUNNEL.to - 3) h = lerp(h, TUNNEL.y(z), smooth(clamp((TUNNEL.half + 1 - Math.abs(x)) / 1.4, 0, 1)));
  // La grieta: un tajo de arriba abajo en la montaña
  if (x < -70) { let d = 99, y = 0; for (let i = 1; i < RIFT.length; i++) { const a = RIFT[i - 1], b = RIFT[i], s = segDist(x, z, [a[0], a[1]], [b[0], b[1]]); if (s.d < d) { d = s.d; y = lerp(a[2], b[2], s.t); } } if (x < -86) h = Math.max(h, lerp(h, 50 + (noise(x / 9 + 5, z / 9) - 0.5) * 9, smooth(clamp((21 - d) / 6, 0, 1)))); h = lerp(h, y, smooth(clamp((4.6 + (noise(x / 5, z / 5) - 0.5) * 1.8 - d) / 1.7, 0, 1))); }
  return h;
}

export const FORGELAND = {
  lava: [
    { kind: 'lava', x: VC.x, z: VC.z, w: 118, d: 118, y: LAVA }, { kind: 'lava', x: PX, z: PZ, w: 42, d: 42, y: POOL },
  ] as Hazard[],
  zones: [
    { name: 'Cámara del magma', x: LAIR.x, z: LAIR.z, r: 26 }, { name: 'Osario del volcán', x: BONES.x, z: BONES.z, r: 14, below: 24 }, { name: 'Cámara del amuleto', x: SHRINE.x, z: SHRINE.z, r: 19, below: 50 }, { name: 'Borde del cráter', x: VC.x, z: VC.z, r: 104, y: 56 },
    { name: 'Pasillo de los gólems', ...at(2.22, 65), r: 24, below: 50 }, { name: 'Boca del volcán', ...at(0, 66), r: 30, below: 50 }, { name: 'Galería superior', ...at(1.35, 66), r: 27, below: 50 }, { name: 'Galería inferior', ...at(-1.7, 56), r: 46, below: 24 }, { name: 'Chimenea de magma', x: VC.x, z: VC.z, r: 62, below: 56 },
    { name: 'La mina', x: 0, z: -331, r: 24, below: 30 }, { name: 'Fragua enana', x: TX, z: TZ, r: 40 }, { name: 'Forja abandonada', x: OX, z: OZ, r: 20 }, { name: 'Charca de magma', x: PX, z: PZ, r: 28 }, { name: 'Campo de obsidiana', x: BX0, z: BZ0, r: 26 }, { name: 'Ladera de ceniza', x: 104, z: -350, r: 56 }, { name: 'Camino de la fragua', x: 0, z: -208, r: 26 },
  ] as Zone[],
};
function at(a: number, r: number): { x: number; z: number } { const [x, z] = polar(a, r); return { x, z }; }

/** Lava en un punto: su altura, o -99. */
export const lavaAt = (x: number, z: number): number => (Math.hypot(x - VC.x, z - VC.z) < 60 ? LAVA : Math.hypot(x - PX, z - PZ) < 22 ? POOL : -99);
/** Lagartillos que se escaparon del criadero. */
export const HATCH: Record<string, { name: string; where: string }> = { chispa: { name: 'Chispa', where: 'en la Ladera de ceniza' }, tizon: { name: 'Tizón', where: 'en el Campo de obsidiana' }, brasa: { name: 'Brasa', where: 'en la Galería superior' }, hollin: { name: 'Hollín', where: 'junto al Osario' } };

// --- La vagoneta ---
const RAIL_PTS: P3[] = [[...polar(0.42, 61), 17], [...polar(0.62, 53), 17.6], [...polar(0.95, 47), 19.4], [...polar(1.35, 46), 21], [...polar(1.75, 46), 19.6], [...polar(2.15, 45), 16.4], [...polar(2.5, 42), 13.6], [...polar(2.9, 36), 12.4], [...polar(3.5, 27), 13.4], [...polar(3.95, 25), 15], [...polar(4.3, 31), 14.6], [...polar(4.62, 38), 12.6], [...polar(4.9, 42.5), 11.6], [...polar(5.06, 51), 10.9]] as P3[];
/** Vía muestreada cada metro: punto y distancia recorrida. */
export const RAIL: { p: V3[]; len: number } = (() => {
  const P = RAIL_PTS, c = (a: number, b: number, d: number, e: number, t: number) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3), raw: V3[] = [];
  for (let i = 0; i < P.length - 1; i++) { const q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let k = 0; k < 24; k++) { const t = k / 24; raw.push({ x: c(q[0][0], q[1][0], q[2][0], q[3][0], t), z: c(q[0][1], q[1][1], q[2][1], q[3][1], t), y: c(q[0][2], q[1][2], q[2][2], q[3][2], t) }); } } { const e = P[P.length - 1]; raw.push({ x: e[0], y: e[2], z: e[1] }); }
  const out: V3[] = [raw[0]]; let acc = 0; for (let i = 1; i < raw.length; i++) { let a = raw[i - 1]; const b = raw[i]; let l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); while (acc + l >= 1) { const t = (1 - acc) / l; a = { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }; out.push(a); l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); acc = 0; } acc += l; } return { p: out, len: out.length - 1 };
})();
/** Tramos sin vía (metros desde la salida) y faroles que se golpean al pasar: distancia y lado. */
export const GAPS: [number, number][] = [[52, 57], [95, 100.5], [137, 142]];
/** Canal de piedra por el que baja la lava hasta la fragua: x, z, altura. */
export const CANAL: P3[] = [[-31, -325, 26], [-28.5, -309, 19.5], [-26, -296, 15.4], [-23.6, -284.4, 13.2]];
/** Cascadas de lava del cráter: ángulo, ancho, altura de arriba. */
export const FALLS: [number, number, number][] = [[2.05, 7, 25], [2.8, 5, 29.4], [0.86, 4, 19], [-0.5, 3.4, 15.4]];
/** Bóveda del cráter: un embudo que cae hacia el ojo. */
export const ROOF = (r: number): number => 61.9 + (r - 69) * 0.12;
export { ring as terrace };
export const LAMPS: [number, 1 | -1][] = [[30, 1], [70, -1], [84, 1], [114, -1], [154, 1]];
export function railAt(s: number): { p: V3; yaw: number; pitch: number } { const k = clamp(s, 0, RAIL.len - 0.001), i = Math.floor(k), t = k - i, a = RAIL.p[i], b = RAIL.p[Math.min(RAIL.len, i + 1)], c = RAIL.p[Math.max(0, i - 2)], d = RAIL.p[Math.min(RAIL.len, i + 3)]; return { p: { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }, yaw: Math.atan2(d.x - c.x, d.z - c.z), pitch: Math.atan2(d.y - c.y, Math.hypot(d.x - c.x, d.z - c.z)) }; }

export function forgeRegion(o: Parts, home: { height: (x: number, z: number) => number }): Region {
  // Al este (+z) manda el borde de Brisaclara.
  const { node, height } = bakeHeights(CX, CZ, (x, z) => { const d = CZ + HALF - z, k = smooth(clamp(d / 22, 0, 1)); return k >= 1 ? own(x, z) : lerp(home.height(x, CZ + HALF), own(x, z), k); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), r = Math.hypot(x - VC.x, z - VC.z), inner = smooth(clamp((92 - r) / 4, 0, 1)), path = smooth(clamp((2.5 + (n - 0.5) * 1.8 - pathDist(x, z)) / 1.1, 0, 1)), slab = Math.max(disc(x, z, TX, TZ, 16 + n * 2, 1.6), disc(x, z, OX, OZ, 11 + n * 2, 2.4) * 0.8, disc(x, z, SHRINE.x, SHRINE.z, 9, 2) * 0.9, disc(x, z, GX, GZ + 4, 7, 2) * 0.7, Math.abs(x) < 4.4 && z < -306 && z > -356 ? 0.7 : 0);
    const lair = disc(x, z, LAIR.x, LAIR.z, LAIR.r + 2, 3), hot = Math.max(inner, lair, disc(x, z, PX, PZ, 25, 8)), ash = smooth(clamp((r - 120) / 26, 0, 1)) * smooth(clamp((-z - 214) / 40, 0, 1));
    return { path: path * (1 - slab), stone: slab, forest: clamp(1 - ash * 0.8 + (n - 0.5) * 0.5, 0, 1) * (1 - hot), grass: clamp((1 - path * 1.2) * (1 - slab) * (1 - hot) * smooth(clamp((r - 128) / 20, 0, 1)) * (0.28 + n * 0.5), 0, 1) };
  };
  const { wall, build, prop, post, pillar, chest, ring: hook, table, npc, foe, vault, local, tower } = placer(height, o), { props, trees, arenas, solids, spawns } = o;
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z), P = (a: number, r: number) => polar(a, r);
  const put = (type: Parameters<typeof foe>[0], a: number, r: number, q: Parameters<typeof foe>[3] = {}) => foe(type, ...P(a, r), q);

  // --- Fragua enana: el pueblo al pie de la montaña ---
  const works = build('dwarfforge', ...FP.forge, 0.72); post(works.x, works.y - 1, works.z, 4.2, 14, false); wall(works, 0, -1, 4.6, 8.4, 2.4, 1.6); prop('anvil', 'brok', ...((): P2 => { const p = local(works, 5.6, 0, 7.4); return [p.x, p.z]; })(), { yaw: 0.9 }); { const a = props[props.length - 1]; post(a.x, a.y, a.z, 0.7, 1.2); }
  for (const [x, z, s, c] of [[-26, -246, 1, '#b85a3a'], [24, -246, 1.05, '#c9a227'], [41, -274, 0.92, '#6a8a9a'], [-40, -276, 0.95, '#8a4a5a']] as const) { const b = build('dwarfhouse', x, z, face(x, z, TX, TZ), { s, color: c }); wall(b, 0, -1, -0.4 * s, 7 * s, 5.4 * s, 6 * s); }
  const inn = build('tavern', 14, -242, PI + 0.42, { s: 0.68, sign: 'TABERNA DEL YUNQUE', color: '#8a7a78', roof: '#7a3a28' }); wall(inn, 0, -1, 0, 11.8, 9, 7); { const d = local(inn, -2.4, 0, 4.2); prop('magicDoor', 'fragua', d.x, d.z, { yaw: inn.yaw }); const s = local(inn, 5, 0, 6), c = build('counter', s.x, s.z, inn.yaw, { color: '#b85a3a' }); wall(c, 0, 0, 0, 2.6, 1.05, 0.8); const q = local(c, 0, 0, 1.1); prop('shop', 'tienda-fragua', q.x, q.z, { name: 'Tienda', r: 2.4 }); }
  const pen = build('hatchery', ...FP.hatch, face(...FP.hatch, TX, TZ)); for (const [x, z, w, d] of [[0, -3.4, 9.4, 0.4], [-4.7, 0, 0.4, 6.8], [4.7, 0, 0.4, 6.8], [-3, 3.4, 3.6, 0.4], [3, 3.4, 3.6, 0.4]] as const) wall(pen, x, -0.6, z, w, 1.7, d); prop('nest', 'criadero', pen.x, pen.z, { yaw: pen.yaw });
  for (const [x, z] of [[-9, -250], [9, -254], [-12, -276], [12, -278], [-6, -296], [6, -296], [-5, -226], [5, -226]] as P2[]) { build('brazier', x, z, x); post(x, height(x, z), z, 0.5, 1.4); }
  build('dwarfstatue', TX, TZ - 2, 0); post(TX, 9, TZ - 2, 2.1, 5.4, false);
  npc('brok', 'Maese Brok', 'brok', ...((): P2 => { const p = local(works, 3.6, 0, 8.6); return [p.x, p.z]; })(), 0.4, 'dwarf'); npc('runa', 'Runa, la criadora', 'runa', FP.hatch[0] - 5.6, FP.hatch[1] + 3.4, face(FP.hatch[0] - 5.6, FP.hatch[1] + 3.4, TX, TZ), 'dwarf'); npc('cocinero', 'Enano cocinero', 'cocinero', 6.4, -250, 2.7, 'dwarf'); npc('picapedrero', 'Tolva, el picapedrero', 'tolva', -7, -218.5, 0.7, 'dwarf');
  chest('fragua', -34, -250, 1.6, { coins: 50 }); prop('inspect', 'fragua', TX + 2.8, TZ + 1.4, { name: 'La primera martillada', r: 2.8, text: '«Aquí dio Orla la primera martillada, hace trescientos inviernos. La montaña contestó». Debajo, alguien ha rascado con un clavo: «Ahora no contesta».' });
  // Canal por el que bajaba la lava hasta la fragua
  build('lavacanal', CANAL[0][0], CANAL[0][1], 0, { y: 0 }); for (const [x, z, y] of CANAL.slice(1, 3)) post(x, height(x, z) - 1, z, 0.95, y - height(x, z) + 1, false);

  // --- La mina: portón, galería cubierta y vía ---
  const gate = build('minegate', GX, GZ, 0); for (const s of [-1, 1]) wall(gate, s * 8.6, -2, -1.2, 8.4, 19, 3.4); wall(gate, 0, TUNNEL.h, -1.2, 9.4, 10, 3.4); prop('minedoor', 'mina', GX, GZ - 0.6, { yaw: 0, r: 4.4, h: 7.4 });
  for (let z = TUNNEL.from - 1.5; z > TUNNEL.to + 1; z -= 2.5) { const y0 = TUNNEL.y(z) + TUNNEL.h, y1 = Math.max(y0 + 1.5, cone(0, z) - 0.4); solids.push({ x: 0, y: (y0 + y1) / 2, z, w: z > -319 ? 24 : 12.6, h: y1 - y0, d: 2.7, kind: 'stone' }); } build('minetunnel', 0, (TUNNEL.from + TUNNEL.to) / 2, 0); prop('inspect', 'mina', 5.6, -303.4, { name: 'Tablón de la cuadrilla', r: 2.6, text: 'Turnos de la mina. «Lunes: cavar. Martes: cavar. Miércoles: el lagarto ha vuelto a eructar, no cavar». Los demás días están en blanco.' });

  // --- Boca del volcán ---
  build('volcano', VC.x, VC.z, 0, { y: 0 });
  // Techo del cráter: una repisa de roca con un ojo en medio, por donde entra la luz
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2, [x, z] = P(a, 69); solids.push({ x, y: ROOF(69) - 1.3, z, w: 21.8, h: 2.6, d: 41, yaw: a, pitch: -0.12, kind: 'stone' }); }
  prop('cart', 'mina', RAIL.p[0].x, RAIL.p[0].z, { y: RAIL.p[0].y }); { const e = RAIL.p[RAIL.len]; props.push({ kind: 'cartstop', id: 'mina', x: e.x, y: e.y, z: e.z }); } build('railway', RAIL.p[0].x, RAIL.p[0].z, 0, { y: 0 });
  chest('boca', ...P(-0.42, 71), 2.6, { coins: 55 }); put('lizard', 0.36, 70); put('lizard', -0.3, 61);

  // --- Galería superior y pasillo de los gólems ---
  put('hyena', 0.95, 66); put('lizard', 1.12, 71); put('hyena', 1.42, 63); put('lizard', 1.6, 70); prop('cria', 'brasa', ...P(1.5, 73.6)); chest('superior', ...P(1.24, 74), -1.9, { gives: 'mana' }); for (const [a, r] of [[1.06, 60.5], [1.66, 60.8]] as const) prop('geyser', 'sup' + a, ...P(a, r), { r: 1.5, h: 9, v: 25 });
  for (const a of [1.98, 2.24, 2.5]) put('golem', a, 65.2); for (let i = 0; i < 5; i++) { const a = 1.93 + i * 0.15, [x, z] = P(a, 65.2); solids.push({ x, y: 35.4, z, w: 6.6, h: 1.4, d: 10.6, yaw: a, kind: 'stone' }); }

  // --- Cámara del amuleto ---
  build('fireshrine', SHRINE.x, SHRINE.z, face(SHRINE.x, SHRINE.z, VC.x, VC.z)); prop('amulet', 'magma', SHRINE.x, SHRINE.z, { color: '#ff5a1a' }); chest('camara', ...P(3.34, 73.4), 0.2, { gives: 'heart', coins: 60 }); put('hyena', 2.98, 62); put('lizard', 3.38, 62); prop('inspect', 'camara', ...P(3.2, 74.6), { name: 'Relieve de los enanos', r: 2.6, text: 'Un enano camina sobre la lava. En el dibujo siguiente, corre. En el último ya no está el enano, pero sí las botas.' });
  hook('camara', ...((): P3 => { const [x, z] = P(-2.86, 60); return [x, 44, z]; })());

  // --- Galería inferior ---
  arenas.push({ id: 'osario', name: 'Osario del volcán', x: BONES.x, y: 10, z: BONES.z, r: BONES.r, waves: [
    [{ type: 'lizard', x: -6, z: 4 }, { type: 'lizard', x: 6, z: 5 }, { type: 'hyena', x: 0, z: 8 }], [{ type: 'hyena', x: -8, z: 0 }, { type: 'hyena', x: 8, z: 1 }, { type: 'lizard', x: 0, z: 9 }, { type: 'lizard', x: 0, z: -8 }], [{ type: 'golem', x: 0, z: 7 }, { type: 'hyena', x: -8, z: 3 }, { type: 'hyena', x: 8, z: 3 }],
  ] }); chest('osario', ...P(-1.72, 73.2), 1.4, { gives: 'heart', lock: 'arena:osario' }); prop('cria', 'hollin', ...P(-1.4, 73)); build('bonepile', ...P(-1.95, 70), 0.6); build('bonepile', ...P(-1.32, 70), 2.2, { s: 0.8 });
  put('lizard', -0.86, 62); put('lizard', -1.2, 52); put('hyena', -2.12, 48); put('lizard', -2.42, 62); put('golem', -2.62, 52); for (const [a, r] of [[-1.22, 70], [-2.5, 71]] as const) prop('geyser', 'inf' + a, ...P(a, r), { r: 1.5, h: 9, v: 27 });
  // Isla de la chimenea: losas de basalto sobre la lava y una columna de aire caliente
  for (const [a, r, y, w] of [[-1.62, 33, 8.4, 2.5], [-1.42, 26, 8.9, 2.3], [-1.7, 19.6, 8.3, 2.4], [-1.3, 13, 9, 2.2], [0.4, 0, 9.6, 5.6], [1.95, 12.6, 8.8, 2.2], [2.27, 19.4, 8.4, 2.3], [2.56, 26.4, 8.9, 2.4], [0.9, 13.4, 8.6, 2.2], [1.2, 21.4, 8.2, 2.3]] as const) { const [x, z] = P(a, r); pillar(x, y, z, w, 9, 'basalt'); }
  prop('wind', 'chimenea', VC.x, VC.z, { r: 2.8, h: 62, needs: 'amulet_viento' }); props[props.length - 1].y = 9.6; { const [x, z] = P(1.2, 21.4); props.push({ kind: 'gem', id: 'chimenea', x, y: 8.2, z }); } { const [x, z] = P(2.56, 26.4); props.push({ kind: 'chest', id: 'losas', x, y: 8.9, z, yaw: 0, gives: 'mana', coins: 40 }); post(x, 8.9, z, 0.55, 0.8); }

  // --- Cámara del magma: el Gran Lagarto ---
  // Bóveda: por arriba no se entra (y de ahí cae quien tiene que caer)
  solids.push({ x: LAIR.x, y: LAIR.y + 30, z: LAIR.z, w: 52, h: 3, d: 52, kind: 'stone' });
  { const [x, z] = P(-2.312, 84); prop('plug', 'lagarto', x, z, { yaw: -2.32, r: 4.6, h: 12 }); } build('magmahall', LAIR.x, LAIR.z, -2.32 + PI); for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2, q = Math.abs(wrapA(a - (-2.32 + PI))); if (q < 0.2) continue; solids.push({ x: LAIR.x + Math.sin(a) * (LAIR.r + 1.2), y: LAIR.y + 8, z: LAIR.z + Math.cos(a) * (LAIR.r + 1.2), w: 6, h: 20, d: 2.4, yaw: a, kind: 'stone' }); }
  arenas.push({ id: 'lagarto', name: 'Gran Lagarto de fuego', x: LAIR.x, y: LAIR.y, z: LAIR.z, r: 20, boss: 'Dormía encima de la vena. Ya no duerme', needs: 'lagarto_listo', waves: [[{ type: 'fatlizard', x: 0, z: 0, elite: true }]] }); { const d = { x: (LAIR.x - VC.x) / 113, z: (LAIR.z - VC.z) / 113 }, t = { x: d.z, z: -d.x }; prop('gem', 'lagarto', LAIR.x + d.x * 15, LAIR.z + d.z * 15, { needs: 'arena:lagarto' }); chest('lagarto', LAIR.x + d.x * 14 + t.x * 9, LAIR.z + d.z * 14 + t.z * 9, 0.6, { gives: 'heart', coins: 100, lock: 'arena:lagarto' }); npc('lobo', 'Lobo-Dragón', 'lobodragon', LAIR.x + t.x * 5, LAIR.z + t.z * 5, 0, 'wolfdragon'); }

  // --- Ladera de ceniza y borde del cráter ---
  arenas.push({ id: 'forja2', name: 'Forja abandonada', x: OX, y: 12, z: OZ, r: 14, waves: [
    [{ type: 'hyena', x: -7, z: 4 }, { type: 'hyena', x: 7, z: 4 }, { type: 'lizard', x: 0, z: 9 }], [{ type: 'golem', x: -6, z: 5 }, { type: 'lizard', x: 6, z: 6 }, { type: 'lizard', x: 0, z: -9 }], [{ type: 'golem', x: -7, z: 0 }, { type: 'golem', x: 7, z: 0 }, { type: 'hyena', x: 0, z: 9 }],
  ] }); build('oldforge', OX, OZ, -1.2); for (const [a, r] of [[0.5, 17.4], [1.5, 17], [2.5, 17.6], [3.6, 17.2], [5.4, 17]] as const) post(OX + Math.sin(a) * r, 12, OZ + Math.cos(a) * r, 1, 5, false); prop('gem', 'forja2', OX + 9.4, OZ - 4, { needs: 'arena:forja2' }); chest('forja2', OX + 10, OZ + 3, -1.5, { gives: 'mana', coins: 60, lock: 'arena:forja2' });
  prop('cria', 'chispa', 118, -300); chest('ladera', 128, -330, -1.6, { coins: 60, lock: 'camp:f1' }); foe('hyena', 120, -324, { camp: 'f1' }); foe('hyena', 128, -318, { camp: 'f1' }); foe('lizard', 122, -336, { camp: 'f1' }); foe('lizard', 104, -352); foe('hyena', 114, -396); foe('lizard', 102, -456); foe('hyena', 76, -288); foe('lizard', 70, -250);
  chest('borde', 62, -501, 0.8, { gives: 'heart' }); prop('inspect', 'borde', 73, -490, { name: 'Banco tallado en la roca', r: 2.4, text: 'Alguien talló un banco mirando al este. Desde aquí se ven Brisaclara, el bosque y, al fondo, el Ojo. El banco es de una sola plaza.' });
  { const [x, z] = P(-0.9, 71); props.push({ kind: 'chest', id: 'cornisa', x, y: ROOF(71) + 0.05, z, yaw: 1.2, gives: 'mana', coins: 70 }); post(x, ROOF(71), z, 0.55, 0.8); }

  // --- Charca y Campo de obsidiana ---
  chest('charca', PX, PZ, 1.2, { gives: 'heart', coins: 50 }); for (const [x, z, r] of [[-93.4, -270.6, 1.5], [-98.4, -266.6, 1.4]] as const) pillar(x, POOL + 0.5, z, r, 6, 'basalt'); foe('lizard', -84, -258); foe('lizard', -108, -284);
  prop('cria', 'tizon', -128, -346); for (const [x, z, s] of [[-124, -326, 1.4], [-100, -340, 1], [-118, -352, 1.7], [-132, -336, 1.1], [-96, -324, 0.8], [-106, -356, 1.2]] as const) { build('obsidian', x, z, x, { s }); post(x, height(x, z) - 0.5, z, 1.1 * s, 3.4 * s, true); } foe('golem', -112, -334, { camp: 'f2' }); foe('lizard', -104, -328, { camp: 'f2' }); foe('lizard', -122, -340, { camp: 'f2' }); chest('obsidiana', -124, -356, 0.7, { gives: 'heart', coins: 60, lock: 'camp:f2' }); foe('hyena', -64, -292); foe('hyena', -128, -300);
  { const path = ([[-46, -262], [-60, -252], [-76, -246], [-88, -242], [-104, -238]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w8', ...path[0], path }); chest('luz-fragua', -110, -239, 1.7, { gives: 'mana', lock: 'wisp:w8' }); }
  prop('score', 'volcan', ...P(-2.6, 73.4));

  // --- Casetas, paredes arañadas y salidas ---
  vault('escoria', 58, -244, -2.4, 'crack', { gives: 'heart', coins: 40 }); vault('ceniza', -132, -318, 1.5, 'veil', { gives: 'mana', coins: 50 }); vault('crisol', -56, -246, 2.2, 'volt', { gives: 'mana', coins: 50 }); vault('lima', 132, -286, -1.8, 'thornlock', { gives: 'heart', coins: 60 }); tower('ceniza', 84, -312, -0.6, 15, { gives: 'heart', coins: 70 }); { const [x, z] = P(-1.0, 76.6); props.push({ kind: 'clawwall', id: 'galeria', x, y: 10.5, z, yaw: -1.0 + PI, r: 3, h: 12 }); }

  // --- Mesas ---
  table('Fragua enana', 9, -266, 1.2); table('Boca del volcán', ...P(0.2, 73), 0.4); table('Galería superior', ...P(1.37, 71.5), 0.9); table('Cámara del amuleto', ...P(2.99, 71), 2.2); table('Galería inferior', ...P(-1.32, 60), 1.6); table('Borde del cráter', 71, -499, 0.7); table('Ladera de ceniza', 88, -278, 2.1);

  // Bajo techo, los enemigos se colocan por la altura del suelo y no cayendo desde arriba
  for (const s of spawns) if (Math.abs(s.x - CX) < HALF && Math.abs(s.z - CZ) < HALF && s.y === undefined) s.y = height(s.x, s.z) + 0.1;

  // --- Árboles: brasas y troncos quemados ---
  const own_ = (q: { x: number; z: number }) => Math.abs(q.x - CX) < HALF && Math.abs(q.z - CZ) < HALF, clear: [number, number, number][] = [[TX, TZ, 41], [OX, OZ, 21], [PX, PZ, 28], [BX0, BZ0, 16], [GX, GZ, 20], [84, -312, 8]];
  for (const p of props) if (own_(p) && p.kind !== 'wisp') clear.push([p.x, p.z, 5]); for (const s of spawns) if (own_(s)) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (own_(t)) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (own_(b) && b.type !== 'volcano') clear.push([b.x, b.z, 5]);
  const step = 6;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = CX - HALF + (i + 0.15 + 0.7 * hash(i + 831, j + 4203)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 2217, j + 759)) * step, e = Math.max(Math.abs(x - CX), Math.abs(z - CZ)), r = Math.hypot(x - VC.x, z - VC.z); if (e > 187 || r < 122 || z > CZ + HALF - 6 || Math.hypot(x - LAIR.x, z - LAIR.z) < 62) continue;
    const far = e > 150, q0 = hash(i + 5340, j + 2971), grove = smooth(clamp((noise(x / 22 + 91, z / 22 + 39) - 0.36) * 2.4, 0, 1)); if (q0 > (far ? 0.4 : 0.06 + 0.36 * grove)) continue;
    if (outDist(x, z) < 7 || !far && !roomy(trees, x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (far ? 1.1 : 0.7)) continue;
    const q = hash(i + 357, j + 2767), kind: TreeKind = z > -230 || far && z > -300 ? (q < 0.7 ? 'pine' : 'brasa') : q < 0.52 ? 'brasa' : q < 0.86 ? 'bare' : 'pine'; trees.push({ x, y: y - 0.1, z, s: (far ? 0.85 : 0.92) + hash(i + 915, j + 898) * 0.5, yaw: q * 40, kind });
  }
  for (const t of trees) if (own_(t) && Math.max(Math.abs(t.x - CX), Math.abs(t.z - CZ)) < 180) post(t.x, t.y - 0.5, t.z, 0.4 * t.s, 7, true, 'bark');
  return { id: 'fragua', name: 'Fragua enana y Volcán', cx: CX, cz: CZ, node, height, paint, water: () => -99, lava: lavaAt };
}
