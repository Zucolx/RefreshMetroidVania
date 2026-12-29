// Fronteras: lo que separa una tierra de la siguiente. Ya no son murallas, sino
// algo que se ve y se cruza: un arroyo, un tajo con puente, un zarzal, una
// ciénaga, un dique. Todo va en coordenadas del mundo y lo leen por igual la
// física, el dibujo y el mapa.
import { clamp, lerp, smooth } from '../core/math.ts';
import { noise, type P2 } from './terrain.ts';
import type { Land } from './atlas.ts';

export type Crossing = 'arroyo' | 'tajo' | 'zarzal' | 'cienaga' | 'dique' | 'campos' | 'sierra';
/** Línea x = `at` o z = `at`, de `from` a `to`. */
export interface Border { a: Land; b: Land; axis: 'x' | 'z'; at: number; from: number; to: number; kind: Crossing; /** Por dónde pasa el camino. */ road: number }
export const BORDERS: Border[] = [
  { a: 'brisaclara', b: 'claro', axis: 'z', at: 240, from: -240, to: 240, kind: 'arroyo', road: -20 },
  { a: 'brisaclara', b: 'valle', axis: 'x', at: 240, from: -240, to: 240, kind: 'tajo', road: -108 },
  { a: 'brisaclara', b: 'fragua', axis: 'z', at: -240, from: -192, to: 192, kind: 'sierra', road: 0 },
  { a: 'claro', b: 'espinoso', axis: 'x', at: 240, from: 240, to: 720, kind: 'zarzal', road: 500 },
  { a: 'valle', b: 'espinoso', axis: 'z', at: 240, from: 240, to: 720, kind: 'zarzal', road: 420 },
  { a: 'claro', b: 'pantano', axis: 'z', at: 720, from: -240, to: 240, kind: 'cienaga', road: -44 },
  { a: 'pantano', b: 'slimes', axis: 'z', at: 1200, from: -240, to: 240, kind: 'dique', road: 30 },
  { a: 'valle', b: 'teatro', axis: 'x', at: 720, from: -240, to: 240, kind: 'campos', road: 82 },
];
/** El mar y todo lo que desemboca en él. */
export const SEA = 0;
const BOG = 4.8;
/** Desvío de cada frontera respecto a su línea recta. */
export function bend(b: Border, t: number): number { const s = b.at * 0.013 + (b.axis === 'x' ? 1.7 : 0.6); return b.kind === 'arroyo' ? 10 * Math.sin(t * 0.028 + s) + 4 * Math.sin(t * 0.075) : b.kind === 'tajo' ? 7 * Math.sin(t * 0.021 + s) + 3 * Math.sin(t * 0.06 + 2) : b.kind === 'dique' ? 4 * Math.sin(t * 0.018) : 9 * Math.sin(t * 0.024 + s) + 4 * Math.sin(t * 0.08 + s); }
/** Metros hasta la frontera (con signo: negativo del lado de `a`) y a lo largo de ella. */
export function across(b: Border, x: number, z: number): { u: number; t: number; end: number } { const t = b.axis === 'x' ? z : x, u = (b.axis === 'x' ? x : z) - b.at - bend(b, t); return { u, t, end: Math.min(t - b.from, b.to - t) }; }
const near = (x: number, z: number, reach: number): Border[] => BORDERS.filter((b) => { const d = (b.axis === 'x' ? x : z) - b.at, t = b.axis === 'x' ? z : x; return Math.abs(d) < reach && t >= b.from - 1 && t <= b.to + 1; });

/** Vado del tajo: el sitio donde las orillas se tienden y se cruza a pie. */
export const FORD = { z: 150, half: 30 } as const;
const ford = (t: number): number => smooth(clamp((FORD.half + 16 - Math.abs(t - FORD.z)) / 26, 0, 1));
/** Boquete del dique: un derrumbe de chatarra por el que se trepa. */
export const SPILL = { x: -128, half: 11 } as const;

/** Da forma al terreno en las fronteras. */
export function carve(x: number, z: number, h0: number): number {
  let h = h0; for (const b of near(x, z, 76)) {
    const { u, t } = across(b, x, z), d = Math.abs(u), n = noise(x / 13, z / 13);
    if (b.kind === 'arroyo') {
      // Una vaguada con el arroyo en el fondo: nace junto al zarzal y acaba en el mar
      const open = smooth(clamp((186 - t) / 34, 0, 1)); h = lerp(h, 1.9 + n * 1.5 + d * 0.05, smooth(clamp((56 - d) / 36, 0, 1)) * open); h = lerp(h, -1.5, smooth(clamp((6.6 - d + n * 2.6) / 5, 0, 1)) * open);
    } else if (b.kind === 'tajo') {
      const f = ford(t), end = smooth(clamp((214 - t) / 24, 0, 1)), w = 12.5 + (noise(t / 9, 4) - 0.5) * 5, edge = lerp(3.4, 26, f); h = lerp(h, lerp(-3.4, -0.86, f) + n * 0.6, smooth(clamp((w + edge - d) / edge, 0, 1)) * end);
    } else if (b.kind === 'zarzal') {
      // Lomas bajas entre las que crecen las zarzas
      h += 3.4 * smooth(clamp((30 - d) / 26, 0, 1)) * smooth(clamp((noise(x / 21 + 7, z / 21) - 0.4) * 3, 0, 1)) * smooth(clamp((Math.abs(t - b.road) - 9) / 12, 0, 1));
    } else if (b.kind === 'cienaga') {
      const k = smooth(clamp((40 - d) / 22, 0, 1)) * smooth(clamp((186 - Math.abs(t)) / 26, 0, 1)), isle = smooth(clamp((noise(x / 10 + 30, z / 10) - 0.52) * 7, 0, 1)); h = lerp(h, lerp(3.7, 5.7, isle), k); h = lerp(h, 5.9, k * smooth(clamp((5.4 - Math.abs(t - b.road)) / 2.6, 0, 1)) * smooth(clamp((d - 6.5) / 2, 0, 1)));
    } else if (b.kind === 'dique') {
      // Canal de vertidos y, detrás, el dique de los goblins; en el portón y en el derrumbe se pasa
      const e = smooth(clamp((184 - Math.abs(t)) / 10, 0, 1)), gate = smooth(clamp((8.5 - Math.abs(t - b.road)) / 3, 0, 1)), spill = smooth(clamp((SPILL.half - Math.abs(t - SPILL.x)) / 6, 0, 1)); h = lerp(h, 2.6, smooth(clamp((6.4 - Math.abs(u + 15)) / 3.4, 0, 1)) * e * (1 - gate) * (1 - spill)); h = lerp(h, 14.5 + n * 1.4, smooth(clamp((7.6 - Math.abs(u)) / 3.4, 0, 1)) * e * (1 - gate) * (1 - spill)); if (spill > 0) h = lerp(h, 6.4 + 3.4 * smooth(clamp((11 - d) / 9, 0, 1)), spill * smooth(clamp((26 - d) / 8, 0, 1)));
      h = lerp(h, 6, gate * smooth(clamp((26 - d) / 8, 0, 1)));
    }
  } return h;
}
/** Altura del agua de las fronteras, o -99. */
export function seamWater(x: number, z: number): number {
  for (const b of near(x, z, 60)) { const { u, t } = across(b, x, z), d = Math.abs(u); if (b.kind === 'arroyo' && d < 18 && t < 190 || b.kind === 'tajo' && d < 34 && t < 216) return SEA; if (b.kind === 'cienaga' && d < 46 && Math.abs(t) < 180 || b.kind === 'dique' && Math.abs(u + 15) < 10 && Math.abs(t) < 180) return BOG; }
  return -99;
}
/** Láminas de agua de las fronteras: una por tierra, sin pisarse entre ellas ni con las de la costa. */
export const SEAMS: { x: number; z: number; w: number; d: number; y: number }[] = [
  { x: 5, z: 224, w: 370, d: 32, y: SEA }, { x: 5, z: 256, w: 370, d: 32, y: SEA }, { x: 222, z: 18, w: 36, d: 396, y: SEA }, { x: 258, z: 18, w: 36, d: 396, y: SEA }, { x: 222, z: -210, w: 36, d: 60, y: SEA },
  { x: 0, z: 694, w: 360, d: 52, y: BOG }, { x: 0, z: 746, w: 360, d: 52, y: BOG }, { x: 0, z: 1185, w: 360, d: 30, y: BOG },
];
/** Barro hondo de la ciénaga (0…1). */
export function seamMud(x: number, z: number): number { for (const b of near(x, z, 60)) if (b.kind === 'cienaga') { const { u, t } = across(b, x, z), d = Math.abs(u); return d < 34 && Math.abs(t) < 180 && !(Math.abs(t - b.road) < 5 && d > 6) ? smooth(clamp((34 - d) / 8, 0, 1)) * smooth(clamp((noise(x / 10 + 30, z / 10) - 0.4) * 6, 0, 1)) : 0; } return 0; }
/** ¿Hay que dejarlo despejado? Cauces, taludes y el sitio de puentes y puertas. */
export function clearing(x: number, z: number): boolean {
  for (const b of near(x, z, 60)) { const { u, t } = across(b, x, z), d = Math.abs(u); if (Math.abs(t - b.road) < 8) return true; if (b.kind === 'arroyo' && d < 11 || b.kind === 'tajo' && d < (ford(t) > 0.3 ? 30 : 19) || b.kind === 'dique' && u > -26 && u < 13 || b.kind === 'dique' && Math.abs(t - SPILL.x) < 14 && d < 30) return true; }
  return false;
}
/** Tierras de la rejilla grande por columna y fila; en blanco, mar. */
const GRID: (Land | null)[][] = [['brisaclara', 'claro', 'pantano', 'slimes'], ['valle', 'espinoso', null, null], ['teatro', null, null, null]];
/** Reparto de un punto entre las tierras que se tocan cerca de él (suman 1). Es la misma cuenta a los dos lados de cada línea, también donde coinciden cuatro: por eso no se ven cortes. */
export function mixAt(x: number, z: number, band = 46): [Land, number][] {
  const n = (noise(x / 15 + 60, z / 15) - 0.5) * 30, m = (noise(x / 15 + 9, z / 15 + 70) - 0.5) * 30, split = (v: number, last: number): [number, number, number] => { const k = clamp(Math.round((v + 240) / 480), 1, last), t = smooth(clamp((v - (k * 480 - 240)) / band * 0.5 + 0.5, 0, 1)); return [k - 1, k, t]; };
  const [i0, i1, u] = split(x + n, 2), [j0, j1, w] = split(z + m, 3), out: [Land, number][] = []; let sum = 0;
  for (const [i, a] of [[i0, 1 - u], [i1, u]]) for (const [j, b] of [[j0, 1 - w], [j1, w]]) { const l = GRID[i][j], k = a * b; if (l && k > 0.002) { out.push([l, k]); sum += k; } }
  if (!out.length) return [[nearest(x, z), 1]]; for (const q of out) q[1] /= sum; return out;
}
const nearest = (x: number, z: number): Land => { let own: Land = 'brisaclara', bd = Infinity; for (const [id, cx, cz] of SQUARES) { const d = Math.max(Math.abs(x - cx), Math.abs(z - cz)); if (d < bd) { bd = d; own = id; } } return own; };
/** Cuánto pesa cada tierra en un punto (suman 1): cielo, luz, niebla y música se funden con esto. */
export function landWeights(x: number, z: number): Record<Land, number> {
  const w: Record<Land, number> = { brisaclara: 0, valle: 0, claro: 0, espinoso: 0, pantano: 0, slimes: 0, teatro: 0, fragua: 0, paramo: 0, puerto: 0 }; if (z < -196 && x < 212) { const k = smooth(clamp((-z - 232) / 30, 0, 1)); w.fragua = k; w.brisaclara = 1 - k; return w; }
  for (const [l, k] of mixAt(x, z)) w[l] += k; return w;
}
const SQUARES: [Land, number, number][] = [['brisaclara', 0, 0], ['valle', 480, 0], ['claro', 0, 480], ['espinoso', 480, 480], ['pantano', 0, 960], ['slimes', 0, 1440], ['teatro', 960, 0]];
export const roadAt = (id: Crossing, a?: Land): P2 => { const b = BORDERS.find((q) => q.kind === id && (!a || q.a === a))!, v = b.at + bend(b, b.road); return b.axis === 'x' ? [v, b.road] : [b.road, v]; };
