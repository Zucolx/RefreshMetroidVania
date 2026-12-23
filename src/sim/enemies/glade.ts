// Enemigos del Claro: la polilla, que acude a la luz; la Polilla lunar de la
// Crisálida, y el Esgrimista, que no es enemigo pero sí un buen rival.
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';

/** Polilla: revolotea, brilla y se lanza en picado. Si llevas una semilla de luz, te ve de lejos. */
export class Moth extends Enemy {
  protected a: number; protected w: number; protected cd: number; protected aim: V3 = { x: 0, y: 0, z: 0 }; private struck = false;
  constructor(g: Game, s: Spawn, hp = C.moth.hp) {
    super(g, s, 0.5, 0.9, hp); this.type = 'moth'; this.flying = true; this.a = g.rng.range(0, 6); this.w = g.rng.chance(0.5) ? 0.9 : -0.9; this.cd = g.rng.range(0.8, 2);
    if (s.y === undefined) { this.pos.y += 2.2; this.home.y += 2.2; }
  }
  get stats() { return C.moth; }
  /** Desde dónde te ve: la luz las llama. */
  protected reach(g: Game): number { return g.seeds.carry ? C.moth.lightRange : C.moth.range; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 1.1; this.vel = { x: 0, y: 0, z: 0 }; }
  protected floor(g: Game, p: V3): number { return g.physics.ground(p.x, p.y + 3, p.z, 30)?.y ?? p.y - 2; }
  protected fly(to: V3, rate: number, max: number, dt: number): void { for (const k of ['x', 'y', 'z'] as const) this.vel[k] = approach(this.vel[k], clamp((to[k] - this.pos[k]) * 3.4, -max, max), rate * dt); }
  think(dt: number, g: Game): void {
    const M = this.stats, p = g.player, c = p.center, d = dist3(c, this.center); this.timer -= dt; this.cd -= dt * (g.seeds.carry ? 1.6 : 1);
    switch (this.state) {
      case 'idle': {
        this.fly({ x: this.home.x + Math.sin(this.t * 0.6) * 2.4, y: this.home.y + Math.sin(this.t * 1.9) * 0.6, z: this.home.z + Math.cos(this.t * 0.47) * 2.4 }, 30, 5, dt); this.yaw = yawOf(this.vel.x, this.vel.z);
        if (!p.dead && !g.story?.busy && d < this.reach(g) && g.physics.sees(this.center, c)) { this.state = 'chase'; this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); g.story?.tip('polilla'); g.emit('alert', this.center); } break;
      }
      case 'chase': {
        if (p.dead || d > this.reach(g) * 1.7 || dist2(this.pos, this.home) > 60) { this.state = 'idle'; g.releaseToken(this); break; }
        this.a += this.w * dt; if (g.rng.chance(dt * 0.35)) this.w *= -1; const r = 4.6 + Math.sin(this.t * 1.3) * 1.1, to = { x: p.pos.x + Math.sin(this.a) * r, y: p.pos.y + 2.5 + Math.sin(this.t * 2.6) * 0.45, z: p.pos.z + Math.cos(this.a) * r };
        to.y = Math.max(to.y, this.floor(g, { ...to, y: p.pos.y }) + 1.1); this.fly(to, 46, 9.5, dt); this.face(p.pos.x, p.pos.z, 9, dt);
        if (this.cd <= 0 && d < 9 && !g.story?.busy && g.takeToken(this)) { this.state = 'windup'; this.timer = M.windup; g.emit('aim', this.center); } break;
      }
      case 'windup':
        // Se encoge hacia atrás y brilla: es el momento de cortarla.
        this.face(p.pos.x, p.pos.z, 12, dt); { const f = this.forward; this.fly({ x: this.pos.x - f.x, y: this.pos.y + 0.35, z: this.pos.z - f.z }, 40, 3, dt); } if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.24);
        if (this.timer <= 0) this.dive(g); break;
      case 'dive': {
        if (!this.struck && d < 1.35 * this.scale ** 0.6 + 0.2) { this.struck = true; p.hurt(M.damage, this.center, g, { attacker: this }); }
        if (this.timer <= 0 || this.pos.y < this.floor(g, this.pos) + 0.35) { this.vel.y = Math.max(0, this.vel.y); this.landed(g); } break;
      }
      case 'recover': this.fly({ x: this.pos.x, y: this.floor(g, this.pos) + 0.7, z: this.pos.z }, 34, 4, dt); if (this.timer <= 0) { this.state = 'chase'; this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); } break;
    }
  }
  protected dive(g: Game): void {
    const M = this.stats, c = g.player.center, v = g.player.vel, o = this.center; this.aim = { x: c.x + v.x * 0.12, y: c.y - 0.1, z: c.z + v.z * 0.12 }; const d = dist3(this.aim, o) || 1; this.vel = { x: (this.aim.x - o.x) / d * M.dive, y: (this.aim.y - o.y) / d * M.dive, z: (this.aim.z - o.z) / d * M.dive };
    this.state = 'dive'; this.timer = d / M.dive + 0.16; this.struck = false; this.attackId++; this.yaw = yawOf(this.vel.x, this.vel.z); g.emit('bite', this.center, { kind: 'polilla' });
  }
  protected landed(g: Game): void { this.state = 'recover'; this.timer = this.stats.rest; this.cd = this.stats.cooldown * g.rng.range(0.8, 1.3); g.releaseToken(this); }
}

/** Polilla lunar: tres picados y se posa a descansar; aletea ondas que se saltan y llama a su nube. */
export class MoonMoth extends Moth {
  private dives = 0; private gustCd = 5; private called = false; private busyT = 0;
  constructor(g: Game, s: Spawn) { super(g, s, C.moonMoth.hp); this.knockMult = 0; }
  get stats() { return C.moonMoth; }
  protected reach(): number { return 60; }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { super.takeDamage(d, dir, k, g, { ...o, stun: 0, lift: 0, fling: 0 }); }
  onParried(g: Game): void { super.onParried(g); this.dives = 0; this.stun = Math.min(this.stun, 0.6); this.timer = 2; }
  think(dt: number, g: Game): void {
    const M = C.moonMoth, half = this.hp < this.maxHp / 2; this.gustCd -= dt; this.busyT -= dt;
    if (half && !this.called && this.state === 'chase') { this.called = true; this.state = 'call'; this.busyT = 1; this.vel = { x: 0, y: 1, z: 0 }; g.emit('howl', this.center, { text: '¡Zzzummm!' }); return; }
    if (this.state === 'call') { this.vel.x *= 0.9; this.vel.z *= 0.9; if (this.busyT <= 0) { for (const s of [-1, 1]) { const m = g.spawn({ type: 'moth', x: this.pos.x + s * 3.5, z: this.pos.z, y: this.pos.y + 0.5, summoned: true, arena: this.spawn.arena }); m.onHurt(g); g.emit('wave', m.center); } this.state = 'chase'; } return; }
    // Onda de polvo a ras de suelo, en todas direcciones: se salta.
    if (this.state === 'chase' && this.gustCd <= 0) { this.state = 'gust'; this.busyT = 0.75; this.vel = { x: 0, y: 0, z: 0 }; g.emit('aim', this.center); return; }
    if (this.state === 'gust') {
      this.fly({ x: this.pos.x, y: this.floor(g, this.pos) + 1.2, z: this.pos.z }, 60, 9, dt); this.face(g.player.pos.x, g.player.pos.z, 6, dt);
      if (this.busyT <= 0) { const n = half ? 14 : 10, y = this.floor(g, this.pos) + 0.6; for (let i = 0; i < n; i++) { const a = this.yaw + i / n * Math.PI * 2; g.projectiles.push(new Projectile({ kind: 'sonic', owner: 'enemy', pos: { x: this.pos.x + Math.sin(a) * 1.4, y, z: this.pos.z + Math.cos(a) * 1.4 }, vel: { x: Math.sin(a) * 11, y: 0, z: Math.cos(a) * 11 }, radius: 0.45, damage: M.gustDamage, range: 17, ghost: true, source: this })); } g.emit('sonic', this.center); g.emit('gust', this.center, { r: 4 }); this.gustCd = half ? 5 : 7; this.state = 'chase'; this.cd = Math.max(this.cd, 0.6); } return;
    }
    super.think(dt, g);
  }
  protected landed(g: Game): void { const n = this.hp < this.maxHp / 2 ? 4 : 3; if (++this.dives < n) { this.state = 'windup'; this.timer = 0.42; this.vel = { x: 0, y: 7, z: 0 }; return; } this.dives = 0; super.landed(g); g.emit('stun', this.center, { text: '¡Se posa!' }); }
}

/** El Esgrimista en su duelo: guardia, estocadas y fondo. Contra la guardia, paciencia: responde a los golpes. */
export class Fencer extends Enemy {
  private side: number; private cd = 1.2; private hits = 0; private struck = false; private dashCd = 3;
  constructor(g: Game, s: Spawn) { super(g, s, 0.42, 1.75, C.fencer.hp); this.type = 'fencer'; this.knockMult = 0.35; this.side = g.rng.chance(0.5) ? 1 : -1; }
  get heavy(): boolean { return true; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'salute'; this.timer = 1.1; g.emit('alert', this.center, { text: '¡En guardia!' }); } }
  onParried(g: Game): void { super.onParried(g); this.stun = 1.5; this.state = 'recover'; this.timer = 0.4; this.hits = 0; }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void {
    const F = C.fencer, f = this.forward, front = dir.x * f.x + dir.z * f.z < 0.2;
    if (this.state === 'salute') return;
    // En guardia desvía parte de lo que le llega de frente, y responde.
    if (this.state === 'chase' && this.stun <= 0 && front && o.source !== 'explosion' && o.source !== 'charco' && g.rng.chance(F.block)) { g.emit('block', this.center, { text: 'Desvía' }); this.flash = 0; this.state = 'windup'; this.hits = 0; this.timer = 0.34; return; }
    super.takeDamage(d, dir, k, g, { ...o, stun: Math.min(o.stun ?? 0, 0.4), lift: 0, fling: 0 });
  }
  /** Se rinde: baja la hoja en vez de caer. */
  die(g: Game): void { this.hp = 1; this.dead = this.lost = true; g.releaseToken(this); g.emit('fizzle', this.center, { text: '¡Tocado!', color: '#7ad8ff' }); }
  think(dt: number, g: Game): void {
    const F = C.fencer, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, x = dx / d, z = dz / d, quick = this.hp < this.maxHp / 2; this.timer -= dt; this.cd -= dt; this.dashCd -= dt;
    switch (this.state) {
      case 'idle': this.brake(dt, 40); if (this.seesPlayer(g, 14)) this.onHurt(g); break;
      case 'salute': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer <= 0) this.state = 'chase'; break;
      case 'chase': {
        this.face(p.pos.x, p.pos.z, 11, dt); if (p.dead) { this.brake(dt, 40); break; }
        if (this.cd <= 0 && Math.abs(p.pos.y - this.pos.y) < 2) { if (d < F.reach + 0.6) { this.state = 'windup'; this.timer = quick ? 0.3 : 0.4; this.hits = 0; break; } if (d > 5 && d < 13 && this.dashCd <= 0) { this.state = 'load'; this.timer = 0.62; g.emit('aim', this.center); break; } }
        if (g.rng.chance(dt * 0.6)) this.side *= -1; const near = this.cd > 0 ? 4 : F.reach * 0.8, k = clamp((d - near) * 1.4, -1, 1); let vx = x * k + z * this.side * 0.55, vz = z * k - x * this.side * 0.55; if (dist2(this.pos, this.home) > 11 || this.blocked(g, vx, vz)) { this.side *= -1; vx = (this.home.x - this.pos.x) / 6; vz = (this.home.z - this.pos.z) / 6; } this.steer(vx * F.speed, vz * F.speed, 46, dt); break;
      }
      case 'windup': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 14, dt); if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.12); if (this.timer <= 0) { this.state = 'thrust'; this.timer = 0.17; this.struck = false; this.attackId++; this.vel.x = x * 12; this.vel.z = z * 12; g.emit('bite', this.center, { kind: 'ropera' }); } break;
      case 'thrust': this.brake(dt, 44); if (!this.struck && this.strike(g, F.reach, F.damage)) this.struck = true; if (this.timer <= 0) { if (++this.hits < (quick ? 3 : 2) && d < F.reach + 1.6) { this.state = 'windup'; this.timer = 0.2; } else { this.state = 'recover'; this.timer = 0.85; } } break;
      case 'load': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 8, dt); if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.3); if (this.timer <= 0) { this.state = 'lunge'; this.timer = Math.min(0.42, (d + 1.5) / 30); this.struck = false; this.attackId++; const f = this.forward; this.vel.x = f.x * 30; this.vel.z = f.z * 30; g.emit('dash', this.center, { kind: 'enemy' }); } break;
      case 'lunge': { const f = this.forward; this.vel.x = f.x * 30; this.vel.z = f.z * 30; if (!this.struck && this.strike(g, F.reach + 0.3, F.lungeDamage)) this.struck = true; if (this.timer <= 0 || this.blocked(g, f.x, f.z) || dist2(this.pos, this.home) > 14) { this.vel.x *= 0.2; this.vel.z *= 0.2; this.state = 'recover'; this.timer = 1.15; this.dashCd = quick ? 3 : 4.5; } break; }
      case 'recover': this.brake(dt, 40); if (this.timer <= 0) { this.state = 'chase'; this.cd = quick ? 0.7 : 1.1; } break;
    }
  }
}
