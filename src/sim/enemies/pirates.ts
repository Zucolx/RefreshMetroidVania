// Puerto Salitre: piratas ahogados que siguen de fiesta (el mar se los traga si
// los echas por la borda), cañoneros lentos de girar, pirañas y el Pirata
// domatiburones, montado en un Muerdemuelles que no lo soporta.
import { CONFIG as C } from '../../data/config.ts';
import { DECK, OLD } from '../../data/harbor.ts';
import { approach, clamp, dist2, turnTo, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import { surface, type Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { goHome } from './volcano.ts';

type Dir = { x: number; z: number };

/** Pirata ahogado: sablazo doble y salto con el sable por delante. Los que viven en el fondo solo ven a quien bucea. */
export class Pirata extends Enemy {
  private cd: number; private struck = false; private second = false; private walk = 0; private side = 1;
  constructor(g: Game, s: Spawn) { super(g, s, 0.46, 1.95, C.pirata.hp); this.type = 'pirata'; this.cd = g.rng.range(0.2, 0.9); this.aquatic = surface(g.level, this.pos.x, this.pos.z) - this.pos.y > 2.2; if (g.rng.chance(0.5)) this.side = -1; }
  /** Bailando con una jarra: aún no te ha visto. */ get dancing(): boolean { return this.state === 'idle' && !this.aquatic; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 0.9; }
  die(g: Game): void { if (!this.aquatic && surface(g.level, this.pos.x, this.pos.z) > this.pos.y + 0.6) { g.emit('splash', { x: this.pos.x, y: surface(g.level, this.pos.x, this.pos.z), z: this.pos.z }, { a: 0.9, kind: 'mar' }); g.emit('text', { ...this.center, y: 1.6 }, { text: '¡Al agua!', color: '#7fd8ff' }); g.story?.tip('borda'); } super.die(g); }
  think(dt: number, g: Game): void {
    const P = C.pirata, p = g.player, sea = this.aquatic, dx = p.pos.x - this.pos.x, dy = p.pos.y - this.pos.y, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt;
    if (sea) { this.vel.y += C.physics.gravity * 0.62 * dt; if (g.rng.chance(dt * 0.7)) g.emit('bubble', { ...this.center, y: this.pos.y + 1.9 }, { kind: 'suelta' }); }
    switch (this.state) {
      case 'idle': {
        this.walk -= dt; if (this.walk < -2.4) { this.walk = g.rng.range(0.6, 1.8); this.yaw = dist2(this.pos, this.home) > 4 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); } const f = this.forward, v = this.walk > 0 && !this.blocked(g, f.x, f.z) ? 1.7 : 0; this.steer(f.x * v, f.z * v, 14, dt);
        if (!g.story?.busy && this.sees(g)) { this.state = 'chase'; this.cd = Math.max(this.cd, 0.25); g.emit('alert', this.center); g.story?.tip(sea ? 'ahogados' : 'pirata'); for (const e of g.enemies) if (e !== this && !e.dead && e instanceof Pirata && e.aquatic === sea && dist2(e.pos, this.pos) < 11) e.onHurt(g); } return;
      }
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > P.leash * this.chaseMult || d > P.leash * this.chaseMult) || sea !== p.diving) { this.state = 'return'; g.releaseToken(this); return; }
        this.face(p.pos.x, p.pos.z, 9, dt); const v = P.speed * (sea ? 0.62 : 1), wet = !sea && surface(g.level, p.pos.x, p.pos.z) > p.pos.y - 0.3;
        // A quien está en el agua, ni acercarse: los muertos no nadan.
        const k = wet ? (d < 5 ? -0.6 : 0) : d > 1.9 ? 1 : 0, x = dx / d * k + dz / d * this.side * (d < 5 ? 0.35 : 0), z = dz / d * k - dx / d * this.side * (d < 5 ? 0.35 : 0), b = k ? this.blocked(g, x, z, 3) : null;
        if (b === 'wall' && this.onGround) this.vel.y = sea ? 13 : 17; if (b === 'ledge' && !sea) { this.brake(dt, 40); this.side *= g.rng.chance(dt * 2) ? -1 : 1; } else this.steer(x * v, z * v, 32, dt);
        if (this.cd > 0 || !this.onGround || wet || !g.takeToken(this)) return; this.struck = this.second = false; this.attackId++;
        if (d < P.reach + 0.5 && Math.abs(dy) < 1.8) { this.state = 'windup'; this.timer = P.windup; this.parryT = P.windup + 0.12; g.emit('aim', this.center); } else if (d < (sea ? 13 : 9) && d > 3 && Math.abs(dy) < (sea ? 9 : 3)) { this.state = 'crouch'; this.timer = sea ? 0.42 : 0.34; g.emit('aim', this.center); } else { this.cd = 0.2; g.releaseToken(this); } return;
      }
      case 'windup': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 11, dt); if (this.timer <= 0) { this.state = 'slash'; this.timer = 0.22; this.struck = false; const f = this.forward; this.vel.x = f.x * 7.5; this.vel.z = f.z * 7.5; g.emit('swing', this.center, { kind: 'sable' }); } return;
      case 'slash': this.brake(dt, 24); if (!this.struck) this.struck = this.strike(g, P.reach, P.damage); if (this.timer <= 0) { if (!this.second && g.rng.chance(0.6) && d < P.reach + 1.6) { this.second = true; this.state = 'windup'; this.timer = P.windup * 0.62; this.parryT = this.timer + 0.12; g.emit('aim', this.center); } else { this.state = 'recover'; this.timer = 0.34; g.releaseToken(this); } } return;
      case 'crouch': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 12, dt); if (this.timer <= 0) {
        this.state = 'leap'; this.onGround = false; this.struck = false; this.parryT = 0.9; g.emit('jump', this.pos, { kind: 'enemy' }); const G = C.physics.gravity * (sea ? 0.38 : 1), T = sea ? 0.8 : 0.52, far = Math.min(1, P.leapRange / d), tx = (dx + p.vel.x * 0.25) * far, tz = (dz + p.vel.z * 0.25) * far; this.vel = { x: tx / T, y: (sea ? clamp(dy, -3, 7) : clamp(dy, -2, 2)) / T + G * T / 2, z: tz / T };
      } return;
      case 'leap': if (!this.struck && !p.dead && d < P.reach && Math.abs(dy) < 1.9) this.struck = p.hurt(P.leapDamage, this.center, g, { attacker: this }) !== 'ignored'; if (this.onGround && this.timer < -0.12 || this.timer < -1.8) { this.state = 'recover'; this.timer = 0.42; this.parryT = 0; g.releaseToken(this); g.emit('step', this.pos, { a: 1 }); } return;
      case 'recover': this.brake(dt, 30); if (this.timer <= 0) { this.state = 'chase'; this.cd = P.cooldown * g.rng.range(0.7, 1.25); if (g.rng.chance(0.4)) this.side *= -1; } return;
      case 'return': if (goHome(this, g, dt, P.speed * (sea ? 0.6 : 0.8), 12)) this.state = 'idle'; else if (this.sees(g) && dist2(this.pos, this.home) < 12) this.state = 'chase'; return;
      default: this.state = 'chase';
    }
  }
  private sees(g: Game): boolean { return g.player.diving === this.aquatic && this.seesPlayer(g, C.pirata.range * (this.aquatic ? 1.25 : 1)); }
}

/** Cañonero: empuja su cañón y tarda en girarlo. De frente lo tapa el hierro; por detrás le duele el doble. */
export class Canonero extends Enemy {
  private cd: number; /** 1 recién disparado … 0. */ recoil = 0; private clonk = 0; private way = 1;
  constructor(g: Game, s: Spawn) { super(g, s, 0.8, 1.8, C.canonero.hp); this.type = 'canonero'; this.knockMult = 0.25; this.cd = g.rng.range(0.6, 1.8); }
  get heavy(): boolean { return true; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'push'; g.emit('alert', this.center); } }
  takeDamage(d: number, dir: Dir, k: number, g: Game, o: DamageOpts): void {
    const f = this.forward, m = dir.x * f.x + dir.z * f.z; let mult = 1; if (Math.hypot(dir.x, dir.z) > 0.3) { if (m > 0.45) { mult = C.canonero.backMult; g.story?.tip('canonero2'); } else if (m < -0.5 && o.melee) { mult = 0.55; if (this.clonk <= 0) { this.clonk = 0.4; g.emit('clonk', this.center, { text: '¡Clonc!' }); } } } super.takeDamage(d * mult, dir, k, g, o);
  }
  die(g: Game): void { if (surface(g.level, this.pos.x, this.pos.z) > this.pos.y + 0.6) g.emit('splash', { x: this.pos.x, y: surface(g.level, this.pos.x, this.pos.z), z: this.pos.z }, { a: 1, kind: 'mar' }); super.die(g); }
  think(dt: number, g: Game): void {
    const S = C.canonero, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, off = wrap(yawOf(dx, dz) - this.yaw); this.timer -= dt; this.cd -= dt; this.clonk -= dt; this.recoil = Math.max(0, this.recoil - dt * 2.4);
    const sees = !p.diving && this.seesPlayer(g, S.range);
    if (this.state === 'idle') { this.brake(dt, 20); if (sees && !g.story?.busy) { this.state = 'push'; g.emit('alert', this.center); g.story?.tip('canonero'); } return; }
    if (this.state === 'aim') { this.brake(dt, 40); this.yaw = turnTo(this.yaw, yawOf(dx, dz), S.turn * 0.45 * dt); if (g.rng.chance(dt * 26)) g.emit('spark', { x: this.pos.x - Math.sin(this.yaw) * 0.1, y: this.pos.y + 1.35, z: this.pos.z - Math.cos(this.yaw) * 0.1 }, { a: 0 }); if (this.timer <= 0) this.fire(g, d); return; }
    if (p.dead || !this.spawn.arena && d > S.range * 1.7) { this.state = 'idle'; g.releaseToken(this); return; }
    // Girar un cañón cuesta: es el momento de rodearlo.
    this.state = Math.abs(off) > 0.5 ? 'turn' : 'push'; this.yaw = turnTo(this.yaw, yawOf(dx, dz), S.turn * dt);
    const f = this.forward; if (this.state === 'turn') { this.brake(dt, 30); return; } const want = d > 13 ? 1 : d < 5 ? -0.8 : 0; const b = want && this.blocked(g, f.x * Math.sign(want), f.z * Math.sign(want), 1.6); this.steer(b ? 0 : f.x * S.speed * want, b ? 0 : f.z * S.speed * want, 12, dt); void this.way;
    if (this.cd <= 0 && sees && Math.abs(off) < 0.22 && g.takeToken(this)) { this.state = 'aim'; this.timer = S.aim; this.attackId++; g.emit('aim', this.center); }
  }
  private fire(g: Game, d: number): void {
    const S = C.canonero, p = g.player, f = this.forward, o = { x: this.pos.x + f.x * 1.5, y: this.pos.y + 1.05, z: this.pos.z + f.z * 1.5 }, G = 24, k = C.enemies.shotSpeed, T = clamp(d / S.ballSpeed, 0.3, 1.4), far = clamp(d, 4, S.range), lead = 0.55 * T / k, tx = this.pos.x + f.x * far + p.vel.x * lead, tz = this.pos.z + f.z * far + p.vel.z * lead;
    g.projectiles.push(new Projectile({ kind: 'bala', owner: 'enemy', pos: o, vel: { x: (tx - o.x) / T, y: (p.pos.y + 0.7 - o.y) / T + G * T / 2, z: (tz - o.z) / T }, gravity: G, radius: 0.34, damage: S.ballDamage, range: 60, source: this }));
    g.emit('blast', o, { r: 1.5, kind: 'canon' }); this.recoil = 1; this.vel.x = -f.x * 5; this.vel.z = -f.z * 5; this.state = 'push'; this.cd = S.cooldown * g.rng.range(0.85, 1.2); g.releaseToken(this);
  }
}

/** Piraña: acecha bajo la superficie, burbujea y salta a morder. Si buceas, te persigue. */
export class Pirana extends Enemy {
  private cd: number; private to: V3 = { x: 0, y: 0, z: 0 }; private touched = false; private dry = 0; private fly = 0; /** Llamada por el capitán: un salto y se va. */ once = false;
  constructor(g: Game, s: Spawn) { super(g, s, 0.38, 0.6, C.pirana.hp); this.type = 'pirana'; this.flying = this.aquatic = true; this.state = 'lurk'; this.cd = g.rng.range(0, 1.2); }
  get concealed(): boolean { return !this.deepFight && (this.state === 'lurk' || this.state === 'mark'); } private deepFight = false;
  get center(): V3 { return { x: this.pos.x, y: this.pos.y + 0.25, z: this.pos.z }; }
  /** Las del capitán salen aquí y caen allá. */
  call(from: V3, to: V3, warn: number): void { this.once = true; this.pos = { ...from }; this.to = to; this.state = 'mark'; this.timer = warn; }
  think(dt: number, g: Game): void {
    const S = C.pirana, p = g.player, w = surface(g.level, this.pos.x, this.pos.z), dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt; this.deepFight = p.diving;
    if (this.state === 'leap') {
      this.fly += dt; this.vel.y -= S.gravity * dt; if (this.speed > 0.5) this.yaw = yawOf(this.vel.x, this.vel.z);
      if (!this.touched && !p.dead && this.touchesSphere(p.center, 0.55)) this.touched = p.hurt(S.damage, this.center, g, { attacker: this }) !== 'ignored';
      if (this.vel.y < 0 && this.pos.y < 0.05 && w > -90 && this.pos.y < w) { g.emit('splash', { x: this.pos.x, y: w, z: this.pos.z }, { a: 0.35, kind: 'mar' }); if (this.once) { this.dead = this.lost = true; return; } this.state = 'lurk'; this.cd = S.cooldown * g.rng.range(0.7, 1.3); return; }
      const h = g.physics.ground(this.pos.x, this.pos.y + 0.5, this.pos.z, 0.7); if (this.vel.y < 0 && h && !this.once) { this.state = 'flop'; this.dry = 0; this.pos.y = h.y + 0.1; } if (this.fly > 4) this.dead = this.lost = true; return;
    }
    // En seco, aletea hasta que se le pasa la vida.
    if (this.state === 'flop') { this.vel = { x: 0, y: 0, z: 0 }; this.dry += dt; if (this.dry > 2.6) this.die(g); return; }
    if (this.state === 'mark') { this.vel = { x: 0, y: 0, z: 0 }; if (this.timer <= 0) this.leap(g, this.to); return; }
    if (p.diving && !p.dead && d < S.range) { const dy = p.center.y - this.pos.y, l = Math.hypot(d, dy) || 1, bite = l < 1.1, v = this.cd > 0 ? -0.7 : 1; this.state = 'swim'; for (const [a, q] of [['x', dx], ['y', dy], ['z', dz]] as const) this.vel[a] = approach(this.vel[a], q / l * S.swim * v, 24 * dt); if (this.pos.y > w - 0.5) this.vel.y = Math.min(this.vel.y, -1); this.yaw = turnTo(this.yaw, yawOf(dx, dz), 9 * dt); if (bite && this.cd <= 0) { p.hurt(S.damage, this.center, g, { attacker: this }); this.cd = 1.1; } return; }
    this.state = 'lurk'; const T = g.time * 0.7 + this.id, x = this.home.x + Math.sin(T) * 3.4, z = this.home.z + Math.cos(T * 0.8) * 3.4, prey = !p.dead && !p.cart && d < S.leap && (p.swim !== null || p.tread !== null || p.pos.y < 4.4 && p.pos.y > -0.5), off = prey ? [2.6, 4, 5.4].find((q) => g.level.height(p.pos.x - dx / d * q, p.pos.z - dz / d * q) < -1.7) ?? 0 : 0, gx = prey ? p.pos.x - dx / d * off : x, gz = prey ? p.pos.z - dz / d * off : z;
    // Solo nada por donde hay agua de sobra.
    const wet = g.level.height(gx, gz) < -1.6, l = Math.hypot(gx - this.pos.x, gz - this.pos.z) || 1, v = wet ? Math.min(l * 2.4, prey ? 9 : 2.4) : 0; this.vel.x = approach(this.vel.x, (gx - this.pos.x) / l * v, 20 * dt); this.vel.z = approach(this.vel.z, (gz - this.pos.z) / l * v, 20 * dt); this.vel.y = (-1.1 - this.pos.y) * 3; if (g.level.height(this.pos.x + this.vel.x * 0.25, this.pos.z + this.vel.z * 0.25) > -1.2) this.vel.x = this.vel.z = 0; if (this.speed > 0.4) this.yaw = turnTo(this.yaw, yawOf(this.vel.x, this.vel.z), 8 * dt);
    if (prey && this.cd <= 0 && d < 6.6 && !g.story?.busy) { this.state = 'mark'; this.timer = S.warn; this.to = { x: p.pos.x + p.vel.x * 0.3 + dx / d * 3, y: 0, z: p.pos.z + p.vel.z * 0.3 + dz / d * 3 }; g.emit('bubble', { x: this.pos.x, y: w, z: this.pos.z }, { kind: 'aviso' }); g.story?.tip('pirana'); }
  }
  private leap(g: Game, to: V3): void { const S = C.pirana, p = g.player, top = Math.max(p.pos.y, 0) + 1.5, vy = Math.sqrt(2 * S.gravity * (top - this.pos.y)), T = 2 * vy / S.gravity; this.vel = { x: (to.x - this.pos.x) / T, y: vy, z: (to.z - this.pos.z) / T }; this.state = 'leap'; this.touched = false; this.fly = 0; this.attackId++; g.emit('splash', { x: this.pos.x, y: 0, z: this.pos.z }, { a: 0.3, kind: 'mar' }); g.emit('bite', this.center, { kind: 'pirana' }); }
}

type SharkState = 'sleep' | 'emerge' | 'swim' | 'command' | 'summon' | 'leap' | 'hop' | 'rifle' | 'ready' | 'charge' | 'stunned' | 'slide' | 'hunt' | 'roar' | 'finale';
const CYCLE = ['leap', 'piranhas', 'rifle', 'charge'] as const, FURY = ['leap', 'charge', 'piranhas', 'rifle', 'charge', 'leap', 'piranhas', 'charge'] as const; type Plan = (typeof CYCLE)[number];
/** Medio ancho y medio largo del muelle, y cuánta agua se deja alrededor. */
const HX = OLD.w / 2, HZ = OLD.d / 2, OUT = 4.6;
interface Arc { from: V3; to: V3; h: number; t: number; T: number; spat: boolean }
/** El capitán por su cuenta, en el final. */
export interface Loose { pos: V3; vel: V3; yaw: number; spin: number; pose: 'fly' | 'down' | 'up' | 'aim' | 'eaten'; t: number }

/**
 * Pirata domatiburones. Bajo el agua se le ve pero no se le alcanza: ronda el
 * muelle y prepara el siguiente ataque. Se le pega cuando sube a las tablas, y
 * más aún si estrella a Muerdemuelles contra un noray.
 */
export class SharkPirate extends Enemy {
  readonly boss = 'Pirata domatiburones';
  private step = 0; private next: Plan = 'leap'; private arc: Arc | null = null; private shots = 0; private wave: { t: number; done: boolean }[] = []; private waveT = 0; private way: Dir = { x: 0, z: 1 }; private hit = false; private goal: V3 = { x: 0, y: 0, z: 0 }; private roared = false; private mutter = 3;
  /** Adónde apunta el fusil, si apunta. */ aim: V3 | null = null; /** El tiburón, harto: dentellada hacia atrás (s). */ annoy = 0;
  /** Cuánto cabecea (− arriba). */ tilt = 0; /** Mandíbula (0…1). */ jaw = 0; capt: Loose | null = null; /** Fase del final y segundos que lleva. */ ending: { phase: 'buck' | 'thrown' | 'jaws' | 'gone' | 'done'; t: number } | null = null;
  constructor(g: Game, s: Spawn) { super(g, s, 1.7, 2.3, C.tiburon.hp); this.type = 'tiburon'; this.flying = this.aquatic = true; this.knockMult = 0; this.state = 'sleep'; this.timer = 1.2; this.home = { x: OLD.x, y: DECK, z: OLD.z }; this.pos = { x: OLD.x - HX - OUT, y: -7, z: OLD.z }; }
  get heavy(): boolean { return true; }
  /** Sumergido: ni se le apunta ni se le pega. */
  get concealed(): boolean { return this.pos.y < -0.9 && this.state !== 'finale'; }
  get center(): V3 { return { x: this.pos.x, y: this.pos.y + 1.1, z: this.pos.z }; }
  /** Lo que está preparando mientras nada (para el dibujo). */ get plan(): Plan | null { return this.state === 'swim' ? this.next : null; }
  get note(): { text: string; color: string } | null {
    if (this.state === 'stunned') return { text: '¡Contra el noray! Es el momento', color: '#ffe27a' }; if (this.state === 'ready') return { text: 'Va a embestir. Ponte delante de un noray… y quítate', color: '#ff8a7a' };
    if (this.state === 'rifle') return { text: 'Carga el fusil: acércate o muévete de lado', color: '#c8f0ff' }; if (this.state === 'summon') return { text: 'Las burbujas rojas avisan de cada piraña', color: '#ff8a7a' }; if (this.concealed) return { text: 'Bajo el agua no se le alcanza. Mira adónde va', color: '#7fd8ff' }; return null;
  }
  private go(s: SharkState, t: number): void { this.state = s; this.timer = t; }
  private say(text: string, t = 1.8): void { this.speech = { text, t }; }
  private rel(p: V3): Dir { return { x: p.x - OLD.x, z: p.z - OLD.z }; }
  onParried(g: Game): void { super.onParried(g); this.stun = 0; if (this.state === 'ready' || this.state === 'charge') this.crash(g, 1.5, '¡Embestida parada!'); }
  takeDamage(d: number, dir: Dir, _k: number, g: Game, o: DamageOpts): void { if (this.concealed || this.state === 'sleep' || this.state === 'finale') return; super.takeDamage(d * (this.state === 'stunned' ? C.tiburon.openMult : 1), dir, 0, g, { source: o.source }); }
  /** No muere él: se le acaba la paciencia al tiburón. */
  die(g: Game): void { if (this.lost || this.ending?.phase === 'done') { super.die(g); return; } if (this.state === 'finale') return; this.hp = 1; this.flash = this.parryT = 0; this.aim = null; this.arc = null; for (const e of g.enemies) if (e instanceof Pirana && e.once) e.dead = e.lost = true; this.go('finale', 99); this.ending = { phase: 'buck', t: 0 }; g.hitstop = Math.max(g.hitstop, 0.2); if (g.story) g.story.sharkEnds(this); }
  update(dt: number, g: Game): void {
    this.stun = this.iceT = this.charmT = this.slowT = 0; if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null; if (this.state === 'finale') { this.t += dt; this.flash = Math.max(0, this.flash - dt); if (!g.story && this.finale(dt, g)) super.die(g); return; }
    const at = { ...this.pos }; super.update(dt, g); if (this.dead) return; this.pos = at; const was = { ...this.pos }; this.act(dt, g); this.vel = { x: (this.pos.x - was.x) / dt, y: 0, z: (this.pos.z - was.z) / dt };
    const open = this.state === 'ready' || this.state === 'charge' ? 0.7 + Math.sin(this.t * 14) * 0.25 : this.state === 'hunt' ? 0.8 : this.annoy > 0 ? Math.abs(Math.sin(this.annoy * 18)) * 0.7 : 0.08; this.jaw += (open - this.jaw) * Math.min(1, dt * 14);
  }
  think(): void {}
  /** Lleva el cuerpo a un punto del agua a esta velocidad. Devuelve lo que falta. */
  private swimTo(x: number, z: number, y: number, v: number, dt: number): number { const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), under = Math.abs(this.pos.x - OLD.x) < HX + 2.4 && Math.abs(this.pos.z - OLD.z) < HZ + 2.4; if (d > 0.5) { this.yaw = turnTo(this.yaw, yawOf(dx, dz), 5 * dt); const s = Math.min(d, v * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; } this.pos.y += ((under ? Math.min(y, -2.9) : y) - this.pos.y) * Math.min(1, dt * 4.5); return d; }
  /** Punto del agua por el que una recta desde el jugador sale del muelle. */
  private rim(p: V3, a: number, far = OUT): V3 { const r = this.rel(p), x = Math.sin(a), z = Math.cos(a), hx = HX + far, hz = HZ + far, kx = x > 0.001 ? (hx - r.x) / x : x < -0.001 ? (-hx - r.x) / x : 99, kz = z > 0.001 ? (hz - r.z) / z : z < -0.001 ? (-hz - r.z) / z : 99, k = Math.max(0, Math.min(kx, kz)); return { x: OLD.x + clamp(r.x + x * k, -hx, hx), y: 0, z: OLD.z + clamp(r.z + z * k, -hz, hz) }; }
  /** Elige el siguiente ataque y desde dónde saldrá. */
  private dive(g: Game, rest: number): void {
    const p = g.player, list = this.rage ? FURY : CYCLE; this.next = list[this.step++ % list.length]; this.aim = null; this.arc = null; this.tilt = 0; this.go('swim', rest * (this.rage ? 0.45 : 0.6)); this.hit = false; const r = this.rel(p.pos);
    if (this.next === 'leap') this.goal = this.rim(p.pos, g.rng.range(-0.7, 0.7) + (r.x > 0 ? -Math.PI / 2 : Math.PI / 2)); else if (this.next === 'piranhas') this.goal = { x: OLD.x + (HX + 2.6) * (r.x > 0 ? 1 : -1), y: 0, z: OLD.z + clamp(r.z, -HZ + 3, HZ - 3) }; else this.goal = { x: OLD.x + clamp(r.x * 0.5, -5, 5), y: 0, z: OLD.z + (HZ + OUT) * (r.z > 0 ? -1 : 1) };
  }
  private act(dt: number, g: Game): void {
    const S = C.tiburon, p = g.player, hot = this.rage ? S.rageMult : 1, st = this.state as SharkState; this.timer -= dt; this.annoy = Math.max(0, this.annoy - dt); this.mutter -= dt;
    if (this.mutter <= 0) { this.mutter = g.rng.range(4, 8); this.annoy = 0.6; if (!this.concealed) { g.emit('bite', this.center, { kind: 'tiburon' }); if (!this.speech && g.rng.chance(0.55)) this.say(g.rng.chance(0.5) ? '¡Quieto, sardina!' : '¡Que mires al frente!', 1.4); } }
    // Con el jugador en el agua, se acabaron los planes: va a por él.
    const bathing = !p.dead && (p.swim !== null || p.tread !== null || p.diving); if (bathing && (st === 'swim' || st === 'summon') && st !== 'summon') { this.go('hunt', 6); this.hit = false; }
    switch (st) {
      case 'sleep': if (this.timer <= 0) { this.go('emerge', 1.5); g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); g.emit('howl', { ...this.pos, y: 1 }, { kind: 'tiburon', text: '¡AL ABORDAJE!' }); this.say('¡Una rata de tierra en MI muelle!', 2.2); g.story?.tip('tiburon'); } return;
      case 'emerge': this.yaw = turnTo(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 4 * dt); this.pos.y += (0.3 - this.pos.y) * Math.min(1, dt * 4); if (this.timer <= 0) this.dive(g, 0.7); return;
      case 'roar': this.pos.y += (0.4 - this.pos.y) * Math.min(1, dt * 5); this.yaw = turnTo(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 6 * dt); this.annoy = 0.3; if (this.timer <= 0) this.dive(g, 0.4); return;
      case 'swim': {
        if (!this.roared && this.hp < this.maxHp / 2) { this.roared = this.rage = true; this.step = 0; this.go('roar', 1.5); this.say('¡Muerdemuelles! ¡DESAYUNO!', 1.6); g.emit('howl', { ...this.pos, y: 1 }, { kind: 'tiburon', text: '¡Está furioso!' }); g.emit('quake', { ...this.pos, y: 0 }, { r: 6 }); return; }
        const left = this.swimTo(this.goal.x, this.goal.z, this.next === 'leap' && this.timer < 0.5 ? -4.2 : -1.35, S.swim * hot, dt); if (left < 3 && this.timer < 0.6) this.yaw = turnTo(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 9 * dt); if (this.timer <= 0 && left < 0.8) this.launch(g); return;
      }
      case 'hunt': {
        if (!bathing) { this.dive(g, 0.6); return; } const y = p.diving ? p.pos.y : -0.75, d = this.swimTo(p.pos.x, p.pos.z, y, S.hunt * hot, dt); if (d < 2.3 && Math.abs(p.pos.y - this.pos.y) < 3 && !this.hit) { this.hit = true; g.emit('bite', this.center, { kind: 'tiburon' }); if (p.hurt(S.bite, this.center, g, { attacker: this }) !== 'ignored') { let r = this.rel(p.pos); if (Math.abs(r.x) < HX + 2 && Math.abs(r.z) < HZ + 2) { /* bajo las tablas: lo saca antes por el lado más cercano */ if (HX - Math.abs(r.x) < HZ - Math.abs(r.z)) p.pos.x = OLD.x + (HX + 2) * (Math.sign(r.x) || 1); else p.pos.z = OLD.z + (HZ + 2) * (Math.sign(r.z) || 1); r = this.rel(p.pos); } const tx = clamp(r.x, -HX + 3, HX - 3), tz = clamp(r.z, -HZ + 3, HZ - 3), vy = 27, T = (vy + Math.sqrt(Math.max(1, vy * vy - 2 * C.physics.gravity * (DECK - p.pos.y)))) / C.physics.gravity; /* siempre cae sobre las tablas */ p.toss({ x: (tx - r.x) / T, y: vy, z: (tz - r.z) / T }); g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); g.story?.tip('bocado'); } this.dive(g, 1.1); return; } if (this.timer <= 0) this.dive(g, 0.6); return;
      }
      case 'command': this.pos.y += (0.15 - this.pos.y) * Math.min(1, dt * 7); this.yaw = turnTo(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 7 * dt); if (this.timer <= 0) { this.go('summon', S.window); const n = this.rage ? 7 : 4; this.wave = Array.from({ length: n }, (_, i) => ({ t: 0.15 + (i + g.rng.next() * 0.7) * (S.window - 1.1) / n, done: false })); this.waveT = 0; g.emit('splash', { ...this.pos, y: 0 }, { a: 0.7, kind: 'mar' }); } return;
      case 'summon': {
        this.waveT += dt; this.swimTo(OLD.x + Math.sin(this.t * 0.9) * (HX + OUT), OLD.z + Math.cos(this.t * 0.9) * (HZ + OUT), -1.35, S.swim * 0.8, dt);
        for (const w of this.wave) if (!w.done && this.waveT >= w.t) { w.done = true; const a = g.rng.range(-Math.PI, Math.PI), q = g.rng.range(3.4, 5.4), at = { x: p.pos.x + p.vel.x * 0.5, z: p.pos.z + p.vel.z * 0.5 }, from = { x: at.x + Math.sin(a) * q, y: -1, z: at.z + Math.cos(a) * q }, to = { x: at.x - Math.sin(a) * q * 1.5, y: 0, z: at.z - Math.cos(a) * q * 1.5 }, e = g.spawn({ type: 'pirana', x: from.x, z: from.z, y: -1, summoned: true, arena: this.spawn.arena }) as Pirana; e.call(from, to, S.piranhaWarn / hot); g.emit('bubble', { x: from.x, y: DECK, z: from.z }, { kind: 'muelle', a: S.piranhaWarn / hot }); }
        if (this.timer <= 0) this.dive(g, 0.5); return;
      }
      case 'leap': case 'hop': case 'slide': this.fly(dt, g); return;
      case 'rifle': {
        this.pos.y = DECK; this.yaw = turnTo(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 7 * dt); if (this.timer > 0) { if (this.timer > 0.16 || !this.aim) this.aim = { ...p.center }; return; }
        if (this.shots-- > 0) { const f = this.forward, o = { x: this.pos.x + f.x * 1.5, y: this.pos.y + 2.5, z: this.pos.z + f.z * 1.5 }, a = this.aim ?? p.center, d = { x: a.x - o.x, y: a.y - o.y, z: a.z - o.z }, l = Math.hypot(d.x, d.y, d.z) || 1, v = S.shot; g.projectiles.push(new Projectile({ kind: 'tiro', owner: 'enemy', pos: o, vel: { x: d.x / l * v, y: d.y / l * v, z: d.z / l * v }, radius: 0.2, damage: S.rifle, range: 60, source: this })); g.emit('blast', o, { r: 0.8, kind: 'fusil' }); this.timer = S.reload / hot; this.aim = null; return; }
        this.arc = { from: { ...this.pos }, to: { x: this.pos.x, y: -1.6, z: OLD.z + (HZ + OUT + 1) * Math.sign(this.pos.z - OLD.z || 1) }, h: 1.2, t: 0, T: 0.6, spat: true }; this.go('slide', 1); return;
      }
      case 'ready': this.pos.y = DECK; this.yaw = turnTo(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 5 * dt); if (this.timer < 0.3) this.parryT = Math.max(this.parryT, this.timer + 0.14); if (this.timer <= 0) { this.way = this.forward; this.hit = false; this.attackId++; this.go('charge', 3); g.emit('dash', this.center, { kind: 'enemy' }); } return;
      case 'charge': {
        const v = S.charge * hot, r0 = this.rel(this.pos); this.pos.x += this.way.x * v * dt; this.pos.z += this.way.z * v * dt; const r = this.rel(this.pos), inside = Math.abs(r.x) < HX + 0.6 && Math.abs(r.z) < HZ + 0.6; if (inside) this.pos.y = DECK; else { this.pos.y -= (4 + (3 - this.timer) * 7) * dt; }
        this.parryT = Math.max(this.parryT, 0.1); if (inside) for (const [x, z] of OLD.posts) { const q = Math.hypot(r.x + this.way.x * 1.9 - x, r.z + this.way.z * 1.9 - z), q0 = Math.hypot(r0.x + this.way.x * 1.9 - x, r0.z + this.way.z * 1.9 - z); if (Math.min(q, q0) < 1.25) { this.crash(g, S.stunned, '¡Contra el noray!'); return; } }
        this.touch(g, S.chargeDamage); if (this.pos.y < -0.4 || this.timer <= 0) { g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); this.dive(g, 0.7); } return;
      }
      case 'stunned': this.pos.y = DECK; if (this.timer <= 0) { this.arc = { from: { ...this.pos }, to: this.rim(this.pos, yawOf(this.rel(this.pos).x, this.rel(this.pos).z * 0.4) , OUT + 1), h: 2.4, t: 0, T: 0.75, spat: true }; this.arc.to.y = -1.6; this.go('slide', 1); } return;
      default: this.dive(g, 0.6);
    }
  }
  private crash(g: Game, t: number, text: string): void { this.go('stunned', t); this.tilt = 0; g.releaseToken(this); g.emit('slam', { ...this.center, x: this.pos.x + this.way.x * 2 }, { r: 2.6, kind: 'muro' }); g.emit('text', { ...this.center, y: this.pos.y + 3.6 }, { text, color: '#ffe27a' }); g.hitstop = Math.max(g.hitstop, 0.09); this.say('¡Que mires por dónde vas!', 1.6); g.story?.tip('noray'); }
  /** Muerde a lo largo de todo el cuerpo. */
  private touch(g: Game, dmg: number): void { const p = g.player; if (this.hit || p.dead) return; const f = this.forward, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, u = clamp(dx * f.x + dz * f.z, -2.4, 2.6); if (Math.hypot(dx - f.x * u, dz - f.z * u) < 1.15 + p.radius && p.pos.y < this.pos.y + 1.7 && p.pos.y + p.height > this.pos.y + 0.1) { const r = p.hurt(dmg, this.center, g, { attacker: this }); if (r === 'blocked' && this.state === 'charge') { this.crash(g, 1.3, '¡Embestida parada!'); return; } if (r !== 'ignored') this.hit = true; } }
  /** Sale del agua con lo que llevaba preparado. */
  private launch(g: Game): void {
    const S = C.tiburon, p = g.player, hot = this.rage ? S.rageMult : 1; this.attackId++; this.hit = false; g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' });
    if (this.next === 'piranhas') { this.go('command', 0.75); this.say('¡A comer, preciosas!', 1.8); g.emit('bell', { ...this.pos, y: 2 }, { a: 2 }); return; }
    if (this.next === 'leap') { const a = yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), to = this.rim(p.pos, a); to.y = -1.6; this.yaw = a; const L = Math.hypot(to.x - this.pos.x, to.z - this.pos.z); this.arc = { from: { ...this.pos, y: -1.4 }, to, h: S.leap, t: 0, T: clamp(L / 21, 1.05, 1.8) / Math.sqrt(hot), spat: false }; this.go('leap', 3); g.emit('dash', { ...this.pos, y: 1 }, { kind: 'enemy' }); return; }
    const end = { x: this.pos.x, y: DECK, z: OLD.z + (HZ - 3.2) * Math.sign(this.pos.z - OLD.z || 1) }; this.arc = { from: { ...this.pos, y: -1.2 }, to: end, h: 3.2, t: 0, T: 0.62, spat: true }; this.yaw = yawOf(end.x - this.pos.x, end.z - this.pos.z); this.go('hop', 2);
  }
  /** Vuela por su parábola: salto de lado a lado, subida al muelle o vuelta al agua. */
  private fly(dt: number, g: Game): void {
    const S = C.tiburon, A = this.arc, p = g.player; if (!A) { this.dive(g, 0.5); return; } A.t += dt; const u = Math.min(1, A.t / A.T), y = A.from.y + (A.to.y - A.from.y) * u + Math.sin(u * Math.PI) * A.h, was = this.pos.y; this.pos = { x: A.from.x + (A.to.x - A.from.x) * u, y, z: A.from.z + (A.to.z - A.from.z) * u }; const run = Math.hypot(A.to.x - A.from.x, A.to.z - A.from.z) / A.T * dt || 0.01; this.tilt += (clamp(-Math.atan2(this.pos.y - was, run), -1.1, 1.1) - this.tilt) * Math.min(1, dt * 12); if (this.state !== 'slide') this.yaw = turnTo(this.yaw, yawOf(A.to.x - A.from.x, A.to.z - A.from.z), 8 * dt);
    if (this.state === 'leap') { this.touch(g, S.contact); if (!A.spat && u > 0.4) { A.spat = true; const n = this.rage ? 3 : 2; for (let i = 0; i < n; i++) { const o = { ...this.center }, G = 20, T = 0.62 * C.enemies.shotSpeed, j = i ? g.rng.range(-3.4, 3.4) : 0, k = i ? g.rng.range(-3.4, 3.4) : 0, t = { x: p.pos.x + p.vel.x * 0.35 + j, y: p.pos.y + 0.5, z: p.pos.z + p.vel.z * 0.35 + k }; g.projectiles.push(new Projectile({ kind: 'ancla', owner: 'enemy', pos: o, vel: { x: (t.x - o.x) / T, y: (t.y - o.y) / T + G * T / 2, z: (t.z - o.z) / T }, gravity: G, radius: 0.46, damage: S.anchor, range: 60, source: this })); } g.emit('throw', this.center, { kind: 'ancla' }); this.annoy = 0.5; } }
    if (u < 1) return; this.tilt = 0;
    if (this.state === 'hop') { this.pos.y = DECK; g.emit('slam', this.pos, { r: 2.6, kind: 'suelo' }); if (this.next === 'rifle') { this.go('rifle', S.aim); this.shots = this.rage ? 5 : 3; this.say('¡Sonríe!', 1); } else this.go('ready', S.warn / (this.rage ? S.rageMult : 1)); g.emit('aim', { ...this.center, y: this.pos.y + 3 }); return; }
    g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); this.dive(g, this.state === 'leap' ? 0.7 : 0.6);
  }

  /** El final, a cada paso: lo tira, el capitán se levanta muy chulo, apunta… y desaparece de un bocado. Devuelve true al acabar. */
  finale(dt: number, g: Game): boolean {
    const E = this.ending!, p = g.player, s = Math.sign(p.pos.x - OLD.x) || 1; E.t += dt; this.annoy = Math.max(0, this.annoy - dt);
    if (E.phase === 'buck') {
      if (E.t < 0.05) { this.pos = { x: OLD.x + s * -(HX + 3.4), y: -0.1, z: OLD.z + clamp(p.pos.z - OLD.z, -9, 9) }; this.yaw = yawOf(s, 0); this.say('¿Qué haces, sardina? ¡Quieta! ¡QUIETA!', 1.8); g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); }
      this.pos.y = -0.1 + Math.sin(E.t * 26) * 0.3; this.tilt = Math.sin(E.t * 24) * 0.5; this.annoy = 0.4; this.jaw = 0.5 + Math.sin(E.t * 30) * 0.4; if (Math.floor(E.t * 9) !== Math.floor((E.t - dt) * 9)) g.emit('splash', { x: this.pos.x + g.rng.range(-2, 2), y: 0, z: this.pos.z + g.rng.range(-2, 2) }, { a: 0.5, kind: 'mar' });
      if (E.t > 1.7) { E.phase = 'thrown'; E.t = 0; this.tilt = 0; const to = { x: OLD.x + s * -2.4, z: this.pos.z }, T = 0.9; this.capt = { pos: { ...this.pos, y: 2.2 }, vel: { x: (to.x - this.pos.x) / T, y: (DECK - 2.2) / T + 30 * T / 2, z: 0 }, yaw: yawOf(p.pos.x - to.x, p.pos.z - to.z), spin: 0, pose: 'fly', t: 0 }; g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); g.emit('throw', this.center, { kind: 'ancla' }); } return false;
    }
    const c = this.capt!; c.t += dt; this.jaw += (0.08 - this.jaw) * Math.min(1, dt * 6);
    if (c.pose === 'fly') { c.vel.y -= 30 * dt; c.pos.x += c.vel.x * dt; c.pos.y += c.vel.y * dt; c.spin += dt * 10; if (c.vel.y < 0 && c.pos.y <= DECK) { c.pos.y = DECK; c.pose = 'down'; c.t = 0; c.spin = 0; g.emit('slam', c.pos, { r: 1.6, kind: 'suelo' }); } } else if (c.pose === 'down' && c.t > 0.9) { c.pose = 'up'; c.t = 0; } else if (c.pose === 'up' && c.t > 0.8) { c.pose = 'aim'; c.t = 0; this.say('¡Ja! ¡No necesito a esa sardina! ¡Despídete, rata de tierra!', 2.6); }
    if (E.phase === 'thrown') { this.pos.y += (-1.5 - this.pos.y) * Math.min(1, dt * 3); this.pos.x += (OLD.x - s * (HX + 5) - this.pos.x) * Math.min(1, dt * 1.5); if (c.pose === 'aim' && c.t > 2) { E.phase = 'jaws'; E.t = 0; this.speech = null; this.arc = { from: { ...this.pos }, to: { x: c.pos.x + (c.pos.x - this.pos.x) * 1.05 + s * 3, y: -1.6, z: this.pos.z }, h: 4.6, t: 0, T: 1.25, spat: true }; g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); g.emit('howl', { ...this.pos, y: 1 }, { kind: 'tiburon' }); } return false; }
    if (E.phase === 'jaws') { const A = this.arc!, was = this.pos.y; A.t += dt; const u = Math.min(1, A.t / A.T), L = Math.abs(A.to.x - A.from.x) / A.T * dt; this.jaw = u < 0.55 ? 1 : 0; this.pos = { x: A.from.x + (A.to.x - A.from.x) * u, y: A.from.y + (A.to.y - A.from.y) * u + Math.sin(u * Math.PI) * A.h, z: A.from.z }; this.yaw = yawOf(A.to.x - A.from.x, 0); this.tilt += (clamp(-Math.atan2(this.pos.y - was, L), -1.1, 1.1) - this.tilt) * Math.min(1, dt * 12); if (c.pose !== 'eaten' && Math.abs(this.pos.x + this.forward.x * 2.2 - c.pos.x) < 1.3) { c.pose = 'eaten'; g.emit('bite', c.pos, { kind: 'tiburon' }); g.emit('text', { ...c.pos, y: DECK + 2.6 }, { text: '¡ÑAM!', color: '#ff8a6a' }); g.emit('quake', c.pos, { r: 3 }); g.hitstop = Math.max(g.hitstop, 0.12); } if (u >= 1) { E.phase = 'gone'; E.t = 0; this.tilt = 0; g.emit('splash', { ...this.pos, y: 0 }, { a: 1, kind: 'mar' }); } return false; }
    if (E.phase === 'gone') { const f = this.forward; this.pos.x += f.x * 9 * dt; this.pos.z += f.z * 9 * dt; this.pos.y += (-1.35 - this.pos.y) * Math.min(1, dt * 3); if (E.t > 1.9) { E.phase = 'done'; this.hp = 0; return true; } } return E.phase === 'done';
  }
}
