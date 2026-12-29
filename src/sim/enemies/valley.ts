// Enemigos del Valle: el orco (hacha, rocas y lobos), su Caudillo y el hada negra.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { Fairy } from './forest.ts';

/** Hada negra: como la del bosque, pero roba más maná y esquiva mejor. */
export class BlackFairy extends Fairy { constructor(g: Game, s: Spawn) { super(g, s); this.type = 'blackFairy'; } get stats() { return C.blackFairy; } }

/** Orco: lento y duro. De cerca, hacha (se puede parar); de lejos, rocas. A veces llama a los lobos. */
export class Orc extends Enemy {
  protected rockCd = 1.5; protected axeCd = 0; protected struck = false; private callCd = 4; private again = false; protected minions: Enemy[] = [];
  constructor(g: Game, s: Spawn) { super(g, s, 0.6, 1.95, C.orc.hp); this.type = 'orc'; this.knockMult = 0.45; this.rockCd = g.rng.range(1, 2.5); }
  get heavy(): boolean { return true; }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 0.9; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  think(dt: number, g: Game): void {
    const O = C.orc, F = this.fierce, leash = O.leash * F.sight * this.chaseMult, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.rockCd -= dt * F.haste; this.axeCd -= dt * F.haste; this.callCd -= dt; this.minions = this.minions.filter((m) => !m.dead);
    switch (this.state) {
      case 'idle': this.brake(dt, 20); if (this.seesPlayer(g, O.range * F.sight)) { this.state = 'chase'; this.rally(g); g.emit('alert', this.center, { text: '¡Grrr!' }); g.story?.tip('orco'); } break;
      case 'chase': {
        if (p.dead || dist2(this.pos, this.home) > leash || d > leash) { this.state = 'return'; g.releaseToken(this); break; }
        this.face(p.pos.x, p.pos.z, 7, dt); const level = Math.abs(p.pos.y - this.pos.y) < 2;
        if (this.axeCd <= 0 && level && d < O.axeRange * this.scale && g.takeToken(this)) { this.swing(g); break; }
        if (this.rockCd <= 0 && d > 6.5 && d < O.range && this.seesPlayer(g, O.range)) { if (this.callCd <= 0 && this.minions.length < 2 && g.rng.chance(O.callChance)) { this.state = 'summon'; this.timer = 0.9; this.callCd = 14; g.emit('howl', this.center, { text: '¡Lobos!' }); break; } this.state = 'aim'; this.timer = 0.5 * F.warn; g.emit('aim', this.center); break; }
        const x = dx / d, z = dz / d, go = d > O.axeRange * 0.7 * this.scale ? O.speed * this.pace * F.speed * (this.wild && d > 5 ? O.rush : 1) : 0, b = this.onGround && go ? this.blocked(g, x, z, 4) : null; if (b === 'wall' && this.onGround) this.vel.y = 18; this.steer(b === 'ledge' ? 0 : x * go, b === 'ledge' ? 0 : z * go, this.onGround ? 30 : 10, dt); break;
      }
      case 'windup':
        this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 5, dt); if (this.timer < 0.22) this.parryT = Math.max(this.parryT, this.timer + 0.14);
        if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.26; this.attackId++; this.struck = false; const f = this.forward; this.vel.x = f.x * 7; this.vel.z = f.z * 7; g.emit('bite', this.center, { kind: 'hacha' }); } break;
      case 'axe': this.brake(dt, 26); if (!this.struck && this.strike(g, O.axeRange * this.scale + 0.3, this.axeDamage)) this.struck = true; if (this.timer <= 0) this.afterAxe(g); break;
      case 'aim': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 8, dt); if (this.timer <= 0) { this.hurl(g); this.rockCd = O.rockCooldown * g.rng.range(0.8, 1.3); this.state = 'recover'; this.timer = 0.45; } break;
      case 'summon': this.brake(dt, 40); if (this.timer <= 0) { this.call(g, g.rng.chance(0.5) ? 1 : 2); this.state = 'chase'; } break;
      case 'recover': this.brake(dt, 24); if (this.timer <= 0) this.state = 'chase'; break;
      case 'return': { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, h = Math.hypot(hx, hz); if (h < 1.6) { this.state = 'idle'; this.hp = this.maxHp; break; } this.face(this.home.x, this.home.z, 6, dt); this.steer(hx / h * O.speed, hz / h * O.speed, 24, dt); if (this.onGround && this.blocked(g, hx, hz) === 'wall') this.vel.y = 18; if (this.seesPlayer(g, O.range * 0.5) && dist2(p.pos, this.home) < leash) this.state = 'chase'; }
    }
  }
  protected pace = 1;
  protected get axeDamage(): number { return C.orc.axeDamage; }
  protected swing(_g: Game): void { this.state = 'windup'; this.timer = C.orc.windup * this.fierce.warn; }
  /** En las tierras fieras, un segundo hachazo si sigues ahí. */
  protected afterAxe(g: Game): void { if (this.wild && !this.again && dist2(g.player.pos, this.pos) < 4.5 && !g.player.dead) { this.again = true; this.state = 'windup'; this.timer = 0.34; return; } this.again = false; this.state = 'recover'; this.timer = 0.7; this.axeCd = C.orc.axeCooldown; g.releaseToken(this); }
  /** Roca en arco, adelantada al movimiento. */
  protected rock(g: Game, yaw = 0): void {
    const p = g.player, from: V3 = { x: this.pos.x, y: this.pos.y + 2.3 * this.scale, z: this.pos.z }, d = dist2(p.pos, this.pos), t = clamp(d / 15, 0.5, 1.3), G = 30, X = p.pos.x + p.vel.x * t * 0.45 - from.x, Z = p.pos.z + p.vel.z * t * 0.45 - from.z, c = Math.cos(yaw), s = Math.sin(yaw);
    g.projectiles.push(new Projectile({ kind: 'rock', owner: 'enemy', pos: from, radius: 0.34, damage: C.orc.rockDamage, range: 60, gravity: G, source: this, vel: { x: (X * c + Z * s) / t, y: (p.pos.y + 0.8 - from.y) / t + G * t / 2, z: (Z * c - X * s) / t } })); g.emit('throw', from, { kind: 'roca' });
  }
  protected hurl(g: Game): void { this.rock(g); }
  protected call(g: Game, n: number): void { for (let i = 0; i < n; i++) { const a = this.yaw + (i ? -1 : 1) * 1.5, w = g.spawn({ type: 'wolf', x: this.pos.x + Math.sin(a) * 2.4, z: this.pos.z + Math.cos(a) * 2.4, y: this.pos.y + 0.2, summoned: true, arena: this.spawn.arena }); w.onHurt(g); this.minions.push(w); g.emit('wave', w.center); } }
}

/** Caudillo orco: encadena hachazos, salta sobre ti dejando una onda y, a media vida, llama a la manada. */
export class OrcChief extends Orc {
  private leapCd = 5; private combo = 0; private called = false; private from: V3 = { x: 0, y: 0, z: 0 }; private to: V3 = { x: 0, y: 0, z: 0 }; private air = 0;
  constructor(g: Game, s: Spawn) { super(g, s); this.knockMult = 0.1; }
  protected get axeDamage(): number { return C.orcChief.axeDamage; }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { super.takeDamage(d, dir, k, g, { ...o, stun: 0, lift: 0, fling: 0 }); }
  onParried(g: Game): void { super.onParried(g); this.stun = Math.min(this.stun, 0.5); this.combo = 0; }
  think(dt: number, g: Game): void {
    const W = C.orcChief, p = g.player, half = this.hp < this.maxHp / 2; this.pace = half ? 1.35 : 1.1; this.leapCd -= dt * this.fierce.haste;
    if (this.state === 'mark') { this.timer -= dt; this.brake(dt, 60); this.face(this.to.x, this.to.z, 10, dt); if (this.timer <= 0) { this.state = 'leap'; this.air = 0; this.from = { ...this.pos }; g.emit('jump', this.pos, { kind: 'enemy' }); } return; }
    if (this.state === 'leap') {
      this.air = Math.min(1, this.air + dt / 0.62); const u = this.air, y = this.from.y + (this.to.y - this.from.y) * u + Math.sin(u * Math.PI) * 5.2; this.vel = { x: (this.to.x - this.from.x) / 0.62, y: (y - this.pos.y) / dt + C.physics.gravity * dt, z: (this.to.z - this.from.z) / 0.62 }; this.onGround = false;
      if (u >= 1) { this.vel = { x: 0, y: 0, z: 0 }; this.state = 'recover'; this.timer = W.leapRest; this.leapCd = W.leapCooldown * (half ? 0.7 : 1); g.emit('quake', this.pos, { r: W.leapRadius }); if (!p.dead && dist2(p.pos, this.pos) < W.leapRadius && p.pos.y < this.pos.y + 0.8) p.hurt(W.leapDamage, this.center, g, {}); } return;
    }
    if (half && !this.called && (this.state === 'chase' || this.state === 'recover')) { this.called = true; this.state = 'summon'; this.timer = 1; g.emit('howl', this.center, { text: '¡A mí, manada!' }); }
    if (this.state === 'chase' && this.leapCd <= 0 && !p.dead && dist2(p.pos, this.pos) > 3.5) {
      this.state = 'mark'; this.timer = 0.6; const y = g.physics.ground(p.pos.x, p.pos.y + 1, p.pos.z, 12)?.y ?? this.pos.y; this.to = { x: p.pos.x, y, z: p.pos.z }; g.emit('wave', { x: this.to.x, y: y + 0.1, z: this.to.z }, { r: W.leapRadius }); g.emit('aim', this.center); return;
    }
    super.think(dt, g);
  }
  protected swing(_g: Game): void { this.state = 'windup'; this.timer = this.combo ? 0.3 : 0.5; }
  protected afterAxe(g: Game): void { if (++this.combo < (this.hp < this.maxHp / 2 ? 3 : 2) && dist2(g.player.pos, this.pos) < 6) { this.swing(g); return; } this.combo = 0; this.state = 'recover'; this.timer = 1; this.axeCd = 0.8; g.releaseToken(this); }
  protected hurl(g: Game): void { for (const q of [-0.28, 0, 0.28]) this.rock(g, q); }
}
