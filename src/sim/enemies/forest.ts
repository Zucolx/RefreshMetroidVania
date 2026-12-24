// Enemigos del Bosque mágico, con las reglas de RE·IMAGE llevadas al espacio.
import { lead } from './mind.ts';
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';

const toward = (a: V3, b: V3, v: number): V3 => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1; return { x: x / l * v, y: y / l * v, z: z / l * v }; };

/** Arbusto con bayas amarillas: al acercarte es un treant lento y duro. Sus bayas se devuelven. */
export class Treant extends Enemy {
  private cd = 1.5;
  /** Bayas que le quedan por estallar en la reacción en cadena. */
  chain = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.8, 1.9, C.treant.hp); this.type = 'treant'; this.state = 'hidden'; this.knockMult = 0.35; }
  get concealed(): boolean { return this.state === 'hidden'; }
  get heavy(): boolean { return true; }
  reveal(g: Game): void { if (this.state !== 'hidden') return; this.state = 'reveal'; this.timer = 0.6; g.emit('reveal', this.center); g.story?.tip('bosque'); }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void {
    if (this.state === 'chain') return;
    this.reveal(g); super.takeDamage(d, dir, k, g, o.source === 'agua' ? { ...o, stun: 1.6 } : o);
  }
  berryBack(_p: Projectile, g: Game): void {
    if (this.state === 'chain' || this.dead) return;
    this.state = 'chain'; this.chain = 8; this.timer = 0.15; g.emit('stun', { ...this.center, y: this.pos.y + 2.6 }, { text: '¡Reacción en cadena!' });
  }
  think(dt: number, g: Game): void {
    const T = C.treant, p = g.player, d = dist2(p.pos, this.pos); this.timer -= dt;
    if (this.state === 'hidden') { this.brake(dt, 40); if (!p.dead && d < T.revealRange && this.seesPlayer(g, T.revealRange)) this.reveal(g); return; }
    if (this.state === 'reveal') { this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 8, dt); if (this.timer <= 0) this.state = 'chase'; return; }
    if (this.state === 'chain') {
      this.brake(dt, 60); if (this.timer > 0) return;
      const a = this.chain * 2.4, at = { x: this.pos.x + Math.sin(a) * 0.8, y: this.pos.y + 1.5 + (this.chain % 3) * 0.4, z: this.pos.z + Math.cos(a) * 0.8 };
      g.emit('pop', at, { r: 1.2 }); this.flash = 0.08; this.timer = 0.05 + this.chain * 0.012;
      if (--this.chain > 0) return;
      for (const e of [...g.enemies]) if (e !== this && !e.dead && dist3(e.center, this.center) < 3.4) e.takeDamage(30, { x: 0, z: 0 }, 6, g, { source: 'seed' });
      this.hp = 0; this.die(g); return;
    }
    if (p.dead || d > T.range * 1.5) { if (dist2(this.pos, this.home) < 3) { this.state = 'hidden'; this.hp = this.maxHp; this.brake(dt, 40); } else { this.face(this.home.x, this.home.z, 3, dt); const f = this.forward; this.steer(f.x * T.speed, f.z * T.speed, 14, dt); } return; }
    this.cd -= dt; this.face(p.pos.x, p.pos.z, 3.5, dt);
    const f = this.forward, go = d > 3 && !this.blocked(g, f.x, f.z) ? T.speed : 0; this.steer(f.x * go, f.z * go, 14, dt);
    if (d < this.radius + p.radius + 0.15 && Math.abs(p.pos.y - this.pos.y) < this.height) p.hurt(T.contactDamage, this.center, g, { attacker: this });
    if (this.cd <= 0 && d < T.range && this.seesPlayer(g, T.range)) {
      this.cd = T.throwCooldown * g.rng.range(0.8, 1.2);
      // Tiro en arco que cae donde estás; rebota tres veces antes de estallar.
      const from = { x: this.pos.x + f.x * 0.7, y: this.pos.y + 2.2, z: this.pos.z + f.z * 0.7 }, t = clamp(d / 11, 0.7, 1.4), G = 26, c = p.pos;
      g.projectiles.push(new Projectile({ kind: 'berry', owner: 'enemy', pos: from, radius: 0.3, damage: T.berryDamage, range: 60, gravity: G, bounces: T.berryBounces, source: this,
        vel: { x: (c.x + p.vel.x * t * 0.3 - from.x) / t + g.rng.range(-1, 1), y: (c.y + 0.6 - from.y) / t + G * t / 2, z: (c.z + p.vel.z * t * 0.3 - from.z) / t + g.rng.range(-1, 1) } }));
      g.emit('throw', from, { kind: 'baya' });
    }
  }
}

/** Araña: cuelga de su hilo. Lanza redes y, si te enreda, huevos. */
export class Spider extends Enemy {
  anchor: number;
  protected low: number; private web = 1; private egg = 1; private phase: number;
  constructor(g: Game, s: Spawn) {
    super(g, s, 0.6, 1, C.spider.hp); this.type = 'spider'; this.flying = true; this.anchor = s.y ?? this.pos.y + 6;
    const floor = g.physics.ground(s.x, this.anchor - 0.8, s.z, 40)?.y ?? this.anchor - 8;
    this.low = Math.min(this.anchor - 1.6, floor + 1.3); this.pos.y = (this.anchor + this.low) / 2; this.web = g.rng.range(1, 3); this.phase = g.rng.range(0, 6);
  }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void {
    if (this.state === 'hiding') return;
    // La explosión no la mata: la espanta.
    if (o.source === 'explosion') { this.state = 'hiding'; this.timer = C.spider.hideTime; this.showHp = 0; if (g.lock === this) g.setLock(null); return; }
    super.takeDamage(d, dir, k, g, o);
  }
  get concealed(): boolean { return this.state === 'hiding'; }
  think(dt: number, g: Game): void {
    const S = C.spider, p = g.player, d = dist3(p.center, this.center); this.web -= dt; this.egg -= dt; this.timer -= dt; this.vel.x = (this.home.x - this.pos.x) * 3; this.vel.z = (this.home.z - this.pos.z) * 3;
    if (this.state === 'hiding') { this.vel.y = this.pos.y < this.anchor - 0.6 ? 16 : 0; if (this.timer <= 0) this.state = 'idle'; return; }
    const see = !p.dead && d < S.range && g.physics.sees(this.center, p.center), mid = (this.anchor + this.low) / 2 - 0.4;
    if (see && this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } else if (!see && d > S.range * 1.3) this.state = 'idle';
    const y = see ? clamp(p.pos.y + 0.5, this.low, this.anchor - 1.4) : mid + Math.sin(this.t * 0.6 + this.phase) * (this.anchor - this.low) * 0.25;
    this.vel.y = clamp((y - this.pos.y) * 3, -5, 5);
    if (!see) return;
    this.face(p.pos.x, p.pos.z, 7, dt);
    if (dist2(p.pos, this.pos) < this.radius + p.radius + 0.1 && this.touchesSphere(p.center, 0.6)) p.hurt(S.contactDamage, this.center, g, { attacker: this });
    if (p.webT <= 0 && this.web <= 0) {
      if (this.state !== 'aim') { this.state = 'aim'; this.timer = 0.45; g.emit('aim', this.center); return; }
      if (this.timer > 0) return;
      this.state = 'chase'; this.web = S.webCooldown * g.rng.range(0.8, 1.2);
      // La Tejedora lanza un abanico de tres.
      for (const q of this.spawn.elite ? [-0.35, 0, 0.35] : [0]) { const v = toward(this.center, lead(g, this.center, 15), 15), k = Math.cos(q), j = Math.sin(q); g.projectiles.push(new Projectile({ kind: 'web', owner: 'enemy', pos: this.center, vel: { x: v.x * k + v.z * j, y: v.y, z: v.z * k - v.x * j }, radius: 0.45, damage: 0, range: 24, source: this })); } g.emit('bite', this.center);
    } else if (p.webT > 0 && this.egg <= 0 && g.enemies.filter((e) => e.type === 'spiderling' && !e.dead).length < C.spiderling.max) {
      this.egg = S.eggCooldown; const t = 0.8, c = this.center, G = 24;
      g.projectiles.push(new Projectile({ kind: 'egg', owner: 'enemy', pos: c, radius: 0.25, damage: 0, range: 40, gravity: G, source: this, vel: { x: (p.pos.x - c.x) / t + g.rng.range(-2, 2), y: (p.pos.y - c.y) / t + G * t / 2, z: (p.pos.z - c.z) / t + g.rng.range(-2, 2) } }));
    }
  }
}

/** La Tejedora: además de redes y huevos, cae en picado sobre ti. Se esquiva saltando, y al caer queda aturdida. */
export class Weaver extends Spider {
  private spotFloor(g: Game): void { this.floor = g.physics.ground(this.home.x, this.anchor - 1, this.home.z, 40)?.y ?? this.floor; }
  private slam = 4; private chain = 0; private floor: number; private spot: V3;
  constructor(g: Game, s: Spawn) { super(g, s); this.floor = this.low - 1.3; this.spot = { ...this.home }; }
  get heavy(): boolean { return true; }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { if (o.source === 'explosion') this.hit(d, dir, g, o); else super.takeDamage(d, dir, k, g, { ...o, stun: 0 }); }
  /** La explosión no la espanta, pero sí le duele. */
  private hit(d: number, dir: { x: number; z: number }, g: Game, o: DamageOpts): void { Enemy.prototype.takeDamage.call(this, d, dir, 0, g, { ...o, stun: 0 }); }
  think(dt: number, g: Game): void {
    const p = g.player, W = C.weaver, s = this.state;
    if (s === 'rise' || s === 'mark' || s === 'drop' || s === 'down') {
      this.timer -= dt; this.vel.x = (this.home.x - this.pos.x) * 5; this.vel.z = (this.home.z - this.pos.z) * 5;
      if (s === 'rise') {
        // Sigue al jugador desde lo alto hasta que fija el sitio.
        const o = this.spot, a = p.pos.x - o.x, b = p.pos.z - o.z, d = Math.hypot(a, b), m = Math.min(1, W.roam / (d || 1)); this.home.x = o.x + a * m; this.home.z = o.z + b * m; this.vel.y = clamp((this.anchor - 2.2 - this.pos.y) * 5, -14, 14); this.face(p.pos.x, p.pos.z, 7, dt);
        if (this.timer <= 0) { this.state = 'mark'; this.timer = W.mark; this.spotFloor(g); g.emit('wave', { x: this.home.x, y: this.floor + 0.1, z: this.home.z }, { r: W.slamRadius }); g.emit('aim', this.center); }
      } else if (s === 'mark') { this.vel.y = 0; if (this.timer <= 0) { this.state = 'drop'; this.timer = 1.5; } }
      else if (s === 'drop') {
        this.vel.y = Math.max(-38, this.vel.y - 160 * dt);
        if (this.pos.y <= this.floor + 0.25 || this.timer <= 0) {
          this.pos.y = this.floor + 0.2; this.vel.y = 0; g.emit('quake', { ...this.pos, y: this.floor + 0.05 }, { r: W.slamRadius });
          if (!p.dead && dist2(p.pos, this.pos) < W.slamRadius && p.pos.y < this.floor + 0.8) p.hurt(W.slamDamage, this.center, g, {});
          if (this.chain > 0) { this.chain--; this.state = 'rise'; this.timer = 0.9; } else { this.state = 'down'; this.timer = W.downTime; }
        }
      } else { this.vel.y = 0; if (this.timer <= 0) { this.state = 'chase'; this.slam = W.slamCooldown; } }
      return;
    }
    super.think(dt, g); if (p.dead) return; this.slam -= dt;
    if (this.slam <= 0 && this.state === 'chase') { this.state = 'rise'; this.timer = 1.3; this.chain = this.hp < this.maxHp / 2 ? 1 : 0; g.emit('alert', this.center); }
  }
}

/** Rana: un enemigo hechizado por la Maga. Huye a saltos y desaparece si no la rematas. */
export class Frog extends Enemy {
  constructor(g: Game, s: Spawn) { super(g, s, 0.35, 0.5, 1); this.type = 'frog'; this.state = 'return'; this.timer = 3.2; this.knockMult = 2; }
  think(dt: number, g: Game): void {
    const p = g.player; this.timer -= dt; if (this.timer <= 0) { this.lost = true; this.die(g); return; }
    if (this.onGround) { this.brake(dt, 60); if (this.timer % 0.55 < dt) { const y = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + g.rng.range(-0.8, 0.8); this.yaw = y; this.vel = { x: Math.sin(y) * 7, y: 13, z: Math.cos(y) * 7 }; this.onGround = false; } }
  }
}

/** Arañita: sale de un huevo, corre hacia ti y salta. La explosión las mata a todas. */
export class Spiderling extends Enemy {
  private jumpCd = 0.4;
  constructor(g: Game, s: Spawn) { super(g, s, 0.3, 0.5, C.spiderling.hp); this.type = 'spiderling'; this.state = 'chase'; this.knockMult = 2; this.timer = C.spiderling.life; }
  think(dt: number, g: Game): void {
    const p = g.player, d = dist2(p.pos, this.pos); this.timer -= dt; this.jumpCd -= dt;
    if (this.timer <= 0) { this.lost = true; this.die(g); return; }
    if (p.dead) { this.brake(dt, 20); return; }
    this.face(p.pos.x, p.pos.z, 9, dt); const f = this.forward;
    if (this.onGround) {
      this.steer(f.x * C.spiderling.speed, f.z * C.spiderling.speed, 40, dt);
      if (this.jumpCd <= 0 && (d < 2.8 || this.blocked(g, f.x, f.z) === 'wall')) { this.vel.y = 13; this.onGround = false; this.jumpCd = g.rng.range(0.9, 1.6); }
    }
    if (d < this.radius + p.radius + 0.1 && Math.abs(p.pos.y + 0.6 - this.pos.y) < 1.1) p.hurt(C.spiderling.contactDamage, this.center, g, { attacker: this });
  }
}

/** Hada blanca: da vueltas a tu alrededor y canta para robarte maná. Cae de un golpe, si no lo esquiva. */
export class Fairy extends Enemy {
  private a: number; private w: number; private r = 4; private wave = 1; private dodgeCd = 0;
  angry = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.4, 1, C.fairy.hp); this.type = 'fairy'; this.flying = true; this.a = g.rng.range(0, 6); this.w = g.rng.chance(0.5) ? 1.3 : -1.3; if (s.y === undefined) { this.pos.y += 1.8; this.home.y += 1.8; } }
  get stats(): { range: number; drain: number; waveDamage: number; waveCooldown: number; dodgeChance: number } { return C.fairy; }
  private dodge(g: Game): void { this.dodgeCd = 1.2; this.a += this.w > 0 ? 1.1 : -1.1; this.r = 5.5; this.vel.y = 5; g.emit('fizzle', this.center, { text: '¡Esquiva!', color: '#cfeaff' }); }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void {
    if (this.dodgeCd <= 0 && o.source !== 'explosion' && o.source !== 'shockwave' && g.rng.chance(this.stats.dodgeChance)) { this.dodge(g); return; }
    super.takeDamage(d, dir, k, g, o);
  }
  think(dt: number, g: Game): void {
    const F = this.stats, p = g.player, c = p.center, d = dist3(c, this.center); this.wave -= dt * this.fierce.haste; this.dodgeCd -= dt;
    if (this.state === 'idle') {
      const x = this.home.x + Math.sin(this.t * 0.7) * 1.6, z = this.home.z + Math.cos(this.t * 0.5) * 1.6;
      this.vel = { x: (x - this.pos.x) * 2, y: (this.home.y + Math.sin(this.t * 1.7) * 0.4 - this.pos.y) * 2, z: (z - this.pos.z) * 2 }; this.yaw = this.t * 0.7;
      if (!p.dead && d < F.range * this.fierce.sight && g.physics.sees(this.center, c)) { this.state = 'chase'; this.rally(g); this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); g.story?.tip(this.type === 'blackFairy' ? 'negra' : 'hada'); g.emit('alert', this.center); }
      return;
    }
    if (p.dead || d > F.range * 1.8 * this.fierce.sight) { this.state = 'idle'; this.angry = 0; return; }
    if (g.rng.chance(dt * 0.4)) this.w *= -1;
    this.a += this.w * dt; this.r = approach(this.r, 3.4 + Math.sin(this.t * 0.8) * 1.4, dt * 2.5);
    const to = { x: p.pos.x + Math.sin(this.a) * this.r, y: p.pos.y + 1.1 + Math.sin(this.t * 2.1) * 0.5, z: p.pos.z + Math.cos(this.a) * this.r };
    // Busca un hueco por encima si hay algo en medio.
    const floor = g.physics.ground(to.x, p.pos.y + 4, to.z, 6)?.y; if (floor !== undefined && to.y < floor + 0.5) to.y = floor + 0.5;
    for (const k of ['x', 'y', 'z'] as const) this.vel[k] = approach(this.vel[k], clamp((to[k] - this.pos[k]) * 4, -9, 9), 55 * dt);
    this.face(p.pos.x, p.pos.z, 10, dt);
    if (g.story?.busy) return;
    p.drainT = 0.4;
    if (p.mana >= 1) { this.angry = Math.max(0, this.angry - dt * 2); if (!C.debug.infiniteMana && !C.debug.godMode) p.mana = Math.max(0, p.mana - F.drain * dt); return; }
    this.angry = Math.min(1, this.angry + dt * 2);
    if (this.wave <= 0 && this.angry >= 1) { this.wave = F.waveCooldown * g.rng.range(0.8, 1.3); g.projectiles.push(new Projectile({ kind: 'sonic', owner: 'enemy', pos: this.center, vel: toward(this.center, lead(g, this.center, 12), 12), radius: 0.4, damage: F.waveDamage, range: 22, ghost: true, source: this })); g.emit('sonic', this.center); }
  }
}
