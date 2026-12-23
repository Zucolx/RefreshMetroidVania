// Golpes cuerpo a cuerpo comunes: barrido con parry y pisotón que rebota.
import { CONFIG as C } from '../../data/config.ts';
import { dist2, dist3, wrap, yawOf } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Player } from '../player.ts';
import type { Attack } from './kit.ts';

export interface Sweep { range: number; half: number; damage: number; knock: number; lift?: number; high: number; source: string }
/** Un paso de barrido: para a quien brilla, golpea una vez a cada uno y corta proyectiles. */
export function sweep(g: Game, p: Player, a: Attack, o: Sweep): void {
  const y0 = p.pos.y - 0.6, y1 = p.pos.y + p.height + o.high, yaw = p.faceYaw ?? p.yaw; g.props.strike(g, p.center, yaw, o.range, o.half, y0, y1, a.props);
  for (const e of g.sector(p.center, yaw, o.range + 0.6, o.half, y0, y1)) if (e.parryT > 0 && !a.parried.has(e)) { a.parried.add(e); a.hit.add(e); e.onParried(g); p.gainMana(1); p.invulnT = Math.max(p.invulnT, 0.3); e.vel.x += Math.sin(yaw) * 9; e.vel.z += Math.cos(yaw) * 9; g.hitstop = Math.max(g.hitstop, 0.12); g.emit('parry', { x: (e.pos.x + p.pos.x) / 2, y: p.pos.y + 1.1, z: (e.pos.z + p.pos.z) / 2 }, { text: '¡Parry!' }); }
  for (const e of g.sector(p.center, yaw, o.range, o.half, y0, y1)) {
    if (a.hit.has(e)) continue; a.hit.add(e); const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1; e.takeDamage(o.damage, { x: dx / d, z: dz / d }, o.knock, g, { source: o.source, melee: true, lift: o.lift }); p.gainMana(C.sword.manaOnHit); g.hitstop = Math.max(g.hitstop, C.sword.hitstop); if (!p.onGround) p.vel.y = Math.max(p.vel.y, 5);
  }
  for (const pr of g.projectiles) { if (pr.owner !== 'enemy' || pr.dead || pr.pos.y < y0 || pr.pos.y > y1) continue; const dx = pr.pos.x - p.pos.x, dz = pr.pos.z - p.pos.z; if (Math.hypot(dx, dz) > o.range + pr.radius || Math.abs(wrap(yawOf(dx, dz) - yaw)) > o.half) continue; if (pr.kind === 'berry') { pr.reflect(g); g.hitstop = Math.max(g.hitstop, 0.08); continue; } pr.dead = true; g.emit('cut', pr.pos); }
}
/** Golpe hacia abajo: si toca algo, rebota. Devuelve true en ese instante. */
export function stomp(g: Game, p: Player, a: Attack, damage: number, source: string): boolean {
  if (a.done) return false; const R = C.pogo.range, e = g.enemies.filter((q) => !q.dead && dist2(q.pos, p.pos) < 2.6 + q.radius && q.pos.y < p.pos.y + 0.5 && q.pos.y + q.height > p.pos.y - R).sort((x, y) => dist2(x.pos, p.pos) - dist2(y.pos, p.pos))[0]; if (e) { p.vel.x += (e.pos.x - p.pos.x) * 1.2; p.vel.z += (e.pos.z - p.pos.z) * 1.2; }
  let hit = false; if (e && dist2(e.pos, p.pos) < e.radius + 1 && p.pos.y - (e.pos.y + e.height) < 0.9) { e.takeDamage(damage, { x: 0, z: 0 }, 0, g, { source, melee: true }); p.gainMana(C.sword.manaOnHit); hit = true; }
  for (const pr of g.projectiles) if (pr.owner === 'enemy' && !pr.dead && dist3(pr.pos, p.pos) < 1.5) { pr.dead = true; g.emit('cut', pr.pos); hit = true; } if (!hit && g.props.touch(g, { x: p.pos.x, y: p.pos.y - 0.4, z: p.pos.z }, 0.5)) hit = true; if (!hit) return false;
  a.done = true; p.vel.y = C.pogo.bounceVel; p.onGround = false; p.jumping = false; p.refreshAir(); p.invulnT = Math.max(p.invulnT, 0.12); g.hitstop = Math.max(g.hitstop, C.sword.hitstop); g.emit('pogo', p.pos); return true;
}
