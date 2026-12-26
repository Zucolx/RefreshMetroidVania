// El Gran Teatro de Marionetas y la avenida que lleva hasta él, al norte del
// castillo. Fuera, una feria abandonada; dentro, una función que lleva cien
// años sin terminar: vestíbulo, patio de butacas, escenario, bastidores,
// camerinos, sótano y telares. Muros y suelos salen de T_PANELS: la física y
// el dibujo leen la misma lista. En ejes del teatro, +z es la fachada.
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import { disc, rect, type ArenaDef, type LiftDef, type Paint, type PropDef, type Region, type Spawn, type TreeKind, type Zone } from '../sim/level.ts';
import { boxOf, KEEP, pieces, type Panel } from './castle.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, SIZE, type P2, type Parts } from './terrain.ts';

const PI = Math.PI, CX = 768, WEST = CX - HALF;
/** Centro del teatro y altura de su suelo. Mira hacia el castillo. */
export const STAGEHOUSE = { x: 846, z: 4, y: 28, yaw: -PI / 2 } as const;
const H0 = STAGEHOUSE;
export const toTheater = (p: { x: number; z: number }): { x: number; z: number } => ({ x: p.z - H0.z, z: H0.x - p.x });
export const fromTheater = (x: number, y: number, z: number): V3 => ({ x: H0.x - z, y: H0.y + y, z: H0.z + x });
/** Alturas: sótano, patio, escenario, palcos y camerinos, peine de los telares y remates. */
export const TL = { pit: -9, hall: 0, stage: 1.4, box: 6, comb: 22, foyer: 12, wing: 13, house: 20, tower: 27 } as const;
/** Plantas: medio ancho del cuerpo central y de las alas; fachada, pared del vestíbulo, embocadura y fondo. */
export const TP = { x: 15, wing: 29, front: 30, mid: 18, mouth: -6, back: -28 } as const;
/** Pasos: [u0, u1, v0, v1] en el plano de su muro. */
export const TDOORS = {
  front: [-2.6, 2.6, 0, 6.2], hall: [-2.6, 2.6, 0, 5.2], gallery: [-1.5, 1.5, 6, 9.6], west: [4, 7, 0, 4.2], east: [4, 7, 0, 4.2], stage: [-20.2, -16.8, 1.4, 5.8], loft: [-26.6, -23.4, 6, 9.8], sewing: [8.6, 11.6, 6, 9.6], cellar: [8, 11.2, -9, -5],
  wings: [-21, -17.6, 0, 4.2], upper: [-22.4, -19, 6, 9.8], down: [13.6, 16.8, 0, 4], mouth: [-10.5, 10.5, 1.4, 12.4], under: [-6, 6, -9, -4.4], studio: [20.4, 23.6, 0, 4], secret: [-17, -13.8, -9, -5.8], drain: [4.4, 7, -9, -6.6], clock: [-23.6, -20.4, -9, -5],
} satisfies Record<string, [number, number, number, number]>;
const D = TDOORS, X = TP.x, W = TP.wing, F = TP.front, M = TP.mid, P = TP.mouth, K = TP.back, B = TL.pit - 1;
/** Huecos del suelo [x0, x1, z0, z1]: escotillón del escenario, escaleras y trampillas de los camerinos. */
export const HOLES = { hatch: [-2, 2, -19, -15], down: [-27.2, -23.2, 3.4, 13.2], up: [-28.2, -24.6, -9.4, -1], trap0: [-21.4, -18.8, -13.4, -10.8], trap1: [-19, -16.4, -20.4, -17.8] } satisfies Record<string, [number, number, number, number]>;
const wall = (a: 'x' | 'z', at: number, u0: number, u1: number, v0: number, v1: number, holes?: Panel['holes'], skin: Panel['skin'] = 'fuera'): Panel => ({ a, at, t: 1, u0, u1, v0, v1, holes, skin }), slab = (at: number, u0: number, u1: number, v0: number, v1: number, holes?: Panel['holes'], skin: Panel['skin'] = 'losa', t = 1): Panel => ({ a: 'y', at, t, u0, u1, v0, v1, holes, skin });
export const T_PANELS: Panel[] = [
  // --- Muros de fuera ---
  wall('z', F, -X, X, B, TL.foyer + 1, [D.front]), ...[-1, 1].map((s) => wall('x', s * X, M, F, B, TL.foyer + 1)), ...[-1, 1].map((s) => wall('x', s * W, K, M, B, TL.wing + 1)), wall('z', M, -W, -X, B, TL.wing + 1), wall('z', M, X, W, B, TL.wing + 1), wall('z', K, -W, W, B, TL.tower + 1),
  // --- Muros de dentro ---
  wall('z', M, -X, X, B, TL.house + 1, [D.hall, D.gallery, D.drain], 'dentro'), wall('z', P, -X, X, B, TL.tower + 1, [D.mouth, D.under], 'dentro'),
  wall('x', -X, P, M, B, TL.house + 1, [D.west, D.sewing, D.cellar], 'dentro'), wall('x', X, P, M, B, TL.house + 1, [D.east], 'dentro'),
  wall('x', -X, K, P, B, TL.tower + 1, [D.stage, D.loft], 'dentro'), wall('x', X, K, P, B, TL.tower + 1, [D.secret], 'dentro'),
  wall('z', 2, -W, -X, B, TL.wing, [D.wings, D.upper], 'dentro'), wall('x', -22, 2, M, 0, TL.box - 0.6, [D.down], 'dentro'), wall('z', -6.5, X, W, 0, TL.wing, [D.studio], 'dentro'),
  wall('x', 5, K, -18, TL.pit, 0.4, [D.clock], 'dentro'), wall('z', -18, 5, X, TL.pit, 0.4, undefined, 'dentro'),
  // Anejos del sótano: el cuartito de los hilos y el desagüe
  wall('x', 23, -20.5, -10.5, B, -3.6, undefined, 'dentro'), wall('z', -20.5, X, 23, B, -3.6, undefined, 'dentro'), wall('z', -10.5, X, 23, B, -3.6, undefined, 'dentro'), wall('x', 1.6, M, 27, B, -3.6, undefined, 'dentro'), wall('x', 9.8, M, 27, B, -3.6, undefined, 'dentro'), wall('z', 27, 1.6, 9.8, B, -3.6, undefined, 'dentro'),
  // --- Suelos ---
  slab(0, -X, X, M, F), slab(0, -X, X, P, M, undefined, 'tarima'), slab(TL.stage, -X, X, K, P, [HOLES.hatch], 'tarima', 0.8), slab(0, -W, -X, K, M, [HOLES.down], 'tarima'), slab(0, X, W, K, M, undefined, 'tarima'),
  slab(TL.pit, -X, X, K, M, undefined, 'cripta'), slab(TL.pit, -W, -X, 2, M, undefined, 'cripta'), slab(TL.pit, X, 23, -20.5, -10.5, undefined, 'cripta'), slab(TL.pit, 1.6, 9.8, M, 27, undefined, 'cripta'), slab(-3.6, X, 23, -20.5, -10.5, undefined, 'cripta'), slab(-3.6, 1.6, 9.8, M, 27, undefined, 'cripta'),
  slab(TL.box, -13, 13, M, 21.8, undefined, 'tarima', 0.6), slab(TL.box, -X, -10.6, P + 2, M, undefined, 'tarima', 0.6), slab(TL.box, 10.6, X, P + 2, M, undefined, 'tarima', 0.6), slab(TL.box, -10.6, 10.6, 13.6, M, undefined, 'tarima', 0.6), slab(TL.box, -W, -X, K, M, [HOLES.up, HOLES.trap0, HOLES.trap1], 'tarima', 0.6),
  // --- Techos ---
  slab(TL.foyer, -X, X, M, F), slab(TL.house, -X, X, P, M), slab(TL.tower, -X, X, K, P), slab(TL.wing, -W, -X, K, M), slab(TL.wing, X, W, K, M),
  // --- Terraza ---
  slab(0, -W - 4, -W, K - 4, M + 4, undefined, 'losa', 1.4), slab(0, W, W + 4, K - 4, M + 4, undefined, 'losa', 1.4), slab(0, -W, W, K - 4, K, undefined, 'losa', 1.4), slab(0, -W, -X, M, M + 4, undefined, 'losa', 1.4), slab(0, X, W, M, M + 4, undefined, 'losa', 1.4), slab(0, -X - 4, -X, M + 4, F + 5, undefined, 'losa', 1.4), slab(0, X, X + 4, M + 4, F + 5, undefined, 'losa', 1.4), slab(0, -X, X, F, F + 5, undefined, 'losa', 1.4),
];
/** Escaleras rectas: x, ancho, z0, y0, z1, y1. */
export const T_STAIRS: [number, number, number, number, number, number][] = [[-11, 4, 28.8, 0, 21.6, TL.box], [11, 4, 28.8, 0, 21.6, TL.box], [-25.2, 3.8, 13.4, 0, 3.6, TL.pit], [-26.4, 3.4, -0.8, 0, -8.8, TL.box], [0, 10, -3, 0, -5.6, TL.stage], [-17.2, 3.2, -14.4, 0, -16.6, TL.stage]];
/** Rellano de la puerta del escenario, en bastidores. */
export const LANDING = [-18.8, -15.5, -20.4, -16.6] as const;
/** Vigas de los telares: x, y (cara que se pisa), z, ancho, fondo. */
export const BEAMS: [number, number, number, number, number][] = [[-12.6, 6, -24.9, 3.8, 4.6], [-2.2, 10.8, -25.6, 6.4, 2.8], [6.4, 12.8, -24.4, 4.8, 3], [12.6, 17.2, -11.4, 2.8, 5], [5.6, 18.6, -9, 5.4, 3], [-2.4, 19.8, -9, 5, 3], [-10.4, TL.comb, -15.4, 7.6, 9], [-1, 21.6, -17.6, 3, 3], [6.6, 21.8, -20.6, 3, 3], [12.4, TL.comb, -24.4, 3.6, 3.6]];
/** Centro de la pelea sobre las tablas. */
export const BOARDS = { x: 0, y: TL.stage, z: -17, r: 10.3 } as const;
/** Butacas: filas (z), altura de la grada y ocupantes. */
export const ROWS = [1.6, 4.4, 7.2, 10, 12.8] as const;

// --- La obra ---
export type SetId = 'bosque' | 'mar' | 'luna';
export interface ActDef { n: number; id: string; set: SetId; name: string; line: string; needs: string; opens: string; door: string }
/** Los tres actos. Cada uno abre un trozo de teatro; la cuerda que hay dentro trae el decorado siguiente. */
export const ACTS: ActDef[] = [
  { n: 1, id: 'acto1', set: 'bosque', name: 'Acto I · El bosque que no crecía', line: 'Un niño miró hacia arriba, y los árboles dejaron de crecer', needs: 'acto1_listo', opens: 'bastidores', door: 'La puerta de bastidores' },
  { n: 2, id: 'acto2', set: 'mar', name: 'Acto II · El mar de tela', line: 'Quiso huir en barco, pero alguien había pintado el mar', needs: 'acto2_listo', opens: 'escotillon', door: 'El escotillón del escenario' },
  { n: 3, id: 'acto3', set: 'luna', name: 'Acto III · La luna colgada', line: 'Subió a pedirle cuentas a la luna. La luna parpadeó', needs: 'acto3_listo', opens: 'telares', door: 'La puerta de los telares' },
];
/** Las cuerdas de la tramoya: dónde están y qué hacen. */
export const ROPES = { mar: { name: 'Cuerda del mar', needs: 'arena:acto1', at: [-25.6, TL.box, 15.4], yaw: PI }, luna: { name: 'Cuerda de la luna', needs: 'arena:acto2', at: [10.6, TL.pit, 15.6], yaw: PI }, final: { name: 'La última cuerda', needs: 'arena:acto3', at: [-12.9, TL.comb, -15.4], yaw: PI / 2 } } as const;
const at = fromTheater, YAW = H0.yaw;
const flat = (id: string, set: SetId, kind: LiftDef['kind'], x: number, top: number, z: number, w: number, h: number, d: number, q: Partial<LiftDef> = {}): LiftDef => ({ id, kind, ...at(x, TL.stage + top, z), w, h, d, yaw: YAW, flag: '', set, ...q });
/** Decorados que bajan con su acto, contrapesos y noria. */
export const T_LIFTS: LiftDef[] = [
  ...([[-6.8, -21.4], [5.6, -22.8], [7.4, -13], [-5.4, -11.6]] as const).map(([x, z], i) => flat('arbol' + i, 'bosque', 'arbol', x, 6.2, z, 2.4, 6.2, 0.5)), flat('tronco0', 'bosque', 'tronco', 0.4, 1.5, -24, 4, 1.5, 1.8), flat('tronco1', 'bosque', 'tronco', -8, 1.3, -16.4, 2, 1.3, 3.6),
  ...([[-20.6, 5], [-14.6, -5]] as const).map(([z, dx], i) => flat('ola' + i, 'mar', 'ola', -dx * 0.6, 1.1, z, 7.4, 1.1, 0.6, { ride: { to: at(dx * 0.6, TL.stage + 1.1, z), every: 7 + i, rest: 0.05 } })), flat('barco', 'mar', 'barco', -5.6, 1.9, -24, 4.6, 0.6, 2.2, { ride: { to: at(5.6, TL.stage + 1.9, -24), every: 9, rest: 0.12 } }), flat('escollo', 'mar', 'escollo', 7.6, 2.3, -12.6, 3, 2.3, 3),
  ...[-1, 1].map((s, i) => flat('torre' + i, 'luna', 'torrecilla', s * 7.3, 3.2, -21.6, 3.2, 3.2, 3.2)), flat('luna', 'luna', 'luna', 0, 5.8, -23.4, 3.6, 0.4, 2.2, { ride: { to: at(0, TL.stage + 4.4, -23.4), every: 8, rest: 0.1 } }),
  { id: 'contrapeso0', kind: 'contrapeso', ...at(-8, 6, -25.6), w: 3, h: 0.4, d: 3, yaw: YAW, flag: 'gate:telares', ride: { to: at(-8, 10.8, -25.6), every: 9, rest: 0.2 } }, { id: 'contrapeso1', kind: 'contrapeso', ...at(-7.4, 19.8, -8.8), w: 3, h: 0.4, d: 3, yaw: YAW, flag: 'gate:telares', ride: { to: at(-7.4, TL.comb, -8.8), every: 8, rest: 0.22 } },
  ...[0, 1, 2, 3].map((i): LiftDef => ({ id: 'noria' + i, kind: 'noria', ...at(12.4, 14.6, -18.2), w: 3.2, h: 0.35, d: 3, yaw: YAW, flag: 'gate:telares', orbit: { r: 3.4, a: i * PI / 2, every: 15, ax: 1, az: 0 } })),
  { id: 'tiovivo', kind: 'tiovivo', x: 706, y: 0, z: 68, w: 11.6, h: 0.8, d: 11.6, round: true, yaw: 0, flag: 'feria_viva', spin: 0.35 },
];

/** Trozos del cartel de la última función. */
export const POSTER: Record<string, { name: string; where: string; text: string }> = {
  c1: { name: 'La esquina de arriba', where: 'bajo el arco de la avenida', text: '«ÚNICA FUNCIÓN». Debajo, a lápiz: «ojalá».' },
  c2: { name: 'La cara del niño', where: 'entre los carromatos', text: 'Un niño de madera mira hacia arriba. Le han raspado los ojos.' },
  c3: { name: 'La lista del reparto', where: 'en la feria, junto al tiovivo', text: '«El niño: … El bosque: … El mar: … La luna: ella misma».' },
  c4: { name: 'El sello del Conde', where: 'en lo alto de la carpa', text: '«Palco reservado». Y una gota de cera con un murciélago muy pequeño.' },
  c5: { name: 'El nombre del autor', where: 'en el jardín de los setos', text: '«Texto, voces e hilos: el Titiritero». La firma tiembla.' },
};
export const T_TEXT = {
  butaca: 'Butacas de terciopelo, todas ocupadas. Son marionetas. Cuando no las miras, se oye crujir la madera.',
  programa: 'Programa de mano: «El niño que miró arriba. Obra en tres actos y un final. El final no está escrito: el protagonista no ha querido aprendérselo».',
  espejo: 'Un espejo de camerino con todas las bombillas fundidas menos una. Al borde, con carmín: «Hoy tampoco».',
  concha: 'La concha del apuntador. Hay un tubo de latón que baja a alguna parte, y al otro lado alguien respira.',
  utileria: 'Cajas de atrezo: espadas de cartón, una corona, nieve de papel. Varias cajas de regalo no están en el inventario.',
  taller: 'Un banco de carpintero. Una mano de madera a medio tallar. Un cuaderno: «Le he puesto ojos demasiado grandes. Dice el Conde que es para que lo vea todo. Me ha parecido una buena idea».',
  peine: 'Desde aquí arriba se ve el truco: cada decorado cuelga de una cuerda. Todas bajan al escenario. Todas menos una, que sube.',
  palco: 'Palco del Conde. Hay una manta doblada, unos gemelos de teatro y dos entradas sin usar.',
  desague: 'Una rendija por la que sube olor a barro y a rana. Alguien pequeño y blando podría colarse.',
} as const;

// --- La avenida ---
export const AP = { gate: [566, 82], arch: [612, 78], bend: [662, 46], square: [792, 4], fair: [706, 68], tent: [676, 84], wagons: [704, -50], hedge: [776, -68], look: [752, 78], rink: [640, 30] } satisfies Record<string, P2>;
export const AVENUE: P2[] = [[566, 82], [600, 81], [632, 69], [662, 46], [700, 20], [742, 6], [784, 4], [812, 4]];
const ROADS: P2[][] = [AVENUE, [[688, 28], [697, 46], [702, 58]], [[702, 60], [690, 74], [682, 80]], [[716, 15], [712, -18], [706, -40]], [[764, 5], [772, -30], [776, -56]]], pathDist = distTo(ROADS);
export const FAIR = {
  zones: [
    { name: 'Sótano de utilería', x: H0.x, z: H0.z, r: 32, below: H0.y - 1 }, { name: 'Los telares', x: at(0, 0, -17).x, z: H0.z, r: 15, y: H0.y + 9.4 }, { name: 'Gran Teatro de Marionetas', x: H0.x, z: H0.z, r: 44 },
    { name: 'La feria parada', x: 698, z: 72, r: 32 }, { name: 'Los carromatos', x: AP.wagons[0], z: AP.wagons[1], r: 24 }, { name: 'Jardín de los setos', x: AP.hedge[0], z: AP.hedge[1], r: 22 }, { name: 'Avenida de los Carteles', x: 640, z: 60, r: 70 },
  ] as Zone[],
};
/** Dónde está dentro del teatro, para la luz, la música y lo que se dibuja. */
export type Room = 'vestibulo' | 'patio' | 'escenario' | 'telares' | 'bastidores' | 'ensayo' | 'sotano';
export function roomAt(p: V3): Room | null {
  const q = toTheater(p), y = p.y - H0.y, ax = Math.abs(q.x); if (y < B - 1 || y > TL.tower + 1 || q.z < K - 0.4 || q.z > F + 0.4 || ax > W + 0.4) return null; if (y < -0.9) return 'sotano';
  if (q.z > M) return ax < X + 0.4 && y < TL.foyer ? 'vestibulo' : null; if (ax > X) return y > TL.wing ? null : q.x < 0 ? 'bastidores' : 'ensayo'; return q.z < P ? (y > 8.6 ? 'telares' : 'escenario') : y < TL.house ? 'patio' : null;
}

/** Coloca muros, suelos, objetos y enemigos del teatro. */
function house(o: Parts, height: (x: number, z: number) => number): void {
  const { build, post, foe } = placer(height, o), { solids, props, tables, npcs, arenas } = o; build('theater', H0.x, H0.z, YAW, { y: H0.y });
  const put = (kind: PropDef['kind'], id: string, x: number, y: number, z: number, q: Partial<PropDef> = {}) => { props.push({ kind, id, ...at(x, y, z), ...q, yaw: YAW + (q.yaw ?? 0) }); }, loot = (id: string, x: number, y: number, z: number, yaw: number, q: Partial<PropDef>) => { put('chest', id, x, y, z, { ...q, yaw }); const p = at(x, y, z); post(p.x, p.y, p.z, 0.55, 0.8); };
  const guard = (type: Spawn['type'], x: number, y: number, z: number, q: Partial<Spawn> = {}) => { const p = at(x, y + 0.05, z); foe(type, p.x, p.z, { y: p.y, ...q }); }, block = (x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => { solids.push({ ...at(x, y + h / 2, z), w, h, d, yaw: YAW + yaw, kind: 'stone' }); };
  for (const p of T_PANELS) for (const r of pieces(p)) { const q = boxOf(p, r); solids.push({ ...at(q.x, q.y, q.z), w: q.w, h: q.h, d: q.d, yaw: YAW, kind: 'stone' }); }
  for (const [x, w, z0, y0, z1, y1] of T_STAIRS) { const s = Math.sign(z1 - z0); solids.push({ ...at(x, (y0 + y1) / 2 - 0.2, (z0 + z1) / 2), w, h: 0.4, d: Math.hypot(z1 - z0, y1 - y0) + 0.2, yaw: YAW, pitch: -Math.atan2((y1 - y0) * s, Math.abs(z1 - z0)), kind: 'stone' }); }
  for (const [x, y, z, w, d] of BEAMS) block(x, y - 0.4, z, w, 0.4, d);
  { const [a, b, c, d] = LANDING; block((a + b) / 2, 0, (c + d) / 2, b - a, TL.stage, d - c); }
  o.lifts.push(...T_LIFTS.filter((l) => l.kind !== 'tiovivo'));
  // Barandas de los palcos, del rellano y de los huecos; butacas
  for (const s of [-1, 1]) { block(s * 10.7, TL.box, 4.8, 0.22, 1, 17.6); } block(0, TL.box, 21.7, 17.6, 1, 0.22); block(0, TL.box, 13.7, 21.2, 1, 0.22); block(-23.1, 0, 8.4, 0.2, 1, 10); block(-24.5, TL.box, -5.2, 0.2, 1, 8.4); block(-26.4, TL.box, -0.9, 3.6, 1, 0.2);
  for (const z of ROWS) for (const s of [-1, 1]) block(s * 5.6, 0, z, 6.8, 1, 0.9);
  // --- Puertas de la historia ---
  const door = (id: string, x: number, y: number, z: number, r: number, h: number, yaw = 0) => put('stagedoor', id, x, y, z, { r, h, yaw });
  door('teatro', 0, 0, F, 2.6, 6.2); door('bastidores', -19.3, 0, 2, 1.7, 4.2); put('stagedoor', 'bambalinas', -X, TL.stage, -18.5, { r: 1.7, h: 4.4, yaw: PI / 2, group: 'bastidores' }); put('stagedoor', 'costura', -X, TL.box, 10.1, { r: 1.5, h: 3.6, yaw: PI / 2, group: 'bastidores' }); door('escotillon', 0, TL.stage, -17, 2, 0.6); door('utileria', -22, 0, 15.2, 1.6, 4, PI / 2); door('telares', -X, TL.box, -25, 1.6, 3.8, PI / 2);
  for (const [i, h] of [HOLES.trap0, HOLES.trap1].entries()) put('trapdoor', 'camerino' + i, (h[0] + h[1]) / 2, TL.box, (h[2] + h[3]) / 2, { r: 1.3, v: i * 2.6 });
  for (const [id, r] of Object.entries(ROPES)) put('tramoya', id, r.at[0], r.at[1], r.at[2], { yaw: r.yaw, name: r.name, r: 2.6, needs: r.needs });
  for (const [i, [x, y, z]] of ([[-21.6, 5.3, -14], [-25.6, 12, -20], [-3, -1.2, -8], [6, -1.2, 5], [-8, -1.2, 12]] as const).entries()) put('spot', 'foco' + i, x, y, z);
  for (const [i, [x, y, z, h]] of ([[-3.4, 26, -26.5, 14.4], [4, 26, -10.1, 6.6], [2, 26, -13.4, 5]] as const).entries()) put('rope', 'cuerda' + i, x, y, z, { h });
  // --- Habilidades: el taller, el foso del reloj, el desagüe y el telón viejo ---
  put('cerrojo', 'taller-titere', 22, 0, -6.5, { r: 1.6, h: 4 }); loot('taller-titere', 26.4, 0, -25, 2.6, { gives: 'heart', coins: 160 }); put('inspect', 'titi-taller', 18.4, 0, -24.8, { name: 'Banco de trabajo', r: 2.6, text: T_TEXT.taller });
  put('tictac', 'foso-teatro', 5, TL.pit, -22, { r: 1.6, h: 4, yaw: PI / 2 }); loot('foso-teatro', 12.6, TL.pit, -25.4, -0.6, { gives: 'mana', coins: 120 });
  put('crack', 'desague-teatro', 5.7, TL.pit, M, { r: 1.3, h: 2.4 }); loot('desague-teatro', 5.7, TL.pit, 25, PI, { gives: 'mana', coins: 90 }); put('inspect', 'titi-desague', 8.6, TL.pit, 16.8, { name: 'Rendija en la pared', r: 2, text: T_TEXT.desague });
  put('amulet', 'hilos', 19.6, TL.pit, -15.4);
  // --- Tesoros ---
  loot('guardarropia', -17, 0, 16, PI, { coins: 60 }); loot('camerinos', -17, TL.box, 0, PI, { gives: 'heart', coins: 70, lock: 'camp:w3' }); loot('palco', 13, TL.box, 15.6, PI, { gives: 'mana', coins: 80 }); put('gem', 'telares', 12.4, TL.comb, -24.4); put('score', 'teatro', 13, TL.box, -1.6); loot('utileria', -12.6, TL.pit, -25.4, 0.7, { gives: 'heart', coins: 90, lock: 'camp:w4' }); loot('ensayo', 27, 0, 15.4, -2.4, { gives: 'heart', coins: 110, lock: 'arena:ensayo' });
  // --- Para mirar ---
  put('inspect', 'titi-programa', -6.4, 0, 28.4, { name: 'Programas de mano', r: 2.2, text: T_TEXT.programa }); put('inspect', 'titi-butaca', 0, 0, 8.4, { name: 'Público', r: 2.2, text: T_TEXT.butaca }); put('inspect', 'titi-concha', 0, 0, -2.2, { name: 'Concha del apuntador', r: 1.6, text: T_TEXT.concha }); put('inspect', 'titi-espejo', -27.2, TL.box, -14, { name: 'Espejo de camerino', r: 2.4, text: T_TEXT.espejo }); put('inspect', 'titi-cajas', -4, TL.pit, 2, { name: 'Cajas de atrezo', r: 2.6, text: T_TEXT.utileria }); put('inspect', 'titi-peine', -8, TL.comb, -12, { name: 'El peine', r: 2, text: T_TEXT.peine }); put('inspect', 'titi-palco', 13.4, TL.box, 6, { name: 'Palco del Conde', r: 2.2, text: T_TEXT.palco });
  { const p = at(6.4, 0, 25); tables.push({ name: 'Vestíbulo del teatro', ...p, yaw: YAW + 0.7 }); const q = at(-18.4, TL.box, 8); tables.push({ name: 'Camerinos', ...q, yaw: YAW + 1.8 }); }
  // --- Muebles que cortan el paso ---
  block(0, 0.6, -5.1, 1.6, 1.6, 0.9);
  for (const [x, y, z, w, h, d] of [[-7.4, 0, 28.6, 3, 1.1, 1.2], [-9, TL.pit, -23, 3, 2.4, 2], [-11, TL.pit, -12, 2.4, 2.4, 3], [9, TL.pit, -9, 3.4, 2, 2.4], [-10, TL.pit, 2, 3, 2.6, 3], [10, TL.pit, 5, 2.6, 2.6, 2.6], [1.6, TL.pit, 10, 2.4, 1.5, 2.4], [-6.4, TL.pit, 14, 3, 1.5, 2], [-20, 0, -24.6, 5, 5, 0.8], [-20, 0, -8, 5, 5, 0.8], [18.4, 0, -26, 3.4, 1, 1.2], [18, 0, 16.6, 3.4, 1.2, 1]] as const) block(x, y, z, w, h, d);
  // --- Enemigos ---
  guard('mascara', 5, 3.4, 23); guard('marioneta', -4, 0, 21);
  guard('marioneta', -22, 0, -5, { camp: 'w2' }); guard('marioneta', -19, 0, -13, { camp: 'w2' }); guard('payaso', -23, 0, -21, { camp: 'w2' });
  guard('sombra', -21, TL.box, -24, { camp: 'w3' }); guard('payaso', -20, TL.box, -4, { camp: 'w3' }); guard('mascara', -22, TL.box + 2, -16, { camp: 'w3' }); guard('marioneta', -25, TL.box, 8, { camp: 'w3' });
  guard('payaso', -5, TL.pit, -24, { camp: 'w4' }); guard('payaso', 3, TL.pit, -10, { camp: 'w4' }); guard('sombra', 0, TL.pit, 2, { camp: 'w4' }); guard('payaso', -9, TL.pit, 8, { camp: 'w4' }); guard('mascara', 7, TL.pit + 3, 11, { camp: 'w4' }); guard('marioneta', 10, TL.pit, 12, { camp: 'w4' });
  guard('marioneta', -9, TL.comb, -13);
  // --- Los actos, la sala de ensayo y el final ---
  const act = (i: number, waves: ArenaDef['waves']) => { const a = ACTS[i], p = at(BOARDS.x, BOARDS.y, BOARDS.z); arenas.push({ id: a.id, name: a.name, x: p.x, y: p.y, z: p.z, r: BOARDS.r, needs: a.needs, enter: 7.6, sub: a.line, waves }); };
  // Las oleadas van en ejes del mundo: x hacia el fondo, z a los lados
  act(0, [[{ type: 'marioneta', x: 4, z: -5 }, { type: 'marioneta', x: 4, z: 5 }], [{ type: 'marioneta', x: 5, z: 0 }, { type: 'marioneta', x: -2, z: 6 }, { type: 'mascara', x: 3, z: -4, y: 4 }], [{ type: 'marioneta', x: 5, z: -4 }, { type: 'marioneta', x: 5, z: 4 }, { type: 'payaso', x: -3, z: -5 }, { type: 'mascara', x: 5, z: 0, y: 4.4 }]]);
  act(1, [[{ type: 'sombra', x: 4, z: 0 }], [{ type: 'mascara', x: 4, z: -5, y: 4 }, { type: 'mascara', x: 4, z: 5, y: 4 }, { type: 'marioneta', x: 0, z: 6 }, { type: 'marioneta', x: 0, z: -6 }], [{ type: 'sombra', x: 5, z: -3 }, { type: 'sombra', x: 5, z: 3 }, { type: 'payaso', x: -3, z: 5 }]]);
  act(2, [[{ type: 'payaso', x: 4, z: -4 }, { type: 'payaso', x: 4, z: 4 }, { type: 'payaso', x: -4, z: 0 }], [{ type: 'sombra', x: 4, z: 0 }, { type: 'mascara', x: 3, z: -6, y: 4 }, { type: 'mascara', x: 3, z: 6, y: 4 }, { type: 'marioneta', x: 5, z: 4 }], [{ type: 'marioneta', x: 4, z: 0, elite: true }, { type: 'sombra', x: 5, z: -5 }, { type: 'mascara', x: 4, z: 5, y: 4.4 }]]);
  { const p = at(22, 0, 6.4); arenas.push({ id: 'ensayo', name: 'Sala de ensayo', x: p.x, y: p.y, z: p.z, r: 6.2, enter: 3.6, waves: [[{ type: 'marioneta', x: -3, z: 2 }, { type: 'marioneta', x: 3, z: -2 }], [{ type: 'payaso', x: -3, z: -2 }, { type: 'mascara', x: 2, z: 2, y: 3 }, { type: 'sombra', x: 3, z: 0 }], [{ type: 'payaso', x: -3, z: 2 }, { type: 'payaso', x: 3, z: 2 }, { type: 'mascara', x: 0, z: -3, y: 3.4 }, { type: 'marioneta', x: 3, z: -2 }]] }); }
  { const p = at(BOARDS.x, BOARDS.y, BOARDS.z); arenas.push({ id: 'titere', name: 'Final · El Protagonista', x: p.x, y: p.y, z: p.z, r: BOARDS.r, needs: 'titere_listo', enter: 8.4, boss: 'Nadie le ha dicho que la función ha terminado', waves: [[{ type: 'titere', x: 5.6, z: 0, y: 0, elite: true }]] }); }
  { const p = at(0, TL.stage, -11.4); npcs.push({ id: 'titiritero', name: 'Titiritero', look: 'titiritero', ...p, yaw: YAW, voice: 'puppeteer' }); }
}

/** Terreno propio: una avenida que baja del castillo hasta la plaza del teatro, entre montañas. */
function own(x: number, z: number): number {
  const base = lerp(KEEP.y - 0.35, H0.y - 0.35, smooth(clamp((x - 590) / 165, 0, 1))); let h = base + (fbm(x / 46 + 9, z / 46) - 0.42) * 12 + (noise(x / 9, z / 9) - 0.5) * 0.8;
  h = lerp(h, base, smooth(clamp(1.35 - pathDist(x, z) / 13, 0, 1)) * 0.92); const e = Math.max(Math.abs(x - CX), Math.abs(z) * 1.55 + 4) + (noise(x / 18 + 5, z / 18) - 0.5) * 11; h += ridge(x, z, e) * (1 - smooth(clamp((9.5 - pathDist(x, z)) / 3.6, 0, 1)));
  for (const [[a, b], r, s, y] of [[AP.fair, 13, 10, base], [AP.tent, 10, 8, base], [AP.wagons, 14, 10, base], [AP.hedge, 14, 10, base], [AP.look, 7, 9, base + 3], [AP.rink, 9, 9, base]] as const) h = lerp(h, y, disc(x, z, a, b, r, s));
  // La plaza y el hueco bajo el teatro (alas y vestíbulo por separado)
  h = lerp(h, H0.y - 0.35, rect(x, z, 834, 4, 104, 78, 12)); const deep = Math.max(rect(x, z, H0.x - (K + M) / 2, H0.z, M - K, W * 2, 1.6), rect(x, z, H0.x - (M + F) / 2 + 1, H0.z, F - M, X * 2, 1.6)); return lerp(h, H0.y + B - 0.4, deep);
}

export function theaterRegion(o: Parts, valle: { terrain(x: number, z: number): number }): Region {
  // En el borde manda el terreno del valle: las dos mallas coinciden.
  const { node, height } = bakeHeights(CX, 0, (x, z) => { const w = smooth(clamp((x - WEST) / 22, 0, 1)); return w < 1 ? lerp(valle.terrain(x, z), own(x, z), w) : own(x, z); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), av = distTo([AVENUE])(x, z), path = smooth(clamp(((av < 6 ? 3.4 : 2.4) + (n - 0.5) * 1.6 - pathDist(x, z)) / 1.1, 0, 1)), stone = Math.max(rect(x, z, 834, 4, 90, 66, 3), disc(x, z, ...AP.fair, 9 + n, 2) * 0.8);
    const bare = Math.max(disc(x, z, ...AP.wagons, 12, 5) * (0.6 + n * 0.4), disc(x, z, ...AP.tent, 10, 4) * 0.8, disc(x, z, ...AP.rink, 8, 3) * 0.7); return { path: Math.max(path, bare * 0.8 * (1 - stone)), stone, forest: 0, grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (0.6 + n * 0.55), 0, 1) };
  };
  const { local, wall: solid, build, prop, post, chest, bounce, table, npc, foe, vault, tower } = placer(height, o), { props, trees, solids } = o; house(o, height);

  // --- El paso del castillo y el arco de la avenida ---
  { const [x, z] = AP.gate, y = KEEP.y - 0.35, b = build('coachgate', x, z, PI / 2, { y }); for (const s of [-1, 1]) solid(b, s * 6.6, -1, 0, 3, 11, 3); solid(b, 0, 8, 0, 14, 2, 3); props.push({ kind: 'stagedoor', id: 'cochera', x, y, z, yaw: PI / 2, r: 5.2, h: 8 }); }
  { const b = build('showarch', ...AP.arch, 1.2); for (const s of [-1, 1]) solid(b, s * 5.4, -1, 0, 1.2, 9, 1.2); } table('Avenida de los Carteles', 622, 66, 0.6); prop('cartel', 'c1', 606, 73); chest('avenida', 628, 86, 2.4, { coins: 60 });
  // Columnas de carteles y farolas a los lados de la avenida
  for (const [i, [x, z]] of ([[640, 72], [654, 45], [678, 42], [694, 15], [718, 22], [738, -2], [760, 13], [780, -5]] as P2[]).entries()) { build('postercolumn', x, z, i * 1.3); post(x, height(x, z), z, 0.9, 4.2, false); }
  for (const [x, z] of [[596, 76], [620, 78], [647, 63], [668, 33], [688, 33], [706, 10], [728, 15], [750, -1], [770, 10], [786, -9], [786, 17], [804, -14], [804, 22]] as P2[]) { build('fairlamp', x, z); post(x, height(x, z) - 0.1, z, 0.16, 4); }

  // --- La plaza ---
  { const b = build('ticketbooth', 800, 19, -2.2); solid(b, 0, 0, -0.6, 3.2, 4, 2.2); npc('pizpireta', 'Pizpireta, la taquillera', 'pizpireta', local(b, 0, 0, 1.5).x, local(b, 0, 0, 1.5).z, -2.2, 'fairy'); } table('Plaza del teatro', 796, -14, 1.1); { build('showfountain', 784, -26, 0); post(784, height(784, -26), -26, 2.6, 1, false); }

  // --- La feria parada: tiovivo, carpa y casetas ---
  { const [x, z] = AP.fair, y = height(x, z), b = build('carousel', x, z, 0, { y }), L = T_LIFTS.find((l) => l.id === 'tiovivo')!; o.lifts.push({ ...L, y: y + 0.8 }); post(x, y, z, 0.8, 7, false); solids.push({ x, y: y + 6.7, z, w: 1, h: 0.4, d: 1, kind: 'stone' }); void b; prop('cartel', 'c3', x - 9, z - 6); props.push({ kind: 'tramoya', id: 'feria', x: x + 9.4, y: height(x + 9.4, z - 3), z: z - 3, yaw: -PI / 2, name: 'Palanca del tiovivo', r: 2.6 }); }
  { const [x, z] = AP.tent, y = height(x, z), b = build('bigtent', x, z, 0.5, { y }); solids.push({ x, y: y + 2.4, z, w: 10, h: 4.8, d: 10, yaw: 0.5, kind: 'stone' }); void b; post(x, y + 4, z, 2.6, 3.6, false); bounce('carpa', x + 9.4, z - 3, 31); prop('gem', 'carpa', x, z, { y: y + 7.7 }); prop('cartel', 'c4', x - 3.6, z + 2.6, { y: y + 4.85 }); }
  for (const [x, z, a, c] of [[694, 92, 2.9, '#7a1c33'], [712, 90, 3.3, '#c5a059'], [722, 80, 4.1, '#3a5a78']] as const) solid(build('fairstall', x, z, a, { color: c }), 0, 0, 0, 3.4, 3.2, 1.8); chest('feria', 716, 92, 3.2, { gives: 'heart', coins: 60, lock: 'camp:w1' });

  // --- Los carromatos de la compañía ---
  for (const [x, z, a, c] of [[692, -52, 0.9, '#8a2a3e'], [706, -62, 0.1, '#3a5a78'], [718, -50, -1.1, '#5a7a4a']] as const) solid(build('wagon', x, z, a, { color: c }), 0, 0.4, 0, 3, 3.6, 5.6); build('bonfire', 705, -48); post(705, height(705, -48), -48, 0.9, 0.7); chest('carromatos', 712, -58, 3.4, { gives: 'heart', coins: 70, lock: 'camp:w0' }); prop('cartel', 'c2', 697, -57); table('Los carromatos', 710, -40, 2.2);

  // --- Jardín de los setos, mirador y casetas con cerradura ---
  { const [x, z] = AP.hedge; for (const [a, r, n] of [[0, 11, 9], [0.5, 6, 5]] as const) for (let i = 0; i < n; i++) { const q = a + (i + 0.5) / n * PI * 2; if (r > 8 && Math.abs(q - 0.35) < 0.3) continue; const px = x + Math.sin(q) * r, pz = z + Math.cos(q) * r; solid(build('topiary', px, pz, q, { len: r > 8 ? 6.6 : 5 }), 0, -0.4, 0, r > 8 ? 6.6 : 5, 3, 1); } prop('cartel', 'c5', x + 1.4, z - 1); chest('setos', x - 1.6, z + 1, 1, { gives: 'mana', coins: 50 }); }
  build('watchruin', ...AP.look, 0.6, { h: 14 }); post(AP.look[0], height(...AP.look) - 2, AP.look[1], 4.2, 16, false); prop('mana', 'mirador', AP.look[0], AP.look[1], { y: height(...AP.look) + 14 }); bounce('mirador', AP.look[0] - 9, AP.look[1] - 5, 41);
  tower('teatro', 640, 30, 1.1, 14, { gives: 'heart', coins: 80 }); vault('atrezo', 740, -30, 0.5, 'rust', { gives: 'mana', coins: 70 }); vault('candilejas', 668, 64, 2.6, 'volt', { coins: 120 }); vault('bambalina', 736, 48, -2.6, 'thornlock', { gives: 'heart', coins: 60 });

  // --- Enemigos ---
  foe('marioneta', 632, 76); foe('marioneta', 664, 40); foe('payaso', 676, 27); foe('mascara', 700, 12, { y: height(700, 12) + 3 }); foe('marioneta', 736, 12); foe('sombra', 762, -2); foe('mascara', 776, 12, { y: height(776, 12) + 3 });
  foe('marioneta', 698, -48, { camp: 'w0' }); foe('marioneta', 712, -52, { camp: 'w0' }); foe('payaso', 703, -58, { camp: 'w0' }); foe('sombra', 705, -44, { camp: 'w0' });
  foe('payaso', 700, 82, { camp: 'w1' }); foe('payaso', 712, 84, { camp: 'w1' }); foe('mascara', 706, 56, { y: height(706, 56) + 3, camp: 'w1' }); foe('marioneta', 694, 66, { camp: 'w1' });
  foe('sombra', 770, -58); foe('payaso', 782, -62); foe('marioneta', 746, 66);

  // --- Árboles: pelados y otoñales, y pinos en las laderas ---
  const mine = <T extends { x: number; z: number }>(l: T[]) => l.filter((q) => q.x > WEST && Math.abs(q.z) < HALF), clear: [number, number, number][] = [[834, 4, 62], [...AP.fair, 17], [...AP.tent, 15], [...AP.wagons, 18], [...AP.hedge, 17], [...AP.look, 12], [...AP.rink, 10]]; for (const q of [...mine(props), ...mine(o.tables), ...mine(o.spawns), ...mine(o.npcs)]) clear.push([q.x, q.z, 4.5]); for (const b of mine(o.buildings)) clear.push([b.x, b.z, 6]);
  const step = 5.8; for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = WEST + (i + 0.15 + 0.7 * hash(i + 411, j + 53)) * step, z = -HALF + (j + 0.15 + 0.7 * hash(i + 37, j + 209)) * step, e = Math.max(Math.abs(x - CX), Math.abs(z) * 1.55 + 4); if (Math.max(Math.abs(x - CX), Math.abs(z)) > 187 || x < WEST + 6) continue;
    const edge = e > 150, far = Math.abs(z) > 128, r = hash(i + 640, j + 171), grove = smooth(clamp((noise(x / 22 + 61, z / 22) - 0.42) * 2.6, 0, 1)); if (r > (far ? 0.28 : edge ? 0.46 : 0.05 + 0.4 * grove) || pathDist(x, z) < 7 || !edge && !roomy(trees, x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (edge ? 1.1 : 0.75)) continue; const q = hash(i + 7, j + 447), kind: TreeKind = edge && y > 42 ? 'pine' : q < 0.42 ? 'autumn' : q < 0.74 ? 'bare' : 'cypress'; trees.push({ x, y: y - 0.1, z, s: (edge ? 0.8 : 0.9) + hash(i + 95, j + 8) * 0.6, yaw: q * 40, kind });
  }
  for (const t of mine(trees)) if (Math.max(Math.abs(t.x - CX), Math.abs(t.z) * 1.4) < 180) post(t.x, t.y - 0.5, t.z, 0.38 * t.s, 7, true, 'bark');
  return { id: 'teatro', name: 'Avenida de los Carteles', cx: CX, cz: 0, node, height, paint, water: () => -99 };
}
