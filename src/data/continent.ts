// Junta los planos en un continente: lleva cada uno a su sitio, casa los
// terrenos en las fronteras y deja que cada frontera les dé forma.
import { clamp, smooth } from '../core/math.ts';
import type { Region } from '../sim/level.ts';
import { ask, pour, settle, SHIFT, type Land } from './atlas.ts';
import { BORDERS, carve, clearing, seamMud, seamWater, SEA, type Border } from './borders.ts';
import { CELL, surfaceOf, type Parts } from './terrain.ts';

/** Una tierra recién dibujada: su región y sus piezas, aún en el plano. `sea`: a cuánto queda del centro por los lados que dan al mar. */
export interface Plan { region: Region; parts: Parts; rim?: (x: number, z: number) => number }
/** Cuánto se nota la vecina (m), hacia dentro. */
const REACH = 52;

export function assemble(plans: Plan[], o: Parts): Region[] {
  const world = plans.map((p) => settle(p.region, SHIFT[p.region.id as Land])), by = new Map(world.map((r) => [r.id as Land, r]));
  // Copias de las alturas de cada plano: se casan sobre ellas sin estropear lo leído
  const raw = new Map(world.map((r) => [r.id as Land, r.grid.slice()])), N = (r: Region) => Math.round(r.size / CELL);
  const old = (id: Land, x: number, z: number): number => { const r = by.get(id)!, n = N(r), i = clamp(Math.round((x - r.cx + r.size / 2) / CELL), 0, n), j = clamp(Math.round((z - r.cz + r.size / 2) / CELL), 0, n); return raw.get(id)![i * (n + 1) + j]; };
  /** Altura común de una esquina: la media de las tierras que se tocan en ella. */
  const corner = (x: number, z: number): number => { let s = 0, k = 0; for (const r of world) if (BORDERS.some((b) => (b.a === r.id || b.b === r.id) && b.kind !== 'sierra') && Math.abs(Math.abs(x - r.cx) - r.size / 2) < 0.1 && Math.abs(Math.abs(z - r.cz) - r.size / 2) < 0.1) { s += old(r.id as Land, x, z); k++; } return s / k; };
  const target = (b: Border, t: number): number => {
    const at = (q: number): [number, number] => (b.axis === 'x' ? [b.at, q] : [q, b.at]), [x, z] = at(t); if (b.kind === 'sierra') return old(b.b, x, z);
    let h = (old(b.a, x, z) + old(b.b, x, z)) / 2; for (const c of [b.from, b.to]) { const k = smooth(clamp(1 - Math.abs(t - c) / 48, 0, 1)); if (k > 0) { const [cx, cz] = at(c); h += (corner(cx, cz) - (old(b.a, cx, cz) + old(b.b, cx, cz)) / 2) * k; } } return h;
  };
  for (const r of world) {
    const n = N(r), W = n + 1, H = r.grid, own = raw.get(r.id as Land)!, X0 = r.cx - r.size / 2, Z0 = r.cz - r.size / 2, sides: { axis: 'x' | 'z'; end: 0 | 1; e: Float32Array }[] = [];
    for (const b of BORDERS) {
      if (b.a !== r.id && (b.b !== r.id || b.kind === 'sierra')) continue; const e = new Float32Array(W), end = (b.axis === 'x' ? b.at > r.cx : b.at > r.cz) ? 1 : 0;
      for (let k = 0; k < W; k++) { const t = (b.axis === 'x' ? Z0 : X0) + k * CELL, c = clamp(t, b.from, b.to), mine = b.axis === 'x' ? own[(end ? n : 0) * W + k] : own[k * W + (end ? n : 0)]; e[k] = (target(b, c) - (c === t ? mine : old(r.id as Land, b.axis === 'x' ? b.at : c, b.axis === 'x' ? c : b.at))) * smooth(clamp(1 - Math.abs(t - c) / 40, 0, 1)); }
      sides.push({ axis: b.axis, end: end as 0 | 1, e });
    }
    const f = (s: number) => smooth(clamp(1 - s * CELL / REACH, 0, 1)), xs = sides.filter((s) => s.axis === 'x'), zs = sides.filter((s) => s.axis === 'z'), small = r.size < 400;
    for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) {
      let h = own[i * W + j]; for (const s of xs) h += s.e[j] * f(s.end ? n - i : i); for (const s of zs) h += s.e[i] * f(s.end ? n - j : j);
      for (const a of xs) for (const b of zs) { const fa = f(a.end ? n - i : i), fb = f(b.end ? n - j : j); if (fa && fb) h -= a.e[b.end ? n : 0] * fa * fb; }
      H[i * W + j] = small || Math.min(i, j, n - i, n - j) * CELL > 80 ? h : carve(X0 + i * CELL, Z0 + j * CELL, h);
    }
  }
  const out = world.map((r, k): Region => {
    const n = N(r), W = n + 1, H = r.grid, height = surfaceOf(H, n, r.cx, r.cz, r.size), s = SHIFT[r.id as Land], rim = plans[k].rim && ask(plans[k].rim!, s), small = r.size < 400;
    const water = small ? r.water : (x: number, z: number): number => { const w = r.water(x, z); return w > -90 ? w : rim && rim(x, z) > 186 ? SEA : seamWater(x, z); };
    return { ...r, node: (i, j) => H[i * W + j], height, water, ...(r.mud ? { mud: (x: number, z: number) => Math.max(r.mud!(x, z), seamMud(x, z)) } : r.id === 'claro' ? { mud: seamMud } : {}) };
  });
  // Las piezas siguen al suelo; lo que caiga en un cauce o un talud se quita
  for (const [k, p] of plans.entries()) {
    const r = out[k], s = SHIFT[r.id as Land], q = p.parts; if (r.size > 400) {
      const was = surfaceOf(raw.get(r.id as Land)!, N(r), r.cx, r.cz, r.size), D = (o2: { x: number; z: number }) => r.height(o2.x + s.dx, o2.z + s.dz) - was(o2.x + s.dx, o2.z + s.dz), steep = (x: number, z: number) => Math.hypot(r.height(x + 1.2, z) - r.height(x - 1.2, z), r.height(x, z + 1.2) - r.height(x, z - 1.2)) / 2.4, gone = new Set<string>(), key = (t: { x: number; z: number }) => t.x.toFixed(3) + ',' + t.z.toFixed(3);
      q.trees = q.trees.filter((t) => { if ((Math.abs(D(t)) < 0.05 || steep(t.x + s.dx, t.z + s.dz) < 0.85) && !clearing(t.x + s.dx, t.z + s.dz) && r.height(t.x + s.dx, t.z + s.dz) > r.water(t.x + s.dx, t.z + s.dz) - 0.7) return true; gone.add(key(t)); return false; }); if (gone.size) q.posts = q.posts.filter((t) => t.kind !== 'bark' || !gone.has(key(t)));
      const ground = (o2: { x: number; z: number; y: number }) => { if (o2.y > 200) return; const d = D(o2); if (Math.abs(d) > 0.01) o2.y += d; };
      for (const list of [q.blocks, q.pillars, q.solids, q.posts, q.buildings, q.props, q.npcs, q.trees, q.arenas, q.tables, q.lifts]) for (const e of list) ground(e); for (const e of q.spawns) if (e.y !== undefined) ground(e as { x: number; z: number; y: number }); for (const e of q.props) e.path?.forEach(ground);
    } pour(o, q, s);
  }
  return out;
}
