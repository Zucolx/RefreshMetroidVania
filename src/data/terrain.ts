// Herramientas comunes para dibujar terreno y colocar cosas en cualquier región.
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import type { ArenaDef, Block, Building, Kind, Level, LiftDef, NpcDef, Pillar, PropDef, Spawn, Table, Tree } from '../sim/level.ts';

/** Paso de la malla del suelo, y lado de una tierra en su plano: las del este son grandes; el macizo del oeste guarda su medida. */
export const CELL = 1.5, SIZE = 480, HALF = SIZE / 2, SMALL = 384, SMALL_HALF = SMALL / 2;
export type P2 = [number, number];

export function hash(x: number, z: number): number { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), u = smooth(x - ix), v = smooth(z - iz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), u), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
}
export const fbm = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3 + 3) * 0.15;
export function segDist(x: number, z: number, a: P2, b: P2): { d: number; t: number } {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  const u = x - a[0] - dx * t, v = z - a[1] - dz * t; return { d: Math.sqrt(u * u + v * v), t };
}
/** Distancia al camino más cercano (99 si queda lejos). Se pregunta millones de veces al montar el mundo: cuentas planas y sin raíces hasta el final. */
export const distTo = (paths: P2[][]) => {
  const S: number[] = []; for (const p of paths) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az; S.push(ax, az, dx, dz, 1 / (dx * dx + dz * dz)); } const F = Float64Array.from(S), n = F.length;
  return (x: number, z: number): number => { let best = 9801; for (let i = 0; i < n; i += 5) { const px = x - F[i], pz = z - F[i + 1], dx = F[i + 2], dz = F[i + 3]; let t = (px * dx + pz * dz) * F[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - dx * t, v = pz - dz * t, d = u * u + v * v; if (d < best) best = d; } return Math.sqrt(best); };
};
/** Lados de una tierra que dan al mar: n (+x), s (−x), e (+z), o (−z). `alto`: cuánto cae en el último tramo; poco es playa y mucho, acantilado. */
export interface Shore { sides: string; cliff: number; dx: number; dz: number; cx: number; cz: number }
/** A qué distancia del centro queda un punto, contando solo los lados que dan al mar (las esquinas, redondeadas). */
export function rim(s: Shore, x: number, z: number): number {
  const a = x - s.cx, b = z - s.cz, u = Math.max(0, s.sides.includes('n') ? a : 0, s.sides.includes('s') ? -a : 0), v = Math.max(0, s.sides.includes('e') ? b : 0, s.sides.includes('o') ? -b : 0); return u && v ? (u ** 5 + v ** 5) ** 0.2 : Math.max(u, v);
}
/** Línea de costa: ondula con el mundo, no con la tierra, para que siga de una a otra. */
export const beach = (s: Shore, x: number, z: number): number => { const X = x + s.dx, Z = z + s.dz; return clamp(211 + (noise(X / 104 + 21, Z / 104 + 40) - 0.5) * 58 + (noise(X / 40 + 3, Z / 40 + 90) - 0.5) * 24 + (noise(X / 13, Z / 13) - 0.5) * 7, 176, 232); };
/** Baja la tierra hasta el mar. */
export function shore(s: Shore, x: number, z: number, h: number): number {
  const e = rim(s, x, z); if (e < 170) return h; const c = beach(s, x, z), bed = -1.6 - clamp((e - c) * 0.22, 0, 6.5), w = lerp(34, 8, s.cliff), k = smooth(clamp((c - e) / w, 0, 1));
  // Playa: el campo se tiende antes de llegar. Acantilado: llega alto y cae
  const low = lerp(2.6 + (h - 2.6) * 0.35, h, Math.max(s.cliff, smooth(clamp((c - e - w * 0.6) / 40, 0, 1)))); return lerp(bed, low, k);
}
/** Montañas del borde de una región: un pie suave y, encima, pared de roca que no se escala. */
export const ridge = (x: number, z: number, e: number) => (4 * smooth(clamp((e - 148) / 12, 0, 1)) + 26 * smooth(clamp((e - 160) / 6, 0, 1)) + 8 * clamp((e - 166) / 20, 0, 1) * noise(x / 14, z / 14)) * (0.85 + 0.3 * noise(x / 24, z / 24));

/** Altura de una malla en cualquier punto (la misma cuenta que la física). */
export const surfaceOf = (h: Float32Array, n: number, cx: number, cz: number, size: number) => { const W = n + 1, HALF = size / 2; return (x: number, z: number): number => {
  const fx = clamp((x - cx + HALF) / CELL, 0, n - 0.001), fz = clamp((z - cz + HALF) / CELL, 0, n - 0.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = i * W + j;
  return (h[k] * (1 - u) + h[k + W] * u) * (1 - v) + (h[k + 1] * (1 - u) + h[k + W + 1] * u) * v;
}; };
/** Alturas de una región calculadas una vez, y su valor en cualquier punto. `grid`: los nudos, que quien monta el mundo casa con los de al lado. */
export function bakeHeights(cx: number, cz: number, terrain: (x: number, z: number) => number, size = SIZE) {
  const n = Math.round(size / CELL), W = n + 1, grid = new Float32Array(W * W);
  for (let i = 0; i < W; i++) for (let j = 0; j < W; j++) grid[i * W + j] = terrain(cx - size / 2 + i * CELL, cz - size / 2 + j * CELL);
  return { grid, node: (i: number, j: number) => grid[i * W + j], height: surfaceOf(grid, n, cx, cz, size) };
}

/** Separación mínima entre troncos en las zonas por las que se corre: cabe una montura con holgura. */
export const TREE_GAP = 7;
/** ¿Hay sitio para un árbol más, lejos de los que ya están? */
export function roomy(trees: Tree[], x: number, z: number, gap = TREE_GAP): boolean { for (const t of trees) if (Math.abs(t.x - x) < gap && Math.abs(t.z - z) < gap && Math.hypot(t.x - x, t.z - z) < gap) return false; return true; }

/** Listas donde cada región deja sus piezas. */
export interface Parts { blocks: Block[]; pillars: Pillar[]; solids: Block[]; posts: Level['posts']; buildings: Building[]; props: PropDef[]; npcs: NpcDef[]; trees: Tree[]; spawns: Spawn[]; arenas: ArenaDef[]; tables: Table[]; lifts: LiftDef[] }
export const emptyParts = (): Parts => ({ blocks: [], pillars: [], solids: [], posts: [], buildings: [], props: [], npcs: [], trees: [], spawns: [], arenas: [], tables: [], lifts: [] });
/** Ayudas para colocar piezas sobre el terreno. */
export function placer(height: (x: number, z: number) => number, o: Parts) {
  const local = (b: Building, x: number, y: number, z: number): V3 => ({ x: b.x + x * Math.cos(b.yaw) + z * Math.sin(b.yaw), y: b.y + y, z: b.z - x * Math.sin(b.yaw) + z * Math.cos(b.yaw) });
  const wall = (b: Building, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) => o.solids.push({ ...local(b, x, y + h / 2, z), w, h, d, yaw: b.yaw + yaw, kind: 'stone' });
  const build = (type: Building['type'], x: number, z: number, yaw = 0, q: Partial<Building> = {}): Building => { const b = { type, x, y: height(x, z), z, yaw, ...q }; o.buildings.push(b); return b; };
  const prop = (kind: PropDef['kind'], id: string, x: number, z: number, q: Partial<PropDef> = {}) => { o.props.push({ kind, id, x, y: height(x, z), z, ...q }); };
  const post = (x: number, y: number, z: number, r: number, h: number, thin = true, kind: Kind = 'stone') => o.posts.push({ x, y: y + h / 2, z, r, h, kind, thin });
  return {
    local, wall, build, prop, post,
    pillar: (x: number, y: number, z: number, r: number, h: number, kind: Kind) => o.pillars.push({ x, y: y - h / 2, z, r, h, kind }),
    chest: (id: string, x: number, z: number, yaw: number, q: Partial<PropDef> = {}) => { prop('chest', id, x, z, { yaw, ...q }); post(x, o.props[o.props.length - 1].y, z, 0.55, 0.8); },
    ring: (id: string, x: number, y: number, z: number) => o.props.push({ kind: 'anchor', id, x, y, z }),
    bounce: (id: string, x: number, z: number, v: number, y = height(x, z)) => { o.props.push({ kind: 'bounce', id, x, y, z, v }); post(x, y, z, 1.05, 0.9, true, 'shelf'); },
    table: (name: string, x: number, z: number, yaw: number, y = height(x, z)) => o.tables.push({ name, x, y, z, yaw }),
    npc: (id: string, name: string, look: string, x: number, z: number, yaw: number, voice = 'villager') => o.npcs.push({ id, name, look, x, y: height(x, z), z, yaw, voice }),
    foe: (type: Spawn['type'], x: number, z: number, q: Partial<Spawn> = {}) => o.spawns.push({ type, x, z, ...q }),
    /** Farallón con una cara arañable y un cofre arriba: solo se sube trepando con garras (o llegando por el aire). */
    tower: (id: string, x: number, z: number, yaw: number, h: number, inside: Partial<PropDef>) => {
      const b = build('clawtower', x, z, yaw, { h }); o.solids.push({ x, y: b.y + h / 2 - 1.5, z, w: 6, h: h + 3, d: 6, yaw, kind: 'stone' }); const f = local(b, 0, 0, 3); o.props.push({ kind: 'clawwall', id, x: f.x, y: b.y, z: f.z, yaw, r: 2.6, h });
      const c = local(b, 0, h, -1); o.props.push({ kind: 'chest', id: 'garra-' + id, ...c, yaw, ...inside }); post(c.x, c.y, c.z, 0.55, 0.8); return b;
    },
    /** Caseta de piedra con un tesoro y una puerta de habilidad. */
    vault: (id: string, x: number, z: number, yaw: number, gate: 'rust' | 'veil' | 'crack' | 'volt' | 'thornlock', inside: Partial<PropDef>) => {
      const b = build('vault', x, z, yaw), D = 2.5; wall(b, 0, -1, -D, 5.6, 4.6, 0.6); for (const s of [-1, 1]) { wall(b, s * D, -1, 0, 0.6, 4.6, 5); wall(b, s * 1.9, -1, D, 1.8, 4.6, 0.6); } wall(b, 0, 2.6, D, 2.2, 1, 0.6); wall(b, 0, 3.6, 0, 6.2, 0.5, 6.2);
      const p = local(b, 0, 0, D), c = local(b, 0, 0, -0.9); o.props.push({ kind: gate, id, ...p, yaw, r: 1, h: 2.6 }); o.props.push({ kind: 'chest', id: 'vault-' + id, x: c.x, y: height(c.x, c.z) + 0.02, z: c.z, yaw, ...inside }); post(c.x, height(c.x, c.z), c.z, 0.55, 0.8);
    },
  };
}
