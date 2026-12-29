// Enemigos del Pantano: el goblin, que nunca viene solo; el slime verde, que se
// parte en dos, y su versión de La Olla; y el mosquito, que pica y se agarra.
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Enemy, type DamageOpts } from './enemy.ts';

/** Goblin: corre en pandilla y avisa antes del garrotazo. Si ve a uno en apuros, se anima; si es él, se lo piensa. */
export class Goblin extends Enemy {
  private cd: number; private struck = false; private scared = false; private walk = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.42, 1.25, C.goblin.hp); this.type = 'goblin'; this.cd = g.rng.range(0.1, 0.6); }
  onParried(g: Game): void { super.onParried(g); this.stun = 1.2; this.state = 'recover'; this.timer = 0.4; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') this.rouse(g); }
  /** Al verte, grita: los que tenga cerca también vienen. */
  private rouse(g: Game): void {
    this.state = 'chase'; g.emit('alert', this.center, { text: '¡Guá!' }); g.story?.tip('goblin');
    for (const e of g.enemies) if (e instanceof Goblin && e !== this && !e.dead && e.state === 'idle' && dist2(e.pos, this.pos) < 11) { e.state = 'chase'; e.cd = g.rng.range(0.4, 1.4); g.emit('alert', e.center); }
  }
  think(dt: number, g: Game): void {
    const G = C.goblin, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, x = dx / d, z = dz / d; this.timer -= dt; this.cd -= dt;
    switch (this.state) {
      case 'idle': {
        this.walk -= dt; if (this.walk < -2) { this.walk = g.rng.range(0.8, 2); this.yaw = dist2(this.pos, this.home) > 3 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); }
        const f = this.forward, go = this.walk > 0 && !this.blocked(g, f.x, f.z) ? 1.8 : 0; this.steer(f.x * go, f.z * go, 20, dt); if (!g.story?.busy && this.seesPlayer(g, G.range)) this.rouse(g); break;
      }
      case 'chase': {
        if (p.dead || dist2(this.pos, this.home) > G.leash * this.chaseMult || d > G.leash * this.chaseMult) { this.state = 'return'; g.releaseToken(this); break; }
        this.face(p.pos.x, p.pos.z, 10, dt); const level = Math.abs(p.pos.y - this.pos.y) < 1.8;
        if (this.cd <= 0 && level && d < G.reach && g.takeToken(this)) { this.state = 'windup'; this.timer = G.windup; g.emit('aim', this.center); break; }
        // Mientras espera turno, baila alrededor.
        const near = this.cd > 0 || !level ? 3.4 : G.reach * 0.7, k = clamp((d - near) * 1.2, -1, 1), s = Math.sin(this.t * 1.7 + this.id) * 0.6; let vx = x * k + z * s, vz = z * k - x * s; const b = this.onGround ? this.blocked(g, vx, vz, 4) : null; if (b === 'wall' && d > 3) this.vel.y = 17; if (b === 'ledge') vx = vz = 0; this.steer(vx * G.speed, vz * G.speed, this.onGround ? 42 : 12, dt); break;
      }
      case 'windup': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.14); if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.2; this.struck = false; this.attackId++; const f = this.forward; this.vel.x = f.x * 9; this.vel.z = f.z * 9; g.emit('bite', this.center, { kind: 'garrote' }); } break;
      case 'axe': this.brake(dt, 30); if (!this.struck && this.strike(g, G.reach + 0.3, G.damage)) this.struck = true; if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.5; this.cd = G.cooldown * g.rng.range(0.8, 1.4); g.releaseToken(this); } break;
      case 'recover':
        this.brake(dt, 26); if (this.timer > 0) break;
        if (!this.scared && !this.cursed && this.hp < this.maxHp * 0.4 && !this.spawn.arena) { this.scared = true; this.state = 'flee'; this.timer = 1.6; g.emit('text', this.center, { text: '¡Uy!', color: '#d8f0a0' }); } else this.state = 'chase'; break;
      case 'flee': { const b = this.blocked(g, -x, -z, 4); this.yaw = yawOf(-x, -z); this.steer(b ? 0 : -x * G.speed * 1.15, b ? 0 : -z * G.speed * 1.15, 40, dt); if (this.timer <= 0 || b) this.state = 'chase'; break; }
      case 'return': { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, h = Math.hypot(hx, hz); if (h < 1.6) { this.state = 'idle'; this.hp = this.maxHp; this.scared = false; break; } this.face(this.home.x, this.home.z, 6, dt); this.steer(hx / h * G.speed * 0.8, hz / h * G.speed * 0.8, 24, dt); if (this.onGround && this.blocked(g, hx, hz) === 'wall') this.vel.y = 17; if (this.seesPlayer(g, G.range * 0.5) && dist2(p.pos, this.home) < G.leash * this.chaseMult) this.state = 'chase'; }
    }
  }
}

/** Slime verde: a saltitos. El grande, al caer, se parte en dos. */
export class GreenSlime extends Enemy {
  protected hop: number; protected air = false; private hit = 0; readonly small: boolean;
  constructor(g: Game, s: Spawn) { const small = !!s.split; super(g, s, small ? 0.32 : 0.55, small ? 0.5 : 0.95, small ? C.greenSlime.smallHp : C.greenSlime.hp); this.type = 'greenSlime'; this.small = small; this.scale = small ? 0.55 : 1; this.knockMult = 1.4; this.hop = g.rng.range(0.2, 0.9); }
  protected get touch(): number { return this.small ? C.greenSlime.smallDamage : C.greenSlime.damage; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } }
  think(dt: number, g: Game): void {
    const S = C.greenSlime, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.hit -= dt;
    if (this.state === 'idle' && !g.story?.busy && this.seesPlayer(g, S.range)) { this.state = 'chase'; g.story?.tip('slime'); g.emit('alert', this.center); }
    if (this.state === 'chase' && (p.dead || d > S.range * 2.2 || dist2(this.pos, this.home) > 34)) this.state = 'idle';
    if (this.hit <= 0 && !p.dead && d < this.radius + p.radius + 0.25 && Math.abs(p.pos.y - this.pos.y) < this.height * this.scale + 0.3) { this.hit = 0.9; p.hurt(this.touch, this.center, g, { attacker: this }); }
    if (!this.onGround) { this.air = true; return; } if (this.air) { this.air = false; g.emit('step', this.pos, { a: 0.4, kind: 'slime' }); }
    this.brake(dt, 60); this.hop -= dt; if (this.hop > 0) { if (this.state === 'chase') this.face(p.pos.x, p.pos.z, 7, dt); return; }
    const chase = this.state === 'chase', y = chase ? yawOf(dx, dz) + g.rng.range(-0.25, 0.25) : dist2(this.pos, this.home) > 4 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3), v = (chase ? S.hop : S.hop * 0.4) * (this.small ? 1.2 : 1); this.hop = (chase ? S.every : 1.6) * g.rng.range(0.8, 1.25); this.yaw = y;
    if (this.blocked(g, Math.sin(y), Math.cos(y), 4) === 'ledge') return; this.vel = { x: Math.sin(y) * v, y: chase ? S.jump : S.jump * 0.7, z: Math.cos(y) * v }; this.onGround = false;
  }
  die(g: Game): void {
    super.die(g); if (this.small || this.lost || this.pos.y < -20) return;
    for (const s of [-1, 1]) this.shed(g, this.yaw + s * 1.57);
  }
  /** Suelta un trozo de sí mismo. */
  protected shed(g: Game, a: number): void { const e = g.spawn({ type: 'greenSlime', x: this.pos.x + Math.sin(a) * 0.7, y: this.pos.y + 0.4, z: this.pos.z + Math.cos(a) * 0.7, summoned: true, split: true, arena: this.spawn.arena, camp: this.spawn.camp }); e.state = 'chase'; e.vel = { x: Math.sin(a) * 6, y: 11, z: Math.cos(a) * 6 }; e.onGround = false; g.emit('pop', e.center, { r: 0.5, kind: 'slime' }); }
}

/** El Gran Slime de La Olla: cae a plomo sobre ti y encoge soltando trozos. */
export class BigSlime extends GreenSlime {
  private from: V3 = { x: 0, y: 0, z: 0 }; private to: V3 = { x: 0, y: 0, z: 0 }; private u = 0; private left = 2; private hops = 0;
  constructor(g: Game, s: Spawn) { super(g, s); this.knockMult = 0; }
  protected get touch(): number { return C.bigSlime.touch; }
  get heavy(): boolean { return true; }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { super.takeDamage(d, dir, k, g, { ...o, stun: 0, lift: 0, fling: 0 }); }
  think(dt: number, g: Game): void {
    const B = C.bigSlime, p = g.player; this.timer -= dt;
    if (this.hp < this.maxHp * this.left / 3 && this.left > 0 && !this.dead) { this.left--; for (let i = 0; i < B.shed; i++) this.shed(g, this.yaw + i * 6.28 / B.shed); this.scale = B.scale * (0.62 + 0.19 * this.left); this.radius = 0.55 * this.scale * 0.85; g.emit('howl', this.center, { text: '¡Blorp!' }); }
    if (this.state === 'mark') { this.brake(dt, 60); this.face(this.to.x, this.to.z, 8, dt); if (this.timer <= 0) { this.state = 'leap'; this.u = 0; this.from = { ...this.pos }; g.emit('jump', this.pos, { kind: 'enemy' }); } return; }
    if (this.state === 'leap') {
      const T = 0.78; this.u = Math.min(1, this.u + dt / T); const y = this.from.y + (this.to.y - this.from.y) * this.u + Math.sin(this.u * Math.PI) * 7; this.vel = { x: (this.to.x - this.from.x) / T, y: (y - this.pos.y) / dt + C.physics.gravity * dt, z: (this.to.z - this.from.z) / T }; this.onGround = false;
      if (this.u >= 1) { this.vel = { x: 0, y: 0, z: 0 }; this.state = 'recover'; this.timer = B.rest; const r = B.radius * (0.6 + 0.2 * this.left); g.emit('quake', this.pos, { r }); g.emit('pop', this.pos, { r: 2.4, kind: 'slime' }); if (!p.dead && dist2(p.pos, this.pos) < r && p.pos.y < this.pos.y + 0.8) p.hurt(B.slam, this.center, g, {}); } return;
    }
    if (this.state === 'recover') { this.brake(dt, 60); if (this.timer <= 0) { this.state = 'chase'; this.hop = 0.2; } return; }
    if (this.state === 'chase' && this.onGround && this.hop <= 0.05 && !p.dead && ++this.hops % (this.left > 1 ? 3 : 2) === 0) { this.state = 'mark'; this.timer = 0.6; const y = g.physics.ground(p.pos.x, p.pos.y + 1, p.pos.z, 12)?.y ?? this.pos.y; this.to = { x: p.pos.x + p.vel.x * 0.25, y, z: p.pos.z + p.vel.z * 0.25 }; g.emit('wave', { x: this.to.x, y: y + 0.1, z: this.to.z }, { r: B.radius }); g.emit('aim', this.center); return; }
    super.think(dt, g);
  }
}

/** Mosquito: pica en picado y, si acierta, se queda agarrado chupando. Un dash o un ataque lo sueltan. */
export class Bug extends Enemy {
  private a: number; private w: number; private cd: number; private suck = 0; private struck = false;
  constructor(g: Game, s: Spawn) { super(g, s, 0.32, 0.6, C.bug.hp); this.type = 'bug'; this.flying = true; this.a = g.rng.range(0, 6); this.w = g.rng.chance(0.5) ? 1.7 : -1.7; this.cd = g.rng.range(0.6, 2); if (s.y === undefined) { this.pos.y += 2.4; this.home.y += 2.4; } }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } else if (this.state === 'latch') this.shake(g); }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 1; this.vel = { x: 0, y: 0, z: 0 }; }
  die(g: Game): void { if (g.player.leech === this) g.player.leech = null; super.die(g); }
  /** Lo sueltan de un manotazo. */
  shake(g: Game): void { if (g.player.leech === this) g.player.leech = null; this.state = 'recover'; this.timer = 1.1; this.cd = C.bug.cooldown; const f = this.forward; this.vel = { x: -f.x * 9, y: 5, z: -f.z * 9 }; g.releaseToken(this); }
  private floor(g: Game, p: V3): number { return Math.max(g.physics.ground(p.x, p.y + 3, p.z, 30)?.y ?? p.y - 2, g.level.water(p.x, p.z)); }
  private fly(to: V3, rate: number, max: number, dt: number): void { for (const k of ['x', 'y', 'z'] as const) this.vel[k] = approach(this.vel[k], clamp((to[k] - this.pos[k]) * 4, -max, max), rate * dt); }
  think(dt: number, g: Game): void {
    const B = C.bug, p = g.player, c = p.center, d = dist3(c, this.center); this.timer -= dt; this.cd -= dt;
    switch (this.state) {
      case 'idle': this.fly({ x: this.home.x + Math.sin(this.t * 0.9) * 2, y: this.home.y + Math.sin(this.t * 2.3) * 0.5, z: this.home.z + Math.cos(this.t * 0.7) * 2 }, 40, 5, dt); this.yaw = yawOf(this.vel.x, this.vel.z); if (!p.dead && !g.story?.busy && d < B.range && g.physics.sees(this.center, c)) { this.state = 'chase'; this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); g.story?.tip('mosquito'); g.emit('alert', this.center); } break;
      case 'chase': {
        if (p.dead || d > B.range * 1.9 || dist2(this.pos, this.home) > 55) { this.state = 'idle'; g.releaseToken(this); break; }
        this.a += this.w * dt; if (g.rng.chance(dt * 0.8)) this.w *= -1; const r = 4 + Math.sin(this.t * 2.1), to = { x: p.pos.x + Math.sin(this.a) * r, y: p.pos.y + 2 + Math.sin(this.t * 4) * 0.5, z: p.pos.z + Math.cos(this.a) * r }; to.y = Math.max(to.y, this.floor(g, { ...to, y: p.pos.y }) + 1); this.fly(to, 70, 11, dt); this.face(p.pos.x, p.pos.z, 12, dt);
        if (this.cd <= 0 && d < 8 && !p.leech && !g.story?.busy && g.takeToken(this)) { this.state = 'windup'; this.timer = B.windup; g.emit('aim', this.center); } break;
      }
      case 'windup': this.face(p.pos.x, p.pos.z, 14, dt); { const f = this.forward; this.fly({ x: this.pos.x - f.x * 0.8, y: this.pos.y + 0.2, z: this.pos.z - f.z * 0.8 }, 50, 3, dt); } if (this.timer < 0.18) this.parryT = Math.max(this.parryT, this.timer + 0.22); if (this.timer <= 0) { const o = this.center, q = { x: c.x + p.vel.x * 0.1, y: c.y, z: c.z + p.vel.z * 0.1 }, l = dist3(q, o) || 1; this.vel = { x: (q.x - o.x) / l * B.dive, y: (q.y - o.y) / l * B.dive, z: (q.z - o.z) / l * B.dive }; this.state = 'dive'; this.timer = l / B.dive + 0.14; this.struck = false; this.attackId++; this.yaw = yawOf(this.vel.x, this.vel.z); g.emit('bite', this.center, { kind: 'mosquito' }); } break;
      case 'dive':
        if (!this.struck && d < 1.1) { this.struck = true; if (p.hurt(B.damage, this.center, g, { attacker: this }) === 'hit' && !p.dead && !p.leech) { p.leech = this; this.state = 'latch'; this.timer = B.latch; this.suck = 0.5; g.emit('text', this.center, { text: '¡Agarrado!', color: '#ff9a8a' }); break; } }
        if (this.timer <= 0 || this.pos.y < this.floor(g, this.pos) + 0.3) { this.state = 'recover'; this.timer = B.rest; this.cd = B.cooldown * g.rng.range(0.8, 1.3); this.vel.y = Math.max(0, this.vel.y); g.releaseToken(this); } break;
      case 'latch': {
        // Pegado a la espalda: chupa vida y la guarda para él.
        const y = p.yaw + 2.6; this.pos = { x: p.pos.x + Math.sin(y) * 0.42, y: p.pos.y + 1.05, z: p.pos.z + Math.cos(y) * 0.42 }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = y + Math.PI; this.suck -= dt; if (this.suck <= 0) { this.suck = 0.6; p.sip(B.suck, g); this.hp = Math.min(this.maxHp, this.hp + B.suck); g.emit('hit', this.center, { a: B.suck, kind: 'mosquito', color: '#ff7a6a' }); }
        if (this.timer <= 0 || p.dead || p.leech !== this || p.dashT > 0 || p.kit.riding) this.shake(g); break;
      }
      case 'recover': this.fly({ x: this.pos.x, y: this.floor(g, this.pos) + 1.1, z: this.pos.z }, 30, 5, dt); if (this.timer <= 0) { this.state = 'chase'; this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); } break;
    }
  }
}
