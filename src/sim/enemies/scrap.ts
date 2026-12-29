// Chatarra goblin: el Chatarrín salta y se queda patas arriba; el chispero lanza
// bolas eléctricas y su mochila estalla al caer; y el Mecha Goblin, que aprende.
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy, type DamageOpts } from './enemy.ts';

const spark = (g: Game, at: V3, a: number, v: number, dmg: number, vy = 0): void => { g.projectiles.push(new Projectile({ kind: 'spark', owner: 'enemy', pos: { ...at }, vel: { x: Math.sin(a) * v, y: vy, z: Math.cos(a) * v }, radius: 0.3, damage: dmg, range: 26, tint: 3 })); };
/** Arco hasta un punto: posición para u en 0…1, con `h` de alto. */
const arc = (a: V3, b: V3, u: number, h: number): number => a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * h;

/** Chatarrín: prototipo a cuatro patas. Marca dónde va a caer; si fallas la esquiva, duele, y si la aciertas, queda panza arriba. */
export class ScrapBot extends Enemy {
  private cd: number; private dir: number; private from: V3 = { x: 0, y: 0, z: 0 }; private to: V3 = { x: 0, y: 0, z: 0 }; private u = 0; private walk = 0; private hops = 0; private angry = false;
  constructor(g: Game, s: Spawn) { super(g, s, 0.58, 0.95, C.scrapbot.hp); this.type = 'scrapbot'; if (s.elite) this.knockMult = 0; this.cd = g.rng.range(0.4, 1.4); this.dir = g.rng.chance(0.5) ? 1 : -1; }
  get heavy(): boolean { return !!this.spawn.elite; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center); } }
  /** Devuelto en pleno salto: cae de espaldas más rato. */
  onParried(g: Game): void { super.onParried(g); this.stun = 0; this.state = 'recover'; this.timer = 2.2; this.vel = { x: 0, y: 6, z: 0 }; }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { super.takeDamage(this.state === 'recover' ? d * C.scrapbot.openMult : d, dir, k, g, this.spawn.elite ? { ...o, stun: 0, lift: 0, fling: 0 } : o); }
  think(dt: number, g: Game): void {
    const S = C.scrapbot, B = C.scrapBoss, big = !!this.spawn.elite, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt;
    if (big && !this.angry && this.hp < this.maxHp / 2) { this.angry = true; g.emit('howl', this.center, { text: '¡Crrrrk!' }); }
    switch (this.state) {
      case 'idle': this.walk -= dt; if (this.walk < -1.6) { this.walk = g.rng.range(0.5, 1.3); this.yaw = dist2(this.pos, this.home) > 4 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); } { const f = this.forward, go = this.walk > 0 && !this.blocked(g, f.x, f.z) ? 2.4 : 0; this.steer(f.x * go, f.z * go, 40, dt); } if (!g.story?.busy && this.seesPlayer(g, S.range)) { this.state = 'chase'; g.emit('alert', this.center, { text: '¡Bip!' }); g.story?.tip('chatarrin'); } break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > S.leash * this.chaseMult || d > S.leash * this.chaseMult)) { this.state = 'return'; g.releaseToken(this); break; }
        this.face(p.pos.x, p.pos.z, 9, dt); const near = big ? 6.5 : 5, k = clamp((d - near) * 0.9, -1, 1), x = dx / d, z = dz / d, burst = Math.sin(this.t * 5 + this.id) > -0.35 ? 1 : 0.1; let vx = (x * k + z * this.dir * 0.8) * burst, vz = (z * k - x * this.dir * 0.8) * burst; const b = this.onGround ? this.blocked(g, vx, vz, 3) : null; if (b) { this.dir *= -1; if (b === 'ledge') vx = vz = 0; } this.steer(vx * S.speed, vz * S.speed, 60, dt);
        if (this.cd <= 0 && d < (big ? 14 : 9) && this.onGround && Math.abs(p.pos.y - this.pos.y) < 4 && g.takeToken(this)) { this.state = 'mark'; this.timer = S.mark; this.aim(g); g.emit('aim', this.center); } break;
      }
      case 'mark': this.brake(dt, 70); this.face(this.to.x, this.to.z, 12, dt); if (this.timer <= 0) { this.state = 'leap'; this.u = 0; this.from = { ...this.pos }; this.attackId++; g.emit('jump', this.pos, { kind: 'enemy' }); } break;
      case 'leap': {
        const T = big ? 0.75 : 0.6; this.u = Math.min(1, this.u + dt / T); const y = arc(this.from, this.to, this.u, big ? 5 : 3); this.vel = { x: (this.to.x - this.from.x) / T, y: (y - this.pos.y) / dt + C.physics.gravity * dt, z: (this.to.z - this.from.z) / T }; this.onGround = false; if (!big && this.u > 0.72) this.parryT = Math.max(this.parryT, 0.1);
        if (this.u < 1) break; this.vel = { x: 0, y: 0, z: 0 }; const r = big ? B.radius : S.radius; g.emit('quake', this.pos, { r }); if (!p.dead && d < r + p.radius && p.pos.y < this.pos.y + 0.9) p.hurt(big ? B.damage : S.damage, this.center, g, { attacker: this });
        // El grande encadena saltos y, enfadado, suelta un corro de chispas.
        if (big && this.angry) { const n = B.nova, o = g.rng.range(0, 6); for (let i = 0; i < n; i++) spark(g, { ...this.pos, y: this.pos.y + 0.75 }, o + i * 6.283 / n, 10.5, B.novaDamage); g.emit('zap', this.center, { to: { x: this.pos.x, y: this.pos.y + 4, z: this.pos.z } }); }
        if (big && ++this.hops % (this.angry ? 3 : 2)) { this.state = 'mark'; this.timer = 0.34; this.aim(g); break; } this.state = 'recover'; this.timer = big ? B.rest : S.rest; g.releaseToken(this); break;
      }
      case 'recover': this.brake(dt, 50); if (this.timer <= 0) { this.state = 'chase'; this.cd = S.cooldown * g.rng.range(0.7, 1.3); this.vel.y = 7; } break;
      case 'return': { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, h = Math.hypot(hx, hz); if (h < 1.6) { this.state = 'idle'; this.hp = this.maxHp; break; } this.face(this.home.x, this.home.z, 6, dt); this.steer(hx / h * S.speed * 0.8, hz / h * S.speed * 0.8, 30, dt); if (this.onGround && this.blocked(g, hx, hz) === 'wall') this.vel.y = 15; if (this.seesPlayer(g, S.range * 0.6) && dist2(p.pos, this.home) < S.leash * this.chaseMult) this.state = 'chase'; }
    }
  }
  private aim(g: Game): void { const p = g.player, y = g.physics.ground(p.pos.x, p.pos.y + 1, p.pos.z, 10)?.y ?? this.pos.y, lead = 0.2; this.to = { x: p.pos.x + p.vel.x * lead, y, z: p.pos.z + p.vel.z * lead }; const h = this.home, R = this.spawn.arena ? 13 : 40, d = dist2(this.to, h); if (d > R) { this.to.x = h.x + (this.to.x - h.x) * R / d; this.to.z = h.z + (this.to.z - h.z) * R / d; } g.emit('wave', { ...this.to, y: y + 0.1 }, { r: this.spawn.elite ? C.scrapBoss.radius : C.scrapbot.radius }); }
}

/** Goblin chispero: guarda las distancias y tira bolas eléctricas. Al caer, la mochila tarda un segundo en estallar. */
export class SparkGoblin extends Enemy {
  private cd: number; private walk = 0; private armed = false;
  constructor(g: Game, s: Spawn) { super(g, s, 0.42, 1.25, C.sparkgob.hp); this.type = 'sparkgob'; this.cd = g.rng.range(0.5, 1.5); }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') { this.state = 'chase'; g.emit('alert', this.center, { text: '¡Zas!' }); } }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { if (this.state === 'fuse') { this.vel.x += dir.x * Math.max(12, k); this.vel.z += dir.z * Math.max(12, k); g.emit('hit', this.center, { a: 0 }); return; } super.takeDamage(d, dir, k, g, o); }
  die(g: Game): void { if (this.armed || this.lost || this.pos.y < -20) { super.die(g); return; } this.armed = true; this.hp = 1; this.stun = 0; this.iceT = 0; this.state = 'fuse'; this.timer = C.sparkgob.fuse; g.releaseToken(this); g.emit('bomb', this.center); g.emit('text', this.center, { text: '¡La mochila!', color: '#ffe23a' }); g.story?.tip('chispero'); }
  update(dt: number, g: Game): void { if (this.state === 'fuse') this.stun = 0; super.update(dt, g); }
  think(dt: number, g: Game): void {
    const S = C.sparkgob, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, x = dx / d, z = dz / d; this.timer -= dt; this.cd -= dt;
    switch (this.state) {
      case 'idle': this.walk -= dt; if (this.walk < -2) { this.walk = g.rng.range(0.8, 2); this.yaw = dist2(this.pos, this.home) > 3 ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : g.rng.range(-3, 3); } { const f = this.forward, go = this.walk > 0 && !this.blocked(g, f.x, f.z) ? 1.6 : 0; this.steer(f.x * go, f.z * go, 20, dt); } if (!g.story?.busy && this.seesPlayer(g, S.range)) { this.state = 'chase'; g.emit('alert', this.center, { text: '¡Zas!' }); } break;
      case 'chase': {
        if (p.dead || !this.spawn.arena && (dist2(this.pos, this.home) > S.leash * this.chaseMult || d > S.leash * this.chaseMult)) { this.state = 'return'; break; } this.face(p.pos.x, p.pos.z, 9, dt);
        const k = clamp((d - S.keep) * 0.6, -1, 1), s = Math.sin(this.t * 0.9 + this.id) * 0.8; let vx = x * k + z * s, vz = z * k - x * s; const b = this.onGround ? this.blocked(g, vx, vz, 3) : null; if (b) { vx = z * Math.sign(s || 1); vz = -x * Math.sign(s || 1); if (this.blocked(g, vx, vz, 3)) vx = vz = 0; } this.steer(vx * S.speed, vz * S.speed, 40, dt);
        if (this.cd <= 0 && d < S.range && this.seesPlayer(g, S.range)) { this.state = 'aim'; this.timer = S.aim; g.emit('aim', this.center); } break;
      }
      case 'aim': this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 12, dt); if (this.timer > 0) break; { const o = { x: this.pos.x + x * 0.6, y: this.pos.y + 1.25, z: this.pos.z + z * 0.6 }, T = clamp(d / S.ballSpeed, 0.3, 1.1), G = 16, c = p.center; g.projectiles.push(new Projectile({ kind: 'spark', owner: 'enemy', pos: o, radius: 0.34, damage: S.damage, range: 34, gravity: G, tint: 3, source: this, vel: { x: (c.x + p.vel.x * T * 0.5 - o.x) / T, y: (c.y - o.y) / T + G * T / 2, z: (c.z + p.vel.z * T * 0.5 - o.z) / T } })); g.emit('spark', o, { a: 2 }); } this.state = 'recover'; this.timer = 0.4; this.cd = S.cooldown * g.rng.range(0.8, 1.3); break;
      case 'recover': this.brake(dt, 40); if (this.timer <= 0) this.state = 'chase'; break;
      case 'fuse': { const w = Math.sin(this.t * 7) * 1.2, b = this.blocked(g, -x + z * w, -z - x * w, 3); this.steer(b ? 0 : (-x + z * w) * 4, b ? 0 : (-z - x * w) * 4, 30, dt); if (this.timer > 0) break; const at = this.center; g.emit('blast', at, { r: S.blast, kind: 'bomba' }); if (!p.dead && dist2(p.pos, this.pos) < S.blast && Math.abs(p.pos.y - this.pos.y) < 2.4) p.hurt(S.blastDamage, at, g, {}); this.die(g); for (const e of [...g.enemies]) if (e !== this && !e.dead && dist2(e.pos, this.pos) - e.radius < S.blast && Math.abs(e.pos.y - this.pos.y) < 2.4) { const q = dist2(e.pos, this.pos) || 1; e.takeDamage(S.blastFoes, { x: (e.pos.x - this.pos.x) / q, z: (e.pos.z - this.pos.z) / q }, 10, g, { source: 'flung' }); } break; }
      case 'return': { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, h = Math.hypot(hx, hz); if (h < 1.6) { this.state = 'idle'; this.hp = this.maxHp; break; } this.face(this.home.x, this.home.z, 6, dt); this.steer(hx / h * S.speed * 0.7, hz / h * S.speed * 0.7, 24, dt); if (this.onGround && this.blocked(g, hx, hz) === 'wall') this.vel.y = 17; if (this.seesPlayer(g, S.range * 0.6)) this.state = 'chase'; }
    }
  }
}

export type Habit = 'magia' | 'cerca' | 'lejos';
export const ADAPT: Record<Habit, { name: string; tip: string; color: string; say: string; no: string }> = {
  magia: { name: 'Escudo antimagia', tip: 'la magia casi no le hace daño', color: '#7fe8ff', say: '¡Ja! ¡Escudo antimagia! Tus chispitas no me hacen ni cosquillas.', no: '¡Absorbido!' },
  cerca: { name: 'Casco electrificado', tip: 'golpearlo de cerca te da calambre', color: '#ffe23a', say: '¡Casco electrificado! ¡Tócame ahora, listillo!', no: '¡Calambre!' },
  lejos: { name: 'Blindaje y modo caza', tip: 'lo que lanzas rebota, y te persigue', color: '#ff8a5a', say: '¡Blindaje y modo caza! ¡Deja de esconderte!', no: '¡Rebota!' },
};
const SAYS = { scan: ['¡Analizando tu estilo de pelea!', 'Escaneando… ¡bip, bup, ja!', '¡A ver qué tramas, enano!'], reboot: ['¡¿Recalibrando?! ¡Ahora no, cacharro!', '¡No, no, no! ¡Arranca!', '¡Botón rojo, botón rojo!'], hit: ['¡Ay, mi cabeza!', '¡Eso no vale!', '¡Mi casco nuevo!'] };
/** Magia y hadas. Lo que no es esto ni un golpe de cerca cuenta como «de lejos». */
const MAGIC = new Set(['bolt', 'charged', 'agua', 'explosion', 'fuego', 'viento', 'star', 'butterfly', 'spark', 'rayo', 'tierra', 'encanto', 'shockwave']);
const MELEE = new Set(['sword', 'brocha', 'metal', 'skate', 'quake']);

/**
 * Mecha Goblin. Cada cierto tiempo escanea cómo peleas y se protege de lo que
 * más usas; luego se reinicia y el piloto queda al descubierto. Con media vida
 * combina dos defensas.
 */
export class Mecha extends Enemy {
  readonly boss = 'Mecha Goblin'; adapt: Habit[] = []; rage = false; speech: { text: string; t: number } | null = null;
  private stats: Record<Habit, number> = { magia: 0, cerca: 0, lejos: 0 }; private adaptT = 0; private scanCd: number = C.mecha.scanEvery; private cd = 1.2; private last = ''; private from: V3 = { x: 0, y: 0, z: 0 }; private to: V3 = { x: 0, y: 0, z: 0 }; private u = 0; private fired = false; private bursts = 0; private msgT = 0; private sayT = 0; private struck = false; private touchT = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 2.25, 4, C.mecha.hp); this.type = 'mecha'; this.scale = 1.25; this.knockMult = 0; this.yaw = Math.PI; this.state = 'walk'; }
  get heavy(): boolean { return true; }
  get center(): V3 { return { x: this.pos.x, y: this.pos.y + 2.3, z: this.pos.z }; }
  has(k: Habit): boolean { return this.state !== 'reboot' && this.adapt.includes(k); }
  /** Lo que cuenta la barra de vida: qué lleva puesto y qué está haciendo. */
  get note(): { text: string; color: string } | null {
    if (this.state === 'ending') return null; if (this.state === 'reboot') return { text: 'Reiniciando: ¡golpea al goblin! Daño doble', color: '#ff8a6a' }; if (this.state === 'scan') return { text: 'Analizando tu forma de pelear…', color: '#ff6a5a' };
    return this.adapt.length ? { text: this.adapt.map((k) => `${ADAPT[k].name}: ${ADAPT[k].tip}`).join(' · '), color: ADAPT[this.adapt[0]].color } : null;
  }
  talk(text: string, t = 2.8): void { this.speech = { text, t }; }
  private pick(g: Game, l: string[]): string { return l[Math.floor(g.rng.range(0, l.length - 0.001))]; }
  onParried(): void {}
  static habit(o: DamageOpts): Habit { return o.melee || MELEE.has(o.source) ? 'cerca' : MAGIC.has(o.source) ? 'magia' : 'lejos'; }
  takeDamage(d: number, dir: { x: number; z: number }, _k: number, g: Game, o: DamageOpts): void {
    const M = C.mecha; if (this.dead || this.state === 'ending') return; const k = Mecha.habit(o); this.stats[k] += Math.max(2, d);
    if (this.state === 'reboot') { d *= M.rebootMult; if (this.sayT <= 0) { this.sayT = 2.5; this.talk(this.pick(g, SAYS.hit), 1.6); } }
    else if (this.has(k)) { d *= k === 'magia' ? M.antiMagic : k === 'lejos' ? M.armor : M.electricMult; if (this.msgT <= 0) { this.msgT = 1.1; g.emit('text', { ...this.center, y: this.center.y + 1.6 }, { text: ADAPT[k].no, color: ADAPT[k].color }); } if (k === 'cerca' && dist2(g.player.pos, this.pos) < this.radius + 4) { g.emit('zap', this.center, { to: g.player.center }); g.player.hurt(M.shockDamage, this.center, g, {}); } }
    super.takeDamage(d, dir, 0, g, { source: o.source });
    if (!this.rage && this.hp < this.maxHp / 2 && this.hp > 0) { this.rage = true; this.talk('¡Se acabó! ¡Modo furia: dos defensas a la vez!', 3); g.emit('howl', this.center); g.emit('quake', this.pos, { r: 6 }); }
  }
  /** No muere: se le va la chispa, sale el piloto por los aires y la máquina se desploma en mitad del taller. */
  die(g: Game): void {
    if (this.lost) { super.die(g); return; } if (this.state === 'ending') return; this.hp = 1; this.state = 'ending'; this.timer = 2.6; this.adapt = []; this.flying = true; this.vel = { x: 0, y: 0, z: 0 }; this.from = { ...this.pos }; this.u = 0; g.releaseToken(this); g.projectiles = g.projectiles.filter((p) => p.owner !== 'enemy'); this.talk('¡Alerta! ¡Alerta! ¡Pila suelta!', 1.2); g.emit('blast', this.center, { r: 4, kind: 'bomba' });
  }
  update(dt: number, g: Game): void { this.stun = 0; this.slowT = Math.min(this.slowT, 1.2); super.update(dt, g); }

  think(dt: number, g: Game): void {
    const M = C.mecha, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.msgT -= dt; this.sayT -= dt; this.touchT -= dt; if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null;
    if (this.state === 'ending') { this.collapse(dt, g); return; }
    if (d > 13) this.stats.lejos += dt * 4;
    if (this.adapt.length && this.state !== 'reboot') { this.adaptT -= dt; if (this.adaptT <= 0 && this.state === 'walk' && this.onGround) { this.reboot(g); return; } }
    if (this.touchT <= 0 && this.state !== 'reboot' && d < this.radius + p.radius + 0.2 && p.pos.y < this.pos.y + 2.4) { this.touchT = 1; p.hurt(M.contactDamage, this.center, g, { attacker: this }); }
    const rest = (t: number): void => { this.state = 'walk'; this.cd = this.rage ? t * 0.65 : t; g.releaseToken(this); };
    switch (this.state) {
      case 'scan': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer <= 0) this.learn(g); return;
      case 'reboot': this.brake(dt, 40); if (g.rng.chance(dt * 6)) g.emit('zap', { ...this.center, y: this.center.y + 0.8 }, { to: { x: this.pos.x + g.rng.range(-2.4, 2.4), y: this.pos.y + g.rng.range(1, 4), z: this.pos.z + g.rng.range(-2.4, 2.4) }, kind: 'suelto' }); if (this.timer <= 0) { rest(0.7); this.scanCd = this.rage ? 2.5 : 3.6; g.emit('chargeReady', this.center, { color: '#7fe8ff' }); } return;
      case 'mark': this.brake(dt, 60); this.face(this.to.x, this.to.z, 7, dt); if (this.timer <= 0) { this.state = 'leap'; this.u = 0; this.from = { ...this.pos }; this.attackId++; g.emit('jump', this.pos, { kind: 'enemy' }); } return;
      case 'leap': {
        const T = 0.86; this.u = Math.min(1, this.u + dt / T); const y = arc(this.from, this.to, this.u, 7.5); this.vel = { x: (this.to.x - this.from.x) / T, y: (y - this.pos.y) / dt + C.physics.gravity * dt, z: (this.to.z - this.from.z) / T }; this.onGround = false; if (this.u < 1) return;
        this.vel = { x: 0, y: 0, z: 0 }; g.emit('quake', this.pos, { r: M.pounceRadius }); g.hitstop = Math.max(g.hitstop, 0.05); if (!p.dead && d < M.pounceRadius + p.radius && p.pos.y < this.pos.y + 0.9) p.hurt(M.pounceDamage, this.center, g, { attacker: this }); this.state = 'land'; this.timer = 0.5; return;
      }
      case 'land': this.brake(dt, 60); if (this.timer <= 0) rest(1.1); return;
      case 'windup': this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 5, dt); if (this.timer <= 0) { this.state = 'sweep'; this.timer = 0.42; this.struck = false; this.attackId++; g.emit('bite', this.center, { kind: 'garrote' }); g.emit('wave', { ...this.pos, y: this.pos.y + 0.2 }, { r: M.sweepRange }); } return;
      case 'sweep': this.brake(dt, 60); if (!this.struck && d < M.sweepRange && p.pos.y - this.pos.y < 1.15 && !p.dead) this.struck = p.hurt(M.sweepDamage, this.center, g, { attacker: this }) !== 'ignored'; if (this.timer <= 0) rest(1.1); return;
      case 'net': this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer <= 0.35 && !this.fired) { this.fired = true; const f = this.forward, o = { x: this.pos.x + f.x * 2.8, y: this.pos.y + 2.1, z: this.pos.z + f.z * 2.8 }, c = p.center, T = clamp(d / M.netSpeed, 0.25, 1.4); for (const s of this.rage ? [-0.22, 0, 0.22] : [0]) { const q = yawOf(c.x + p.vel.x * T * 0.4 - o.x, c.z + p.vel.z * T * 0.4 - o.z) + s; g.projectiles.push(new Projectile({ kind: 'web', owner: 'enemy', pos: { ...o }, vel: { x: Math.sin(q) * M.netSpeed, y: (c.y - o.y) / T + 3 * T, z: Math.cos(q) * M.netSpeed }, gravity: 6, radius: 0.55, damage: 0, range: 30, tint: 3 })); } g.emit('zap', this.center, { to: o }); } if (this.timer <= 0) rest(1.2); return;
      case 'missiles': this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 4, dt); if (this.timer <= 0.5 && !this.fired) { this.fired = true; const n = this.rage ? 5 : 3; for (let i = 0; i < n; i++) { const a = this.yaw + (i - (n - 1) / 2) * 0.7; g.projectiles.push(new Projectile({ kind: 'missile', owner: 'enemy', pos: { x: this.pos.x, y: this.pos.y + 4.2, z: this.pos.z }, vel: { x: Math.sin(a) * 6, y: 11, z: Math.cos(a) * 6 }, radius: 0.32, damage: M.missileDamage, range: 60, chase: 12.5, wait: 0.5 + i * 0.12, fuse: 4.4, source: this })); } g.emit('rocket', { ...this.center, y: this.pos.y + 3 }); } if (this.timer <= 0) rest(1.3); return;
      case 'overload': this.brake(dt, 60); if (this.timer <= 0.75 && this.bursts === 2 || this.timer <= 0.3 && this.bursts === 1) { this.bursts--; const n = 12; for (let i = 0; i < n; i++) spark(g, { ...this.pos, y: this.pos.y + 0.8 }, (i + (this.bursts ? 0 : 0.5)) * 6.283 / n, 12.5, M.overloadDamage); g.emit('slam', this.pos, { r: 5, kind: 'chispas' }); } if (this.timer <= 0) rest(1); return;
    }
    if (p.dead) { this.brake(dt, 30); return; }
    const hunt = this.has('lejos'); this.face(p.pos.x, p.pos.z, hunt ? 5 : 3.2, dt); const out = dist2(this.pos, this.home) > 17, v = d > 5.2 && !(out && (this.home.x - this.pos.x) * dx + (this.home.z - this.pos.z) * dz < 0) ? (hunt ? M.huntSpeed : M.speed) * (this.rage ? 1.15 : 1) : 0; this.steer(dx / d * v, dz / d * v, 26, dt);
    if (!this.onGround) return; this.scanCd -= dt; this.cd -= dt; if (this.scanCd <= 0 && !this.adapt.length) { this.state = 'scan'; this.timer = 1.4; this.talk(this.pick(g, SAYS.scan), 1.8); g.emit('aim', this.center); return; } if (this.cd <= 0) this.choose(g, d);
  }
  private learn(g: Game): void {
    const M = C.mecha, order = (Object.entries(this.stats) as [Habit, number][]).sort((a, b) => b[1] - a[1]), kinds: Habit[] = [order[0][1] > 0 ? order[0][0] : 'lejos']; if (this.rage && order[1][1] > 0) kinds.push(order[1][0]);
    this.adapt = kinds; this.adaptT = this.rage ? M.adaptTimeRage : M.adaptTime; this.stats = { magia: 0, cerca: 0, lejos: 0 }; this.state = 'walk'; this.cd = 0.5; this.talk(kinds.length > 1 ? `¡${ADAPT[kinds[0]].name} y ${ADAPT[kinds[1]].name.toLowerCase()}! ¡A la vez!` : ADAPT[kinds[0]].say, 3); for (const k of kinds) g.emit('chargeReady', this.center, { color: ADAPT[k].color }); g.emit('shoot', this.center); g.story?.tip('mecha');
  }
  private reboot(g: Game): void { const M = C.mecha; this.adapt = []; this.state = 'reboot'; this.timer = this.rage ? M.rebootRage : M.rebootTime; g.releaseToken(this); this.talk(this.pick(g, SAYS.reboot), 2.2); g.emit('break', { ...this.center, y: this.center.y + 1 }, { r: 1.2, kind: 'mecha' }); g.story?.tip('reinicio'); }
  private choose(g: Game, d: number): void {
    const opts: [string, number][] = []; if (d < 7.5) opts.push(['sweep', 3]); opts.push(['pounce', d < 7.5 ? 1 : this.has('lejos') ? 4 : 2.5]); if (d > 6.5) opts.push(['net', 1.8]); if (d > 9) opts.push(['missiles', 2]); if (this.rage) opts.push(['overload', 1.3]); for (const o of opts) if (o[0] === this.last) o[1] *= 0.3;
    let r = g.rng.range(0, opts.reduce((s, o) => s + o[1], 0)), move = opts[0][0]; for (const [m, w] of opts) { r -= w; if (r <= 0) { move = m; break; } } this.last = move; this.fired = false; g.emit('aim', { ...this.center, y: this.center.y + 1.6 });
    if (move === 'sweep') { this.state = 'windup'; this.timer = 0.55; } else if (move === 'pounce') { this.state = 'mark'; this.timer = 0.6; const p = g.player, h = this.home; this.to = { x: p.pos.x + p.vel.x * 0.3, y: h.y, z: p.pos.z + p.vel.z * 0.3 }; const q = dist2(this.to, h); if (q > 18) { this.to.x = h.x + (this.to.x - h.x) * 18 / q; this.to.z = h.z + (this.to.z - h.z) * 18 / q; } g.emit('wave', { ...this.to, y: this.to.y + 0.1 }, { r: C.mecha.pounceRadius }); }
    else if (move === 'net') { this.state = 'net'; this.timer = 0.75; } else if (move === 'missiles') { this.state = 'missiles'; this.timer = 0.95; } else { this.state = 'overload'; this.timer = 1.4; this.bursts = 2; g.emit('chargeReady', this.center, { color: '#ffe23a' }); }
  }
  /** Da tumbos hasta el centro del taller y se apaga. */
  private collapse(dt: number, g: Game): void {
    const h = this.home; this.u = Math.min(1, this.u + dt / 1.7); const k = approach(this.u, 1, 0), s = k * k * (3 - 2 * k), x = this.from.x + (h.x - this.from.x) * s, z = this.from.z + (h.z - this.from.z) * s, y = (g.physics.ground(x, h.y + 3, z, 8)?.y ?? h.y) + Math.abs(Math.sin(k * 9)) * 0.5 * (1 - k); this.vel = { x: (x - this.pos.x) / dt, y: (y - this.pos.y) / dt, z: (z - this.pos.z) / dt }; this.face(h.x, h.z - 9, 5, dt);
    if (g.rng.chance(dt * 9)) g.emit('zap', this.center, { to: { x: this.pos.x + g.rng.range(-3, 3), y: this.pos.y + g.rng.range(0, 4.5), z: this.pos.z + g.rng.range(-3, 3) }, kind: 'suelto' }); if (this.timer < 1.5 && !this.out) { this.out = true; this.talk('¡¡Aaaaah!! ¡Volveréééé!', 2); g.emit('rocket', { ...this.center, y: this.center.y + 1.6 }); } if (this.timer <= 0) super.die(g);
  }
  /** El piloto ya ha salido disparado. */
  out = false;
}
