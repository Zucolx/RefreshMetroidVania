// Traduce los sucesos de la partida a sonidos, con volumen según la distancia.
import type { GameEvent } from '../sim/events.ts';
// @ts-ignore — módulos JS copiados de RE·IMAGE.
import { burst, lyre, ocarina, playNote, sfx, xylophone } from './audio.js';
// @ts-ignore
import { stinger } from './music.js';

/** Suelo que se pisa: cambia el sonido de los pasos. */
let ground = 'stone';
export const setGround = (g: 'stone' | 'grass' | 'wood'): void => { ground = g; };

type Sfx = Record<string, (...a: unknown[]) => void>;
const S = sfx as Sfx;
/** Notas seguidas, una detrás de otra. */
const arp = (inst: string, notes: number[], gap: number, dur: number, vel: number) => notes.forEach((n, i) => setTimeout(() => playNote(inst, n, { dur, vel: vel * (1 - i * 0.08), bus: 'sfx' }), i * gap * 1000));
/** Soplo de aire: planear, corrientes y soltar el gancho. */
const air = (dur: number, vol: number) => burst({ dur, freq: 700, type: 'bandpass', q: 0.9, vol, sweep: 2.2, attack: dur * 0.3 });
const MAP: Partial<Record<GameEvent['type'], string | ((e: GameEvent) => void)>> = {
  recovered: (e) => { if (e.kind !== 'hada') S.recovered(); },
  jump: (e) => { if (e.kind !== 'enemy') S.jump(); }, doubleJump: 'doubleJump', highJump: 'highJump', land: (e) => { S.land(e.a ?? 0.4); }, dash: 'dash', sprint: 'sprint', step: (e) => { if (e.kind === 'baya') S.pop(); else S.step(ground); },
  skate: 'whoosh', skateEnd: 'clink', crash: () => { S.shockwave(); S.anchor(); },
  cart: (e) => { if (e.kind === 'traca') { S.clack(); if (Math.random() < 0.4) S.step('stone'); } else if (e.kind === 'farol') { arp('bell', [76 + (e.a ?? 0) * 2, 83 + (e.a ?? 0) * 2], 0.05, 0.9, 0.5); S.clink(); } else if (e.kind === 'cae') { S.clack(); S.thud(); } else if (e.kind === 'sinvia') { S.creak(); S.whoosh(); } else if (e.kind === 'llega') { S.clink(); S.steam(); } else { S.gate(); S.clack(); } },
  clonk: (e) => { S.clink(); S.thud(); if (e.text) S.pop(); }, bowl: (e) => { if (e.kind === 'sale' || e.kind === 'rueda') { S.whoosh(); S.thud(); } else if (e.kind === 'hueso') { S.clack(); } else if (e.kind === 'pleno') { S.thud(); S.parry(); } else if (e.kind === 'gana') arp('bell', [72, 76, 79, 84, 88], 0.08, 1.2, 0.5); else if (e.kind === 'cuenta') S.clack(); else S.crunch(); },
  sandburst: (e) => { S.sand(); S.crunch(); if ((e.r ?? 0) > 3) { S.shockwave(); S.thud(); } }, furrow: () => { S.sand(); }, shell: () => { S.splash(); arp('bell', [79, 83, 86, 91], 0.16, 1.6, 0.35); },
  geyser: (e) => { if (e.kind === 'aviso') { S.steam(); } else { S.flame(); S.whoosh(); } }, basalt: () => { S.steam(); if (Math.random() < 0.5) S.crunch(); },
  swing: (e) => { if (e.kind === 'garra' || e.kind === 'garrafuego') { S.slash(); S.swish(); if (e.kind === 'garrafuego') S.flame(); } else if (e.kind === 'cola') { S.whoosh(); S.thud(); } else if (e.kind === 'metal') { S.whoosh(); S.clink(); } else S.slash(); }, charged: () => { S.whoosh(); S.magicCharged(); }, chargeReady: 'chargeReady', hit: 'enemyHit', parry: 'parry', cut: 'clink', pogo: () => { S.parry(); S.jump(); }, kill: 'enemyDie',
  guardUp: 'shield', block: 'anchor', throw: 'whoosh', shieldBounce: 'anchor', catch: 'clack',
  bolt: 'magic', boltCharged: 'magicCharged', magicShield: 'shield', explosion: (e) => { S.explosion(); if (e.kind === 'arena') { S.sand(); S.whoosh(); } }, reflect: 'parry', noMana: 'noMana', shockwave: 'shockwave',
  hurt: 'hurt', hazard: 'hazard', ko: 'ko', respawn: 'respawn', potion: 'pickup', rest: 'save', meditate: 'meditate', denied: 'denied',
  coin: (e) => { S.coin((e.a ?? 1) >= 5); }, pickup: (e) => { if (e.kind === 'amulet') { S.amulet(); stinger('amulet'); } else if (e.kind === 'ingredient') S.questItem(); else S.pickup(); }, chest: (e) => { if (e.kind === 'open') { S.treasure(); S.creak(); } else S.gate(); },
  crystal: () => { S.magicCharged(); S.recovered(); }, bell: (e) => { playNote('bell', [69, 73, 76][(e.a ?? 0) % 3], { dur: 1.8, vel: 0.7, bus: 'sfx' }); }, bounce: (e) => { S.squish(); if (e.kind === 'flan') S.pop(); S.doubleJump(); }, wind: () => air(0.7, 0.3), wisp: () => { playNote('glass', 84 + Math.floor(Math.random() * 3) * 4, { dur: 0.8, vel: 0.3, bus: 'sfx' }); },
  skin: (e) => { if (e.kind === 'piedra') S.anchor(); else if (e.kind === 'etereo') S.meditate(); else S.pop(); }, charm: 'questItem', puddle: 'steam', relic: () => { S.amulet(); stinger('amulet'); }, toll: (e) => { playNote('bell', [57, 57, 57][(e.a ?? 0) % 3], { dur: 4, vel: 0.62, bus: 'sfx' }); playNote('bell', 45, { dur: 5, vel: 0.44, bus: 'sfx' }); },
  seed: (e) => { arp('glass', e.kind === 'come' ? [88, 91] : [76, 83, 88], 0.07, 0.9, 0.34); }, lantern: (e) => { S.magicCharged(); S.recovered(); if (e.kind === 'fuente') stinger('amulet'); else arp('bell', [64, 71, 76, 80], 0.09, 2.4, 0.5); }, racer: (e) => { arp('celesta', e.kind === 'pillada' ? [79, 84, 88, 91] : [91, 86], 0.06, 0.6, 0.4); },
  paint: (e) => { if (e.kind === 'mezcla') playNote('xylo', [79, 83, 86][e.a ?? 0], { dur: 0.4, vel: 0.4, bus: 'sfx' }); else if (e.kind === 'onda') { S.whoosh(); S.squish(); } else if (e.kind === 'azul') { S.magicCharged(); S.clink(); } else if (e.kind === 'deshielo') S.crunch(); else { S.squish(); S.explosion(); } }, croak: (e) => { playNote('xylo', [67, 71, 74, 79][e.a ?? 0], { dur: 0.7, vel: 0.42, bus: 'sfx' }); playNote('clav', [43, 47, 50, 55][e.a ?? 0], { dur: 0.35, vel: 0.26, bus: 'sfx' }); },
  hover: () => { S.meditate(); S.whoosh(); }, surf: (e) => { if (e.kind === 'metal') { S.anchor(); S.zap(); } else { S.steam(); S.whoosh(); } }, zap: (e) => { if (e.kind === 'suelto') { if (Math.random() < 0.3) S.zap(); } else S.zap(); }, bubble: (e) => { if (e.kind === 'suelta') { if (Math.random() < 0.12) S.bubble?.(); return; } if (e.kind === 'aviso' || e.kind === 'muelle') { S.bubble?.(); S.tick(); return; } if (e.kind === 'rafaga') { S.bubble?.(); air(0.14, 0.2); return; } S.pop(); if (e.kind === 'entra') S.squish(); }, spray: () => { burst({ dur: 0.16, freq: 1500, type: 'bandpass', q: 0.7, vol: 0.1, sweep: 0.6, attack: 0.01 }); }, dive: (e) => { S.splash(); if (e.kind !== 'brazada') S.bubble?.(); }, beacon: () => { S.magicCharged(); S.recovered(); stinger('amulet'); arp('bell', [57, 64, 69, 76], 0.18, 2, 0.4); }, hoop: (e) => { if (e.kind === 'falla') S.denied(); else if (e.kind === 'meta') stinger('victory'); else playNote('glass', 76 + ((e.a ?? 0) % 8) * 2, { dur: 0.7, vel: 0.4, bus: 'sfx' }); }, sight: 'tick', hurl: 'whoosh', slam: (e) => { S.thud(); S.anchor(); if (e.kind === 'chispas') S.zap(); }, compass: (e) => { playNote('celesta', 79 + Math.round((e.a ?? 0) * 3) * 2, { dur: 0.5, vel: 0.16 + (e.a ?? 0) * 0.2, bus: 'sfx' }); },
  idle: (e) => { switch (e.kind) {
    case 'piedra': S.scrape(); break; case 'ocarina': ocarina(e.a ?? 0, { dur: e.r ?? 0.4 }); break; case 'pagina': S.page(); break; case 'lira': lyre(e.a ?? 0, { vol: 0.09, bright: true }); break;
    case 'tornillo': case 'puntada': S.tick(); break; case 'uf': S.steam(); break; case 'giro': case 'brocha': S.swish(); break; case 'burbuja': S.bubble?.(); break; case 'eureka': S.pop(); S.questItem(); break; case 'frasco': S.clink(); break;
    case 'obra': S.questItem(); break; case 'derrite': S.squish(); break; case 'xilo': xylophone(e.a ?? 0, { vol: 0.17 }); break; case 'chispa': if (Math.random() < 0.7) S.zap(); break; case 'idea': S.zap(); S.recovered(); break;
    case 'hoja': S.swish(); S.clink(); break; case 'filo': S.clink(); break; case 'rasga': S.web(); S.crunch(); break; case 'aullido': S.howl(); break; case 'nueva': S.pickup(); break; case 'come': S.bubble?.(); break; case 'aplauso': for (let i = 0; i < 6; i++) setTimeout(() => S.clap(), i * 105 + Math.random() * 40); break;
  } },
  swap: 'swap', entry: 'whoosh', quake: () => { S.shockwave(); S.thud(); }, spark: () => S.magic(), burst: () => { S.magicCharged(); }, gust: (e) => { S.whoosh(); if ((e.r ?? 0) > 3) S.jump(); }, glide: () => air(0.55, 0.26), fairies: 'questItem', whip: () => { S.slash(); S.clack(); }, bomb: 'tick', blast: (e) => { if (e.kind === 'fusil') S.rifle(); else if (e.kind === 'canon') S.cannon(); else S.explosion(); }, hook: 'thwip', latch: 'clack', release: () => air(0.22, 0.24), rocket: () => { S.explosion(); S.whoosh(); }, fire: 'flame', burn: () => { S.flame(); S.steam(); }, break: () => { S.crunch(); S.explosion(); }, morph: 'squish', arena: (e) => { if (e.kind === 'abre') stinger('victory'); else { S.gate(); S.bossRoar(); } }, wave: 'zap', star: () => { S.upgrade('forge'); },
  web: 'web', pop: (e) => { if (e.kind === 'slime' || e.kind === 'rosa') S.squish(); else S.pop(); }, reveal: () => { S.crunch(); S.creak(); }, splash: 'splash', swim: (e) => { if (e.a) burst({ dur: 0.22, freq: 620, type: 'lowpass', vol: 0.09, sweep: 0.5 }); }, next: 'dialogNext', door: (e) => { if (e.kind === 'raices') { S.gate(); S.creak(); } else S.door(); }, buy: () => { S.coin(true); S.pickup(); }, sonic: 'whisper', toast: 'toast', quest: (e) => { if (e.kind === 'done') stinger('victory'); else S.questItem(); }, omen: () => { stinger('omen'); S.bossRoar(); },
  ember: (e) => { if (e.a) S.steam(); else { S.flame(); S.pop(); } }, phantom: () => { S.slash(); S.clink(); }, spikes: (e) => { if (e.kind === 'seca') { S.crunch(); S.creak(); } else { S.crunch(); S.whoosh(); } }, brew: () => { S.clink(); S.splash(); S.steam(); },
  weapon: () => { S.swish(); S.clink(); }, rifle: () => S.rifle(), cannon: () => { S.cannon(); S.thud(); }, parrot: (e) => { if (e.kind !== 'habla') S.eagle(); if (e.kind === 'zarpa') S.hit(); },
  howl: (e) => { if (e.kind === 'bruja') S.cackle(); else if (e.kind === 'hiena') { S.cackle(); } else if (e.kind === 'lagarto') { S.howl(); S.thud(); S.shockwave(); } else if (e.kind === 'corto') S.flame(); else if (e.kind === 'aguila') S.eagle(); else if (e.kind === 'tiburon') { S.bossRoar(); S.splash(); } else if (e.kind === 'lejos') S.howl(); else if (e.kind === 'troll') { S.howl(); S.thud(); } else if (e.kind === 'escorpion') { S.cackle(); S.clack(); S.shockwave(); } else S.howl(); }, bite: (e) => { if (e.kind === 'tiburon') { S.crunch(); S.clack(); S.thud(); } else if (e.kind === 'pirana') { S.clack(); S.splash(); } else if (e.kind === 'pinza') { S.clack(); S.clink(); } else S.web(); }, shoot: 'zap', aim: 'tick', stun: 'pop', lock: 'uiSelect', unlock: 'uiBack', recenter: 'swish',
};
export function playEvents(list: GameEvent[], x: number, z: number): void {
  for (const e of list) {
    if (Math.hypot(e.x - x, e.z - z) > 26) continue;
    const m = MAP[e.type];
    if (typeof m === 'string') S[m]?.(); else m?.(e);
  }
}
export const ui = { move: () => S.uiMove(), select: () => S.uiSelect(), back: () => S.uiBack(), pause: () => S.pause() };
