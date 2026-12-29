import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, turnTo, yawOf, type V3 } from '../../core/math.ts';
import { Actor } from '../actor.ts';
import { hazardAt, hazardNear, type Spawn } from '../level.ts';
import type { Game } from '../game.ts';
import { Projectile } from '../projectile.ts';
import { atPeace, keen, Mind } from './mind.ts';

export interface DamageOpts { source: string; melee?: boolean; lift?: number; stun?: number; fling?: number }
type Dir = { x: number; z: number };
/** Destino de un enemigo lanzado con el gancho. */
export interface Hurl { kind: 'enemigo' | 'muro' | 'suelo'; at: V3; foe: Enemy | null }
/** Cuánto aprietan los enemigos de una tierra. */
export interface Fierce { sight: number; speed: number; haste: number; warn: number; tokens: number; pack: number }
const CALM: Fierce = { sight: 1, speed: 1, haste: 1, warn: 1, tokens: 0, pack: 0 };
let nextId = 1;

export class Enemy extends Actor {
  readonly id = nextId++;
  type: Spawn['type'] = 'patroller';
  hp = 1; maxHp = 1;
  state = 'idle';
  timer = 0;
  home: V3;
  spawn: Spawn;
  stun = 0;
  stunCd = 0;
  /** Destello al recibir daño y barra de vida visible. */
  flash = 0; showHp = 0;
  /** > 0: el ataque en curso se puede bloquear con un tajo. */
  parryT = 0;
  attackId = 0;
  /** Lanzado por los aires: daña a los enemigos con los que choca. */
  flung = 0;
  private flungHit = new Set<Enemy>(); private hurled: Hurl | null = null;
  scale = 1;
  knockMult = 1;
  /** Demasiado pesado para tirar de él: el gancho lleva al Artificiero hasta allí. */
  get heavy(): boolean { return this.scale > 1.4; }
  /** Vive en el agua: no se ahoga y ve a quien bucea. */ aquatic = false; /** Dentro de una burbuja de las mareas (s) y cuándo cayó en la última. */ bubbleT = 0; bubbleAt = -99;
  /** Se mueve por su cuenta, sin gravedad ni choques. */
  flying = false;
  /** Jefe: su nombre para la barra grande, lo que la explica, lo que grita y si está furioso. */
  readonly boss: string = ''; speech: { text: string; t: number } | null = null; rage = false; get note(): { text: string; color: string } | null { return null; }
  /** Desaparece sin dejar monedas (arañitas que se cansan). */
  lost = false;
  /** Frenado por vapores o ácido, y encantado: pelea de tu lado. */
  slowT = 0; charmT = 0; /** Manchado de pintura: conduce mejor la electricidad. */ paintT = 0; private charmCd = 0;
  /** Atado con seda por el Titiritero: hilos y lo que duran. */ silk: { n: number; t: number; cut: boolean } | null = null; /** Pegado a un telar. */ stuckT = 0;
  /** Arrastrado por los hilos: choca con quien pille. */ dragged(t: number): void { this.flung = t; this.flungHit.clear(); }
  /** Ardiendo (garras del Lobo-Dragón): segundos que le quedan. */ burnT = 0; private burnTick = 0;
  ignited(t: number): void { this.burnT = Math.max(this.burnT, t); }
  /** Congelado en un cubo de hielo que se puede pisar. */
  iceT = 0; private block: (() => void) | null = null;
  /** Lo que era antes de ser rana. */
  origin: Spawn['type'] | null = null;
  /** Poseído por la mirada del Ojo: aguanta más y lanza esquirlas. */
  possessed = false; /** Lleva encima la pupila del Ojo. */ get haunted(): boolean { return this.possessed || this.cursed; } /** El Ojo mira esta tierra y quien la pisa no lleva su amuleto: aguanta y pega mucho más. */ cursed = false; /** Segundos que le quedan yendo a por quien el Ojo le ha señalado. */ huntT = 0; /** Cuánto más lejos persigue de lo normal. */ get chaseMult(): number { return this.huntT > 0 && this.cursed ? C.gaze.reach : 1; } /** ¿Está sin pelear? */ get resting(): boolean { return atPeace(this.state); }
  /** Tierra en la que vive, y su fiereza de siempre. */ homeland = ''; calmFierce: Fierce = CALM; private shardT = 2;
  possess(): void { this.possessed = true; this.hp = this.maxHp = Math.round(this.maxHp * C.possessed.hpMult); }
  private haunt(dt: number, g: Game): void {
    const P = C.possessed, p = g.player; this.shardT -= dt; if (this.shardT > 0) return; if (p.dead || this.concealed || g.story?.busy || !this.seesPlayer(g, P.shardRange)) { this.shardT = 0.4; return; }
    this.shardT = P.shardEvery; g.story?.tip('poseido'); const c = { ...this.center, y: this.center.y + 0.35 }, d = { x: p.center.x - c.x, y: p.center.y - c.y, z: p.center.z - c.z }, l = Math.hypot(d.x, d.y, d.z) || 1;
    g.projectiles.push(new Projectile({ kind: 'spark', owner: 'enemy', pos: c, radius: 0.24, damage: P.shardDamage, range: 22, tint: 1, vel: { x: d.x / l * P.shardSpeed, y: d.y / l * P.shardSpeed, z: d.z / l * P.shardSpeed } })); g.emit('spark', c, { a: 1 });
  }
  /** Fiereza de su tierra. */ fierce: Fierce = CALM; get wild(): boolean { return this.fierce !== CALM; }
  /** Te ha visto: avisa a los suyos, que dejan lo que hacían. */
  /** Cómo decide (común a todos). */ readonly mind = new Mind(); /** Ha empezado a pelear: que lo sepan los suyos. */ shout(g: Game): void { this.rally(g); }
  protected rally(g: Game): void { const r = this.fierce.pack; if (r > 0) for (const e of g.enemies) if (e !== this && !e.dead && e.wild && !e.concealed && !e.spawn.arena === !this.spawn.arena && dist2(e.pos, this.pos) < r && Math.abs(e.pos.y - this.pos.y) < 8 && !e.boss) { e.mind.called = true; e.onHurt(g); } }
  /** Camuflado: ni se fija ni atrae la puntería. */
  get concealed(): boolean { return false; }
  /** Su cuerpo corta el paso y la vista. */
  get solid(): boolean { return false; }
  t = Math.random() * 10;

  constructor(g: Game, s: Spawn, radius: number, height: number, hp: number) {
    super(g.physics, { x: s.x, y: s.y ?? (g.physics.ground(s.x, 60, s.z, 100)?.y ?? 0) + 0.05, z: s.z }, radius, height);
    this.home = { ...this.pos }; this.spawn = s;
    this.hp = this.maxHp = hp;
    this.yaw = g.rng.range(-Math.PI, Math.PI);
  }

  think(_dt: number, _g: Game): void {}
  onParried(g: Game): void { this.stun = Math.max(this.stun, 0.9); this.parryT = 0; g.releaseToken(this); }
  onHurt(_g: Game): void {}
  /** Deja de esconderse, si estaba escondido. */
  reveal(g: Game): void { this.onHurt(g); }
  /** Le devuelven una baya explosiva. */
  berryBack(p: Projectile, g: Game): void { this.takeDamage(p.damage, { x: 0, z: 0 }, 6, g, { source: 'seed' }); }

  update(dt: number, g: Game): void {
    if (this.stuckT > 0) { this.stuckT -= dt; dt *= C.puppeteer.loomSlow; } else if (this.slowT > 0) { this.slowT -= dt; dt *= 0.55; } if (this.silk) dt *= 1 - C.puppeteer.threadSlow * this.silk.n;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt); this.showHp = Math.max(0, this.showHp - dt);
    this.stunCd = Math.max(0, this.stunCd - dt); this.paintT = Math.max(0, this.paintT - dt); this.parryT = Math.max(0, this.parryT - dt);
    if (this.iceT > 0) { this.burnT = 0; this.iced(dt, g); return; }
    if (this.burnT > 0) { this.burnT -= dt; this.burnTick -= dt; if (this.burnTick <= 0) { this.burnTick = 0.5; this.takeDamage(C.wolfdragon.burn / 2, { x: 0, z: 0 }, 0, g, { source: 'burn' }); if (this.dead) return; } }
    if (this.bubbleT > 0) { this.bubbleT -= dt; this.vel.x *= Math.exp(-4 * dt); this.vel.z *= Math.exp(-4 * dt); if (!this.flying) { this.vel.y = C.physics.gravity * dt + (this.bubbleT > 0.25 ? 1.1 : 0); this.onGround = false; } if (this.bubbleT <= 0) g.emit('bubble', this.center, { kind: 'pop' }); }
    else if (this.stun > 0 || C.enemies.frozen) {
      this.stun = Math.max(0, this.stun - dt);
      if (this.onGround) this.brake(dt, 30);
    } else if (this.charmT > 0) this.befriend(dt, g); else { const k = this.mind.before(this, dt, g); if (k > 0) this.think(dt * k, g); this.mind.drift = this.mind.tilt = null; this.mind.pace = 1; if (this.possessed) this.haunt(dt, g); }
    if (this.flying) { this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt; return; }
    this.vel.y = Math.max(-C.physics.maxFall, this.vel.y - C.physics.gravity * dt);
    if (this.flung > 0) this.updateFlung(dt, g);
    this.integrate(dt, g.physics); if (this.hurled) this.land(g);
    if (!this.dead && (!this.aquatic && hazardAt(g.level, this.pos) || this.pos.y < -30)) this.die(g);
  }

  /** La pintura azul lo hiela; a los grandes solo los frena. */
  freeze(t: number, g: Game): void {
    if (this.dead) return; g.releaseToken(this); if (this.spawn.elite) { this.slowT = Math.max(this.slowT, C.painter.eliteSlow); g.emit('text', this.center, { text: '¡Frío!', color: '#a8e4ff' }); return; }
    if (this.iceT <= 0) g.emit('text', this.center, { text: '¡Helado!', color: '#a8e4ff' }); this.iceT = t; this.parryT = 0; this.vel = { x: 0, y: 0, z: 0 };
  }
  private iced(dt: number, g: Game): void {
    this.iceT -= dt; this.vel = { x: 0, y: 0, z: 0 }; const r = this.radius + 0.3, h = this.height * this.scale + 0.25, p = g.player.pos;
    // El cubo se vuelve sólido en cuanto no hay nadie dentro.
    if (!this.block && (dist2(p, this.pos) > r + g.player.radius + 0.05 || p.y > this.pos.y + h - 0.1)) { this.block = g.physics.gate({ x: this.pos.x, y: this.pos.y + h / 2 - 0.05, z: this.pos.z }, r * 2, h, r * 2, 0, true); g.physics.commit(); }
    if (this.iceT <= 0) { this.thaw(); g.emit('paint', this.center, { kind: 'deshielo', r }); }
  }
  thaw(): void { this.iceT = 0; this.block?.(); this.block = null; }
  /** Encantado: va a por el enemigo más cercano y le pega. */
  private befriend(dt: number, g: Game): void {
    this.charmT -= dt; this.charmCd -= dt; this.parryT = 0; g.releaseToken(this); if (this.charmT <= 0) { this.onHurt(g); return; }
    let t: Enemy | null = null, bd = 15; for (const e of g.enemies) { const d = dist2(e.pos, this.pos); if (e !== this && !e.dead && !e.concealed && e.charmT <= 0 && d < bd) { bd = d; t = e; } }
    const goal = t ?? g.player, d = dist2(goal.pos, this.pos), stop = t ? t.radius + this.radius + 0.7 : 3.4, v = d > stop ? 7 : 0; this.face(goal.pos.x, goal.pos.z, 9, dt); const x = (goal.pos.x - this.pos.x) / (d || 1), z = (goal.pos.z - this.pos.z) / (d || 1);
    if (this.flying) { this.vel = { x: x * v, y: clamp((goal.pos.y + 1 - this.pos.y) * 3, -6, 6), z: z * v }; } else { const b = v && this.onGround ? this.blocked(g, x, z, 4) : null; if (b === 'wall') this.vel.y = 19; this.steer(b === 'ledge' ? 0 : x * v, b === 'ledge' ? 0 : z * v, 40, dt); }
    if (t && d < stop + 0.5 && this.charmCd <= 0) { this.charmCd = 0.8; t.takeDamage(C.alchemist.charmDamage, { x, z }, 8, g, { source: 'encanto' }); }
  }
  /** Sale despedido hacia un enemigo o un muro, o va de cabeza al suelo. */
  launchAt(to: Hurl, g: Game): void {
    const A = C.artificer, G = C.physics.gravity, dx = to.at.x - this.pos.x, dz = to.at.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.hurled = to; this.flungHit.clear(); this.onGround = false; this.stun = Math.max(this.stun, 1.4);
    if (to.kind === 'suelo') { this.flung = 1.5; this.vel = { x: dx / 0.62, y: 17, z: dz / 0.62 }; } else { const T = Math.max(0.12, d / A.throwSpeed), dy = (to.foe ? to.foe.pos.y : this.pos.y + 0.6) - this.pos.y; this.flung = T + 0.5; this.vel = { x: dx / T, y: dy / T + G * T / 2, z: dz / T }; }
    g.emit('hurl', this.center, { kind: to.kind, text: to.kind === 'enemigo' ? '¡Contra ellos!' : to.kind === 'muro' ? '¡Al muro!' : '¡Al suelo!' });
  }
  private land(g: Game): void {
    const h = this.hurled!, A = C.artificer; if (this.dead) { this.hurled = null; return; }
    if (h.kind === 'suelo') { if (this.vel.y < 2 && !this.onGround) this.vel.y = Math.min(this.vel.y, -30); if (!this.onGround) return; this.hurled = null; this.flung = 0; g.emit('slam', this.pos, { r: A.slamRadius, kind: 'suelo' }); g.areaDamage(this.pos, A.slamRadius, A.slamDamage, 10, 'bomba', 9); }
    else if (this.wall && this.vel.x * this.wall.x + this.vel.z * this.wall.z < -4) { const w = this.wall; this.hurled = null; this.flung = 0; g.emit('slam', this.center, { r: 2, kind: 'muro' }); g.hitstop = Math.max(g.hitstop, 0.07); this.vel = { x: w.x * 5, y: 6, z: w.z * 5 }; this.takeDamage(A.wallDamage, w, 0, g, { source: 'bomba', stun: 1.6 }); }
    else if (this.flung <= 0) this.hurled = null;
  }
  private updateFlung(dt: number, g: Game): void {
    this.flung -= dt;
    if (this.onGround && this.flung < 0.8 && !this.hurled) this.flung = 0;
    for (const e of g.enemies) {
      if (e === this || e.dead || this.flungHit.has(e) || dist2(e.pos, this.pos) > e.radius + this.radius + 0.3 || Math.abs(e.pos.y - this.pos.y) > 1.6) continue;
      this.flungHit.add(e);
      if (this.hurled) { const A = C.artificer, v = { x: this.vel.x / (this.speed || 1), z: this.vel.z / (this.speed || 1) }; this.hurled = null; this.flung = 0; g.emit('slam', e.center, { r: 2.4, kind: 'enemigo' }); g.hitstop = Math.max(g.hitstop, 0.08); e.takeDamage(A.throwDamage, v, 14, g, { source: 'bomba', stun: 1 }); this.vel = { x: -v.x * 5, y: 7, z: -v.z * 5 }; this.takeDamage(A.throwDamage * 0.6, { x: 0, z: 0 }, 0, g, { source: 'bomba', stun: 1.2 }); return; }
      e.takeDamage(15, { x: this.vel.x / (this.speed || 1), z: this.vel.z / (this.speed || 1) }, 8, g, { source: 'flung' });
    }
  }

  takeDamage(dmg: number, dir: Dir, knock: number, g: Game, o: DamageOpts): void {
    if (this.dead) return;
    if (o.source !== 'seed' && o.source !== 'flung') dmg = Math.round(dmg * g.player.power * (this.iceT > 0 ? C.painter.shatter : 1));
    if (this.cursed) dmg = Math.max(1, Math.round(dmg * C.gaze.guard));
    if (o.source === 'brocha' || o.source === 'paint' || o.source === 'pintura') this.paintT = 6;
    this.hp -= dmg;
    if (o.source !== 'drenaje') this.flash = 0.12; this.showHp = 4;
    if (o.melee && this.hp > 0 && !this.boss && g.player.amulets.has('hilos')) g.tangle(this);
    // Los golpes empujan un poco, pero no interrumpen (como en RE·IMAGE).
    let k = knock * C.enemies.knockScale * this.knockMult * (this.cursed ? C.gaze.poise : 1);
    if (o.melee && this.stunCd <= 0 && g.rng.chance(C.enemies.meleeStunChance * (this.cursed ? C.gaze.poise : 1))) {
      this.stun = C.enemies.meleeStunTime; this.stunCd = C.enemies.meleeStunCooldown; k = knock;
      g.releaseToken(this);
      g.emit('stun', this.center, { text: '¡Aturdido!' });
    }
    if (o.stun) { this.stun = Math.max(this.stun, o.stun * (this.cursed ? 0.55 : 1)); g.releaseToken(this); }
    if (this.flying) k = 0;
    if (o.fling && !this.flying) { this.flung = 1.2; this.flungHit.clear(); k = o.fling; this.vel.y = o.fling * 0.75; this.onGround = false; }
    this.vel.x += dir.x * k; this.vel.z += dir.z * k;
    if (o.lift && !this.flying) { this.vel.y = o.lift; this.onGround = false; }
    g.emit('hit', this.center, { a: dmg, kind: o.source });
    this.onHurt(g); this.mind.hurt(this, g);
    if (this.hp <= 0) this.die(g);
  }

  die(g: Game): void {
    this.dead = true;
    g.releaseToken(this);
    g.emit('kill', this.center, { kind: this.type, r: this.radius * this.scale });
  }

  /** Deja de perseguir y aparece en su sitio (empieza una escena o una sala a la que no está invitado). */
  sendHome(g: Game): void { if (this.dead || this.state === 'hidden') return; g.releaseToken(this); this.parryT = 0; this.pos = { ...this.home }; this.vel = { x: 0, y: 0, z: 0 }; this.state = 'idle'; }

  // --- Ayudas de movimiento ---
  brake(dt: number, rate: number): void { this.steer(0, 0, rate, dt); }
  steer(vx: number, vz: number, rate: number, dt: number): void {
    const D = this.mind.drift; vx *= this.mind.pace; vz *= this.mind.pace; if (D) { vx += D.x; vz += D.z; }
    const dx = vx - this.vel.x, dz = vz - this.vel.z, l = Math.hypot(dx, dz) || 1, s = approach(0, l, rate * dt) / l;
    this.vel.x += dx * s; this.vel.z += dz * s;
  }
  face(x: number, z: number, rate: number, dt: number): void { const T = this.mind.tilt; if (T) { x += T.x; z += T.z; } this.yaw = turnTo(this.yaw, yawOf(x - this.pos.x, z - this.pos.z), rate * dt); }
  get forward(): Dir { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; }
  /** ¿Se puede avanzar? 'wall', 'ledge' (borde o peligro) o null. */
  blocked(g: Game, x: number, z: number, maxDrop = 2.2): 'wall' | 'ledge' | null {
    const l = Math.hypot(x, z);
    if (l < 0.01) return null;
    x /= l; z /= l;
    const h = g.physics.cast({ x: this.pos.x, y: this.pos.y + 0.55, z: this.pos.z }, x, 0, z, this.radius + 1);
    if (h && h.ny < 0.6) return 'wall';
    const r = this.radius + 0.9, px = this.pos.x + x * r, pz = this.pos.z + z * r;
    if (!this.aquatic && hazardNear(g.level, { x: px, y: this.pos.y, z: pz }, 1)) return 'ledge';
    return g.physics.ground(px, this.pos.y + 1, pz, maxDrop + 1) ? null : 'ledge';
  }
  seesPlayer(g: Game, range: number): boolean {
    range *= keen(this);
    return !g.player.dead && (!g.player.diving || this.aquatic) && dist2(this.pos, g.player.pos) < range && Math.abs(g.player.pos.y - this.pos.y) < 9 &&
      g.physics.sees({ x: this.pos.x, y: this.pos.y + this.height * 0.8, z: this.pos.z }, g.player.center);
  }
  /** Daño al jugador si está delante y a su altura. */
  strike(g: Game, range: number, dmg: number): boolean {
    const p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (p.dead || d > range + p.radius || Math.abs(p.pos.y - this.pos.y) > 1.7 * this.scale) return false;
    const f = this.forward;
    if (d > 0.7 && (dx * f.x + dz * f.z) / d < 0.35) return false;
    return p.hurt(dmg, this.center, g, { attacker: this }) !== 'ignored';
  }
}
