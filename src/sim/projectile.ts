import { CONFIG as C } from '../data/config.ts';
import { clamp, dist3, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { Enemy } from './enemies/enemy.ts';

export type ProjectileKind = 'bolt' | 'charged' | 'crescent' | 'orb' | 'web' | 'egg' | 'berry' | 'sonic' | 'spark' | 'butterfly' | 'star' | 'bomb' | 'bouncer' | 'fire' | 'flask' | 'rock' | 'paint' | 'bucket' | 'missile' | 'seed' | 'brew' | 'bala' | 'tiro' | 'ancla' | 'burbuja' | 'plomo';
export interface Blast { r: number; damage: number; knock: number; source: string; /** Impulso si estalla junto a sus pies. */ boost?: number }
export interface ProjectileOptions {
  kind: ProjectileKind; owner: 'player' | 'enemy'; pos: V3; vel: V3; radius: number; damage: number; range: number;
  pierce?: boolean; target?: Enemy | null; gravity?: number; bounces?: number; source?: Enemy; water?: boolean; ghost?: boolean;
  /** Busca al enemigo más cercano a esta distancia, pasados `wait` segundos. */ seek?: number; wait?: number; to?: V3 | null;
  fuse?: number; /** Persigue al jugador a esta velocidad, pasados `wait` segundos. */ chase?: number; blast?: Blast; tint?: number; mana?: number; morph?: number;
  /** Frascos: charco que dejan y si encantan al alcanzado. */ acid?: { r: number; time: number; dps: number }; charm?: boolean;
  /** Qué pasa donde cae (semillas y pociones de la bruja). */ land?: (g: Game, at: V3) => void;
}

/** Proyectil esférico. `owner` decide a quién daña; reflejarlo lo cambia. */
export class Projectile {
  dead = false;
  t = 0;
  travelled = 0;
  readonly hit = new Set<Enemy>();
  dodged = new Set<Enemy>();
  target: Enemy | null;
  kind: ProjectileKind; owner: 'player' | 'enemy'; pos: V3; vel: V3; radius: number; damage: number; range: number; pierce: boolean;
  gravity: number; bounces: number; source: Enemy | null; water: boolean;
  /** Atraviesa el escenario (ondas sónicas). */
  ghost: boolean;
  readonly o: ProjectileOptions; private age = 0;
  constructor(o: ProjectileOptions) {
    this.o = o; this.kind = o.kind; this.owner = o.owner; this.pos = { ...o.pos }; this.vel = o.vel; this.radius = o.radius;
    this.damage = o.damage; this.range = o.range; this.pierce = !!o.pierce; this.target = o.target ?? null;
    this.gravity = o.gravity ?? 0; if (o.owner === 'enemy') { const k = C.enemies.shotSpeed; this.vel = { x: o.vel.x * k, y: o.vel.y * k, z: o.vel.z * k }; this.gravity *= k * k; } this.bounces = o.bounces ?? 0; this.source = o.source ?? null; this.water = !!o.water; this.ghost = !!o.ghost;
  }

  update(dt: number, g: Game): void {
    this.t += dt; this.age += dt; const o = this.o;
    if (o.fuse && this.age > o.fuse) { this.end(g, true); return; }
    if (o.seek && this.age > (o.wait ?? 0) && (!this.target || this.target.dead || this.hit.has(this.target))) this.target = g.nearestEnemy(this.pos, o.seek, (e) => !e.concealed && !this.hit.has(e));
    const sp = Math.hypot(this.vel.x, this.vel.y, this.vel.z);
    // Corrige un poco hacia su objetivo (la profundidad cuesta más de apuntar que el 2D).
    const goal = this.age <= (o.wait ?? 0) ? null : this.target && !this.target.dead && !this.hit.has(this.target) ? this.target.center : o.to ?? null;
    if (goal) {
      const c = goal, d = dist3(c, this.pos) || 1, k = clamp(dt * (this.kind === 'berry' || o.seek || o.to ? 11 : this.kind === 'fire' ? 9 : 5), 0, 1);
      if (o.to && c === o.to && d < 0.9) { this.end(g, true); return; }
      this.vel.x += ((c.x - this.pos.x) / d * sp - this.vel.x) * k;
      this.vel.y += ((c.y - this.pos.y) / d * sp - this.vel.y) * k;
      this.vel.z += ((c.z - this.pos.z) / d * sp - this.vel.z) * k;
    }
    if (o.chase && this.owner === 'enemy' && this.age > (o.wait ?? 0) && !g.player.dead) { const c = g.player.center, d = dist3(c, this.pos) || 1, k = clamp(dt * 2.6, 0, 1); for (const a of ['x', 'y', 'z'] as const) this.vel[a] += ((c[a] - this.pos[a]) / d * o.chase * C.enemies.shotSpeed - this.vel[a]) * k; }
    this.vel.y -= this.gravity * dt;
    const step = sp * dt;
    const wall = this.ghost ? null : g.physics.cast(this.pos, this.vel.x, this.vel.y, this.vel.z, step + this.radius * 0.5);
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt;
    this.travelled += step;
    if (wall && this.bounces > 0 && !(o.blast && g.props.fragile(this.pos, 1.6))) {
      const dot = this.vel.x * wall.nx + this.vel.y * wall.ny + this.vel.z * wall.nz;
      this.vel = { x: (this.vel.x - 2 * dot * wall.nx) * 0.8, y: (this.vel.y - 2 * dot * wall.ny) * 0.72, z: (this.vel.z - 2 * dot * wall.nz) * 0.8 };
      this.pos = { x: wall.x + wall.nx * this.radius, y: wall.y + wall.ny * this.radius, z: wall.z + wall.nz * this.radius };
      this.bounces--; g.emit('step', this.pos, { a: 0.3, kind: this.kind === 'bouncer' ? 'bomba' : 'baya' });
    } else if (wall || this.travelled > this.range) { this.end(g, !!wall); return; }
    if (this.owner === 'player') {
      if (g.props.touch(g, this.pos, this.radius) && !this.pierce) { this.end(g, true); return; }
      for (const e of g.enemies) {
        if (e.dead || this.hit.has(e) || !e.touchesSphere(this.pos, this.radius)) continue;
        this.hit.add(e);
        if (this.kind === 'berry') { e.berryBack(this, g); this.end(g, true); return; }
        if (this.kind === 'burbuja') g.trap(e);
        const l = Math.hypot(this.vel.x, this.vel.z) || 1;
        e.takeDamage(this.damage, { x: this.vel.x / l, z: this.vel.z / l }, this.kind === 'bolt' || this.kind === 'spark' || this.kind === 'star' || this.kind === 'plomo' ? 5 : this.kind === 'paint' ? 1.5 : 12, g, { source: this.water ? 'agua' : this.kind });
        if (o.mana) g.player.gainMana(o.mana); if (o.morph && g.rng.chance(o.morph)) g.morph(e); if (o.blast) { this.end(g, true); return; }
        if (this.kind === 'crescent') g.player.gainMana(0.5);
        if (!this.pierce) { this.dead = true; return; }
      }
    } else if (!g.player.dead && this.kind !== 'egg' && g.player.touchesSphere(this.pos, this.radius)) {
      const p = g.player;
      if (p.shieldT > 0) { if (p.amulets.has('espinas')) p.bristle(g, this.source ?? undefined); if (o.land) this.end(g, true); else this.reflect(g); return; }
      if (this.kind === 'web') {
        if (p.dashT > 0 || p.kit.invulnerable() || C.debug.godMode) return;
        if (p.kit.webproof) g.emit('cut', this.pos); else if (!p.kit.blocks(this.pos)) { p.webT = C.spider.webTime; p.endSprint(); g.emit('web', p.center, { text: '¡Enredado!' }); g.story?.tip('arana'); } else p.kit.onBlock(g, this.pos);
        this.dead = true; return;
      }
      const res = p.hurt(this.damage, this.pos, g, { projectile: true, shooter: this.source ?? undefined });
      if (res === 'ignored') return;
      if (res === 'blocked' && this.kind === 'berry') { this.reflect(g); return; }
      this.end(g, true);
    }
  }

  private end(g: Game, burst: boolean): void {
    if (this.dead) return;
    this.dead = true;
    if (this.o.land && this.owner === 'enemy') { this.o.land(g, { ...this.pos }); return; }
    if (this.o.blast && this.owner === 'player') { g.blast(this.pos, this.o.blast, this.o.tint); if (this.o.acid) g.spill(this.pos, this.o.acid); if (this.o.charm) g.charm(this.pos, this.o.blast.r); return; }
    if (this.kind === 'egg') { if (burst) g.hatch(this.pos); return; }
    g.emit(this.kind === 'berry' || this.kind === 'rock' || this.kind === 'missile' || this.kind === 'ancla' || this.kind === 'burbuja' ? 'pop' : 'fizzle', this.pos, { kind: this.kind, r: 1.4, color: this.kind === 'butterfly' || this.kind === 'spark' ? '#d8b8ff' : undefined });
    if (this.kind === 'bala') { g.emit('blast', this.pos, { r: C.canonero.blast, kind: 'bala' }); if (this.owner === 'enemy' && dist3(g.player.center, this.pos) < C.canonero.blast) g.player.hurt(this.damage, this.pos, g, { projectile: true, shooter: this.source ?? undefined }); else if (this.owner === 'player') g.areaDamage(this.pos, C.canonero.blast, this.damage, 10, 'bala', 8); }
    // Las bayas estallan: también dañan si caen cerca.
    if (this.kind === 'berry' && this.owner === 'enemy' && dist3(g.player.center, this.pos) < 1.7) g.player.hurt(this.damage, this.pos, g, { projectile: true });
  }

  /** Vuelve como proyectil del jugador, con el doble de daño, hacia el enemigo más cercano. */
  reflect(g: Game): void {
    const sp = Math.max(14, Math.hypot(this.vel.x, this.vel.y, this.vel.z)) * 1.3;
    this.owner = 'player'; this.damage *= 2; this.travelled = 0; this.hit.clear(); this.gravity = 0; this.bounces = 0; this.t = 0;
    this.target = this.source && !this.source.dead ? this.source : g.nearestEnemy(this.pos, 30, (e) => !e.concealed);
    const c = this.target?.center;
    const d = c ? { x: c.x - this.pos.x, y: c.y - this.pos.y, z: c.z - this.pos.z } : { x: -this.vel.x, y: 0, z: -this.vel.z };
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    this.vel = { x: d.x / l * sp, y: d.y / l * sp, z: d.z / l * sp };
    g.emit('reflect', this.pos);
  }
}
