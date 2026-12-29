// Lo que se añade al mundo desde el editor. Datos puros: se guardan en JSON y
// se convierten en piezas normales del nivel antes de crear la partida.
import { clamp } from '../core/math.ts';
import { carry } from './atlas.ts';
import type { EnemyType, Level, TreeKind } from './../sim/level.ts';

export interface Extra { id: string; k: string; x: number; y: number; z: number; yaw: number; p: Record<string, number>; text?: string; elite?: boolean }
export interface Param { key: string; name: string; min: number; max: number; step: number; def: number; unit?: string }
export interface Piece { k: string; name: string; group: string; hint?: string; params?: Param[]; text?: string; elite?: boolean; lift?: number }

const size = (def = 1, min = 0.5, max = 2.4): Param => ({ key: 's', name: 'Tamaño', min, max, step: 0.05, def });
const len = (key: string, name: string, def: number, min = 0.4, max = 24): Param => ({ key, name, min, max, step: 0.2, def, unit: 'm' });
export const PIECES: Piece[] = [
  { k: 'oak', name: 'Roble', group: 'Naturaleza', params: [size()] }, { k: 'tall', name: 'Árbol alto', group: 'Naturaleza', params: [size()] }, { k: 'pine', name: 'Pino', group: 'Naturaleza', params: [size()] }, { k: 'blossom', name: 'Cerezo', group: 'Naturaleza', params: [size()] }, { k: 'bare', name: 'Árbol seco', group: 'Naturaleza', params: [size()] }, { k: 'cypress', name: 'Ciprés', group: 'Naturaleza', params: [size()] }, { k: 'autumn', name: 'Árbol de otoño', group: 'Naturaleza', params: [size()] }, { k: 'luna', name: 'Árbol de luna', group: 'Naturaleza', params: [size()] }, { k: 'lila', name: 'Árbol lila', group: 'Naturaleza', params: [size()] }, { k: 'mangle', name: 'Mangle', group: 'Naturaleza', params: [size()] }, { k: 'sauce', name: 'Sauce', group: 'Naturaleza', params: [size()] },
  { k: 'stone', name: 'Bloque de piedra', group: 'Construcción', params: [len('w', 'Ancho', 4), len('h', 'Alto', 2), len('d', 'Fondo', 4)] }, { k: 'wood', name: 'Bloque de madera', group: 'Construcción', params: [len('w', 'Ancho', 5), len('h', 'Alto', 0.4), len('d', 'Fondo', 3)] },
  { k: 'moss', name: 'Plataforma', group: 'Construcción', hint: 'Redonda y con musgo. Súbela con la altura.', lift: 3, params: [len('r', 'Radio', 2.6, 1, 8)] }, { k: 'rock', name: 'Columna de roca', group: 'Construcción', params: [len('r', 'Radio', 2, 0.8, 8), len('h', 'Alto', 5, 1, 40)] },
  { k: 'fence', name: 'Valla', group: 'Construcción', params: [len('len', 'Largo', 8, 2, 16)] }, { k: 'lamp', name: 'Farol', group: 'Construcción' }, { k: 'bloomlamp', name: 'Flor de luna', group: 'Construcción', hint: 'Alumbra y alimenta las semillas de luz.' },
  { k: 'bounce', name: 'Seta saltarina', group: 'Movimiento', params: [{ key: 'v', name: 'Impulso', min: 18, max: 48, step: 1, def: 30 }] }, { k: 'wind', name: 'Corriente de aire', group: 'Movimiento', params: [len('r', 'Radio', 2.4, 1.2, 6), len('h', 'Alto', 14, 4, 40)] },
  { k: 'anchor', name: 'Anilla', group: 'Movimiento', hint: 'El Artificiero se cuelga de ella con el gancho.', lift: 7 },
  { k: 'chest', name: 'Cofre', group: 'Objetos', params: [{ key: 'coins', name: 'Monedas', min: 5, max: 100, step: 5, def: 20 }] }, { k: 'table', name: 'Mesa de descanso', group: 'Objetos', hint: 'Guarda la partida y sirve para viajar.' }, { k: 'sign', name: 'Cartel', group: 'Objetos', text: 'Escribe aquí tu mensaje.' },
  { k: 'rubble', name: 'Derrumbe', group: 'Objetos', hint: 'Solo lo abre una bomba.', params: [len('r', 'Radio', 3, 2, 8), len('h', 'Alto', 5, 3, 12)] }, { k: 'rust', name: 'Reja oxidada', group: 'Objetos', hint: 'Solo la disuelve el ácido del Alquimista.', params: [len('r', 'Radio', 1.5, 0.8, 6), len('h', 'Alto', 3, 2, 10)] }, { k: 'web', name: 'Telaraña gruesa', group: 'Objetos', hint: 'Solo la quema el amuleto de fuego.', params: [len('r', 'Radio', 3, 2, 8), len('h', 'Alto', 5, 3, 12)] }, { k: 'crack', name: 'Rendija', group: 'Objetos', hint: 'Solo la cruza la Slime Rosa.', params: [len('r', 'Radio', 1.5, 0.8, 6), len('h', 'Alto', 3, 2, 10)] },
  { k: 'patroller', name: 'Escarabajo', group: 'Enemigos' }, { k: 'wolf', name: 'Lobo', group: 'Enemigos' }, { k: 'shooter', name: 'Tirador', group: 'Enemigos' }, { k: 'treant', name: 'Árbol guardián', group: 'Enemigos' }, { k: 'spider', name: 'Araña', group: 'Enemigos', hint: 'Cuelga de su hilo.', lift: 8, elite: true }, { k: 'spiderling', name: 'Arañita', group: 'Enemigos' }, { k: 'fairy', name: 'Hada traviesa', group: 'Enemigos', lift: 2 }, { k: 'blackFairy', name: 'Hada negra', group: 'Enemigos', lift: 2 }, { k: 'orc', name: 'Orco', group: 'Enemigos', elite: true }, { k: 'moth', name: 'Polilla', group: 'Enemigos', lift: 2.2, elite: true }, { k: 'goblin', name: 'Goblin', group: 'Enemigos' }, { k: 'greenSlime', name: 'Slime verde', group: 'Enemigos', elite: true }, { k: 'bug', name: 'Mosquito', group: 'Enemigos', lift: 2.4 },
];
export const pieceOf = (k: string) => PIECES.find((p) => p.k === k);
export const LIMIT = 400;
/** Hasta dónde llega el continente (con un margen). */
export const BOUNDS = { x0: -230, x1: 1190, z0: -230, z1: 1670 };
const LANDS = [[-230, 1190, -230, 230], [-230, 230, -230, 1670], [250, 710, 230, 710]];
/** Lleva un punto dentro del continente. */
export const keepIn = (x: number, z: number, m = 0) => LANDS.map(([a, b, c, d]) => ({ x: clamp(x, a + m, b - m), z: clamp(z, c + m, d - m) })).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
const R = (v: number) => Math.round(v * 100) / 100;

/** Lee lo guardado o importado: descarta lo que no entiende y limita lo demás. */
export function readExtras(json: string | null | undefined): Extra[] {
  let d: unknown; try { d = JSON.parse(json || '[]'); } catch { return []; }
  /** Lo guardado antes de que el mundo creciera lleva las posiciones de entonces. */ const old = (d as { map?: unknown } | null)?.map !== 2;
  const list = Array.isArray(d) ? d : (d as { extras?: unknown } | null)?.extras; if (!Array.isArray(list)) return [];
  const out: Extra[] = [], seen = new Set<string>(), num = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? R(clamp(v, a, b)) : null);
  for (const e of list) {
    if (out.length >= LIMIT) break; const t = e && typeof e === 'object' ? pieceOf(e.k) : null; if (!t) continue;
    const x = num(e.x, BOUNDS.x0, BOUNDS.x1), y = num(e.y, -20, 120), z = num(e.z, BOUNDS.z0, BOUNDS.z1); if (x === null || y === null || z === null) continue; const [X, Z] = old ? carry(x, z) : [x, z], at = keepIn(X, Z);
    let id = typeof e.id === 'string' && /^[a-z0-9]{1,12}$/.test(e.id) ? e.id : `x${out.length}`; while (seen.has(id)) id = `${id.slice(0, 8)}${seen.size}`; seen.add(id);
    const p: Record<string, number> = {}; for (const q of t.params ?? []) p[q.key] = num(e.p?.[q.key], q.min, q.max) ?? q.def;
    out.push({ id, k: t.k, x: at.x, y, z: at.z, yaw: num(e.yaw, -7, 7) ?? 0, p, ...(t.text ? { text: cleanText(e.text) || t.text } : {}), ...(t.elite && e.elite === true ? { elite: true } : {}) });
  }
  return out;
}
/** Cómo se guarda y se exporta. */
export const packExtras = (l: Extra[]) => ({ map: 2, extras: l });
export const cleanText = (v: unknown): string => (typeof v === 'string' ? v.replace(/[<>&]/g, '').slice(0, 240).trim() : '');

/** Añade las piezas al nivel (en su sitio) y lo devuelve. */
export function applyExtras(l: Level, list: Extra[]): Level {
  for (const e of list) {
    const { x, y, z, yaw, p } = e, id = 'ed-' + e.id, box = (h: number, o: Partial<Level['solids'][0]> = {}) => l.solids.push({ x, y: y + h / 2, z, w: p.w, h, d: p.d, yaw, kind: 'stone', ...o }), post = (r: number, h: number, thin = true) => l.posts.push({ x, y: y + h / 2, z, r, h, kind: 'wood', thin });
    switch (e.k) {
      case 'oak': case 'tall': case 'pine': case 'blossom': case 'autumn': case 'cypress': case 'bare': case 'luna': case 'lila': case 'mangle': case 'sauce': l.trees.push({ x, y: y - 0.1, z, s: p.s, yaw, kind: e.k as TreeKind }); post(0.4 * p.s, 6.5 * p.s); break;
      case 'stone': case 'wood': l.buildings.push({ type: 'block', x, y, z, yaw, w: p.w, h: p.h, d: p.d, color: e.k }); box(p.h); break;
      case 'moss': l.pillars.push({ x, y: y - 0.6, z, r: p.r, h: 1.2, kind: 'moss' }); break;
      case 'rock': l.pillars.push({ x, y: y + p.h / 2 - 0.5, z, r: p.r, h: p.h + 1, kind: 'rock' }); break;
      case 'fence': l.buildings.push({ type: 'fence', x, y, z, yaw, len: p.len }); box(1.5, { y: y + 0.35, w: p.len, d: 0.2 }); break;
      case 'bloomlamp': l.buildings.push({ type: 'bloomlamp', x, y, z, yaw: 0 }); post(0.14, 3); break;
      case 'lamp': l.buildings.push({ type: 'lamp', x, y, z, yaw: 0 }); post(0.14, 3.4); break;
      case 'bounce': l.props.push({ kind: 'bounce', id, x, y, z, v: p.v }); l.posts.push({ x, y: y + 0.45, z, r: 1.05, h: 0.9, kind: 'shelf', thin: true }); break;
      case 'wind': l.props.push({ kind: 'wind', id, x, y, z, r: p.r, h: p.h }); break;
      case 'anchor': l.props.push({ kind: 'anchor', id, x, y, z }); break;
      case 'chest': l.props.push({ kind: 'chest', id, x, y, z, yaw, coins: p.coins }); post(0.55, 0.8); break;
      case 'table': l.tables.push({ name: 'Mesa ' + (l.tables.filter((t) => t.name.startsWith('Mesa ')).length + 1), x, y, z, yaw }); break;
      case 'sign': l.buildings.push({ type: 'signpost', x, y, z, yaw }); l.props.push({ kind: 'inspect', id, x, y, z, name: 'Cartel', text: e.text, r: 2.6 }); post(0.12, 1.6); break;
      case 'rubble': case 'web': case 'rust': case 'crack': l.props.push({ kind: e.k, id, x, y, z, yaw, r: p.r, h: p.h }); break;
      default: l.spawns.push({ type: e.k as EnemyType, x, z, ...(e.k === 'spider' || e.k === 'fairy' || e.k === 'blackFairy' || e.k === 'moth' || e.k === 'bug' || y > l.height(x, z) + 1 ? { y } : {}), ...(e.elite ? { elite: true } : {}) });
    }
  }
  return l;
}
