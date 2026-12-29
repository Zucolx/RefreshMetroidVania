// El Volcán: lagartos que escupen fuego y a veces se atragantan, gólems de lava
// que estallan al caer, hienas de fuego y el Gran Lagarto, que rueda, escupe,
// se lanza en plancha y hace caer el techo.
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, turnTo, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Zone } from '../zone.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { FIRE } from './thorn.ts';

type Dir = { x: number; z: number };
/** A quien vive en la lava el fuego le hace poco, y el agua, mucho. */
const temper = (d: number, o: DamageOpts): number => FIRE.has(o.source) ? d * C.volcano.fireTaken : o.source === 'agua' ? d * C.volcano.waterTaken : d;
/** ¿Está el jugador en el cono de fuego que sale de `o`? */
const inCone = (g: Game, o: V3, yaw: number, range: number, half: number): boolean => {
  const p = g.player, dx = p.pos.x - o.x, dz = p.pos.z - o.z, d = Math.hypot(dx, dz); return !p.dead && d < range + p.radius && p.pos.y < o.y + 1.6 && p.pos.y + p.height > o.y - 1.6 && (d < 0.9 || Math.abs(wrap(yawOf(dx, dz) - yaw)) < half) && g.physics.sees(o, p.center);
};
/** Vuelve a su sitio cuando te pierde. Devuelve true al llegar. */
export function goHome(e: Enemy, g: Game, dt: number, v: number, jump: number): boolean { const hx = e.home.x - e.pos.x, hz = e.home.z - e.pos.z, h = Math.hypot(hx, hz); if (h < 1.6) { e.hp = e.maxHp; return true; } e.face(e.home.x, e.home.z, 6, dt); e.steer(hx / h * v, hz / h * v, 24, dt); if (e.onGround && e.blocked(g, hx, hz) === 'wall') e.vel.y = jump; return false; }

/** Lagarto de fuego: se acerca a saltitos y escupe una llamarada corta. Una de cada diez veces se atraganta y queda panza arriba. */
export class Lizard extends Enemy {
  private cd: number; private hop = 0; private walk = 0; private dir: number; private lit = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.5, 0.85, C.lizard.hp); this.type = 'lizard'; this.cd = g.rng.range(0.4, 1.4); this.dir = g.rng.chance(0.5) ? 1 : -1; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  /** Un tajo cuando se le hincha la garganta: se traga el fuego. */
  onParried(g: Game): void { super.onParried(g); this.stun = 0; this.choke(g); }
  private choke(g: Game): void { this.state = 'choke'; this.timer = C.lizard.choke; this.vel = { x: 0, y: 5, z: 0 }; g.releaseToken(this); g.emit('text', this.center, { text: '¡Cof, cof!', color: '#c8c0b8' }); g.emit('fizzle', this.center, { kind: 'humo', color: '#8a8078' }); g.story?.tip('lagarto'); }
  takeDamage(d: number, dir: Dir, k: number, g: Game, o: DamageOpts): void { super.takeDamage(temper(d, o) * (this.state === 'choke' ? C.lizard.openMult : 1), dir, k, g, o); }
  /** Boca. */ get mouth(): V3 { const f = this.forward; return { x: this.pos.x + f.x * 0.7, y: this.pos.y + 0.6, z: this.pos.z + f.z * 0.7 }; }
  think(dt: number, g: Game): void {
    const S = C.lizard, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt; this.hop -= dt;
    const leap = (x: number, z: number, v: number): void => { if (this.hop > 0 || !this.onGround) { if (this.onGround) this.brake(dt, 40); return; } this.hop = S.every; if (this.blocked(g, x, z, 3)) { this.dir *= -1; return; } this.vel = { x: x * v, y: S.jump, z: z * v }; this.onGround = false; };
    switch (this.state) {
      case 'idle': this.walk -= dt; if (this.walk < 0) { this.walk = g.rng.range(1, 2.4); this.yaw = dist2(this.pos, this.home) > 4 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); const f = this.forward; leap(f.x, f.z, 3); } else if (this.onGround) this.brake(dt, 30); if (!g.story?.busy && this.seesPlayer(g, S.range)) { this.state = 'chase'; g.emit('alert', this.center); } break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > S.leash * this.chaseMult || d > S.leash * this.chaseMult)) { this.state = 'return'; break; }
        this.face(p.pos.x, p.pos.z, 9, dt); const k = clamp((d - S.keep) * 0.8, -1, 1), x = dx / d, z = dz / d, l = Math.hypot(k, 0.5) || 1; leap((x * k + z * this.dir * 0.5) / l, (z * k - x * this.dir * 0.5) / l, S.speed);
        if (this.cd <= 0 && d < S.reach * 0.92 && this.onGround && Math.abs(p.pos.y - this.pos.y) < 1.8 && g.takeToken(this)) { this.state = 'windup'; this.timer = S.windup; g.emit('aim', this.center, { kind: 'fuego' }); } break;
      }
      case 'windup': this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer < 0.24) this.parryT = Math.max(this.parryT, 0.08);
        if (this.timer <= 0) { g.releaseToken(this); if (g.rng.chance(S.chokeChance)) { this.choke(g); break; } this.state = 'flame'; this.timer = S.flameTime; this.lit = 0; this.attackId++; const f = this.forward; this.vel.x -= f.x * 4; this.vel.z -= f.z * 4; g.emit('fire', this.mouth, { kind: 'soplo' }); } break;
      case 'flame': this.brake(dt, 16); this.yaw = turnTo(this.yaw, yawOf(dx, dz), 1.1 * dt); this.lit -= dt; if (this.lit <= 0 && inCone(g, this.mouth, this.yaw, S.reach, S.half) && p.hurt(S.damage, this.center, g, { projectile: true, shooter: this, fire: true }) !== 'ignored') this.lit = 0.5; if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.55; } break;
      case 'choke': this.brake(dt, 24); if (this.timer <= 0) { this.state = 'chase'; this.cd = 0.8; this.vel.y = 7; } break;
      case 'recover': this.brake(dt, 40); if (this.timer <= 0) { this.state = 'chase'; this.cd = S.cooldown * g.rng.range(0.7, 1.3); } break;
      case 'return': if (goHome(this, g, dt, S.speed * 0.7, 14)) this.state = 'idle'; else if (this.seesPlayer(g, S.range * 0.6)) this.state = 'chase'; break;
      default: this.state = 'chase';
    }
  }
}

/** Gólem de lava: lento, y arrimarse quema. Al caer cuenta dos segundos y estalla… salvo que el agua lo haya vuelto piedra. */
export class Golem extends Enemy {
  private cd: number; private burnCd = 0; /** Petrificado por el agua: ya no estalla. */ cold = false; private armed = false; private walk = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.95, 2.7, C.golem.hp); this.type = 'golem'; this.knockMult = 0.15; this.cd = g.rng.range(0.6, 1.6); }
  get heavy(): boolean { return true; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 1.6; }
  takeDamage(d: number, dir: Dir, k: number, g: Game, o: DamageOpts): void {
    if (this.state === 'fuse') { this.vel.x += dir.x * Math.max(7, k); this.vel.z += dir.z * Math.max(7, k); g.emit('hit', this.center, { a: 0 }); return; }
    if (o.source === 'agua' && !this.cold) { this.cold = true; this.slowT = Math.max(this.slowT, 6); g.emit('text', this.center, { text: '¡Piedra fría!', color: '#a8e4ff' }); g.emit('fizzle', this.center, { kind: 'vapor', color: '#e8f0f4' }); } super.takeDamage(temper(d, o) * (this.cold ? 1.25 : 1), dir, k, g, { ...o, lift: 0, fling: 0 });
  }
  freeze(t: number, g: Game): void { this.cold = true; super.freeze(t, g); }
  die(g: Game): void { if (this.armed || this.cold || this.lost || this.pos.y < 7 && this.pos.y > -30 && g.level.lava(this.pos.x, this.pos.z) > this.pos.y - 0.4) { if (this.cold && !this.lost) g.emit('break', this.center, { r: 1.4, kind: 'golem' }); super.die(g); return; } this.armed = true; this.hp = 1; this.stun = 0; this.iceT = 0; this.state = 'fuse'; this.timer = C.golem.fuse; g.releaseToken(this); g.emit('bomb', this.center); g.emit('text', { ...this.center, y: this.pos.y + 2.8 }, { text: '¡Va a estallar!', color: '#ffb35a' }); g.story?.tip('golem'); }
  update(dt: number, g: Game): void { if (this.state === 'fuse') this.stun = 0; super.update(dt, g); }
  think(dt: number, g: Game): void {
    const S = C.golem, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, awake = this.state !== 'idle' && this.state !== 'return'; this.timer -= dt; this.cd -= dt; this.burnCd -= dt;
    // El calor: un cerco que se ve en el suelo
    if (awake && this.state !== 'fuse' && !this.cold && this.burnCd <= 0 && !p.dead && d < S.aura + p.radius && Math.abs(p.pos.y - this.pos.y) < 2.2 && p.hurt(S.auraDamage, this.center, g, { projectile: true, fire: true }) !== 'ignored') this.burnCd = 0.9;
    switch (this.state) {
      case 'idle': this.walk -= dt; this.brake(dt, 20); if (this.walk < 0) { this.walk = g.rng.range(2, 4); this.yaw += g.rng.range(-0.8, 0.8); } if (!g.story?.busy && this.seesPlayer(g, S.range)) { this.state = 'chase'; g.emit('alert', this.center); } break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > S.leash * this.chaseMult || d > S.leash * this.chaseMult)) { this.state = 'return'; break; } this.face(p.pos.x, p.pos.z, 3, dt); const b = this.blocked(g, dx, dz, 2.2), v = d > 1.9 && !b ? S.speed : 0; this.steer(dx / d * v, dz / d * v, 12, dt);
        if (this.cd <= 0 && d < S.slamRadius + 0.7 && Math.abs(p.pos.y - this.pos.y) < 2 && g.takeToken(this)) { this.state = 'windup'; this.timer = S.windup; g.emit('aim', this.center); } break;
      }
      case 'windup': this.brake(dt, 30); this.face(p.pos.x, p.pos.z, 2, dt); if (this.timer < 0.26) this.parryT = Math.max(this.parryT, 0.08); if (this.timer > 0) break; this.state = 'recover'; this.timer = S.rest; this.cd = S.cooldown; this.attackId++; g.releaseToken(this); { const f = this.forward, at = { x: this.pos.x + f.x * 1.4, y: this.pos.y, z: this.pos.z + f.z * 1.4 }; g.emit('slam', at, { r: S.slamRadius, kind: 'suelo' }); if (!p.dead && dist2(p.pos, at) < S.slamRadius && p.pos.y < this.pos.y + 0.9) p.hurt(S.damage, this.center, g, { attacker: this }); } break;
      case 'recover': this.brake(dt, 30); if (this.timer <= 0) this.state = 'chase'; break;
      case 'fuse': this.brake(dt, 10); if (this.timer > 0) break; { const at = this.center; g.emit('blast', at, { r: S.blast, kind: 'fuego' }); g.hitstop = Math.max(g.hitstop, 0.05); if (!p.dead && dist2(p.pos, this.pos) < S.blast && Math.abs(p.pos.y - this.pos.y) < 3.4) p.hurt(S.blastDamage, at, g, { projectile: true, fire: true }); this.die(g); for (const e of [...g.enemies]) if (e !== this && !e.dead && dist2(e.pos, this.pos) - e.radius < S.blast && Math.abs(e.pos.y - this.pos.y) < 3.4) { const l = dist2(e.pos, this.pos) || 1; e.takeDamage(S.blastFoes, { x: (e.pos.x - this.pos.x) / l, z: (e.pos.z - this.pos.z) / l }, 14, g, { source: 'bomba', lift: 9 }); } } break;
      case 'return': if (goHome(this, g, dt, S.speed, 9)) this.state = 'idle'; else if (this.seesPlayer(g, S.range * 0.6)) this.state = 'chase'; break;
      default: this.state = 'chase';
    }
  }
}

/** Hiena de fuego: ronda, se ríe, da zarpazos que se pueden parar y embiste en línea recta. */
export class Hyena extends Enemy {
  private cd: number; private dashCd: number; private side: number; private walk = 0; private hit = false; private aim: Dir = { x: 0, z: 1 };
  constructor(g: Game, s: Spawn) { super(g, s, 0.62, 1.3, C.hyena.hp); this.type = 'hyena'; this.cd = g.rng.range(0.3, 1); this.dashCd = g.rng.range(1.5, 3.5); this.side = g.rng.chance(0.5) ? 1 : -1; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') this.alert(g); }
  private alert(g: Game): void { this.state = 'chase'; g.emit('howl', this.center, { text: '¡Jia, jia, jia!', kind: 'hiena' }); }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 0.6; }
  takeDamage(d: number, dir: Dir, k: number, g: Game, o: DamageOpts): void { super.takeDamage(temper(d, o), dir, k, g, o); }
  think(dt: number, g: Game): void {
    const S = C.hyena, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, x = dx / d, z = dz / d; this.timer -= dt; this.cd -= dt; this.dashCd -= dt;
    switch (this.state) {
      case 'idle': this.walk -= dt; if (this.walk < -1.4) { this.walk = g.rng.range(0.8, 2); this.yaw = dist2(this.pos, this.home) > 5 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); } { const f = this.forward, v = this.walk > 0 && !this.blocked(g, f.x, f.z) ? 2.4 : 0; this.steer(f.x * v, f.z * v, 16, dt); } if (!g.story?.busy && this.seesPlayer(g, S.range)) this.alert(g); break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > S.leash * this.chaseMult || d > S.leash * this.chaseMult)) { this.state = 'return'; break; }
        this.face(p.pos.x, p.pos.z, 10, dt); const near = this.cd <= 0 ? 1.4 : 5.2, k = clamp((d - near) * 0.7, -1, 1); let vx = x * k + z * this.side * (this.cd <= 0 ? 0.15 : 0.7), vz = z * k - x * this.side * (this.cd <= 0 ? 0.15 : 0.7); const b = this.onGround ? this.blocked(g, vx, vz, 3) : null; if (b) { this.side *= -1; if (b === 'ledge') vx = vz = 0; else if (d > 4) this.vel.y = 15; } this.steer(vx * S.speed, vz * S.speed, 46, dt);
        if (Math.abs(p.pos.y - this.pos.y) > 2.4 || !this.onGround) break;
        if (this.cd <= 0 && d < S.reach + 0.3 && g.takeToken(this)) { this.state = 'windup'; this.timer = S.windup; this.parryT = S.windup + 0.08; g.emit('bite', this.center, { kind: 'aviso' }); }
        else if (this.dashCd <= 0 && d > 4.5 && d < 13 && this.seesPlayer(g, 14) && g.takeToken(this)) { this.state = 'aim'; this.timer = S.dashWarn; g.emit('aim', this.center, { kind: 'fuego' }); } break;
      }
      case 'windup': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 7, dt); if (this.timer <= 0) { const f = this.forward; this.vel.x += f.x * 8; this.vel.z += f.z * 8; this.attackId++; this.strike(g, S.reach, S.damage); g.emit('bite', this.center); this.state = 'recover'; this.timer = 0.42; this.cd = S.cooldown * g.rng.range(0.8, 1.3); g.releaseToken(this); } break;
      case 'aim': this.brake(dt, 60); this.face(p.pos.x + p.vel.x * 0.12, p.pos.z + p.vel.z * 0.12, 12, dt); if (this.timer <= 0) { this.state = 'charge'; this.timer = S.dashTime; this.aim = this.forward; this.hit = false; this.attackId++; g.emit('dash', this.center, { kind: 'enemy' }); } break;
      case 'charge': { const b = this.blocked(g, this.aim.x, this.aim.z, 2.6); if (b === 'wall') { this.stun = 1.1; this.vel = { x: -this.aim.x * 5, y: 7, z: -this.aim.z * 5 }; this.done(g); g.emit('slam', this.center, { r: 1.4, kind: 'muro' }); break; } if (b === 'ledge') { this.vel.x = this.vel.z = 0; this.done(g); break; } this.vel.x = this.aim.x * S.dashSpeed; this.vel.z = this.aim.z * S.dashSpeed; if (!this.hit && d < this.radius + p.radius + 0.55 && Math.abs(p.pos.y - this.pos.y) < 1.4) { const r = p.hurt(S.dashDamage, this.center, g, { attacker: this }); this.hit = r !== 'ignored'; if (r === 'blocked') { this.stun = 0.9; this.done(g); break; } } if (this.timer <= 0) this.done(g); break; }
      case 'recover': this.brake(dt, 40); if (this.timer <= 0) this.state = 'chase'; break;
      case 'return': if (goHome(this, g, dt, S.speed * 0.8, 15)) this.state = 'idle'; else if (this.seesPlayer(g, S.range * 0.6)) this.state = 'chase'; break;
      default: this.state = 'chase';
    }
  }
  private done(g: Game): void { this.state = 'recover'; this.timer = 0.5; this.dashCd = C.hyena.dashCooldown * g.rng.range(0.8, 1.3); this.cd = 0.5; g.releaseToken(this); }
}

export type FatState = 'sleep' | 'wake' | 'stalk' | 'curl' | 'roll' | 'dizzy' | 'inhale' | 'flame' | 'pant' | 'crouch' | 'leap' | 'land' | 'tailup' | 'tail' | 'doused' | 'roar' | 'finale' | 'buried';
/** Roca que cae del techo: dónde y cuánto falta. */
export interface Rockfall { at: V3; t: number; total: number; seed: number }
/** Ola de fuego que corre por el suelo desde donde cae en plancha. */
export interface FireRing { at: V3; r: number; wait: number; hit: boolean }

/** Gran Lagarto de fuego. Gordo como un barril: rueda, abrasa y se tira en plancha. El agua en la boca lo apaga. */
export class FatLizard extends Enemy {
  readonly boss = 'Gran Lagarto de fuego';
  /** Hacia dónde rueda, a qué velocidad y cuántos muros le quedan. */ heading = 0; roll = 0; private bounces = 0; private rolled = 0; private trail = 0; private touch = 0;
  rocks: Rockfall[] = []; rings: FireRing[] = []; private from: V3 = { x: 0, y: 0, z: 0 }; private to: V3 = { x: 0, y: 0, z: 0 }; /** Avance del salto. */ u = 0; private last = ''; private lit = 0; private waves = 0; private roared = false; private wet = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 1.7 * C.fatlizard.scale, 3 * C.fatlizard.scale, C.fatlizard.hp); this.type = 'fatlizard'; this.scale = C.fatlizard.scale; this.state = 'sleep'; this.timer = 1.5; this.knockMult = 0; const a = g.level.arenas.find((k) => k.id === s.arena); if (a) this.home = { x: a.x, y: a.y, z: a.z }; this.yaw = yawOf(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z) + 1.9; }
  get heavy(): boolean { return true; }
  /** Hecho una bola acorazada. */ get balled(): boolean { return this.state === 'curl' || this.state === 'roll' || this.state === 'finale' || this.state === 'sleep'; }
  get note(): { text: string; color: string } | null {
    if (this.state === 'doused') return { text: '¡Apagado! Recibe más daño', color: '#8fdcff' }; if (this.state === 'dizzy') return { text: '¡Mareado! Es el momento', color: '#ffe27a' }; if (this.state === 'pant') return { text: 'Recupera el aliento', color: '#ffe27a' };
    if (this.balled && this.state !== 'sleep') return { text: 'Acorazado: las placas paran casi todo', color: '#c8a890' }; if (this.state === 'inhale') return { text: 'Coge aire: magia cargada de agua a la boca', color: '#ffb35a' }; return null;
  }
  /** Boca. */ get mouth(): V3 { const f = this.forward, s = this.scale; return { x: this.pos.x + f.x * 2.3 * s, y: this.pos.y + 1.75 * s, z: this.pos.z + f.z * 2.3 * s }; }
  get center(): V3 { return { x: this.pos.x, y: this.pos.y + 1.45 * this.scale, z: this.pos.z }; }
  onParried(g: Game): void { super.onParried(g); this.stun = 0; if (this.state === 'tailup' || this.state === 'tail') this.go('dizzy', 1.6); }
  private go(s: FatState, t: number): void { this.state = s; this.timer = t; }
  takeDamage(d: number, dir: Dir, _k: number, g: Game, o: DamageOpts): void {
    const F = C.fatlizard; if (this.state === 'finale' || this.state === 'buried') return; if (this.state === 'sleep') { this.timer = 0; d *= 1.5; }
    if (o.source === 'agua' && (this.state === 'inhale' || this.state === 'flame' && this.timer > 0.2)) this.douse(g);
    const open = this.state === 'doused' || this.state === 'dizzy' || this.state === 'pant'; super.takeDamage(temper(d, o) * (this.balled ? F.armor : open ? F.openMult : 1), dir, 0, g, { source: o.source });
  }
  private douse(g: Game): void { this.go('doused', C.fatlizard.douseTime); this.wet = C.fatlizard.douseTime; g.releaseToken(this); g.emit('text', { ...this.center, y: this.pos.y + 4.6 }, { text: '¡Apagado!', color: '#8fdcff' }); g.emit('fizzle', this.mouth, { kind: 'vapor', color: '#e8f0f4', r: 3 }); g.emit('burst', this.mouth); g.hitstop = Math.max(g.hitstop, 0.12); g.story?.tip('apagado'); }
  /** Sin llamas: gris y con frío. */ get dull(): number { return clamp(this.wet / 0.6, 0, 1); }
  /** No muere al acabarse la vida: rueda contra la pared y el techo se le viene encima. */
  die(g: Game): void {
    if (this.lost || this.state === 'buried' || this.pos.y < -20) { super.die(g); return; } if (this.state === 'finale') return;
    this.hp = 1; this.wet = 0; this.rings = []; this.rocks = []; for (const z of g.zones) if (z.hostile && z.kind === 'fuego') z.life = Math.min(z.life, 0.3); this.go('finale', 0.9); this.heading = yawOf(this.tomb.x - this.pos.x, this.tomb.z - this.pos.z); this.roll = 0; this.speech = { text: '¡Grrr… roooAAAH!', t: 1.6 }; g.emit('howl', this.center, { text: '¡ROOOAAAR!', kind: 'lagarto' }); g.hitstop = Math.max(g.hitstop, 0.2);
  }
  /** Dónde acaba: al fondo de su cámara. */
  get tomb(): V3 { const h = this.home, s = g_side(h); return { x: h.x + s.x * 16, y: h.y, z: h.z + s.z * 16 }; }
  private get far(): number { return dist2(this.pos, this.home); }

  update(dt: number, g: Game): void {
    this.stun = this.iceT = this.charmT = 0; this.wet = Math.max(0, this.wet - dt); if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null; super.update(dt, g); if (this.dead) return; const F = C.fatlizard, p = g.player;
    for (const r of this.rocks) { r.t -= dt; if (r.t > 0) continue; g.emit('slam', r.at, { r: F.rockRadius, kind: 'roca' }); if (!p.dead && dist2(p.pos, r.at) < F.rockRadius + p.radius * 0.5 && Math.abs(p.pos.y - r.at.y) < 2.6) p.hurt(F.rockDamage, r.at, g, { projectile: true }); } if (this.rocks.length) this.rocks = this.rocks.filter((r) => r.t > 0);
    for (const r of this.rings) { if ((r.wait -= dt) > 0) continue; r.r += F.ringSpeed * dt; const d = dist2(p.pos, r.at); if (!r.hit && !p.dead && Math.abs(d - r.r) < 0.7 && p.pos.y < r.at.y + 0.75) { const k = p.hurt(F.ringDamage, r.at, g, { projectile: true, fire: true }); r.hit = k !== 'ignored'; } } if (this.rings.length) this.rings = this.rings.filter((r) => r.r < F.ringRange);
  }
  private tellRock(g: Game, at: V3, t: number): void { const h = this.home, d = dist2(at, h), R = 17.5; if (d > R) at = { x: h.x + (at.x - h.x) * R / d, y: at.y, z: h.z + (at.z - h.z) * R / d }; this.rocks.push({ at: { x: at.x, y: h.y, z: at.z }, t, total: t, seed: g.rng.range(0, 100) }); }
  think(dt: number, g: Game): void {
    const F = C.fatlizard, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, turn = yawOf(dx, dz); this.timer -= dt; this.touch -= dt; const S = this.state as FatState;
    if (!this.roared && this.hp < this.maxHp / 2 && (S === 'stalk' || S === 'pant')) { this.roared = this.rage = true; this.go('roar', 1.5); this.speech = { text: '¡¡ROOOAAAR!!', t: 1.5 }; g.emit('howl', this.center, { text: '¡Está furioso!', kind: 'lagarto' }); g.emit('quake', this.pos, { r: 8 }); for (let i = 0; i < 5; i++) { const a = g.rng.range(0, 6.28), r = g.rng.range(4, 15); this.tellRock(g, { x: this.home.x + Math.sin(a) * r, y: 0, z: this.home.z + Math.cos(a) * r }, 1.1 + i * 0.16); } return; }
    // Rozarlo mientras se mueve duele poco; que te ruede encima, mucho.
    if (S !== 'roll' && S !== 'curl') this.roll = approach(this.roll, 0, dt * 30);
    switch (S) {
      case 'sleep': this.brake(dt, 40); if (this.timer <= 0) { this.go('wake', 1.3); this.speech = { text: '¿GRRR…?', t: 1.3 }; g.emit('howl', this.center, { kind: 'lagarto', text: '¡ROOOAR!' }); g.emit('quake', this.pos, { r: 6 }); g.story?.tip('lagartazo'); } return;
      case 'wake': case 'roar': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 3, dt); if (this.timer <= 0) this.go('stalk', 0.5); return;
      case 'stalk': {
        this.face(p.pos.x, p.pos.z, 3.4, dt); const f = this.forward, v = d > 4.8 ? F.speed * (this.rage ? 1.25 : 1) : 0; this.steer(f.x * v, f.z * v, 14, dt); if (this.timer > 0 || p.dead) return;
        // A quien se le pega a la espalda, coletazo; si no, va cambiando.
        const behind = Math.abs(wrap(turn - this.yaw)) > 1.5; if (d < 5.6 && (behind || g.rng.chance(0.4)) && this.last !== 'tail') { this.last = 'tail'; this.go('tailup', F.tailWarn); g.emit('aim', this.center); return; }
        const L = (['roll', 'flame', 'leap'] as const).filter((k) => k !== this.last), k = L[Math.floor(g.rng.range(0, L.length - 0.001))]; this.last = k; this.attackId++;
        if (k === 'roll') { this.go('curl', this.rage ? 0.7 : 0.9); g.emit('aim', this.center); g.emit('quake', this.pos, { r: 2.5 }); } else if (k === 'flame') { this.go('inhale', F.inhale); g.emit('aim', this.center, { kind: 'fuego' }); g.story?.tip('boca'); } else { this.waves = this.rage ? 2 : 1; this.go('crouch', 0.75); g.emit('aim', this.center); } return;
      }
      case 'curl': this.brake(dt, 50); this.yaw = this.heading = turnTo(this.yaw, turn, 6 * dt); this.roll = Math.min(6, this.roll + dt * 8); if (this.timer <= 0) { this.go('roll', 9); this.bounces = this.rage ? 3 : 2; this.rolled = this.trail = 0; g.emit('rocket', this.pos); } return;
      case 'roll': {
        const top = F.rollSpeed * (this.rage ? 1.15 : 1); this.roll = Math.min(top, this.roll + dt * 20); this.rolled += this.roll * dt; if (this.timer > 0.4) this.heading = turnTo(this.heading, turn, (this.rage ? 0.55 : 0.4) * dt); const x = Math.sin(this.heading), z = Math.cos(this.heading); this.yaw = this.heading; this.vel.x = x * this.roll; this.vel.z = z * this.roll;
        this.trail -= this.roll * dt; if (this.trail <= 0) { this.trail = F.trailEvery; g.zones.push(new Zone('fuego', { ...this.pos, y: this.pos.y + 0.03 }, F.trailRadius, F.trailTime, F.trailDamage, true)); }
        if (this.touch <= 0 && !p.dead && d < this.radius + p.radius + 0.35 && p.pos.y < this.pos.y + 2.7 * this.scale) { const r = p.hurt(F.rollDamage, this.center, g, { attacker: this }); if (r !== 'ignored') this.touch = 0.8; if (r === 'blocked') { g.emit('text', { ...this.center, y: this.pos.y + 4.4 }, { text: '¡Frenado en seco!', color: '#ffe27a' }); this.crash(g); this.go('dizzy', F.dizzy); return; } }
        const hx = (this.pos.x - this.home.x) / (this.far || 1), hz = (this.pos.z - this.home.z) / (this.far || 1); if (this.far < F.wall || hx * x + hz * z < 0.1) { if (this.timer <= 0) this.go('dizzy', F.dizzy); return; }
        // Choca: rebota, tiembla el techo y caen piedras donde estés.
        this.crash(g); this.tellRock(g, p.pos, 0.95); for (let i = 0; i < (this.rage ? 3 : 2); i++) { const a = g.rng.range(0, 6.28), r = g.rng.range(3, 6); this.tellRock(g, { x: p.pos.x + Math.sin(a) * r, y: 0, z: p.pos.z + Math.cos(a) * r }, 1.05 + i * 0.18); }
        if (--this.bounces < 0) { this.go('dizzy', F.dizzy); this.vel = { x: -hx * 5, y: 8, z: -hz * 5 }; return; } const dot = x * hx + z * hz, out = yawOf(x - 2 * dot * hx, z - 2 * dot * hz); this.heading = out + clamp(wrap(turn - out), -0.7, 0.7); this.roll *= 0.72; return;
      }
      case 'dizzy': this.brake(dt, 24); if (this.timer <= 0) this.go('stalk', this.rest(g)); return;
      case 'inhale': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 3.6, dt); if (this.timer <= 0) { this.go('flame', F.flameTime * (this.rage ? 1.25 : 1)); this.lit = 0; g.emit('fire', this.mouth, { kind: 'llamarada' }); } return;
      case 'flame': this.brake(dt, 40); this.yaw = turnTo(this.yaw, turn, (this.rage ? 1.05 : 0.8) * dt); this.lit -= dt; if (this.lit <= 0 && inCone(g, this.mouth, this.yaw, F.flameRange, F.flameHalf) && p.hurt(F.flameDamage, this.center, g, { projectile: true, shooter: this, fire: true }) !== 'ignored') this.lit = 0.6; if (this.timer <= 0) this.go('pant', F.pant); return;
      case 'pant': case 'doused': this.brake(dt, 40); if (this.timer <= 0) this.go('stalk', this.rest(g)); return;
      case 'crouch': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 7, dt); if (this.timer > 0) return; { const l = 0.22, h = this.home; let x = p.pos.x + p.vel.x * l, z = p.pos.z + p.vel.z * l; const q = Math.hypot(x - h.x, z - h.z), R = 16; if (q > R) { x = h.x + (x - h.x) * R / q; z = h.z + (z - h.z) * R / q; } this.from = { ...this.pos }; this.to = { x, y: h.y, z }; this.u = 0; this.go('leap', 2); g.emit('jump', this.pos, { kind: 'enemy' }); g.emit('wave', { ...this.to, y: h.y + 0.1 }, { r: F.flopRadius }); } return;
      case 'leap': {
        const T = F.flopTime; this.u = Math.min(1, this.u + dt / T); const y = this.from.y + (this.to.y - this.from.y) * this.u + Math.sin(this.u * Math.PI) * 6.5; this.vel = { x: (this.to.x - this.from.x) / T, y: (y - this.pos.y) / dt + C.physics.gravity * dt, z: (this.to.z - this.from.z) / T }; this.onGround = false; if (this.u < 1) return;
        this.vel = { x: 0, y: 0, z: 0 }; g.emit('quake', this.pos, { r: F.flopRadius }); g.emit('slam', this.pos, { r: F.flopRadius, kind: 'suelo' }); if (!p.dead && d < F.flopRadius + p.radius && p.pos.y < this.pos.y + 0.9) p.hurt(F.flopDamage, this.center, g, { attacker: this }); this.rings.push({ at: { ...this.pos, y: this.home.y }, r: 2, wait: 0.12, hit: false }); if (this.rage) this.rings.push({ at: { ...this.pos, y: this.home.y }, r: 2, wait: 0.75, hit: false });
        if (--this.waves > 0) this.go('crouch', 0.5); else this.go('land', F.flopRest); return;
      }
      case 'land': this.brake(dt, 40); if (this.timer <= 0) this.go('stalk', this.rest(g)); return;
      case 'tailup': this.brake(dt, 40); if (this.timer < 0.3) this.parryT = Math.max(this.parryT, 0.09); if (this.timer <= 0) { this.go('tail', 0.42); g.emit('swing', this.center, { kind: 'cola' }); if (!p.dead && d < F.tailReach + p.radius && p.pos.y < this.pos.y + 1.3) p.hurt(F.tailDamage, this.center, g, { attacker: this }); } return;
      case 'tail': this.brake(dt, 40); if (this.timer <= 0) this.go('stalk', this.rest(g) * 0.7); return;
      case 'finale': {
        this.heading = yawOf(this.tomb.x - this.pos.x, this.tomb.z - this.pos.z); this.yaw = turnTo(this.yaw, this.heading, 9 * dt); if (this.timer > 0) { this.roll = Math.min(9, this.roll + dt * 12); this.brake(dt, 50); return; } this.roll = Math.min(23, this.roll + dt * 34); this.vel.x = Math.sin(this.heading) * this.roll; this.vel.z = Math.cos(this.heading) * this.roll;
        if (dist2(this.pos, this.tomb) > 1.4 && this.timer > -3.5) return; this.pos.x = this.tomb.x; this.pos.z = this.tomb.z; this.vel = { x: 0, y: 0, z: 0 }; this.crash(g); this.go('buried', 1.7); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.4 + (i % 3); this.rocks.push({ at: { x: this.tomb.x + Math.sin(a) * r, y: this.home.y, z: this.tomb.z + Math.cos(a) * r }, t: 0.25 + i * 0.13, total: 0.25 + i * 0.13, seed: i * 7 }); } return;
      }
      case 'buried': this.vel.x = this.vel.z = 0; if (this.timer <= 0) { this.hp = 0; super.die(g); g.emit('break', this.center, { r: 3, kind: 'rubble' }); } return;
    }
  }
  private rest(g: Game): number { return (this.rage ? 0.45 : 0.8) * g.rng.range(0.8, 1.25); }
  private crash(g: Game): void { this.roll = 0; g.emit('quake', this.pos, { r: 4 }); g.emit('slam', this.center, { r: 2.6, kind: 'muro' }); g.hitstop = Math.max(g.hitstop, 0.06); }
}
/** Hacia qué lado de su cámara va a parar: el de la izquierda según se entra. */
function g_side(h: V3): Dir { const x = h.x, z = h.z + 430, l = Math.hypot(x, z) || 1; return { x: -z / l, z: x / l }; }
