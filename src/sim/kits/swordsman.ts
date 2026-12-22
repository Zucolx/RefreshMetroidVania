import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, turnTo, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Enemy } from '../enemies/enemy.ts';
import { Projectile } from '../projectile.ts';
import type { Prop } from '../props.ts';
import { Kit, type KitInput } from './kit.ts';

export type AttackType = 'slash1' | 'slash2' | 'spin' | 'up' | 'pogo' | 'charged';
export interface Attack { type: AttackType; t: number; dur: number; hit: Set<Enemy>; parried: Set<Enemy>; props: Set<Prop>; done: boolean }
export interface ThrownShield { pos: V3; dir: V3; seg: number; bounces: number; t: number; back: boolean; target: Enemy | null; hit: Set<Enemy>; last: Enemy | null }

const COMBO: AttackType[] = ['slash1', 'slash2', 'spin'];

export class Swordsman extends Kit {
  atk: Attack | null = null;
  combo = 0;
  comboT = 0;
  buffer = 0;
  private wantUp = false;
  /** Carga de la media luna (s desde que se mantiene atacar). */
  charge = 0;
  charging = false;
  charged = false;
  guarding = false;
  guardT = 0;
  guardCd = 0;
  blockFlash = 0;
  thrown: ThrownShield | null = null;
  skate: { yaw: number; release: number; t: number } | null = null;
  flip = 0;

  busy(): boolean { return !!this.atk || this.charging || this.guarding || !!this.skate; }
  invulnerable(): boolean { return !!this.skate; }
  moveMult(): number {
    if (this.guarding) return C.guard.moveMult;
    if (this.atk) return this.p.onGround ? 0.22 : 0.75;
    return this.charging ? 0.55 : 1;
  }
  cancel(g: Game): void {
    this.atk = null; this.charge = 0; this.charging = this.charged = false; this.buffer = 0;
    if (this.guarding) this.lower(g, 0);
  }

  update(dt: number, g: Game, inp: KitInput): void {
    const { f } = inp, p = this.p;
    if (this.skate) return;
    this.buffer -= dt;
    this.comboT -= dt;
    if (this.comboT <= 0 && !this.atk) this.combo = 0;

    // --- Especial: escudo estelar (con enfoque, la tecla es la explosión) ---
    if (f.pressed.special && !f.held.focus) {
      if (!this.thrown && this.guardCd <= 0) { this.atk = null; this.charging = false; this.guarding = true; this.guardT = 0; p.endSprint(); g.emit('guardUp', p.center); }
      else g.emit('denied', p.center);
    }
    if (this.guarding) {
      this.guardT += dt;
      if (this.guardT >= C.guard.throwTime && this.guardT - dt < C.guard.throwTime) g.emit('chargeReady', p.center, { color: '#ffe27a' });
      if (g.lock) p.yaw = turnTo(p.yaw, yawOf(g.lock.pos.x - p.pos.x, g.lock.pos.z - p.pos.z), 18 * dt);
      if (!f.held.special) {
        if (this.guardT >= C.guard.throwTime) this.throwShield(g);
        else this.lower(g, 0.1);
      } else if (this.guardT > C.guard.maxTime) this.lower(g, C.guard.cooldown);
      return;
    }

    // --- Espada ---
    if (f.pressed.attack) { this.buffer = C.sword.buffer; this.wantUp = f.held.focus; this.charge = 0; }
    if (this.buffer > 0 && this.canStart()) {
      this.buffer = 0;
      if (this.wantUp) this.start(p.onGround ? 'up' : 'pogo', g);
      else { this.start(COMBO[this.combo % 3], g); this.combo++; }
    }
    if (f.held.attack && !this.wantUp) {
      this.charge += dt;
      if (!this.atk && this.charge > C.sword.chargeDelay) {
        this.charging = true; p.endSprint();
        if (!this.charged && this.charge > C.sword.chargeDelay + C.sword.chargeTime) { this.charged = true; g.emit('chargeReady', p.center, { color: '#cfe0ff' }); }
      }
    } else {
      if (this.charged) { this.start('charged', g); this.crescent(g); }
      this.charge = 0; this.charging = this.charged = false;
    }
    if (this.atk) this.updateAttack(dt, g);
  }

  private canStart(): boolean {
    if (!this.atk) return true;
    // Se encadena un poco antes de terminar el gesto.
    return this.atk.t > this.atk.dur * 0.82 && this.atk.type !== 'spin';
  }

  private start(type: AttackType, g: Game): void {
    const p = this.p, S = C.sword;
    const dur = type === 'slash1' ? S.duration1 : type === 'slash2' ? S.duration2 : type === 'spin' ? S.duration3 : type === 'up' ? C.upArc.duration : type === 'pogo' ? 0.34 : 0.36;
    this.atk = { type, t: 0, dur, hit: new Set(), parried: new Set(), props: new Set(), done: false };
    p.webT = Math.max(0, p.webT - 0.45);
    this.comboT = dur + S.comboWindow;
    this.charging = false;
    p.stillT = 0;
    g.emit('swing', p.center, { kind: type });
    if (type === 'pogo') { p.vel.y = Math.min(p.vel.y, -4); return; }
    // Ayuda de puntería: gira hacia el enemigo fijado o el más a mano.
    const target = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, S.magnetRange, S.magnetAngle);
    if (target) p.faceTo(yawOf(target.pos.x - p.pos.x, target.pos.z - p.pos.z));
    else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    if (type === 'charged' || type === 'up') return;
    const gap = target ? dist2(target.pos, p.pos) - target.radius - p.radius : 9;
    const push = S.lunge * clamp((gap - 0.6) / 1.2, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw;
    p.vel.x = p.vel.x * 0.35 + Math.sin(y) * push; p.vel.z = p.vel.z * 0.35 + Math.cos(y) * push;
    if (!p.onGround) p.vel.y = Math.max(p.vel.y, -5);
  }

  private updateAttack(dt: number, g: Game): void {
    const a = this.atk!, p = this.p, S = C.sword;
    a.t += dt;
    const k = a.t / a.dur;
    if (a.type === 'pogo') this.pogo(g, a);
    else if (k > 0.12 && k < 0.85 && a.type !== 'charged') {
      const wide = a.type === 'spin', up = a.type === 'up';
      const range = up ? C.upArc.range : S.range, half = wide ? Math.PI : up ? 1.9 : 1.2;
      const y0 = p.pos.y - 0.6, y1 = p.pos.y + p.height + (up ? 2.4 : 0.7), yaw = p.faceYaw ?? p.yaw;
      g.props.strike(g, p.center, yaw, range, half, y0, y1, a.props);
      for (const e of g.sector(p.center, yaw, range + 0.6, half, y0, y1)) {
        if (e.parryT > 0 && !a.parried.has(e)) {
          a.parried.add(e); a.hit.add(e);
          e.onParried(g); p.gainMana(1); p.invulnT = Math.max(p.invulnT, 0.3);
          e.vel.x += Math.sin(yaw) * 9; e.vel.z += Math.cos(yaw) * 9;
          g.hitstop = Math.max(g.hitstop, 0.12);
          g.emit('parry', { x: (e.pos.x + p.pos.x) / 2, y: p.pos.y + 1.1, z: (e.pos.z + p.pos.z) / 2 }, { text: '¡Parry!' });
        }
      }
      for (const e of g.sector(p.center, yaw, range, half, y0, y1)) {
        if (a.hit.has(e)) continue;
        a.hit.add(e);
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
        const dmg = a.type === 'slash1' ? S.damage1 : a.type === 'slash2' ? S.damage2 : wide ? S.damage3 : C.upArc.damage;
        e.takeDamage(dmg, { x: dx / d, z: dz / d }, S.knockback * (wide ? 1.7 : 1), g, { source: 'sword', melee: true, lift: up ? C.upArc.lift : undefined });
        p.gainMana(S.manaOnHit);
        g.hitstop = Math.max(g.hitstop, S.hitstop * (wide ? 1.5 : 1));
        if (!p.onGround) p.vel.y = Math.max(p.vel.y, 5);
      }
      for (const pr of g.projectiles) {
        if (pr.owner !== 'enemy' || pr.dead || pr.pos.y < y0 || pr.pos.y > y1) continue;
        const dx = pr.pos.x - p.pos.x, dz = pr.pos.z - p.pos.z;
        if (Math.hypot(dx, dz) > range + pr.radius || Math.abs(wrap(yawOf(dx, dz) - yaw)) > half) continue;
        // Las bayas se devuelven a golpes; lo demás se corta.
        if (pr.kind === 'berry') { pr.reflect(g); g.hitstop = Math.max(g.hitstop, 0.08); continue; }
        pr.dead = true; g.emit('cut', pr.pos);
      }
    }
    if (a.t >= a.dur || (a.type === 'pogo' && p.onGround)) this.atk = null;
  }

  private pogo(g: Game, a: Attack): void {
    const p = this.p, R = C.pogo.range;
    if (a.done) return;
    // Se guía hacia lo que tiene debajo.
    const below = g.enemies.filter((e) => !e.dead && dist2(e.pos, p.pos) < 2.6 + e.radius && e.pos.y < p.pos.y + 0.5 && e.pos.y + e.height > p.pos.y - R);
    const e = below.sort((x, y) => dist2(x.pos, p.pos) - dist2(y.pos, p.pos))[0];
    if (e) { p.vel.x += (e.pos.x - p.pos.x) * 1.2; p.vel.z += (e.pos.z - p.pos.z) * 1.2; }
    let struck = false;
    if (e && dist2(e.pos, p.pos) < e.radius + 1 && p.pos.y - (e.pos.y + e.height) < 0.9) {
      e.takeDamage(C.pogo.damage, { x: 0, z: 0 }, 0, g, { source: 'sword', melee: true });
      p.gainMana(C.sword.manaOnHit); struck = true;
    }
    for (const pr of g.projectiles) if (pr.owner === 'enemy' && !pr.dead && dist3(pr.pos, p.pos) < 1.5) { pr.dead = true; g.emit('cut', pr.pos); struck = true; }
    if (!struck && g.props.touch(g, { x: p.pos.x, y: p.pos.y - 0.4, z: p.pos.z }, 0.5)) struck = true;
    if (!struck) {
      const hz = g.level.hazards.find((h) => h.kind !== 'water' && Math.abs(p.pos.x - h.x) < h.w / 2 && Math.abs(p.pos.z - h.z) < h.d / 2 && p.pos.y - h.y < 1.3 && p.pos.y > h.y - 0.5);
      if (hz) { struck = true; g.emit('cut', { x: p.pos.x, y: hz.y, z: p.pos.z }); }
    }
    if (!struck) return;
    a.done = true;
    p.vel.y = C.pogo.bounceVel; p.onGround = false; p.jumping = false;
    p.airJumps = C.player.maxAirJumps; p.airDashes = C.dash.airDashes; p.invulnT = Math.max(p.invulnT, 0.12);
    g.hitstop = Math.max(g.hitstop, C.sword.hitstop);
    g.emit('pogo', p.pos);
  }

  private crescent(g: Game): void {
    const p = this.p, S = C.sword, d = g.aimDir(p, S.crescentRange), c = p.center;
    p.faceTo(yawOf(d.x, d.z));
    g.projectiles.push(new Projectile({ kind: 'crescent', owner: 'player', radius: 1.25, damage: S.crescentDamage, range: S.crescentRange, pierce: true,
      pos: { x: c.x + d.x * 0.6, y: c.y + 0.1, z: c.z + d.z * 0.6 }, vel: { x: d.x * S.crescentSpeed, y: d.y * S.crescentSpeed, z: d.z * S.crescentSpeed } }));
    g.emit('charged', c);
  }

  // --- Escudo ---
  private lower(g: Game, cd: number): void { this.guarding = false; this.guardCd = cd; g.emit('guardDown', this.p.center); }
  blocks(from: V3): boolean {
    if (!this.guarding) return false;
    return Math.abs(wrap(yawOf(from.x - this.p.pos.x, from.z - this.p.pos.z) - this.p.yaw)) < (C.guard.blockArc * Math.PI) / 180;
  }
  onBlock(g: Game, from: V3): void { this.blockFlash = 0.2; g.emit('block', from); }

  private throwShield(g: Game): void {
    const p = this.p, d = g.aimDir(p, C.guard.throwRange), c = p.center;
    this.guarding = false; this.guardCd = 0;
    p.faceTo(yawOf(d.x, d.z));
    const target = g.lock ?? g.nearestEnemy(c, C.guard.throwRange, (e) => Math.abs(wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - yawOf(d.x, d.z))) < 0.7);
    this.thrown = { pos: { x: c.x + d.x * 0.8, y: c.y + 0.2, z: c.z + d.z * 0.8 }, dir: d, seg: 0, bounces: 0, t: 0, back: false, target, hit: new Set(), last: null };
    g.emit('throw', c);
  }

  tick(dt: number, g: Game): void {
    this.guardCd = Math.max(0, this.guardCd - dt); this.blockFlash = Math.max(0, this.blockFlash - dt); this.flip = Math.max(0, this.flip - dt);
    const s = this.thrown;
    if (!s) return;
    const p = this.p, G = C.guard;
    s.t += dt;
    for (const pr of g.projectiles) if (pr.owner === 'enemy' && !pr.dead && dist3(pr.pos, s.pos) < 1) { pr.dead = true; g.emit('cut', pr.pos); }
    if (s.back) {
      const c = p.center, d = dist3(c, s.pos), v = G.returnSpeed * dt;
      if (d < 1.1 + v) { this.thrown = null; g.emit('catch', c); return; }
      s.pos.x += (c.x - s.pos.x) / d * v; s.pos.y += (c.y - s.pos.y) / d * v; s.pos.z += (c.z - s.pos.z) / d * v;
      for (const e of g.enemies) if (!e.dead && !s.hit.has(e) && e.touchesSphere(s.pos, 0.5)) { s.hit.add(e); e.takeDamage(G.returnDamage, { x: 0, z: 0 }, 0, g, { source: 'shield' }); }
      return;
    }
    if (s.target && !s.target.dead) {
      const c = s.target.center, d = dist3(c, s.pos) || 1;
      s.dir = { x: (c.x - s.pos.x) / d, y: (c.y - s.pos.y) / d, z: (c.z - s.pos.z) / d };
    }
    const v = G.throwSpeed * dt;
    const next = (from: Enemy | null) => {
      s.bounces++; s.seg = 0; s.last = from;
      g.emit('shieldBounce', s.pos);
      if (from) s.hit.add(from);
      // Primero, alguien a quien aún no haya golpeado.
      const seen = (e: Enemy) => e !== from && g.physics.sees(s.pos, e.center);
      s.target = g.nearestEnemy(s.pos, G.throwRange, (e) => !s.hit.has(e) && seen(e)) ?? g.nearestEnemy(s.pos, G.throwRange, seen);
      if (s.bounces >= G.bounces) { s.back = true; s.hit.clear(); }
    };
    const w = g.physics.cast(s.pos, s.dir.x, s.dir.y, s.dir.z, v + 0.3);
    if (w) {
      const dot = s.dir.x * w.nx + s.dir.y * w.ny + s.dir.z * w.nz;
      s.dir = { x: s.dir.x - 2 * dot * w.nx, y: s.dir.y - 2 * dot * w.ny, z: s.dir.z - 2 * dot * w.nz };
      s.pos = { x: w.x + w.nx * 0.35, y: w.y + w.ny * 0.35, z: w.z + w.nz * 0.35 };
      next(s.last);
      return;
    }
    s.pos.x += s.dir.x * v; s.pos.y += s.dir.y * v; s.pos.z += s.dir.z * v; s.seg += v;
    g.props.touch(g, s.pos, 0.5);
    const e = g.enemies.find((x) => !x.dead && x !== s.last && x.touchesSphere(s.pos, 0.5));
    if (e) {
      e.takeDamage(G.throwDamage, { x: s.dir.x, z: s.dir.z }, 9, g, { source: 'shield' });
      g.hitstop = Math.max(g.hitstop, 0.04);
      next(e);
    } else if (s.seg > G.throwRange || s.t > 3) { s.back = true; s.hit.clear(); }
  }

  // --- Patineta de escudo (dash a velocidad máxima) ---
  superDash(g: Game, yaw: number): boolean {
    if (this.thrown) return false;
    this.cancel(g);
    this.p.endSprint();
    this.skate = { yaw, release: 0, t: 0 };
    g.emit('skate', this.p.pos);
    return true;
  }
  drives(): boolean { return !!this.skate; }
  drive(dt: number, _g: Game, inp: KitInput): void {
    const s = this.skate!, p = this.p;
    s.t += dt;
    if (inp.moving) { s.release = 0; s.yaw = turnTo(s.yaw, yawOf(inp.move.x, inp.move.z), C.guard.skateTurn * dt); }
    else s.release += dt;
    p.yaw = s.yaw; p.faceYaw = null;
    p.vel.x = Math.sin(s.yaw) * C.guard.skateSpeed; p.vel.z = Math.cos(s.yaw) * C.guard.skateSpeed;
  }
  afterMove(g: Game): void {
    const s = this.skate, p = this.p;
    if (!s) return;
    if (s.release > 0.18 && p.onGround) { this.skate = null; g.emit('skateEnd', p.pos); return; }
    const x = Math.sin(s.yaw), z = Math.cos(s.yaw);
    const wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && s.t > 0.05;
    const enemy = g.enemies.some((e) => !e.dead && dist2(e.pos, p.pos) < e.radius + 0.9 && Math.abs(e.pos.y - p.pos.y) < 1.5);
    if (!wall && !enemy) return;
    // Choque: onda y voltereta hacia atrás.
    this.skate = null; this.flip = 0.5;
    p.vel.x = -x * 8; p.vel.z = -z * 8; p.vel.y = 17; p.onGround = false; p.jumping = false;
    p.airJumps = C.player.maxAirJumps; p.airDashes = C.dash.airDashes; p.invulnT = Math.max(p.invulnT, 0.5);
    for (const e of g.enemies) {
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      if (e.dead || d > C.guard.skateWaveRadius + e.radius || Math.abs(e.pos.y - p.pos.y) > 2.5) continue;
      e.takeDamage(C.guard.skateDamage, { x: dx / d, z: dz / d }, 0, g, { source: 'skate', stun: C.guard.skateStun, fling: 17 });
    }
    g.hitstop = Math.max(g.hitstop, 0.07);
    g.emit('crash', p.pos, { r: C.guard.skateWaveRadius });
  }
}
