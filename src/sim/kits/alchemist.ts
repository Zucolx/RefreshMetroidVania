// Alquimista errante: frascos en arco, ácido que disuelve rejas, y dos pieles:
// piedra (aguanta) y etérea (los golpes lo atraviesan y cruza velos de ánimas).
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import { Projectile } from '../projectile.ts';
import { Zone } from '../zone.ts';
import { newRide, RELEASE, steer } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export class Alchemist extends Kit {
  private skinCd = 0; private dropCd = 0; private vapor = 0;

  update(dt: number, g: Game, inp: KitInput): void {
    if (this.surf) return; const A = C.alchemist, p = this.p, f = inp.f;
    // Transmutación: pulsar, piedra; mantener, etérea.
    if (f.pressed.special && !f.held.focus && this.drink === null) {
      if (this.skin) g.emit('denied', p.center, { text: 'Ya estás transmutado' }); else if (this.skinCd > 0) g.emit('denied', p.center, { text: `Transmutación en ${Math.ceil(this.skinCd)} s` }); else this.drink = 0;
    }
    if (this.drink !== null) { this.drink += dt; if (this.drink >= A.holdTime) this.transmute('etereo', g); else if (!f.held.special || f.released.special) this.transmute('piedra', g); }
    this.basic(dt, g, inp, { attack: (s) => this.throw(s, g), ground: () => this.cloud(g), air: () => this.drop(g), release: () => this.acid(g), delay: A.chargeDelay, time: A.chargeTime, window: A.comboWindow, color: '#7aff8a' });
  }
  private transmute(kind: 'piedra' | 'etereo', g: Game): void {
    this.drink = null; this.skin = { kind, t: C.alchemist.skinTime }; this.p.castT = 0.3; g.emit('skin', this.p.center, { kind, text: kind === 'piedra' ? '¡Piel de piedra!' : '¡Piel etérea!' });
  }
  get ethereal(): boolean { return this.skin?.kind === 'etereo'; }
  takenMult(): number { return this.skin?.kind === 'piedra' ? C.alchemist.stoneTaken : 1; }
  dmgMult(): number { return this.ethereal ? C.alchemist.etherDamage : 1; }
  moveMult(): number { return super.moveMult() * (this.skin?.kind === 'piedra' ? 0.8 : 1) * (this.drink !== null ? 0.6 : 1); }
  busy(): boolean { return super.busy() || this.drink !== null || !!this.surf; }
  tick(dt: number, g: Game): void {
    this.dropCd = Math.max(0, this.dropCd - dt);
    if (this.skin) { this.skin.t -= dt; if (this.skin.t <= 0) { g.emit('skin', this.p.center, { kind: 'fin' }); this.skin = null; this.skinCd = C.alchemist.skinCooldown; } } else this.skinCd = Math.max(0, this.skinCd - dt);
  }
  cancel(g: Game): void { super.cancel(g); this.drink = null; }
  swapOut(g: Game): void { super.swapOut(g); if (this.skin) { this.skin = null; this.skinCd = C.alchemist.skinCooldown; } }

  // --- Frascos ---
  private get hand(): V3 { const p = this.p, y = p.faceYaw ?? p.yaw; return { x: p.pos.x + Math.sin(y) * 0.55, y: p.pos.y + 1.5, z: p.pos.z + Math.cos(y) * 0.55 }; }
  /** Velocidad para que el frasco caiga sobre el objetivo (o a media distancia si no lo hay). */
  private arc(g: Game, far: number): { vel: V3; yaw: number } {
    const A = C.alchemist, p = this.p, d = g.aimDir(p, A.range), t = g.aimTarget(p, A.range), yaw = yawOf(d.x, d.z), dist = t ? clamp(dist2(t.pos, p.pos), 1.2, A.range) : far, T = clamp(dist / A.speed, 0.28, 0.8), dy = t ? t.center.y - (p.pos.y + 1.5) : -1.3, lead = t ? T * 0.6 : 0;
    return { yaw, vel: { x: Math.sin(yaw) * dist / T + (t?.vel.x ?? 0) * lead, y: dy / T + A.gravity * T / 2, z: Math.cos(yaw) * dist / T + (t?.vel.z ?? 0) * lead } };
  }
  private throw(step: number, g: Game): void {
    const A = C.alchemist, big = step === 2, a = this.arc(g, 9), charm = g.rng.chance(A.charmChance); this.p.faceTo(a.yaw); this.begin((['flask1', 'flask2', 'flask3'] as const)[step], A.castTime * this.p.pace * (big ? 1.3 : 1));
    g.projectiles.push(new Projectile({ kind: 'flask', owner: 'player', pos: this.hand, vel: a.vel, radius: big ? 0.3 : 0.24, damage: 0, range: 60, gravity: A.gravity, tint: charm ? 3 : step, charm, mana: 0.5, blast: { r: big ? A.bigRadius : A.radius, damage: big ? A.bigDamage : A.damage, knock: 7, source: 'frasco' } })); g.emit('swing', this.p.center, { a: step });
  }
  /** Cargado: frasco grande de ácido. Deja charco y disuelve el óxido. */
  private acid(g: Game): void {
    const A = C.alchemist, a = this.arc(g, 9); this.p.faceTo(a.yaw); this.begin('flaskBig', 0.36);
    g.projectiles.push(new Projectile({ kind: 'flask', owner: 'player', pos: this.hand, vel: a.vel, radius: 0.36, damage: 0, range: 60, gravity: A.gravity, tint: 4, acid: { r: A.puddle, time: A.puddleTime, dps: A.puddleDps }, blast: { r: A.bigRadius, damage: A.acidDamage, knock: 9, source: 'acido' } })); g.emit('swing', this.p.center, { a: 2 });
  }
  /** Enfoque + atacar en el suelo: rompe un frasco a sus pies y la nube aparta y frena. */
  private cloud(g: Game): void {
    if (this.dropCd > 0) return; const A = C.alchemist, p = this.p; this.dropCd = 0.7; this.begin('cloud', 0.36); g.areaDamage(p.center, A.cloudRadius, A.cloudDamage, 14, 'frasco', 9);
    for (let i = 0; i < 3; i++) { const a = p.yaw + i * 2.1; g.zones.push(new Zone('vapor', { x: p.pos.x + Math.sin(a) * 1.4, y: p.pos.y, z: p.pos.z + Math.cos(a) * 1.4 }, 1.5, 1.6, A.vaporDps)); } g.emit('blast', p.center, { r: A.cloudRadius, kind: 'frasco', a: 1 });
  }
  /** En el aire: frasco inestable bajo los pies. Si estalla cerca, lo lanza hacia arriba. */
  private drop(g: Game): void {
    if (this.dropCd > 0) return; const A = C.alchemist, p = this.p; this.dropCd = A.dropCooldown; this.begin('drop', 0.26);
    g.projectiles.push(new Projectile({ kind: 'flask', owner: 'player', pos: { x: p.pos.x, y: p.pos.y + 0.1, z: p.pos.z }, vel: { x: p.vel.x * 0.3, y: -26, z: p.vel.z * 0.3 }, radius: 0.24, damage: 0, range: 40, gravity: 40, tint: 2, blast: { r: A.bigRadius, damage: A.dropDamage, knock: 9, source: 'frasco', boost: A.boost } }));
  }
  // --- Dash a velocidad máxima: cabalga una ola de poción que deja vapores ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.surf = newRide(yaw); this.vapor = 0; g.emit('surf', this.p.pos); return true; }
  drives(): boolean { return !!this.surf; }
  invulnerable(): boolean { return !!this.surf; }
  drive(dt: number, g: Game, inp: KitInput): void {
    const A = C.alchemist, p = this.p; steer(this.surf!, g, p, inp, C.ride.surfSpeed, C.ride.surfTurn, dt); this.vapor -= dt;
    if (this.vapor <= 0 && p.onGround) { this.vapor = A.vaporEvery; g.zones.push(new Zone('vapor', { ...p.pos }, A.vaporRadius, A.vaporTime, A.vaporDps)); }
  }
  afterMove(g: Game): void {
    const p = this.p, r = this.surf; if (!r) return; if (r.release > RELEASE && p.onGround) { this.surf = null; g.emit('skateEnd', p.pos); return; }
    const x = Math.sin(r.yaw), z = Math.cos(r.yaw), wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05, foe = g.enemies.some((e) => !e.dead && !e.concealed && dist2(e.pos, p.pos) < e.radius + 0.9 && Math.abs(e.pos.y - p.pos.y) < 1.5); if (!wall && !foe) return;
    // La ola rompe: salpica ácido y él sale rebotado.
    const A = C.alchemist; this.surf = null; this.flip = 0.5; p.vel = { x: -x * 7, y: 16, z: -z * 7 }; p.onGround = false; p.refreshAir(); p.invulnT = Math.max(p.invulnT, 0.5); g.areaDamage(p.center, A.cloudRadius, A.acidDamage, 14, 'acido', 9); g.spill(p.pos, { r: A.puddle, time: A.puddleTime * 0.6, dps: A.puddleDps }); g.emit('blast', p.center, { r: A.cloudRadius, kind: 'frasco', a: 4 });
  }
  stopRide(): void { this.surf = null; }
  /** Entrada: tres frascos de colores estallan alrededor y aparece entre el humo. */
  enter(g: Game): void { const p = this.p, S = C.swap; for (let i = 0; i < 3; i++) { const a = p.yaw + (i - 1) * 2.1, at = { x: p.pos.x + Math.sin(a) * 2.2, y: p.pos.y + 0.6, z: p.pos.z + Math.cos(a) * 2.2 }; g.areaDamage(at, S.flaskRadius, S.flaskDamage, 14, 'frasco', 10); g.emit('blast', at, { r: S.flaskRadius, kind: 'frasco', a: i }); } }
}
