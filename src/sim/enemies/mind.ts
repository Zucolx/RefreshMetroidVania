// La cabeza de los enemigos, igual para todos: con qué prisa piensan, cómo se
// reparten alrededor, cuándo esquivan, cuándo aprovechan un descuido y cuándo
// se quitan de en medio. Cada tipo sigue teniendo sus propios ataques.
import { CONFIG as C } from '../../data/config.ts';
import { dist2, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Enemy } from './enemy.ts';

/** Estados sin pelea, y estados que el jugador tiene que poder leer: ahí no se acelera nada. */
const CALM = new Set(['idle', 'return', 'walk', 'hidden', 'hiding', 'lurk', 'sleep', 'wait', 'salute']), FREE = new Set(['chase', 'aware', 'charge', 'push', 'turn', 'watch', 'stalk', 'circle', 'orbit']);
export const atPeace = (state: string): boolean => CALM.has(state);
const WARN = new Set(['windup', 'aim', 'crouch', 'mark', 'ready']);
/** Los que ya miden sus tiempos con la fiereza de su tierra. */
const OWN = new Set(['orc', 'armadillo', 'troll', 'eagle', 'fairy', 'blackFairy', 'patroller', 'wolf', 'shooter']);
/** Los que no se mueven del sitio, los que corren pesado y los que van a saltos. */
const ROOTED = new Set(['bramble', 'cage', 'spiderling']), HEAVY = new Set(['troll', 'golem', 'vinetreant', 'treant', 'orc', 'armor']), HOPS = new Set(['greenSlime', 'spider', 'marioneta']);
/** Cuánto más lejos ve quien aún no te ha visto. */
export const keen = (e: Enemy): number => (OWN.has(e.type) || !CALM.has(e.state) ? 1 : e.fierce.sight);
/** Los que tienen piernas para apartarse. */
const AGILE = new Set(['pirata', 'goblin', 'palegob', 'sparkgob', 'wolf', 'hyena', 'lizard', 'orc', 'shooter', 'spider']);

export class Mind {
  private rallied = false; private dodgeCd = 1.5; private evade = 0; private shy = 0; private hits = 0; private hitT = 0; private side = Math.random() < 0.5 ? -1 : 1; private seen: object | null = null; private think = 0;
  /** Empujón que se suma a lo que quiera hacer: abrirse para rodear. */ drift: { x: number; z: number } | null = null; /** Cuánto más rápido corre mientras busca. */ pace = 1; /** Apunta un poco por delante de quien corre. */ tilt: { x: number; z: number } | null = null;
  /** Llamado por otro: no vuelve a llamar. */ called = false;
  get dodging(): boolean { return this.evade > 0; }

  /** Va corriendo hacia quien le ha señalado el Ojo. Al llegar cerca, vuelve a pelear como siempre. */
  private pursue(e: Enemy, g: Game, ux: number, uz: number, dt: number): number {
    const v = HEAVY.has(e.type) ? C.gaze.heavy : C.gaze.run, p = g.player.pos; e.face(p.x, p.z, 9, dt);
    if (e.flying) { const k = Math.min(1, dt * 5); e.vel.x += (ux * v - e.vel.x) * k; e.vel.z += (uz * v - e.vel.z) * k; e.vel.y += (Math.max(-7, Math.min(7, (p.y + 2.4 - e.pos.y) * 1.6)) - e.vel.y) * k; return 0; }
    const w = e.onGround && e.blocked(g, ux, uz, 2.4); if (w === 'wall' || w && g.rng.next() < 0.5) { e.vel.y = 15; e.onGround = false; this.side = g.rng.next() < 0.5 ? -1 : 1; } else if (e.onGround && HOPS.has(e.type)) { e.vel.y = 7.5; e.onGround = false; }
    // Un rodeo corto si lo que tiene delante no se salta
    const q = w ? 0.8 * this.side : 0; e.steer((ux + uz * q) * v, (uz - ux * q) * v, e.onGround ? 46 : 16, dt); return 0;
  }
  /** Antes de pensar. Devuelve por cuánto se multiplica su tiempo, o 0 si este cuadro lo gobierna la esquiva. */
  before(e: Enemy, dt: number, g: Game): number {
    const M = C.mind, p = g.player, st = e.state, calm = CALM.has(st), free = FREE.has(st); this.dodgeCd -= dt; this.shy -= dt; if ((this.hitT -= dt) < 0) this.hits = 0; this.drift = null; this.pace = 1;
    if (calm) { this.rallied = this.called = false; return 1; } if (g.story?.busy) return 1;
    if (!this.rallied) { this.rallied = true; if (!this.called && !e.boss) e.shout(g); }
    if (e.boss) return free ? M.boss : 1;
    if (this.evade > 0) { this.evade -= dt; e.brake(dt, 4); return 0; }
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 0.01; if (e.huntT > 0 && d > C.gaze.near && free && !p.dead && !ROOTED.has(e.type)) return this.pursue(e, g, dx / d, dz / d, dt); if (p.dead || d > 26) return 1;
    if (this.dodge(e, g, dx / d, dz / d, d, free)) return 0;
    const own = OWN.has(e.type); if (!free) { if (WARN.has(st)) this.tilt = { x: p.vel.x * M.lead * 0.3, z: p.vel.z * M.lead * 0.3 };  return !own && WARN.has(st) ? 1 / e.fierce.warn : 1; } if (!own && !e.flying) this.pace = e.fierce.speed; const holds = g.holds(e);
    // A tiro y sin poder llegar: en vez de comérselos quieto, se aparta.
    if (this.shy > 0 && e.onGround) { this.drift = this.safe(e, g, -dx / d * 5 - dz / d * 4 * this.side, -dz / d * 5 + dx / d * 4 * this.side); this.pace = this.drift ? 0 : 0.4; }
    else if (!holds && !e.flying && !e.solid && e.onGround && d < 9 && (this.think -= dt) < 0.12) { if (this.think < 0) { this.think = 0.24; } this.drift = this.fan(e, g, dx, dz, d); }
    // Beber una poción o recuperarse de un golpe delante de ellos es invitarlos.
    const open = p.potionCd > C.potion.cooldown - 0.9 && d < 9; return (own ? 1 : e.fierce.haste) * (open ? M.punish : 1);
  }
  /** Rodear: cada uno se separa del compañero que tiene más cerca visto desde el jugador. */
  private fan(e: Enemy, g: Game, dx: number, dz: number, d: number): { x: number; z: number } | null {
    const p = g.player.pos, a = Math.atan2(-dx, -dz); let push = 0; for (const o of g.enemies) { if (o === e || o.dead || o.flying || o.solid || dist2(o.pos, p) > 10) continue; let q = a - Math.atan2(o.pos.x - p.x, o.pos.z - p.z); q = Math.atan2(Math.sin(q), Math.cos(q)); const w = C.mind.spread; if (Math.abs(q) < w) push += (q >= 0 ? 1 : -1) * (1 - Math.abs(q) / w); }
    if (Math.abs(push) < 0.12) return null; const v = Math.max(-1, Math.min(1, push)) * C.mind.flank; return this.safe(e, g, -dz / d * v, dx / d * v);
  }
  private safe(e: Enemy, g: Game, x: number, z: number): { x: number; z: number } | null { if (e.blocked(g, x, z, 1.6)) { this.side *= -1; return null; } return { x, z }; }
  /** Ve venir un tajo o un disparo y se aparta. Nunca en mitad de un ataque, ni dos a la vez. */
  private dodge(e: Enemy, g: Game, ux: number, uz: number, d: number, free: boolean): boolean {
    const M = C.mind, p = g.player; if (!free || this.dodgeCd > 0 || !e.onGround || !AGILE.has(e.type) || e.heavy || e.slowT > 0 || e.fierce.haste <= 1 || g.time - g.dodged < M.groupEvery) return false;
    const atk = p.kit.atk; let why: object | null = null, chance = 0, bx = 0, bz = 0; if (atk && atk !== this.seen && atk.t < 0.09 && d < 3.1) { const f = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) }; if (-(ux * f.x + uz * f.z) > 0.3) { why = atk; chance = M.dodge; bx = -ux; bz = -uz; } }
    if (!why) for (const q of g.projectiles) if (q.owner === 'player' && q !== this.seen) { const x = e.pos.x - q.pos.x, z = e.pos.z - q.pos.z, l = Math.hypot(x, z), v = Math.hypot(q.vel.x, q.vel.z); if (l > 5 || l < 1.2 || v < 6 || (x * q.vel.x + z * q.vel.z) / (l * v) < 0.93) continue; why = q; chance = M.shots; break; }
    if (!why) return false; this.seen = why; if (!g.rng.chance(chance)) return false;
    const s = this.side; this.side *= -1; for (const [k, back] of [[s, 0.5], [-s, 0.5], [0, 1]] as const) { let x = -uz * k + bx * back, z = ux * k + bz * back; const l = Math.hypot(x, z); if (l < 0.1) continue; x /= l; z /= l; if (e.blocked(g, x, z, 1.6)) continue; this.evade = 0.3; this.dodgeCd = M.dodgeEvery * g.rng.range(0.8, 1.4); g.dodged = g.time; e.onGround = false; e.vel = { x: x * 10.5, y: 6.5, z: z * 10.5 }; g.emit('dash', e.center, { kind: 'enemy' }); g.story?.tip('esquivan'); return true; } return false;
  }
  /** Le han dado: si es de lejos y no puede devolverla, se acuerda. */
  hurt(e: Enemy, g: Game): void { const p: V3 = g.player.pos, d = dist2(p, e.pos); if (e.boss || e.flying) return; if (d > 6 && (p.y - e.pos.y > 2.4 || g.player.gliding)) { this.hits++; this.hitT = 5; if (this.hits >= 2) { this.shy = C.mind.shy; this.hits = 0; } } }
}
/** Adónde estará el jugador cuando llegue un disparo a esta velocidad. */
export function lead(g: Game, from: V3, speed: number): V3 { const p = g.player, c = p.center, t = Math.min(0.9, Math.hypot(c.x - from.x, c.y - from.y, c.z - from.z) / (speed * C.enemies.shotSpeed)) * C.mind.lead; return { x: c.x + p.vel.x * t, y: c.y, z: c.z + p.vel.z * t }; }
