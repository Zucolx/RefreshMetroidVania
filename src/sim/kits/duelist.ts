// El Esgrimista, elfo del Pueblo de las Rosas: ropera muy rápida, estocada
// apuntada que atraviesa si es crítica, una guardia que devuelve lo que le
// llega y, de montura, la escoba que dejó la bruja. Su punta abre cerraduras de espino.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import { stomp, sweep } from './melee.ts';
import { newRide, RELEASE, skim, steer, type Ride } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export class Duelist extends Kit {
  /** Estocada en curso. */ thrust: { t: number; dir: V3; crit: boolean; hit: Set<Enemy>; stopped: boolean } | null = null;
  /** En guardia: segundos que lleva. */ stance: number | null = null; stanceCd = 0; private inv = 0;
  private phantoms: { e: Enemy; n: number; t: number }[] = []; private ripostes: { e: Enemy; t: number; from: V3 }[] = [];
  broom: Ride | null = null; private lift = 0; private bumped = new Map<Enemy, number>();
  get riding(): Ride | null { return this.broom; }
  /** Con la punta por delante: abre las cerraduras de espino. */
  get piercing(): boolean { return !!this.thrust || !!this.broom; }

  update(dt: number, g: Game, inp: KitInput): void {
    const F = C.duelist, p = this.p, f = inp.f; if (this.broom || this.thrust) return;
    if (this.stance !== null) { this.stance += dt; if (this.stance > F.stanceTime) { this.stance = null; this.stanceCd = F.stanceCooldown; g.emit('guardDown', p.center); } return; }
    if (f.pressed.special && !f.held.focus) { if (this.stanceCd > 0) g.emit('denied', p.center, { text: 'Un momento…' }); else { this.cancel(g); p.endSprint(); this.stance = 0; const t = g.aimTarget(p, 12); if (t) p.yaw = yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z); g.emit('guardUp', p.center, { kind: 'ropera' }); } return; }
    this.basic(dt, g, inp, { attack: (s) => this.cut(s, g), ground: () => { this.begin('rise', C.upArc.duration * p.pace); g.emit('swing', p.center, { kind: 'ropera' }); }, air: () => { this.begin('plunge', 0.34); p.vel.y = Math.min(p.vel.y, -4); g.emit('swing', p.center, { kind: 'pogo' }); }, release: () => this.lunge(g), delay: F.chargeDelay, time: F.chargeTime, window: F.comboWindow, color: '#9fe6ff' });
    const a = this.atk; if (!a) return; const k = a.t / a.dur; if (a.type === 'plunge') { stomp(g, p, a, C.pogo.damage, 'ropera'); if (p.onGround) this.atk = null; return; }
    if (k > 0.1 && k < 0.8 && a.type !== 'riposte' && a.type !== 'thrust') sweep(g, p, a, a.type === 'poke' ? { range: F.reach + F.pokeExtra, half: 0.42, damage: F.poke, knock: 5, high: 0.5, source: 'ropera' } : a.type === 'rise' ? { range: C.upArc.range, half: 1.7, damage: C.upArc.damage, knock: 4, high: 2.4, lift: C.upArc.lift, source: 'ropera' } : { range: F.reach, half: 1.15, damage: F.cut, knock: 4, high: 0.7, source: 'ropera' });
  }
  private cut(step: number, g: Game): void {
    const F = C.duelist, p = this.p, S = C.sword; this.begin((['cut', 'back', 'poke'] as const)[step], [F.cutTime, F.cutTime, F.pokeTime][step] * p.pace); g.emit('swing', p.center, { a: step, kind: 'ropera' });
    const t = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, S.magnetRange, S.magnetAngle) ?? g.softTarget(p, S.magnetRange); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    const gap = t ? dist2(t.pos, p.pos) - t.radius - p.radius : 9, push = (step === 2 ? 12 : 7) * clamp((gap - 1.1) / 1.2, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw; p.vel.x = p.vel.x * 0.35 + Math.sin(y) * push; p.vel.z = p.vel.z * 0.35 + Math.cos(y) * push; if (!p.onGround) p.vel.y = Math.max(p.vel.y, -4);
  }

  // --- Cargado: estocada hacia donde apuntas ---
  private lunge(g: Game): void {
    const F = C.duelist, p = this.p, d = g.aimDir(p, 13), crit = g.rng.chance(F.crit); if (p.onGround && d.y < 0.1) d.y = 0; p.endSprint(); p.yaw = yawOf(d.x, d.z); p.faceYaw = null; this.begin('thrust', F.thrustTime + 0.16); this.thrust = { t: 0, dir: d, crit, hit: new Set(), stopped: false }; p.onGround = false; p.jumping = false;
    g.emit('dash', p.center); g.emit('swing', p.center, { kind: 'estocada' }); if (crit) { g.emit('text', { ...p.center, y: p.center.y + 0.9 }, { text: '¡Crítico!', color: '#9fe6ff' }); g.emit('chargeReady', p.center, { color: '#9fe6ff' }); }
  }
  drives(): boolean { return !!this.broom || !!this.thrust; }
  drive(dt: number, g: Game, inp: KitInput): void {
    const p = this.p, F = C.duelist, R = C.ride, r = this.broom;
    if (r) {
      steer(r, g, p, inp, F.broomSpeed, F.broomTurn, dt, true); this.lift = Math.max(0, this.lift - dt); const y = skim(g, p), up = y === null ? 99 : p.pos.y - y; p.jumping = false;
      if (this.lift <= 0 && up < R.hoverHeight + 0.9) { p.refreshAir(); p.onGround = false; p.vel.y = clamp((R.hoverHeight - up) * 9, -9, 13) + C.physics.gravity * dt; } else p.vel.y = Math.max(p.vel.y, -R.hoverFall * 1.5); return;
    }
    const h = this.thrust!, d = h.dir; h.t += dt; p.vel = { x: d.x * F.thrustSpeed, y: d.y * F.thrustSpeed + C.physics.gravity * dt, z: d.z * F.thrustSpeed };
    // La punta recorre una línea por delante. Sin crítico, se detiene en el primero.
    const c = p.center; for (const e of g.enemies) {
      if (e.dead || h.hit.has(e) || e.charmT > 0) continue; const o = e.center, t = clamp((o.x - c.x) * d.x + (o.y - c.y) * d.y + (o.z - c.z) * d.z, 0, F.thrustReach), q = { x: c.x + d.x * t, y: c.y + d.y * t, z: c.z + d.z * t }; if (!e.touchesSphere(q, 0.45)) continue;
      h.hit.add(e); if (e.parryT > 0) e.onParried(g); e.takeDamage(F.thrustDamage, d, h.crit ? 12 : 10, g, { source: 'ropera', melee: true }); p.gainMana(C.sword.manaOnHit); g.hitstop = Math.max(g.hitstop, 0.05); if (h.crit) this.phantoms.push({ e, n: F.phantoms, t: F.phantomDelay }); else if (!e.concealed) { h.stopped = true; break; }
    }
    for (const q of g.projectiles) if (q.owner === 'enemy' && !q.dead && dist3(q.pos, c) < 1.6) { q.dead = true; g.emit('cut', q.pos); } g.props.touch(g, { x: c.x + d.x * 1.4, y: c.y + d.y, z: c.z + d.z * 1.4 }, 0.5);
  }
  afterMove(g: Game): void {
    const p = this.p, h = this.thrust, r = this.broom;
    if (h) { const n = p.wall, stop = n && n.x * h.dir.x + n.z * h.dir.z < -0.75; if (h.t < C.duelist.thrustTime && !stop && !h.stopped) return; this.thrust = null; const v = h.stopped ? -4 : 7; p.vel = { x: h.dir.x * v, y: h.stopped ? 6 : h.dir.y > 0.2 ? 6 : 0, z: h.dir.z * v }; p.refreshAir(); return; }
    if (!r) return; const x = Math.sin(r.yaw), z = Math.cos(r.yaw), F = C.duelist, wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05;
    // Montado, la ropera va por delante como una lanza
    for (const e of g.enemies) if (!e.dead && e.charmT <= 0 && dist2(e.pos, p.pos) < e.radius + 1.3 && Math.abs(e.center.y - p.center.y) < 1.9 && r.t - (this.bumped.get(e) ?? -9) > 0.6) { this.bumped.set(e, r.t); e.takeDamage(F.joust, { x, z }, 14, g, { source: 'ropera', melee: true, lift: 8 }); g.hitstop = Math.max(g.hitstop, 0.04); g.emit('phantom', e.center, { r: 1.4 }); }
    if (r.release <= RELEASE && !wall) return; this.broom = null; g.emit('skateEnd', p.pos); if (wall) { this.flip = 0.5; p.vel = { x: -x * 6, y: 12, z: -z * 6 }; p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('gust', p.pos, { r: 2 }); }
  }
  onJump(g: Game): boolean {
    if (this.thrust) return true; const y = this.broom ? skim(g, this.p) : null; if (y === null || this.p.pos.y - y > C.ride.hoverHeight + 1) return !!this.broom;
    this.lift = 0.3; this.p.vel.y = C.ride.hoverJump; this.p.onGround = false; g.emit('jump', this.p.pos); return true;
  }

  // --- Habilidad: en guardia ---
  blocks(): boolean { return this.stance !== null; }
  onBlock(g: Game, from: V3, who?: Enemy): void {
    const F = C.duelist, p = this.p, foe = who && !who.dead && !who.concealed ? who : this.foeNear(g, from); this.stance = null; this.stanceCd = F.counterCooldown; this.inv = F.counterInvuln; p.vel.x *= 0.2; p.vel.z *= 0.2; g.hitstop = Math.max(g.hitstop, 0.09); g.emit('parry', { x: (from.x + p.pos.x) / 2, y: p.pos.y + 1.2, z: (from.z + p.pos.z) / 2 }, { text: '¡Contra!' }); p.gainMana(1);
    this.begin('riposte', 0.26); if (!foe) return; p.yaw = yawOf(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z); p.faceYaw = null; this.ripostes.push({ e: foe, t: clamp(dist3(foe.center, p.center) / 70, 0.05, 0.3), from: { ...p.center } });
  }
  /** A quién devolverle el golpe si no se sabe de quién era: el que esté en esa dirección. */
  private foeNear(g: Game, from: V3): Enemy | null { const p = this.p, a = yawOf(from.x - p.pos.x, from.z - p.pos.z); let best: Enemy | null = null, bs = Infinity; for (const e of g.enemies) { const d = dist2(e.pos, p.pos); if (e.dead || e.concealed || e.charmT > 0 || d > C.duelist.counterRange || !g.physics.sees(p.center, e.center)) continue; const s = d * (1 + Math.abs(wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - a))); if (s < bs) { bs = s; best = e; } } return best; }

  tick(dt: number, g: Game): void {
    const F = C.duelist; this.stanceCd = Math.max(0, this.stanceCd - dt); this.inv = Math.max(0, this.inv - dt); this.flip = Math.max(0, this.flip - dt);
    // Los cortes fantasma y las contras llegan aunque ya haya dado el relevo.
    for (const h of this.phantoms) { h.t -= dt; if (h.e.dead) { h.n = 0; continue; } if (h.t > 0 || h.n <= 0) continue; h.n--; h.t = F.phantomGap; h.e.takeDamage(F.phantom, { x: 0, z: 0 }, 0, g, { source: 'fantasma' }); g.emit('phantom', h.e.center, { r: 1 + h.e.radius }); } if (this.phantoms.length) this.phantoms = this.phantoms.filter((h) => h.n > 0);
    for (const r of this.ripostes) { r.t -= dt; if (r.t > 0 || r.e.dead) continue; const c = r.e.center, d = dist2(c, r.from) || 1, v = { x: (c.x - r.from.x) / d, z: (c.z - r.from.z) / d }; r.e.takeDamage(F.counter, v, 12, g, { source: 'ropera', fling: r.e.heavy ? undefined : 15 }); g.emit('phantom', c, { r: 1.4 + r.e.radius, to: r.from }); } if (this.ripostes.length) this.ripostes = this.ripostes.filter((r) => r.t > 0 && !r.e.dead);
  }
  invulnerable(): boolean { return this.inv > 0 || !!this.broom; }
  moveMult(): number { return this.stance !== null ? 0.35 : this.atk ? (this.p.onGround ? 0.42 : 0.85) : this.charging ? 0.5 : 1; }
  busy(): boolean { return super.busy() || this.drives() || this.stance !== null; }
  cancel(g: Game): void { super.cancel(g); this.thrust = null; this.stance = null; }
  stopRide(): void { this.broom = null; }
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.broom = newRide(yaw); this.lift = 0; this.bumped.clear(); g.emit('hover', this.p.pos, { kind: 'escoba' }); return true; }
  /** Entrada: saluda, y quien le ataque en ese instante se lleva la contra. */
  enter(g: Game): void { this.stance = -0.25; g.emit('guardUp', this.p.center, { kind: 'ropera', text: '¡En guardia!' }); }
}
