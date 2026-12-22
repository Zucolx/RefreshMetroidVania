// Traduce los sucesos de la partida a sonidos, con volumen según la distancia.
import type { GameEvent } from '../sim/events.ts';
// @ts-ignore — módulos JS copiados de RE·IMAGE.
import { sfx } from './audio.js';

type Sfx = Record<string, (...a: unknown[]) => void>;
const S = sfx as Sfx;
const MAP: Partial<Record<GameEvent['type'], string | ((e: GameEvent) => void)>> = {
  jump: (e) => { if (e.kind !== 'enemy') S.jump(); }, doubleJump: 'doubleJump', highJump: 'highJump', land: (e) => { S.land(e.a ?? 0.4); }, dash: 'dash', sprint: 'sprint', step: () => { S.step('stone'); },
  skate: 'whoosh', skateEnd: 'clink', crash: () => { S.shockwave(); S.anchor(); },
  swing: 'slash', charged: () => { S.whoosh(); S.magicCharged(); }, chargeReady: 'chargeReady', hit: 'enemyHit', parry: 'parry', cut: 'clink', pogo: () => { S.parry(); S.jump(); }, kill: 'enemyDie',
  guardUp: 'shield', block: 'anchor', throw: 'whoosh', shieldBounce: 'anchor', catch: 'clack',
  bolt: 'magic', boltCharged: 'magicCharged', magicShield: 'shield', explosion: 'explosion', reflect: 'parry', noMana: 'noMana', shockwave: 'shockwave',
  hurt: 'hurt', hazard: 'hazard', ko: 'ko', respawn: 'respawn', potion: 'pickup', rest: 'save', meditate: 'meditate', recovered: 'recovered', denied: 'denied',
  howl: 'howl', bite: 'web', shoot: 'zap', aim: 'tick', stun: 'pop', lock: 'uiSelect', unlock: 'uiBack', recenter: 'swish',
};
export function playEvents(list: GameEvent[], x: number, z: number): void {
  for (const e of list) {
    if (Math.hypot(e.x - x, e.z - z) > 26) continue;
    const m = MAP[e.type];
    if (typeof m === 'string') S[m]?.(); else m?.(e);
  }
}
export const ui = { move: () => S.uiMove(), select: () => S.uiSelect(), back: () => S.uiBack(), pause: () => S.pause() };
