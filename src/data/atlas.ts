// Atlas: dónde cae cada tierra en el mundo. Cada una se dibuja en su «plano»
// (data/plano/), con las coordenadas de cuando todas medían 384 m; aquí se
// lleva a su sitio de verdad. Las del este miden ahora 480 m y se han separado:
// entre una y otra queda campo. La Fragua, el Páramo y el Puerto son un solo
// macizo y viajan juntos, con su medida de siempre.
import type { V3 } from '../core/math.ts';
import type { Region } from '../sim/level.ts';
import type { P2, Parts } from './terrain.ts';

export type Land = 'brisaclara' | 'valle' | 'claro' | 'espinoso' | 'pantano' | 'slimes' | 'teatro' | 'fragua' | 'paramo' | 'puerto';
export interface Shift { dx: number; dz: number }
/** Lo que se mueve cada tierra de su plano al mundo. */
export const SHIFT: Record<Land, Shift> = {
  brisaclara: { dx: 0, dz: 0 }, valle: { dx: 96, dz: 0 }, claro: { dx: 0, dz: 96 }, espinoso: { dx: 96, dz: 96 }, pantano: { dx: 0, dz: 192 }, slimes: { dx: 0, dz: 288 }, teatro: { dx: 192, dz: 0 },
  fragua: { dx: 0, dz: -48 }, paramo: { dx: 0, dz: -48 }, puerto: { dx: 0, dz: -48 },
};
const OLD = 384, SPOT: [Land, number, number][] = [['brisaclara', 0, 0], ['valle', 1, 0], ['claro', 0, 1], ['espinoso', 1, 1], ['pantano', 0, 2], ['slimes', 0, 3], ['teatro', 2, 0], ['fragua', 0, -1], ['paramo', -1, -1], ['puerto', -2, -1]];
/** De qué tierra era un punto del plano. */
export function landOf(x: number, z: number): Land { let best: Land = 'brisaclara', bd = Infinity; for (const [id, i, j] of SPOT) { const d = Math.max(Math.abs(x - i * OLD), Math.abs(z - j * OLD)); if (d < bd) { bd = d; best = id; } } return best; }
/** Un punto del plano, en el mundo. */
export function carry(x: number, z: number, land: Land = landOf(x, z)): P2 { const s = SHIFT[land]; return [x + s.dx, z + s.dz]; }

/** Mueve lo que haya dentro: pares [x, z, …], puntos {x, z} y listas o fichas de ellos. */
export function moved<T>(v: T, s: Shift): T {
  if (Array.isArray(v)) return (v.length >= 2 && v.every((n) => typeof n === 'number') ? [v[0] + s.dx, v[1] + s.dz, ...v.slice(2)] : v.map((q) => moved(q, s))) as T;
  if (v && typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, q] of Object.entries(v)) o[k] = typeof q === 'object' && q !== null ? moved(q, s) : q; if (typeof o.x === 'number') o.x = (o.x as number) + s.dx; if (typeof o.z === 'number') o.z = (o.z as number) + s.dz; return o as T; }
  return v;
}
const at = <T extends { x: number; z: number }>(p: T, s: Shift): T => ({ ...p, x: p.x + s.dx, z: p.z + s.dz });
/** Vuelca en `o` las piezas de un plano, ya en su sitio. */
export function pour(o: Parts, q: Parts, s: Shift | ((p: { x: number; z: number }) => Shift)): void {
  const f = typeof s === 'function' ? s : () => s, put = <T extends { x: number; z: number }>(to: T[], from: T[]) => { for (const p of from) to.push(at(p, f(p))); };
  put(o.blocks, q.blocks); put(o.pillars, q.pillars); put(o.solids, q.solids); put(o.posts, q.posts); put(o.buildings, q.buildings); put(o.npcs, q.npcs); put(o.trees, q.trees); put(o.spawns, q.spawns); put(o.arenas, q.arenas); put(o.tables, q.tables);
  for (const p of q.props) { const k = f(p); o.props.push({ ...at(p, k), ...(p.path ? { path: p.path.map((v) => at(v, k)) } : {}) }); }
  for (const l of q.lifts) { const k = f(l), mv = (v: V3) => at(v, k); o.lifts.push({ ...at(l, k), ...(l.ride ? { ride: { ...l.ride, to: mv(l.ride.to), ...(l.ride.via ? { via: mv(l.ride.via) } : {}) } } : {}), ...(l.slide ? { slide: mv(l.slide) } : {}) }); }
}
/** Una función del plano, preguntada en el mundo. */
export const ask = <R>(f: (x: number, z: number) => R, s: Shift) => (x: number, z: number): R => f(x - s.dx, z - s.dz);
export function settle(r: Region, s: Shift): Region {
  return { ...r, cx: r.cx + s.dx, cz: r.cz + s.dz, height: ask(r.height, s), paint: ask(r.paint, s), water: ask(r.water, s), ...(r.mud ? { mud: ask(r.mud, s) } : {}), ...(r.slick ? { slick: ask(r.slick, s) } : {}), ...(r.lava ? { lava: ask(r.lava, s) } : {}) };
}
