// Lo que vive en la casa de la bruja, visto a tamaño de ratón: frascos con
// patas que estallan, cepillos que embisten y el Gato. El Gato ronda la cocina,
// persigue a quien pisa el suelo y mete la zarpa en los agujeros; al final hay
// que plantarle cara sobre la alfombra.
import { CONFIG as C } from '../../data/config.ts';
import { BED, fromLair, HOLES, lairAt, RUG, toLair } from '../../data/lair.ts';
import { approach, clamp, dist2, dist3, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Zone } from '../zone.ts';
import { Enemy, type DamageOpts } from './enemy.ts';
import { lead } from './mind.ts';

type Dir = { x: number; z: number };

/** Frasco con patas: trota hasta ti, tiembla y revienta. De un golpe sale volando y revienta donde caiga. */
export class Phial extends Enemy {
  /** Hinchado: 0…1 (dibujo). */ swell = 0; /** Verde: deja un charco; si no, estalla en llamas. */ readonly sour: boolean; private hop = 0; private batted = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.42, 1.25, C.frasco.hp); this.type = 'frasco'; this.sour = Math.abs(Math.round(s.x * 3 + s.z * 5)) % 3 === 1; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; g.emit('alert', this.center); } }
  /** Una parada también lo manda lejos. */ onParried(g: Game): void { const p = g.player.pos, d = dist2(p, this.pos) || 1; this.bat({ x: (this.pos.x - p.x) / d, z: (this.pos.z - p.z) / d }, g); }
  private bat(dir: Dir, g: Game): void { if (this.batted > 0) return; this.batted = 0.75; this.state = 'flung'; g.releaseToken(this); this.parryT = 0; this.vel = { x: dir.x * 17, y: 10, z: dir.z * 17 }; this.onGround = false; g.emit('jack', this.center, { kind: 'cristal' }); }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    if (o.melee && !this.dead && this.batted <= 0) { this.flash = 0.12; g.emit('hit', this.center, { a: dmg, kind: o.source }); const l = Math.hypot(dir.x, dir.z), f = { x: Math.sin(g.player.yaw), z: Math.cos(g.player.yaw) }; this.bat(l > 0.1 ? { x: dir.x / l, z: dir.z / l } : f, g); return; }
    super.takeDamage(dmg, dir, knock, g, { ...o, stun: 0 });
  }
  /** Se rompe: llamas o veneno. El fuego prende las telarañas. */
  private burst(g: Game): void {
    const F = C.frasco, c = this.center, p = g.player, mine = this.batted > 0; this.dead = true; g.releaseToken(this);
    if (this.sour) { const y = g.physics.ground(this.pos.x, this.pos.y + 0.6, this.pos.z, 12)?.y ?? this.pos.y; g.zones.push(new Zone('brebaje', { x: this.pos.x, y: y + 0.03, z: this.pos.z }, F.poolRadius, F.poolTime, F.poolDamage, true)); g.emit('brew', c, { r: F.poolRadius, color: '#8fe05a' }); if (mine) g.areaDamage(c, F.radius, F.batted, 8, 'frasco'); }
    else g.blast(c, { r: F.radius, damage: F.batted, knock: 12, source: 'brasa' });
    if (!mine && !p.dead && dist3(p.center, c) < F.radius) p.hurt(this.sour ? F.damage * 0.6 : F.damage, c, g, { projectile: true, fire: !this.sour, shooter: this }); g.emit('kill', c, { kind: this.type, r: this.radius });
  }
  die(g: Game): void { if (!this.dead) this.burst(g); }
  think(dt: number, g: Game): void {
    const F = C.frasco, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.hop -= dt; this.swell = approach(this.swell, this.state === 'windup' || this.batted > 0 ? 1 : 0, dt * 2.4);
    if (this.batted > 0) { this.batted -= dt; const hit = g.enemies.some((e) => e !== this && !e.dead && !e.concealed && dist3(e.center, this.center) < e.radius + 0.9); if (hit || this.wall || this.batted <= 0 || this.onGround && this.batted < 0.55) { this.batted = 0.01; this.burst(g); } return; }
    switch (this.state) {
      case 'idle': case 'return': this.brake(dt, 24); if (!p.dead && !g.story?.busy && this.seesPlayer(g, F.range)) { this.state = 'chase'; this.hop = 0.2; g.emit('alert', this.center); g.story?.tip('frasco'); } break;
      case 'chase': {
        if (p.dead || d > F.lose) { this.state = 'idle'; break; } this.face(p.pos.x, p.pos.z, 10, dt); if (d < 2.1 && Math.abs(p.pos.y - this.pos.y) < 1.8 && g.takeToken(this)) { this.state = 'windup'; this.timer = F.fuse; g.emit('ember', this.center, { a: 1 }); break; }
        // Trota a saltitos: en el aire no corrige
        if (this.onGround) { if (this.hop <= 0) { const b = this.blocked(g, dx, dz, 2.6); this.hop = 0.34; if (b !== 'ledge') { this.vel = { x: dx / d * F.speed, y: b === 'wall' ? 15 : 6.4, z: dz / d * F.speed }; this.onGround = false; g.emit('jack', this.center, { kind: 'vidrio' }); } } else this.brake(dt, 60); } break;
      }
      case 'windup': this.steer(dx / d * 2.4, dz / d * 2.4, 30, dt); this.face(p.pos.x, p.pos.z, 8, dt); if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.05); if (this.timer <= 0) this.burst(g); break;
      default: this.state = 'chase';
    }
  }
}

/** Cepillo de fregar: rasca el suelo, embiste en línea recta y, si choca, queda panza arriba. */
export class Brush extends Enemy {
  /** Panza arriba (0…1, dibujo). */ over = 0; private way: Dir = { x: 0, z: 1 }; private struck = false; private side = 1;
  constructor(g: Game, s: Spawn) { super(g, s, 0.52, 1.05, C.cepillo.hp); this.type = 'cepillo'; this.knockMult = 0.4; this.side = g.rng.chance(0.5) ? 1 : -1; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'chase'; this.timer = 0.4; g.emit('alert', this.center); } }
  onParried(g: Game): void { super.onParried(g); this.stun = 0; this.flip(g); }
  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void { super.takeDamage(this.state === 'down' ? Math.round(dmg * C.cepillo.openMult) : dmg, dir, knock, g, o); }
  private flip(g: Game): void { this.state = 'down'; this.timer = C.cepillo.down; this.parryT = 0; g.releaseToken(this); this.vel = { x: -this.way.x * 5, y: 9, z: -this.way.z * 5 }; this.onGround = false; g.emit('clonk', this.center); }
  think(dt: number, g: Game): void {
    const B = C.cepillo, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.over = approach(this.over, this.state === 'down' ? 1 : 0, dt * 6);
    switch (this.state) {
      case 'idle': case 'return': this.brake(dt, 30); if (!p.dead && !g.story?.busy && this.seesPlayer(g, B.range)) { this.state = 'chase'; this.timer = 0.5; g.emit('alert', this.center); g.story?.tip('cepillo'); } break;
      case 'chase': {
        if (p.dead || d > B.lose) { this.state = 'idle'; break; } this.face(p.pos.x, p.pos.z, 7, dt); const far = d > 9 ? 1 : d < 5 ? -0.7 : 0, x = dx / d * far - dz / d * 0.8 * this.side, z = dz / d * far + dx / d * 0.8 * this.side, b = this.blocked(g, x, z, 1.4); if (b) this.side *= -1; this.steer(b ? 0 : x * B.walk, b ? 0 : z * B.walk, 34, dt);
        if (this.timer <= 0 && d < 13 && Math.abs(p.pos.y - this.pos.y) < 1.6 && g.takeToken(this)) { this.state = 'windup'; this.timer = B.windup; g.emit('aim', this.center); g.emit('jack', this.center, { kind: 'cerdas' }); } break;
      }
      case 'windup': { this.brake(dt, 60); const t = lead(g, this.pos, B.speed); this.face(t.x, t.z, 9, dt); if (this.timer <= 0) { const f = this.forward; this.way = f; this.state = 'charge'; this.timer = B.time; this.struck = false; this.attackId++; g.emit('dash', this.center, { kind: 'enemy' }); } break; }
      case 'charge': {
        this.vel.x = this.way.x * B.speed; this.vel.z = this.way.z * B.speed; this.parryT = Math.max(this.parryT, d < 3.4 ? 0.12 : 0); if (!this.struck && d < this.radius + p.radius + 0.65 && Math.abs(p.pos.y - this.pos.y) < 1.1 && !p.dead) this.struck = p.hurt(B.damage, this.center, g, { attacker: this }) !== 'ignored';
        const b = this.onGround ? this.blocked(g, this.way.x, this.way.z, 1.6) : null; if (b === 'wall' || this.wall && this.wall.x * this.way.x + this.wall.z * this.way.z < -0.5) { g.emit('slam', this.center, { r: 1.6, kind: 'muro' }); this.flip(g); break; } if (b === 'ledge' || this.timer <= 0) { this.state = 'recover'; this.timer = 0.6; g.releaseToken(this); } break;
      }
      case 'recover': this.brake(dt, 26); if (this.timer <= 0) { this.state = 'chase'; this.timer = g.rng.range(0.7, 1.5); } break;
      case 'down': if (this.onGround) this.brake(dt, 20); if (this.timer <= 0) { this.vel.y = 9; this.onGround = false; this.state = 'chase'; this.timer = 0.8; } break;
    }
  }
}

type Trick = 'swat' | 'leap' | 'sweep' | 'bite' | 'hiss' | 'dark';
/** Por dónde ronda cuando nadie lo molesta (en ejes de la casa). */
const ROUND: [number, number][] = [[-13, -11], [3, -13], [5, 7], [-4, 14], [-15, 6]];
/** Puede estar en lo alto de la casa pero no en el suelo: hasta aquí llegan sus zarpas. */
const REACH_UP = 4.6;

/** El Gato de la bruja, con la pupila del Ojo en cada iris. */
export class Cat extends Enemy {
  readonly boss: string; get haunted(): boolean { return false; }
  /** Zarpa que pega: 0 izquierda, 1 derecha, 2 las dos. */ arm = 0; /** Dónde cae la zarpa. */ mark: V3 | null = null; /** Boca abierta (0…1). */ mouth = 0; /** A oscuras (0…1): solo se le ven los ojos. */ dark = 0; /** Agachado, contoneándose. */ crouch = 0; /** Ovillo con el que se distrae. */ yarn: { pos: V3; vel: V3; spin: number; cd: number } | null = null; /** Libre de la mirada del Ojo (0…1): las pupilas se le vuelven redondas. */ free = 0; /** Paradas seguidas. */ broken = 0;
  private chain = 0; private cd = 1; private last: Trick = 'hiss'; private struck = false; private from: V3 = { x: 0, y: 0, z: 0 }; private way: Dir = { x: 0, z: 1 }; private lost2 = 0; private leg = 0; private side = 1; private pounces = 0; private balls = 0; private press = 0; private halved = false; private seenAt: V3 | null = null; private hum = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 1.5, 4.2, C.gato.hp); this.type = 'gato'; this.knockMult = 0; this.boss = s.arena ? 'El Gato de la bruja' : ''; if (s.arena) { this.state = 'drop'; this.timer = 1.1; this.flying = true; this.pos.y += 16; this.yaw = yawOf(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z); this.yarn = { pos: fromLair(RUG.x - 5, 0.75, RUG.z - 4), vel: { x: 0, y: 0, z: 0 }, spin: 0, cd: 4 }; } else { this.state = 'nap'; this.yaw = 2.4; } }
  /** El que ronda: no se le puede vencer todavía. */ get prowler(): boolean { return !this.spawn.arena; }
  get heavy(): boolean { return true; }
  get asleep(): boolean { return this.state === 'drop' || this.state === 'purr'; }
  get concealed(): boolean { return this.state === 'hidden' || this.state === 'purr' || this.state === 'vanish' || this.state === 'eyes'; }
  get open(): boolean { return this.state === 'stagger' || this.state === 'crash' || this.state === 'play'; }
  get note(): { text: string; color: string } | null {
    if (this.prowler) return null; if (this.open) return { text: this.state === 'play' ? 'El ovillo lo distrae: ahora' : 'Aturdido: golpea sin parar', color: '#ffe27a' };
    switch (this.state) {
      case 'windup': case 'biteWarn': return { text: 'Ataca cuando le brille la zarpa para pararla', color: '#ffd84a' }; case 'crouch': return { text: 'Se contonea: va a saltar. Apártate al final', color: '#ff8a7a' }; case 'sweepWarn': case 'sweep': return { text: '¡La cola! Salta', color: '#ff6a5a' }; case 'recoil': return { text: `Parada ${this.broken} de ${C.gato.poise}`, color: '#ffe27a' };
      case 'hiss': return { text: 'Bolas de pelo: muévete de lado', color: '#ff9a5a' }; case 'vanish': case 'eyes': return { text: 'A oscuras: mira dónde se encienden los ojos', color: '#a8e4ff' }; case 'ambush': return { text: '¡Ahora! Páralo o esquiva', color: '#ffd84a' };
    } return this.rage ? { text: 'Empuja el ovillo hacia él: no puede evitarlo', color: '#ffb0c8' } : { text: 'Acecha: no le des la espalda', color: '#d8d4e0' };
  }
  private go(s: string, t: number): void { this.state = s; this.timer = t; this.struck = false; }
  onHurt(g: Game): void { if (this.prowler && (this.state === 'nap' || this.state === 'round')) this.spot(g); }
  takeDamage(dmg: number, dir: Dir, _knock: number, g: Game, o: DamageOpts): void {
    if (this.dead || this.concealed || this.state === 'ending' || this.state === 'drop') return;
    if (this.prowler) { g.emit('block', { ...this.center, y: this.pos.y + 2 }); if (this.t - this.hum > 2.5) { this.hum = this.t; g.emit('text', { ...this.pos, y: this.pos.y + 4.8 }, { text: 'Ni lo ha notado', color: '#d8d4e0' }); } this.onHurt(g); return; }
    if (this.parryT > 0 && !this.open && !o.melee && !['drenaje', 'burn', 'eco', 'loro', 'espinas', 'charco'].includes(o.source) && dist2(g.player.pos, this.pos) < C.gato.reach + 1.5) { const p = g.player; g.emit('parry', { x: (this.pos.x + p.pos.x) / 2, y: p.pos.y + 1.2, z: (this.pos.z + p.pos.z) / 2 }, { text: '¡Parry!' }); p.invulnT = Math.max(p.invulnT, 0.3); p.gainMana(1); g.hitstop = Math.max(g.hitstop, 0.12); this.onParried(g); return; }
    if (!this.open && o.source !== 'drenaje' && o.source !== 'burn') this.press++; super.takeDamage(Math.round(dmg * (this.open ? C.gato.openMult : 1)), dir, 0, g, { ...o, stun: 0, lift: undefined, fling: undefined }); if (this.dead || (this.state as string) === 'ending') return;
    if (!this.halved && this.hp < this.maxHp * 0.5) { this.halved = this.rage = true; g.emit('text', { ...this.pos, y: this.pos.y + 5 }, { text: '¡Apaga las velas de un bufido!', color: '#a8e4ff' }); this.begin(g, 'dark'); }
  }
  onParried(g: Game): void {
    const S = C.gato; this.parryT = 0; this.broken++; this.chain = 0; this.press = 0; const f = this.forward; this.vel.x = -f.x * 11; this.vel.z = -f.z * 11; g.emit('dread', this.center, { kind: 'maullido' });
    if (this.state === 'ambush' || this.broken >= S.poise) { this.broken = 0; this.dark = Math.min(this.dark, 0.6); this.flying = false; g.emit('text', { ...this.pos, y: this.pos.y + 5 }, { text: '¡Panza arriba!', color: '#ffd24a' }); g.emit('quake', this.pos, { r: 4 }); g.hitstop = Math.max(g.hitstop, 0.18); this.go('stagger', S.poiseTime); } else this.go('recoil', S.recoil);
  }
  die(g: Game): void { if (this.lost || !g.story || this.prowler) { super.die(g); return; } if (this.state === 'ending') return; this.hp = 1; this.go('ending', 2.6); this.parryT = this.flash = 0; this.mark = null; this.flying = false; this.vel = { x: 0, y: 0, z: 0 }; g.releaseToken(this); g.setLock(null); for (const q of g.projectiles) if (q.owner === 'enemy') q.dead = true; }

  update(dt: number, g: Game): void {
    super.update(dt, g); if (this.dead) return; const dim = this.state === 'vanish' || this.state === 'eyes' || this.state === 'ambush'; this.dark = approach(this.dark, dim ? 1 : 0, dt * (dim ? 1.6 : 0.9)); this.mouth = approach(this.mouth, ['hiss', 'bite', 'biteWarn', 'ambush', 'recoil'].includes(this.state) ? 1 : this.state === 'nap' || this.state === 'purr' ? 0 : 0.08, dt * 7); this.crouch = approach(this.crouch, this.state === 'crouch' || this.state === 'stalk' && this.timer > 0 ? 1 : 0, dt * 5);
    if (this.prowler) return; const m = fromLair(RUG.x, 0, RUG.z), x = this.pos.x - m.x, z = this.pos.z - m.z, l = Math.hypot(x, z), R = RUG.r - 1.6; if (l > R) { this.pos.x = m.x + x / l * R; this.pos.z = m.z + z / l * R; } if (!this.flying && this.pos.y < m.y) this.pos.y = m.y; if (!g.story?.busy) this.wool(dt, g);
  }
  /** El ovillo rueda si lo golpeas; si pasa cerca de él mientras acecha, no lo puede evitar. */
  private wool(dt: number, g: Game): void {
    const y = this.yarn, p = g.player, Y = C.gato.yarn; if (!y) return; y.cd -= dt; const v = Math.hypot(y.vel.x, y.vel.z); y.pos.x += y.vel.x * dt; y.pos.z += y.vel.z * dt; y.spin += v * dt / 0.75; const k = Math.exp(-0.9 * dt); y.vel.x *= k; y.vel.z *= k; const m = fromLair(RUG.x, 0, RUG.z), x = y.pos.x - m.x, z = y.pos.z - m.z, l = Math.hypot(x, z), R = RUG.r - 1.4; if (l > R) { y.pos.x = m.x + x / l * R; y.pos.z = m.z + z / l * R; const n = (y.vel.x * x + y.vel.z * z) / l; if (n > 0) { y.vel.x -= 1.7 * n * x / l; y.vel.z -= 1.7 * n * z / l; } }
    const d = dist2(p.pos, y.pos); if (p.kit.atk && d < 2.6 && !p.dead && v < 9) { const a = Math.sin(p.yaw), b = Math.cos(p.yaw); y.vel = { x: a * 15, y: 0, z: b * 15 }; g.emit('jack', y.pos, { kind: 'lana' }); g.story?.tip('ovillo'); } else if (d < 1.2 && p.speed > 4) { y.vel.x += p.vel.x * 0.12; y.vel.z += p.vel.z * 0.12; }
    if (y.cd <= 0 && v > 4 && dist2(y.pos, this.pos) < Y.range && (this.state === 'chase' || this.state === 'crouch' || this.state === 'windup')) { y.cd = Y.every; this.parryT = 0; this.chain = 0; this.go('play', Y.time); g.releaseToken(this); g.emit('text', { ...this.pos, y: this.pos.y + 5 }, { text: '¡El ovillo!', color: '#ffb0c8' }); }
  }
  /** Zarpazo o mordisco delante: alcance, daño y media apertura. */
  private claw(g: Game, reach: number, dmg: number, half: number, up = 3.2): boolean { const p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (p.dead || d > reach + p.radius || p.pos.y > this.pos.y + up || p.pos.y < this.pos.y - 2 || d > 1.6 && Math.abs(wrap(yawOf(dx, dz) - this.yaw)) > half) return false; return p.hurt(dmg, this.center, g, { attacker: this }) !== 'ignored'; }
  think(dt: number, g: Game): void { this.timer -= dt; if (g.story?.has('arena:gato') && this.prowler) { this.state = 'purr'; this.pos = fromLair(BED.x, 0.5, BED.z); this.yaw = 2.2; this.vel = { x: 0, y: 0, z: 0 }; this.free = 1; return; } if (this.prowler) this.prowl(dt, g); else this.fight(dt, g); }

  // --- Ronda por la cocina ---
  private spot(g: Game): void { if (g.story?.busy) return; this.go('stalk', 0.55); this.lost2 = 0; g.emit('alert', { ...this.pos, y: this.pos.y + 4.6 }); g.emit('dread', this.center, { kind: 'maullido' }); g.story?.tip('gato'); }
  /** ¿Lo ve? Solo a ras de suelo, dentro de la cocina y si nada lo tapa. */
  private spies(g: Game, r: number): boolean { const p = g.player, q = toLair(p.pos); return !p.dead && lairAt(p.pos) === 'cocina' && q.y < REACH_UP && q.z < 21 && dist2(p.pos, this.pos) < r && g.physics.sees({ x: this.pos.x, y: this.pos.y + 3.6, z: this.pos.z }, p.center); }
  /** ¿Está escondido detrás de un agujero, cerca de su boca? */
  private peep(g: Game): V3 | null { const p = toLair(g.player.pos), h = HOLES; for (const [x, z, on] of [[26, (h.ratonera[0] + h.ratonera[1]) / 2, p.x > 26 && p.x < 31.5 && Math.abs(p.z - 12.2) < 3], [26, (h.tabla[0] + h.tabla[1]) / 2, p.x > 26 && p.x < 31.5 && Math.abs(p.z + 12.8) < 3 && !!g.story?.has('gate:tabla')]] as const) if (on && p.y < 3) return fromLair(x, 0, z); return null; }
  private jam = 0; private bend = 0; private was: V3 = { x: 0, y: 0, z: 0 };
  /** Va hacia un punto. Si algo lo frena, salta por encima cuando es bajo o lo rodea. */
  private walk(x: number, z: number, v: number, dt: number, g: Game): number {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, gone = dist2(this.pos, this.was) / Math.max(dt, 1e-4); this.was = { ...this.pos }; this.jam = d > 2 && gone < v * 0.35 ? this.jam + dt : Math.max(0, this.jam - dt * 2); this.bend = Math.max(0, this.bend - dt);
    if (this.jam > 0.22 && this.onGround) { this.jam = 0; const u = { x: dx / d, z: dz / d }; if (this.bend <= 0 && !g.physics.cast({ x: this.pos.x, y: this.pos.y + 3.4, z: this.pos.z }, u.x, 0, u.z, 5)) { this.vel = { x: u.x * 9, y: 21, z: u.z * 9 }; this.onGround = false; } else { this.side *= -1; this.bend = 0.75; } }
    if (!this.onGround) return d; const a = yawOf(dx, dz) + (this.bend > 0 ? this.side * 1.25 : 0), ux = Math.sin(a), uz = Math.cos(a); this.face(this.pos.x + ux * 4, this.pos.z + uz * 4, 4.6, dt); this.steer(ux * v, uz * v, 40, dt); return d;
  }
  private prowl(dt: number, g: Game): void {
    const S = C.gato, p = g.player, d = dist2(p.pos, this.pos), s = g.story, awake = !!s && Object.keys(s.data.flags).some((k) => k.startsWith('remedio:')); if (s?.has('olla')) { this.state = 'hidden'; this.vel = { x: 0, y: 0, z: 0 }; return; } if (this.state === 'hidden') this.go('nap', 0);
    if (s?.busy) { this.brake(dt, 40); return; }
    switch (this.state) {
      // Dormido en la alfombra: el ruido lo despierta. Con el primer ingrediente en el bolsillo ya no vuelve a dormirse
      case 'nap': this.brake(dt, 40); if (awake) { this.go('round', 0); break; } if (!p.dead && lairAt(p.pos) === 'cocina' && (d < 5.4 || d < 19 && (p.sprinting || p.dashT > 0 || !!p.kit.atk || p.kit.riding) && Math.abs(p.pos.y - this.pos.y) < 9)) this.spot(g); break;
      case 'round': case 'idle': case 'return': { this.state = 'round'; const [x, z] = ROUND[this.leg], q = fromLair(x, 0, z); if (this.walk(q.x, q.z, S.walk, dt, g) < 2.4) { this.leg = (this.leg + 1) % ROUND.length; if (!awake && this.leg === 0) this.go('nap', 0); } if (this.spies(g, p.sprinting || p.kit.riding ? S.sight * 1.4 : S.sight) && (Math.abs(wrap(yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw)) < 1.25 || d < 7)) this.spot(g); break; }
      case 'stalk': {
        if (this.timer > 0) { this.brake(dt, 50); this.face(p.pos.x, p.pos.z, 9, dt); break; } const sees = this.spies(g, 60); if (sees) { this.lost2 = 0; this.seenAt = { ...p.pos }; } else this.lost2 += dt; const hole = this.peep(g);
        if (hole && dist2(this.pos, hole) < 15) { if (this.walk(hole.x - 3.4, hole.z, S.chase, dt, g) < 1.6) { this.mark = hole; this.go('paw', 1.1); } break; } if (this.lost2 > 2 || !this.seenAt) { this.go('look', 2.6); g.emit('dread', this.center, { kind: 'olfatea' }); break; }
        const t = sees ? p.pos : this.seenAt; this.walk(t.x, t.z, S.chase, dt, g); if (!sees) break; if (d < S.reach - 0.8) { this.arm = g.rng.chance(0.5) ? 0 : 1; this.go('windup', S.warn * 1.1); g.emit('aim', this.center); } else if (d < 12 && d > 7 && this.cd <= 0 && Math.abs(wrap(yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw)) < 0.5) { this.cd = 3.4; this.go('crouch', S.crouch); } this.cd -= dt; break;
      }
      // Mete la zarpa en el agujero: avisa, barre y se aburre
      case 'paw': this.brake(dt, 60); this.face(this.mark!.x + 4, this.mark!.z, 9, dt); this.arm = 1; if (this.timer < 0.5 && !this.struck) { this.struck = true; g.emit('bite', this.mark!, { kind: 'latigo' }); g.emit('quake', this.mark!, { r: 2 }); if (this.peep(g) && dist2(p.pos, this.mark!) < 5) p.hurt(S.swat, this.mark!, g, {}); } if (this.timer <= 0) { if (this.peep(g) && g.rng.chance(0.65)) this.go('paw', 1.3); else { this.mark = null; this.go('look', 2); } } break;
      case 'look': this.brake(dt, 30); this.yaw += Math.sin(this.t * 1.7) * dt * 1.6; if (this.spies(g, S.sight)) this.spot(g); else if (this.timer <= 0) { this.leg = 0; this.go('round', 0); } break;
      default: this.attack(dt, g, d); if (this.state === 'chase') this.go('stalk', 0);
    }
  }

  // --- Lo que hace con las zarpas (rondando y peleando) ---
  private attack(dt: number, g: Game, d: number): void {
    const S = C.gato, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, q = this.rage ? 0.8 : 1;
    switch (this.state) {
      case 'windup': { const k = this.timer > 0.24 && d > 3.4 ? S.speed : 0; this.steer(dx / d * k, dz / d * k, 60, dt); this.face(p.pos.x, p.pos.z, this.timer < 0.13 ? 2 : 9, dt); const f = this.forward, r = clamp(d, 2.6, S.reach - 0.6); this.mark = { x: this.pos.x + f.x * r, y: this.pos.y, z: this.pos.z + f.z * r }; if (this.timer < S.parryAt) this.parryT = Math.max(this.parryT, this.timer + 0.05); if (this.timer <= 0) { this.go('axe', 0.3); this.attackId++; this.vel.x = f.x * 7; this.vel.z = f.z * 7; g.emit('bite', this.center, { kind: 'latigo' }); if (this.arm === 2) g.emit('quake', this.mark, { r: 3 }); } break; }
      case 'axe': this.brake(dt, 36); if (!this.struck && this.timer < 0.25 && this.timer > 0.06) this.struck = this.claw(g, S.reach, this.arm === 2 ? S.slam : S.swat, this.arm === 2 ? 0.55 : 0.95); if (this.timer <= 0) { if (this.chain > 0 && d < S.reach + 4) { this.chain--; this.arm = this.chain === 0 ? 2 : 1 - this.arm; this.go('windup', S.warn * (this.arm === 2 ? 0.95 : 0.66) * q); } else { this.mark = null; this.rest(this.prowler ? 0.7 : S.rest * q); } } break;
      // Se agazapa y se contonea: el salto cae donde estés, no donde estabas
      case 'crouch': this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 10, dt); if (this.timer <= 0) { const t = lead(g, this.pos, S.leap); let x = t.x, z = t.z; const l = Math.hypot(x - this.pos.x, z - this.pos.z) || 1, k = Math.min(1, S.leapMax / l); x = this.pos.x + (x - this.pos.x) * k; z = this.pos.z + (z - this.pos.z) * k; this.from = { ...this.pos }; this.mark = { x, y: this.pos.y, z }; this.go('leap', S.leapTime); this.flying = true; this.attackId++; g.emit('dash', this.center, { kind: 'enemy' }); g.emit('dread', this.center, { kind: 'maullido' }); } break;
      case 'leap': {
        const m = this.mark!, k = clamp(1 - this.timer / S.leapTime, 0, 1), a = this.from, h = Math.min(5, 1.6 + Math.hypot(m.x - a.x, m.z - a.z) * 0.24); this.vel = { x: 0, y: 0, z: 0 }; const to = { x: a.x + (m.x - a.x) * k, z: a.z + (m.z - a.z) * k }, mv = g.physics.move(this.capsule, { ...this.pos, y: this.pos.y + 0.2 }, to.x - this.pos.x, 0, to.z - this.pos.z, false); this.pos.x += mv.x; this.pos.z += mv.z; this.pos.y = a.y + h * 4 * k * (1 - k); this.parryT = k > 0.6 ? Math.max(this.parryT, 0.06) : 0;
        if (!this.struck && k > 0.55) this.struck = this.claw(g, 3, S.pounce, 1.4, 3.6); if (this.timer <= 0) { this.pos.y = a.y; this.flying = false; g.emit('quake', this.pos, { r: S.ring }); if (!this.struck && !p.dead && p.onGround && dist2(p.pos, this.pos) < S.ring && Math.abs(p.pos.y - this.pos.y) < 1.2) p.hurt(S.shock, this.pos, g, {}); this.mark = null; if (this.prowler) { this.rest(0.8); break; } if (this.struck || !g.rng.chance(this.rage ? 0.35 : 0.2)) { if (d < S.reach && g.rng.chance(0.6)) { this.arm = g.rng.chance(0.5) ? 0 : 1; this.chain = 1; this.go('windup', S.warn * 0.8 * q); } else this.rest(S.rest * q); } else this.rest(S.rest * 1.6); } break;
      }
      case 'recover': this.brake(dt, 40); if (this.timer <= 0) this.state = 'chase'; break;
      default: this.state = 'chase';
    }
  }
  private rest(t: number): void { this.go('recover', t); this.cd = this.prowler ? 2.4 : 0.15; }

  // --- La pelea ---
  private begin(g: Game, m: Trick): void {
    const S = C.gato, q = this.rage ? 0.8 : 1; this.last = m; this.mark = null; switch (m) {
      case 'swat': this.arm = g.rng.chance(0.5) ? 0 : 1; this.chain = this.rage ? 3 : 2; this.go('windup', S.warn * q); g.emit('aim', this.center); break; case 'leap': this.go('crouch', S.crouch * q); g.emit('aim', this.center); break; case 'sweep': this.go('sweepWarn', S.sweepWarn * q); g.emit('aim', this.center); break;
      case 'bite': this.go('biteWarn', S.biteWarn * q); g.emit('aim', this.center); break; case 'hiss': this.balls = this.rage ? 5 : 3; this.go('hiss', 0.7); g.emit('dread', this.center, { kind: 'bufido' }); break; case 'dark': this.pounces = this.rage ? 3 : 2; this.broken = 0; this.go('vanish', 1.3); g.emit('dread', this.center, { kind: 'bufido' }); g.emit('fizzle', { ...this.pos, y: this.pos.y + 3 }, { kind: 'vapor', color: '#2a2238', r: 5 }); g.setLock(null); break;
    }
  }
  private pick(g: Game, d: number): void {
    const list: [Trick, number][] = [['swat', d < 9 ? 3.4 : 0.8], ['leap', d > 6 ? 3 : 0.8], ['sweep', d < 5.4 ? 1.4 + this.press * 0.5 : 0], ['bite', d < 8 ? 1.7 : 0.4], ['hiss', d > 6 ? 1.7 : 0.6], ['dark', this.rage ? 0.8 : 0]]; let sum = 0; for (const l of list) { if (l[0] === this.last) l[1] *= l[0] === 'dark' ? 0 : 0.35; sum += l[1]; } let r = g.rng.range(0, sum); for (const [m, w] of list) { r -= w; if (r <= 0) { this.press = 0; this.begin(g, m); return; } } this.begin(g, 'swat');
  }
  /** Un punto del borde de la alfombra. */
  private edge(a: number): V3 { return fromLair(RUG.x + Math.sin(a) * (RUG.r - 2), 0, RUG.z + Math.cos(a) * (RUG.r - 2)); }
  private fight(dt: number, g: Game): void {
    const S = C.gato, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, q = this.rage ? 0.8 : 1; this.cd -= dt; this.press = Math.max(0, this.press - dt * 0.8); if (p.dead) { if (!this.flying) this.brake(dt, 40); return; }
    switch (this.state) {
      case 'drop': { this.vel = { x: 0, y: 0, z: 0 }; const k = clamp(1 - this.timer / 1.1, 0, 1), y = fromLair(0, 0, 0).y; this.pos.y = y + 16 * (1 - k * k); if (this.timer <= 0) { this.pos.y = y; this.flying = false; g.emit('quake', this.pos, { r: 6 }); g.emit('dread', this.center, { kind: 'maullido' }); this.go('recover', 0.7); g.story?.catWakes(this); } break; }
      case 'ending': this.brake(dt, 40); this.free = approach(this.free, 1, dt * 0.5); if (this.timer <= 0) { const A = g.arenas.active; if (A) A.settle(g); else super.die(g); } break;
      case 'chase': case 'idle': case 'return': {
        // Da vueltas a tu alrededor, cada vez más cerca
        this.state = 'chase'; this.face(p.pos.x, p.pos.z, this.rage ? 7 : 5, dt); if (g.rng.chance(dt * 0.6)) this.side *= -1; const v = this.rage ? S.fury : S.speed, r = d > 5.4 ? 1 : d < 3 ? -0.6 : 0; this.steer((dx / d * r + dz / d * this.side * 0.7) * v, (dz / d * r - dx / d * this.side * 0.7) * v, 40, dt); if (this.cd <= 0) this.pick(g, d); break;
      }
      case 'recoil': this.brake(dt, 30); if (this.timer <= 0) this.rest(0.1); break;
      case 'stagger': case 'crash': this.brake(dt, 24); if (this.timer <= 0) { this.last = 'swat'; this.begin(g, d < 6 ? 'sweep' : 'leap'); } break;
      case 'play': { const y = this.yarn!; const l = dist2(y.pos, this.pos); this.face(y.pos.x, y.pos.z, 8, dt); this.steer(l > 2.6 ? (y.pos.x - this.pos.x) / l * 8 : 0, l > 2.6 ? (y.pos.z - this.pos.z) / l * 8 : 0, 50, dt); if (l < 3 && Math.floor(this.t * 3) !== Math.floor((this.t - dt) * 3)) { this.arm = 1 - Math.min(1, this.arm); const a = g.rng.range(0, 6.28); y.vel = { x: Math.sin(a) * 3, y: 0, z: Math.cos(a) * 3 }; g.emit('jack', y.pos, { kind: 'lana' }); } if (this.timer <= 0) this.rest(0.1); break; }
      case 'sweepWarn': this.brake(dt, 50); if (this.timer <= 0) { this.go('sweep', S.sweepTime); g.emit('bite', this.center, { kind: 'latigo' }); } break;
      case 'sweep': this.brake(dt, 40); this.yaw += dt * (2 * Math.PI / S.sweepTime) * this.side; if (!this.struck && d < S.sweepReach && p.pos.y < this.pos.y + 1.2 && Math.abs(wrap(yawOf(dx, dz) - this.yaw - Math.PI)) < 0.7) this.struck = p.hurt(S.sweep, this.center, g, {}) !== 'ignored'; if (this.timer <= 0) this.rest(S.rest * q); break;
      case 'biteWarn': this.steer(-dx / d * 3, -dz / d * 3, 40, dt); this.face(p.pos.x, p.pos.z, 11, dt); if (this.timer < S.parryAt) this.parryT = Math.max(this.parryT, this.timer + 0.05); if (this.timer <= 0) { const t = lead(g, this.pos, S.lunge), a = yawOf(t.x - this.pos.x, t.z - this.pos.z); this.yaw = a; this.way = { x: Math.sin(a), z: Math.cos(a) }; this.go('bite', 0.3); this.attackId++; g.emit('bite', this.center, { kind: 'hacha' }); } break;
      case 'bite': this.vel.x = this.way.x * S.lunge; this.vel.z = this.way.z * S.lunge; this.parryT = Math.max(this.parryT, 0.04); if (!this.struck) this.struck = this.claw(g, 3.6, S.bite, 0.9); if (this.timer <= 0) { this.brake(dt, 500); this.parryT = 0; if (this.rage && !this.struck && g.rng.chance(0.6)) { this.begin(g, 'swat'); this.chain = 1; } else this.rest(S.rest * q); } break;
      // Bufa y escupe bolas de pelo que ruedan
      case 'hiss': this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer <= 0) { if (this.balls-- <= 0) { this.rest(S.rest * q); break; } const f = this.forward, o = { x: this.pos.x + f.x * 3, y: this.pos.y + 2.6, z: this.pos.z + f.z * 3 }, t = lead(g, o, S.ballSpeed), a = yawOf(t.x - o.x, t.z - o.z) + (this.balls % 2 ? 0.16 : -0.12) * (this.balls > 1 ? 1 : 0), G = 26, T = clamp(d / S.ballSpeed, 0.35, 1.1); g.projectiles.push(new Projectile({ kind: 'rock', owner: 'enemy', pos: o, vel: { x: Math.sin(a) * S.ballSpeed, y: (p.pos.y - o.y) / T + G * T / 2, z: Math.cos(a) * S.ballSpeed }, gravity: G, bounces: 3, radius: 0.55, damage: S.ball, range: 34, tint: 9, source: this })); g.emit('hurl', o, { kind: 'pelo' }); this.timer = 0.28; } break;
      // A oscuras: desaparece, se le encienden los ojos en el borde y salta. Pararlo lo tumba
      case 'vanish': this.brake(dt, 60); if (this.timer <= 0) { this.ambush(g); } break;
      case 'eyes': this.vel = { x: 0, y: 0, z: 0 }; this.face(p.pos.x, p.pos.z, 20, dt); if (this.timer <= 0) { this.from = { ...this.pos }; const t = lead(g, this.pos, S.leap); this.mark = { x: t.x, y: this.pos.y, z: t.z }; this.go('ambush', S.ambush); this.attackId++; g.emit('dash', this.center, { kind: 'enemy' }); g.emit('dread', this.center, { kind: 'maullido' }); } break;
      case 'ambush': {
        const k = clamp(1 - this.timer / S.ambush, 0, 1), a = this.from, m = this.mark!; if (k < 0.45) { m.x += (p.pos.x - m.x) * Math.min(1, dt * 6); m.z += (p.pos.z - m.z) * Math.min(1, dt * 6); } this.vel = { x: 0, y: 0, z: 0 }; this.flying = true; this.pos.x = a.x + (m.x - a.x) * k; this.pos.z = a.z + (m.z - a.z) * k; this.pos.y = a.y + 2.4 * 4 * k * (1 - k); this.parryT = k > 0.52 ? Math.max(this.parryT, 0.06) : 0; if (!this.struck && k > 0.6) this.struck = this.claw(g, 3.2, S.pounce, 1.6, 3.6);
        if (this.timer <= 0) { this.pos.y = a.y; this.flying = false; this.parryT = 0; g.emit('quake', this.pos, { r: 3 }); this.mark = null; if (--this.pounces > 0) { this.go('vanish', 0.5); break; } if (this.struck) this.rest(S.rest); else { this.go('crash', S.crash); g.emit('text', { ...this.pos, y: this.pos.y + 5 }, { text: '¡Se ha estampado!', color: '#ffe27a' }); } } break;
      }
      default: this.attack(dt, g, d);
    }
  }
  private ambush(g: Game): void { const p = toLair(g.player.pos), a = Math.atan2(p.x - RUG.x, p.z - RUG.z) + Math.PI + g.rng.range(-0.9, 0.9), e = this.edge(a); this.pos = { ...e }; this.go('eyes', C.gato.eyes * (this.pounces === 1 ? 0.85 : 1)); g.emit('dread', this.center, { kind: 'olfatea' }); }
}
