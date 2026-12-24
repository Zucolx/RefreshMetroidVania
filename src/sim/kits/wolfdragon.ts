// Lobo-Dragón: pelea como una fiera. Cada zarpazo calienta sus garras; al
// rojo vivo entra en Furia ígnea. Lanzallamas al mantener, zarpada que se
// agarra al lomo, alas que solo saca para planear, y de montura, él mismo a
// cuatro patas. Sus garras trepan por las paredes arañadas.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, turnTo, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import type { Prop } from '../props.ts';
import { Zone } from '../zone.ts';
import { stomp, sweep } from './melee.ts';
import { newRide, RELEASE, steer, type Ride } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export class WolfDragon extends Kit {
  /** Calor de las garras (0…100), y segundos de Furia que quedan. */ heat = 0; fury = 0; private cool = 0;
  /** Lanzallamas: segundos que quedan, o null. */ flame: number | null = null; private tickT = 0; private scorchT = 0;
  /** Agazapado con la habilidad pulsada (s) o null. */ hold: number | null = null;
  /** Zarpada: en el aire y, si engancha a alguien, agarrado a su lomo. */ pounce: { t: number; big: boolean; dir: { x: number; z: number }; up: number; on: Enemy | null; n: number } | null = null; pounceCd = 0; private airPounce = false;
  /** Trepando: hacia fuera de la pared. */ climb: { x: number; z: number; wall: Prop; phase: number } | null = null; private away = 0; private press = 0;
  runner: Ride | null = null; private bumped = new Map<Enemy, number>(); private print = 0;
  glides = true;
  get riding(): Ride | null { return this.runner; }
  get furious(): boolean { return this.fury > 0; }
  /** Rojo de las garras, 0…1. */
  get glow(): number { return this.fury > 0 ? 1 : this.heat / 100; }

  private warm(v: number, g: Game): void {
    if (this.fury > 0) return; const W = C.wolfdragon; this.heat = Math.min(100, this.heat + v); this.cool = W.heatDelay; if (this.heat < 100) return;
    this.fury = W.furyTime; const c = this.p.center; g.emit('howl', c, { text: '¡FURIA ÍGNEA!', kind: 'furia' }); g.emit('fire', c, { kind: 'furia' }); g.emit('quake', this.p.pos, { r: 2.6 }); g.hitstop = Math.max(g.hitstop, 0.08); g.story?.tip('furia');
  }

  update(dt: number, g: Game, inp: KitInput): void {
    const W = C.wolfdragon, p = this.p, f = inp.f; if (this.runner || this.pounce || this.climb) return;
    if (f.pressed.special && !f.held.focus && this.hold === null) { if (this.pounceCd > 0) g.emit('denied', p.center, { text: 'Un momento…' }); else if (!p.onGround && this.airPounce) g.emit('denied', p.center, { text: 'Una por salto' }); else { this.cancel(g); p.endSprint(); this.hold = 0; } }
    if (this.hold !== null) {
      const was = this.hold; this.hold += dt; const t = g.aimTarget(p, 13); if (t) p.yaw = turnTo(p.yaw, yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z), 14 * dt); else if (inp.moving) p.yaw = turnTo(p.yaw, yawOf(p.move.x, p.move.z), 12 * dt);
      if (was < W.holdTime && this.hold >= W.holdTime) g.emit('chargeReady', p.center, { color: '#ff8a3a' }); if (!f.held.special || !p.onGround || this.hold > 3) this.spring(g, this.hold >= W.holdTime); return;
    }
    if (this.flame !== null) { this.breathe(dt, g); return; }
    this.basic(dt, g, inp, { attack: (s) => this.claw(s, g), ground: () => { this.begin('clawUp', C.upArc.duration * p.pace); g.emit('swing', p.center, { a: 2, kind: 'garra' }); }, air: () => { this.begin('clawDown', 0.36); p.vel.y = Math.min(p.vel.y, -4); g.emit('swing', p.center, { kind: 'pogo' }); }, release: () => { this.flame = W.flameTime; this.tickT = this.scorchT = 0; g.emit('fire', p.center, { kind: 'lanzallamas' }); }, delay: W.chargeDelay, time: W.chargeTime, window: W.comboWindow, color: '#ff8a3a' });
    const a = this.atk; if (!a) return; const k = a.t / a.dur, n = a.hit.size;
    if (a.type === 'clawDown') {
      const lava = g.level.lava(p.pos.x, p.pos.z); if (stomp(g, p, a, C.pogo.damage, 'garra')) this.warm(W.heatPogo, g); else if (!a.done && lava > -90 && p.pos.y - lava < 1.3 && p.pos.y > lava - 0.5) { a.done = true; p.vel.y = C.pogo.bounceVel; p.onGround = false; p.jumping = false; p.refreshAir(); this.warm(W.heatPogo, g); g.emit('pogo', p.pos); g.emit('hazard', { ...p.pos, y: lava }, { kind: 'lava' }); } if (p.onGround) this.atk = null; return;
    }
    if (k > 0.12 && k < 0.82) sweep(g, p, a, a.type === 'clawUp' ? { range: C.upArc.range, half: 1.8, damage: C.upArc.damage, knock: 4, high: 2.4, lift: C.upArc.lift, source: 'garra' } : a.type === 'claw3' ? { range: W.reach + 0.2, half: 1.25, damage: W.claw3, knock: 6, high: 1.8, lift: W.lift, source: 'garra' } : { range: W.reach, half: 1.25, damage: a.type === 'claw1' ? W.claw1 : W.claw2, knock: 5, high: 0.7, source: 'garra' });
    if (a.hit.size > n) { if (!a.done) { a.done = true; this.warm(W.heat, g); } if (this.furious) for (const e of a.hit) if (!e.dead) e.ignited(W.burnTime); }
  }
  private claw(step: number, g: Game): void {
    const W = C.wolfdragon, p = this.p, S = C.sword; this.begin((['claw1', 'claw2', 'claw3'] as const)[step], (step === 2 ? W.time3 : W.time) * p.pace); g.emit('swing', p.center, { a: step, kind: this.furious ? 'garrafuego' : 'garra' });
    const t = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, S.magnetRange, S.magnetAngle) ?? g.softTarget(p, S.magnetRange); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    const gap = t ? dist2(t.pos, p.pos) - t.radius - p.radius : 9, push = 9 * clamp((gap - 0.5) / 1.2, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw; p.vel.x = p.vel.x * 0.35 + Math.sin(y) * push; p.vel.z = p.vel.z * 0.35 + Math.cos(y) * push; if (!p.onGround) p.vel.y = Math.max(p.vel.y, step === 2 ? 5 : -4);
  }

  // --- Cargado: lanzallamas ---
  /** Alcance del fuego. */ get flameRange(): number { return C.wolfdragon.flameRange * (this.furious ? C.wolfdragon.furyFlame : 1); }
  /** Hocico, de donde sale el fuego. */ get muzzle(): V3 { const p = this.p, s = Math.sin(p.yaw), c = Math.cos(p.yaw); return { x: p.pos.x + s * 0.75, y: p.pos.y + 1.35, z: p.pos.z + c * 0.75 }; }
  private breathe(dt: number, g: Game): void {
    const W = C.wolfdragon, p = this.p, T = 0.15; this.flame! -= dt; p.faceYaw = null; const t = g.aimTarget(p, 9); if (t) p.yaw = turnTo(p.yaw, yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z), 7 * dt); else if (p.move.x || p.move.z) p.yaw = turnTo(p.yaw, yawOf(p.move.x, p.move.z), 4 * dt); if (!p.onGround) p.vel.y = Math.max(p.vel.y, -5);
    const R = this.flameRange, y0 = p.pos.y - 0.8, y1 = p.pos.y + p.height + 1; this.tickT -= dt; if (this.tickT <= 0) { this.tickT = T; for (const e of g.sector(p.center, p.yaw, R, W.flameHalf, y0, y1)) { if (e.charmT > 0) continue; e.takeDamage(W.flameDps * T, { x: Math.sin(p.yaw), z: Math.cos(p.yaw) }, 1.5, g, { source: 'fuego' }); if (this.furious) e.ignited(W.burnTime); } }
    for (const q of g.projectiles) if (q.owner === 'enemy' && !q.dead) { const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d < R && q.pos.y > y0 && q.pos.y < y1 && (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1) > Math.cos(W.flameHalf)) { q.dead = true; g.emit('fizzle', q.pos, { color: '#ffb35a' }); } }
    // Lo que arde, arde: telarañas gruesas y rosas de brasa.
    this.scorchT -= dt; if (this.scorchT <= 0) { this.scorchT = 0.3; const at = { x: p.pos.x + Math.sin(p.yaw) * R * 0.6, y: p.pos.y + 1, z: p.pos.z + Math.cos(p.yaw) * R * 0.6 }; g.props.blast(g, at, 1.6, 'fuego'); g.props.touch(g, at, 1.2); }
    if (this.flame! <= 0) this.flame = null;
  }

  // --- Habilidad: zarpada ---
  private spring(g: Game, big: boolean): void {
    const W = C.wolfdragon, p = this.p, R = 9 * (big ? W.bigReach : 1), t = g.aimTarget(p, R + 2); this.hold = null; this.atk = null; let k = 1; if (t) { p.yaw = yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z); k = clamp(dist2(t.pos, p.pos) / R, 0.35, 1); } else if (p.move.x || p.move.z) p.yaw = yawOf(p.move.x, p.move.z); p.faceYaw = null;
    this.pounce = { t: 0, big, dir: { x: Math.sin(p.yaw) * k * (big ? W.bigReach : 1), z: Math.cos(p.yaw) * k * (big ? W.bigReach : 1) }, up: W.pounceUp * (0.55 + 0.45 * k), on: null, n: 0 }; if (!p.onGround) this.airPounce = true; p.vel.y = this.pounce.up; p.onGround = false; p.jumping = false; g.emit('dash', p.center); g.emit('swing', p.center, { a: 1, kind: big ? 'garrafuego' : 'garra' }); if (big) g.emit('text', { ...p.center, y: p.center.y + 0.9 }, { text: '¡Zarpada ígnea!', color: '#ff8a3a' });
  }
  private leap(dt: number, g: Game): void {
    const W = C.wolfdragon, p = this.p, z = this.pounce!; z.t += dt;
    if (z.on) {
      const e = z.on; if (e.dead) { this.letGo(g); return; }
      // Agarrado al lomo: tres zarpazos y fuera.
      const s = Math.sin(e.yaw), c = Math.cos(e.yaw), r = Math.min(e.radius, 1.2) * 0.7, to = { x: e.pos.x - s * r, y: e.pos.y + e.height * e.scale * 0.62, z: e.pos.z - c * r }, k = Math.min(1, dt * 22); for (const a of ['x', 'y', 'z'] as const) p.pos[a] += (to[a] - p.pos[a]) * k; p.vel = { x: 0, y: C.physics.gravity * dt, z: 0 }; p.yaw = e.yaw;
      if (z.t > ((z.n + 0.6) * W.grabTime) / 3 && z.n < 3) { z.n++; e.takeDamage(W.bite * (z.big ? W.bigMult : 1), { x: 0, z: 0 }, 0, g, { source: 'garra', melee: true }); p.gainMana(C.sword.manaOnHit); if (z.big || this.furious) e.ignited(W.burnTime); g.hitstop = Math.max(g.hitstop, 0.05); g.emit('swing', p.center, { a: z.n % 2, kind: z.big || this.furious ? 'garrafuego' : 'garra' }); this.warm(W.heat * 0.6, g); }
      if (z.t >= W.grabTime) this.letGo(g); return;
    }
    p.vel.x = z.dir.x * W.pounceSpeed; p.vel.z = z.dir.z * W.pounceSpeed; z.up -= 44 * dt; p.vel.y = z.up;
    for (const e of g.enemies) if (!e.dead && !e.concealed && e.charmT <= 0 && e.touchesSphere(p.center, 0.85)) { if (e.parryT > 0) e.onParried(g); z.on = e; z.t = 0; this.airPounce = false; p.refreshAir(); g.emit('latch', p.center); g.hitstop = Math.max(g.hitstop, 0.06); return; }
    g.props.touch(g, p.center, 0.7);
  }
  private letGo(g: Game): void {
    const W = C.wolfdragon, p = this.p, z = this.pounce!; this.pounce = null; this.pounceCd = W.pounceCooldown; if (z.big && z.on) this.warm(W.bigHeat, g); const y = p.yaw; p.vel = { x: -Math.sin(y) * 8, y: 14, z: -Math.cos(y) * 8 }; p.onGround = false; p.jumping = false; p.refreshAir(); p.invulnT = Math.max(p.invulnT, 0.35); this.flip = 0.5; this.away = 0.3; g.emit('release', p.pos);
  }

  // --- Paredes arañadas ---
  private wallHere(g: Game): Prop | null { const p = this.p.pos; for (const o of g.props.list) if (o.def.kind === 'clawwall' && dist2(o.pos, p) < o.def.r! + 0.5 && p.y > o.pos.y - 0.6 && p.y < o.pos.y + o.def.h! + 0.4) return o; return null; }
  drives(): boolean { return !!this.runner || !!this.pounce || !!this.climb; }
  drive(dt: number, g: Game, inp: KitInput): void {
    const p = this.p, W = C.wolfdragon; if (this.runner) { steer(this.runner, g, p, inp, W.runSpeed, W.runTurn, dt); return; } if (this.pounce) { this.leap(dt, g); return; }
    // Hacia la pared, sube; hacia fuera, se suelta; de lado, se desplaza.
    const c = this.climb!, into = -(p.move.x * c.x + p.move.z * c.z), side = p.move.x * c.z - p.move.z * c.x; if (into < -0.6) { this.climb = null; p.vel = { x: c.x * 4, y: 2, z: c.z * 4 }; return; }
    const v = inp.moving ? Math.max(0, into) * W.climb : 0; c.phase += dt * (v + Math.abs(side) * 3) * 1.5; p.vel = { x: -c.x * 3 + c.z * side * 3.4, y: v + C.physics.gravity * dt, z: -c.z * 3 - c.x * side * 3.4 }; p.yaw = yawOf(-c.x, -c.z); p.faceYaw = null; p.refreshAir(); if (v > 1 && g.rng.chance(dt * 7)) g.emit('spark', { x: p.pos.x - c.x * 0.4, y: p.pos.y + 1.5, z: p.pos.z - c.z * 0.4 }, { a: 1 });
  }
  afterMove(g: Game): void {
    const p = this.p, W = C.wolfdragon; if (this.runner) { this.gallop(g); return; } if (p.onGround) this.airPounce = false;
    if (this.pounce) { const z = this.pounce; if (z.on || z.t < 0.08) return; const n = p.wall, bump = n && n.x * z.dir.x + n.z * z.dir.z < -0.5; if (p.onGround || bump || z.t > 1.6) { if (p.onGround && z.big) { g.areaDamage(p.pos, 2.8, 14, 9, 'fuego', 6); g.emit('slam', p.pos, { r: 2.8, kind: 'fuego' }); } this.pounce = null; this.pounceCd = W.pounceCooldown; if (bump) { p.vel.x *= 0.1; p.vel.z *= 0.1; p.refreshAir(); } } return; }
    if (this.climb) {
      const c = this.climb, top = c.wall.pos.y + c.wall.def.h!, n = p.wall; if (n) { c.x = n.x; c.z = n.z; }
      // Arriba: se encarama de un tirón.
      if (p.pos.y > top - 0.35 || !n && p.pos.y > top - 1.4) { this.climb = null; p.vel = { x: -c.x * 7, y: 13.5, z: -c.z * 7 }; p.onGround = false; p.jumping = false; p.refreshAir(); this.away = 0.35; this.flip = 0; g.emit('jump', p.pos); return; } if (!this.wallHere(g) || p.onGround && p.move.x * c.x + p.move.z * c.z > -0.2) this.climb = null; return;
    }
    const n = p.wall; if (n && this.away <= 0 && !p.dead && n.x * p.move.x + n.z * p.move.z < -0.4 && !this.busy()) { const o = this.wallHere(g); if (o) { this.press += p.onGround ? 1 / 60 : 0.1; if (this.press > 0.12) { this.press = 0; this.cancel(g); p.endSprint(); this.climb = { x: n.x, z: n.z, wall: o, phase: 0 }; p.vel = { x: 0, y: 3, z: 0 }; p.onGround = false; p.jumping = false; g.emit('latch', p.center); g.story?.tip('trepar'); } return; } } this.press = 0;
  }
  onJump(g: Game): boolean {
    const p = this.p, W = C.wolfdragon; if (this.pounce) return true; if (!this.climb) return false; const c = this.climb; this.climb = null; this.away = 0.25; p.vel = { x: c.x * W.climbJump, y: W.climbUp, z: c.z * W.climbJump }; p.yaw = yawOf(c.x, c.z); p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('jump', p.pos); return true;
  }
  get launching(): boolean { return this.away > 0; }

  tick(dt: number, g: Game): void {
    const W = C.wolfdragon; this.pounceCd = Math.max(0, this.pounceCd - dt); this.away = Math.max(0, this.away - dt); this.flip = Math.max(0, this.flip - dt); this.cool -= dt;
    if (this.fury > 0) { this.fury -= dt; this.heat = Math.max(0, (this.fury / W.furyTime) * 100); if (this.fury <= 0) { this.fury = 0; this.heat = 0; if (this.p.kit === this) g.emit('fizzle', this.p.center, { kind: 'humo', color: '#8a8078' }); } } else if (this.cool <= 0) this.heat = Math.max(0, this.heat - W.heatCool * dt);
  }
  invulnerable(): boolean { return !!this.pounce || !!this.runner; }
  moveMult(): number { const v = this.furious ? C.wolfdragon.furySpeed : 1; return this.hold !== null ? 0.12 : this.flame !== null ? C.wolfdragon.flameMove : this.atk ? (this.p.onGround ? 0.34 : 0.85) : this.charging ? 0.55 : v; }
  busy(): boolean { return super.busy() || this.drives() || this.flame !== null || this.hold !== null; }
  cancel(g: Game): void { super.cancel(g); this.flame = null; this.hold = null; this.pounce = null; this.climb = null; }
  stopRide(): void { this.runner = null; this.climb = null; }

  // --- Dash a velocidad máxima: a cuatro patas ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.runner = newRide(yaw); this.bumped.clear(); this.print = 0; g.emit('skate', this.p.pos, { kind: 'lobo' }); g.emit('howl', this.p.center, { kind: 'corto' }); return true; }
  private gallop(g: Game): void {
    const p = this.p, r = this.runner!, W = C.wolfdragon, x = Math.sin(r.yaw), z = Math.cos(r.yaw); if (r.release > RELEASE && p.onGround) { this.runner = null; g.emit('skateEnd', p.pos); return; }
    for (const e of g.enemies) if (!e.dead && e.charmT <= 0 && dist2(e.pos, p.pos) < e.radius + 1.2 && Math.abs(e.center.y - p.center.y) < 1.8 && r.t - (this.bumped.get(e) ?? -9) > 0.6) { this.bumped.set(e, r.t); e.takeDamage(W.runDamage, { x, z }, 14, g, { source: 'garra', melee: true, fling: e.heavy ? undefined : 13 }); if (this.furious) e.ignited(W.burnTime); this.warm(W.heat * 0.7, g); g.hitstop = Math.max(g.hitstop, 0.03); }
    // Huellas de fuego
    this.print -= p.speed / 60; if (p.onGround && this.print <= 0) { this.print = W.trailEvery; if (g.level.water(p.pos.x, p.pos.z) < p.pos.y) g.zones.push(new Zone('fuego', { ...p.pos, y: p.pos.y + 0.03 }, W.trailRadius, W.trailTime, W.trailDps)); }
    const n = p.wall; if (!n || n.x * x + n.z * z > -0.6 || r.t < 0.05) return; const o = this.wallHere(g); this.runner = null; g.emit('skateEnd', p.pos);
    // Contra una pared arañada no se estrella: sigue corriendo hacia arriba.
    if (o) { this.climb = { x: n.x, z: n.z, wall: o, phase: 0 }; p.vel = { x: 0, y: 8, z: 0 }; p.onGround = false; return; }
    this.flip = 0.5; p.vel = { x: n.x * 7, y: 13, z: n.z * 7 }; p.onGround = false; p.jumping = false; p.refreshAir(); g.areaDamage(p.pos, 3.2, 16, 9, 'fuego', 7); g.emit('blast', p.center, { r: 3.2, kind: 'fuego' });
  }
  /** Entrada: cae del cielo en un anillo de fuego y ruge. */
  enter(g: Game): void { const p = this.p, W = C.wolfdragon; g.areaDamage(p.pos, W.entryRadius, W.entryDamage, 11, 'fuego', 7); for (const e of g.enemies) if (!e.dead && dist3(e.pos, p.pos) < W.entryRadius + 1) e.ignited(W.burnTime); g.emit('blast', p.pos, { r: W.entryRadius, kind: 'fuego' }); g.emit('howl', p.center, { text: '¡GRRRAAAH!', kind: 'corto' }); this.warm(20, g); }
}
