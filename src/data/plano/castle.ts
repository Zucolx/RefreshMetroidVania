// El castillo del vampiro, por dentro y por fuera. Se levanta de verdad sobre
// su colina: vestíbulo, gran salón, torre de la biblioteca, corredor superior,
// cripta, torre del este, salón del trono y almenas. Muros y suelos salen de
// PANELS: la física y el dibujo leen la misma lista. En ejes del castillo, +z
// es la fachada y las alturas se cuentan desde el patio.
import type { V3 } from '../../core/math.ts';
import type { Building, LiftDef, PropDef, Spawn } from '../../sim/level.ts';
import { placer, type Parts, type P2 } from '../terrain.ts';

const PI = Math.PI;
/** Centro del castillo y altura del patio. */
export const KEEP = { x: 532, z: 112, y: 36, yaw: PI } as const;
/** Alturas: cripta, patio, entresuelo del salón, planta noble, galería de libros, almenas, reloj del este y remates de las torres. */
export const LV = { crypt: -12, study: -6, hall: 0, mez: 7, noble: 13, books: 21, roof: 26, bells: 31, west: 32, east: 38 } as const;
/** Plantas del bloque central (x, z). */
export const CORE = { x: 12.5, back: -14.5, mid: 10, front: 20, wing: 22.5, tower: -6.5 } as const;
export const toKeep = (p: { x: number; z: number }): { x: number; z: number } => ({ x: KEEP.x - p.x, z: KEEP.z - p.z });
export const fromKeep = (x: number, y: number, z: number): V3 => ({ x: KEEP.x - x, y: KEEP.y + y, z: KEEP.z - z });

/** Muro o suelo: plano, sitio, grosor y rectángulo; `holes`, los huecos. En suelos, `at` es la altura que se pisa. */
export interface Panel { a: 'x' | 'z' | 'y'; at: number; t: number; u0: number; u1: number; v0: number; v1: number; holes?: [number, number, number, number][]; skin: 'fuera' | 'dentro' | 'losa' | 'cripta' | 'tarima' }
const X = CORE.x, W = CORE.wing, B = LV.crypt - 1, wall = (a: 'x' | 'z', at: number, u0: number, u1: number, v0: number, v1: number, holes?: Panel['holes'], skin: Panel['skin'] = 'fuera'): Panel => ({ a, at, t: 1, u0, u1, v0, v1, holes, skin }), slab = (at: number, u0: number, u1: number, v0: number, v1: number, holes?: Panel['holes'], skin: Panel['skin'] = 'losa', t = 1): Panel => ({ a: 'y', at, t, u0, u1, v0, v1, holes, skin });
/** Pasos: [u0, u1, v0, v1] en el plano de su muro. */
export const DOORS = { front: [-2.4, 2.4, 0, 6.6], hall: [-3, 3, 0, 7], west: [13.4, 16.6, 0, 4], library: [2.4, 5.6, 0, 4.2], east: [-5.6, -2.4, 0, 4.2], tomb: [2.4, 5.6, -12, -8], base: [2.4, 5.6, -12, -7.8], books: [-19.1, -15.9, 13, 17], tower: [15.9, 19.1, 13, 17], throne: [-2.6, 2.6, 13, 19.4], roof: [-1.6, 1.6, 26, 29.8], engine: [16, 19, -12, -8] } satisfies Record<string, [number, number, number, number]>;
/** Hueco de la escalera de la cripta en el suelo del salón [x0, x1, z0, z1], y losa agrietada del comedor (x, z, radio). */
export const WELL = [7.9, 11.5, -2, 8.6] as const, CRACK = [-16, 15, 2] as const;
const D = DOORS, F = 10, S = 20, K = CORE.back, T = CORE.tower;
export const PANELS: Panel[] = [
  // --- Muros de fuera ---
  wall('z', S, -W, W, B, LV.roof + 1.2, [D.front]), ...[-1, 1].map((s) => wall('x', s * W, F, S, B, LV.roof + 1.2)), wall('z', K, -X, X, B, LV.roof + 1.2),
  wall('x', -X, K, T, B, LV.roof + 1.2), wall('x', X, K, T, B, LV.roof + 1.2),
  wall('x', -W, T, F, B, LV.west), wall('x', W, T, F, B, LV.east), wall('z', T, -W, -X, B, LV.west), wall('z', T, X, W, B, LV.east),
  // --- Muros de dentro ---
  wall('x', -X, T, F, B, LV.west, [D.library, D.tomb], 'dentro'), wall('x', X, T, F, B, LV.east, [D.east, D.base, D.roof], 'dentro'),
  wall('z', F, -X, X, B, LV.roof - 1, [D.hall, D.throne], 'dentro'), wall('z', F, -W, -X, B, LV.west, [D.books], 'dentro'), wall('z', F, X, W, B, LV.east, [D.tower, D.engine], 'dentro'),
  ...[-1, 1].map((s) => wall('x', s * 8.5, F, S, 0, 12, [D.west], 'dentro')), wall('x', -8.5, F, S, -7, 0, undefined, 'dentro'), wall('x', 8.5, F, S, B, 0, undefined, 'dentro'),
  // --- Suelos ---
  slab(0, -W, W, F, S, [[CRACK[0] - 1.9, CRACK[0] + 1.9, CRACK[1] - 1.9, CRACK[1] + 1.9]]), slab(0, -X, X, K, F, [[WELL[0], WELL[1], WELL[2], WELL[3]]]), slab(0, -W, -X, T, F, undefined, 'tarima'), slab(0, X, W, T, -1.6),
  slab(LV.crypt, -W, X, K, F, undefined, 'cripta'), slab(LV.crypt, X, W, T, S, undefined, 'cripta'), slab(LV.crypt, 8.5, X, F, S, undefined, 'cripta'), slab(LV.study, -W, -8.5, F, S, undefined, 'tarima'),
  slab(LV.mez, -X, X, K, -8, undefined, 'tarima', 0.7), slab(LV.noble, -W, W, F, S), slab(LV.noble, -X, X, K, F), slab(LV.noble, -W, -X, 3.6, F, undefined, 'tarima', 0.6), slab(LV.noble, X, W, 5.4, F, undefined, 'tarima', 0.6),
  slab(LV.books, -W, -X, T, -1.4, [[-21.25, -18.75, -4.95, -2.45]], 'tarima', 0.6), slab(LV.roof, -W, W, F, S), slab(LV.roof, -X, X, K, F), slab(LV.west - 1.6, -W, -X, T, F), slab(LV.roof, X, 17.4, -3.2, 3.2, undefined, 'tarima', 0.6), slab(LV.bells, X, W, 5.2, F, undefined, 'tarima', 0.6), slab(LV.east - 1, X, W, T, F),
  // --- Terraza de piedra que rodea el castillo ---
  slab(0, -27, -W, -19, 24, undefined, 'losa', 1.4), slab(0, W, 27, -19, 24, undefined, 'losa', 1.4), slab(0, -W, W, S, 24, undefined, 'losa', 1.4), slab(0, -W, -X, -19, T, undefined, 'losa', 1.4), slab(0, X, W, -19, T, undefined, 'losa', 1.4), slab(0, -X, X, -19, K, undefined, 'losa', 1.4),
];
/** Un panel, partido en rectángulos macizos alrededor de sus huecos. */
export function pieces(p: Panel): [number, number, number, number][] {
  const cut = [...new Set([p.u0, p.u1, ...(p.holes ?? []).flatMap((h) => [h[0], h[1]])])].filter((u) => u >= p.u0 && u <= p.u1).sort((a, b) => a - b), out: [number, number, number, number][] = [];
  for (let i = 1; i < cut.length; i++) { const a = cut[i - 1], b = cut[i], m = (a + b) / 2; let v = p.v0; for (const h of (p.holes ?? []).filter((q) => q[0] < m && q[1] > m).sort((x, y) => x[2] - y[2])) { if (h[2] > v + 0.01) out.push([a, b, v, h[2]]); v = Math.max(v, h[3]); } if (p.v1 > v + 0.01) out.push([a, b, v, p.v1]); }
  return out;
}
/** Centro y medidas de un trozo de panel, en ejes del castillo. */
export function boxOf(p: Panel, [u0, u1, v0, v1]: [number, number, number, number]): { x: number; y: number; z: number; w: number; h: number; d: number } {
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, U = u1 - u0, V = v1 - v0;
  return p.a === 'x' ? { x: p.at, y: v, z: u, w: p.t, h: V, d: U } : p.a === 'z' ? { x: u, y: v, z: p.at, w: U, h: V, d: p.t } : { x: u, y: p.at - p.t / 2, z: v, w: U, h: p.t, d: V };
}

/** Los siete relojes: dónde están, hacia dónde miran, cómo se llaman y qué ala despiertan. */
export interface ClockDef { id: string; name: string; x: number; y: number; z: number; yaw: number; needs?: string }
export const CLOCKS: ClockDef[] = [
  { id: 'vestibulo', name: 'Reloj del vestíbulo', x: 5.8, y: 0, z: 11.2, yaw: 0 }, { id: 'salon', name: 'Reloj del gran salón', x: 0, y: LV.mez, z: -13.2, yaw: 0 }, { id: 'biblioteca', name: 'Reloj de la biblioteca', x: -17.5, y: LV.books, z: -5.3, yaw: 0 },
  { id: 'corredor', name: 'Reloj del corredor', x: 21.2, y: LV.noble, z: 15, yaw: -PI / 2, needs: 'camp:k4' }, { id: 'cripta', name: 'Reloj de la cripta', x: 0, y: LV.crypt, z: -13.2, yaw: 0, needs: 'camp:k5' }, { id: 'torre', name: 'Reloj de la torre', x: 17.5, y: LV.bells, z: 8.8, yaw: PI }, { id: 'trono', name: 'Reloj del Conde', x: 0, y: LV.noble + 1.2, z: -13.3, yaw: 0, needs: 'arena:conde' },
];
/** Estanterías: centro, giro, ancho, planta y alto. */
export const SHELVES: readonly (readonly [number, number, number, number, number, number])[] = [[-21.55, -3.6, PI / 2, 3.8, 0, 9], [-21.55, 1.2, PI / 2, 4.6, 0, 11], [-21.55, 6.4, PI / 2, 5, 0, 10], [-13.45, -2.6, -PI / 2, 5.6, 0, 9.6], [-15, -5.55, 0, 3.6, 0, 8], [-19.4, -5.55, 0, 4, 0, 8], [-19.6, 9.1, PI, 3.8, 0, 7], [-15.2, 9.1, PI, 3.6, 0, 7], [-21.55, 7, PI / 2, 4.6, 13, 6], [-13.45, 7, -PI / 2, 4.6, 13, 6], [-21.55, -4, PI / 2, 3.4, 21, 5], [-13.45, -4, -PI / 2, 3.4, 21, 5],
  [-18.6, 10.95, 0, 4.4, LV.study, 3.2], [-21.55, 13.6, PI / 2, 3.4, LV.study, 3.2]];
/** El salón del trono: centro y radio de la pelea. */
export const RING = { x: 0, y: LV.noble, z: -1.2, r: 10.6 } as const;
/** Columnas del salón, de la cripta y del trono: x, z, radio, altura del pie y del capitel. */
export const COLUMNS: [number, number, number, number, number][] = [
  ...[-1, 1].flatMap((s) => [-10, 6.6].map((z): [number, number, number, number, number] => [s * 7, z, 0.75, z < -8 ? LV.mez : 0, LV.noble - 1])), ...[-1, 1].map((s): [number, number, number, number, number] => [s * 4.4, -8.6, 0.55, 0, LV.mez - 0.7]),
  ...[-1, 1].flatMap((s) => [-9, -1, 6.4].filter((z) => !(s > 0 && z > -8)).map((z): [number, number, number, number, number] => [s * 5.6, z, 0.85, LV.crypt, -1])), ...[-1, 1].flatMap((s) => [-11.6, 8].map((z): [number, number, number, number, number] => [s * 10.6, z, 0.8, LV.noble, LV.roof - 1])),
];
/** Escaleras rectas: x, ancho, z0, y0, z1, y1. */
export const STAIRS: [number, number, number, number, number, number][] = [[9.7, 3.4, 8.6, 0, -6.4, LV.crypt], [0, 9, 26.6, -1.6, 23.8, 0]];
/** Tramos de la escalera rota del salón: se recompone al dar la hora. */
const FLIGHT = { x: 0, w: 5.6, z0: 1.4, z1: -8.1, n: 5 } as const;

const at = (x: number, y: number, z: number) => fromKeep(x, y, z), clock = (id: string) => 'reloj:' + id;
/** Lo que está suspendido en el segundo parado y, al dar la hora, vuelve a moverse. */
export const LIFTS: LiftDef[] = [
  ...Array.from({ length: FLIGHT.n }, (_, i): LiftDef => { const t = (i + 0.5) / FLIGHT.n, y = LV.mez * t, z = FLIGHT.z0 + (FLIGHT.z1 - FLIGHT.z0) * t, L = Math.hypot(LV.mez, FLIGHT.z1 - FLIGHT.z0) / FLIGHT.n, f = [[1.5, 0.5, 0.8], [-1.9, 0.9, 0.2], [1.8, 1.5, -0.2], [-1.6, 1, 0], [0.9, 1.3, -0.3]][i]; return { id: 'escalon' + i, kind: 'escalon', ...at(FLIGHT.x + f[0], y + f[1], z + f[2]), w: FLIGHT.w, h: 0.5, d: L + 0.12, yaw: PI, pitch: Math.atan2(LV.mez, FLIGHT.z0 - FLIGHT.z1), flag: clock('salon'), slide: at(FLIGHT.x, y, z) }; }),
  // Arañas del salón: una se quedó a medio caer
  { id: 'arana0', kind: 'lampara', ...at(-7.6, 3.2, -1.6), w: 4.2, h: 0.5, d: 4.2, round: true, yaw: 0, flag: clock('salon'), ride: { to: at(-7.6, 9, -1.6), every: 13, rest: 0.16 } }, { id: 'arana1', kind: 'lampara', ...at(3.8, 9, 5.6), w: 4.2, h: 0.5, d: 4.2, round: true, yaw: 0, flag: clock('salon'), ride: { to: at(3.8, 3.2, 5.6), every: 13, rest: 0.16 } },
  // Libros abiertos en el aire
  ...([[-15.2, 3.4, 3, 0.5], [-19.6, 6.8, -0.4, -0.7], [-15.6, 10, 0.2, 1.2], [-19.8, 16.6, 0.8, -0.4], [-15.6, 19.2, 0.9, 0.8]] as const).map(([x, y, z, yaw], i): LiftDef => ({ id: 'libro' + i, kind: 'libro', ...at(x, y, z), w: 3.4, h: 0.45, d: 2.7, yaw, flag: clock('biblioteca') })),
  { id: 'montalibros', kind: 'montacargas', ...at(-20, 0.35, -3.7), w: 2.3, h: 0.35, d: 2.3, yaw: 0, flag: clock('biblioteca'), ride: { to: at(-20, LV.books, -3.7), every: 16, rest: 0.18 } },
  // Con el corredor en hora, la torre tiene atajo: caerse de lo alto no obliga a repetirla
  { id: 'montatorre', kind: 'montacargas', ...at(14.4, 0.35, -4.3), w: 1.8, h: 0.35, d: 1.8, yaw: 0, flag: clock('corredor'), ride: { to: at(14.4, LV.noble, 4.5), every: 15, rest: 0.18, via: at(14.4, LV.noble, -4.3) } },
  // Engranajes de la torre del este, del pozo a las campanas
  ...([[18, -9.2, -0.8, 2.3], [15.4, -5.2, 1.6, 1.9], [19.4, -2, 3.2, 2], [15.4, 3.2, 1.6, 2], [19.4, 6.6, -0.5, 2.1], [16.2, 9.4, 2.6, 2.1], [19.6, 16.4, 1.4, 2], [15.4, 19.8, -2.6, 2], [19.6, 23, -3.6, 2.1], [19.6, 28.6, 2.2, 2]] as const).map(([x, y, z, r], i): LiftDef => ({ id: 'rueda' + i, kind: 'engranaje', ...at(x, y, z), w: r * 2, h: 0.6, d: r * 2, round: true, yaw: 0, flag: clock('torre'), spin: (i % 2 ? -1 : 1) * 0.55 })),
];

/** Terreno: la meseta y el hueco bajo el castillo. `h` es lo que había; devuelve la altura nueva. */
export function hill(x: number, z: number, h: number, mix: (cx: number, cz: number, w: number, d: number, soft: number) => number): number {
  // Hacia el valle, una cuesta larga; hacia las montañas, un tajo que no se escala
  const e = Math.max(Math.abs(x - 384), Math.abs(z)), rock = Math.min(1, Math.max(0, (e - 151) / 4)) * Math.min(1, Math.max(0, (78 - Math.hypot(x - KEEP.x, z - KEEP.z)) / 16)); if (rock > 0) h = Math.max(h, KEEP.y + 15 * rock * rock * (3 - 2 * rock));
  h += (KEEP.y - 0.35 - h) * mix(KEEP.x, KEEP.z - 8, 60, 61, h > KEEP.y + 1 ? 4 : 17);
  return h + (KEEP.y + B - 0.4 - h) * mix(KEEP.x, KEEP.z - 2.75, 45, 34.5, 1.6);
}
/** ¿Dentro del castillo, y en qué planta? */
export type Wing = 'vestibulo' | 'salon' | 'biblioteca' | 'corredor' | 'cripta' | 'torre' | 'trono' | 'estudio' | 'almenas';
export function wingAt(p: V3): Wing | null {
  const q = toKeep(p), y = p.y - KEEP.y, ax = Math.abs(q.x); if (ax > W + 0.4 || q.z > S + 0.4 || q.z < K - 0.4 || y < B - 1 || y > LV.east + 6) return null; const wing = ax > X && q.z < F; if (wing && q.z < T - 0.4) return null;
  if (y < -0.8) return q.z > F && q.x < 0 ? 'estudio' : wing && q.x > 0 || q.z > F ? 'torre' : 'cripta'; if (wing) return q.x < 0 ? (y < LV.west - 1.5 ? 'biblioteca' : null) : y < LV.east - 1 ? 'torre' : null;
  if (y > LV.roof - 0.6) return 'almenas'; if (q.z > F) return y > LV.noble - 0.8 ? 'corredor' : 'vestibulo'; return y > LV.noble - 0.8 ? 'trono' : 'salon';
}
/** Bajo techo (para la luz, la cámara y el sonido). */
export const indoors = (p: V3): boolean => { const w = wingAt(p); return !!w && w !== 'almenas'; };

export const CASTLE_TEXT = {
  mesa: 'La mesa está puesta para veinte. La sopa humea sin moverse, y del pico de una jarra cuelga un hilo de vino que no termina de caer. Alguien dejó la silla echada hacia atrás.',
  carta: '«Relojero: he visto abrirse algo en el cielo. No es una estrella. Mira, y lo que mira se queda quieto. Baja las persianas y no dejes que suene nada. Vuelvo en un segundo. Si vuelvo y no soy yo, no me abras. — El Conde». Debajo, con otra letra, muy temblorosa: «Llevo contando».',
  retrato: 'Un retrato del Conde. No tiene colmillos, ni capa, ni cara de haber mordido a nadie. Tiene ojeras y un reloj en la mano. La placa dice: «Dormía de día porque de noche contaba estrellas».',
  libro: '«Inventario de lo que ya no se oye: la campana del valle, los grillos, mi reloj». Las páginas siguientes son dibujos del cielo. En todos falta el mismo trozo. En la última página la letra es otra, y solo dice: «YA LO VEO».',
  lapida: 'Sarcófagos vacíos, uno por cada Conde. En el último, la fecha de la muerte está grabada a medias, como si el cantero se hubiera quedado esperando.',
  almenas: 'Desde aquí se ve el valle entero. Alguien arañó en la piedra una raya por cada segundo. Hay una sola raya, muy profunda. La hizo un guantelete, apretando para no soltarse de algo.',
} as const;

/** Coloca muros, suelos, objetos y enemigos. */
export function castle(o: Parts, height: (x: number, z: number) => number): void {
  const { build, post, foe } = placer(height, o), b: Building = build('castle', KEEP.x, KEEP.z, KEEP.yaw, { y: KEEP.y }), { solids, props, tables, npcs, arenas } = o; void b;
  const put = (kind: PropDef['kind'], id: string, x: number, y: number, z: number, q: Partial<PropDef> = {}) => { props.push({ kind, id, ...at(x, y, z), ...q, yaw: PI + (q.yaw ?? 0) }); }, loot = (id: string, x: number, y: number, z: number, yaw: number, q: Partial<PropDef>) => { put('chest', id, x, y, z, { ...q, yaw }); const p = at(x, y, z); post(p.x, p.y, p.z, 0.55, 0.8); };
  const guard = (type: Spawn['type'], x: number, y: number, z: number, q: Partial<Spawn> = {}) => { const p = at(x, y + 0.05, z); foe(type, p.x, p.z, { y: p.y, ...q }); }, block = (x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => { const p = at(x, y + h / 2, z); solids.push({ ...p, w, h, d, yaw: PI + yaw, kind: 'stone' }); };
  for (const p of PANELS) for (const r of pieces(p)) { const q = boxOf(p, r); solids.push({ ...at(q.x, q.y, q.z), w: q.w, h: q.h, d: q.d, kind: 'stone' }); }
  for (const [x, w, z0, y0, z1, y1] of STAIRS) { const s = Math.sign(z1 - z0); solids.push({ ...at(x, (y0 + y1) / 2 - 0.2, (z0 + z1) / 2), w, h: 0.4, d: Math.hypot(z1 - z0, y1 - y0) + 0.2, yaw: PI, pitch: -Math.atan2((y1 - y0) * s, Math.abs(z1 - z0)), kind: 'stone' }); }
  for (const [x, z, r, y0, y1] of COLUMNS) { const p = at(x, y0, z); post(p.x, p.y, p.z, r, y1 - y0, true); }
  o.lifts.push(...LIFTS);
  // Agujas, torreón del reloj y su balcón
  block(-17.5, LV.west, 1.75, 8, 8, 13); block(17.5, LV.east, 1.75, 8, 9, 13); block(0, LV.roof, 15.4, 9, 15, 7.6); block(0, 35.2, 10.2, 4.6, 0.8, 3); { const p = at(17.5, LV.crypt, 1.75); post(p.x, p.y, p.z, 0.55, LV.east - LV.crypt - 1, true); }
  // Barandas: pozo de la escalera, entresuelo y galerías
  block(WELL[0] - 0.12, 0, (WELL[2] + WELL[3]) / 2, 0.24, 1, WELL[3] - WELL[2]); block((WELL[0] + 12) / 2, 0, WELL[2] - 0.12, 12 - WELL[0], 1, 0.24); for (const s of [-1, 1]) block(s * 7.65, LV.mez, -8.1, 8.7, 1, 0.22);
  // --- Puertas ---
  const door = (id: string, x: number, y: number, z: number, r: number, h: number, yaw = 0, q: Partial<PropDef> = {}) => put('keepdoor', id, x, y, z, { r, h, yaw, ...q });
  door('castillo', 0, 0, S, 2.4, 6.6); door('salon', 0, 0, F, 3, 7); door('torre', X, 0, -4, 1.6, 4.2, PI / 2); door('trono', 0, LV.noble, F, 2.6, 6.4);
  // --- Relojes ---
  for (const [x, z, ry, w, y, h] of SHELVES) block(x, y, z, w + 0.2, h, 0.75, ry);
  // Macizos: ni se atraviesan ni se mete la cámara dentro
  for (const c of CLOCKS) if (c.id === 'salon' || c.id === 'trono') { const r = c.id === 'salon' ? 1.5 : 2.5; block(c.x, c.y, c.z - 0.3, r * 2 + 1.2, c.id === 'salon' ? 5 : 8.4, 0.8); } else block(c.x, c.y, c.z, 1.45, 4.7, 0.95, c.yaw);
  for (const c of CLOCKS) put('clock', c.id, c.x, c.y, c.z, { yaw: c.yaw, name: c.name, needs: c.needs, r: 2.6 });

  // --- Vestíbulo y salas de los lados ---
  put('inspect', 'conde-retrato', -5.8, 0, 11, { name: 'Retrato del Conde', r: 2.4, text: CASTLE_TEXT.retrato }); block(-16, 0, 17.4, 9, 1, 1.7); put('inspect', 'conde-mesa', -11.6, 0.2, 17.2, { name: 'Mesa puesta', r: 2.4, text: CASTLE_TEXT.mesa }); { const p = at(-19.4, 0, 12.4); tables.push({ name: 'Comedor del Conde', ...p, yaw: 0.9 }); }
  props.push({ kind: 'slab', id: 'comedor', ...at(CRACK[0], 0.08, CRACK[1]), r: CRACK[2], h: 1 }); put('inspect', 'conde-carta', -20.6, LV.study, 18.4, { name: 'Escritorio del Conde', r: 2.6, text: CASTLE_TEXT.carta }); block(-20.8, LV.study, 18.8, 2.4, 1, 1.2); block(-12.4, LV.study, 14.4, 2.4, 1.8, 2.4); block(-10.2, LV.study, 13.6, 1.8, 0.9, 1.8); loot('estudio', -12, LV.study, 17.8, -2.4, { gives: 'heart', coins: 120 });
  guard('armor', 15.6, 0, 11.7, { camp: 'k1' }); guard('armor', 20.4, 0, 12.4, { camp: 'k1' }); loot('armeria', 20.6, 0, 17.8, -2.3, { gives: 'mana', coins: 90, lock: 'camp:k1' });
  // --- Gran salón: nichos en lo alto ---
  block(-11, 8.7, 2.6, 2.2, 0.5, 4.4); loot('nicho', -11.2, 9.2, 3, 1.57, { gives: 'mana', coins: 60 }); block(10.9, 8.5, -3, 2.4, 0.5, 4); put('gem', 'castillo', 10.8, 9, -3);
  guard('bat', -6, 11.7, 4); guard('bat', 6.4, 11.7, -5); guard('bat', -2, 11.7, -11); guard('armor', -5, 0, -5); guard('ghost', 3, 1.4, -11);
  // --- Biblioteca ---
  put('inspect', 'conde-libro', -21, 0, 8.4, { name: 'Libro de guardia', r: 2.4, text: CASTLE_TEXT.libro }); guard('ghost', -18, 1.4, 6); guard('ghost', -17, LV.noble + 1.4, 7); guard('bat', -19.6, LV.west - 2.9, 5); loot('biblioteca', -14, LV.books, -5.2, 0.5, { gives: 'mana', coins: 70 });
  // --- Corredor superior ---
  for (const [x, z] of [[-8, 13.4], [4.4, 16.8], [12.6, 13.4]]) guard('armor', x, LV.noble, z, { camp: 'k4' }); guard('bat', -1, 24.7, 15, { camp: 'k4' });
  // --- Cripta ---
  for (const [x, z] of [[-9, -10], [8.4, -10.6], [-9.4, 5]]) guard('ghost', x, LV.crypt + 1.4, z, { camp: 'k5' }); guard('armor', -1, LV.crypt, 1.5, { camp: 'k5' }); put('inspect', 'conde-lapida', -9.8, LV.crypt, -4.6, { name: 'Sarcófagos', r: 2.6, text: CASTLE_TEXT.lapida }); for (const z of [-7.4, -2.6, 1.6]) block(-10.4, LV.crypt, z, 2.6, 1.2, 1.4);
  put('web', 'sepulcro', -X, LV.crypt, 4, { r: 1.6, h: 3.8, yaw: PI / 2 }); loot('sepulcro', -20.6, LV.crypt, -4.4, 0.7, { gives: 'heart', coins: 140 }); put('score', 'castillo', -15.4, LV.crypt + 1, 7.6);
  // --- Torre del este y sala de máquinas ---
  guard('bat', 20, LV.noble + 1, -4); guard('bat', 15, 33, -2); guard('bat', 20, 36.7, 2); guard('ghost', 17, LV.crypt + 1.4, 6); put('tictac', 'maquinas', 17.5, LV.crypt, F, { r: 1.5, h: 4 }); loot('maquinas', 20.4, LV.crypt, 17.6, -2.4, { gives: 'heart', coins: 160 });
  // --- Trono ---
  block(0, LV.noble, -13, 9, 1.2, 2.2); block(0, LV.noble, -11.6, 5, 0.6, 1); { const p = at(RING.x, RING.y, RING.z); arenas.push({ id: 'conde', name: 'Duelo con el Conde', x: p.x, y: p.y, z: p.z, r: RING.r, needs: 'conde_listo', enter: 7.4, boss: 'No es él quien mueve la espada', waves: [[{ type: 'conde', x: 0, z: 7.6, y: 0, elite: true }]] }); }
  { const p = at(2.6, LV.noble, -9.4); npcs.push({ id: 'relojero', name: 'Relojero', look: 'relojero', ...p, yaw: PI, voice: 'clockmaker' }); const c = at(-3, LV.noble, -8.6); npcs.push({ id: 'conde', name: 'El Conde', look: 'conde', ...c, yaw: PI + 0.35, voice: 'count' }); }
  // --- Almenas ---
  put('inspect', 'conde-almenas', -11, LV.roof, 9, { name: 'Raya en la piedra', r: 2.2, text: CASTLE_TEXT.almenas }); { const p = at(0, LV.roof, -2.4); arenas.push({ id: 'almenas', name: 'Cambio de guardia', x: p.x, y: p.y, z: p.z, r: 10.8, enter: 4, waves: [[{ type: 'armor', x: -5, z: 3 }, { type: 'armor', x: 5, z: 3 }], [{ type: 'bat', x: -4, z: -4, y: 6 }, { type: 'bat', x: 4, z: -4, y: 6 }, { type: 'ghost', x: 0, z: 6, y: 1.4 }], [{ type: 'armor', x: 0, z: 5 }, { type: 'armor', x: 6, z: -2 }, { type: 'bat', x: -5, z: 0, y: 6 }, { type: 'bat', x: 5, z: 5, y: 6 }]] }); }
  loot('almenas', 0, LV.roof, -11.6, 0, { gives: 'heart', coins: 120, lock: 'arena:almenas' }); put('wind', 'almenas', -8.6, LV.roof, 7.4, { r: 1.9, h: 13, needs: 'amulet_viento' }); loot('torreon', 0, 36, 10.4, PI, { gives: 'mana', coins: 110 });
}
/** Camino nuevo hasta las puertas. */
export const APPROACH: P2[] = [[476, 30], [498, 39], [516, 54], [530, 74], [532, 86]];
