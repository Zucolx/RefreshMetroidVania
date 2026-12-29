// Cristales de protección: los puntos de guardado y viaje. Cada mesa tiene el
// suyo cerca. Dormidos son azules; al despertarlos sueltan un destello amarillo
// y, desde entonces, los monstruos no se acercan. Aquí se decide en qué va cada
// uno y se le busca sitio junto a su mesa, sin estorbar a lo que ya había.
import type { Crystal, CrystalKind, Table } from '../sim/level.ts';
import type { Parts } from './terrain.ts';

/** Alcance de la protección (m), al aire libre y bajo techo. */
export const WARD = { out: 17, in: 9 } as const;
/** Cristales con menos alcance: junto a un edificio, para no meterse en sus salas. */
const REACH: Record<string, number> = { 'Puertas del castillo': 10 };
const HOW: Record<string, CrystalKind> = {
  'Taberna de Brisaclara': 'arco', 'Puente del río': 'torre', 'Entrada del bosque': 'aguja', Copas: 'arbol', 'Gran sala': 'muro', 'Salida del bosque': 'torre', Cantera: 'muro', 'Peñón del Viento': 'altar',
  'Camino del valle': 'torre', Valdecuervo: 'arco', Acueducto: 'altar', 'Fondo del barranco': 'muro', 'Ante la fortaleza': 'torre', 'Puertas del castillo': 'arco', 'Comedor del Conde': 'altar',
  'Corona del Rocío': 'arbol', 'Posada El Rocío': 'arco', 'Senda del claro': 'torre', 'Orilla de las estrellas': 'aguja', 'El Setario': 'tocon', 'Sendero de las zarzas': 'torre', 'Ante la Crisálida': 'aguja', 'Jardín de cristal': 'aguja', 'Mirador de la luna': 'arco',
  'Embarcadero de Juncia': 'tocon', 'Orilla del pantano': 'torre', 'Troncos de la ciénaga': 'tocon', 'Las Fumarolas': 'aguja', 'Charca del coro': 'tocon', 'Linde del campamento': 'torre', 'Cuevas de barro': 'muro', 'Portón del taller': 'torre',
  'Chatarral goblin': 'muro', 'Asentamiento slime': 'arco', 'Laboratorio gelatinoso': 'aguja', 'Prado de flanes': 'torre', 'La biblioteca bebida': 'arco', 'Isla de la gaseosa': 'aguja', 'La Trituradora': 'muro', 'Puertas del taller': 'torre',
  'Linde espinosa': 'torre', 'Poza de los pétalos': 'aguja', Rosaleda: 'arco', 'El jardín vacío': 'tocon', 'Zarzal alto': 'aguja', 'Cima espinosa': 'torre', 'Pueblo de las Rosas': 'arco', 'La ratonera': 'altar', 'El cuarto de Lino': 'altar',
  'Vestíbulo del teatro': 'altar', Camerinos: 'altar', 'Avenida de los Carteles': 'torre', 'Plaza del teatro': 'arco', 'Los carromatos': 'aguja',
  'Fragua enana': 'arco', 'Boca del volcán': 'altar', 'Galería superior': 'altar', 'Cámara del amuleto': 'altar', 'Galería inferior': 'altar', 'Borde del cráter': 'aguja', 'Ladera de ceniza': 'torre',
  'Ladera del volcán': 'torre', 'Borde del cañón': 'aguja', 'Campamento troll': 'muro', 'Barco varado': 'aguja', 'Nido del escorpión': 'torre', 'Camino de la costa': 'torre',
  'Puerta de tierra': 'torre', 'Plaza del puerto': 'arco', Salinas: 'aguja', 'Cabo del faro': 'muro', 'Playa de las Palmas': 'aguja', 'Muelle nuevo': 'altar', 'Rancho del galeón': 'altar',
};
/** Hueco que ocupa (m), a qué distancias de la mesa se prueba, altura del centro del cristal y tamaño. */
const SHAPE: Record<CrystalKind, { foot: number; near: number; far: number; cy: number; s: number }> = { torre: { foot: 2.7, near: 6, far: 11, cy: 12.4, s: 2.25 }, arco: { foot: 2.5, near: 5, far: 10, cy: 3.4, s: 1.15 }, aguja: { foot: 1.7, near: 4, far: 9, cy: 3.3, s: 1.05 }, muro: { foot: 2.3, near: 4.6, far: 9, cy: 2.5, s: 1.1 }, tocon: { foot: 1.7, near: 4, far: 9, cy: 2.5, s: 0.95 }, altar: { foot: 0.6, near: 2.1, far: 3.8, cy: 1.75, s: 0.55 }, arbol: { foot: 0, near: 0, far: 0, cy: 0, s: 2.3 } };
/** Troncos en los que va incrustado: centro del árbol, radio a esa altura y altura del cristal. */
const TRUNKS: Record<string, { type: string; r: number; y: number }> = { Copas: { type: 'greatTree', r: 5.1, y: 34.6 }, 'Corona del Rocío': { type: 'dewtree', r: 4.3, y: 38.6 } };

export function plant(o: Parts, level: { height(x: number, z: number): number; path(x: number, z: number): number; water(x: number, z: number): number; land(x: number, z: number): string }): void {
  const floor = (x: number, z: number, y: number): boolean => Math.abs(level.height(x, z) - y) < 0.5 || o.solids.concat(o.blocks).some((b) => Math.abs(b.y + b.h / 2 - y) < 0.35 && inBox(b, x, z, 0)) || o.pillars.some((p) => Math.abs(p.y + p.h / 2 - y) < 0.35 && Math.hypot(p.x - x, p.z - z) < p.r);
  for (const t of o.tables) {
    const land = level.land(t.x, t.z), low = t.y - level.height(t.x, t.z) < 1.2 && t.y < 200; let kind = HOW[t.name] ?? (low ? 'aguja' : 'altar'), spot = kind === 'arbol' ? null : search(o, t, kind, SHAPE[kind], level, floor, low);
    // Donde no cabe algo grande, una aguja; y si tampoco, un altar
    if (!spot && low && kind !== 'arbol' && kind !== 'altar') { kind = 'aguja'; spot = search(o, t, kind, SHAPE.aguja, level, floor, low); }
    const S = SHAPE[kind], base = { kind, land, s: S.s, cy: S.cy, r: REACH[t.name] ?? (kind === 'altar' ? WARD.in : WARD.out) };
    if (kind === 'arbol') { const T = TRUNKS[t.name], b = o.buildings.find((q) => q.type === T.type)!, a = Math.atan2(t.x - b.x, t.z - b.z); t.crystal = { ...base, x: b.x + Math.sin(a) * T.r, y: b.y + T.y, z: b.z + Math.cos(a) * T.r, yaw: a, cy: 0 }; continue; }
    if (!spot) { t.crystal = { ...base, kind: 'altar', cy: SHAPE.altar.cy, s: SHAPE.altar.s, r: low ? WARD.out : WARD.in, x: t.x - Math.sin(t.yaw) * 1.9, y: t.y, z: t.z - Math.cos(t.yaw) * 1.9, yaw: t.yaw }; continue; }
    const yaw = Math.atan2(t.x - spot.x, t.z - spot.z), y = low ? level.height(spot.x, spot.z) : t.y, c: Crystal = { ...base, x: spot.x, y, z: spot.z, yaw }; t.crystal = c;
    // El bosque le deja sitio
    const gone = (q: { x: number; z: number }) => low && Math.hypot(q.x - c.x, q.z - c.z) < S.foot + 2.4 || low && Math.hypot(q.x - t.x, q.z - t.z) < 3.6; if (kind !== 'altar') { const cut = new Set(o.trees.filter((q) => q.s < 2.2 && gone(q)).map((q) => q.x.toFixed(2) + q.z.toFixed(2))); if (cut.size) { o.trees = o.trees.filter((q) => !cut.has(q.x.toFixed(2) + q.z.toFixed(2))); o.posts = o.posts.filter((q) => q.kind !== 'bark' || !cut.has(q.x.toFixed(2) + q.z.toFixed(2))); } }
    const post = (dx: number, r: number, h: number, thin = false) => o.posts.push({ x: c.x + Math.cos(yaw) * dx, y: y - 0.6 + h / 2, z: c.z - Math.sin(yaw) * dx, r, h, kind: 'stone', thin });
    if (kind === 'torre') o.solids.push({ x: c.x, y: y + 4.2, z: c.z, w: 3.9, h: 10.4, d: 3.9, yaw, kind: 'stone' }); else if (kind === 'arco') { post(-2.1, 0.62, 5.2); post(2.1, 0.62, 5.2); } else if (kind === 'aguja') post(0, 1.25, 5); else if (kind === 'muro') o.solids.push({ x: c.x, y: y + 1.6, z: c.z, w: 4.4, h: 4.6, d: 1.3, yaw, kind: 'stone' }); else if (kind === 'tocon') post(0, 1.15, 4); else post(0, 0.42, 1.3, true);
  }
  clearFoes(o, level);
}
const inBox = (b: { x: number; z: number; w: number; d: number; yaw?: number }, x: number, z: number, m: number): boolean => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0); return Math.abs(dx * c - dz * s) < b.w / 2 + m && Math.abs(dx * s + dz * c) < b.d / 2 + m; };
function search(o: Parts, t: Table, kind: CrystalKind, S: { foot: number; near: number; far: number }, level: { height(x: number, z: number): number; path(x: number, z: number): number; water(x: number, z: number): number }, floor: (x: number, z: number, y: number) => boolean, low: boolean): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null, score = Infinity; const R = S.far + S.foot + 8, close = <T extends { x: number; z: number }>(l: T[]) => l.filter((q) => Math.hypot(q.x - t.x, q.z - t.z) < R + 10), B = close(o.solids), K = close(o.blocks), P = close(o.posts).filter((q) => q.kind !== 'bark'), L = close(o.pillars), D = close(o.buildings).filter((b) => b.type !== 'fence' && b.type !== 'cable' && b.type !== 'greatTree'), G = [...close(o.props).filter((p) => p.kind !== 'wisp' && p.kind !== 'racer'), ...close(o.npcs), ...close(o.tables).filter((q) => q !== t)], A = close(o.arenas), big = kind === 'torre' || kind === 'arco' || kind === 'muro';
  for (let i = 0; i < 40; i++) for (let k = 0; k <= 5; k++) {
    const a = t.yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 20), d = S.near + (S.far - S.near) * k / 5, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, y = low ? level.height(x, z) : t.y; if (Math.abs(y - t.y) > (low ? 2.4 : 0.3) || !floor(x, z, y) || low && level.water(x, z) > y - 0.3) continue;
    let rough = 0; if (low) { for (let j = 0; j < 8; j++) { const q = j * Math.PI / 4; rough = Math.max(rough, Math.abs(level.height(x + Math.sin(q) * S.foot, z + Math.cos(q) * S.foot) - y)); } if (rough > (big ? 1.5 : 1.2) || level.path(x, z) > 0.45) continue; }
    const f = S.foot + (kind === 'altar' ? 0.15 : 0.7), over = (q: { y: number; h: number }) => q.y + q.h / 2 > y + 0.25 && q.y - q.h / 2 < y + 4;
    if (B.some((b) => over(b) && inBox(b, x, z, f)) || K.some((b) => over(b) && inBox(b, x, z, f)) || P.some((p) => over(p) && Math.hypot(p.x - x, p.z - z) < p.r + f) || L.some((p) => over(p) && Math.hypot(p.x - x, p.z - z) < p.r + f) || low && D.some((b) => Math.hypot(b.x - x, b.z - z) < 2.6 + f) || G.some((p) => Math.abs(p.y - y) < 4 && Math.hypot(p.x - x, p.z - z) < (kind === 'altar' ? 0.7 : 1.6) + f) || A.some((q) => Math.abs(q.y - y) < 5 && Math.hypot(q.x - x, q.z - z) < q.r + f + 0.5)) continue;
    const v = Math.abs(i / 40) * 3 + k * 0.6 + rough * 2 + level.path(x, z) * 4; if (v < score) { score = v; best = { x, z }; }
  } return best;
}
/** Nadie vive dentro de lo que va a proteger un cristal: esos enemigos se mudan al borde. */
function clearFoes(o: Parts, level: { height(x: number, z: number): number; water(x: number, z: number): number }): void {
  const W = o.tables.map((t) => t.crystal!);
  // Bajo techo no hay adónde mudarse: es la luz la que se queda corta.
  for (const c of W) if (c.kind === 'altar' && c.r === WARD.in) for (const e of o.spawns) if (Math.abs((e.y ?? level.height(e.x, e.z)) - c.y) < 12) c.r = Math.max(3.6, Math.min(c.r, Math.hypot(c.x - e.x, c.z - e.z) - 0.8));
  for (const e of o.spawns) for (let n = 0; n < 3; n++) {
    const c = W.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < q.r + 2 && Math.abs((e.y ?? level.height(e.x, e.z)) - q.y) < 12); if (!c) break; if (c.kind === 'altar' && c.r <= WARD.in) break;
    const lift = e.y === undefined ? 0 : e.y - level.height(e.x, e.z), a0 = Math.atan2(e.x - c.x, e.z - c.z); let done = false;
    for (let i = 0; i < 24 && !done; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.26, x = c.x + Math.sin(a) * (c.r + 3.5), z = c.z + Math.cos(a) * (c.r + 3.5), y = level.height(x, z); if (Math.abs(y - c.y) > 7 || [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([p, q]) => Math.abs(level.height(x + p, z + q) - y) > 0.8) || level.water(x, z) > y - 0.2 || W.some((q) => q !== c && Math.hypot(q.x - x, q.z - z) < q.r + 2) || o.solids.some((b) => b.y + b.h / 2 > y + 0.4 && b.y - b.h / 2 < y + 2 && inBox(b, x, z, 1.4)) || o.posts.some((p) => p.y + p.h / 2 > y + 0.4 && Math.hypot(p.x - x, p.z - z) < p.r + 1.2)) continue; e.x = x; e.z = z; if (e.y !== undefined) e.y = y + Math.max(0.1, lift); done = true; } if (!done) break;
  }
}
