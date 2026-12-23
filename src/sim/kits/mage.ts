// Maga: chispas que buscan, mariposas, viento bajo los pies, planeo y dos hadas.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import { hazardAt } from '../level.ts';
import { Projectile } from '../projectile.ts';
import { newRide, RELEASE, steer } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export class Mage extends Kit {
  glides = true;
  fairyCd = 0;
  private windCd = 0;

  update(dt: number, g: Game, inp: KitInput): void {
    const M = C.mage, p = this.p;
    if (inp.f.pressed.special && !inp.f.held.focus) this.summon(g);
    this.basic(dt, g, inp, { attack: (s) => this.spark(s, g), ground: () => this.gust(g), air: () => this.wind(g), release: () => this.butterflies(g), delay: M.chargeDelay, time: M.chargeTime, window: M.comboWindow, color: '#c08bff' });
    // Rastro de mariposas: nacen mientras sigue corriendo.
    if (this.trail) {
      const t = this.trail; t.spin += dt * 5; t.next -= dt;
      if (t.next <= 0 && t.n < M.trailMax) { t.n++; t.next = M.trailInterval; }
      for (const pr of g.projectiles) if (pr.owner === 'enemy' && !pr.dead && t.n > 0 && dist3(pr.pos, p.center) < 1.8 + pr.radius) { pr.dead = true; t.n--; g.emit('cut', pr.pos); }
      if (!this.hover) this.release(g);
    }
  }
  private get tip(): V3 { const p = this.p, y = p.faceYaw ?? p.yaw; return { x: p.pos.x + Math.sin(y) * 0.7, y: p.pos.y + 1.35, z: p.pos.z + Math.cos(y) * 0.7 }; }

  private spark(step: number, g: Game): void {
    const M = C.mage, p = this.p, last = step === 2, d = g.aimDir(p, M.sparkRange);
    p.faceTo(yawOf(d.x, d.z)); this.begin((['cast1', 'cast2', 'cast3'] as const)[step], M.castTime * p.pace * (last ? 1.35 : 1));
    g.projectiles.push(new Projectile({ kind: 'spark', owner: 'player', pos: this.tip, vel: { x: d.x * M.sparkSpeed, y: d.y * M.sparkSpeed, z: d.z * M.sparkSpeed }, radius: M.sparkRadius * (last ? 1.25 : 1), damage: last ? M.sparkFinalDamage : M.sparkDamage, range: M.sparkRange, pierce: last, seek: M.sparkSeek, tint: step, mana: 0.5, morph: M.morphChance, target: g.aimTarget(p, M.sparkRange) }));
    g.emit('spark', this.tip, { a: step });
  }
  private flutter(g: Game, from: V3, yaw: number, dmg: number, tint: number, up = 0.1): void {
    const M = C.mage, v = M.butterflySpeed * g.rng.range(0.8, 1.15);
    g.projectiles.push(new Projectile({ kind: 'butterfly', owner: 'player', pos: from, vel: { x: Math.sin(yaw) * v, y: up * v, z: Math.cos(yaw) * v }, radius: 0.35, damage: dmg, range: 34, seek: 22, wait: 0.22, tint }));
  }
  private butterflies(g: Game): void {
    const M = C.mage, p = this.p, d = g.aimDir(p, 20), yaw = yawOf(d.x, d.z); p.faceTo(yaw); this.begin('burst', 0.38);
    for (let i = 0; i < M.butterflies; i++) this.flutter(g, this.tip, yaw + (i / (M.butterflies - 1) - 0.5) * M.butterflySpread, M.butterflyDamage, i, d.y + (i % 2) * 0.22);
    // Las hadas también cargan: una mariposa extra cada una, con el doble de daño.
    for (const f of this.fairies?.list ?? []) { this.flutter(g, f.pos, yaw, M.butterflyDamage * C.fairies.chargedMult, 8); f.glow = 0; }
    g.emit('burst', this.tip);
  }
  /** Enfoque + atacar en el suelo: corriente de aire que aparta y levanta. */
  private gust(g: Game): void {
    if (this.windCd > 0) return; this.windCd = 0.3; const M = C.mage, p = this.p; this.begin('gust', 0.34);
    g.areaDamage(p.center, M.gustRadius, M.windDamage, 20, 'viento', 11);
    for (const pr of g.projectiles) if (pr.owner === 'enemy' && !pr.dead && dist3(pr.pos, p.center) < M.gustRadius + 0.8) { pr.dead = true; g.emit('cut', pr.pos); }
    g.emit('gust', p.pos, { r: M.gustRadius });
  }
  /** En el aire: si hay algo en lo que apoyarse debajo, el viento la lanza hacia arriba. */
  private wind(g: Game): void {
    if (this.windCd > 0) return; this.windCd = 0.25; const M = C.mage, p = this.p; this.begin('gust', 0.3);
    const e = g.enemies.find((k) => !k.dead && dist2(k.pos, p.pos) < k.radius + 1.8 && k.pos.y < p.pos.y + 0.4 && p.pos.y - k.pos.y - k.height < M.windRange);
    const pr = g.projectiles.find((k) => k.owner === 'enemy' && !k.dead && dist2(k.pos, p.pos) < 1.8 && k.pos.y < p.pos.y && p.pos.y - k.pos.y < M.windRange);
    let y = e ? e.pos.y + e.height : pr ? pr.pos.y : NaN;
    if (Number.isNaN(y)) for (let d = 0; d < M.windRange; d += 0.5) { const h = hazardAt(g.level, { ...p.pos, y: p.pos.y - d }); if (h) { y = h.y; break; } }
    if (Number.isNaN(y)) { g.emit('gust', p.pos, { r: 1 }); return; }
    if (e) { e.takeDamage(M.windDamage, { x: 0, z: 0 }, 0, g, { source: 'viento' }); p.gainMana(0.5); } if (pr) pr.dead = true;
    p.vel.y = M.windBounce; p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('gust', { x: p.pos.x, y, z: p.pos.z }, { r: 2.4 }); g.emit('pogo', p.pos);
  }

  // --- Hadas: se quedan con el equipo aunque la Maga descanse ---
  private summon(g: Game): void {
    const p = this.p;
    if (this.fairies) { g.emit('denied', p.center, { text: 'Las hadas ya os acompañan' }); return; }
    if (this.fairyCd > 0) { g.emit('denied', p.center, { text: `Hadas en ${this.fairyCd.toFixed(0)} s` }); return; }
    this.fairies = { life: C.fairies.duration, list: (['cura', 'ataca'] as const).map((role, i) => ({ role, pos: { x: p.pos.x + (i ? 0.8 : -0.8), y: p.pos.y + 1.6, z: p.pos.z }, cd: 0.4 + i * 0.15, t: i * Math.PI, glow: 0 })) };
    p.castT = 0.35; g.emit('fairies', p.center);
  }
  tick(dt: number, g: Game): void {
    this.windCd = Math.max(0, this.windCd - dt); const F = C.fairies, p = this.p, s = this.fairies;
    if (!s) { this.fairyCd = Math.max(0, this.fairyCd - dt); return; }
    s.life -= dt; if (s.life <= 0) { this.fairies = null; this.fairyCd = F.cooldown; for (const f of s.list) g.emit('fizzle', f.pos, { color: '#fff2a8' }); return; }
    for (const f of s.list) {
      f.t += dt; f.cd -= dt; f.glow = this.charging ? Math.min(1, f.glow + dt * 1.5) : Math.max(0, f.glow - dt * 3);
      const hurt = p.hp < p.maxHp && !p.dead, foe = f.role === 'ataca' || !hurt ? g.nearestEnemy(p.center, F.range, (e) => !e.concealed && g.physics.sees(p.center, e.center)) : null, c = foe ? foe.center : { ...p.center, y: p.center.y + 0.7 }, r = foe ? 2 : 1.25, a = f.t * 2.4;
      const k = 1 - Math.exp(-6 * dt); f.pos.x += (c.x + Math.sin(a) * r - f.pos.x) * k; f.pos.y += (c.y + 0.5 + Math.sin(f.t * 3.1) * 0.35 - f.pos.y) * k; f.pos.z += (c.z + Math.cos(a) * r - f.pos.z) * k;
      if (f.cd > 0 || g.story?.busy) continue;
      if (f.role === 'cura' && hurt) { f.cd = 1; p.hp = Math.min(p.maxHp, p.hp + F.heal); g.emit('recovered', p.center, { kind: 'hada' }); continue; }
      if (!foe) continue; f.cd = F.fireRate * (f.role === 'cura' ? 2 : 1); const t = foe.center, d = dist3(t, f.pos) || 1;
      g.projectiles.push(new Projectile({ kind: 'star', owner: 'player', pos: f.pos, vel: { x: (t.x - f.pos.x) / d * 24, y: (t.y - f.pos.y) / d * 24, z: (t.z - f.pos.z) / d * 24 }, radius: 0.25, damage: F.damage, range: 20, target: foe, tint: f.role === 'cura' ? 1 : 0 }));
    }
  }

  // --- Dash a velocidad máxima: levita sobre el suelo y el agua, con mariposas alrededor ---
  private gustT = 0; private lift = 0;
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.hover = newRide(yaw); this.lift = 0; this.trail ??= { n: 0, spin: 0, next: 0 }; g.emit('hover', this.p.pos); return true; }
  drives(): boolean { return !!this.hover; }
  invulnerable(): boolean { return !!this.hover; }
  /** Suelo o agua por debajo; null si no hay nada cerca o es una pared inclinada. */
  private floor(g: Game): number | null {
    // Mira también un poco por delante: así sube las orillas sin rozarlas.
    const p = this.p; let best: number | null = null;
    for (const t of [0, 0.07, 0.14]) { const x = p.pos.x + p.vel.x * t, z = p.pos.z + p.vel.z * t, h = g.physics.ground(x, p.pos.y + 0.9, z, 16), w = g.level.water(x, z), y = h ? h.y : -99, v = w > y && w < p.pos.y + 0.6 ? w : h && h.ny > 0.66 ? y : null; if (v !== null && (best === null || v > best)) best = v; } return best;
  }
  drive(dt: number, g: Game, inp: KitInput): void {
    const R = C.ride, p = this.p, r = this.hover!; steer(r, g, p, inp, R.hoverSpeed, R.hoverTurn, dt, true); this.gustT = Math.max(0, this.gustT - dt); this.lift = Math.max(0, this.lift - dt);
    const y = this.floor(g), up = y === null ? 99 : p.pos.y - y; p.jumping = false;
    if (this.lift <= 0 && up < R.hoverHeight + 0.9) { p.refreshAir(); p.onGround = false; p.vel.y = clamp((R.hoverHeight - up) * 9, -9, 13) + C.physics.gravity * dt; }
    else p.vel.y = Math.max(p.vel.y, -R.hoverFall);
  }
  onJump(g: Game): boolean {
    const y = this.hover ? this.floor(g) : null; if (y === null || this.p.pos.y - y > C.ride.hoverHeight + 1) return false;
    this.lift = 0.3; this.p.vel.y = C.ride.hoverJump; this.p.onGround = false; g.emit('jump', this.p.pos); return true;
  }
  afterMove(g: Game): void {
    const p = this.p, r = this.hover; if (!r) return;
    const x = Math.sin(r.yaw), z = Math.cos(r.yaw), wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05;
    // Al pasar junto a alguien, el viento lo aparta y ella sigue su camino.
    if (this.gustT <= 0 && g.enemies.some((e) => !e.dead && !e.concealed && dist3(e.center, p.center) < e.radius + 1.7)) { this.gustT = 0.35; g.areaDamage(p.center, C.mage.gustRadius * 0.7, C.mage.windDamage * 1.5, 18, 'viento', 11); g.emit('gust', p.pos, { r: 2.6 }); }
    if (r.release <= RELEASE && !wall) return; this.hover = null; g.emit('skateEnd', p.pos);
    if (wall) { p.vel = { x: -x * 5, y: 9, z: -z * 5 }; p.onGround = false; p.refreshAir(); g.emit('gust', p.pos, { r: 2 }); }
  }
  private release(g: Game): void { const t = this.trail; this.trail = null; if (t) for (let i = 0; i < t.n; i++) this.flutter(g, { ...this.p.center }, (i / t.n) * Math.PI * 2, C.mage.butterflyDamage, i, 0.4); }
  stopRide(): void { this.trail = null; this.hover = null; }
  /** Entrada: un tornado que levanta a los enemigos. */
  enter(g: Game): void { const p = this.p, S = C.swap; g.areaDamage(p.center, S.tornadoRadius, S.tornadoDamage, 15, 'viento', 14); g.emit('gust', p.pos, { r: S.tornadoRadius, kind: 'tornado' }); }
}
