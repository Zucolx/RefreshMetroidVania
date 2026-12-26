// La compañía del Gran Teatro: marionetas sin hilos que se mueven a tirones,
// el actor sombra que repite lo que haces, máscaras que se ríen, payasos de
// resorte disfrazados de regalo y el Títere Gigante, que el Ojo mueve desde la
// claraboya.
import { CONFIG as C } from '../../data/config.ts';
import { BOARDS, fromTheater } from '../../data/theater.ts';
import { approach, clamp, dist3, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { lead } from './mind.ts';

type Dir = { x: number; z: number };

/** Marioneta sin hilos: se arrastra, cuelga sin fuerza y arranca de golpe con un latigazo de los hilos rotos. */
export class Marionette extends Enemy {
  /** Sacudida del cuerpo (dibujo). */ twitch = 0; private struck = false; private again = 0; private way: Dir = { x: 0, z: 1 };
  constructor(g: Game, s: Spawn) { super(g, s, 0.45, 1.7, C.marioneta.hp); this.type = 'marioneta'; this.timer = g.rng.range(0.3, 1.4); }
  get star(): boolean { return !!this.spawn.elite; }
  onHurt(g: Game): void { this.twitch = 1; if (this.state === 'idle') { this.state = 'chase'; this.timer = 0.3; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.fall(1.4); }
  private fall(t: number): void { this.state = 'limp'; this.timer = t; this.twitch = 0; }
  private warn(g: Game, t: number): void { this.state = 'windup'; this.timer = t; this.parryT = t + 0.12; this.struck = false; g.emit('aim', this.center); }
  think(dt: number, g: Game): void {
    const M = C.marioneta, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, S = this.scale, reach = M.reach * S; this.timer -= dt; this.twitch = Math.max(0, this.twitch - dt * 4);
    switch (this.state) {
      case 'idle': this.brake(dt, 30); if (this.timer <= 0) { this.timer = g.rng.range(0.8, 2); this.twitch = 0.6; } if (!p.dead && !g.story?.busy && this.seesPlayer(g, M.range)) { this.state = 'chase'; this.timer = 0.35; this.twitch = 1; g.emit('alert', this.center); g.emit('jack', this.center, { kind: 'madera' }); g.story?.tip('marioneta'); } break;
      case 'return': case 'chase': {
        if (p.dead || d > M.lose) { this.brake(dt, 20); if (p.dead) this.state = 'idle'; break; } this.state = 'chase'; this.face(p.pos.x, p.pos.z, 7, dt); const wall = this.blocked(g, dx, dz, 2); this.steer(wall ? 0 : dx / d * M.slow, wall ? 0 : dz / d * M.slow, 26, dt); if (d < reach * 0.92 && g.takeToken(this)) { this.warn(g, M.windup); break; }
        if (this.timer > 0) break; const r = g.rng.range(0, 1); if (r < 0.68 && d > reach * 0.8) { this.state = 'jerk'; this.timer = M.jerkTime; this.twitch = 1; const a = yawOf(dx, dz) + g.rng.range(-0.35, 0.35); this.way = { x: Math.sin(a), z: Math.cos(a) }; if (this.onGround) { this.vel.y = 5; this.onGround = false; } g.emit('jack', this.center, { kind: 'madera' }); } else if (r < 0.84 && !this.star) this.fall(g.rng.range(0.35, 0.8)); else this.timer = g.rng.range(0.25, 0.6); break;
      }
      case 'jerk': { const b = this.onGround ? this.blocked(g, this.way.x, this.way.z, 2.4) : null; this.steer(b ? 0 : this.way.x * M.jerk, b ? 0 : this.way.z * M.jerk, 90, dt); if (this.timer <= 0) { if (d < reach && g.takeToken(this)) this.warn(g, M.windup * 0.85); else { this.state = 'chase'; this.timer = g.rng.range(0.2, 0.6); } } break; }
      case 'windup': this.brake(dt, 44); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.24; this.attackId++; this.twitch = 1; g.emit('bite', this.center, { kind: 'latigo' }); } break;
      case 'axe': this.brake(dt, 30); if (!this.struck && this.timer < 0.19 && this.strike(g, reach, this.star ? M.starDamage : M.damage)) this.struck = true; if (this.timer <= 0) { if (this.again < (this.star ? 2 : 1) && d < reach + 0.6 && g.rng.chance(this.star ? 0.8 : 0.35)) { this.again++; this.warn(g, this.star ? 0.3 : 0.2); } else { this.again = 0; g.releaseToken(this); this.fall(g.rng.range(0.6, 1.1)); } } break;
      // Cuelga sin fuerza: el mejor momento para golpearla
      case 'limp': this.brake(dt, 30); if (this.timer <= 0) { this.state = 'chase'; this.timer = g.rng.range(0.3, 0.9); this.twitch = 1; } break;
    }
  }
}

type Echo = 'tajo' | 'embestida' | 'salto' | 'magia';
/** Actor sombra: repite tu última acción medio segundo después. */
export class ShadowActor extends Enemy {
  /** Lo que está imitando y cuánto lleva. */ act: { kind: Echo; t: number } | null = null; /** Destello al imitar. */ echo = 0; private queue: { kind: Echo; at: number }[] = []; private was = { atk: null as object | null, dash: false, vy: 0, cast: 0 }; private bored = 0; private struck = false; private to: Dir = { x: 0, z: 1 };
  constructor(g: Game, s: Spawn) { super(g, s, 0.42, 1.8, C.sombra.hp); this.type = 'sombra'; this.knockMult = 0.6; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.act = null; this.queue = []; this.state = 'chase'; }
  /** Apunta lo que haces para repetirlo. */
  private watch(g: Game): void {
    const p = g.player, W = this.was, at = this.t + C.sombra.delay, add = (kind: Echo) => { if (this.queue.length < 4) this.queue.push({ kind, at }); }; const a = p.kit.atk; if (a && a !== W.atk) add('tajo'); if (p.dashT > 0 && !W.dash) add('embestida'); if (p.vel.y > 14 && W.vy < 6) add('salto'); if (p.castT > 0.05 && W.cast <= 0.05) add('magia'); this.was = { atk: a, dash: p.dashT > 0, vy: p.vel.y, cast: p.castT };
  }
  think(dt: number, g: Game): void {
    const S = C.sombra, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.echo = Math.max(0, this.echo - dt * 3); if (this.state === 'idle') { this.brake(dt, 30); if (!p.dead && !g.story?.busy && this.seesPlayer(g, S.range)) { this.state = 'chase'; g.emit('alert', this.center); g.story?.tip('sombra'); } return; }
    if (p.dead || d > S.lose) { this.brake(dt, 30); this.act = null; if (p.dead) this.state = 'idle'; return; } this.watch(g); while (this.queue.length && this.queue[0].at < this.t - 0.5) this.queue.shift();
    if (!this.act && this.queue.length && this.queue[0].at <= this.t) this.start(this.queue.shift()!.kind, g, dx / d, dz / d, d); const a = this.act;
    if (!a) { this.state = 'chase'; this.bored += dt; this.face(p.pos.x, p.pos.z, 8, dt); const go = d > 2.4 ? 1 : d < 1.6 ? -0.6 : 0, b = this.blocked(g, dx * go, dz * go, 2.2); this.steer(b ? 0 : dx / d * go * S.speed, b ? 0 : dz / d * go * S.speed, 28, dt); if (this.bored > S.patience && d < 3 && g.takeToken(this)) this.start('tajo', g, dx / d, dz / d, d); return; }
    a.t += dt; const k = a.kind;
    if (k === 'tajo') { this.state = a.t < S.windup ? 'windup' : 'axe'; if (a.t < S.windup) { this.face(p.pos.x, p.pos.z, 10, dt); this.brake(dt, 40); } else { if (a.t - dt < S.windup) { this.attackId++; g.emit('bite', this.center, { kind: 'hacha' }); const v = clamp((d - 1.4) * 4, 0, 10); this.vel.x = this.forward.x * v; this.vel.z = this.forward.z * v; } this.brake(dt, 26); if (!this.struck) this.struck = this.strike(g, S.reach, S.damage); } if (a.t > S.windup + 0.28) this.stop(g); }
    else if (k === 'embestida') { this.state = 'leap'; const b = this.blocked(g, this.to.x, this.to.z, 2.2); this.vel.x = b ? 0 : this.to.x * S.lunge; this.vel.z = b ? 0 : this.to.z * S.lunge; if (!this.struck && d < 1.2 && Math.abs(p.pos.y - this.pos.y) < 1.5) this.struck = p.hurt(S.lungeDamage, this.center, g, { attacker: this }) !== 'ignored'; if (a.t > 0.26) this.stop(g); }
    else if (k === 'salto') { this.state = 'leap'; if (!this.struck && this.vel.y < 0 && d < 1.3 && Math.abs(p.pos.y - this.pos.y) < 1.6) this.struck = p.hurt(S.damage, this.center, g, { attacker: this }) !== 'ignored'; if (a.t > 0.15 && this.onGround || a.t > 1.6) this.stop(g); }
    else { this.state = 'windup'; this.face(p.pos.x, p.pos.z, 10, dt); this.brake(dt, 40); if (a.t > 0.3) { const c = this.center, q = lead(g, c, S.boltSpeed), l = dist3(q, c) || 1; g.projectiles.push(new Projectile({ kind: 'orb', owner: 'enemy', pos: { x: c.x + this.forward.x * 0.6, y: c.y + 0.2, z: c.z + this.forward.z * 0.6 }, vel: { x: (q.x - c.x) / l * S.boltSpeed, y: (q.y - c.y) / l * S.boltSpeed, z: (q.z - c.z) / l * S.boltSpeed }, radius: 0.28, damage: S.bolt, range: 24 })); g.emit('shoot', c); this.stop(g); } }
  }
  private start(kind: Echo, g: Game, x: number, z: number, d: number): void {
    if (kind === 'tajo' && d > 6.5) return; this.act = { kind, t: 0 }; this.echo = 1; this.struck = false; this.bored = 0; this.to = { x, z }; this.yaw = yawOf(x, z); g.emit('scene', this.center, { kind: 'eco', r: 1.1 }); if (kind === 'tajo') this.parryT = C.sombra.windup + 0.14; else if (kind === 'salto') { if (!this.onGround) { this.act = null; return; } const T = 0.72; this.vel = { x: x * Math.min(d, 8) / T, y: C.physics.gravity * T / 2, z: z * Math.min(d, 8) / T }; this.onGround = false; } else if (kind === 'embestida') g.emit('dash', this.center, { kind: 'enemy' });
  }
  private stop(g: Game): void { this.act = null; this.state = 'chase'; g.releaseToken(this); }
}

/** Máscara risueña: flota lejos, esquiva parte de los golpes y suelta carcajadas. */
export class LaughMask extends Enemy {
  /** 0…1: se está riendo. */ laugh = 0; private side: number; private cd: number; private slip = 0; private hop: V3 | null = null;
  constructor(g: Game, s: Spawn) { super(g, s, 0.45, 0.9, C.mascara.hp); this.type = 'mascara'; this.flying = true; this.side = g.rng.chance(0.5) ? 1 : -1; this.cd = g.rng.range(0.8, 2); if (s.y === undefined) { this.pos.y += 3; this.home.y += 3; } }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 1.2; }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    // Mientras se ríe, mareada o ante una explosión no puede esquivar
    if (!this.dead && this.slip <= 0 && this.state === 'chase' && this.stun <= 0 && this.slowT <= 0 && !AREA.has(o.source) && g.rng.chance(C.mascara.dodge)) { this.slip = 0.7; const s = this.side *= -1; this.hop = { x: -dir.z * s * 9 + dir.x * 5, y: 4, z: dir.x * s * 9 + dir.z * 5 }; g.emit('text', { ...this.center, y: this.center.y + 0.7 }, { text: '¡Ji, ji!', color: '#ffb3e6' }); g.emit('laugh', this.center, { kind: 'esquiva' }); this.onHurt(g); return; }
    super.takeDamage(dmg, dir, knock, g, o);
  }
  think(dt: number, g: Game): void {
    const M = C.mascara, p = g.player, c = p.center, m = this.center, dx = c.x - m.x, dz = c.z - m.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt; this.slip -= dt; const fly = (x: number, y: number, z: number, r: number) => { this.vel.x = approach(this.vel.x, x, r * dt); this.vel.y = approach(this.vel.y, y, r * dt); this.vel.z = approach(this.vel.z, z, r * dt); };
    if (this.hop) { this.vel = this.hop; this.hop = null; } if (this.slip > 0.45) { fly(0, 0, 0, 12); return; }
    switch (this.state) {
      case 'idle': case 'return': fly((this.home.x + Math.sin(this.t * 0.7) - this.pos.x) * 2, (this.home.y + Math.sin(this.t * 1.7) * 0.4 - this.pos.y) * 2, (this.home.z + Math.cos(this.t * 0.6) - this.pos.z) * 2, 20); if (!p.dead && !g.story?.busy && d < M.range && Math.abs(c.y - m.y) < 9 && g.physics.sees(m, c)) { this.state = 'chase'; g.emit('alert', m); g.story?.tip('mascara'); } break;
      case 'chase': {
        if (p.dead || d > M.lose) { this.state = 'idle'; break; } this.laugh = Math.max(0, this.laugh - dt * 3); this.face(p.pos.x, p.pos.z, 6, dt); const gap = clamp((d - M.keep) * 0.6, -1, 1), up = (g.physics.ground(this.pos.x, this.pos.y + 0.4, this.pos.z, 12)?.y ?? p.pos.y) + 2.1 + Math.sin(this.t * 2.1) * 0.5, wall = g.physics.cast(m, -dz / d * this.side, 0, dx / d * this.side, 1.5); if (wall) this.side *= -1;
        fly((dx / d * gap - dz / d * this.side * 0.75) * M.speed, clamp((Math.max(up, p.pos.y + 1.6) - this.pos.y) * 2.4, -5, 5), (dz / d * gap + dx / d * this.side * 0.75) * M.speed, 26); if (this.cd <= 0 && d < M.keep + 6 && g.physics.sees(m, c) && g.takeToken(this)) { this.state = 'windup'; this.timer = M.windup; this.parryT = M.windup + 0.1; g.emit('aim', m, { kind: 'fuego' }); } break;
      }
      case 'windup': fly(0, 0, 0, 40); this.face(p.pos.x, p.pos.z, 9, dt); this.laugh = Math.min(1, this.laugh + dt * 4); if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.55; this.attackId++; g.emit('laugh', m, { text: '¡JA, JA, JA!' }); for (const a of this.wild ? [-0.3, 0, 0.3] : [0]) { const q = lead(g, m, M.shot), y = yawOf(q.x - m.x, q.z - m.z) + a, h = Math.hypot(q.x - m.x, q.z - m.z), l = Math.hypot(h, q.y - m.y) || 1; g.projectiles.push(new Projectile({ kind: 'sonic', owner: 'enemy', pos: { ...m }, vel: { x: Math.sin(y) * h / l * M.shot, y: (q.y - m.y) / l * M.shot, z: Math.cos(y) * h / l * M.shot }, radius: 0.42, damage: M.damage, range: 20 })); } } break;
      case 'axe': fly(0, 0, 0, 40); this.laugh = 1; if (this.timer <= 0) { g.releaseToken(this); this.cd = M.every * g.rng.range(0.8, 1.3); this.state = 'chase'; } break;
      case 'recover': fly(0, clamp((p.pos.y + 0.9 - this.pos.y) * 3, -6, 2), 0, 40); this.laugh = 0; if (this.timer <= 0) this.state = 'chase'; break;
    }
  }
}
const AREA = new Set(['bomba', 'explosion', 'fuego', 'tierra', 'arena', 'quake', 'eco', 'hilos', 'burn', 'acido']);

/** Payaso de resorte: una caja de regalo hasta que te acercas. */
export class JackClown extends Enemy {
  /** Cuánto ha salido el muelle (0…1) y hasta dónde llega el guante. */ out = 0; punch = 0; private struck = false; private calm = 0; private hops = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.55, 1.1, C.payaso.hp); this.type = 'payaso'; this.state = 'hidden'; }
  get concealed(): boolean { return this.state === 'hidden' && this.out < 0.2; }
  onHurt(g: Game): void { if (this.state === 'hidden') this.spring(g, 0.18); }
  onParried(g: Game): void { super.onParried(g); this.dizzy(1.5); }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void { super.takeDamage(this.state === 'recover' ? dmg * C.payaso.openMult : dmg, dir, knock, g, o); }
  private dizzy(t: number): void { this.state = 'recover'; this.timer = t; this.punch = 0; }
  private spring(g: Game, t: number): void { this.state = 'windup'; this.timer = t; this.parryT = t + 0.14; this.struck = false; g.emit('jack', this.center, { kind: 'salta' }); g.story?.tip('payaso'); }
  think(dt: number, g: Game): void {
    const J = C.payaso, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.out = approach(this.out, this.state === 'hidden' ? 0 : 1, dt * (this.state === 'hidden' ? 2.5 : 9)); if (this.state !== 'axe') this.punch = approach(this.punch, 0, dt * 5);
    switch (this.state) {
      case 'hidden': case 'idle': this.state = 'hidden'; this.brake(dt, 40); if (!p.dead && !g.story?.busy && d < J.trigger && Math.abs(p.pos.y - this.pos.y) < 2 && g.physics.sees(this.center, p.center)) this.spring(g, J.windup); break;
      case 'windup': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 11, dt); if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.3; this.attackId++; g.emit('bite', this.center, { kind: 'hacha' }); } break;
      case 'axe': this.brake(dt, 40); this.punch = clamp((0.3 - this.timer) / 0.1, 0, 1); if (!this.struck && this.timer < 0.24 && this.strike(g, J.reach, J.damage)) { this.struck = true; p.vel.x += this.forward.x * 11; p.vel.z += this.forward.z * 11; } if (this.timer <= 0) { g.releaseToken(this); this.dizzy(J.dizzy); this.hops = 0; } break;
      case 'recover': this.brake(dt, 40); if (this.timer <= 0) { this.state = 'chase'; this.timer = 0.3; this.calm = 0; } break;
      case 'chase': {
        this.face(p.pos.x, p.pos.z, 9, dt); if (p.dead || d > J.lose) { this.calm += dt; this.brake(dt, 40); if (this.calm > 2) this.state = 'hidden'; break; } this.calm = 0; if (!this.onGround) break; this.brake(dt, 60); if (d < J.reach * 0.85 && Math.abs(p.pos.y - this.pos.y) < 1.8 && this.timer <= 0 && g.takeToken(this)) { this.spring(g, J.windup * 0.9); break; }
        if (this.timer <= 0) { this.timer = 0.32; this.hops++; const b = this.blocked(g, dx, dz, 2.4), a = yawOf(dx, dz) + (b ? 1.4 : g.rng.range(-0.3, 0.3)); this.vel = { x: Math.sin(a) * J.hop, y: 9, z: Math.cos(a) * J.hop }; this.onGround = false; g.emit('jack', this.pos, { kind: 'bota' }); } break;
      }
    }
  }
}

type Move = 'slam' | 'head' | 'maw' | 'hoist' | 'cast' | 'rain' | 'trip';
export interface Sack { x: number; y: number; z: number; t: number; T: number; hit: boolean }
/**
 * El Títere Gigante, como en RE·IMAGE: casi siete metros de madera y porcelana agrietada. Baja
 * colgando, sin vida, y espera a que te acerques. No habla: cruje, castañetea y se ríe. Por debajo
 * del 60 % pierde la cabeza para siempre, y la cabeza se queda en el suelo, mirándote.
 */
export class Puppet extends Enemy {
  readonly boss = 'Títere Gigante'; get haunted(): boolean { return false; }
  /** Cabeza lanzada, atada a un hilo. */ head: { pos: V3; dir: V3; back: boolean; t: number; out: boolean; in: boolean } | null = null; headless = false; /** Hilos que escupe la boca del pecho. */ threads: { pos: V3; vel: V3; d: number }[] = []; /** Boca: 0 cerrada, 1 abierta. */ mouth = 0; /** Sacos que caen del telar. */ sacks: Sack[] = []; /** Hilos ya rotos (0…5). */ cut = 0; /** Se incorpora (0…1) y se desploma. */ rise = 0; collapse = 0; /** La cabeza perdida: rueda, se queda quieta y sigue mirando. */ stray: { pos: V3; vel: V3; rest: boolean; spin: number; laugh: number; next: number } | null = null; /** Dónde cae el manotazo (el brazo se estira hasta ahí). */ mark: V3 | null = null;
  private cd = 0.6; private hoistCd = 6; private last: Move = 'rain'; private struck = false; private jolt = 0; private joltV = 0; private spun = 0; private step = 0; private beat = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 1.15, 5.6, C.titere.hp); this.type = 'titere'; this.knockMult = 0; this.state = 'lower'; this.timer = 2.4; this.flying = true; this.pos.y += 13; this.yaw = yawOf(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z); }
  /** Todavía cuelga sin vida: ni música, ni barra de vida. */ get asleep(): boolean { return this.state === 'lower' || this.state === 'wait' || this.state === 'wake' && this.rise < 0.7; }
  get heavy(): boolean { return true; }
  /** Cuánto se apaga el escenario: a oscuras hasta que se le encienden los ojos. */ get gloom(): number { return this.dead ? 0 : this.state === 'ending' ? 0.75 : this.asleep || this.state === 'reel' ? 1 : this.headless ? 0.86 : 0.72; }
  /** Dónde está quien arrastra. */ get reeled(): V3 | null { return this.prey; } private prey: V3 | null = null;
  private get mid(): V3 { return fromTheater(BOARDS.x, BOARDS.y, BOARDS.z); }
  /** La boca del pecho. */ get maw(): V3 { const f = this.forward; return { x: this.pos.x + f.x * 0.9, y: this.pos.y + 3, z: this.pos.z + f.z * 0.9 }; }
  /** Donde nace el cuello. */ private get neck(): V3 { const f = this.forward; return { x: this.pos.x + f.x * 0.5, y: this.pos.y + 4.9, z: this.pos.z + f.z * 0.5 }; }
  get open(): boolean { return this.state === 'landed' || this.state === 'stagger' || this.state === 'down' || this.state === 'convulse'; }
  get note(): { text: string; color: string } | null {
    if (this.open) return { text: 'Se le aflojan los hilos: golpea ahora', color: '#ffe27a' };
    switch (this.state) { case 'windup': return { text: '¡Manotazo! Llega muy lejos: apártate a un lado', color: '#ff8a7a' }; case 'headWarn': return { text: 'Va a lanzarte la cabeza: va y vuelve', color: '#ff9a5a' }; case 'mawOpen': case 'threads': return { text: 'Escupe hilos: muévete de lado', color: '#ff9a5a' }; case 'reel': return { text: '¡Atrapado! Pulsa atacar sin parar', color: '#ffd84a' }; case 'hang': case 'dropWarn': return { text: 'Cuelga sobre ti: que la sombra no te pille', color: '#ff8a7a' }; } return this.headless ? { text: 'Sin cabeza es más rápido… y más torpe', color: '#ffb0c8' } : null;
  }
  private go(s: string, t: number): void { this.state = s; this.timer = t; this.struck = false; }
  takeDamage(dmg: number, dir: Dir, _knock: number, g: Game, o: DamageOpts): void {
    if (this.state === 'wait') { this.rouse(g); return; } if (this.dead || ['lower', 'wake', 'hang', 'hoist', 'ending'].includes(this.state)) return; super.takeDamage(Math.round(dmg * (this.open ? C.titere.openMult : 1)), dir, 0, g, { ...o, stun: 0, lift: undefined, fling: undefined }); if (this.dead || (this.state as string) === 'ending') return;
    const lost = Math.floor((1 - this.hp / this.maxHp) * 6); if (lost > this.cut && this.cut < 5) { this.cut = Math.min(5, lost); g.emit('snap', { ...this.pos, y: this.pos.y + 6 }); }
    if (!this.headless && this.hp < this.maxHp * C.titere.headAt) { this.headless = this.rage = true; this.head = null; this.threads = []; this.loose(g); this.flying = false; { const n = this.neck, a = this.yaw + (g.rng.chance(0.5) ? 1 : -1) * g.rng.range(1.2, 2); this.stray = { pos: n, vel: { x: Math.sin(a) * 4.6, y: 9, z: Math.cos(a) * 4.6 }, rest: false, spin: 0, laugh: 0, next: 1.6 }; } g.emit('snap', { ...this.pos, y: this.pos.y + 5 }, { kind: 'cabeza' }); g.emit('clap', fromTheater(0, 3, 6), { a: 1 }); g.hitstop = Math.max(g.hitstop, 0.16); g.emit('text', { ...this.pos, y: this.pos.y + 6.2 }, { text: '¡Ha perdido la cabeza!', color: '#ffd27a' }); g.emit('quake', this.pos, { r: 5 }); this.go('convulse', 1.9); }
  }
  private rouse(g: Game): void { if (this.state !== 'wait') return; this.go('wake', 2.9); this.step = 0; this.rise = 0; g.emit('dread', this.center, { kind: 'cruje' }); g.story?.giantWakes(this); }
  private waking(g: Game): void {
    this.rise = clamp(1 - this.timer / 2.9, 0, 1); const at = [0.08, 0.24, 0.38, 0.52, 0.72, 0.8, 0.9], o = { ...this.pos, y: this.pos.y + 6 }; while (this.step < at.length && this.rise >= at[this.step]) { const i = this.step++; if (i < 4) { g.emit('snap', o, { kind: 'tensa' }); g.emit('dread', o, { kind: 'cruje' }); } else if (i === 4) g.emit('dread', o, { kind: 'cuello' }); else if (i === 5) g.emit('dread', o, { kind: 'risa' }); else { g.emit('dread', this.center, { kind: 'despierta' }); g.emit('quake', this.pos, { r: 5 }); } }
    if (this.timer <= 0) { this.rise = 1; this.go('chase', 0); this.cd = 0.7; }
  }
  /** Despierta dentro de una escena, con el resto del mundo parado. */
  stir(dt: number, g: Game): void { this.t += dt; this.timer -= dt; if (this.state === 'wake') this.waking(g); this.mouth = approach(this.mouth, this.rise > 0.84 && this.state === 'wake' ? 1 : 0, dt * 4); }
  /** No cae de golpe: los hilos se rompen uno a uno, se desploma y el Ojo se cierra. */
  die(g: Game): void {
    if (this.lost || !g.story) { super.die(g); return; } if (this.state === 'ending') return; this.hp = 1; this.go('ending', 4.4); this.step = 0; this.parryT = this.flash = 0; this.head = null; this.threads = []; this.sacks = []; this.mark = null; this.flying = false; this.vel = { x: 0, y: 0, z: 0 }; this.loose(g); g.releaseToken(this); g.setLock(null);
    for (const e of g.enemies) if (e !== this && !e.dead && e.spawn.arena === this.spawn.arena) { e.dead = e.lost = true; g.emit('fizzle', e.center, { color: '#ffd9a0' }); }
  }
  onParried(g: Game): void { this.parryT = 0; g.emit('snap', this.center); this.go('stagger', 1.5); }
  private loose(g: Game): void { const c = g.player.captured; if (c?.by === this) g.player.captured = null; }
  update(dt: number, g: Game): void {
    super.update(dt, g); this.prey = g.player.captured?.by === this ? g.player.center : null; this.roll(dt, g); if (this.dead) { this.head = null; this.threads = []; this.sacks = []; this.loose(g); return; }
    const m = this.mid, x = this.pos.x - m.x, z = this.pos.z - m.z, l = Math.hypot(x, z), R = BOARDS.r - 1.4; if (l > R) { this.pos.x = m.x + x / l * R; this.pos.z = m.z + z / l * R; } if (!this.flying && this.pos.y < m.y) this.pos.y = m.y; if (g.story?.busy || this.state === 'ending') return; this.flyHead(dt, g); this.fall(dt, g);
    const p = g.player; for (const t of this.threads) { t.pos.x += t.vel.x * dt; t.pos.y += t.vel.y * dt; t.pos.z += t.vel.z * dt; t.d += C.titere.threadSpeed * dt; if (this.state === 'threads' && !p.dead && !p.captured && p.dashT <= 0 && p.invulnT <= 0 && !p.kit.invulnerable() && dist3(t.pos, p.center) < 0.95) { if (p.shieldT > 0 || p.kit.blocks(t.pos)) { t.d = 99; g.emit('block', t.pos); continue; } p.captured = { by: this, n: 0, need: this.rage ? C.titere.struggleRage : C.titere.struggle }; p.kit.cancel(g); p.kit.stopRide(); this.go('reel', 6); this.threads = []; g.emit('web', p.center, { text: '¡Atrapado!' }); g.story?.tip('atrapado'); break; } } this.threads = this.threads.filter((t) => t.d < C.titere.threadRange);
    const wide = this.state === 'mawOpen' || this.state === 'threads' || this.state === 'reel' || this.state === 'wake' && this.rise > 0.84, was = this.mouth; this.mouth = approach(this.mouth, wide ? (this.state === 'reel' ? 0.55 + 0.45 * Math.abs(Math.sin(this.t * 6)) : 1) : this.headless ? 0.24 + 0.07 * Math.sin(this.t * 3) : 0, dt * (wide ? 2.8 : 4)); if (this.state === 'reel' && was > 0.72 && this.mouth <= 0.72) g.emit('dread', this.maw, { kind: 'muerde' }); if (was < 0.3 && this.mouth >= 0.3 && wide) g.emit('dread', this.maw, { kind: 'abre' });
  }
  /** La cabeza perdida rebota, se queda de lado y, de vez en cuando, se ríe. */
  private roll(dt: number, g: Game): void {
    const s = this.stray; if (!s) return; s.laugh = Math.max(0, s.laugh - dt); if (!s.rest) { const m = this.mid; s.vel.y -= 24 * dt; for (const k of ['x', 'y', 'z'] as const) s.pos[k] += s.vel[k] * dt; s.spin += dt * 7; const x = s.pos.x - m.x, z = s.pos.z - m.z, l = Math.hypot(x, z), R = BOARDS.r - 1.6; if (l > R) { s.pos.x = m.x + x / l * R; s.pos.z = m.z + z / l * R; s.vel.x *= -0.4; s.vel.z *= -0.4; } if (s.pos.y < m.y + 0.6 && s.vel.y < 0) { s.pos.y = m.y + 0.6; g.emit('jack', s.pos, { kind: 'madera' }); s.vel = { x: s.vel.x * 0.55, y: s.vel.y * -0.36, z: s.vel.z * 0.55 }; if (s.vel.y < 1.6) s.rest = true; } return; }
    if (this.dead || this.state === 'ending' || g.story?.busy) return; if ((s.next -= dt) <= 0) { s.next = g.rng.range(3.4, 6); s.laugh = 0.8; g.emit('dread', s.pos, { kind: 'risa' }); }
  }
  /** La cabeza va, castañetea y vuelve tirada del hilo: golpea en los dos viajes. */
  private flyHead(dt: number, g: Game): void {
    const h = this.head, S = C.titere, p = g.player; if (!h) return; h.t += dt; if (!h.back) { for (const k of ['x', 'y', 'z'] as const) h.pos[k] += h.dir[k] * S.headSpeed * dt; if (h.t * S.headSpeed > S.headRange || g.physics.cast(h.pos, h.dir.x, h.dir.y, h.dir.z, 0.7)) { h.back = true; h.t = 0; } } else { const n = this.neck, l = dist3(n, h.pos) || 1, v = (12 + h.t * 14) * dt; if (l < 0.8 || h.t > 3) { this.head = null; g.emit('jack', n, { kind: 'madera' }); return; } for (const k of ['x', 'y', 'z'] as const) h.pos[k] += (n[k] - h.pos[k]) / l * v; }
    const key = h.back ? 'in' : 'out'; if (!h[key] && !p.dead && dist3(h.pos, p.center) < 1.15) h[key] = p.hurt(S.head, h.pos, g, { shooter: this }) !== 'ignored';
  }
  private fall(dt: number, g: Game): void { const p = g.player; for (const s of this.sacks) { s.t += dt; if (s.t >= s.T && !s.hit) { s.hit = true; g.emit('quake', { x: s.x, y: s.y, z: s.z }, { r: 1.6, kind: 'saco' }); if (!p.dead && Math.hypot(p.pos.x - s.x, p.pos.z - s.z) < 1.6 && p.pos.y < s.y + 1.4) p.hurt(C.titere.sack, { x: s.x, y: s.y, z: s.z }, g, {}); } } if (this.sacks.length) this.sacks = this.sacks.filter((s) => s.t < s.T + 0.5); }
  private rain(g: Game, n: number, spread: number): void { const p = g.player, m = this.mid; for (let i = 0; i < n; i++) { const a = g.rng.range(0, 6.28), r = i ? g.rng.range(spread * 0.4, spread) : 0, x = p.pos.x + p.vel.x * 0.4 + Math.sin(a) * r, z = p.pos.z + p.vel.z * 0.4 + Math.cos(a) * r, l = Math.hypot(x - m.x, z - m.z), k = l > BOARDS.r - 1 ? (BOARDS.r - 1) / l : 1; this.sacks.push({ x: m.x + (x - m.x) * k, y: m.y, z: m.z + (z - m.z) * k, t: 0, T: 0.8 + i * 0.17, hit: false }); } }
  private wide(g: Game, reach: number, dmg: number, half: number): boolean { const p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (p.dead || d > reach + p.radius || p.pos.y > this.pos.y + 3.4 || d > 1.4 && Math.abs(wrap(yawOf(dx, dz) - this.yaw)) > half) return false; return p.hurt(dmg, this.center, g, { attacker: this }) !== 'ignored'; }
  think(dt: number, g: Game): void {
    const S = C.titere, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, q = this.rage ? 0.76 : 1; this.timer -= dt; this.cd -= dt; this.hoistCd -= dt; if (p.dead) { this.loose(g); if (!this.flying) this.brake(dt, 40); return; }
    switch (this.state) {
      // Baja de la oscuridad colgando, como un muñeco al que nadie mueve, y se queda así
      case 'lower': { this.vel = { x: 0, y: 0, z: 0 }; const k = clamp(1 - this.timer / 2.4, 0, 1), y = this.mid.y + 13 * (1 - k) * (1 - k); if (Math.floor(k * 6) !== this.step) { this.step = Math.floor(k * 6); g.emit('dread', { ...this.pos, y: this.pos.y + 6 }, { kind: 'cruje' }); } this.pos.y = y; if (this.timer <= 0) { this.pos.y = this.mid.y; this.flying = false; this.go('wait', 3.2); } break; }
      case 'wait': this.brake(dt, 40); if (d < 5.6 || this.timer <= 0) this.rouse(g); break;
      // Los hilos se tensan uno a uno; al final levanta la cabeza de golpe y se le encienden los ojos
      case 'wake': {
        this.brake(dt, 40); this.waking(g); break;
      }
      case 'ending': {
        this.brake(dt, 40); const t = 4.4 - this.timer; while (this.step < 5 && t > 0.3 + this.step * 0.26) { this.step++; this.cut = Math.max(this.cut, this.step); g.emit('snap', { ...this.pos, y: this.pos.y + 6 }); } const was = this.collapse; this.collapse = clamp((t - 1.7) / 0.7, 0, 1); if (was < 1 && this.collapse >= 1) { g.emit('quake', this.pos, { r: 5 }); g.emit('dread', this.center, { kind: 'cuello' }); } if (this.step === 5 && t > 3) { this.step = 6; g.emit('dread', this.center, { kind: 'susurro' }); } if (this.step === 6 && this.timer <= 0) { this.step = 7; const A = g.arenas.active; if (A) A.settle(g); else super.die(g); } break;
      }
      case 'chase': case 'idle': case 'return': {
        this.state = 'chase'; this.face(p.pos.x, p.pos.z, this.rage ? 4.6 : 3, dt); if (this.rage) { this.jolt -= dt; if (this.jolt <= 0) { const b = g.rng.chance(0.62); this.joltV = b ? S.frenzy * g.rng.range(0.8, 1.25) : 0; this.jolt = b ? g.rng.range(0.25, 0.5) : g.rng.range(0.15, 0.4); if (b) g.emit('jack', this.center, { kind: 'madera' }); } } const v = d > 3.6 ? (this.rage ? this.joltV : S.speed) : 0; this.steer(dx / d * v, dz / d * v, this.rage ? 60 : 22, dt); if (this.cd <= 0) this.pick(g, d); break;
      }
      case 'windup': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 5, dt); if (this.timer < 0.3) this.parryT = Math.max(this.parryT, this.timer + 0.12); { const f = this.forward, r = clamp(d, 2.6, S.reach - 0.5); this.mark = { x: this.pos.x + f.x * r, y: this.pos.y, z: this.pos.z + f.z * r }; } if (this.timer <= 0) { this.go('axe', 0.36); this.attackId++; g.emit('bite', this.center, { kind: 'hacha' }); g.emit('quake', this.mark!, { r: 2.4 }); } break;
      case 'axe': this.brake(dt, 50); if (!this.struck && this.timer < 0.3) this.struck = this.wide(g, S.reach, S.slam, 0.62); if (this.timer <= 0) { if (this.rage && this.spun++ < 1 && d < S.reach + 1) this.go('windup', 0.4); else { this.spun = 0; this.rest(0.8 * q); } } break;
      case 'headWarn': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer <= 0) { const o = this.neck, t = lead(g, o, S.headSpeed), l = dist3(t, o) || 1; this.head = { pos: o, dir: { x: (t.x - o.x) / l, y: (t.y - o.y) / l, z: (t.z - o.z) / l }, back: false, t: 0, out: false, in: false }; this.go('headOut', 3); g.emit('dread', o, { kind: 'risa' }); g.emit('dash', o, { kind: 'enemy' }); } break;
      case 'headOut': this.brake(dt, 40); if (!this.head || this.timer <= 0) this.rest(0.7); break;
      case 'mawOpen': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 4, dt); if (this.timer <= 0) { const o = this.maw, c = p.center, y = yawOf(c.x - o.x, c.z - o.z), h = Math.hypot(c.x - o.x, c.z - o.z), up = (c.y - o.y) / (Math.hypot(h, c.y - o.y) || 1); this.threads = (this.rage ? [-0.34, -0.12, 0.12, 0.34] : [-0.22, 0, 0.22]).map((a) => ({ pos: { ...o }, vel: { x: Math.sin(y + a) * S.threadSpeed, y: up * S.threadSpeed, z: Math.cos(y + a) * S.threadSpeed }, d: 0 })); this.go('threads', 0.9); g.emit('threads', o, { kind: 'escupe' }); } break;
      case 'threads': this.brake(dt, 40); if (this.timer <= 0) this.rest(0.8 * q); break;
      case 'reel': {
        this.brake(dt, 40); const c = p.captured; if (!c || c.by !== this) { this.rest(0.6); break; } const m = this.maw, l = dist3(m, p.center) || 1; if ((this.beat -= dt) <= 0) { this.beat = 0.34 + 0.5 * clamp(l / 9, 0, 1); g.emit('dread', p.center, { kind: 'latido' }); } const pull = Math.max(0, Math.sin(this.t * 7)), v = S.reel * (0.35 + 0.95 * pull * pull) * dt; p.pos.x += (m.x - p.center.x) / l * v; p.pos.y += (m.y - p.center.y) / l * v; p.pos.z += (m.z - p.center.z) / l * v; p.yaw = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z);
        if (c.n >= c.need) { p.captured = null; p.toss({ x: -dx / d * -6, y: 10, z: -dz / d * -6 }); p.invulnT = Math.max(p.invulnT, 0.6); g.emit('snap', p.center, { text: '¡Libre!' }); this.go('stagger', S.staggerTime); } else if (l < 1.5 || this.timer <= 0) { p.captured = null; p.invulnT = 0; p.hurt(S.chomp, this.center, g, {}); p.vel.x = dx / d * 14; p.vel.z = dz / d * 14; g.emit('quake', this.center, { r: 3 }); g.emit('text', { ...this.pos, y: this.pos.y + 6 }, { text: '¡ÑAM!', color: '#ff8a6a' }); this.rest(1); } break;
      }
      // Lo izan a la oscuridad del telar, te sigue colgado y cae a plomo
      case 'hoist': this.flying = true; this.vel.x *= 0.9; this.vel.z *= 0.9; this.vel.y = approach(this.vel.y, 17, 60 * dt); if (this.pos.y > this.mid.y + 11 || this.timer <= 0) { this.vel.y = 0; this.go('hang', (this.rage ? 1.2 : 1.7)); } break;
      case 'hang': this.vel = { x: clamp(dx * 3, -S.hang, S.hang), y: 0, z: clamp(dz * 3, -S.hang, S.hang) }; if (this.timer <= 0) { this.go('dropWarn', 0.45); this.vel = { x: 0, y: 0, z: 0 }; g.emit('snap', this.center, { kind: 'tensa' }); } break;
      case 'dropWarn': if (this.timer <= 0) { this.go('drop', 2); this.vel.y = -30; } break;
      case 'drop': this.vel.x = this.vel.z = 0; this.vel.y = approach(this.vel.y, -46, 90 * dt); if (this.pos.y <= this.mid.y + 0.05 || this.timer <= 0) { this.pos.y = this.mid.y; this.vel.y = 0; this.flying = false; this.attackId++; g.emit('quake', this.pos, { r: S.dropRadius }); g.hitstop = Math.max(g.hitstop, 0.08); if (d < S.dropRadius && p.pos.y < this.pos.y + 1) p.hurt(d < 2 ? S.drop : S.drop * 0.7, this.pos, g, {}); this.rain(g, 2, 4); this.go('landed', this.rage ? 1.9 : 2.6); } break;
      // Rendijas para golpear
      case 'convulse': if (g.rng.chance(dt * 5)) g.emit('dread', this.center, { kind: 'cruje' }); // falls through
      case 'landed': case 'stagger': case 'down': this.brake(dt, 30); if (this.timer <= 0) this.rest(0.4 * q); break;
      case 'cast': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 4, dt); if (this.timer <= 0) { const n = this.rage ? 2 : 1, m = this.mid; for (let i = 0; i < n; i++) { const a = yawOf(p.pos.x - m.x, p.pos.z - m.z) + (i ? -2 : 2) + g.rng.range(-0.4, 0.4), e = g.spawn({ type: 'marioneta', x: m.x + Math.sin(a) * 7, z: m.z + Math.cos(a) * 7, y: m.y + 7, arena: this.spawn.arena, summoned: true, split: true }); e.onHurt(g); g.emit('wave', e.center); } this.rest(0.9); } break;
      case 'rain': this.brake(dt, 40); if (this.timer <= 0) this.rest(0.8 * q); break;
      case 'tripWarn': this.steer(dx / d * 6, dz / d * 6, 40, dt); this.face(p.pos.x, p.pos.z, 4, dt); if (this.timer <= 0) { this.go('trip', 0.6); this.attackId++; const f = this.forward; this.vel.x = f.x * 11; this.vel.z = f.z * 11; } break;
      case 'trip': this.brake(dt, 12); if (this.timer < 0.25 && !this.struck) { this.struck = true; const f = this.forward; g.emit('quake', { x: this.pos.x + f.x * 3, y: this.pos.y, z: this.pos.z + f.z * 3 }, { r: 3.6 }); this.wide(g, 6, S.trip, 0.5); } if (this.timer <= 0) this.go('down', 2.2); break;
    }
  }
  private rest(t: number): void { this.go('chase', 0); this.cd = t; }
  private pick(g: Game, d: number): void {
    const S = C.titere, minis = g.enemies.filter((e) => !e.dead && e.type === 'marioneta' && e.spawn.arena === this.spawn.arena).length, w: [Move, number][] = [['slam', d < S.reach ? 4 : 0.6], ['trip', this.rage && d < 8 ? 4.4 : 0], ['head', !this.rage && d > 4 ? 3.2 : 0], ['maw', d < S.threadRange ? 2.4 : 0], ['hoist', this.hoistCd <= 0 ? 4 : 0], ['cast', minis < 2 ? 1.1 : 0], ['rain', 1.2]]; let t = 0; for (const x of w) { if (x[0] === this.last) x[1] *= 0.25; t += x[1]; } let r = g.rng.range(0, t), m: Move = 'slam'; for (const [k, v] of w) if ((r -= v) <= 0) { m = k; break; } this.last = m; const q = this.rage ? 0.76 : 1; g.emit('aim', this.center, { kind: m === 'slam' ? undefined : 'fuego' });
    if (m === 'slam') this.go('windup', S.warn * q); else if (m === 'trip') this.go('tripWarn', 0.5); else if (m === 'head') this.go('headWarn', 0.75); else if (m === 'maw') this.go('mawOpen', 0.85 * q); else if (m === 'hoist') { this.go('hoist', 1.3); this.hoistCd = this.rage ? 8 : 11; g.emit('snap', this.center, { kind: 'tensa' }); } else if (m === 'cast') { this.go('cast', 0.7); g.emit('dread', this.center, { kind: 'risa' }); } else { this.go('rain', 1); this.rain(g, this.rage ? 7 : 5, 5.5); }
  }
}
