// La Guarida por dentro. La casa de la bruja encoge a quien entra sin que lo
// inviten: la cocina de una cabaña se convierte en un paisaje de cincuenta metros
// y se recorre a tamaño de ratón. Muros, muebles y piezas móviles salen de aquí;
// la física y el dibujo leen las mismas medidas.
// En ejes de la casa: +x es el este, +z el hogar, y la puerta está en −z.
import { type V3 } from '../core/math.ts';
import type { ArenaDef, LiftDef, PropDef, Spawn, Zone } from '../sim/level.ts';
import { boxOf, pieces, type Panel } from './castle.ts';
import { placer, type Parts } from './terrain.ts';
import { TP } from './thorn.ts';

const PI = Math.PI;
/** Centro de la cocina. Está muy por encima del bosque: en planta coincide con la cima, y en el mapa también. */
export const LAIRHOUSE = { x: TP.cima[0], y: 300, z: TP.cima[1] } as const;
const H = LAIRHOUSE;
export const fromLair = (x: number, y: number, z: number): V3 => ({ x: H.x + x, y: H.y + y, z: H.z + z });
export const toLair = (p: V3): V3 => ({ x: p.x - H.x, y: p.y - H.y, z: p.z - H.z });
/** ¿Está dentro de la casa (y, por tanto, encogido)? */
export const shrunk = (p: { y: number }): boolean => p.y > H.y - 40;
/** Dónde está la casita por fuera: al fondo del claro. */
export const COTTAGE = { x: H.x, z: H.z + 27.4, y: 46 } as const;

export type LairRoom = 'cocina' | 'ratonera' | 'semillero' | 'botica' | 'lino';
export interface RoomBox { x0: number; x1: number; z0: number; z1: number; y: number; h: number }
/** Interior de cada estancia, sin contar los muros. */
export const ROOMS: Record<LairRoom, RoomBox> = {
  cocina: { x0: -26, x1: 26, z0: -20, z1: 20, y: 0, h: 24 }, ratonera: { x0: 27, x1: 43, z0: 5, z1: 20, y: 0, h: 6 }, semillero: { x0: 27, x1: 61, z0: -27, z1: 4, y: 0, h: 22 },
  botica: { x0: 13, x1: 53, z0: 21, z1: 51, y: 0, h: 22 }, lino: { x0: -59, x1: -27, z0: -15, z1: 15, y: 14, h: 16 },
};
/** Hueco del hogar: forma parte de la cocina. */
export const HEARTH: RoomBox = { x0: -10, x1: 10, z0: 21, z1: 31, y: 0, h: 15 };
type Q4 = [number, number, number, number];
/** Pasos entre estancias: [u0, u1, v0, v1] en el plano de su muro. */
export const HOLES = { hogar: [-10, 10, 0, 15], ratonera: [11, 13.4, 0, 2.8], sur: [33, 35.4, 0, 2.8], norte: [37, 39.4, 0, 2.8], tabla: [-14, -11.6, 0, 2.8], tiro: [23, 25.4, 0, 2.8], lino: [-1.5, 1.5, 14, 17.4] } satisfies Record<string, Q4>;
const wall = (a: 'x' | 'z', at: number, u0: number, u1: number, v0: number, v1: number, holes?: Q4[], t = 1): Panel => ({ a, at, t, u0, u1, v0, v1, holes, skin: 'dentro' }), slab = (at: number, u0: number, u1: number, v0: number, v1: number): Panel => ({ a: 'y', at, t: 1, u0, u1, v0, v1, skin: 'tarima' });
const D = HOLES;
export const L_PANELS: Panel[] = [
  // Cocina y hogar
  wall('z', -20.5, -27, 27, -1, 25), wall('z', 20.5, -27, 54, -1, 25, [D.hogar, D.norte]), wall('x', -26.5, -21, 21, -1, 31, [D.lino]), wall('x', 26.5, -28, 21, -1, 25, [D.ratonera, D.tabla]), slab(0, -27, 27, -21, 21), slab(25, -27, 27, -21, 21),
  wall('z', 31.5, -11, 13, -1, 16), wall('x', -10.5, 21, 32, -1, 16), wall('x', 11.5, 21, 52, -1, 23, [D.tiro], 3), slab(0, -11, 13, 21, 32), slab(16, -11, 13, 21, 32),
  // Ratonera
  wall('x', 43.5, 4, 21, -1, 7), wall('z', 4.5, 26, 62, -1, 23, [D.sur]), slab(0, 26, 44, 4, 21), slab(7, 26, 44, 5, 20),
  // Semillero
  wall('z', -27.5, 26, 62, -1, 23), wall('x', 61.5, -28, 5, -1, 23), slab(0, 26, 62, -28, 5), slab(23, 26, 62, -28, 5),
  // Botica
  wall('z', 51.5, 12, 54, -1, 23), wall('x', 53.5, 20, 52, -1, 23), slab(0, 12, 54, 20, 52), slab(23, 12, 54, 20, 52),
  // El cuarto de Lino
  wall('z', -15.5, -60, -27, 13, 31), wall('z', 15.5, -60, -27, 13, 31), wall('x', -59.5, -16, 16, 13, 31), slab(14, -60, -27, -16, 16), slab(31, -60, -26, -16, 16),
];

/** Caja: centro en planta, base, ancho, alto, fondo y giro. */
export interface Block { x: number; y: number; z: number; w: number; h: number; d: number; yaw?: number }
export interface Drum { x: number; y: number; z: number; r: number; h: number }
const block = (x: number, z: number, w: number, d: number, y0: number, y1: number, yaw = 0): Block => ({ x, y: y0, z, w, h: y1 - y0, d, yaw }), drum = (x: number, z: number, r: number, y0: number, y1: number): Drum => ({ x, y: y0, z, r, h: y1 - y0 });

// --- Cocina ---
export const TABLE = { x: 17, z: -7, w: 16, d: 18, top: 9.6, t: 1 } as const, DRAWER = block(15.5, 3.6, 5, 3.4, 6, 7.4), STOOL = { x: 15.5, z: 9, r: 3.2, top: 5.2 } as const;
export const STEPS: Block[] = [block(9.6, 13.8, 5.4, 4, 0, 1.4, 0.3), block(10.2, 13.4, 4.4, 3.2, 1.4, 2.6, -0.2)];
export const LOAF = block(21.4, -1.4, 5.6, 3.4, 9.6, 12.2, 0.2), CUP = drum(22.4, -8.4, 1.6, 9.6, 12.4), CANDLE = drum(11.4, -14, 0.9, 9.6, 14.6), DISHES = drum(-15.6, 13.2, 2.1, 0, 2.8), BASKET = block(17, 17.5, 8, 4.2, 0, 4.2);
export const DRESSER = { x0: -26, x1: -20.5, z0: -13, z1: 13, foot: 3, top: 14, ledge: 6.6, out: -17.9 } as const;
export const CLOCK = { x: -15.5, z0: -20, z1: -16.2, w: 7, h: 20 } as const;
export const POT = drum(0, 26, 4.6, 3, 7.6), LOGS = block(0, 26.5, 9, 6, 0, 2.2), HOBS: Block[] = [block(-8, 23, 4, 3, 0, 2.2), block(-8, 26, 4, 3, 0, 4.2), block(-7.6, 29, 4.8, 3, 0, 6.2)];
/** Alfombra del hogar: aquí se pelea con el Gato. */
export const RUG = { x: -6, z: -2, r: 13 } as const;
export const BED = { x: -17.6, z: 15.6, r: 3.6 } as const;
/** La jaula cuelga de la viga, sobre la mesa. */
export const CAGE = { x: 17, y: 14, z: -6.4 } as const;
// --- Semillero ---
export const BENCH = block(47, -23.5, 28, 7, 0, 7.2), SHELF_E = block(57.5, -11.5, 7, 17, 12.8, 13.6), SHELF_W = block(30, -21.5, 6, 11, 14.6, 15.4), CAN = block(33, -9.6, 5.6, 5, 0, 7);
export const POTS: Drum[] = [drum(36.4, -3.6, 2.5, 0, 3.6), drum(47.4, -10.6, 2.8, 0, 3.4), drum(57.4, -23.6, 2.2, 7.2, 10), drum(57.6, -0.4, 2.6, 0, 4)];
// --- Botica ---
export const DESK = block(24, 44.5, 20, 13, 0, 6.4), CASE = { x0: 46, x1: 53, z0: 24, z1: 51, shelves: [7.4, 13.4], t: 0.7, cut: 45, webs: [41, 33], /** Vitrinas: [z0, z1, y0, y1]. */ glass: [[41, 51, 7.4, 21.5], [29.8, 41, 13.4, 21.5]] } as const;
export const TOMES: Block[] = [block(41.4, 31, 4.6, 3.6, 0, 2.6, 0.25), block(43.6, 35, 4, 3.8, 0, 5, -0.12), block(30.4, 35.4, 4.4, 3.4, 0, 3.4, 0.2)], SPOOL = drum(49.6, 48.4, 1.7, 7.4, 10.4), NICHE = block(18.8, 31, 11.6, 8, 15.8, 16.6);
/** Regla que hace de puente: de un extremo a otro, y su ancho. */
export const RULER = { a: [46.4, 13.4, 28], b: [36, 13.2, 31], w: 2.4 } as const;
// --- El cuarto de Lino ---
export const COT = block(-51, -10, 16, 10, 14, 21.6), CUBES: { x: number; z: number; n: number; c: string }[] = [{ x: -34.4, z: -9.4, n: 1, c: 'L' }, { x: -38, z: -9.8, n: 2, c: 'I' }, { x: -41.4, z: -9.2, n: 3, c: 'N' }];
export const CUBE = 2.6, FORT = block(-50.4, 12, 5.6, 5, 14, 19.6), TOYSHELF = block(-56, 11.5, 6, 7, 23.6, 24.4), TRACK = { x0: -53, x1: -33.4, z: 5.4 } as const;

/** Los tres ingredientes que deshacen el hechizo de la casa. */
export const REMEDY: Record<string, { name: string; where: string; at: [number, number, number]; text: string }> = {
  raiz: { name: 'Raíz de crecer', where: 'en el semillero, en lo alto', at: [30, 15.4, -23], text: 'Una raíz que no ha dejado de crecer desde que la arrancaron. Mide lo mismo que tú, y esta mañana no llegaba a la rodilla.' },
  polvo: { name: 'Polvo de luna vieja', where: 'en la botica, sobre la repisa', at: [16.4, 16.6, 31], text: 'Un frasquito con tapón de cera. La etiqueta dice: «Para que las cosas vuelvan a su tamaño. Usar con pena».' },
  lagrima: { name: 'Lágrima seca', where: 'en la almohada del cuarto de arriba', at: [-55.6, 22.4, -10], text: 'Un cristal pequeño, salado, pegado a la almohada. Nadie ha dormido aquí en cuarenta años. Alguien sí ha venido a llorar.' },
};
/** Marca de cada ingrediente en la partida. */
export const REMEDY_FLAG = 'remedio:';

const at = fromLair;
const leaf = (n: number, i: number, x: number, y: number, z: number, r = 1.9): LiftDef => ({ id: `hoja${n}${i}`, kind: 'hoja', ...at(x, -3, z), w: r * 2, h: 0.35, d: r * 2, round: true, yaw: i * 1.7, flag: 'brote:' + n, slide: at(x, y, z) });
const pan = (i: number, x: number, y: number, z: number, r = 2.1): LiftDef => ({ id: 'sarten' + i, kind: 'sarten', ...at(x, y + 9.4 - i * 0.5, z), w: r * 2, h: 0.4, d: r * 2, round: true, yaw: i * 0.9, flag: 'sartenes', slide: at(x, y, z) });
/** Hojas que brotan al regar, sartenes que bajan los ratones, la balanza y el tren. */
export const L_LIFTS: LiftDef[] = [
  leaf(1, 0, 47.6, 5.4, -14.4), leaf(1, 1, 43.4, 6.6, -17.4), leaf(2, 0, 51.8, 9.6, -22), leaf(2, 1, 51.2, 12, -16.6), leaf(3, 0, 49.4, 14, -12.6), leaf(3, 1, 44.4, 14.7, -15.4), leaf(3, 2, 39.6, 15.1, -13.4), leaf(3, 3, 35.6, 15.4, -17.4),
  pan(0, 4.6, 10.8, -8), pan(1, -0.8, 11.8, -5.4), pan(2, -6.4, 12.7, -7.6), pan(3, -12, 13.4, -5), pan(4, -17, 14, -6.4),
  { id: 'platillo0', kind: 'platillo', ...at(33.2, 13, 31), w: 3.8, h: 0.4, d: 3.8, round: true, yaw: 0, flag: 'intro', ride: { to: at(33.2, 16.4, 31), every: 7, rest: 0.14 } }, { id: 'platillo1', kind: 'platillo', ...at(28, 16.4, 31), w: 3.8, h: 0.4, d: 3.8, round: true, yaw: 0, flag: 'intro', ride: { to: at(28, 13, 31), every: 7, rest: 0.14 } },
  { id: 'tren', kind: 'tren', ...at(TRACK.x1, 16.4, TRACK.z), w: 4.4, h: 2, d: 2.8, yaw: 0, flag: 'intro', ride: { to: at(TRACK.x0, 16.4, TRACK.z), every: 11, rest: 0.12 } },
];
/** Llaves del agua: cada una hace brotar un tramo de hojas. */
export const TAPS: [number, number, number][] = [[52.6, 0, -9.4], [36.4, 7.2, -24.6], [57.6, 13.6, -5.4]];

export const L_TEXT = {
  puerta: 'La puerta mide lo que una torre. Por debajo entra una raya de luz y un frío del tamaño de un prado.',
  recetario: 'Un recetario abierto. «Para que la casa suelte lo que ha encogido: raíz de crecer, polvo de luna vieja y una lágrima. Que sea de verdad. Remover hacia el mismo lado que se deshacen los nudos». Al margen, con otra tinta: «No usar nunca. Entonces se irían».',
  dibujo: 'Un dibujo a cera, clavado con una espina: una mujer con un sombrero enorme, un niño pequeño y un gato más grande que los dos. Los tres sonríen. El gato, el que más.',
  ventana: 'Desde esta ventana se ve el camino del pueblo. El cristal está limpio solo a una altura: la de alguien sentado, mirando.',
  cama: 'La cama está hecha. Las sábanas huelen a rosas de esta semana.',
  fuerte: 'Un fuerte de madera con dos soldados. Uno lleva un lazo azul en la lanza. El otro guarda un hueco vacío.',
  balanza: 'Una balanza de botica. En un plato, una pesa. En el otro, nada: pesa lo mismo.',
  cesta: 'El cojín del gato. Hay pelo negro para tejer otro gato. En el borde, cuatro arañazos tan hondos que cabe un brazo.',
  reloj: 'Un reloj de pie con la puerta de la caja entornada. El péndulo no para nunca: quien pase, que pase entre tic y tac.',
  tarros: 'Etiquetas en fila: «Risa de tejón». «Prisa». «Lunes». «Nombres (no abrir)». El último tarro tiembla un poco.',
} as const;

/** Zonas con nombre, todas dentro de la casa. */
export const LAIR_ZONES: Zone[] = [
  { name: 'La ratonera', ...xz(35, 12.5), r: 9.6, y: H.y - 5 }, { name: 'El cuarto de Lino', ...xz(-43, 0), r: 18, y: H.y + 12 }, { name: 'El semillero', ...xz(45, -12), r: 22, y: H.y - 5 }, { name: 'La botica', ...xz(33, 37), r: 25, y: H.y - 5 }, { name: 'La cocina de la bruja', ...xz(0, 4), r: 40, y: H.y - 5 },
];
function xz(x: number, z: number): { x: number; z: number } { return { x: H.x + x, z: H.z + z }; }

const inside = (b: RoomBox, p: V3, m: number): boolean => p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m && p.y > b.y - 1 && p.y < b.y + b.h + 1;
/** Estancia en la que cae un punto del mundo, o null. En el grosor de un muro cuenta la más cercana. */
export function lairAt(w: V3): LairRoom | null {
  if (!shrunk(w)) return null; const p = toLair(w); if (inside(ROOMS.cocina, p, 0) || inside(HEARTH, p, 0.6)) return 'cocina'; for (const k of ['ratonera', 'semillero', 'botica', 'lino'] as const) if (inside(ROOMS[k], p, 0)) return k;
  for (const k of ['ratonera', 'lino', 'cocina', 'semillero', 'botica'] as const) if (inside(ROOMS[k], p, 1.6)) return k; return null;
}

/** Coloca la casa entera: muros, muebles, objetos, vecinos y enemigos. */
export function lairHouse(o: Parts): void {
  const { npc, foe } = placer(() => H.y, o), { solids, posts, props, tables, arenas, buildings } = o; buildings.push({ type: 'lairhouse', ...at(0, 0, 0), yaw: 0 }, { type: 'witchhouse', ...COTTAGE, yaw: PI });
  const box = (b: Block) => { const p = at(b.x, b.y + b.h / 2, b.z); solids.push({ ...p, w: b.w, h: b.h, d: b.d, yaw: b.yaw ?? 0, kind: 'wood' }); }, cyl = (d: Drum, thin = false) => { const p = at(d.x, d.y + d.h / 2, d.z); posts.push({ ...p, r: d.r, h: d.h, kind: 'wood', thin }); };
  for (const p of L_PANELS) for (const r of pieces(p)) { const q = boxOf(p, r); solids.push({ ...at(q.x, q.y, q.z), w: q.w, h: q.h, d: q.d, yaw: 0, kind: 'wood' }); }
  // Lo que sobresale de las paredes también frena a la cámara: puerta, jambas del hogar y repisa
  box(block(0, -19.5, 14.8, 1.1, 0, 22.6)); for (const s of [-1, 1]) box(block(s * 12.4, 19.6, 4.9, 1, 0, 16)); box(block(0, 18.9, 26, 3, 14.8, 18));
  // --- Muebles ---
  box(block(TABLE.x, TABLE.z, TABLE.w, TABLE.d, TABLE.top - TABLE.t, TABLE.top)); for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(drum(TABLE.x + a * (TABLE.w / 2 - 1.3), TABLE.z + b * (TABLE.d / 2 - 1.3), 0.9, 0, TABLE.top - TABLE.t)); box(DRAWER); cyl(drum(STOOL.x, STOOL.z, STOOL.r, STOOL.top - 0.7, STOOL.top)); for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + 0.4; cyl(drum(STOOL.x + Math.sin(a) * 2.5, STOOL.z + Math.cos(a) * 2.5, 0.36, 0, STOOL.top - 0.7), true); }
  for (const b of [...STEPS, LOAF, BASKET, LOGS, ...HOBS, BENCH, SHELF_E, SHELF_W, CAN, DESK, ...TOMES, NICHE, COT, FORT, TOYSHELF]) box(b); for (const d of [CUP, CANDLE, DISHES, POT, ...POTS, SPOOL]) cyl(d);
  { const D0 = DRESSER, w = D0.x1 - D0.x0, d = D0.z1 - D0.z0; box(block((D0.x0 + D0.x1) / 2, 0, w, d, D0.foot, D0.top)); box(block((D0.x1 + D0.out) / 2, 0, D0.out - D0.x1, d, D0.ledge - 0.6, D0.ledge)); for (const z of [D0.z0 + 0.8, D0.z1 - 0.8]) box(block(D0.x1 - 0.8, z, 1.6, 1.6, 0, D0.foot)); }
  { const K = CLOCK, z = (K.z0 + K.z1) / 2, d = K.z1 - K.z0; box(block(K.x, z, K.w, d, 5.6, K.h)); for (const s of [-1, 1]) box(block(K.x + s * 2.6, z, 1.8, d, 0, 5.6)); props.push({ kind: 'tictac', id: 'reloj-casa', ...at(K.x, 0, K.z1 - 0.5), r: 1.7, h: 5.4, yaw: 0 }); }
  { const S = CASE, w = S.x1 - S.x0, x = (S.x0 + S.x1) / 2; for (const [i, y] of S.shelves.entries()) { const z1 = i ? S.cut : S.z1; box(block(x, (S.z0 + z1) / 2, w, z1 - S.z0, y - S.t, y)); const z = S.webs[i], h = i ? 8.4 : S.shelves[1] - S.t - y; for (const [a, b] of [[S.x0, S.x0 + 1.9], [S.x1 - 1.9, S.x1]]) box(block((a + b) / 2, z, b - a, 0.8, y, y + h)); box(block(x, z, w - 3.8, 0.8, y + 3.4, y + h)); props.push({ kind: 'web', id: 'botica' + i, ...at(x, y, z), r: 1.6, h: 3.4, yaw: 0 }); } }
  for (const [z0, z1, y0, y1] of CASE.glass) box(block(CASE.x0 + 0.1, (z0 + z1) / 2, 0.3, z1 - z0, y0, y1));
  { const [ax, ay, az] = RULER.a, [bx, by, bz] = RULER.b, l = Math.hypot(bx - ax, bz - az), p = at((ax + bx) / 2, (ay + by) / 2 - 0.2, (az + bz) / 2); solids.push({ ...p, w: RULER.w, h: 0.4, d: Math.hypot(l, by - ay) + 0.4, yaw: Math.atan2(bx - ax, bz - az), pitch: -Math.atan2(by - ay, l), kind: 'wood' }); }
  for (const c of CUBES) for (let i = 0; i < c.n; i++) box(block(c.x, c.z, CUBE, CUBE, 14 + i * CUBE, 14 + (i + 1) * CUBE, (i * 1.7 + c.x) % 0.24)); box(block(-44, -5.4, 0.8, 0.8, 14, 23.6)); box(block(-58.4, -10, 1.2, 10, 21.6, 25.6));
  o.lifts.push(...L_LIFTS);

  // --- Objetos ---
  const put = (kind: PropDef['kind'], id: string, x: number, y: number, z: number, q: Partial<PropDef> = {}) => { props.push({ kind, id, ...at(x, y, z), ...q }); }, loot = (id: string, x: number, y: number, z: number, yaw: number, q: Partial<PropDef>) => { put('chest', id, x, y, z, { yaw, ...q }); const p = at(x, y, z); posts.push({ ...p, y: p.y + 0.4, r: 0.55, h: 0.8, kind: 'stone', thin: true }); }, look = (id: string, x: number, y: number, z: number, name: string, text: string, r = 2.4) => put('inspect', 'casa-' + id, x, y, z, { name, text, r });
  props.push({ kind: 'casita', id: 'entrar', x: H.x, y: 46, z: H.z + 22.4, r: 3.2, name: 'La casa de la bruja' }); put('casita', 'salir', 0, 0, -18.2, { r: 3.6, name: 'Rendija bajo la puerta' });
  for (const [id, r] of Object.entries(REMEDY)) put('remedio', id, ...r.at, { name: r.name }); put('olla', 'casa', -6.4, 6.2, 28.6, { r: 3.4, name: 'El gran caldero' }); put('jaula', 'cardo', CAGE.x, TABLE.top, CAGE.z, { r: 3, name: 'Una jaula, muy arriba', h: CAGE.y - TABLE.top });
  put('zocalo', 'tabla', 26.5, 0, -12.8, { r: 1.3, h: 3, yaw: PI / 2, name: 'Tabla del zócalo' }); put('zocalo', 'tiro', 11.5, 0, 24.2, { r: 1.3, h: 3, yaw: PI / 2, name: 'Ladrillo suelto' });
  for (const [i, t] of TAPS.entries()) put('grifo', String(i + 1), ...t, { r: 2.6, name: 'Llave del agua', yaw: [0, 0, -PI / 2][i] });
  put('ember', 'frasco-1', 48, 7.4, 38.6, { r: 1, name: 'Frasco rojo' }); put('ember', 'frasco-2', 50.4, 13.4, 36.4, { r: 1, name: 'Frasco rojo' });
  loot('guarida-alacena', -19.2, 6.6, -9.4, PI / 2, { gives: 'heart', coins: 60 }); loot('guarida-pan', 21.4, 12.2, -1.4, -0.4, { gives: 'heart', coins: 70 }); loot('guarida-reloj', CLOCK.x, 0, -18.6, 0, { gives: 'heart', coins: 120 }); loot('guarida-regadera', 33, 7, -9.6, 0.6, { gives: 'mana', coins: 60 }); loot('guarida-escritorio', 17, 6.4, 47.4, 2.6, { coins: 90, lock: 'camp:casa2' }); loot('guarida-repisa', 59.4, 13.6, -17.4, -PI / 2, { gives: 'mana', coins: 50, lock: 'camp:casa1' }); loot('guarida-fuerte', -50.4, 19.6, 12, PI, { gives: 'heart', coins: 80 });
  put('gem', 'guarida-lino', -56.4, 24.4, 12); put('score', 'guarida', 28.4, 6.4, 42);
  look('puerta', 4.2, 0, -18.2, 'La puerta de la casa', L_TEXT.puerta, 2.2); look('recetario', 20.4, TABLE.top, -12.4, 'Recetario abierto', L_TEXT.recetario, 3); look('cesta', BED.x + 2.6, 0, BED.z - 3.4, 'Cojín del gato', L_TEXT.cesta, 2.6); look('reloj', -11, 0, -15, 'Reloj de pie', L_TEXT.reloj, 2.2); look('dibujo', -57.6, 14, 1, 'Un dibujo clavado', L_TEXT.dibujo, 2.8); look('ventana', -43, 14, 13.6, 'La ventana', L_TEXT.ventana, 2.8); look('cama', -44.6, 21.6, -7, 'Una cama hecha', L_TEXT.cama, 2.2); look('fuerte', -46, 14, 11.6, 'Fuerte de madera', L_TEXT.fuerte, 2.4); look('balanza', 30.6, 0, 27.4, 'Balanza de botica', L_TEXT.balanza, 2.8); look('tarros', 44.6, 0, 45, 'Tarros etiquetados', L_TEXT.tarros, 2.6);
  const table = (name: string, x: number, y: number, z: number, yaw: number) => tables.push({ name, ...at(x, y, z), yaw }); table('La ratonera', 39.6, 0, 9.4, -0.8); table('El cuarto de Lino', -31.6, 14, 8.8, 0.9);
  // --- Los ratones, que antes eran gente ---
  const mouse = (id: string, name: string, lookId: string, x: number, z: number, yaw: number) => npc(id, name, lookId, H.x + x, H.z + z, yaw); mouse('raton_cartero', 'El cartero', 'cartero', 31.4, 16.6, 2.2); mouse('raton_costurera', 'La costurera', 'costurera', 41, 15.4, -1.9); mouse('raton_guarda', 'El guardabosques', 'guardabosques', 29.8, 8, 1.1); put('shop', 'tienda-ratonera', 38.8, 0, 17.4, { name: 'Tienda', r: 2.2 });

  // --- Enemigos ---
  const guard = (type: Spawn['type'], x: number, y: number, z: number, q: Partial<Spawn> = {}) => { const p = at(x, y + 0.05, z); foe(type, p.x, p.z, { y: p.y, ...q }); };
  guard('gato', RUG.x + 2, 0, RUG.z, { unless: 'arena:gato' });
  guard('cepillo', 42, 0, -4); guard('cepillo', 37.4, 0, -17.6); guard('bug', 50, 0, -4); guard('bug', 53, 0, -15); guard('vinetreant', 57, 0, -12); guard('bug', 44, 7.2, -22); guard('blackFairy', 50, 9.6, -24); guard('vinetreant', 40.4, 7.2, -24); guard('moth', 57, 15.6, -9, { camp: 'casa1' }); guard('bug', 58, 13.6, -13, { camp: 'casa1' }); guard('blackFairy', 57, 15.8, -16, { camp: 'casa1' });
  guard('frasco', 33, 0, 28); guard('frasco', 22, 0, 29); guard('cepillo', 29, 0, 25); guard('spider', 38, 0, 40); guard('spider', 49, 7.4, 29.6); guard('spiderling', 50.6, 7.4, 27); guard('spiderling', 48, 7.4, 26); guard('spider', 49.6, 13.4, 39.4); guard('frasco', 49, 13.4, 43); guard('spider', 49, 13.4, 28.4);
  guard('frasco', 20, 6.4, 42, { camp: 'casa2' }); guard('frasco', 28, 6.4, 47, { camp: 'casa2' }); guard('spider', 24, 6.4, 45, { camp: 'casa2' });
  // Las oleadas van en ejes del mundo, que aquí son los de la casa
  { const p = at(RUG.x, 0, RUG.z), A: ArenaDef = { id: 'gato', name: 'El Gato de la bruja', ...p, r: RUG.r, enter: 9.5, needs: 'gato_listo', alone: true, boss: 'Lleva toda la noche jugando. Ahora tiene hambre', waves: [[{ type: 'gato', x: 0, z: 6, y: 0, elite: true }]] }; arenas.push(A); }
}
