// El Páramo rocoso: armadillos que ruedan (y que se pueden lanzar como bolos),
// trolls que se curan si los dejas, águilas que se lanzan en picado y el
// Escorpión gigante, que nada bajo la arena.
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, turnTo, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Zone } from '../zone.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { goHome } from './volcano.ts';

type Dir = { x: number; z: number };
/** Lo que atraviesa una coraza cerrada y llega bajo la arena: ondas, bombas y lo que quema o envenena. */
const DEEP = new Set(['explosion', 'shockwave', 'tierra', 'temblor', 'bomba', 'arena', 'burn', 'charco', 'espinas', 'vapor', 'lava', 'flung', 'bolo']);
/** Lo que sacude la arena de golpe y saca al Escorpión. */
const QUAKE = new Set(['explosion', 'shockwave', 'tierra', 'temblor', 'bomba', 'arena']);

/** Armadillo espinoso: se encoge y rueda. Cerrado casi no nota los golpes, pero un golpe lo manda rodando adonde apuntes. */
export class Armadillo extends Enemy {
  private cd: number; private walk = 0; /** Hacia dónde rueda. */ heading = 0; private bounces = 0; private hit = new Set<Enemy>(); private touched = false; private clonk = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.55, 0.95, C.armadillo.hp); this.type = 'armadillo'; this.cd = g.rng.range(0.3, 1.2); }
  /** Hecho una bola. */ get balled(): boolean { return this.state === 'curl' || this.state === 'roll' || this.state === 'bowl'; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'watch'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.stun = 0; }
  takeDamage(d: number, dir: Dir, k: number, g: Game, o: DamageOpts): void {
    if (!this.balled || DEEP.has(o.source)) { super.takeDamage(d * (this.state === 'dizzy' ? 1.25 : 1), dir, this.balled ? 0 : k, g, o); return; }
    super.takeDamage(Math.max(1, d * C.armadillo.armor), dir, 0, g, { source: o.source }); if (this.dead) return; if (this.clonk <= 0) { this.clonk = 0.35; g.emit('clonk', this.center, { text: '¡Clonc!' }); }
    if (Math.hypot(dir.x, dir.z) > 0.3 && (o.melee || k > 9)) this.launch(dir, g);
  }
  /** Sale rodando por donde lo mandas, corrigiendo un poco hacia lo que haya delante. */
  launch(dir: Dir, g: Game): void {
    const A = C.armadillo, a0 = yawOf(dir.x, dir.z); let a = a0, best = 0.5; const see = (p: V3, r: number, far: number) => { const d = dist2(p, this.pos), q = Math.abs(wrap(yawOf(p.x - this.pos.x, p.z - this.pos.z) - a0)); if (d < far && d > 0.8 && Math.abs(p.y - this.pos.y) < 3 && q < best + r / Math.max(3, d) * 0.4) { best = q; a = yawOf(p.x - this.pos.x, p.z - this.pos.z); } };
    for (const e of g.enemies) if (e !== this && !e.dead && !e.concealed && e.charmT <= 0) see(e.pos, e.radius, 20); for (const p of g.props.list) if (p.def.kind === 'boulder' && !p.on) see(p.pos, p.def.r!, 28);
    this.heading = a; this.state = 'bowl'; this.timer = A.bowlTime; this.bounces = 1; this.hit.clear(); this.stun = 0; g.releaseToken(this); g.emit('bowl', this.center, { kind: 'sale' }); g.story?.tip('bolo');
  }
  think(dt: number, g: Game): void {
    const A = C.armadillo, F = this.fierce, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt * F.haste; this.clonk -= dt;
    switch (this.state) {
      case 'idle': this.walk -= dt; if (this.walk < -1.2) { this.walk = g.rng.range(1, 2.6); this.yaw = dist2(this.pos, this.home) > 5 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); } { const f = this.forward, v = this.walk > 0 && !this.blocked(g, f.x, f.z) ? A.speed * 0.7 : 0; this.steer(f.x * v, f.z * v, 14, dt); } if (!g.story?.busy && this.seesPlayer(g, A.range)) { this.state = 'watch'; g.emit('alert', this.center); g.story?.tip('armadillo'); } break;
      case 'watch': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > A.leash * this.chaseMult || d > A.leash * this.chaseMult)) { this.state = 'return'; g.releaseToken(this); break; }
        this.face(p.pos.x, p.pos.z, 6, dt); const k = d > 9 ? 1 : d < 5 ? -0.8 : 0, x = dx / d * k, z = dz / d * k; if (k && !this.blocked(g, x, z)) this.steer(x * A.speed, z * A.speed, 20, dt); else this.brake(dt, 20);
        if (this.cd <= 0 && d < A.range && this.onGround && Math.abs(p.pos.y - this.pos.y) < 2.6 && g.takeToken(this)) { this.state = 'curl'; this.timer = A.curl; g.emit('aim', this.center); } break;
      }
      case 'curl': this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 12, dt); if (this.timer <= 0) { this.state = 'roll'; this.timer = A.roll; this.heading = yawOf(dx + p.vel.x * 0.15, dz + p.vel.z * 0.15); this.bounces = A.bounces; this.touched = false; this.attackId++; g.emit('bowl', this.center, { kind: 'rueda' }); } break;
      case 'roll': case 'bowl': {
        const mine = this.state === 'bowl', v = mine ? A.bowlSpeed : A.rollSpeed; if (!mine && d < 9 && !this.touched) this.heading = turnTo(this.heading, yawOf(dx, dz), 0.7 * dt); const x = Math.sin(this.heading), z = Math.cos(this.heading); this.yaw = this.heading; this.vel.x = x * v; this.vel.z = z * v;
        if (mine && g.props.smash(g, this.center, 1)) { this.bounce(g, -x, -z, 0.35); break; }
        const b = this.blocked(g, x, z, mine ? 5 : 2.4); if (b === 'wall') { const h = g.physics.cast({ ...this.pos, y: this.pos.y + 0.55 }, x, 0, z, this.radius + 1); if (this.bounces-- > 0 && h) this.bounce(g, h.nx, h.nz, 0); else this.daze(g); break; } if (b === 'ledge' && !mine) { this.daze(g); break; }
        if (mine) { for (const e of g.enemies) if (e !== this && !e.dead && !this.hit.has(e) && dist2(e.pos, this.pos) < e.radius + this.radius + 0.35 && Math.abs(e.pos.y - this.pos.y) < 2) { this.hit.add(e); e.takeDamage(A.bowlDamage, { x, z }, 12, g, { source: 'bolo', stun: e.boss ? 0 : 1.6, lift: e.heavy ? undefined : 10 }); g.emit('bowl', e.center, { kind: 'pleno' }); g.hitstop = Math.max(g.hitstop, 0.06); if (e.heavy) { this.bounce(g, -x, -z, 0.5); return; } } }
        else if (!this.touched && !p.dead && d < this.radius + p.radius + 0.3 && Math.abs(p.pos.y - this.pos.y) < 1.1) { const r = p.hurt(A.damage, this.center, g, { attacker: this }); if (r === 'blocked') { this.launch({ x: -x, z: -z }, g); return; } this.touched = r !== 'ignored'; if (this.touched) this.bounce(g, -x, -z, 0.6); }
        if (this.timer <= 0) this.daze(g); break;
      }
      case 'dizzy': this.brake(dt, 16); if (this.timer <= 0) { this.state = 'watch'; this.cd = A.cooldown * g.rng.range(0.8, 1.3); } break;
      case 'return': if (goHome(this, g, dt, A.speed * 1.5, 13)) this.state = 'idle'; else if (this.seesPlayer(g, A.range * 0.6)) this.state = 'watch'; break;
      default: this.state = 'watch';
    }
  }
  /** Rebota en una pared (normal n) o contra algo. `lose`: segundos de rodar que pierde. */
  private bounce(g: Game, nx: number, nz: number, lose: number): void { const x = Math.sin(this.heading), z = Math.cos(this.heading), l = Math.hypot(nx, nz) || 1, dot = (x * nx + z * nz) / l; this.heading = yawOf(x - 2 * dot * nx / l, z - 2 * dot * nz / l); this.timer -= lose; this.vel = { x: nx / l * 4, y: 4, z: nz / l * 4 }; this.pos.x += nx / l * 0.12; this.pos.z += nz / l * 0.12; g.emit('clonk', this.center, { kind: 'muro' }); }
  private daze(g: Game): void { this.state = 'dizzy'; this.timer = C.armadillo.dizzy; this.vel.x *= 0.2; this.vel.z *= 0.2; g.releaseToken(this); g.emit('stun', this.center, { text: '¡Mareado!' }); }
}

/** Troll: barrido que se puede parar y garrotazo al suelo que se salta. Si lo dejas en paz tres segundos, se cura. */
export class Troll extends Enemy {
  private cd = 0; /** Segundos sin recibir golpes. */ calm = 0; slam = false; private struck = false; private tick = 0; private walk = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.85, 2.6, C.troll.hp); this.type = 'troll'; this.knockMult = 0.3; this.cd = g.rng.range(0.3, 1); }
  get heavy(): boolean { return true; }
  onHurt(g: Game): void { this.calm = 0; if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center, { text: '¡GRUUU!' }); } }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 1; }
  think(dt: number, g: Game): void {
    const T = C.troll, F = this.fierce, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt * F.haste; this.calm += dt;
    if (this.calm > T.regenDelay && this.hp < this.maxHp && this.burnT <= 0) { this.hp = Math.min(this.maxHp, this.hp + T.regen * dt); this.showHp = Math.max(this.showHp, 0.5); this.tick -= dt; if (this.tick <= 0) { this.tick = 1; g.emit('text', { ...this.center, y: this.pos.y + 2.9 }, { text: `+${T.regen}`, color: '#8fe07a' }); g.story?.tip('troll'); } }
    switch (this.state) {
      case 'idle': this.walk -= dt; if (this.walk < -2.5) { this.walk = g.rng.range(1, 2.4); this.yaw = dist2(this.pos, this.home) > 4 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); } { const f = this.forward, v = this.walk > 0 && !this.blocked(g, f.x, f.z) ? 1.3 : 0; this.steer(f.x * v, f.z * v, 10, dt); } if (!g.story?.busy && this.seesPlayer(g, T.range)) { this.state = 'chase'; g.emit('howl', this.center, { kind: 'troll', text: '¡GRUUU!' }); g.story?.tip('troll'); } break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > T.leash * this.chaseMult || d > T.leash * this.chaseMult)) { this.state = 'return'; g.releaseToken(this); break; }
        this.face(p.pos.x, p.pos.z, 5.5, dt); if (this.cd <= 0 && d < T.reach && Math.abs(p.pos.y - this.pos.y) < 2.2 && g.takeToken(this)) { this.slam = g.rng.chance(0.4); this.state = 'windup'; this.timer = this.slam ? T.slamWarn : T.sweepWarn; this.struck = false; if (this.slam) g.emit('aim', { ...this.center, y: this.pos.y + 3.2 }); break; }
        const x = dx / d, z = dz / d, v = d > T.reach * 0.75 ? T.speed * F.speed : 0, b = v && this.onGround ? this.blocked(g, x, z, 4) : null; if (b === 'wall') this.vel.y = 17; this.steer(b === 'ledge' ? 0 : x * v, b === 'ledge' ? 0 : z * v, this.onGround ? 22 : 8, dt); break;
      }
      case 'windup': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, this.slam ? 3 : 5, dt); if (!this.slam && this.timer < 0.24) this.parryT = Math.max(this.parryT, this.timer + 0.14); if (this.timer <= 0) { this.state = 'swing'; this.timer = this.slam ? 0.18 : 0.3; this.attackId++; const f = this.forward, k = this.slam ? 3 : 7; this.vel.x = f.x * k; this.vel.z = f.z * k; g.emit('swing', this.center, { kind: 'garrote' }); } break;
      case 'swing': this.brake(dt, 24); if (!this.slam && !this.struck && this.strike(g, T.reach + 0.4, T.damage)) this.struck = true; if (this.timer <= 0) { if (this.slam) { const f = this.forward, at = { x: this.pos.x + f.x * 1.9, y: this.pos.y, z: this.pos.z + f.z * 1.9 }; g.emit('quake', at, { r: T.slamRadius }); if (!p.dead && dist2(p.pos, at) < T.slamRadius && p.pos.y < this.pos.y + 0.7) p.hurt(T.slamDamage, this.center, g, { attacker: this }); } this.state = 'recover'; this.timer = this.slam ? 1 : 0.6; this.cd = T.cooldown * g.rng.range(0.8, 1.25); g.releaseToken(this); } break;
      case 'recover': this.brake(dt, 26); if (this.timer <= 0) this.state = 'chase'; break;
      case 'return': if (goHome(this, g, dt, T.speed, 16)) this.state = 'idle'; else if (this.seesPlayer(g, T.range * 0.5)) this.state = 'chase'; break;
      default: this.state = 'chase';
    }
  }
}

/** Águila: da vueltas muy arriba, chilla y se lanza por donde estabas. */
export class Eagle extends Enemy {
  private cd: number; private a: number; private w: number; private from: V3 = { x: 0, y: 0, z: 0 }; private mid: V3 = { x: 0, y: 0, z: 0 }; private to: V3 = { x: 0, y: 0, z: 0 }; /** Avance del picado. */ u = 0; private struck = false; bank = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.6, 0.9, C.eagle.hp); this.type = 'eagle'; this.flying = true; if (s.arena) { this.pos.y += 7; this.home.y += 7; } this.cd = g.rng.range(1, 2.4); this.a = g.rng.range(0, 6.28); this.w = g.rng.chance(0.5) ? 1 : -1; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.tumble(g); }
  /** Cae al suelo hecha un lío de plumas. */
  private tumble(g: Game): void { this.state = 'down'; this.timer = C.eagle.down; this.stun = 0; this.flying = false; this.vel = { x: this.vel.x * 0.2, y: 3, z: this.vel.z * 0.2 }; g.releaseToken(this); g.emit('text', this.center, { text: '¡Al suelo!', color: '#ffe27a' }); }
  takeDamage(d: number, dir: Dir, k: number, g: Game, o: DamageOpts): void { super.takeDamage(d * (this.state === 'down' ? 1.5 : 1), dir, k, g, o); if (!this.dead && o.stun && this.flying) this.tumble(g); }
  private glide(to: V3, v: number, dt: number): void { for (const k of ['x', 'y', 'z'] as const) this.vel[k] = approach(this.vel[k], clamp((to[k] - this.pos[k]) * 2.6, -v, v), v * 3 * dt); if (Math.hypot(this.vel.x, this.vel.z) > 0.6) { const was = this.yaw; this.yaw = turnTo(this.yaw, yawOf(this.vel.x, this.vel.z), 4 * dt); this.bank = approach(this.bank, clamp(wrap(this.yaw - was) / Math.max(dt, 0.001) * 0.3, -0.7, 0.7), dt * 2.5); } }
  think(dt: number, g: Game): void {
    const E = C.eagle, p = g.player, c = p.center, d = dist2(p.pos, this.pos); this.timer -= dt; this.cd -= dt * this.fierce.haste;
    switch (this.state) {
      case 'idle': this.a += this.w * dt * 0.7; this.glide({ x: this.home.x + Math.sin(this.a) * 6.5, y: this.home.y + Math.sin(this.t * 0.8) * 0.8, z: this.home.z + Math.cos(this.a) * 6.5 }, 6.5, dt); if (!p.dead && !g.story?.busy && d < E.range && Math.abs(c.y - this.pos.y) < 26 && g.physics.sees(this.center, c)) { this.state = 'chase'; this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); g.emit('alert', this.center); g.story?.tip('aguila'); } break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (d > E.leash * this.chaseMult || dist2(p.pos, this.home) > E.leash * this.chaseMult)) { this.state = 'idle'; this.hp = this.maxHp; g.releaseToken(this); break; }
        this.a += this.w * dt * 1.05; const top = g.physics.ground(this.pos.x, this.pos.y + 1, this.pos.z, 30)?.y ?? p.pos.y; this.glide({ x: p.pos.x + Math.sin(this.a) * E.orbit, y: Math.max(p.pos.y + E.high + Math.sin(this.t * 1.1), top + 2.2), z: p.pos.z + Math.cos(this.a) * E.orbit }, E.speed, dt);
        if (this.cd <= 0 && d < E.orbit + 4 && this.pos.y > p.pos.y + 3 && !g.story?.busy && g.physics.sees(this.center, c) && g.takeToken(this)) { this.state = 'aim'; this.timer = E.warn; g.emit('howl', this.center, { kind: 'aguila', text: '¡Kiiaaa!' }); g.emit('aim', this.center); } break;
      }
      case 'aim': this.vel = { x: this.vel.x * (1 - dt * 5), y: approach(this.vel.y, 1.6, dt * 20), z: this.vel.z * (1 - dt * 5) }; this.face(p.pos.x, p.pos.z, 10, dt); this.bank = approach(this.bank, 0, dt * 3); if (this.timer <= 0) { this.state = 'dive'; this.u = 0; this.struck = false; this.attackId++; const l = Math.min(0.35, d / 30); this.from = { ...this.pos }; this.mid = { x: p.pos.x + p.vel.x * l, y: p.pos.y + 0.75, z: p.pos.z + p.vel.z * l }; const x = this.mid.x - this.from.x, z = this.mid.z - this.from.z, q = Math.hypot(x, z) || 1; this.to = { x: this.mid.x + x / q * 9, y: this.from.y - 1, z: this.mid.z + z / q * 9 }; g.emit('dash', this.center, { kind: 'enemy' }); } break;
      case 'dive': {
        // Una parábola que pasa justo por donde estabas.
        this.u = Math.min(1, this.u + dt / E.dive); const u = this.u, A = this.from, B = this.mid, D = this.to, at = (k: 'x' | 'y' | 'z') => { const m = 2 * B[k] - (A[k] + D[k]) / 2; return (1 - u) ** 2 * A[k] + 2 * u * (1 - u) * m + u * u * D[k]; }, n = { x: at('x'), y: at('y'), z: at('z') }; this.vel = { x: (n.x - this.pos.x) / dt, y: (n.y - this.pos.y) / dt, z: (n.z - this.pos.z) / dt }; this.yaw = yawOf(this.vel.x, this.vel.z);
        if (u > 0.22 && u < 0.56) this.parryT = 0.08; if (!this.struck && !p.dead && Math.hypot(this.pos.x - c.x, this.pos.y + 0.4 - c.y, this.pos.z - c.z) < 1.35) { const r = p.hurt(E.damage, this.center, g, { attacker: this }); this.struck = r !== 'ignored'; if (r === 'blocked') { this.tumble(g); return; } }
        if (u < 1 && u > 0.1 && g.physics.cast(this.center, this.vel.x, this.vel.y, this.vel.z, 0.9)) { if (u < 0.75) { this.tumble(g); return; } this.u = 1; } if (this.u >= 1) { this.state = 'chase'; this.cd = E.cooldown * g.rng.range(0.8, 1.3); this.vel = { x: this.vel.x * 0.4, y: 3, z: this.vel.z * 0.4 }; this.a = yawOf(this.pos.x - p.pos.x, this.pos.z - p.pos.z); g.releaseToken(this); } break;
      }
      case 'down': if (this.onGround) this.brake(dt, 24); if (this.timer <= 0) { this.flying = true; this.state = 'chase'; this.cd = E.cooldown; this.vel = { x: 0, y: 7, z: 0 }; } break;
      default: this.state = 'chase';
    }
  }
}

export type ScorpState = 'sleep' | 'wake' | 'stalk' | 'pinchup' | 'pinch' | 'spinup' | 'spin' | 'mark' | 'sting' | 'stuck' | 'pull' | 'dig' | 'under' | 'tremble' | 'burst' | 'rest' | 'dazed' | 'hop' | 'spitup' | 'spit' | 'roar' | 'finale';
/** Escorpión gigante. Pinza, aguijón que se clava, pinza y a nadar bajo la arena. A media vida escupe veneno. */
export class Scorpion extends Enemy {
  readonly boss = 'Escorpión gigante';
  /** Cuánto está enterrado (0…1). */ deep = 1; /** Adónde va el aguijón. */ sting: V3 = { x: 0, y: 0, z: 0 }; private step = 0; private struck = false; private stings = 0; private side = 1; private burst = 0; private roared = false; private hopTo: Dir = { x: 0, z: 0 }; private spits = 0; private trail = 0; /** Pinzas y zambullidas seguidas. */ private chain = 0; private dives = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 1.9, 2.5, C.scorpion.hp); this.type = 'scorpion'; this.state = 'sleep'; this.timer = 1.6; this.knockMult = 0; const a = g.level.arenas.find((k) => k.id === s.arena); if (a) this.home = { x: a.x, y: a.y, z: a.z }; this.yaw = yawOf(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z); }
  get heavy(): boolean { return true; } get buried(): boolean { return this.state === 'under' || this.state === 'sleep' || this.state === 'tremble' || this.state === 'dig' && this.deep > 0.6; }
  get concealed(): boolean { return this.state === 'under' || this.state === 'tremble'; }
  get center(): V3 { return { x: this.pos.x, y: this.pos.y + (this.buried ? 0.3 : 1.4), z: this.pos.z }; }
  get note(): { text: string; color: string } | null {
    if (this.state === 'stuck' || this.state === 'mark' && false) return { text: '¡Aguijón atascado! Es el momento', color: '#ffe27a' }; if (this.state === 'dazed') return { text: '¡Fuera de la arena! Recibe más daño', color: '#ffe27a' };
    if (this.buried && this.state !== 'sleep') return { text: 'Bajo la arena: solo le llegan explosiones y temblores', color: '#e8c88a' }; if (this.state === 'mark') return { text: 'El aguijón te sigue. Muévete al final', color: '#ff8a7a' }; return null;
  }
  onParried(g: Game): void { super.onParried(g); this.stun = 0; if (this.state === 'pinchup' || this.state === 'pinch' || this.state === 'spinup') { this.chain = 9; this.go('dazed', 1.25); g.emit('text', { ...this.center, y: this.pos.y + 3.4 }, { text: '¡Pinza desviada!', color: '#ffe27a' }); } }
  private go(s: ScorpState, t: number): void { this.state = s; this.timer = t; }
  takeDamage(d: number, dir: Dir, _k: number, g: Game, o: DamageOpts): void {
    if (this.state === 'finale') return; const S = C.scorpion; if (this.state === 'sleep') { this.timer = 0; return; }
    if (this.buried) { if (!QUAKE.has(o.source)) { if (o.source !== 'charco') g.emit('fizzle', this.center, { kind: 'arena', color: '#e8c88a' }); return; } this.deep = 0.4; this.go('dazed', S.dazed); this.pos.y = this.home.y + 0.05; g.emit('sandburst', this.pos, { r: 3 }); g.emit('text', { ...this.center, y: this.pos.y + 3.4 }, { text: '¡Fuera!', color: '#ffe27a' }); g.hitstop = Math.max(g.hitstop, 0.1); g.story?.tip('desenterrar'); }
    super.takeDamage(d * (this.state === 'stuck' || this.state === 'dazed' ? S.openMult : 1), dir, 0, g, { source: o.source });
  }
  /** No cae sin más: se tambalea, se vuelca panza arriba y encoge las patas. */
  die(g: Game): void { if (this.lost || this.state === 'finale' && this.timer <= 0 || this.pos.y < -20) { super.die(g); return; } if (this.state === 'finale') return; this.hp = 1; this.deep = 0; for (const z of g.zones) if (z.hostile) z.life = Math.min(z.life, 0.3); this.go('finale', 2.6); this.speech = { text: '¡Skrrriiii…!', t: 1.8 }; g.emit('howl', this.center, { kind: 'escorpion', text: '¡SKRRRIII!' }); g.hitstop = Math.max(g.hitstop, 0.2); }
  update(dt: number, g: Game): void {
    this.stun = this.iceT = this.charmT = 0; if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null; super.update(dt, g); if (this.dead) return;
    const to = this.buried ? 1 : 0; this.deep = approach(this.deep, this.state === 'dig' ? 1 : to, dt / (this.state === 'dig' ? 0.6 : this.state === 'burst' ? 0.16 : 0.35)); if (this.state === 'finale' && this.timer <= 0) { this.hp = 0; super.die(g); g.emit('sandburst', this.pos, { r: 4 }); }
  }
  /** Se queda dentro del ruedo. */
  private move(x: number, z: number, v: number, dt: number, rate = 40): void { const hx = this.pos.x - this.home.x, hz = this.pos.z - this.home.z, r = Math.hypot(hx, hz), R = C.scorpion.roam; if (r > R && (x * hx + z * hz) > 0) { const k = (x * hx + z * hz) / (r * r); x -= hx * k; z -= hz * k; } this.steer(x * v, z * v, rate, dt); }
  think(dt: number, g: Game): void {
    const S = C.scorpion, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, turn = yawOf(dx, dz), hot = this.rage ? S.rageMult : 1; this.timer -= dt; this.burst -= dt; const st = this.state as ScorpState;
    if (!this.roared && this.hp < this.maxHp / 2 && (st === 'stalk' || st === 'rest')) { this.roared = this.rage = true; this.go('roar', 1.5); this.step = 0; this.speech = { text: '¡¡SKRRRAAA!!', t: 1.5 }; g.emit('howl', this.center, { kind: 'escorpion', text: '¡Está furioso!' }); g.emit('quake', this.pos, { r: 7 }); return; }
    switch (st) {
      case 'sleep': this.brake(dt, 40); if (this.timer <= 0) { this.go('wake', 1.3); this.speech = { text: '¿Krrrk…?', t: 1.3 }; g.emit('sandburst', this.pos, { r: 4.5 }); g.emit('quake', this.pos, { r: 6 }); g.emit('howl', this.center, { kind: 'escorpion', text: '¡KRRRK!' }); g.story?.tip('escorpion'); } return;
      case 'wake': case 'roar': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 3, dt); if (this.timer <= 0) this.go('stalk', 0.4); return;
      case 'stalk': {
        // Corretea a ráfagas, de lado, sin dejar de mirarte.
        this.face(p.pos.x, p.pos.z, 4.4 * hot, dt); if (this.burst < -0.22) { this.burst = g.rng.range(0.4, 0.75); if (g.rng.chance(0.4)) this.side *= -1; } const run = this.burst > 0 ? S.speed * hot : 0, k = clamp((d - 5) * 0.4, -0.7, 1); this.move(dx / d * k + dz / d * this.side * 0.8, dz / d * k - dx / d * this.side * 0.8, run, dt, 70); if (this.timer > 0 || p.dead) return;
        const behind = Math.abs(wrap(turn - this.yaw)) > 1.7; this.attackId++; this.struck = false; if (behind && d < 5.5) { this.go('spinup', 0.4 / hot); g.emit('aim', this.center); return; }
        const plan = this.rage ? (['pinch', 'sting', 'spit', 'pinch', 'dig'] as const) : (['pinch', 'sting', 'pinch', 'dig'] as const), a = plan[this.step++ % plan.length];
        if (a === 'pinch') { if (d > S.reach + 3.4) { this.step--; this.timer = 0.25; this.burst = 0.5; return; } this.go('pinchup', S.pinchWarn / hot); g.emit('aim', this.center); } else if (a === 'sting') { this.stings = this.rage ? 2 : 1; this.sting = { ...p.pos, y: this.home.y }; this.go('mark', S.markTime / hot); g.emit('aim', { ...this.center, y: this.center.y + 2 }); } else if (a === 'spit') { this.go('spitup', 0.55); g.emit('aim', { ...this.center, y: this.center.y + 2 }); } else { this.go('dig', 0.6); g.emit('sandburst', this.pos, { r: 2.6 }); } return;
      }
      case 'pinchup': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer < 0.26) this.parryT = Math.max(this.parryT, this.timer + 0.16); if (this.timer <= 0) { this.go('pinch', 0.36); const f = this.forward; this.vel.x = f.x * 13; this.vel.z = f.z * 13; g.emit('bite', this.center, { kind: 'pinza' }); } return;
      case 'pinch': this.brake(dt, 34); if (!this.struck && !p.dead && d < S.reach + p.radius && p.pos.y < this.pos.y + 2.2 && Math.abs(wrap(turn - this.yaw)) < 0.85) this.struck = p.hurt(S.pinchDamage, this.center, g, { attacker: this }) !== 'ignored'; if (this.timer <= 0) this.leave(g); return;
      case 'spinup': this.brake(dt, 50); if (this.timer < 0.24) this.parryT = Math.max(this.parryT, this.timer + 0.14); if (this.timer <= 0) { this.go('spin', 0.45); g.emit('swing', this.center, { kind: 'cola' }); } return;
      case 'spin': this.brake(dt, 40); this.yaw = wrap(this.yaw + dt * 14); if (!this.struck && !p.dead && d < 5 + p.radius && p.pos.y < this.pos.y + 1.6) this.struck = p.hurt(S.pinchDamage, this.center, g, { attacker: this }) !== 'ignored'; if (this.timer <= 0) this.leave(g); return;
      case 'mark': { this.brake(dt, 40); this.face(this.sting.x, this.sting.z, 6, dt); const late = this.timer < S.markLock; if (!late) { const k = 1 - Math.exp(-dt * 9); this.sting.x += (p.pos.x - this.sting.x) * k; this.sting.z += (p.pos.z - this.sting.z) * k; const q = dist2(this.sting, this.pos), L = S.stingReach; if (q > L) { this.sting.x = this.pos.x + (this.sting.x - this.pos.x) * L / q; this.sting.z = this.pos.z + (this.sting.z - this.pos.z) * L / q; } } if (this.timer <= 0) { this.go('sting', 0.1); g.emit('dash', { ...this.center, y: this.center.y + 2 }, { kind: 'enemy' }); } return; }
      case 'sting': this.brake(dt, 40); if (this.timer <= 0) { g.emit('sandburst', this.sting, { r: 1.8, kind: 'clava' }); if (!p.dead && dist2(p.pos, this.sting) < S.stingRadius + p.radius * 0.6 && p.pos.y < this.home.y + 1.8) p.hurt(S.stingDamage, this.sting, g, { attacker: this }); if (--this.stings > 0) { this.go('mark', S.markTime * 0.62); return; } this.go('stuck', S.stuck); g.story?.tip('aguijon'); } return;
      case 'stuck': this.vel.x = this.vel.z = 0; if (this.timer <= 0) { this.go('pull', 0.35); g.emit('sandburst', this.sting, { r: 1.4 }); } return;
      case 'pull': this.brake(dt, 40); if (this.timer <= 0) this.go('stalk', this.wait(g)); return;
      case 'hop': this.vel.x = this.hopTo.x * 13; this.vel.z = this.hopTo.z * 13; if (this.timer <= 0 || dist2(this.pos, this.home) > S.roam) { this.vel.x = this.vel.z = 0; this.go('stalk', this.wait(g)); } return;
      case 'dig': this.brake(dt, 40); if (this.timer <= 0) { this.go('under', this.rage ? 1.9 : 2.3); this.trail = 0; } return;
      case 'under': { this.yaw = turnTo(this.yaw, turn, 5 * dt); const f = this.forward; this.move(f.x, f.z, d > 1.2 ? S.digSpeed * hot : 0, dt, 60); this.trail -= dt; if (this.trail <= 0) { this.trail = 0.09; g.emit('furrow', this.pos, { r: 1 }); } if (this.timer <= 0 || d < 1.6 && this.timer < 1.2) { this.go('tremble', S.tremble / hot); g.emit('wave', { ...this.pos, y: this.home.y + 0.1 }, { r: S.burstRadius }); g.emit('quake', this.pos, { r: 2 }); } return; }
      case 'tremble': this.brake(dt, 60); if (this.timer <= 0) { this.go('burst', 0.45); this.attackId++; g.emit('sandburst', this.pos, { r: S.burstRadius }); g.emit('quake', this.pos, { r: S.burstRadius }); if (!p.dead && dist2(p.pos, this.pos) < S.burstRadius + p.radius && p.pos.y < this.home.y + 1.5) p.hurt(S.burstDamage, this.center, g, { attacker: this }); } return;
      case 'burst': this.brake(dt, 40); if (this.timer <= 0) { if (this.rage && this.dives < 1 && g.rng.chance(0.65)) { this.dives++; this.go('dig', 0.45); g.emit('sandburst', this.pos, { r: 2.2 }); } else { this.dives = 0; this.go('rest', S.rest); } } return;
      case 'rest': case 'dazed': this.brake(dt, 40); if (this.timer <= 0) this.chain = 0; if (this.timer <= 0) this.go('stalk', this.wait(g)); return;
      case 'spitup': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer <= 0) { this.spits = 3; this.go('spit', 0.02); } return;
      case 'spit': {
        this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 4, dt); if (this.timer > 0) return; if (this.spits-- <= 0) { this.go('stalk', this.wait(g)); return; } this.timer = 0.26;
        const f = this.forward, o = { x: this.pos.x + f.x * 0.6, y: this.pos.y + 4.4, z: this.pos.z + f.z * 0.6 }, G = 30, j = this.spits === 2 ? 0 : 2.4, x = p.pos.x + p.vel.x * 0.3 + g.rng.range(-j, j), z = p.pos.z + p.vel.z * 0.3 + g.rng.range(-j, j), T = clamp(Math.hypot(x - o.x, z - o.z) / 14, 0.55, 1.2);
        g.projectiles.push(new Projectile({ kind: 'brew', owner: 'enemy', pos: o, vel: { x: (x - o.x) / T, y: (this.home.y + 0.3 - o.y) / T + G * T / 2, z: (z - o.z) / T }, gravity: G, radius: 0.34, damage: S.venomDamage, range: 80, tint: 0, source: this, land: (w, at) => { w.emit('brew', { ...at, y: Math.max(at.y, this.home.y + 0.2) }, { r: 1.6, color: '#9fd84a' }); w.zones.push(new Zone('brebaje', { x: at.x, y: this.home.y + 0.04, z: at.z }, 1.7, 3.4, S.venomDamage * 0.7, true)); } })); g.emit('throw', o, { kind: 'veneno' }); return;
      }
      case 'finale': this.brake(dt, 30); return;
    }
  }
  /** Tras una pinza, a veces salta hacia atrás. */
  private leave(g: Game): void { if (this.state === 'pinch' && this.chain < (this.rage ? 2 : 1) && dist2(g.player.pos, this.pos) < C.scorpion.reach + 3.5 && g.rng.chance(this.rage ? 0.8 : 0.6)) { this.chain++; this.struck = false; this.attackId++; this.go('pinchup', C.scorpion.pinchWarn * 0.72); g.emit('aim', this.center); return; } this.chain = 0; if (g.rng.chance(0.45)) { const f = this.forward; this.hopTo = { x: -f.x, z: -f.z }; this.go('hop', 0.34); g.emit('jump', this.pos, { kind: 'enemy' }); } else this.go('rest', 0.35); }
  private wait(g: Game): number { return (this.rage ? 0.26 : 0.46) * g.rng.range(0.8, 1.3); }
}
