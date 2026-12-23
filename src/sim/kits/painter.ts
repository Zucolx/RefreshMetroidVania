// Slime Rosa, artista: brochazos que salpican, baldazo arcoíris y ondas de
// pintura de tres colores. Es blanda: cabe por las rendijas.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import { HUES, PaintWave, type Hue } from '../paint.ts';
import { Projectile } from '../projectile.ts';
import { Zone } from '../zone.ts';
import { stomp, sweep } from './melee.ts';
import { newRide, RELEASE, steer } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export class Painter extends Kit {
  private cd = 0; private blob = 0;
  /** Mezclando: tiempo que lleva y color que saldría al soltar. */
  mix: number | null = null; last: Hue = 'rojo';
  get hue(): Hue { return this.mix === null ? this.last : HUES[Math.floor(this.mix / C.painter.cycle) % 3]; }

  update(dt: number, g: Game, inp: KitInput): void {
    if (this.slip) return; const P = C.painter, p = this.p, f = inp.f;
    if (f.pressed.special && !f.held.focus && this.mix === null) { if (this.cd > 0) g.emit('denied', p.center, { text: `Pintura en ${Math.ceil(this.cd)} s` }); else { this.atk = null; this.mix = 0; p.endSprint(); g.emit('paint', p.center, { kind: 'mezcla', a: 0 }); } }
    if (this.mix !== null) {
      const was = this.hue; this.mix += dt; if (this.hue !== was) g.emit('paint', p.center, { kind: 'mezcla', a: HUES.indexOf(this.hue) });
      if (!f.held.special || f.released.special) this.wave(g); return;
    }
    this.basic(dt, g, inp, { attack: (s) => this.stroke(s, g), ground: () => { this.begin('brushUp', C.upArc.duration * p.pace); g.emit('swing', p.center, { kind: 'up' }); }, air: () => { this.begin('brushDown', 0.34); p.vel.y = Math.min(p.vel.y, -4); g.emit('swing', p.center, { kind: 'pogo' }); }, release: () => this.bucket(g), delay: P.chargeDelay, time: P.chargeTime, window: P.comboWindow, color: '#ff8ac0' });
    const a = this.atk; if (!a) return; const k = a.t / a.dur;
    if (a.type === 'brushDown') { if (stomp(g, p, a, C.pogo.damage, 'brocha')) this.splat(g, 5, 0.6); if (p.onGround) this.atk = null; return; }
    if (k > 0.14 && k < 0.8 && a.type.startsWith('brush')) {
      const up = a.type === 'brushUp', big = a.type === 'brush3'; sweep(g, p, a, { range: up ? C.upArc.range : P.range, half: big ? 0.8 : up ? 1.9 : 1.25, damage: up ? C.upArc.damage : big ? P.stroke3 : P.stroke1, knock: big ? 14 : 8, lift: up ? C.upArc.lift : undefined, high: up ? 2.4 : 0.7, source: 'brocha' });
      if (!up && !a.done && k > 0.34) { a.done = true; this.drops(g, big); }
    }
  }
  private stroke(step: number, g: Game): void {
    const P = C.painter, p = this.p, big = step === 2, S = C.sword; this.begin((['brush1', 'brush2', 'brush3'] as const)[step], (big ? P.time3 : P.time) * p.pace); g.emit('swing', p.center, { a: step, kind: 'brocha' });
    const t = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, S.magnetRange, S.magnetAngle) ?? g.softTarget(p, S.magnetRange); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    const gap = t ? dist2(t.pos, p.pos) - t.radius - p.radius : 9, push = 5.5 * clamp((gap - 0.6) / 1.2, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw; p.vel.x = p.vel.x * 0.35 + Math.sin(y) * push; p.vel.z = p.vel.z * 0.35 + Math.cos(y) * push; if (!p.onGround) p.vel.y = Math.max(p.vel.y, -5);
  }
  /** Gotas que salen del pelo de la brocha. */
  private drops(g: Game, big: boolean): void {
    const P = C.painter, p = this.p, y = p.faceYaw ?? p.yaw, n = P.drops + (big ? 2 : 0); for (let i = 0; i < n; i++) { const a = y + (i - (n - 1) / 2) * (big ? 0.2 : 0.34), v = P.dropSpeed * g.rng.range(0.85, 1.15); g.projectiles.push(new Projectile({ kind: 'paint', owner: 'player', pos: { x: p.pos.x + Math.sin(a) * 1.2, y: p.pos.y + 1.1, z: p.pos.z + Math.cos(a) * 1.2 }, vel: { x: Math.sin(a) * v, y: g.rng.range(3, 6), z: Math.cos(a) * v }, radius: 0.18, damage: P.dropDamage, range: 14, gravity: 26, tint: g.rng.range(0, 5.99) | 0, mana: 0.15 })); }
  }
  private splat(g: Game, n: number, r: number): void { const p = this.p; for (let i = 0; i < n; i++) { const a = i * 6.28 / n + 0.4; g.projectiles.push(new Projectile({ kind: 'paint', owner: 'player', pos: { x: p.pos.x + Math.sin(a) * r, y: p.pos.y + 0.5, z: p.pos.z + Math.cos(a) * r }, vel: { x: Math.sin(a) * 11, y: 7, z: Math.cos(a) * 11 }, radius: 0.18, damage: C.painter.dropDamage, range: 12, gravity: 28, tint: i % 6 })); } }
  /** Cargado: un cubo entero, que cae sobre el enemigo apuntado. */
  private bucket(g: Game): void {
    const P = C.painter, p = this.p, d = g.aimDir(p, P.bucketRange), t = g.aimTarget(p, P.bucketRange), yaw = yawOf(d.x, d.z), dist = t ? clamp(dist2(t.pos, p.pos), 1.5, P.bucketRange) : 9, T = clamp(dist / P.speed, 0.3, 0.85), dy = t ? t.center.y - (p.pos.y + 1.4) : -1.2; p.faceTo(yaw); this.begin('bucket', 0.4); g.emit('swing', p.center, { a: 2, kind: 'brocha' });
    const from: V3 = { x: p.pos.x + Math.sin(yaw) * 0.6, y: p.pos.y + 1.4, z: p.pos.z + Math.cos(yaw) * 0.6 }; g.projectiles.push(new Projectile({ kind: 'bucket', owner: 'player', pos: from, vel: { x: Math.sin(yaw) * dist / T + (t?.vel.x ?? 0) * 0.5, y: dy / T + P.gravity * T / 2, z: Math.cos(yaw) * dist / T + (t?.vel.z ?? 0) * 0.5 }, radius: 0.5, damage: 0, range: 60, gravity: P.gravity, mana: 1, blast: { r: P.bucketRadius, damage: P.bucketDamage, knock: 12, source: 'pintura' } }));
  }
  /** Habilidad: suelta la onda del color que haya en la brocha. */
  private wave(g: Game): void {
    const p = this.p, hue = this.hue, d = g.aimDir(p, C.painter.waveRange), yaw = yawOf(d.x, d.z); this.last = hue; this.mix = null; this.cd = C.painter.cooldown; p.faceTo(yaw); this.begin('bucket', 0.34); g.paints.push(new PaintWave(hue, { x: p.pos.x + Math.sin(yaw) * 0.9, y: p.pos.y, z: p.pos.z + Math.cos(yaw) * 0.9 }, yaw)); g.emit('paint', p.center, { kind: 'onda', a: HUES.indexOf(hue) });
  }
  moveMult(): number { return this.atk ? (this.p.onGround ? 0.3 : 0.8) : super.moveMult() * (this.mix !== null ? 0.5 : 1); }
  busy(): boolean { return super.busy() || this.mix !== null || !!this.slip; }
  tick(dt: number, _g: Game): void { this.cd = Math.max(0, this.cd - dt); this.flip = Math.max(0, this.flip - dt); }
  cancel(g: Game): void { super.cancel(g); this.mix = null; }
  get soft(): boolean { return true; }

  // --- Dash a velocidad máxima: patina sobre los pies y va dejando bolas de slime ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.slip = newRide(yaw); this.blob = 0; g.emit('skate', this.p.pos, { kind: 'slime' }); return true; }
  drives(): boolean { return !!this.slip; }
  invulnerable(): boolean { return !!this.slip; }
  drive(dt: number, g: Game, inp: KitInput): void { const P = C.painter, p = this.p; steer(this.slip!, g, p, inp, C.ride.slipSpeed, C.ride.slipTurn, dt); this.blob -= dt; if (this.blob <= 0 && p.onGround) { this.blob = P.blobEvery; g.zones.push(new Zone('baba', { ...p.pos }, P.blobRadius, P.blobTime, P.blobDps)); } }
  afterMove(g: Game): void {
    const p = this.p, r = this.slip; if (!r) return; if (r.release > RELEASE && p.onGround) { this.slip = null; g.emit('skateEnd', p.pos); return; }
    const x = Math.sin(r.yaw), z = Math.cos(r.yaw), wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05, foe = g.enemies.some((e) => !e.dead && !e.concealed && dist2(e.pos, p.pos) < e.radius + 0.9 && Math.abs(e.pos.y - p.pos.y) < 1.5); if (!wall && !foe) return;
    // Se estampa: salpica a todo el mundo y rebota como una pelota.
    const P = C.painter; this.slip = null; this.flip = 0.5; p.vel = { x: -x * 7, y: 17, z: -z * 7 }; p.onGround = false; p.jumping = false; p.refreshAir(); p.invulnT = Math.max(p.invulnT, 0.5); g.areaDamage(p.center, P.crashRadius, P.crashDamage, 12, 'pintura', 9); this.splat(g, 8, 0.8); g.emit('paint', p.center, { kind: 'arcoiris', r: P.crashRadius });
  }
  stopRide(): void { this.slip = null; }
  /** Entrada: cae hecha una bola y salpica pintura en todas direcciones. */
  enter(g: Game): void { const p = this.p, S = C.swap; g.areaDamage(p.pos, S.quakeRadius * 0.8, S.quakeDamage, 9, 'pintura', 8); this.splat(g, 10, 1); g.emit('paint', p.center, { kind: 'arcoiris', r: S.quakeRadius * 0.8 }); }
}
