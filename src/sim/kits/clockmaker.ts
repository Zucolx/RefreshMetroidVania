// El Relojero: daño retardado y segunda oportunidad. Cada golpe de su llave de
// cuerda se repite un instante después; cargada, abre una burbuja donde el
// tiempo va despacio, y con eso detiene mecanismos. Su habilidad deja una marca
// a la que puede volver. De montura, un gran engranaje que deja estela de estasis.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import { stomp, sweep } from './melee.ts';
import { newRide, RELEASE, steer, type Ride } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

/** Golpe que se repetirá sobre el mismo enemigo. */
export interface EchoMark { e: Enemy; at: V3; t: number; damage: number }
export interface Bubble { pos: V3; r: number; t: number; life: number }
export class Clockmaker extends Kit {
  readonly echoes: EchoMark[] = []; bubble: Bubble | null = null; /** Estela de estasis: puntos y segundos que les quedan. */ readonly wake: { x: number; y: number; z: number; t: number }[] = [];
  /** Marca del retroceso. */ mark: { pos: V3; yaw: number; t: number } | null = null; markCd = 0; /** Camino del último retroceso, para dibujarlo (1 → 0). */ rewind: { from: V3; to: V3; t: number } | null = null;
  gear: Ride | null = null; private drop = 0; private bumped = new Map<Enemy, number>(); private inv = 0;
  get riding(): Ride | null { return this.gear; }

  update(dt: number, g: Game, inp: KitInput): void {
    const K = C.clockmaker, p = this.p, f = inp.f; if (this.gear) return;
    if (f.pressed.special && !f.held.focus) { if (this.mark) this.goBack(g); else if (this.markCd > 0) g.emit('denied', p.center, { text: `Marca en ${this.markCd.toFixed(1)} s` }); else { this.mark = { pos: { ...p.pos }, yaw: p.yaw, t: K.markTime }; g.emit('tick', p.center, { kind: 'marca' }); } return; }
    this.basic(dt, g, inp, { attack: (s) => this.hit(s, g), ground: () => { this.begin('keyUp', C.upArc.duration * p.pace); g.emit('swing', p.center, { kind: 'llave' }); }, air: () => { this.begin('needle', 0.8); p.vel.y = Math.min(p.vel.y, -5); g.emit('swing', p.center, { kind: 'pogo' }); }, release: () => this.strike(g), delay: K.chargeDelay, time: K.chargeTime, window: K.comboWindow, color: '#9fd8ff' });
    const a = this.atk; if (!a) return; const k = a.t / a.dur;
    if (a.type === 'needle') { if (a.done) return; if (stomp(g, p, a, K.needle, 'llave')) { a.t = a.dur - 0.16; return; } if (p.onGround && a.t > 0.02) { a.done = true; a.t = a.dur - 0.16; p.vel.y = K.needleBounce; p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('pogo', p.pos); g.emit('tick', p.pos, { kind: 'aguja' }); } return; }
    if (k <= 0.12 || k >= 0.8) return; const had = a.hit.size, big = a.type === 'key3' || a.type === 'timeStrike';
    if (a.type === 'keyUp') sweep(g, p, a, { range: C.upArc.range, half: 1.7, damage: C.upArc.damage, knock: 4, high: 2.4, lift: C.upArc.lift, source: 'llave' }); else sweep(g, p, a, { range: K.range + (big ? 0.5 : 0), half: big ? 1 : 1.25, damage: a.type === 'timeStrike' ? K.strike : big ? K.damage3 : K.damage1, knock: big ? 11 : 6, high: 0.9, source: 'llave' });
    if (a.hit.size > had) { const dmg = (a.type === 'timeStrike' ? K.strike : big ? K.damage3 : a.type === 'keyUp' ? C.upArc.damage : K.damage1) * K.echo; for (const e of [...a.hit].slice(had)) if (!e.dead) this.echoes.push({ e, at: { ...e.center }, t: K.echoDelay, damage: dmg }); }
  }
  private hit(step: number, g: Game): void {
    const K = C.clockmaker, S = C.sword, p = this.p; this.begin((['key1', 'key2', 'key3'] as const)[step], [K.duration1, K.duration1, K.duration3][step] * p.pace); g.emit('swing', p.center, { a: step, kind: 'llave' });
    const t = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, S.magnetRange, S.magnetAngle) ?? g.softTarget(p, S.magnetRange); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    const gap = t ? dist2(t.pos, p.pos) - t.radius - p.radius : 9, v = (step === 2 ? 10 : 6.5) * clamp((gap - 0.9) / 1.2, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw; p.vel.x = p.vel.x * 0.35 + Math.sin(y) * v; p.vel.z = p.vel.z * 0.35 + Math.cos(y) * v; if (!p.onGround) p.vel.y = Math.max(p.vel.y, -4);
  }
  /** Cargado: el golpe que abre la burbuja, delante o sobre el enemigo apuntado. */
  private strike(g: Game): void {
    const K = C.clockmaker, p = this.p, t = g.aimTarget(p, K.bubbleReach); this.begin('timeStrike', 0.42 * p.pace); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); const y = p.faceYaw ?? p.yaw, d = t ? Math.min(K.bubbleReach, dist2(t.pos, p.pos)) : K.bubbleRadius * 0.7; this.open(g, { x: p.pos.x + Math.sin(y) * d, y: t ? t.pos.y : p.pos.y, z: p.pos.z + Math.cos(y) * d }, K.bubbleRadius, K.bubbleTime); g.emit('swing', p.center, { a: 2, kind: 'llave' }); g.story?.tip('burbujaT');
  }
  private open(g: Game, at: V3, r: number, life: number): void { this.bubble = { pos: { ...at, y: at.y + 0.9 }, r, t: 0, life }; g.emit('timebubble', this.bubble.pos, { r }); }
  /** ¿Está dentro de la burbuja? */
  holds(p: V3, m = 0): boolean { const b = this.bubble; return !!b && dist3(p, b.pos) < b.r + m; }

  // --- Habilidad: marca y retroceso ---
  private goBack(g: Game): void {
    const p = this.p, m = this.mark!; this.mark = null; this.markCd = C.clockmaker.markCooldown; this.cancel(g); p.endSprint(); this.rewind = { from: { ...p.center }, to: { x: m.pos.x, y: m.pos.y + p.height / 2, z: m.pos.z }, t: 1 }; g.emit('rewind', p.center, { to: this.rewind.to });
    p.toss({ x: 0, y: 0, z: 0 }); p.pos = { ...m.pos }; p.yaw = m.yaw; p.faceYaw = null; p.dashT = 0; p.webT = 0; this.inv = C.clockmaker.rewindInvuln; if (dist2(this.rewind.from, m.pos) > 14) g.snapCamera = true;
  }
  tick(dt: number, g: Game): void {
    const K = C.clockmaker; this.markCd = Math.max(0, this.markCd - dt); this.inv = Math.max(0, this.inv - dt); this.flip = Math.max(0, this.flip - dt); if (this.rewind && (this.rewind.t -= dt * 2.4) <= 0) this.rewind = null;
    if (this.mark && (this.mark.t -= dt) <= 0) { g.emit('fizzle', { ...this.mark.pos, y: this.mark.pos.y + 1 }, { color: '#9fd8ff' }); this.mark = null; this.markCd = K.markCooldown; }
    for (const q of this.echoes) { q.t -= dt; if (!q.e.dead) q.at = { ...q.e.center }; if (q.t > 0) continue; g.emit('tick', q.at, { kind: 'eco', r: 0.7 }); if (!q.e.dead) q.e.takeDamage(q.damage, { x: 0, z: 0 }, 2, g, { source: 'eco' }); } if (this.echoes.length) for (let i = this.echoes.length - 1; i >= 0; i--) if (this.echoes[i].t <= 0) this.echoes.splice(i, 1);
    const b = this.bubble; if (b) { b.t += dt; if (b.t >= b.life) { this.bubble = null; g.emit('fizzle', b.pos, { color: '#9fd8ff' }); } else { for (const e of g.enemies) if (!e.dead && dist3(e.center, b.pos) < b.r + e.radius) e.slowT = Math.max(e.slowT, 0.12); for (const o of g.props.of('tictac')) if (!o.on && dist3({ ...o.pos, y: o.pos.y + 1.4 }, b.pos) < b.r + 1.6) g.props.halt(o, g); } }
    if (this.wake.length) { for (const w of this.wake) w.t -= dt; while (this.wake.length && this.wake[0].t <= 0) this.wake.shift(); for (const e of g.enemies) if (!e.dead && this.wake.some((w) => dist2(w, e.pos) < e.radius + 0.9 && Math.abs(w.y - e.pos.y) < 1.8)) e.slowT = Math.max(e.slowT, K.stasis); }
  }
  /** Entrada: dentro de una gran esfera de reloj; al abrirse, todo va más despacio. */
  enter(g: Game): void { const p = this.p, K = C.clockmaker; g.areaDamage(p.pos, 4, 10, 6, 'eco', 5); for (const e of g.enemies) if (!e.dead && dist2(e.pos, p.pos) < 8) e.slowT = Math.max(e.slowT, K.enterSlow); g.emit('timebubble', p.center, { r: 7, kind: 'entrada' }); g.emit('text', { ...p.center, y: p.center.y + 1.2 }, { text: '¡A la hora en punto!', color: '#ffe9a8' }); }

  // --- Dash a velocidad máxima: el gran engranaje ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.gear = newRide(yaw); this.drop = 0; this.bumped.clear(); g.emit('surf', this.p.pos, { kind: 'engranaje' }); return true; }
  drives(): boolean { return !!this.gear; }
  drive(dt: number, g: Game, inp: KitInput): void { const K = C.clockmaker, p = this.p; steer(this.gear!, g, p, inp, K.gearSpeed, K.gearTurn, dt); this.drop -= dt; if (this.drop <= 0 && p.onGround) { this.drop = 0.05; this.wake.push({ x: p.pos.x, y: p.pos.y + 0.06, z: p.pos.z, t: K.stasisLife }); if (this.wake.length > 60) this.wake.shift(); } }
  afterMove(g: Game): void {
    const p = this.p, r = this.gear, K = C.clockmaker; if (!r) return; const x = Math.sin(r.yaw), z = Math.cos(r.yaw);
    for (const e of g.enemies) if (!e.dead && !e.concealed && e.charmT <= 0 && dist2(e.pos, p.pos) < e.radius + 1.2 && Math.abs(e.center.y - p.center.y) < 1.8 && r.t - (this.bumped.get(e) ?? -9) > 0.6) { this.bumped.set(e, r.t); e.takeDamage(K.gearDamage, { x, z }, 12, g, { source: 'llave', fling: e.heavy || e.boss ? undefined : 14 }); this.echoes.push({ e, at: { ...e.center }, t: K.echoDelay, damage: K.gearDamage * K.echo }); g.hitstop = Math.max(g.hitstop, 0.04); }
    const wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05; if (!(r.release > RELEASE && p.onGround) && !wall) return; this.gear = null; g.emit('skateEnd', p.pos); if (!wall) return; this.flip = 0.5; p.vel = { x: -x * 7, y: 14, z: -z * 7 }; p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('crash', p.pos, { r: 2.4 }); g.areaDamage(p.center, 3, K.gearDamage, 9, 'llave', 7);
  }
  stopRide(): void { this.gear = null; }
  invulnerable(): boolean { return this.inv > 0 || !!this.gear; }
  moveMult(): number { return this.atk ? (this.p.onGround ? 0.36 : 0.85) : this.charging ? 0.55 : 1; }
  busy(): boolean { return super.busy() || !!this.gear; }
  swapOut(g: Game): void { super.swapOut(g); this.gear = null; }
}
