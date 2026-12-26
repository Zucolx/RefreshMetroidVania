// Los que se quedaron en el castillo: murciélagos que cuelgan del techo,
// fantasmas que solo se mueven a tu espalda, armaduras vivientes que devuelven
// golpes y el Conde, poseído por la Calamidad dentro de su propia armadura.
import { CONFIG as C } from '../../data/config.ts';
import { RING, fromKeep, wingAt, type Wing } from '../../data/castle.ts';
import { approach, clamp, dist2, dist3, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { lead } from './mind.ts';

type Dir = { x: number; z: number };

/** Murciélago: se descuelga, pasa en arco cerca de ti sin tocarte y chilla en lo más bajo. */
export class Bat extends Enemy {
  /** Dónde cuelga y si hay techo. */ private roost: V3; readonly hangs: boolean; private path: { t: number; dur: number; a: V3; b: V3; dip: number; cried: boolean } | null = null; private touched = false;
  constructor(g: Game, s: Spawn) {
    super(g, s, 0.42, 0.7, C.bat.hp); this.type = 'bat'; this.flying = true; this.state = 'idle'; this.timer = g.rng.range(0.4, 1.4); const h = g.physics.cast({ x: s.x, y: this.pos.y, z: s.z }, 0, 1, 0, 8); this.hangs = !!h; this.roost = { x: s.x, y: h ? h.y - 0.75 : this.pos.y, z: s.z }; this.pos = { ...this.roost }; this.home = { ...this.roost };
  }
  onHurt(g: Game): void { if (this.state === 'idle') { this.timer = 0; this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.back(); }
  private back(): void { this.state = 'return'; this.path = null; this.vel = { x: 0, y: 0, z: 0 }; }
  think(dt: number, g: Game): void {
    const B = C.bat, p = g.player, d = dist2(p.pos, this.pos); this.timer -= dt;
    switch (this.state) {
      case 'idle': case 'chase': {
        const v = this.vel, k = 1 - Math.exp(-8 * dt); v.x += ((this.roost.x - this.pos.x) * 3 - v.x) * k; v.y += ((this.roost.y + (this.hangs ? 0 : Math.sin(this.t * 2.2) * 0.5) - this.pos.y) * 3 - v.y) * k; v.z += ((this.roost.z - this.pos.z) * 3 - v.z) * k; if (!p.dead) this.face(p.pos.x, p.pos.z, 4, dt);
        if (p.dead || g.story?.busy) { this.state = 'idle'; break; } const under = p.pos.y < this.pos.y - 1.2 && this.pos.y - p.pos.y < 24;
        if (this.timer <= 0 && under && d < (this.state === 'chase' ? B.range * 1.8 : B.range) && g.physics.sees(this.center, p.center)) { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); g.story?.tip('murcielago'); } if (g.takeToken(this) || d > 9) { this.state = 'windup'; this.timer = 0.38; g.emit('aim', this.center); } } break;
      }
      case 'windup': this.vel = { x: 0, y: this.hangs ? -0.8 : 0.4, z: 0 }; this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer <= 0) this.launch(g); break;
      case 'leap': {
        const P = this.path!, t0 = P.t; P.t = Math.min(1, P.t + dt / P.dur); const at = (t: number): V3 => ({ x: P.a.x + (P.b.x - P.a.x) * t, y: P.a.y + (P.b.y - P.a.y) * t - Math.sin(t * Math.PI) * P.dip, z: P.a.z + (P.b.z - P.a.z) * t }), a = at(t0), b = at(P.t); this.vel = { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt, z: (b.z - a.z) / dt }; this.yaw = yawOf(this.vel.x, this.vel.z); if (P.t > 0.3 && P.t < 0.62) this.parryT = Math.max(this.parryT, 0.05);
        if (!P.cried && P.t >= 0.5) { P.cried = true; const c = this.center, n = this.wild ? [-0.22, 0, 0.22] : [0], to = lead(g, c, B.screechSpeed), y = yawOf(to.x - c.x, to.z - c.z), h = Math.hypot(to.x - c.x, to.z - c.z), l = Math.hypot(h, to.y - c.y) || 1; for (const q of n) g.projectiles.push(new Projectile({ kind: 'sonic', owner: 'enemy', pos: c, vel: { x: Math.sin(y + q) * h / l * B.screechSpeed, y: (to.y - c.y) / l * B.screechSpeed, z: Math.cos(y + q) * h / l * B.screechSpeed }, radius: 0.42, damage: B.screechDamage, range: 22, ghost: true, source: this })); g.emit('sonic', c); }
        if (!this.touched && dist3(p.center, this.center) < 1) this.touched = p.hurt(B.contactDamage, this.center, g, { attacker: this }) !== 'ignored';
        if (P.t >= 1) { g.releaseToken(this); const h = g.physics.cast(this.pos, 0, 1, 0, 6); if (this.hangs && h && Math.abs(h.y - 0.75 - this.home.y) < 1.5 && dist2(this.pos, this.home) < 14) this.roost = { x: this.pos.x, y: h.y - 0.75, z: this.pos.z }; else this.roost = { ...this.home }; this.back(); } break;
      }
      case 'return': { const dx = this.roost.x - this.pos.x, dy = this.roost.y - this.pos.y, dz = this.roost.z - this.pos.z, l = Math.hypot(dx, dy, dz) || 1, v = Math.min(11, l * 5); this.vel = { x: dx / l * v, y: dy / l * v, z: dz / l * v }; this.yaw = l > 0.5 ? yawOf(dx, dz) : this.yaw; if (l < 0.25) { this.state = 'chase'; this.timer = B.restTime * g.rng.range(0.8, 1.3); if (p.dead || d > B.range * 2.4) this.state = 'idle'; } break; }
    }
  }
  /** El final del arco es su reflejo respecto a ti; si hay un muro, se queda corto. */
  private launch(g: Game): void {
    const p = g.player, a = { ...this.pos }, dx = p.pos.x + p.vel.x * 0.3 - a.x, dz = p.pos.z + p.vel.z * 0.3 - a.z, l = Math.hypot(dx, dz) || 1, X = l < 1 ? Math.sin(this.yaw) : dx / l, Z = l < 1 ? Math.cos(this.yaw) : dz / l, want = Math.max(6, l * 2), h = g.physics.cast({ x: a.x, y: a.y - 0.6, z: a.z }, X, 0, Z, want + 1), far = Math.min(want, h ? h.dist - 1 : want);
    const dip = clamp(a.y - (p.pos.y + p.height + 0.35), 0.8, 26), dur = C.bat.swoopTime * clamp(Math.hypot(far / 2, dip) / 7, 0.85, 2); this.path = { t: 0, dur, a, b: { x: a.x + X * far, y: a.y, z: a.z + Z * far }, dip, cried: false }; this.state = 'leap'; this.touched = false; this.attackId++; g.emit('dash', this.center, { kind: 'enemy' });
  }
}

/** Lo que atraviesa la niebla sin tocarla: acero, puños y cosas lanzadas. */
const STEEL = new Set(['shield', 'skate', 'cadena', 'plomo', 'bolo', 'flung', 'loro', 'metal', 'sable', 'sword', 'garra', 'ropera', 'llave', 'brocha', 'aliado']);
/** Fantasma: niebla mientras lo miras; a tu espalda toma forma y te persigue. Al volverte se deshace… o se enfada. */
export class Ghost extends Enemy {
  /** 0, niebla; 1, fantasma. */ form = 0; private seen = true; private said = -9; private struck = false; /** Segundos que lleva aguantándote la mirada, y cuántos soporta. */ private stare = 0; private nerve = C.ghost.nerve; private dir: V3 = { x: 0, y: 0, z: 1 }; private readonly wing: Wing | null;
  constructor(g: Game, s: Spawn) { super(g, s, 0.5, 1.1, C.ghost.hp); this.wing = wingAt(this.home); this.type = 'ghost'; this.flying = true; }
  get misty(): boolean { return this.form < 0.55; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    if (o.melee || STEEL.has(o.source)) { this.onHurt(g); if (g.time - this.said > 0.7) { this.said = g.time; g.emit('text', { ...this.center, y: this.center.y + 0.8 }, { text: 'Lo atraviesa', color: '#cfd8ff' }); g.story?.tip('fantasma'); } return; } super.takeDamage(dmg, dir, 0, g, { ...o, stun: 0, lift: undefined, fling: undefined });
  }
  /** ¿Lo tiene el jugador delante? */
  private watched(g: Game): boolean { const p = g.player, dx = this.pos.x - p.pos.x, dz = this.pos.z - p.pos.z; return Math.hypot(dx, dz) > 0.5 && Math.abs(wrap(yawOf(dx, dz) - (p.faceYaw ?? p.yaw))) < C.ghost.sight; }
  think(dt: number, g: Game): void {
    // Cada fantasma pena en su ala: ni atraviesa techos para seguirte ni se cuela en el duelo del Conde
    const G = C.ghost, p = g.player, c = p.center, m = this.center, d = dist3(c, m) || 1, mine = this.wing === wingAt(p.pos); this.timer -= dt; const to = (x: number, y: number, z: number, rate: number) => { this.vel.x = approach(this.vel.x, x, rate * dt); this.vel.y = approach(this.vel.y, y, rate * dt); this.vel.z = approach(this.vel.z, z, rate * dt); };
    switch (this.state) {
      case 'idle': case 'return': {
        this.form = Math.max(0, this.form - dt * 3); const hx = this.home.x + Math.sin(this.t * 0.6) * 1.2 - this.pos.x, hy = this.home.y + Math.sin(this.t * 1.1) * 0.3 - this.pos.y, hz = this.home.z + Math.cos(this.t * 0.5) * 1.2 - this.pos.z, h = Math.hypot(hx, hy, hz) || 1, v = Math.min(this.state === 'return' ? 7 : 1.6, h * 2); to(hx / h * v, hy / h * v, hz / h * v, 25); if (h < 0.6) this.state = 'idle';
        if (!p.dead && !g.story?.busy && mine && d < G.range * (this.wild ? 1.25 : 1) && Math.abs(c.y - m.y) < 7) { this.state = 'chase'; this.seen = true; g.story?.tip('fantasma'); } break;
      }
      case 'chase': {
        if (p.dead || d > G.lose || !mine) { this.state = 'return'; g.releaseToken(this); break; } const look = this.watched(g); this.face(p.pos.x, p.pos.z, 8, dt);
        // Sostenerle la mirada también vale: pierde la paciencia, embiste y se queda al descubierto
        this.stare = look && d < 11 ? this.stare + dt : Math.max(0, this.stare - dt); const fed = this.stare > this.nerve;
        if (fed || look && !this.seen && this.form > 0.35) { if ((fed || g.rng.chance(G.anger)) && g.takeToken(this)) { this.stare = 0; this.nerve = g.rng.range(G.nerve * 0.75, G.nerve * 1.35); this.state = 'windup'; this.timer = 0.42; this.form = 1; this.struck = false; g.emit('aim', m, { kind: 'fuego' }); g.emit('text', { ...m, y: m.y + 0.8 }, { text: '¡!', color: '#ff5a7a' }); } else if (fed) this.stare = this.nerve - 0.4; else { this.form = 0; g.emit('fizzle', m, { color: '#cfd8ff' }); } } this.seen = look; if (this.state !== 'chase') break;
        this.form = look ? Math.max(0, this.form - dt * 5) : Math.min(1, this.form + dt / G.form); const run = p.sprinting || p.dashT > 0, v = this.form >= 1 ? Math.max(C.player.runSpeed * G.speed, run ? p.speed * G.escape : 0) : look ? 0.8 : C.player.runSpeed * 0.42, near = this.timer > 0.2 || look && d < 3.2 ? -1 : 1; to((c.x - m.x) / d * v * near, (c.y - m.y) / d * v * (near > 0 ? 1 : 0), (c.z - m.z) / d * v * near, 34);
        if (this.form >= 1 && d < 1.25 && this.timer <= 0) { this.timer = 1.1; p.hurt(G.contact, m, g, { attacker: this }); this.form = 0.45; } break;
      }
      case 'windup': to(0, 0, 0, 40); this.face(p.pos.x, p.pos.z, 12, dt); if (this.timer <= 0) { this.state = 'leap'; this.timer = 0.62; this.attackId++; const a = lead(g, m, G.charge), l = dist3(a, m) || 1; this.dir = { x: (a.x - m.x) / l, y: (a.y - m.y) / l, z: (a.z - m.z) / l }; g.emit('dash', m, { kind: 'enemy' }); } break;
      case 'leap': this.vel = { x: this.dir.x * G.charge, y: this.dir.y * G.charge, z: this.dir.z * G.charge }; if (!this.struck && d < 1.3) this.struck = p.hurt(G.chargeDamage, m, g, { attacker: this }) !== 'ignored'; if (this.timer <= 0) { this.state = 'recover'; this.timer = this.struck ? 0.5 : G.dazed; this.vel = { x: 0, y: 0, z: 0 }; g.releaseToken(this); } break;
      // Mareado tras embestir: entero y quieto
      case 'recover': to(0, 0, 0, 40); this.form = 1; if (this.timer <= 0) { this.state = 'chase'; this.form = 0; this.seen = true; this.timer = 0.6; g.emit('fizzle', m, { color: '#cfd8ff' }); } break;
    }
  }
}

/** Armadura viviente: estocada de cerca, salto con mandoble de lejos y, a veces, devuelve el golpe que recibe. */
export class Armor extends Enemy {
  protected counterCd = 1; private slamCd: number; private thrustCd = 0; private struck = false; private from: V3 = { x: 0, y: 0, z: 0 }; to: V3 = { x: 0, y: 0, z: 0 }; private air = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.5, 2, C.armor.hp); this.type = 'armor'; this.knockMult = 0.3; this.slamCd = g.rng.range(1, 2.4); }
  get heavy(): boolean { return true; }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 1; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    const A = C.armor, direct = o.melee || !['burn', 'charco', 'arena', 'brasa', 'espinas', 'eco'].includes(o.source);
    if (direct && this.counterCd <= 0 && this.stun <= 0 && this.iceT <= 0 && (this.state === 'chase' || this.state === 'recover' && this.timer < 0.25) && g.rng.chance(A.counter)) { this.counter(g); return; } super.takeDamage(dmg, dir, knock, g, { ...o, lift: undefined });
  }
  /** Anula el golpe y prepara la respuesta: un tajo y una media luna. */
  private counter(g: Game): void { const A = C.armor, p = g.player; this.counterCd = A.counterEvery; this.yaw = yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z); this.state = 'riposte'; this.timer = A.riposte; this.struck = false; const f = this.forward; g.emit('parry', { x: this.pos.x + f.x * 0.6, y: this.pos.y + 1.3, z: this.pos.z + f.z * 0.6 }, { text: '¡Contra!' }); g.story?.tip('armadura'); }
  protected moon(g: Game, yaw: number, dmg: number, speed: number): void { const c = this.center; g.projectiles.push(new Projectile({ kind: 'crescent', owner: 'enemy', pos: { x: c.x + Math.sin(yaw) * 0.9, y: this.pos.y + 1.05, z: c.z + Math.cos(yaw) * 0.9 }, vel: { x: Math.sin(yaw) * speed, y: 0, z: Math.cos(yaw) * speed }, radius: 0.55, damage: dmg, range: 13, source: this })); }
  think(dt: number, g: Game): void {
    const A = C.armor, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.counterCd -= dt; this.slamCd -= dt; this.thrustCd -= dt;
    switch (this.state) {
      case 'idle': this.brake(dt, 20); if (this.seesPlayer(g, A.range)) { this.state = 'chase'; g.emit('alert', this.center); g.emit('clank', this.center); g.story?.tip('armadura'); } break;
      case 'chase': {
        if (p.dead || dist2(this.pos, this.home) > 30 || d > 32 || Math.abs(p.pos.y - this.pos.y) > 9) { this.state = 'return'; g.releaseToken(this); break; } this.face(p.pos.x, p.pos.z, 6.5, dt); const level = Math.abs(p.pos.y - this.pos.y) < 1.8;
        if (this.thrustCd <= 0 && level && d < A.reach && g.takeToken(this)) { this.state = 'windup'; this.timer = A.windup; g.emit('aim', this.center); break; }
        if (this.slamCd <= 0 && d > 4.4 && d < 12.5 && p.pos.y - this.pos.y < 3 && g.takeToken(this)) { this.state = 'crouch'; this.timer = A.charge; g.emit('aim', this.center, { kind: 'fuego' }); break; }
        const v = d > A.reach * 0.7 ? A.speed * (d > 6 ? 1.5 : 1) : 0, x = dx / d, z = dz / d, b = v && this.onGround ? this.blocked(g, x, z, 3) : null; if (b === 'wall') this.vel.y = 13; this.steer(b === 'ledge' ? 0 : x * v, b === 'ledge' ? 0 : z * v, this.onGround ? 26 : 8, dt); break;
      }
      case 'windup': this.steer(-dx / d * 1.4, -dz / d * 1.4, 26, dt); this.face(p.pos.x, p.pos.z, 7, dt); if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.14); if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.26; this.attackId++; this.struck = false; const f = this.forward; this.vel.x = f.x * 12; this.vel.z = f.z * 12; g.emit('bite', this.center, { kind: 'hacha' }); } break;
      case 'axe': this.brake(dt, 34); if (!this.struck && this.strike(g, A.reach + 0.4, A.thrust)) this.struck = true; if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.55; this.thrustCd = 1.1; g.releaseToken(this); } break;
      case 'riposte': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 6, dt); if (!this.struck && this.timer < 0.12) { this.struck = true; this.attackId++; g.emit('bite', this.center, { kind: 'hacha' }); this.strike(g, 2.7, A.counterDamage); this.moon(g, this.yaw, A.counterDamage, 13); } if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.4; } break;
      case 'crouch': { this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 8, dt); if (this.timer > 0) break; const y = g.physics.ground(p.pos.x + p.vel.x * 0.25, p.pos.y + 1, p.pos.z + p.vel.z * 0.25, 5)?.y ?? this.pos.y; this.state = 'leap'; this.air = 0; this.from = { ...this.pos }; this.to = { x: p.pos.x + p.vel.x * 0.25, y, z: p.pos.z + p.vel.z * 0.25 }; { const q = g.physics.cast({ x: this.pos.x, y: this.pos.y + 1, z: this.pos.z }, this.to.x - this.pos.x, 0, this.to.z - this.pos.z, dist2(this.to, this.pos)); if (q && q.ny < 0.5) { this.to.x = q.x + q.nx * 0.9; this.to.z = q.z + q.nz * 0.9; } } g.emit('jump', this.pos, { kind: 'enemy' }); g.emit('wave', { ...this.to, y: this.to.y + 0.1 }, { r: A.slamRadius }); break; }
      case 'leap': this.fly(dt, g, A.air, 3.4, A.slamRadius, A.slam, () => { this.state = 'recover'; this.timer = 0.85; this.slamCd = A.slamEvery * g.rng.range(0.85, 1.3); g.releaseToken(this); }); break;
      case 'recover': this.brake(dt, 24); if (this.timer <= 0) this.state = 'chase'; break;
      case 'return': { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, h = Math.hypot(hx, hz) || 1; if (h < 1.2) { this.state = 'idle'; this.hp = this.maxHp; break; } this.face(this.home.x, this.home.z, 6, dt); this.steer(hx / h * A.speed, hz / h * A.speed, 24, dt); if (this.seesPlayer(g, A.range * 0.6)) this.state = 'chase'; }
    }
  }
  /** Salto en arco hasta `to`, con golpe al caer. */
  protected fly(dt: number, g: Game, time: number, high: number, r: number, dmg: number, done: () => void): void {
    this.air = Math.min(1, this.air + dt / time); const u = this.air, y = this.from.y + (this.to.y - this.from.y) * u + Math.sin(u * Math.PI) * high; this.vel = { x: (this.to.x - this.from.x) / time, y: (y - this.pos.y) / dt + C.physics.gravity * dt, z: (this.to.z - this.from.z) / time }; this.onGround = false; if (u < 1) return;
    this.vel = { x: 0, y: 0, z: 0 }; const p = g.player; g.emit('quake', this.pos, { r }); if (!p.dead && dist2(p.pos, this.pos) < r && p.pos.y < this.pos.y + 0.9 && p.pos.y > this.pos.y - 2) p.hurt(dmg, this.center, g, {}); done();
  }
  protected jumpTo(to: V3): void { this.from = { ...this.pos }; this.to = to; this.air = 0; }
}

export interface EchoCut { pos: V3; yaw: number; t: number; dur: number; reach: number; damage: number; kind: 'tajo' | 'salto' }
type Plan = 'combo' | 'thrust' | 'slam' | 'guard' | 'hands';
const BREAKS = new Set(['bomba', 'canon', 'fuego', 'shockwave', 'quake', 'tierra', 'explosion', 'acido', 'arena', 'bala']);
/** Lo que dice el Conde de verdad cuando la Calamidad lo suelta un momento. */
const PLEAS = ['¡Ahora! ¡Mientras no mira!', '¿Relojero…? ¿Qué hora es?', 'No soy yo. ¡Pegad más fuerte!', 'Cerré las puertas… para que no saliera…', '¡Romped la armadura, no a mí!'];
/**
 * El Conde no es malo: la Calamidad lo posee y mueve su armadura. Pelea sobre la esfera de su propio reloj.
 * Cada vez que se le para la cuerda, el Ojo afloja y se oye su voz de verdad pidiendo ayuda.
 */
export class Conde extends Armor {
  readonly boss = 'El Conde, poseído'; private voice = 0; get haunted(): boolean { return !this.dead; }
  /** Agujas de luz que barren el suelo: ángulo de la larga y de la corta, y segundos que quedan. */ hands: { long: number; short: number; t: number } | null = null; /** Golpes que se repiten solos un instante después. */ echoes: EchoCut[] = []; /** Golpe del combo en curso (0…2) y su avance. */ n = 0; swing = 0;
  private plan: Plan = 'combo'; private last: Plan = 'guard'; private cd = 0.4; private guardCd = 5; private handsCd = 9; private hit = false; private way: Dir = { x: 0, z: 1 }; private bitten = 0; private tolls = 0;
  constructor(g: Game, s: Spawn) { super(g, s); this.type = 'conde'; this.hp = this.maxHp = C.conde.hp; this.knockMult = 0.06; this.radius = 0.8; this.height = 3; this.state = 'wake'; this.timer = 2.2; this.yaw = yawOf(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z); }
  private get mid(): V3 { return fromKeep(RING.x, RING.y, RING.z); }
  get note(): { text: string; color: string } | null {
    switch (this.state) { case 'tired': return { text: 'El Ojo afloja: golpea ahora', color: '#ffe27a' }; case 'guard': return { text: 'En guardia: rodéala o usa una explosión', color: '#ffd84a' }; case 'hands': return { text: 'Salta por encima de las agujas', color: '#9fd8ff' }; case 'thrustWarn': return { text: '¡Estocada! Apártate a un lado', color: '#ff8a7a' }; case 'mark': return { text: 'Va a caer donde estás', color: '#ff9a5a' }; } return this.rage ? { text: 'Cada golpe se repite un segundo después', color: '#9fd8ff' } : null;
  }
  onHurt(_g: Game): void {}
  onParried(g: Game): void { Enemy.prototype.onParried.call(this, g); this.stun = 0; this.rest(g, 1.8); }
  private say(text: string, t = 2.2): void { this.speech = { text, t }; }
  private rest(g: Game, t: number): void { this.say(PLEAS[this.voice++ % PLEAS.length], t + 0.6); this.state = 'tired'; this.timer = t; this.parryT = 0; this.tolls = 0; g.releaseToken(this); g.emit('clank', this.center); }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    if (this.dead || this.state === 'wake') return; const p = g.player, f = this.forward, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1, front = (f.x * dx + f.z * dz) / d > 0.2;
    if (this.state === 'guard') { if (BREAKS.has(o.source) || !front) { this.guardCd = 8; this.rest(g, 1.6); } else { g.emit('parry', { x: this.pos.x + f.x, y: this.pos.y + 1.7, z: this.pos.z + f.z }, { text: '¡Contra!' }); this.state = 'counter'; this.timer = 0.34; this.hit = false; return; } }
    Enemy.prototype.takeDamage.call(this, Math.round(dmg * (this.state === 'tired' ? C.conde.openMult : 1)), dir, knock, g, { ...o, stun: 0, lift: undefined, fling: undefined });
    if (!this.rage && this.hp > 0 && this.hp < this.maxHp / 2) { this.rage = true; this.handsCd = 0; g.emit('toll', this.center, { r: 12, a: 1 }); g.emit('text', { ...this.center, y: this.center.y + 2 }, { text: '¡DONG!', color: '#ff5ac8' }); this.say('QUE NADA SE MUEVA', 2.6); }
  }
  /** Los golpes dejan un eco en cuanto pierde la mitad de la vida. */
  private echo(kind: EchoCut['kind'], reach: number, damage: number): void { if (this.rage) this.echoes.push({ pos: { ...this.pos }, yaw: this.yaw, t: 0, dur: C.conde.echo, reach, damage: Math.round(damage * 0.7), kind }); }
  update(dt: number, g: Game): void {
    super.update(dt, g); if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null; if (this.dead) { this.echoes = []; this.hands = null; this.speech = null; return; } const p = g.player, m = this.mid, x = this.pos.x - m.x, z = this.pos.z - m.z, l = Math.hypot(x, z), R = RING.r - 0.9; if (l > R) { this.pos.x = m.x + x / l * R; this.pos.z = m.z + z / l * R; } this.bitten -= dt; if (g.story?.busy) return;
    for (const e of this.echoes) { const was = e.t; e.t += dt; if (was < e.dur && e.t >= e.dur) { g.emit(e.kind === 'salto' ? 'quake' : 'bite', { ...e.pos, y: e.pos.y + (e.kind === 'salto' ? 0 : 1.4) }, { r: e.reach, kind: 'eco' }); const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (!p.dead && d < e.reach + p.radius && p.pos.y < e.pos.y + (e.kind === 'salto' ? 0.8 : 2.4) && (e.kind === 'salto' || d < 0.8 || Math.abs(wrap(yawOf(dx, dz) - e.yaw)) < 1.15)) p.hurt(e.damage, e.pos, g, {}); } } if (this.echoes.length) this.echoes = this.echoes.filter((e) => e.t < e.dur + 0.3);
    const H = this.hands; if (!H) return; const S = C.conde; H.t -= dt; const v = this.rage ? 1.25 : 1; H.long += S.long * v * dt; H.short -= S.short * v * dt; const px = p.pos.x - m.x, pz = p.pos.z - m.z, r = Math.hypot(px, pz), a = yawOf(px, pz);
    if (!p.dead && this.bitten <= 0 && p.pos.y - m.y < 0.75 && r > 0.8) for (const [h, len] of [[H.long, RING.r], [H.long + Math.PI, this.rage ? RING.r : 0], [H.short, RING.r * 0.62]] as const) if (r < len && Math.abs(Math.sin(wrap(a - h))) * r < S.handWidth && Math.cos(wrap(a - h)) > 0) { if (p.hurt(S.hand, m, g, {}) !== 'ignored') this.bitten = 0.9; break; }
  }
  think(dt: number, g: Game): void {
    const S = C.conde, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, q = this.rage ? 0.82 : 1; this.timer -= dt; this.cd -= dt; this.guardCd -= dt; this.handsCd -= dt; if (p.dead) { this.brake(dt, 40); return; }
    switch (this.state) {
      case 'wake': this.brake(dt, 40); if (this.timer <= 0) { this.state = 'chase'; this.timer = 1.4; g.emit('toll', this.center, { r: 12, a: 0 }); } break;
      case 'chase': case 'idle': case 'return': {
        this.state = 'chase'; this.face(p.pos.x, p.pos.z, 7, dt); const near = this.plan === 'combo' || this.plan === 'guard' ? 3 : this.plan === 'hands' ? 0 : 7, go = this.plan === 'hands' ? 0 : clamp((d - near) * 0.9, -0.6, 1); this.steer(dx / d * go * S.speed / q, dz / d * go * S.speed / q, 34, dt); if (this.cd <= 0 && (Math.abs(d - near) < 1.5 || this.timer < 0 || this.plan === 'hands')) this.start(g); break;
      }
      // --- Tres tajos: el último, de arriba abajo ---
      case 'windup': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 7, dt); if (this.timer < 0.24) this.parryT = Math.max(this.parryT, this.timer + 0.12); if (this.timer <= 0) { this.state = 'axe'; this.timer = 0.3; this.hit = false; this.attackId++; const f = this.forward, k = clamp((d - 2) / 2, 0.2, 1); this.vel.x = f.x * 15 * k; this.vel.z = f.z * 15 * k; g.emit('bite', this.center, { kind: 'hacha' }); this.echo('tajo', S.reach, S.slash); } break;
      case 'axe': this.brake(dt, 30); this.swing = clamp(1 - this.timer / 0.3, 0, 1); if (!this.hit && this.timer < 0.24 && this.cut(g, S.reach, S.slash + (this.n === 2 ? 5 : 0))) this.hit = true; if (this.timer <= 0) { this.swing = 0; if (++this.n < 3 && d < 9) { this.state = 'windup'; this.timer = (this.n === 2 ? 0.46 : 0.34) * q; } else this.done(g, 0.7); } break;
      // --- Estocada ---
      case 'thrustWarn': this.brake(dt, 50); this.face(p.pos.x + p.vel.x * 0.15, p.pos.z + p.vel.z * 0.15, 8, dt); if (this.timer <= 0) { this.state = 'thrust'; this.timer = 0.38; this.hit = false; this.attackId++; this.way = this.forward; g.emit('dash', this.center, { kind: 'enemy' }); g.emit('bite', this.center, { kind: 'hacha' }); } break;
      case 'thrust': this.vel.x = this.way.x * S.thrustSpeed; this.vel.z = this.way.z * S.thrustSpeed; if (!this.hit && d < 2.2 && Math.abs(p.pos.y - this.pos.y) < 2.2) this.hit = p.hurt(S.thrust, this.center, g, { attacker: this }) !== 'ignored'; if (this.timer <= 0 || this.wall && this.wall.x * this.way.x + this.wall.z * this.way.z < -0.6) { this.vel.x *= 0.15; this.vel.z *= 0.15; this.done(g, 0.8); } break;
      // --- Salto ---
      case 'mark': this.brake(dt, 60); this.face(this.to.x, this.to.z, 10, dt); if (this.timer <= 0) { this.state = 'leap'; this.jumpTo(this.to); g.emit('jump', this.pos, { kind: 'enemy' }); } break;
      case 'leap': this.fly(dt, g, S.air, 5, S.slamRadius, S.slam, () => { this.echo('salto', S.slamRadius, S.slam); if (this.n-- > 0) this.aimSlam(g, 0.34); else this.done(g, 0.9); }); break;
      // --- Guardia y contraataque ---
      case 'guard': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 4.5, dt); if (this.timer <= 0) this.done(g, 0.1); break;
      case 'counter': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 12, dt); if (!this.hit && this.timer < 0.14) { this.hit = true; this.attackId++; g.emit('bite', this.center, { kind: 'hacha' }); this.cut(g, S.reach, S.counter); for (const a of this.rage ? [-0.35, 0, 0.35] : [0]) this.moon(g, this.yaw + a, S.moon, 15); } if (this.timer <= 0) this.done(g, 0.5); break;
      // --- Las agujas ---
      case 'center': this.fly(dt, g, 0.75, 4, 2.4, S.slam, () => { this.state = 'hands'; this.timer = S.handsTime; const a = yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z); this.hands = { long: a - 1.5, short: a + 1.6, t: S.handsTime }; g.emit('toll', this.center, { r: 12, a: 0 }); }); break;
      case 'hands': this.brake(dt, 60); if (this.timer <= 0) { this.hands = null; this.handsCd = S.handsEvery; this.rest(g, S.tired); } break;
      case 'tired': this.brake(dt, 40); if (this.timer <= 0) { this.state = 'chase'; this.cd = 0.15; this.timer = 1.4; this.pick(g, d); } break;
    }
  }
  /** Tajo ancho por delante. */
  private cut(g: Game, reach: number, dmg: number): boolean { const p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (p.dead || d > reach + p.radius || Math.abs(p.pos.y - this.pos.y) > 2.7 || d > 1.2 && Math.abs(wrap(yawOf(dx, dz) - this.yaw)) > 1.2) return false; return p.hurt(dmg, this.center, g, { attacker: this }) !== 'ignored'; }
  private aimSlam(g: Game, t: number): void { const p = g.player, m = this.mid, x = p.pos.x + p.vel.x * 0.3 - m.x, z = p.pos.z + p.vel.z * 0.3 - m.z, l = Math.hypot(x, z) || 1, r = Math.min(l, RING.r - 1.2); this.to = { x: m.x + x / l * r, y: m.y, z: m.z + z / l * r }; this.state = 'mark'; this.timer = t; g.emit('wave', { ...this.to, y: m.y + 0.1 }, { r: C.conde.slamRadius }); g.emit('aim', this.center, { kind: 'fuego' }); }
  private done(g: Game, rest: number): void { if (++this.tolls >= (this.rage ? 6 : 5)) { this.rest(g, C.conde.tired * 0.75); return; } this.state = 'chase'; this.cd = rest * (this.rage ? 0.6 : 1); this.timer = 1.4; this.pick(g, dist2(this.pos, g.player.pos)); }
  private pick(g: Game, d: number): void { if (this.handsCd <= 0) { this.plan = 'hands'; return; } const w: [Plan, number][] = [['combo', d < 6 ? 3 : 1.4], ['thrust', d > 4.5 ? 2.4 : 0.5], ['slam', 1.6], ['guard', this.guardCd <= 0 && d < 7 ? 1.8 : 0]]; let t = 0; for (const x of w) { if (x[0] === this.last) x[1] *= 0.2; t += x[1]; } let r = g.rng.range(0, t); for (const [k, v] of w) if ((r -= v) <= 0) { this.plan = k; return; } this.plan = 'combo'; }
  private start(g: Game): void {
    const S = C.conde, q = this.rage ? 0.82 : 1; this.last = this.plan; this.hit = false; this.n = 0; switch (this.plan) {
      case 'combo': this.state = 'windup'; this.timer = S.warn * q; g.emit('aim', this.center); break; case 'thrust': this.state = 'thrustWarn'; this.timer = S.thrustWarn * q; g.emit('aim', this.center, { kind: 'fuego' }); break; case 'slam': this.n = this.rage ? 1 : 0; this.aimSlam(g, 0.62 * q); break;
      case 'guard': this.state = 'guard'; this.timer = g.rng.range(1.1, 1.6); this.guardCd = 8; g.emit('guardUp', this.center, { kind: 'ropera' }); break; case 'hands': this.state = 'center'; this.jumpTo(this.mid); g.emit('jump', this.pos, { kind: 'enemy' }); g.story?.tip('agujas'); break;
    }
  }
}
