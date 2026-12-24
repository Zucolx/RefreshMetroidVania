// Sunny a por la insignia. Pelea con lo mismo que llevará cuando se una: espada
// pirata, carabina, cañón de mano y su loro. No para quieta: rueda para
// esquivar, salta para recolocarse y, en guardia, devuelve los golpes de
// frente. Se cansa: cada pocos ataques se queda sin aire un momento.
import { CONFIG as C } from '../../data/config.ts';
import { FLOORS, fromShip, onDeck, RING, toShip } from '../../data/galleon.ts';
import { HP } from '../../data/harbor.ts';
import { clamp, dist2, dist3, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { AttackType } from '../kits/kit.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { lead } from './mind.ts';

const SHIP = { x: HP.ship[0], z: HP.ship[1] }, BREAKS = new Set(['bomba', 'canon', 'fuego', 'shockwave', 'quake', 'tierra', 'explosion', 'acido', 'arena', 'bala']);
type Dir = { x: number; z: number };
type Plan = 'combo' | 'cross' | 'thrust' | 'shots' | 'cannon' | 'guard' | 'leap' | 'parrot';
export interface Bird { pos: V3; vel: V3; t: number; hit: boolean }

export class SunnyBoss extends Enemy {
  readonly boss = 'Sunny, el corazón del mar';
  mode: 'espada' | 'carabina' = 'espada'; /** Ataque en curso, para el dibujo. */ atk: { type: AttackType; t: number; dur: number } | null = null; kick = 0; elev = 0; /** Loro en picado. */ bird: Bird | null = null; private birdCd = 6;
  /** Cargando el doble tajo o el cañón (0…1). */ load = 0; /** Rodando (avance 0…1). */ roll: number | null = null; /** Destello del contraataque. */ glint = 0;
  private plan: Plan = 'combo'; private last: Plan = 'guard'; private n = 0; private breath = 0; private cd = 0.5; private guardCd = 3; private rollCd = 1; private side = 1; private struck = false; private way: Dir = { x: 0, z: 1 }; private seen: object | null = null; private lost_ = 0; private said = 0; /** Se ha rendido. */ yielding = false;
  constructor(g: Game, s: Spawn) { super(g, s, 0.4, 1.7, C.sunnyBoss.hp); this.type = 'sunny'; this.knockMult = 0.25; this.state = 'think'; const p = g.player.pos; this.yaw = yawOf(p.x - this.pos.x, p.z - this.pos.z); }
  get heavy(): boolean { return true; }
  get guarding(): boolean { return this.state === 'guard'; }
  get note(): { text: string; color: string } | null {
    if (this.state === 'tired') return { text: 'Sin aire: es el momento', color: '#ffe27a' }; if (this.state === 'guard') return { text: 'En guardia: rodéala o usa una explosión', color: '#ffd84a' }; if (this.state === 'thrustWarn') return { text: '¡Estocada! Apártate a un lado', color: '#ff8a7a' }; if (this.state === 'cannonWarn') return { text: 'Está cargando el cañón', color: '#ff9a5a' }; return this.rage ? { text: 'Va en serio, y el loro también', color: '#ffb070' } : null;
  }
  onParried(g: Game): void { super.onParried(g); this.rest(g, 1.7, '¡Eh! ¡Eso ha dolido!'); this.stun = 0; }
  private rest(g: Game, t: number, say?: string): void { this.state = 'tired'; this.timer = t; this.atk = null; this.load = 0; this.parryT = 0; this.breath = 0; if (say) this.shoutOut(g, say); }
  private shoutOut(g: Game, text: string): void { if (g.time - this.said < 3.5) return; this.said = g.time; this.speech = { text, t: 2.2 }; g.emit('parrot', this.center, { kind: 'habla' }); }
  private act(type: AttackType, dur: number): void { this.atk = { type, t: 0, dur }; }

  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    if (this.yielding || this.dead) return; if (this.roll !== null) { if (this.t - this.glint > 0.5) { this.glint = this.t; g.emit('text', { ...this.center, y: this.center.y + 0.9 }, { text: '¡Esquivado!', color: '#ffe9a8' }); } return; }
    const p = g.player, f = this.forward, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1, front = (f.x * dx + f.z * dz) / d > 0.25;
    if (this.state === 'guard') {
      if (BREAKS.has(o.source) || !front) { this.guardCd = 6; this.rest(g, 1.5, '¡Por la espalda no vale!'); }
      else { g.emit('parry', { x: this.pos.x + f.x * 0.5, y: this.pos.y + 1.2, z: this.pos.z + f.z * 0.5 }, { text: '¡Bloqueado!' }); if (o.melee || d < 3.4) { this.state = 'counter'; this.timer = 0.24; this.struck = false; this.act('sab2', 0.3); this.atk!.t = -0.12; } return; }
    }
    const open = this.state === 'tired'; if (o.stun) o = { ...o, stun: open ? 0 : 0.35 }; super.takeDamage(Math.round(dmg * (open ? C.sunnyBoss.openMult : 1)), dir, knock, g, { ...o, lift: undefined, fling: undefined });
    if (!this.yielding && !this.rage && this.hp > 0 && this.hp < this.maxHp / 2) { this.rage = true; this.birdCd = 0.4; this.speech = { text: '¡Vale! ¡Ahora en serio! ¡Pico, a ellos!', t: 3 }; g.emit('howl', this.center, { kind: 'sunny', text: '♪' }); }
  }
  /** No cae: se rinde. */
  die(g: Game): void { if (this.yielding || !g.story) { super.die(g); return; } this.hp = 1; this.yielding = true; this.speech = null; this.state = 'yield'; this.atk = null; this.load = 0; this.roll = null; this.bird = null; this.flash = this.parryT = 0; this.stun = this.burnT = this.iceT = this.slowT = 0; this.vel = { x: 0, y: 0, z: 0 }; g.releaseToken(this); g.story.sunnyYields(this); }

  update(dt: number, g: Game): void {
    this.kick = Math.max(0, this.kick - dt * 4); this.birdCd -= dt; if (this.bird) this.fly(dt, g); super.update(dt, g); if (this.dead) return;
    // Nunca se sale de la cubierta
    const q = toShip(SHIP, this.pos), x = clamp(q.x, -RING.x, RING.x), z = clamp(q.z, RING.z0, RING.z1); if (x !== q.x || z !== q.z || this.pos.y < FLOORS.deck - 0.6) { const w = fromShip(SHIP, x, z); this.pos.x = w.x; this.pos.z = w.z; if (this.pos.y < FLOORS.deck - 0.6) { this.pos.y = FLOORS.deck + 0.1; this.vel.y = 0; } }
    this.overboard(dt, g);
  }
  /** Quien se cae del barco vuelve por los aires: el loro es muy profesional. */
  private overboard(dt: number, g: Game): void {
    const p = g.player; if (this.yielding || p.dead) return; const off = p.pos.y < FLOORS.deck - 1.6 || !onDeck(SHIP, p.pos, -1.2) && p.onGround && p.pos.y < FLOORS.deck + 2; this.lost_ = off ? this.lost_ + dt : 0; if (this.lost_ < 0.8) return; this.lost_ = 0;
    const m = toShip(SHIP, this.pos), w = fromShip(SHIP, clamp(-m.x, -4, 4), m.z > 4 ? -8 : 11); p.toss({ x: 0, y: -2, z: 0 }); p.pos = { x: w.x, y: FLOORS.deck + 4, z: w.z }; g.snapCamera = true; p.hurt(C.sunnyBoss.overboard, p.pos, g); g.emit('parrot', { ...p.pos, y: p.pos.y + 2.4 }, { kind: 'grito' }); g.emit('text', { ...p.center, y: p.center.y + 1 }, { text: '¡Hombre al agua!', color: '#a8ff9a' }); this.shoutOut(g, '¡No se vale abandonar el barco!');
  }

  think(dt: number, g: Game): void {
    const S = C.sunnyBoss, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, q = this.rage ? 0.8 : 1; this.timer -= dt; this.cd -= dt; this.guardCd -= dt; this.rollCd -= dt; if (this.atk) this.atk.t += dt; if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null;
    if (this.yielding || p.dead) { this.brake(dt, 50); this.atk = null; return; }
    switch (this.state) {
      case 'think': case 'run': {
        if (this.dodge(g, dx / d, dz / d, d)) break; this.face(p.pos.x, p.pos.z, 11, dt); this.atk = this.atk && this.atk.t < this.atk.dur ? this.atk : null;
        if (this.rage && this.birdCd <= 0 && !this.bird) { this.birdCd = S.birdEvery; this.bird = { pos: { x: this.pos.x, y: this.pos.y + 7, z: this.pos.z }, vel: { x: 0, y: 0, z: 0 }, t: 0, hit: false }; g.emit('parrot', this.bird.pos, { kind: 'grito' }); }
        const near = this.plan === 'combo' || this.plan === 'cross' ? 2 : this.plan === 'thrust' ? 5.4 : this.plan === 'guard' ? 3.2 : 9, go = clamp((d - near) * 1.1, -0.8, 1), s = this.side * (this.plan === 'combo' || this.plan === 'cross' ? 0.25 : 0.7); if (g.rng.chance(dt * 0.6)) this.side *= -1;
        const v = S.speed * (this.rage ? 1.15 : 1); this.steer((dx / d * go + dz / d * s) * v, (dz / d * go - dx / d * s) * v, 55, dt);
        if (this.cd <= 0 && (Math.abs(d - near) < 1.3 || this.timer < 0)) this.start(g, d); break;
      }
      // --- Espada ---
      case 'combo': this.swing(dt, g, S.slash, 2.5, q); break;
      case 'cross': { this.load = this.atk && this.atk.t < 0 ? 1 + this.atk.t / (0.5 * q) : 0; this.brake(dt, this.atk!.t < 0 ? 50 : 16); if (this.atk!.t < 0) { this.face(p.pos.x, p.pos.z, 8, dt); break; } const h = this.atk!.t / this.atk!.dur, k = h < 0.5 ? 0 : 1; if (this.n !== k + 1 && h % 0.5 > 0.1) { this.n = k + 1; this.attackId++; const f = this.forward; this.vel.x = f.x * 10; this.vel.z = f.z * 10; g.emit('bite', this.center, { kind: 'sable' }); this.strike(g, S.crossReach, S.cross); } if (h >= 1) this.done(g, 0.55); break; }
      case 'counter': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 20, dt); if (!this.struck && this.atk!.t > 0.03) { this.struck = true; this.attackId++; g.emit('bite', this.center, { kind: 'sable' }); this.strike(g, 3, S.counter); } if (this.timer <= 0) this.done(g, 0.35); break;
      case 'thrustWarn': this.brake(dt, 60); this.face(p.pos.x + p.vel.x * 0.12, p.pos.z + p.vel.z * 0.12, 9, dt); if (this.timer <= 0) { this.state = 'thrust'; this.timer = S.thrustTime; this.struck = false; this.attackId++; this.way = this.forward; this.act('lunge', S.thrustTime + 0.25); g.emit('dash', this.center, { kind: 'enemy' }); g.emit('bite', this.center, { kind: 'sable' }); } break;
      case 'thrust': this.vel.x = this.way.x * S.thrustSpeed; this.vel.z = this.way.z * S.thrustSpeed; if (!this.struck && d < 1.7 && Math.abs(p.pos.y - this.pos.y) < 1.5) { this.struck = p.hurt(S.thrust, this.center, g, { attacker: this }) !== 'ignored'; } if (this.timer <= 0 || this.wall && this.wall.x * this.way.x + this.wall.z * this.way.z < -0.6) { this.vel.x *= 0.2; this.vel.z *= 0.2; this.done(g, 0.75); } break;
      case 'guard': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 5.5, dt); if (this.timer <= 0) this.done(g, 0.1); break;
      // --- Carabina ---
      case 'draw': this.face(p.pos.x, p.pos.z, 12, dt); this.steer(-dx / d * 5 + dz / d * 4 * this.side, -dz / d * 5 - dx / d * 4 * this.side, 40, dt); if (this.timer <= 0) { if (this.plan === 'cannon') { this.state = 'cannonWarn'; this.timer = S.cannonWarn * q; g.emit('aim', this.center, { kind: 'fuego' }); } else { this.state = 'shots'; this.n = this.rage ? 5 : 3; this.timer = 0.34 * q; g.emit('aim', this.center); } } break;
      case 'shots': { this.face(p.pos.x, p.pos.z, 9, dt); this.steer(dz / d * 4.4 * this.side, -dx / d * 4.4 * this.side, 40, dt); const o = this.muzzle(), a = lead(g, o, S.shotSpeed), l = dist3(a, o) || 1; this.elev = (a.y - o.y) / l; if (this.timer > 0) break; if (this.n-- <= 0) { this.done(g, 0.35); break; } this.timer = 0.27 * q; this.act('shot', 0.26); g.projectiles.push(new Projectile({ kind: 'tiro', owner: 'enemy', pos: o, vel: { x: (a.x - o.x) / l * S.shotSpeed, y: (a.y - o.y) / l * S.shotSpeed, z: (a.z - o.z) / l * S.shotSpeed }, radius: 0.2, damage: S.shot, range: 40, source: this })); g.emit('rifle', o, { to: { x: o.x + (a.x - o.x) / l, y: o.y, z: o.z + (a.z - o.z) / l } }); break; }
      case 'cannonWarn': this.brake(dt, 50); this.load = clamp(1 - this.timer / (S.cannonWarn * q), 0, 1); this.face(p.pos.x, p.pos.z, 7, dt); if (this.timer <= 0) { const o = this.muzzle(), a = lead(g, o, S.cannonSpeed), h = Math.hypot(a.x - o.x, a.z - o.z) || 1, T = h / S.cannonSpeed; this.load = 0; this.elev = 0.05; this.act('cannon', 0.5); this.kick = 1; g.projectiles.push(new Projectile({ kind: 'bala', owner: 'enemy', pos: o, vel: { x: (a.x - o.x) / T, y: (p.pos.y + 0.6 - o.y) / T + 7 * T, z: (a.z - o.z) / T }, gravity: 14, radius: 0.36, damage: S.cannon, range: 50, source: this })); const f = this.forward; this.vel.x = -f.x * 9; this.vel.z = -f.z * 9; g.emit('cannon', o, { to: { x: o.x + f.x, y: o.y, z: o.z + f.z } }); this.state = 'recoil'; this.timer = 0.5; } break;
      case 'recoil': this.brake(dt, 18); if (this.timer <= 0) this.done(g, 0.3); break;
      // --- Moverse ---
      case 'roll': this.roll = clamp(1 - this.timer / 0.42, 0, 1); this.vel.x = this.way.x * 12.5; this.vel.z = this.way.z * 12.5; if (this.timer <= 0) { this.roll = null; this.vel.x *= 0.3; this.vel.z *= 0.3; this.state = 'think'; this.cd = Math.min(this.cd, 0.15); this.timer = 1; if (g.rng.chance(0.55)) this.plan = d < 4 ? 'combo' : 'thrust'; } break;
      case 'leap': this.face(p.pos.x, p.pos.z, 12, dt); if (this.onGround && this.timer <= 0) { this.plan = g.rng.chance(0.6) ? 'shots' : 'cannon'; this.start(g, d); } break;
      case 'tired': this.brake(dt, 40); if (this.timer <= 0) { this.state = 'think'; this.cd = 0.1; this.timer = 1.4; this.pick(g, d); } break;
    }
  }
  private swing(dt: number, g: Game, dmg: number, reach: number, q: number): void {
    const a = this.atk!, p = g.player; if (a.t < 0) { this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 9, dt); if (a.t > -0.2) this.parryT = Math.max(this.parryT, 0.05); return; } this.brake(dt, 22);
    if (!this.struck) { this.struck = true; this.attackId++; const f = this.forward; this.vel.x = f.x * 8.5; this.vel.z = f.z * 8.5; g.emit('bite', this.center, { kind: 'sable' }); this.parryT = 0.09; } else if (this.struck && a.t > 0.05 && a.t < 0.05 + dt * 1.5) this.strike(g, reach, dmg);
    if (a.t < a.dur) return; if (++this.n >= (this.rage ? 3 : 2)) { this.done(g, 0.5); return; } this.struck = false; this.act(this.n === 1 ? 'sab2' : 'lunge', this.n === 1 ? 0.28 : 0.34); this.atk!.t = -(this.n === 1 ? 0.24 : 0.34) * q;
  }
  private muzzle(): V3 { const f = this.forward; return { x: this.pos.x + f.x * 1.1, y: this.pos.y + 1.15, z: this.pos.z + f.z * 1.1 }; }
  private done(g: Game, rest: number): void { this.load = 0; this.breath++; g.releaseToken(this); if (this.breath >= (this.rage ? 6 : 4)) { this.rest(g, C.sunnyBoss.tired, '¡Uf! Un momento… ¡Un momento!'); return; } this.state = 'think'; this.cd = rest * (this.rage ? 0.6 : 1); this.timer = 1.5; this.pick(g, dist2(this.pos, g.player.pos)); }
  /** Elige según la distancia, sin repetirse. */
  private pick(g: Game, d: number): void {
    const near = d < 4.5, w: [Plan, number][] = near ? [['combo', 3], ['cross', 2], ['guard', this.guardCd <= 0 ? 2 : 0], ['leap', 1.6], ['thrust', 0.6]] : d < 9 ? [['thrust', 3], ['combo', 2], ['shots', 1.6], ['cannon', 1.2], ['cross', 1]] : [['shots', 2.6], ['cannon', 2], ['thrust', 2], ['combo', 1.4]]; let t = 0; for (const x of w) { if (x[0] === this.last) x[1] *= 0.15; t += x[1]; } let r = g.rng.range(0, t); for (const [k, v] of w) if ((r -= v) <= 0) { this.plan = k; return; } this.plan = 'combo';
  }
  private start(g: Game, d: number): void {
    const S = C.sunnyBoss, q = this.rage ? 0.8 : 1, k = this.plan; this.last = k; this.n = 0; this.struck = false; const gun = k === 'shots' || k === 'cannon'; if (gun !== (this.mode === 'carabina')) { this.mode = gun ? 'carabina' : 'espada'; g.emit('weapon', this.center, { kind: this.mode }); }
    if (k === 'combo') { this.state = 'combo'; this.act('sab1', 0.28); this.atk!.t = -S.warn * q; g.emit('aim', this.center); } else if (k === 'cross') { this.state = 'cross'; this.act('cross', 0.42); this.atk!.t = -0.5 * q; g.emit('chargeReady', this.center, { color: '#ffd84a' }); }
    else if (k === 'thrust') { this.state = 'thrustWarn'; this.timer = S.thrustWarn * q; this.atk = null; this.glint = this.t; g.emit('aim', this.center, { kind: 'fuego' }); this.shoutOut(g, '¡Al abordaje!'); } else if (k === 'guard') { this.state = 'guard'; this.timer = g.rng.range(1, 1.5); this.guardCd = 7; this.atk = null; g.emit('guardUp', this.center, { kind: 'ropera' }); }
    else if (k === 'leap') { const p = g.player.pos, dx = this.pos.x - p.x, dz = this.pos.z - p.z, over = d < 3 && g.rng.chance(0.5) ? -1.4 : 1; this.state = 'leap'; this.timer = 0.3; this.atk = null; this.vel = { x: dx / (d || 1) * 10 * over, y: 15, z: dz / (d || 1) * 10 * over }; this.onGround = false; g.emit('jump', this.pos); } else { this.state = 'draw'; this.timer = 0.3; this.act('draw', 0.26); }
  }
  /** Ve venir tu golpe o tu disparo y rueda a un lado. */
  private dodge(g: Game, ux: number, uz: number, d: number): boolean {
    if (this.rollCd > 0 || !this.onGround) return false; const p = g.player, a = p.kit.atk, S = C.sunnyBoss; let why: object | null = null, k = 0; if (a && a !== this.seen && a.t < 0.1 && d < 3.4) { why = a; k = S.roll; } if (!why) for (const q of g.projectiles) if (q.owner === 'player' && q !== this.seen && dist2(q.pos, this.pos) < 5 && (this.pos.x - q.pos.x) * q.vel.x + (this.pos.z - q.pos.z) * q.vel.z > 0) { why = q; k = S.rollShots; break; }
    if (!why) return false; this.seen = why; if (!g.rng.chance(k * (this.rage ? 1.3 : 1))) return false; let s = this.side; const c = toShip(SHIP, { x: this.pos.x - uz * s * 5, z: this.pos.z + ux * s * 5 }); if (Math.abs(c.x) > RING.x || c.z < RING.z0 || c.z > RING.z1) s = -s; const x = -uz * s - ux * 0.25, z = ux * s - uz * 0.25, l = Math.hypot(x, z); this.way = { x: x / l, z: z / l }; this.yaw = yawOf(this.way.x, this.way.z); this.state = 'roll'; this.timer = 0.42; this.roll = 0; this.rollCd = S.rollEvery; this.atk = null; g.emit('dash', this.center, { kind: 'enemy' }); return true;
  }
  private fly(dt: number, g: Game): void {
    const b = this.bird!, S = C.sunnyBoss, p = g.player, c = p.center; b.t += dt; const out = b.hit || b.t > 3.2, to = b.t < 0.7 ? { x: this.pos.x + (c.x - this.pos.x) * 0.4, y: c.y + 6, z: this.pos.z + (c.z - this.pos.z) * 0.4 } : out ? { x: this.pos.x, y: this.pos.y + 13, z: this.pos.z } : c, d = dist3(to, b.pos) || 1, v = b.t < 0.7 ? 9 : out ? 12 : S.birdSpeed, k = Math.min(1, dt * (out ? 3 : 4.2)); for (const a of ['x', 'y', 'z'] as const) { b.vel[a] += ((to[a] - b.pos[a]) / d * v - b.vel[a]) * k; b.pos[a] += b.vel[a] * dt; }
    const a = p.kit.atk, yaw = p.faceYaw ?? p.yaw, near = dist3(b.pos, c); if (!out && a && near < 2.6 && Math.abs(wrap(yawOf(b.pos.x - c.x, b.pos.z - c.z) - yaw)) < 1.3) { b.hit = true; b.vel.y = 12; g.emit('parrot', b.pos, { kind: 'zarpa', a: 1 }); g.emit('text', b.pos, { text: '¡Crrr!', color: '#a8ff9a' }); return; }
    if (!out && near < 0.95) { b.hit = p.hurt(S.bird, b.pos, g, { attacker: this }) !== 'ignored'; if (b.hit) g.emit('parrot', b.pos, { kind: 'zarpa', a: 2 }); } if (out && (d < 2 || b.t > 6)) this.bird = null;
  }
}
