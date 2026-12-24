// Slime Metálico, científico: brazos de metal líquido que se vuelven puño,
// martillo, cuchillas o pincho; esfera Tesla, impulso que atraviesa, bola que
// rebota y paredes a las que se pega. Lleva corriente: abre puertas galvánicas.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import { arcs, numb, Orb, shock } from '../tesla.ts';
import { sweep } from './melee.ts';
import { newRide, RELEASE, steer, type Ride } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export class Metal extends Kit {
  /** Impulso líquido en curso. */
  zip: { t: number; dir: V3; hit: Set<Enemy> } | null = null; private zipBuf = 0; private airZip = false; zipCd = 0;
  /** Hecho bola, cayendo a plomo. */
  ball = false;
  orb: Orb | null = null; orbCd = 0;
  /** Esfera reabsorbida: los rayos salen de él. */
  coil: { t: number; max: number; zapT: number } | null = null;
  /** Pegado a una pared (normal) y lo que dura el tirón del salto. */
  cling: { x: number; z: number } | null = null; private grip = 0; private away = 0;
  /** En la roca natural solo agarra una vez por salto: los muros construidos no tienen límite, pero los acantilados cierran el mundo. */
  private scaled = false;
  wave: Ride | null = null; private bumped = new Map<Enemy, number>();
  get riding(): Ride | null { return this.wave; }
  get live(): boolean { return true; }

  update(dt: number, g: Game, inp: KitInput): void {
    const M = C.metal, p = this.p, f = inp.f; if (this.wave) return;
    if (f.pressed.special && !f.held.focus) this.zipBuf = 0.18;
    if (this.zipBuf > 0 && !this.zip && !this.ball) {
      if (this.zipCd > 0) { if (f.pressed.special) g.emit('denied', p.center, { text: `Impulso en ${this.zipCd.toFixed(1)} s` }); } else if (!p.onGround && this.airZip) { if (f.pressed.special) g.emit('denied', p.center, { text: 'Uno por salto' }); } else { this.zipBuf = 0; this.dart(g, inp); return; }
    }
    if (this.zip || this.ball) return;
    const was = this.charged; this.basic(dt, g, inp, { attack: (s) => this.strike(s, g), ground: () => { this.begin('spike', C.upArc.duration * p.pace); g.emit('swing', p.center, { kind: 'metal' }); }, air: () => this.curl(g), release: () => this.launch(g), delay: M.chargeDelay, time: M.chargeTime, window: M.comboWindow, color: '#ffe23a' });
    // Sin esfera lista no hay carga que valga
    if (this.charged && !was && this.orbCd > 0) { this.charged = false; this.charge = M.chargeDelay; if (f.pressed.attack || this.nag <= 0) { this.nag = 1; g.emit('denied', p.center, { text: `Esfera en ${Math.ceil(this.orbCd)} s` }); } }
    const a = this.atk; if (!a) return; const k = a.t / a.dur, up = a.type === 'spike';
    if (a.type === 'jab' ? k > 0.24 && k < 0.7 : a.type === 'smash' ? k > 0.4 && k < 0.72 : a.type === 'blades' ? k > 0.12 && k < 0.88 : up && k > 0.18 && k < 0.75) sweep(g, p, a, a.type === 'jab' ? { range: M.jabRange, half: 0.34, damage: M.jab, knock: 5, high: 0.4, source: 'metal' } : a.type === 'smash' ? { range: M.smashRange, half: 0.75, damage: M.smash, knock: 7, high: 1.2, source: 'metal' } : a.type === 'blades' ? { range: M.spinRange, half: Math.PI, damage: M.spin, knock: 14, high: 0.6, source: 'metal' } : { range: 2.7, half: 1.8, damage: M.up, knock: 4, lift: C.upArc.lift, high: 3.2, source: 'metal' });
    if (a.type === 'smash' && !a.done && k > 0.5) { a.done = true; const y = p.faceYaw ?? p.yaw; if (p.onGround) g.emit('slam', { x: p.pos.x + Math.sin(y) * 2.2, y: p.pos.y, z: p.pos.z + Math.cos(y) * 2.2 }, { r: 1.6, kind: 'chispas' }); }
  }
  private nag = 0;
  private strike(step: number, g: Game): void {
    const M = C.metal, p = this.p, S = C.sword, type = (['jab', 'smash', 'blades'] as const)[step]; this.begin(type, [M.jabTime, M.smashTime, M.spinTime][step] * p.pace); g.emit('swing', p.center, { a: step, kind: 'metal' });
    const reach = step ? S.magnetRange : M.jabRange + 1.5, t = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, reach, S.magnetAngle) ?? g.softTarget(p, reach); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    const gap = t ? dist2(t.pos, p.pos) - t.radius - p.radius : 9, push = (step ? 6.5 : 2.5) * clamp((gap - (step ? 0.6 : 2.4)) / 1.2, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw; p.vel.x = p.vel.x * 0.35 + Math.sin(y) * push; p.vel.z = p.vel.z * 0.35 + Math.cos(y) * push; if (!p.onGround) p.vel.y = Math.max(p.vel.y, step === 2 ? 3 : -5);
  }
  // --- Cargado: esfera Tesla ---
  private launch(g: Game): void {
    if (this.orbCd > 0) return; const p = this.p, d = g.aimDir(p, 16), c = p.center; p.faceTo(yawOf(d.x, d.z)); this.begin('orb', 0.32); this.orbCd = C.metal.orbCooldown; if (this.orb) this.orb.dead = true;
    this.orb = new Orb({ x: c.x + d.x * 1.1, y: c.y + 0.25 + d.y, z: c.z + d.z * 1.1 }, d); g.orbs.push(this.orb); g.emit('burst', this.orb.pos); g.emit('zap', c, { to: this.orb.pos });
  }
  /** Atraviesa su propia esfera: ahora la bobina es él. */
  private absorb(g: Game, o: Orb): void { const t = Math.max(0, o.life) + C.metal.absorbBonus; o.dead = true; this.orb = null; this.coil = { t, max: t, zapT: 0.1 }; g.emit('text', this.p.center, { text: '¡Bobina humana!', color: '#ffe23a' }); g.emit('burst', this.p.center); }

  // --- Habilidad: impulso líquido ---
  private dart(g: Game, inp: KitInput): void {
    const p = this.p, up = inp.f.held.jump ? 0.75 : 0, t = inp.moving ? null : g.aimTarget(p, 9); let d: V3;
    if (t) { const c = t.center, o = p.center, l = dist3(c, o) || 1; d = { x: (c.x - o.x) / l, y: (c.y - o.y) / l, z: (c.z - o.z) / l }; } else { const y = inp.moving ? yawOf(p.move.x, p.move.z) : p.yaw, l = Math.hypot(1, up); d = { x: Math.sin(y) / l, y: up / l, z: Math.cos(y) / l }; }
    this.atk = null; this.charge = 0; this.charging = this.charged = false; p.endSprint(); this.zip = { t: 0, dir: d, hit: new Set() }; this.zipCd = C.metal.zipCooldown; if (!p.onGround) this.airZip = true; p.onGround = false; p.jumping = false; p.yaw = yawOf(d.x, d.z); p.faceYaw = null; g.emit('dash', p.center); g.emit('zap', p.center, { to: { x: p.center.x + d.x * 3, y: p.center.y + d.y * 3, z: p.center.z + d.z * 3 }, kind: 'suelto' });
  }
  private flow(dt: number, g: Game): void {
    const z = this.zip!, p = this.p, M = C.metal, k = Math.min(1, z.t / M.zipTime), v = M.zipSpeed * (1.2 - 0.55 * k * k); z.t += dt; p.vel = { x: z.dir.x * v, y: z.dir.y * v + C.physics.gravity * dt, z: z.dir.z * v };
    if (this.orb && !this.orb.dead && dist3(this.orb.pos, p.center) < 1.9) this.absorb(g, this.orb);
    for (const e of g.enemies) if (!e.dead && !e.concealed && e.charmT <= 0 && !z.hit.has(e) && e.touchesSphere(p.center, 0.95)) { z.hit.add(e); shock(g, e, M.zipDamage, z.dir, 4, true); numb(g, e, M.paralyzeChance, M.paralyzeTime, '¡Paralizado!'); g.hitstop = Math.max(g.hitstop, 0.04); }
  }
  // --- Golpe hacia abajo: bola de metal ---
  private curl(g: Game): void { this.atk = null; this.ball = true; this.p.vel.y = Math.min(this.p.vel.y, -8); g.emit('swing', this.p.center, { kind: 'pogo' }); }
  private bounce(g: Game, v: number): void { const p = this.p; this.ball = false; this.airZip = false; p.vel.y = v; p.onGround = false; p.jumping = false; p.refreshAir(); p.invulnT = Math.max(p.invulnT, 0.12); this.flip = 0.4; g.hitstop = Math.max(g.hitstop, 0.04); g.emit('pogo', p.pos); }

  drives(): boolean { return !!this.wave || !!this.zip || this.ball; }
  drive(dt: number, g: Game, inp: KitInput): void {
    const p = this.p, M = C.metal; if (this.wave) { steer(this.wave, g, p, inp, M.surfSpeed, M.surfTurn, dt); return; } if (this.zip) { this.flow(dt, g); return; }
    p.vel.x += (p.move.x * 7 - p.vel.x) * Math.min(1, dt * 6); p.vel.z += (p.move.z * 7 - p.vel.z) * Math.min(1, dt * 6); p.vel.y = Math.max(-M.ballSpeed, p.vel.y - C.physics.gravity * 0.8 * dt);
    const e = g.enemies.filter((q) => !q.dead && !q.concealed && dist2(q.pos, p.pos) < q.radius + 1.1 && p.pos.y - (q.pos.y + q.height * q.scale) < 0.7 && p.pos.y > q.pos.y - 0.2)[0]; if (e) { shock(g, e, M.ballDamage, { x: 0, z: 0 }, 0, true); p.gainMana(C.sword.manaOnHit); this.bounce(g, M.ballBounce); return; }
    for (const pr of g.projectiles) if (pr.owner === 'enemy' && !pr.dead && dist3(pr.pos, p.pos) < 1.5) { pr.dead = true; g.emit('cut', pr.pos); this.bounce(g, M.ballBounce); return; }
    if (g.props.touch(g, { x: p.pos.x, y: p.pos.y - 0.4, z: p.pos.z }, 0.5) || g.level.hazards.some((h) => h.kind !== 'water' && Math.abs(p.pos.x - h.x) < h.w / 2 && Math.abs(p.pos.z - h.z) < h.d / 2 && p.pos.y - h.y < 1.3 && p.pos.y > h.y - 0.5)) this.bounce(g, M.ballBounce);
  }
  afterMove(g: Game): void {
    const p = this.p, M = C.metal; if (this.wave) { this.ride(g); return; }
    if (this.zip) {
      const z = this.zip, n = p.wall, stop = n && n.x * z.dir.x + n.z * z.dir.z < -0.75 && z.dir.y < 0.3; if (z.t < M.zipTime && !stop) return;
      const v = C.player.runSpeed * 1.35; this.zip = null; p.vel = { x: stop ? 0 : z.dir.x * v, y: z.dir.y > 0.2 ? C.player.jumpVel * 0.5 : 0, z: stop ? 0 : z.dir.z * v }; p.refreshAir(); return;
    }
    if (this.ball && p.onGround) { for (const e of g.enemies) if (!e.dead && dist2(e.pos, p.pos) - e.radius < M.shockRadius && Math.abs(e.pos.y - p.pos.y) < 1.8) { const d = dist2(e.pos, p.pos) || 1; shock(g, e, M.shockDamage, { x: (e.pos.x - p.pos.x) / d, z: (e.pos.z - p.pos.z) / d }, 9); } g.emit('slam', p.pos, { r: M.shockRadius, kind: 'chispas' }); this.bounce(g, M.groundBounce); }
    if (p.onGround) this.airZip = this.scaled = false;
    // Paredes: se pega mientras empujas hacia ella
    const n = p.wall; const rock = !!n && !p.onGround && g.level.height(p.pos.x - n.x * 0.9, p.pos.z - n.z * 0.9) > p.pos.y + 0.2;
    this.cling = !p.onGround && n && p.vel.y < 1 && !(rock && this.scaled) && n.x * p.move.x + n.z * p.move.z < -0.35 ? n : null; if (this.cling) { this.grip = 0.16; this.last = this.cling; this.onRock = rock; if (!rock) this.airZip = false; if (g.rng.chance(0.12)) g.emit('spark', { x: p.pos.x - this.cling.x * 0.4, y: p.pos.y + 0.8, z: p.pos.z - this.cling.z * 0.4 }, { a: 2 }); g.story?.tip('pared'); }
  }
  private last = { x: 0, z: 1 }; private onRock = false;
  fallCap(): number { return this.cling ? C.metal.wallSlide : Infinity; }
  onJump(g: Game): boolean {
    const p = this.p, M = C.metal; if (this.zip || this.ball) return true; if (p.onGround || this.grip <= 0) return false;
    const n = this.last; p.vel = { x: n.x * M.wallJump, y: M.wallUp, z: n.z * M.wallJump }; p.yaw = yawOf(n.x, n.z); p.faceYaw = null; p.jumping = false; if (this.onRock) this.scaled = true; else p.refreshAir(); this.grip = 0; this.cling = null; this.away = 0.2; g.emit('jump', p.pos); g.emit('pop', { ...p.pos, y: p.pos.y + 0.7 }, { r: 0.5, kind: 'metal' }); return true;
  }
  get launching(): boolean { return this.away > 0; }
  invulnerable(): boolean { return !!this.zip || !!this.wave; }
  moveMult(): number { return this.atk ? (this.p.onGround ? 0.3 : 0.8) : super.moveMult(); }
  busy(): boolean { return super.busy() || this.drives(); }
  tick(dt: number, g: Game): void {
    this.zipCd = Math.max(0, this.zipCd - dt); this.orbCd = Math.max(0, this.orbCd - dt); this.zipBuf = Math.max(0, this.zipBuf - dt); this.grip = Math.max(0, this.grip - dt); this.away = Math.max(0, this.away - dt); this.nag = Math.max(0, this.nag - dt); this.flip = Math.max(0, this.flip - dt); if (this.orb?.dead) this.orb = null;
    const c = this.coil; if (!c) return; c.t -= dt; c.zapT -= dt; if (c.zapT <= 0) { c.zapT = C.metal.orbEvery; arcs(g, this.p.center, { stun: C.metal.coilStun }); } if (c.t <= 0) this.coil = null;
  }
  cancel(g: Game): void { super.cancel(g); this.zip = null; this.ball = false; this.cling = null; }
  swapOut(g: Game): void { super.swapOut(g); this.coil = null; }

  // --- Dash a velocidad máxima: surf de metal, que atraviesa y electrocuta ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.wave = newRide(yaw); this.bumped.clear(); g.emit('surf', this.p.pos, { kind: 'metal' }); return true; }
  private ride(g: Game): void {
    const p = this.p, r = this.wave!, M = C.metal; if (r.release > RELEASE && p.onGround) { this.wave = null; g.emit('skateEnd', p.pos); return; }
    const x = Math.sin(r.yaw), z = Math.cos(r.yaw);
    for (const e of g.enemies) if (!e.dead && !e.concealed && dist2(e.pos, p.pos) < e.radius + 1 && Math.abs(e.pos.y - p.pos.y) < 1.7 && r.t - (this.bumped.get(e) ?? -9) > 0.6) { this.bumped.set(e, r.t); shock(g, e, M.surfDamage, { x, z }, 10); numb(g, e, M.paralyzeChance, M.paralyzeTime, '¡Paralizado!'); }
    if (!(p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05)) return;
    this.wave = null; this.flip = 0.5; p.vel = { x: -x * 7, y: 15, z: -z * 7 }; p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('slam', p.center, { r: 2, kind: 'chispas' });
  }
  stopRide(): void { this.wave = null; }
  /** Entrada: cae como una gota y descarga alrededor. */
  enter(g: Game): void { const p = this.p, M = C.metal; for (const e of g.enemies) { const d = dist2(e.pos, p.pos); if (e.dead || d - e.radius > M.entryRadius || Math.abs(e.pos.y - p.pos.y) > 3) continue; g.emit('zap', p.center, { to: e.center }); shock(g, e, M.entryDamage, { x: (e.pos.x - p.pos.x) / (d || 1), z: (e.pos.z - p.pos.z) / (d || 1) }, 10); numb(g, e, 1, 1, '¡Paralizado!'); } g.emit('slam', p.pos, { r: M.entryRadius, kind: 'chispas' }); }
}
