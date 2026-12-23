// Lo que se guarda de una partida de la historia. Datos planos y sus cuentas.
import { AMULETS, CHAR_IDS, CHARS } from '../data/characters.ts';
import { CONFIG as C } from '../data/config.ts';

export const FOG = 48;
export interface Progress {
  v: 1; flags: Record<string, true>; taken: Record<string, true>;
  coins: number; potions: number; shards: number;
  /** Mesas visitadas y la última (donde se continúa). */
  rests: string[]; last: string | null;
  /** Mapa descubierto: FOG × FOG casillas de '0' y '1'. `fog` es Brisaclara; `fogs`, las demás regiones. */
  fog: string; fogs: Record<string, string>; track: string | null; time: number;
  /** Quién va delante, estrellas de cada uno, gemas gastadas y amuletos guardados sin equipar. */
  who: string; team: string[]; stars: Record<string, number>; gems: number; off: string[];
  /** Qué busca la Brújula Destinofortuna ('' = guardada). */
  compass: string;
}
export const newProgress = (): Progress => ({ v: 1, flags: {}, taken: {}, coins: 0, potions: 2, shards: 0, rests: [], last: null, fog: '0'.repeat(FOG * FOG), fogs: {}, track: null, time: 0, who: 'espadachin', team: [], stars: {}, gems: 0, off: [], compass: '' });

/** Valida lo leído del disco: un dato roto no debe impedir jugar. */
export function readProgress(raw: string | null): Progress | null {
  try {
    const d = JSON.parse(raw || 'null');
    if (!d || d.v !== 1) return null;
    const p = newProgress(), num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
    for (const k of ['flags', 'taken'] as const) if (d[k] && typeof d[k] === 'object') for (const f of Object.keys(d[k])) p[k][f] = true;
    p.coins = num(d.coins, 99999); p.potions = num(d.potions, C.potion.max); p.shards = num(d.shards, C.shop.shardMax);
    if (Array.isArray(d.rests)) p.rests = d.rests.filter((r: unknown) => typeof r === 'string');
    if (typeof d.last === 'string') p.last = d.last;
    if (typeof d.fog === 'string' && d.fog.length === FOG * FOG) p.fog = d.fog;
    if (d.fogs && typeof d.fogs === 'object') for (const [k, v] of Object.entries(d.fogs)) if (typeof v === 'string' && v.length === FOG * FOG && /^[a-z]{1,20}$/.test(k)) p.fogs[k] = v;
    if (Array.isArray(d.team)) p.team = [...new Set(d.team.filter((c: unknown) => typeof c === 'string' && c in CHARS))].slice(0, 3) as string[];
    if (typeof d.track === 'string') p.track = d.track;
    p.time = num(d.time, 1e9);
    if (typeof d.who === 'string' && d.who in CHARS) p.who = d.who;
    for (const id of CHAR_IDS) if (typeof d.stars?.[id] === 'number') p.stars[id] = Math.max(1, Math.min(3, Math.round(d.stars[id])));
    if (typeof d.compass === 'string' && /^(todo|corazon|mana|cofres|gemas)$/.test(d.compass)) p.compass = d.compass;
    p.gems = num(d.gems, 99); if (Array.isArray(d.off)) p.off = d.off.filter((a: unknown) => typeof a === 'string' && a in AMULETS);
    return p;
  } catch { return null; }
}
const count = (p: Progress, kind: string) => Object.keys(p.taken).filter((k) => k.startsWith(kind + ':')).length;
export const hearts = (p: Progress) => count(p, 'heart');
export const manaShards = (p: Progress) => count(p, 'mana');
/** Lo que se suma a la vida y al maná de todo el equipo. */
export const bonusHp = (p: Progress) => Math.floor(hearts(p) / 4) * 10 + p.shards * C.shop.shardHp;
export const maxMana = (p: Progress) => C.magic.maxMana + manaShards(p);
export const gemsLeft = (p: Progress) => Math.max(0, count(p, 'gem') - p.gems);
