// Electricidad del Slime Metálico: descargas, rayos en cadena y la esfera Tesla.
import { CONFIG as C } from '../data/config.ts';
import { dist3, type V3 } from '../core/math.ts';
import type { Enemy } from './enemies/enemy.ts';
import type { Game } from './game.ts';

/** Descarga: a quien la Slime Rosa ha manchado de pintura le duele más. */
export function shock(g: Game, e: Enemy, dmg: number, dir: { x: number; z: number }, knock: number, melee = false): void {
  const wet = e.paintT > 0; if (wet) g.emit('paint', e.center, { kind: 'chispa', r: 1 }); e.takeDamage(dmg * (wet ? C.metal.paintBonus : 1), dir, knock, g, { source: 'rayo', melee });
}
/** Puede dejar tieso a quien no sea un jefe. */
export function numb(g: Game, e: Enemy, chance: number, time: number, text: string): void { if (e.dead || e.spawn.elite || !g.rng.chance(chance)) return; e.stun = Math.max(e.stun, time); g.releaseToken(e); g.emit('stun', e.center, { text }); }
/** Rayos desde un punto a los enemigos cercanos a la vista. Devuelve a cuántos alcanza. */
export function arcs(g: Game, at: V3, o: { mult?: number; stun?: number } = {}): number {
  const M = C.metal, near = g.enemies.filter((e) => !e.dead && !e.concealed && e.charmT <= 0 && dist3(e.center, at) - e.radius < M.orbRadius && g.physics.sees(at, e.center)).sort((a, b) => dist3(a.center, at) - dist3(b.center, at)).slice(0, M.orbTargets);
  for (const e of near) { const c = e.center, d = dist3(c, at) || 1; g.emit('zap', at, { to: c }); shock(g, e, M.orbDamage * (o.mult ?? 1), { x: (c.x - at.x) / d, z: (c.z - at.z) / d }, 2); if (o.stun) numb(g, e, o.stun, M.coilStunTime, '¡Aturdido!'); }
  if (!near.length) { const a = g.rng.range(0, 6.28); g.emit('zap', at, { to: { x: at.x + Math.sin(a) * 1.5, y: at.y + g.rng.range(-1, 1), z: at.z + Math.cos(a) * 1.5 }, kind: 'suelto' }); }
  return near.length;
}

/** Avanza despacio soltando rayos y se queda pegada a los jefes. */
export class Orb {
  pos: V3; vel: V3; life: number = C.metal.orbTime; t = 0; dead = false; stuck: Enemy | null = null; private zapT = 0.2; private off: V3 = { x: 0, y: 0, z: 0 };
  constructor(pos: V3, dir: V3) { const v = C.metal.orbSpeed; this.pos = { ...pos }; this.vel = { x: dir.x * v, y: dir.y * v, z: dir.z * v }; }
  update(dt: number, g: Game): void {
    const M = C.metal; this.t += dt; this.life -= dt; this.zapT -= dt; if (this.life <= 0) { this.dead = true; g.emit('fizzle', this.pos, { color: '#ffe23a' }); return; }
    if (this.stuck?.dead) this.stuck = null;
    if (this.stuck) { const c = this.stuck.center; this.pos = { x: c.x + this.off.x, y: c.y + this.off.y, z: c.z + this.off.z }; }
    else {
      const v = Math.hypot(this.vel.x, this.vel.y, this.vel.z), w = v > 0.1 ? g.physics.cast(this.pos, this.vel.x / v, this.vel.y / v, this.vel.z / v, v * dt + 0.6) : null;
      if (w) this.vel = { x: 0, y: 0, z: 0 }; else { this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt; }
      const b = g.enemies.find((e) => !e.dead && e.spawn.elite && dist3(e.center, this.pos) < e.radius * e.scale + 0.9); if (b) { const c = b.center; this.stuck = b; this.off = { x: this.pos.x - c.x, y: this.pos.y - c.y, z: this.pos.z - c.z }; }
    }
    if (this.zapT <= 0) { this.zapT = M.orbEvery; arcs(g, this.pos, { mult: this.stuck ? M.orbBossMult : 1 }); }
  }
}
