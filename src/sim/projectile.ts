import { clamp, dist3, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { Enemy } from './enemies/enemy.ts';

export type ProjectileKind = 'bolt' | 'charged' | 'crescent' | 'orb';

/** Proyectil esférico. `owner` decide a quién daña; reflejarlo lo cambia. */
export class Projectile {
  dead = false;
  t = 0;
  travelled = 0;
  readonly hit = new Set<Enemy>();
  dodged = new Set<Enemy>();
  target: Enemy | null = null;
  kind: ProjectileKind; owner: 'player' | 'enemy'; pos: V3; vel: V3; radius: number; damage: number; range: number; pierce: boolean;
  constructor(o: { kind: ProjectileKind; owner: 'player' | 'enemy'; pos: V3; vel: V3; radius: number; damage: number; range: number; pierce?: boolean; target?: Enemy | null }) {
    this.kind = o.kind; this.owner = o.owner; this.pos = { ...o.pos }; this.vel = o.vel; this.radius = o.radius;
    this.damage = o.damage; this.range = o.range; this.pierce = !!o.pierce; this.target = o.target ?? null;
  }

  update(dt: number, g: Game): void {
    this.t += dt;
    const sp = Math.hypot(this.vel.x, this.vel.y, this.vel.z);
    // Corrige un poco hacia su objetivo (la profundidad cuesta más de apuntar que el 2D).
    if (this.target && !this.target.dead && !this.hit.has(this.target)) {
      const c = this.target.center, d = dist3(c, this.pos) || 1, k = clamp(dt * 5, 0, 1);
      this.vel.x += ((c.x - this.pos.x) / d * sp - this.vel.x) * k;
      this.vel.y += ((c.y - this.pos.y) / d * sp - this.vel.y) * k;
      this.vel.z += ((c.z - this.pos.z) / d * sp - this.vel.z) * k;
    }
    const step = sp * dt;
    const wall = g.physics.cast(this.pos, this.vel.x, this.vel.y, this.vel.z, step + this.radius * 0.5);
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt;
    this.travelled += step;
    if (wall || this.travelled > this.range) { this.dead = true; g.emit('fizzle', this.pos, { kind: this.kind }); return; }
    if (this.owner === 'player') {
      for (const e of g.enemies) {
        if (e.dead || this.hit.has(e) || !e.touchesSphere(this.pos, this.radius)) continue;
        this.hit.add(e);
        const l = Math.hypot(this.vel.x, this.vel.z) || 1;
        e.takeDamage(this.damage, { x: this.vel.x / l, z: this.vel.z / l }, this.kind === 'bolt' ? 5 : 12, g, { source: this.kind });
        if (this.kind === 'crescent') g.player.gainMana(0.5);
        if (!this.pierce) { this.dead = true; return; }
      }
    } else if (!g.player.dead && g.player.touchesSphere(this.pos, this.radius)) {
      const p = g.player;
      if (p.shieldT > 0) { this.reflect(g); return; }
      const res = p.hurt(this.damage, this.pos, g, { projectile: true });
      if (res !== 'ignored') { this.dead = true; g.emit('fizzle', this.pos, { kind: this.kind }); }
    }
  }

  /** Vuelve como proyectil del jugador, con el doble de daño, hacia el enemigo más cercano. */
  reflect(g: Game): void {
    const sp = Math.hypot(this.vel.x, this.vel.y, this.vel.z) * 1.3;
    this.owner = 'player'; this.damage *= 2; this.travelled = 0; this.hit.clear();
    this.target = g.nearestEnemy(this.pos, 30);
    const c = this.target?.center;
    const d = c ? { x: c.x - this.pos.x, y: c.y - this.pos.y, z: c.z - this.pos.z } : { x: -this.vel.x, y: 0, z: -this.vel.z };
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    this.vel = { x: d.x / l * sp, y: d.y / l * sp, z: d.z / l * sp };
    g.emit('reflect', this.pos);
  }
}
