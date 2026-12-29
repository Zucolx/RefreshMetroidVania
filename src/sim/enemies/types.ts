import { SunnyBoss } from './captain.ts';
import { Armor, Bat, Conde, Ghost } from './castle.ts';
import { Brush, Cat, Phial } from './lair.ts';
import { JackClown, LaughMask, Marionette, Puppet, ShadowActor } from './theater.ts';
import { CONFIG as C } from '../../data/config.ts';
import { dist2, dist3, wrap, yawOf } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Spawn } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { Enemy } from './enemy.ts';
import { BigSlime, Bug, Goblin, GreenSlime } from './bog.ts';
import { Mecha, ScrapBot, SparkGoblin } from './scrap.ts';
import { Fencer, MoonMoth, Moth } from './glade.ts';
import { Bramble, Cage, PaleGoblin, VineTreant, Witch } from './thorn.ts';
import { BlackFairy, Orc, OrcChief } from './valley.ts';
import { FatLizard, Golem, Hyena, Lizard } from './volcano.ts';
import { Armadillo, Eagle, Scorpion, Troll } from './wasteland.ts';
import { Canonero, Pirana, Pirata, SharkPirate } from './pirates.ts';
import { Fairy, Frog, Spider, Weaver, Spiderling, Treant } from './forest.ts';

/** Patrullero: camina por su zona y da la vuelta en bordes y paredes. El más débil. */
export class Patroller extends Enemy {
  private heading: number;
  private pause = 0;
  constructor(g: Game, s: Spawn) {
    super(g, s, 0.62, 1.1, C.patroller.hp);
    this.type = 'patroller'; this.state = 'walk'; this.heading = this.yaw; this.knockMult = 1.2;
  }
  /** En las tierras fieras no pasea: carga contra quien ve. */
  onHurt(g: Game): void { if (this.wild && this.state === 'walk') { this.state = 'charge'; g.emit('alert', this.center); } }
  private charge(dt: number, g: Game): boolean {
    const p = g.player, F = this.fierce, d = dist2(p.pos, this.pos); if (this.state === 'walk') { if (d > 11 * F.sight || g.story?.busy || !this.seesPlayer(g, 11 * F.sight)) return false; this.onHurt(g); this.rally(g); }
    if (p.dead || d > 26 || dist2(this.pos, this.home) > 24) { this.state = 'walk'; return false; }
    const x = (p.pos.x - this.pos.x) / (d || 1), z = (p.pos.z - this.pos.z) / (d || 1), v = C.patroller.speed * C.patroller.charge * F.speed, b = this.onGround ? this.blocked(g, x, z, 3) : null; this.face(p.pos.x, p.pos.z, 7, dt); this.heading = this.yaw; if (b === 'wall') this.vel.y = 16; this.steer(b === 'ledge' ? 0 : x * v, b === 'ledge' ? 0 : z * v, this.onGround ? 26 : 8, dt); return true;
  }
  think(dt: number, g: Game): void {
    if (!(this.wild && this.charge(dt, g))) this.stroll(dt, g);
    const p = g.player;
    if (!p.dead && dist2(p.pos, this.pos) < this.radius + p.radius + 0.05 && p.pos.y < this.pos.y + this.height && p.pos.y + p.height > this.pos.y) {
      p.hurt(C.patroller.contactDamage, this.center, g, { attacker: this });
    }
  }
  private stroll(dt: number, g: Game): void {
    const f = { x: Math.sin(this.heading), z: Math.cos(this.heading) };
    this.pause -= dt;
    if (this.onGround && this.pause <= 0) {
      const away = dist2(this.pos, this.home) > 6;
      const back = yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z);
      if (this.blocked(g, f.x, f.z) || (away && Math.abs(wrap(this.heading - back)) > 1.2)) {
        this.heading = away ? back + g.rng.range(-0.6, 0.6) : this.heading + Math.PI + g.rng.range(-0.7, 0.7);
        this.pause = 0.5;
      }
    }
    const turning = Math.abs(wrap(this.heading - this.yaw)) > 0.4;
    this.yaw += Math.max(-4 * dt, Math.min(4 * dt, wrap(this.heading - this.yaw)));
    if (this.onGround) this.steer(turning ? 0 : f.x * C.patroller.speed, turning ? 0 : f.z * C.patroller.speed, 24, dt);
  }
}

/** Lobo: acecha en círculo y muerde de uno en uno. Al brillar, su mordisco se puede parar. */
export class Wolf extends Enemy {
  private biteCd = 0;
  private side: number;
  private howled = false;
  private goal = 1;
  private bitten = false;
  constructor(g: Game, s: Spawn) {
    super(g, s, 0.6, 1.25, C.wolf.hp);
    this.type = 'wolf'; this.side = g.rng.chance(0.5) ? 1 : -1; this.timer = g.rng.range(0.5, 2);
  }
  get power(): number { return this.scale > 1.05 ? 1.3 : 1; }
  onParried(g: Game): void { super.onParried(g); this.state = 'recover'; this.timer = 0.5; this.biteCd = 1.2; }
  onHurt(g: Game): void { if (this.state === 'idle' || this.state === 'return') this.alert(g); }
  private alert(g: Game): void {
    if (!this.howled && g.rng.chance(C.wolf.howlChance)) {
      this.howled = true; this.state = 'howl'; this.timer = 1; this.goal = C.wolf.howlScale;
      g.emit('howl', this.center, { text: '¡Auuuu!' });
    } else { this.state = 'chase'; g.emit('alert', this.center); }
  }
  think(dt: number, g: Game): void {
    const W = C.wolf, F = this.fierce, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
    this.timer -= dt; this.biteCd -= dt * F.haste;
    this.scale += Math.max(-dt * 0.8, Math.min(dt * 0.8, this.goal - this.scale));
    const sp = W.speed * F.speed * (this.scale > 1.05 ? 1.15 : 1), leash = W.leashRange * F.sight * this.chaseMult;
    switch (this.state) {
      case 'idle': {
        if (this.timer <= 0) { this.timer = g.rng.range(1, 3); this.side = g.rng.range(-Math.PI, Math.PI); }
        const far = dist2(this.pos, this.home) > 7, h = far ? yawOf(this.home.x - this.pos.x, this.home.z - this.pos.z) : this.side;
        const x = Math.sin(h), z = Math.cos(h), go = this.timer > 0.9 && !this.blocked(g, x, z) ? 2 : 0;
        if (go) this.face(this.pos.x + x, this.pos.z + z, 3, dt);
        this.steer(x * go, z * go, 14, dt);
        if (this.seesPlayer(g, W.aggroRange * F.sight)) { this.side = g.rng.chance(0.5) ? 1 : -1; this.alert(g); this.rally(g); }
        break;
      }
      case 'howl':
        this.brake(dt, 40); this.face(p.pos.x, p.pos.z, 6, dt);
        if (this.timer <= 0) this.state = 'chase';
        break;
      case 'chase': {
        if (p.dead || dist2(this.pos, this.home) > leash || d > leash) { this.state = 'return'; this.goal = 1; this.howled = false; g.releaseToken(this); break; }
        this.face(p.pos.x, p.pos.z, 9, dt);
        const level = Math.abs(p.pos.y - this.pos.y) < 1.6;
        const mine = this.biteCd <= 0 && level && d < 9 && g.takeToken(this);
        if (mine && d < W.biteRange * this.scale) { this.state = 'windup'; this.timer = W.windup * F.warn; break; }
        let vx = dx / d, vz = dz / d, v = sp;
        if (!mine && d < 6.5) {
          // Sin turno: rodea a media distancia, esperando.
          const push = (d - 5) * 0.5, tx = vz * this.side, tz = -vx * this.side;
          vx = tx + vx * push; vz = tz + vz * push;
          const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l; v = W.circleSpeed * F.speed;
        }
        const wall = this.onGround ? this.blocked(g, vx, vz, 5) : null;
        if (wall === 'wall') { if (v > 5) this.vel.y = 21; else this.side *= -1; }
        else if (wall === 'ledge') { this.side *= -1; v = 0; }
        this.steer(vx * v, vz * v, this.onGround ? 55 : 14, dt);
        break;
      }
      case 'windup':
        this.brake(dt, 60); this.face(p.pos.x, p.pos.z, 7, dt);
        // La ventana de parry empieza antes del golpe.
        if (this.timer < 0.2) this.parryT = Math.max(this.parryT, this.timer + 0.16);
        if (this.timer <= 0) {
          this.state = 'bite'; this.timer = 0.2; this.attackId++; this.bitten = false; this.parryT = 0.16;
          const f = this.forward, v = 11 + Math.min(4, d);
          this.vel.x = f.x * v; this.vel.z = f.z * v; this.vel.y = 4; this.onGround = false;
          g.emit('bite', this.center);
        }
        break;
      case 'bite':
        if (!this.bitten && this.strike(g, 1.25 * this.scale, Math.round(W.biteDamage * this.power))) this.bitten = true;
        if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.55 / F.haste; this.biteCd = W.biteCooldown + g.rng.range(0, 0.8); g.releaseToken(this); }
        break;
      case 'recover':
        this.brake(dt, 34);
        if (this.timer <= 0) this.state = 'chase';
        break;
      case 'return': {
        const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, h = Math.hypot(hx, hz);
        if (h < 1.5) { this.state = 'idle'; this.hp = this.maxHp; break; }
        this.face(this.home.x, this.home.z, 7, dt);
        this.steer(hx / h * sp * 0.7, hz / h * sp * 0.7, 40, dt);
        if (this.onGround && this.blocked(g, hx, hz) === 'wall') this.vel.y = 21;
        if (this.seesPlayer(g, W.aggroRange * 0.6) && dist2(p.pos, this.home) < leash) this.state = 'chase';
        break;
      }
    }
  }
}

/** Tirador: mantiene la distancia, avisa antes de disparar y salta para esquivar. */
export class Shooter extends Enemy {
  private cooldown = 1;
  private hopCd = 0;
  private strafe = 1;
  private burst = 0;
  constructor(g: Game, s: Spawn) {
    super(g, s, 0.4, 1.55, C.shooter.hp);
    this.type = 'shooter'; this.cooldown = 1 + g.rng.next();
  }
  onHurt(g: Game): void { if (this.state === 'idle') { this.state = 'aware'; g.emit('alert', this.center); } this.hopCd = Math.min(this.hopCd, 0.15); }
  private hop(g: Game, ax: number, az: number): void {
    // Elige la salida libre más parecida a huir en línea recta.
    for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.6, -2.6]) {
      const c = Math.cos(turn), s = Math.sin(turn), x = ax * c + az * s, z = az * c - ax * s;
      if (this.blocked(g, x * 1, z * 1) || !g.physics.ground(this.pos.x + x * 5, this.pos.y + 2, this.pos.z + z * 5, 5)) continue;
      this.vel.x = x * C.shooter.speed * 1.7; this.vel.z = z * C.shooter.speed * 1.7; this.vel.y = C.shooter.hopVel; this.onGround = false;
      this.hopCd = 1 + g.rng.next() * 0.6;
      g.emit('jump', this.pos, { kind: 'enemy' });
      return;
    }
    this.hopCd = 0.5;
  }
  think(dt: number, g: Game): void {
    const S = C.shooter, p = g.player, dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 0.01;
    this.cooldown -= dt * this.fierce.haste; this.hopCd -= dt; this.timer -= dt;
    const sees = this.seesPlayer(g, S.range);
    if (this.state === 'idle') {
      this.brake(dt, 20);
      if (sees) { this.state = 'aware'; g.emit('alert', this.center); this.rally(g); }
      return;
    }
    if (p.dead || d > S.range * 1.4) { this.state = 'idle'; return; }
    this.face(p.pos.x, p.pos.z, 8, dt);
    if (this.state === 'aim') {
      if (this.onGround) this.brake(dt, 50);
      if (this.timer > 0) return;
      // En las tierras fieras, el segundo disparo va pegado al primero.
      if (this.wild && !this.burst) { this.burst = 1; this.timer = 0.3; } else { this.burst = 0; this.state = 'aware'; this.cooldown = S.fireRate * g.rng.range(0.85, 1.2); }
      const f = this.forward, from = { x: this.pos.x + f.x * 0.7, y: this.pos.y + 1.1, z: this.pos.z + f.z * 0.7 };
      // Se adelanta un poco al movimiento del jugador.
      const c = p.center, tt = (dist3(c, from) / (S.projSpeed * C.enemies.shotSpeed)) * 0.45;
      const v = { x: c.x + p.vel.x * tt - from.x, y: c.y - from.y, z: c.z + p.vel.z * tt - from.z }, l = Math.hypot(v.x, v.y, v.z) || 1;
      g.projectiles.push(new Projectile({ kind: 'orb', owner: 'enemy', pos: from, radius: 0.28, damage: S.projDamage, range: 40,
        vel: { x: v.x / l * S.projSpeed, y: v.y / l * S.projSpeed, z: v.z / l * S.projSpeed } }));
      g.emit('shoot', from);
      return;
    }
    let threat = d < S.evadeRange;
    for (const pr of g.projectiles) {
      if (pr.owner !== 'player' || pr.dodged.has(this) || dist3(pr.pos, this.center) > 7) continue;
      pr.dodged.add(this);
      if (g.rng.chance(S.dodgeChance)) threat = true;
    }
    if (threat && this.onGround && this.hopCd <= 0) { this.hop(g, -dx / d, -dz / d); return; }
    if (sees && this.cooldown <= 0 && this.onGround) { this.state = 'aim'; this.timer = S.telegraph; g.emit('aim', this.center); return; }
    if (this.onGround) {
      const r = d > S.keepDistance + 2 ? 1 : d < S.keepDistance - 2 ? -1 : 0;
      let x = (dx / d) * r + (dz / d) * this.strafe * 0.6, z = (dz / d) * r - (dx / d) * this.strafe * 0.6;
      if (this.blocked(g, x, z)) { this.strafe *= -1; x = z = 0; }
      this.steer(x * S.speed * 0.6, z * S.speed * 0.6, 30, dt);
    }
  }
}

export function createEnemy(g: Game, s: Spawn): Enemy {
  const e = make(g, s), land = g.level.region(s.x, s.z)?.id; if (land) { e.homeland = land; e.fierce = e.calmFierce = land === 'valle' ? C.valleyFierce : land === 'brisaclara' ? C.homeFierce : C.fierce; g.gaze(e); }
  if (s.elite && s.type !== 'fencer' && s.type !== 'mecha' && s.type !== 'witch' && s.type !== 'fatlizard' && s.type !== 'scorpion' && s.type !== 'tiburon' && s.type !== 'sunny' && s.type !== 'conde' && s.type !== 'titere' && s.type !== 'gato') { const E = s.type === 'marioneta' ? C.prima : s.type === 'orc' ? C.orcChief : s.type === 'moth' ? C.moonMoth : s.type === 'greenSlime' ? C.bigSlime : s.type === 'scrapbot' ? C.scrapBoss : s.type === 'pirata' ? C.bosun : C.weaver; e.scale = E.scale; e.hp = e.maxHp = E.hp; e.radius *= E.scale * 0.85; e.height *= E.scale * 0.85; }
  return e;
}
function make(g: Game, s: Spawn): Enemy {
  switch (s.type) {
    case 'wolf': return new Wolf(g, s); case 'sunny': return new SunnyBoss(g, s); case 'bat': return new Bat(g, s); case 'ghost': return new Ghost(g, s); case 'armor': return new Armor(g, s); case 'conde': return new Conde(g, s); case 'marioneta': return new Marionette(g, s); case 'sombra': return new ShadowActor(g, s); case 'mascara': return new LaughMask(g, s); case 'payaso': return new JackClown(g, s); case 'titere': return new Puppet(g, s); case 'frasco': return new Phial(g, s); case 'cepillo': return new Brush(g, s); case 'gato': return new Cat(g, s); case 'shooter': return new Shooter(g, s); case 'treant': return new Treant(g, s);
    case 'spider': return s.elite ? new Weaver(g, s) : new Spider(g, s); case 'spiderling': return new Spiderling(g, s); case 'lizard': return new Lizard(g, s); case 'armadillo': return new Armadillo(g, s); case 'troll': return new Troll(g, s); case 'eagle': return new Eagle(g, s); case 'scorpion': return new Scorpion(g, s); case 'pirata': return new Pirata(g, s); case 'canonero': return new Canonero(g, s); case 'pirana': return new Pirana(g, s); case 'tiburon': return new SharkPirate(g, s); case 'golem': return new Golem(g, s); case 'hyena': return new Hyena(g, s); case 'fatlizard': return new FatLizard(g, s); case 'fairy': return new Fairy(g, s); case 'blackFairy': return new BlackFairy(g, s); case 'orc': return s.elite ? new OrcChief(g, s) : new Orc(g, s); case 'moth': return s.elite ? new MoonMoth(g, s) : new Moth(g, s); case 'fencer': return new Fencer(g, s); case 'goblin': return new Goblin(g, s); case 'greenSlime': return s.elite ? new BigSlime(g, s) : new GreenSlime(g, s); case 'bug': return new Bug(g, s); case 'scrapbot': return new ScrapBot(g, s); case 'sparkgob': return new SparkGoblin(g, s); case 'mecha': return new Mecha(g, s); case 'bramble': return new Bramble(g, s); case 'vinetreant': return new VineTreant(g, s); case 'palegob': return new PaleGoblin(g, s); case 'witch': return new Witch(g, s); case 'cage': return new Cage(g, s); case 'frog': return new Frog(g, s);
    default: return new Patroller(g, s);
  }
}
