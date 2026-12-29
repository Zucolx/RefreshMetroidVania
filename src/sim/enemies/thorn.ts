// Bosque espinoso: zarzas que cortan el paso y arden en cadena, rosales que
// respiran, goblins pálidos con tirachinas y la bruja, con su escoba, su jaula
// y el Esgrimista cubriéndoos las espaldas.
import { CONFIG as C } from '../../data/config.ts';
import { approach, clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Zone } from '../zone.ts';
import { Enemy, type DamageOpts } from './enemy.ts';

/** Lo que prende las plantas. */
export const FIRE = new Set(['fuego', 'fire', 'brasa', 'burn']);

/** Zarza: sólida, pincha al tocarla. Se corta a golpes o arde, y el fuego salta a la de al lado. */
export class Bramble extends Enemy {
  /** 0 → 1 al brotar. */ grow = 1; /** Segundos que le quedan ardiendo. */ burning = 0; private spread = 0; private gate: (() => void) | null = null; private pricked = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.85, 1.9, C.bramble.hp); this.type = 'bramble'; this.flying = true; this.knockMult = 0; if (s.summoned || g.time > 1) this.grow = 0; }
  /** Ni se fija ni atrae la puntería: es un obstáculo. */
  get concealed(): boolean { return true; }
  get solid(): boolean { return true; }
  get heavy(): boolean { return true; }
  freeze(): void {}
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { if (FIRE.has(o.source)) { this.ignite(g); return; } if (this.burning <= 0) super.takeDamage(d, dir, k, g, { source: o.source }); }
  ignite(g: Game): void { if (this.burning > 0 || this.dead) return; this.burning = C.bramble.burn; this.spread = C.bramble.spread; g.emit('burn', { ...this.pos, y: this.pos.y + 0.8 }, { r: 1, kind: 'zarza' }); g.story?.tip('zarza'); }
  thaw(): void { super.thaw(); this.gate?.(); this.gate = null; }
  update(dt: number, g: Game): void {
    this.stun = this.slowT = this.charmT = 0; super.update(dt, g); if (this.dead) return; const p = g.player, d = dist2(p.pos, this.pos), dy = p.pos.y - this.pos.y; this.grow = Math.min(1, this.grow + dt * 2.4); this.pricked -= dt;
    if (this.burning > 0) {
      const was = this.burning; this.burning -= dt; if (this.spread > 0 && (this.spread -= dt) <= 0) this.pass(g);
      if (this.burning <= 0) { this.lost = true; this.die(g); } else if (Math.floor(was * 8) !== Math.floor(this.burning * 8)) g.emit('ember', { ...this.pos, y: this.pos.y + 0.6 }, { a: 1 }); return;
    }
    for (const q of g.projectiles) if (q.kind === 'fire' && !q.dead && dist2(q.pos, this.pos) < 1.3 && Math.abs(q.pos.y - this.pos.y - 0.9) < 1.6) { q.dead = true; g.emit('fizzle', q.pos, { color: '#ffb35a' }); this.ignite(g); return; }
    // Se vuelve sólida en cuanto no hay nadie dentro y hay alguien cerca a quien le importe.
    if (!this.gate && this.grow > 0.8 && d < 32 && d > this.radius + p.radius + 0.05) { this.gate = g.physics.gate({ x: this.pos.x, y: this.pos.y + 0.85, z: this.pos.z }, this.radius * 1.9, 1.9, this.radius * 1.9, 0, true); g.physics.commit(); }
    if (this.grow > 0.6 && this.pricked <= 0 && !p.dead && d < this.radius + p.radius + 0.18 && dy < 2.15 && dy > -1.6 && !g.story?.busy) { this.pricked = 0.7; p.hurt(C.bramble.damage, this.center, g, { attacker: this }); }
  }
  /** El fuego pasa a las vecinas y, si toca, a un corazón de zarza. */
  private pass(g: Game): void { const R = C.bramble.reach; for (const e of g.enemies) if (e instanceof Bramble && e !== this && dist2(e.pos, this.pos) < R && Math.abs(e.pos.y - this.pos.y) < 4) e.ignite(g); g.props.scorch(g, this.pos, R); }
  die(g: Game): void { if (this.dead) return; this.gate?.(); this.gate = null; super.die(g); g.physics.commit(); }
}

/** Rosal que respira: parece uno más hasta que te acercas. Lanza una liana recta; se esquiva de lado o se corta con un golpe a tiempo. */
export class VineTreant extends Enemy {
  /** Largo de la liana (m) y hacia dónde va. */ vine = 0; aim: V3 = { x: 0, y: 0, z: 1 }; private cd = 1; private struck = false;
  constructor(g: Game, s: Spawn) { super(g, s, 0.75, 2.4, C.vinetreant.hp); this.type = 'vinetreant'; this.state = 'hidden'; this.knockMult = 0.25; }
  get concealed(): boolean { return this.state === 'hidden'; }
  get heavy(): boolean { return true; }
  private wake(g: Game): void { if (this.state !== 'hidden') return; this.state = 'wake'; this.timer = 0.6; g.emit('alert', this.center); g.emit('pop', this.center, { r: 1, kind: 'petalos' }); g.story?.tip('rosal'); }
  onHurt(g: Game): void { this.wake(g); }
  takeDamage(d: number, dir: { x: number; z: number }, k: number, g: Game, o: DamageOpts): void { super.takeDamage(FIRE.has(o.source) ? d * 2 : d, dir, k, g, { ...o, lift: 0, fling: 0 }); }
  /** Dónde nace la liana. */
  get root(): V3 { const f = this.forward; return { x: this.pos.x + f.x * 0.6, y: this.pos.y + 1.15, z: this.pos.z + f.z * 0.6 }; }
  onParried(g: Game): void { super.onParried(g); this.stun = 0; this.state = 'stagger'; this.timer = 1.3; g.releaseToken(this); g.emit('parry', this.root, { text: '¡Liana cortada!' }); g.hitstop = Math.max(g.hitstop, 0.1); }
  think(dt: number, g: Game): void {
    const S = C.vinetreant, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01; this.timer -= dt; this.cd -= dt; if (this.state !== 'idle') this.brake(dt, 30);
    switch (this.state) {
      case 'hidden': if (!g.story?.busy && this.seesPlayer(g, S.reveal)) this.wake(g); return;
      case 'wake': this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer <= 0) this.state = 'idle'; return;
      case 'stagger': this.vine = Math.max(0, this.vine - 60 * dt); if (this.timer <= 0) { this.state = 'idle'; this.cd = 0.8; } return;
      case 'windup': {
        // Sigue al jugador hasta el último instante y entonces ya no corrige: ahí se esquiva.
        if (this.timer > 0.2) { this.face(p.pos.x, p.pos.z, 7, dt); const o = this.root, c = p.center, l = dist3(c, o) || 1; this.aim = { x: (c.x - o.x) / l, y: clamp((c.y - o.y) / l, -0.6, 0.6), z: (c.z - o.z) / l }; } else this.parryT = Math.max(this.parryT, this.timer + 0.2);
        if (this.timer <= 0) { this.state = 'lash'; this.timer = S.reach / S.speedOut + 0.28; this.vine = 0.5; this.struck = false; this.attackId++; g.emit('whip', this.root, { kind: 'liana' }); } return;
      }
      case 'lash': {
        this.vine = Math.min(S.reach, this.vine + S.speedOut * dt); const o = this.root, c = p.center, t = clamp((c.x - o.x) * this.aim.x + (c.y - o.y) * this.aim.y + (c.z - o.z) * this.aim.z, 0, this.vine), off = Math.hypot(o.x + this.aim.x * t - c.x, o.y + this.aim.y * t - c.y, o.z + this.aim.z * t - c.z);
        if (!this.struck && !p.dead && t > 0.4) { const a = p.kit.atk; if (a && a.t < a.dur * 0.8 && off < 1.5) { this.onParried(g); p.gainMana(1); return; } if (off < 0.8) this.struck = p.hurt(S.damage, this.center, g, { attacker: this }) !== 'ignored'; }
        if (this.timer <= 0) this.state = 'retract'; return;
      }
      case 'retract': this.vine = Math.max(0, this.vine - 34 * dt); if (this.vine <= 0) { this.state = 'idle'; this.cd = S.cooldown * g.rng.range(0.85, 1.2); g.releaseToken(this); } return;
    }
    if (p.dead || d > S.range * 2) { this.brake(dt, 30); return; } this.face(p.pos.x, p.pos.z, 4, dt);
    if (this.cd <= 0 && d < S.range && this.seesPlayer(g, S.range) && g.takeToken(this)) { this.state = 'windup'; this.timer = S.windup; g.emit('aim', { ...this.center, y: this.center.y + 0.8 }); return; }
    const b = this.blocked(g, dx, dz); if (d > 6.5 && !b && dist2(this.pos, this.home) < 16) this.steer(dx / d * S.speed, dz / d * S.speed, 12, dt); else this.brake(dt, 20);
  }
}

/** Goblin pálido: tirachinas en arco, guarda la distancia y huye si te acercas; arrinconado, dispara a bocajarro. */
export class PaleGoblin extends Enemy {
  private cd: number; private hopCd = 0; /** Disparo a bocajarro. */ close = false; private strafe: number;
  constructor(g: Game, s: Spawn) { super(g, s, 0.4, 1.35, C.palegob.hp); this.type = 'palegob'; this.cd = g.rng.range(0.6, 1.6); this.strafe = g.rng.chance(0.5) ? 1 : -1; }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'aware'; g.emit('alert', this.center); } this.hopCd = Math.min(this.hopCd, 0.1); }
  onParried(g: Game): void { super.onParried(g); this.state = 'aware'; this.cd = 1.4; }
  private shoot(g: Game): void {
    const S = C.palegob, p = g.player, f = this.forward, o = { x: this.pos.x + f.x * 0.5, y: this.pos.y + 1.05, z: this.pos.z + f.z * 0.5 }, c = p.center, G = 24, d = Math.hypot(c.x - o.x, c.z - o.z), T = this.close ? 0.2 : clamp(d / S.speedOut, 0.3, 1.1), x = c.x + p.vel.x * T * 0.35, z = c.z + p.vel.z * T * 0.35;
    g.projectiles.push(new Projectile({ kind: 'rock', owner: 'enemy', pos: o, vel: { x: (x - o.x) / T, y: (c.y - o.y) / T + G * T / 2, z: (z - o.z) / T }, gravity: G, radius: 0.2, damage: S.damage, range: 40, source: this })); g.emit('throw', o, { kind: 'tirachinas' });
  }
  think(dt: number, g: Game): void {
    const S = C.palegob, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, x = dx / d, z = dz / d; this.timer -= dt; this.cd -= dt; this.hopCd -= dt; const sees = this.seesPlayer(g, S.range);
    if (this.state === 'idle') { this.brake(dt, 20); if (sees && !g.story?.busy) { this.state = 'aware'; g.emit('alert', this.center); g.story?.tip('palido'); } return; }
    if (p.dead || d > S.leash * this.chaseMult || dist2(this.pos, this.home) > S.leash * this.chaseMult) { this.state = 'idle'; g.releaseToken(this); return; }
    if (this.state === 'aim') { if (this.onGround) this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 11, dt); if (this.timer < 0.16) this.parryT = Math.max(this.parryT, this.timer + 0.1); if (this.timer <= 0) { this.shoot(g); this.state = 'aware'; this.cd = S.cooldown * g.rng.range(0.8, 1.25); } return; }
    if (d < S.flee && this.onGround) {
      const b = this.blocked(g, -x, -z); if (b) { // Sin salida: de lado si puede y, si no, a bocajarro
        if (!this.blocked(g, z * this.strafe, -x * this.strafe) && d > 2.6) { this.steer(z * this.strafe * S.run, -x * this.strafe * S.run, 50, dt); this.yaw = yawOf(this.vel.x, this.vel.z); return; } this.strafe *= -1; this.brake(dt, 50); if (this.cd <= 0.5) { this.state = 'aim'; this.timer = 0.26; this.close = true; g.emit('aim', this.center, { text: '¡Ah!' }); } return; }
      this.steer(-x * S.run, -z * S.run, 50, dt); this.yaw = yawOf(this.vel.x, this.vel.z); if (this.hopCd <= 0) { this.hopCd = g.rng.range(1.2, 2.6); this.vel.y = 13; this.onGround = false; g.emit('jump', this.pos, { kind: 'enemy' }); } return;
    }
    if (!this.onGround) return; this.face(p.pos.x, p.pos.z, 9, dt);
    if (this.cd <= 0 && sees) { this.state = 'aim'; this.timer = S.aim; this.close = false; g.emit('aim', this.center); return; }
    const r = d > S.keep + 2 ? 1 : 0; let vx = x * r + z * this.strafe * 0.4, vz = z * r - x * this.strafe * 0.4; if (g.rng.chance(dt * 0.5)) this.strafe *= -1; if (this.blocked(g, vx, vz)) { this.strafe *= -1; vx = vz = 0; } this.steer(vx * S.walk, vz * S.walk, 26, dt);
  }
}

/** La jaula que cuelga de la escoba: no recibe daño, cuenta los golpes. */
export class Cage extends Enemy {
  witch: Witch | null = null; /** Sacudida tras un golpe. */ shake = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 0.85, 1.6, 1e6); this.type = 'cage'; this.flying = true; this.state = 'idle'; this.t = 0; }
  get heavy(): boolean { return true; }
  get concealed(): boolean { const w = this.witch; return !w || w.state === 'falling' || w.state === 'fallen' || w.state === 'ending' || w.cageCd > 1; }
  freeze(): void {}
  onParried(): void {}
  takeDamage(_d: number, _k: { x: number; z: number }, _n: number, g: Game): void { this.witch?.cageHit(g, this); }
  update(dt: number): void { this.t += dt; this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt); if (!this.witch || this.witch.dead) this.dead = this.lost = true; }
}

/** El Esgrimista a vuestro lado: para lo que os lanzan y, de vez en cuando, se tira a por ella. */
export class FencerAlly extends Enemy {
  witch: Witch | null = null; private blockCd = 1; private thrustCd = 4; private hitIt = false; /** Lianas que se lo llevan (s) o null. */ pulled: number | null = null; private aim: V3 = { x: 0, y: 0, z: 1 };
  constructor(g: Game, s: Spawn) { super(g, s, 0.42, 1.75, 999); this.type = 'fencer'; this.state = 'chase'; }
  get concealed(): boolean { return true; }
  freeze(): void {}
  takeDamage(): void {}
  touchesSphere(): boolean { return false; }
  pullOut(g: Game): void { if (this.pulled !== null) return; this.pulled = 0; this.state = 'recover'; this.flying = true; this.vel = { x: 0, y: 0, z: 0 }; g.emit('text', this.center, { text: '¡Aguantad!', color: '#7ad8ff' }); g.emit('whip', this.center, { kind: 'liana' }); }
  update(dt: number, g: Game): void {
    if (this.pulled !== null) { this.pulled += dt; this.t += dt; if (this.pulled > 0.7) this.pos.y += (this.pulled - 0.7) * 34 * dt; if (this.pos.y > this.home.y + 22) this.dead = this.lost = true; return; }
    if (!this.witch || this.witch.dead) { this.dead = this.lost = true; return; } super.update(dt, g);
  }
  think(dt: number, g: Game): void {
    const W = this.witch!, S = C.witch, p = g.player; this.timer -= dt; this.blockCd -= dt; this.thrustCd -= dt; if (W.state === 'ending' || W.state === 'wait') { this.brake(dt, 40); return; }
    // Se cruza delante de lo que va hacia ti
    if (this.blockCd <= 0 && this.state !== 'lunge' && !p.dead) { const o = g.projectiles.find((q) => q.owner === 'enemy' && !q.dead && dist3(q.pos, p.center) < 5 && q.vel.x * (p.pos.x - q.pos.x) + q.vel.z * (p.pos.z - q.pos.z) > 0); if (o) { o.dead = true; const l = Math.hypot(o.vel.x, o.vel.z) || 1; this.pos = { x: o.pos.x + o.vel.x / l * 0.6, y: this.home.y, z: o.pos.z + o.vel.z / l * 0.6 }; this.yaw = yawOf(-o.vel.x, -o.vel.z); this.state = 'recover'; this.timer = 0.45; this.blockCd = S.allyBlock; this.vel = { x: 0, y: 0, z: 0 }; g.emit('parry', { ...this.center, y: this.center.y + 0.3 }, { text: '¡Bloqueado!' }); return; } }
    switch (this.state) {
      case 'load': this.brake(dt, 50); this.face(W.pos.x, W.pos.z, 10, dt); if (this.timer <= 0) { const c = W.center, o = this.center, l = dist3(c, o) || 1; this.aim = { x: (c.x - o.x) / l, y: (c.y - o.y) / l, z: (c.z - o.z) / l }; this.state = 'lunge'; this.timer = Math.min(0.5, l / 32); this.hitIt = false; this.flying = true; g.emit('dash', this.center, { kind: 'enemy' }); } return;
      case 'lunge': this.vel = { x: this.aim.x * 32, y: this.aim.y * 32, z: this.aim.z * 32 }; if (!this.hitIt && dist3(this.center, W.center) < 2.2) { this.hitIt = true; this.timer = Math.min(this.timer, 0.05); W.takeDamage(S.allyThrust, { x: this.aim.x, z: this.aim.z }, 0, g, { source: 'aliado' }); g.emit('text', W.center, { text: '¡Estocada!', color: '#7ad8ff' }); } if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.9; this.flying = false; this.vel = { x: this.aim.x * 5, y: 2, z: this.aim.z * 5 }; } return;
      case 'recover': if (this.onGround) this.brake(dt, 30); if (this.timer <= 0 && this.onGround) this.state = 'chase'; return;
    }
    const a = yawOf(p.pos.x - W.pos.x, p.pos.z - W.pos.z) + 0.9, to = { x: p.pos.x + Math.sin(a) * 2.6, z: p.pos.z + Math.cos(a) * 2.6 }, dx = to.x - this.pos.x, dz = to.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01, v = d > 0.8 ? Math.min(9, d * 3) : 0; this.steer(dx / d * v, dz / d * v, 50, dt); this.face(W.pos.x, W.pos.z, 9, dt);
    if (this.thrustCd <= 0 && W.state !== 'falling') { this.state = 'load'; this.timer = 0.6; this.thrustCd = g.rng.range(6, 8.5); g.emit('chargeReady', this.pos, { color: '#9fe6ff' }); }
  }
}

type Brew = 'verde' | 'roja' | 'morada';
export const BREWS: Record<Brew, string> = { verde: '#6ad46a', roja: '#ff4a3a', morada: '#b06aff' };
const CYCLE: Record<'1' | '2', string[]> = { 1: ['semillas', 'fuego', 'pocion', 'hadas', 'pasada', 'fuego', 'pocion', 'pasada'], 2: ['fuego', 'semillas', 'espinas', 'pocion', 'pasada', 'fuego', 'hadas', 'espinas', 'semillas', 'pasada', 'pocion'] };
/** La bruja: vuela en su escoba con la jaula colgando. Tres golpes a la jaula, o pararla en una pasada, y cae. */
export class Witch extends Enemy {
  readonly boss = 'La bruja del bosque espinoso'; rage = false; speech: { text: string; t: number } | null = null; cage: Cage | null = null; ally: FencerAlly | null = null; cageHits = 0; cageCd = 0;
  /** Lo que mueve la escena final: tamaño de la bola de fuego, si ha caído, cuánto arde, jaula suelta. */ finale: { ball: number; fallen: boolean; burn: number; gone: boolean; cage: V3 | null; open: boolean } | null = null;
  /** Espinas que van a brotar: dónde y cuánto falta. */ marks: { x: number; z: number; t: number }[] = [];
  private cd = 1.4; private step = 0; private a = 0; private count = 0; private casting = ''; /** Pociones lanzadas: van rotando para que salgan todas. */ private brewed = -1; private from: V3 = { x: 0, y: 0, z: 0 }; private struck = false; private sayT = 0; /** Inclinación al volar. */ lean = 0;
  constructor(g: Game, s: Spawn) { super(g, s, 1.1, 2.7, C.witch.hp); this.type = 'witch'; this.flying = true; this.knockMult = 0; this.yaw = Math.PI; this.state = 'idle'; const A = g.level.arenas.find((k) => k.id === s.arena) ?? this.pos; /* Todo gira alrededor del centro de su claro, no de donde aparece. */ this.home = { x: A.x, y: this.pos.y, z: A.z }; this.pos.y += C.witch.height; }
  get heavy(): boolean { return true; }
  freeze(): void {}
  talk(text: string, t = 2.6): void { this.speech = { text, t }; }
  get note(): { text: string; color: string } | null { return this.state === 'fallen' || this.state === 'falling' ? { text: '¡En el suelo! Todo le hace la mitad más de daño', color: '#9fffd0' } : this.state === 'swoop' || this.state === 'ready' ? { text: 'Pasa rasante: golpéala cuando brille y caerá', color: '#ffd76a' } : this.cageHits ? { text: `Jaula: ${this.cageHits} de ${C.witch.cageHits}`, color: '#ffe9a8' } : { text: this.rage ? 'Furiosa. Golpea la jaula o párala en una pasada' : 'Golpea la jaula tres veces y caerá', color: '#d8c0ff' }; }
  /** Presentación: la lanza la historia, o empieza sin más. */
  onHurt(g: Game): void { if (this.state !== 'idle') return; this.state = 'wait'; this.cage = g.spawn({ type: 'cage', x: this.pos.x, z: this.pos.z, y: this.pos.y - 3, arena: this.spawn.arena, summoned: true }) as Cage; this.cage.witch = this; if (!g.story || !g.story.witchHere(this)) this.begin(g, true); }
  begin(g: Game, ally: boolean): void { this.state = 'hover'; this.cd = 1.3; if (!ally || this.ally) return; const p = g.player.pos; this.ally = new FencerAlly(g, { type: 'fencer', x: p.x + 2, z: p.z - 1, y: this.home.y, arena: this.spawn.arena, summoned: true, elite: true }); this.ally.witch = this; g.enemies.push(this.ally); }
  takeDamage(d: number, dir: { x: number; z: number }, _k: number, g: Game, o: DamageOpts): void {
    if (this.dead || this.state === 'ending' || this.state === 'wait' || this.state === 'idle') return; super.takeDamage(this.state === 'fallen' ? d * C.witch.fallMult : d, dir, 0, g, { source: o.source });
    if (!this.rage && this.hp < this.maxHp / 2 && this.hp > 0 && (this.state as string) !== 'ending') { this.rage = true; this.talk('¡Fuera de mi bosque, elfo!', 2.6); g.emit('howl', this.center, { kind: 'bruja' }); this.ally?.pullOut(g); if (this.state !== 'fallen' && this.state !== 'falling') { this.state = 'laugh'; this.timer = 1.6; g.releaseToken(this); } }
  }
  /** No muere aquí: el final lo cuenta la historia. */
  die(g: Game): void { if (this.lost || !g.story) { this.state = 'ending'; super.die(g); return; } if (this.state === 'ending') return; this.hp = 1; this.state = 'ending'; this.marks = []; this.vel = { x: 0, y: 0, z: 0 }; this.speech = null; g.releaseToken(this); g.projectiles = g.projectiles.filter((p) => p.owner !== 'enemy'); g.zones = g.zones.filter((z) => !z.hostile); g.story.witchDown(this); }
  onParried(g: Game): void { this.parryT = 0; if (this.state === 'swoop' || this.state === 'ready') { this.talk('¡Mi escoba!', 1.6); this.fall(g); } }
  cageHit(g: Game, c: Cage): void {
    if (this.cageCd > 0 || ['falling', 'fallen', 'ending', 'wait', 'idle'].includes(this.state)) return; this.cageCd = 0.3; c.shake = 0.35; c.flash = 0.12; this.cageHits++; g.hitstop = Math.max(g.hitstop, 0.05); g.emit('bell', c.center, { a: 2, kind: 'jaula' }); g.emit('text', { ...c.center, y: c.center.y + 1 }, { text: `¡Clanc! ${this.cageHits}/${C.witch.cageHits}`, color: '#ffe9a8' });
    if (this.cageHits >= C.witch.cageHits) { g.emit('text', { ...this.center, y: this.center.y + 1.4 }, { text: '¡El ratón muerde la escoba!', color: '#ffd6e8' }); this.fall(g); }
  }
  private fall(g: Game): void { this.cageHits = 0; this.state = 'falling'; this.vel = { x: this.vel.x * 0.3, y: 2, z: this.vel.z * 0.3 }; g.releaseToken(this); g.hitstop = Math.max(g.hitstop, 0.1); g.emit('stun', this.center, { text: '¡Ahora!' }); g.story?.tip('bruja'); }
  update(dt: number, g: Game): void { this.stun = this.charmT = 0; this.slowT = Math.min(this.slowT, 1); super.update(dt, g);
    // Nunca cruza el anillo de espinos
    const h = this.home, x = this.pos.x - h.x, z = this.pos.z - h.z, d = Math.hypot(x, z), R = 21; if (d > R && !this.finale) { this.pos.x = h.x + x / d * R; this.pos.z = h.z + z / d * R; const out = (this.vel.x * x + this.vel.z * z) / d; if (out > 0) { this.vel.x -= out * x / d; this.vel.z -= out * z / d; } } this.hang(dt);
  }
  /** La jaula cuelga y se balancea. */
  hang(dt: number): void {
    const c = this.cage; if (!c) return; const f = this.forward, down = this.state === 'fallen' || this.state === 'falling', s = Math.sin(this.t * 2.2) * 0.28 + (c.shake > 0 ? Math.sin(this.t * 60) * 0.16 : 0), to = this.finale?.cage ?? { x: this.pos.x - f.x * (down ? 1.8 : 0.75) + f.z * s, y: down ? Math.max(this.home.y, this.pos.y - 1.6) : this.pos.y - C.witch.chain, z: this.pos.z - f.z * (down ? 1.8 : 0.75) - f.x * s }, k = 1 - Math.exp(-14 * dt); for (const q of ['x', 'y', 'z'] as const) c.pos[q] += (to[q] - c.pos[q]) * k; c.pos.y = Math.max(c.pos.y, this.home.y); c.yaw = this.yaw;
  }
  private fly(to: V3, max: number, rate: number, dt: number): void { for (const k of ['x', 'y', 'z'] as const) this.vel[k] = approach(this.vel[k], clamp((to[k] - this.pos[k]) * 2.6, -max, max), rate * dt); }

  think(dt: number, g: Game): void {
    const S = C.witch, p = g.player, h = this.home, fast = this.rage ? 0.74 : 1; this.timer -= dt; this.cageCd -= dt; this.sayT -= dt; if (this.speech && (this.speech.t -= dt) <= 0) this.speech = null;
    for (const m of this.marks) if ((m.t -= dt) <= 0) { g.emit('spikes', { x: m.x, y: h.y, z: m.z }, { r: S.thornRadius }); if (!p.dead && Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < S.thornRadius + p.radius * 0.6 && p.pos.y - h.y < 1.7) p.hurt(S.thornDamage, { x: m.x, y: h.y, z: m.z }, g, {}); } this.marks = this.marks.filter((m) => m.t > 0);
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z; this.lean = approach(this.lean, clamp(Math.hypot(this.vel.x, this.vel.z) / 14, 0, 1), dt * 3);
    switch (this.state) {
      case 'wait': case 'ending': this.vel = { x: 0, y: 0, z: 0 }; return;
      case 'laugh': this.fly({ x: h.x, y: h.y + S.height + 1, z: h.z }, 7, 30, dt); this.face(p.pos.x, p.pos.z, 6, dt); if (this.timer <= 0) { this.state = 'hover'; this.cd = 0.6; } return;
      case 'cast': this.fly({ x: this.pos.x, y: h.y + S.height, z: this.pos.z }, 4, 26, dt); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer <= 0) this.release(g); return;
      case 'fire': this.fly({ x: this.pos.x + dz * 0.3, y: h.y + S.height, z: this.pos.z - dx * 0.3 }, 3.4, 26, dt); this.face(p.pos.x, p.pos.z, 9, dt); if (this.timer > 0) return; if (this.count-- <= 0) { this.rest(g, 1.1 * fast); return; }
        this.timer = 0.36 * fast; { const f = this.forward, o = { x: this.pos.x + f.x * 1.1, y: this.pos.y + 1.2, z: this.pos.z + f.z * 1.1 }, c = p.center, T = dist3(c, o) / S.fireSpeed * 0.35, q = { x: c.x + p.vel.x * T - o.x, y: c.y - o.y, z: c.z + p.vel.z * T - o.z }, l = Math.hypot(q.x, q.y, q.z) || 1; g.projectiles.push(new Projectile({ kind: 'fire', owner: 'enemy', pos: o, vel: { x: q.x / l * S.fireSpeed, y: q.y / l * S.fireSpeed, z: q.z / l * S.fireSpeed }, radius: 0.38, damage: S.fireDamage, range: 44, source: this })); g.emit('fire', o); } return;
      case 'ready': this.fly(this.from, 15, 60, dt); this.face(p.pos.x, p.pos.z, 10, dt); if (this.timer < 0.25) this.parryT = Math.max(this.parryT, 0.3); if (this.timer <= 0) { const c = p.pos, l = Math.hypot(c.x - this.pos.x, c.z - this.pos.z) || 1; this.state = 'swoop'; this.timer = Math.min(1.7, (l + 9) / S.swoopSpeed); this.struck = false; this.attackId++; this.yaw = yawOf(c.x - this.pos.x, c.z - this.pos.z); g.emit('dash', this.center, { kind: 'enemy' }); g.emit('gust', this.center, { r: 3.2 }); } return;
      case 'swoop': { const f = this.forward, v = S.swoopSpeed * (this.rage ? 1.15 : 1); this.vel = { x: f.x * v, y: clamp((h.y + 0.9 - this.pos.y) * 6, -11, 11), z: f.z * v }; if (this.timer > 0.35) this.parryT = 0.16; if (!this.struck && !p.dead && dist2(p.pos, this.pos) < 1.7 && p.pos.y - this.pos.y < 1.9 && p.pos.y - this.pos.y > -1.6) this.struck = p.hurt(S.swoopDamage, this.center, g, { attacker: this }) !== 'ignored'; if (this.timer <= 0 || dist2(this.pos, h) > 19.5) this.rest(g, 1 * fast); return; }
      case 'falling': this.vel.x *= 1 - 2 * dt; this.vel.z *= 1 - 2 * dt; this.vel.y = Math.max(-26, this.vel.y - 60 * dt); if (this.pos.y <= h.y + 0.05) { this.pos.y = h.y; this.vel = { x: 0, y: 0, z: 0 }; this.state = 'fallen'; this.timer = S.fallTime; g.emit('slam', this.pos, { r: 2.6, kind: 'suelo' }); } return;
      case 'fallen': this.vel = { x: 0, y: 0, z: 0 }; if (this.timer <= 0) { this.state = 'rise'; this.cageCd = 5; this.talk(g.rng.chance(0.5) ? '¡Mocosos!' : '¡Mi sombrero!', 1.6); g.emit('gust', this.pos, { r: 3.6 }); if (dist2(p.pos, this.pos) < 3.6 && p.pos.y - this.pos.y < 2) { const l = Math.hypot(dx, dz) || 1; p.vel.x += dx / l * 15; p.vel.z += dz / l * 15; } } return;
      case 'rise': this.fly({ x: this.pos.x, y: h.y + S.height, z: this.pos.z }, 8, 40, dt); if (this.pos.y > h.y + S.height - 0.6) this.rest(g, 0.8); return;
    }
    // Da vueltas alrededor del claro, mirándoos
    this.a += dt * (this.rage ? 0.62 : 0.46); const r = 11.5 + Math.sin(this.t * 0.7) * 3; this.fly({ x: h.x + Math.sin(this.a) * r, y: h.y + S.height + Math.sin(this.t * 1.3) * 0.7, z: h.z + Math.cos(this.a) * r }, this.rage ? 9.5 : 7.4, 22, dt); this.face(p.pos.x, p.pos.z, 5, dt); if (p.dead) return; this.cd -= dt; if (this.cd <= 0) this.next(g);
  }
  private rest(g: Game, t: number): void { if (this.state === 'swoop') { this.vel.x *= 0.3; this.vel.z *= 0.3; } this.state = 'hover'; this.cd = t; this.a = yawOf(this.pos.x - this.home.x, this.pos.z - this.home.z); g.releaseToken(this); }
  private next(g: Game): void {
    const l = CYCLE[this.rage ? '2' : '1'], S = C.witch, h = this.home; let k = l[this.step++ % l.length]; if (k === 'hadas' && g.enemies.filter((e) => !e.dead && e.spawn.arena === this.spawn.arena && (e.type === 'fairy' || e.type === 'blackFairy')).length > 1) k = 'fuego';
    const say = (t: string): void => { if (this.sayT <= 0) { this.sayT = 5; this.talk(t, 1.8); } };
    if (k === 'fuego') { this.state = 'fire'; this.count = this.rage ? 4 : 3; this.timer = 0.5; say('¡Arded!'); g.emit('aim', { ...this.center, y: this.center.y + 1.2 }); return; }
    if (k === 'pasada') { const c = g.player.pos, a = yawOf(this.pos.x - h.x, this.pos.z - h.z); this.state = 'ready'; this.timer = 1.15 * (this.rage ? 0.85 : 1); this.from = { x: h.x + Math.sin(a) * 17, y: h.y + 2.1, z: h.z + Math.cos(a) * 17 }; void c; say('¡Apartad!'); g.emit('aim', { ...this.center, y: this.center.y + 1.2 }); return; }
    if (k === 'espinas') { this.state = 'cast'; this.casting = k; this.timer = 0.3; say('¡Bailad!'); return; }
    this.state = 'cast'; this.casting = k; this.timer = k === 'hadas' ? 0.75 : 0.5; g.emit('chargeReady', this.center, { color: '#d8a8ff' }); if (k === 'pocion') say('¡Un brebaje!'); else if (k === 'hadas') say('¡Venid, pequeñas!'); void S;
  }
  private release(g: Game): void {
    const S = C.witch, p = g.player, k = this.casting, G = 30, o = { x: this.pos.x, y: this.pos.y + 0.9, z: this.pos.z }, h = this.home, R = 20;
    const lob = (x: number, z: number): V3 => { const q = Math.hypot(x - h.x, z - h.z); if (q > R) { x = h.x + (x - h.x) * R / q; z = h.z + (z - h.z) * R / q; } const T = clamp(Math.hypot(x - o.x, z - o.z) / 15, 0.55, 1.15); return { x: (x - o.x) / T, y: (h.y + 0.2 - o.y) / T + G * T / 2, z: (z - o.z) / T }; };
    if (k === 'semillas') { const n = this.rage ? 3 : 2; for (let i = 0; i < n; i++) { const a = g.rng.range(0, 6.28), q = 1.6 + i * 1.5; g.projectiles.push(new Projectile({ kind: 'seed', owner: 'enemy', pos: { ...o }, vel: lob(p.pos.x + Math.sin(a) * q, p.pos.z + Math.cos(a) * q), gravity: G, radius: 0.26, damage: S.seedDamage, range: 80, land: (w, at) => this.sprout(w, at) })); } g.emit('throw', o, { kind: 'semilla' }); }
    else if (k === 'pocion') { const all: Brew[] = ['verde', 'roja', 'morada'], first = this.brewed < 0 ? (this.brewed = Math.floor(g.rng.range(0, 2.999))) : ++this.brewed, n = this.rage ? 2 : 1; for (let i = 0; i < n; i++) { const b = all[(first + i) % 3], j = i ? 5 : 0; g.projectiles.push(new Projectile({ kind: 'brew', owner: 'enemy', pos: { ...o }, vel: lob(p.pos.x + p.vel.x * 0.3 + g.rng.range(-j, j), p.pos.z + p.vel.z * 0.3 + g.rng.range(-j, j)), gravity: G, radius: 0.34, damage: b === 'roja' ? 0 : 4, range: 80, tint: all.indexOf(b), land: (w, at) => this.splash(w, at, b) })); } g.emit('throw', o, { kind: 'pocion' }); }
    else if (k === 'hadas') { for (const [t, s] of [['fairy', -1], ['blackFairy', 1]] as const) { const f = this.forward, e = g.spawn({ type: t, x: this.pos.x + f.z * s * 2.4, z: this.pos.z - f.x * s * 2.4, y: this.pos.y - 1, arena: this.spawn.arena, summoned: true }); g.emit('wave', e.center); } g.emit('sonic', this.center); }
    else { const n = this.rage ? 4 : 3; for (let i = 0; i < n; i++) { const T = S.thornWarn + i * 0.42, m = { x: p.pos.x + p.vel.x * (0.25 + i * 0.32), z: p.pos.z + p.vel.z * (0.25 + i * 0.32), t: T }, q = Math.hypot(m.x - h.x, m.z - h.z); if (q > R + 1) { m.x = h.x + (m.x - h.x) * (R + 1) / q; m.z = h.z + (m.z - h.z) * (R + 1) / q; } this.marks.push(m); g.emit('wave', { x: m.x, y: h.y + 0.1, z: m.z }, { r: S.thornRadius, kind: 'espinas', a: T }); } }
    this.rest(g, this.rage ? 0.85 : 1.25);
  }
  /** Una semilla brota donde cae, si no hay ya demasiadas. */
  private sprout(g: Game, at: V3): void { if (this.dead || this.state === 'ending' || g.enemies.filter((e) => e instanceof Bramble && e.spawn.arena === this.spawn.arena).length >= C.witch.maxBrambles) return; g.spawn({ type: 'bramble', x: at.x, z: at.z, y: this.home.y, arena: this.spawn.arena, summoned: true }); g.emit('pop', at, { r: 1, kind: 'petalos' }); }
  private splash(g: Game, at: V3, b: Brew): void {
    const S = C.witch, p = g.player, y = this.home.y, d = dist3(p.center, at), P = { x: at.x, y: y + 0.03, z: at.z }; g.emit('brew', { ...at, y: Math.max(at.y, y + 0.2) }, { r: b === 'roja' ? S.potionRadius : 2, color: BREWS[b] });
    if (b === 'verde') g.zones.push(new Zone('brebaje', P, S.poisonRadius, S.poisonTime, S.poisonDamage, true));
    else if (b === 'roja') { g.emit('blast', at, { r: S.potionRadius, kind: 'fuego' }); if (d < S.potionRadius + p.radius && !p.dead) p.hurt(S.potionDamage, at, g, { projectile: true }); for (const e of g.enemies) if (e instanceof Bramble && dist2(e.pos, at) < S.potionRadius + 0.6) e.ignite(g); }
    else if (d < 2.4 && !p.dead && p.dashT <= 0 && !p.kit.webproof && !p.kit.invulnerable()) { p.webT = C.spider.webTime; p.endSprint(); g.emit('web', p.center, { text: '¡Pegajoso!' }); }
  }
}
