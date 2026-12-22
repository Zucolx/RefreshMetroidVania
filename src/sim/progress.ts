// Lo que se guarda de una partida de la historia. Datos planos y sus cuentas.
import { CONFIG as C } from '../data/config.ts';

export const FOG = 48;
export interface Progress {
  v: 1; flags: Record<string, true>; taken: Record<string, true>;
  coins: number; potions: number; shards: number;
  /** Mesas visitadas y la última (donde se continúa). */
  rests: string[]; last: string | null;
  /** Mapa descubierto: FOG × FOG casillas de '0' y '1'. */
  fog: string; track: string | null; time: number;
}
export const newProgress = (): Progress => ({ v: 1, flags: {}, taken: {}, coins: 0, potions: 2, shards: 0, rests: [], last: null, fog: '0'.repeat(FOG * FOG), track: null, time: 0 });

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
    if (typeof d.track === 'string') p.track = d.track;
    p.time = num(d.time, 1e9);
    return p;
  } catch { return null; }
}
const count = (p: Progress, kind: string) => Object.keys(p.taken).filter((k) => k.startsWith(kind + ':')).length;
export const hearts = (p: Progress) => count(p, 'heart');
export const manaShards = (p: Progress) => count(p, 'mana');
export const maxHp = (p: Progress) => C.player.maxHp + Math.floor(hearts(p) / 4) * 10 + p.shards * C.shop.shardHp;
export const maxMana = (p: Progress) => C.magic.maxMana + manaShards(p);
