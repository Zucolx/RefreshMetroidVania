// Artificiero: cadena, bombas y gancho. Se balancea de las anillas, tira de los
// enemigos ligeros y asalta a los pesados.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, turnTo, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy, Hurl } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import { Projectile } from '../projectile.ts';
import { newRide, RELEASE, steer } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export interface HookAim { to: V3; enemy: Enemy | null; anchor: boolean; normal: { x: number; z: number } | null }

export class Artificer extends Kit {
  private bombCd = 0; private hookCd = 0; private launch = 0;

  busy(): boolean { return super.busy() || !!this.hook || !!this.rocket || this.sighting !== null; }
  invulnerable(): boolean { return !!this.rocket || this.hook?.phase === 'assault' || this.flip > 0.25; }
  moveMult(): number { return this.sighting !== null ? 0.35 : this.charging ? 0.4 : this.atk && this.p.onGround ? 0.45 : 1; }
  get launching(): boolean { return this.launch > 0; }
  cancel(g: Game): void { super.cancel(g); this.press = this.sighting = null; if (this.hook) { this.hook = null; g.emit('release', this.p.center); } }
  stopRide(): void { this.rocket = null; this.hook = null; this.press = this.sighting = null; }
  /** Tiempo con la tecla del gancho pulsada: un toque lanza solo; mantenida, se apunta a mano. */
  private press: number | null = null; private airT = 0;
  fallCap(): number { return this.sighting !== null && this.airT < C.artificer.aimAir ? 2.5 : Infinity; }

  update(dt: number, g: Game, inp: KitInput): void {
    const A = C.artificer, p = this.p, h = this.hook;
    if (this.rocket) return;
    if (inp.f.pressed.special && !inp.f.held.focus && this.hookCd <= 0 && (!h || h.phase === 'swing' || h.phase === 'hang' || h.phase === 'back' || h.phase === 'zip')) {
      // En pleno vuelo, ir a una anilla no espera; lo demás sale al soltar o se apunta manteniendo.
      if (h && h.phase !== 'back' || !p.onGround && this.aim(g)?.anchor) this.fire(g, this.aim(g)); else this.press = 0;
    }
    if (p.onGround) this.airT = 0;
    if (this.press !== null) {
      this.press += dt; if (inp.f.pressed.attack || inp.f.pressed.jump && this.sighting !== null) { this.press = this.sighting = null; }
      else if (!inp.f.held.special || inp.f.released.special) { const t = this.sighting !== null ? this.sight(g) : this.aim(g), by = this.sighting !== null; this.press = this.sighting = null; this.fire(g, t, by); }
      else if (this.press >= A.aimHold) {
        if (this.sighting === null) { this.sighting = 0; this.atk = null; this.charging = this.charged = false; p.endSprint(); const e = this.aim(g)?.enemy; g.emit('sight', p.center, { a: e ? yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) : undefined }); }
        this.sighting += dt; if (!p.onGround) this.airT += dt; p.faceTo(g.sight ? yawOf(g.sight.dir.x, g.sight.dir.z) : g.camYaw); return;
      }
    }
    if (h && h.phase !== 'back' && h.phase !== 'out') return;
    this.basic(dt, g, inp, { attack: (s) => this.lash(s, g), ground: () => this.lasso(g), air: () => this.drop(g), release: () => this.bouncer(g), delay: A.chargeDelay, time: A.aimTime, window: A.comboWindow, color: '#ffb35a' });
    if (this.atk) this.sweep(g);
    void p;
  }

  // --- Cadena ---
  private lash(step: number, g: Game): void {
    const A = C.artificer, p = this.p, t = g.lock && dist2(g.lock.pos, p.pos) < 11 ? g.lock : g.aimAssist(p, A.whipRange + 1.5, 70) ?? g.softTarget(p, A.whipRange + 1.5);
    if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    this.begin((['whip1', 'whip2', 'whip3'] as const)[step], A.whipTime * p.pace * (step === 2 ? 1.25 : 1)); g.emit('whip', p.center, { a: step });
  }
  private lasso(g: Game): void { this.begin('lasso', C.upArc.duration * 1.2); g.emit('whip', this.p.center, { a: 3 }); }
  private sweep(g: Game): void {
    const A = C.artificer, a = this.atk!, p = this.p, u = a.t / a.dur, up = a.type === 'lasso'; if (!(a.type.startsWith('whip') || up) || u < 0.18 || u > 0.8) return;
    const last = a.type === 'whip3', range = up ? 3.4 : A.whipRange * (last ? 1.12 : 1), half = up ? Math.PI : a.type === 'whip2' ? 0.45 : 0.85, yaw = p.faceYaw ?? p.yaw, y0 = p.pos.y - 0.7, y1 = p.pos.y + p.height + (up ? 2.6 : a.type === 'whip2' ? 1.8 : 0.9);
    g.props.strike(g, p.center, yaw, range, half, y0, y1, a.props);
    for (const e of g.sector(p.center, yaw, range, half, y0, y1)) {
      if (a.hit.has(e)) continue; a.hit.add(e); const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      e.takeDamage(up ? C.upArc.damage : last ? A.whip3 : A.whip1, { x: dx / d, z: dz / d }, last ? 14 : 8, g, { source: 'cadena', melee: true, lift: up ? C.upArc.lift : undefined }); p.gainMana(C.sword.manaOnHit); g.hitstop = Math.max(g.hitstop, C.sword.hitstop * (last ? 1.4 : 0.8));
    }
    for (const pr of g.projectiles) { if (pr.owner !== 'enemy' || pr.dead || pr.pos.y < y0 || pr.pos.y > y1) continue; const dx = pr.pos.x - p.pos.x, dz = pr.pos.z - p.pos.z; if (Math.hypot(dx, dz) < range + pr.radius && Math.abs(wrap(yawOf(dx, dz) - yaw)) < half + 0.25) { pr.dead = true; g.emit('cut', pr.pos); } }
  }

  // --- Bombas ---
  private bouncer(g: Game): void {
    const A = C.artificer, p = this.p, d = g.aimDir(p, 18), t = g.aimTarget(p, 18), c = p.center, yaw = yawOf(d.x, d.z), dist = t ? clamp(dist2(t.pos, p.pos), 2, 18) : 11; p.faceTo(yaw); this.begin('toss', 0.36);
    // Parábola que cae sobre el objetivo.
    const v = A.bouncerSpeed * clamp(dist / 11, 0.55, 1.15), T = dist / v, dy = t ? t.center.y - c.y : -0.4;
    g.projectiles.push(new Projectile({ kind: 'bouncer', owner: 'player', pos: { x: c.x + Math.sin(yaw) * 0.6, y: c.y + 0.5, z: c.z + Math.cos(yaw) * 0.6 }, vel: { x: Math.sin(yaw) * v, y: dy / T + A.bouncerGravity * T / 2, z: Math.cos(yaw) * v }, radius: 0.28, damage: 0, range: 99, gravity: A.bouncerGravity, bounces: A.bouncerBounces, fuse: A.bouncerFuse, blast: { r: A.bouncerRadius, damage: A.bouncerDamage, knock: 14, source: 'bomba', boost: A.bouncerBoost } }));
    g.emit('bomb', c);
  }
  private drop(g: Game): void {
    if (this.bombCd > 0) return; const A = C.artificer, p = this.p; this.bombCd = A.bombCooldown; this.begin('drop', 0.26);
    g.projectiles.push(new Projectile({ kind: 'bomb', owner: 'player', pos: { x: p.pos.x, y: p.pos.y + 0.1, z: p.pos.z }, vel: { x: p.vel.x * 0.4, y: -26, z: p.vel.z * 0.4 }, radius: 0.24, damage: 0, range: 40, gravity: 40, blast: { r: A.bombRadius, damage: A.bombDamage, knock: 10, source: 'bomba', boost: A.bombBoost } })); g.emit('bomb', p.pos);
  }

  // --- Gancho ---
  /** A qué se engancharía ahora mismo (la interfaz lo marca). */
  aim(g: Game): HookAim | null {
    const A = C.artificer, p = this.p, c = p.center, R = A.hookRange, go = p.move.x || p.move.z ? yawOf(p.move.x, p.move.z) : null;
    // Al explorar cuenta sobre todo lo que miras, corregido por hacia dónde vas.
    const yaw = g.lock ? go ?? p.yaw : go === null ? g.camYaw : g.camYaw + wrap(go - g.camYaw) * 0.6;
    if (g.lock && dist3(g.lock.center, c) < R && g.physics.sees(c, g.lock.center)) return { to: g.lock.center, enemy: g.lock, anchor: false, normal: null };
    let best: V3 | null = null, bs = Infinity;
    for (const o of g.props.list) { if (o.def.kind !== 'anchor') continue; const d = dist3(o.pos, c), dy = o.pos.y - c.y, a = Math.abs(wrap(yawOf(o.pos.x - c.x, o.pos.z - c.z) - yaw)); if (d > R || d < 2.2 || dy < -5 || (a > 1.35 && Math.hypot(o.pos.x - c.x, o.pos.z - c.z) > 2.5) || (this.hook?.anchor && dist3(this.hook.to, o.pos) < 0.5)) continue; const s = d * (1 + a * 1.1) - dy * 0.5; if (s < bs && g.physics.sees(c, o.pos)) { bs = s; best = o.pos; } }
    const e = g.aimAssist(p, R, 34) ?? (g.combatT > 0 ? g.softTarget(p, R, 80) : null); if (e && (p.onGround || !best)) return { to: e.center, enemy: e, anchor: false, normal: null };
    if (best) return { to: { ...best }, enemy: null, anchor: true, normal: null };
    const el = p.onGround ? 0.32 : 0.42, h = g.physics.cast({ x: c.x, y: c.y + 0.5, z: c.z }, Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el), R); if (h && h.dist > 2.5 && h.ny < 0.8) { const l = Math.hypot(h.nx, h.nz) || 1; return { to: h, enemy: null, anchor: false, normal: { x: h.nx / l, z: h.nz / l } }; }
    return null;
  }
  /** A mano: lo que hay bajo la mira, con un poco de imán hacia enemigos y anillas. */
  sight(g: Game): HookAim | null {
    const R = C.artificer.hookRange, p = this.p, c = p.center, s = g.sight ?? { from: { x: c.x, y: c.y + 0.4, z: c.z }, dir: { x: Math.sin(g.camYaw), y: 0, z: Math.cos(g.camYaw) } }, d = s.dir, start = Math.max(0, (c.x - s.from.x) * d.x + (c.y - s.from.y) * d.y + (c.z - s.from.z) * d.z);
    const off = (o: V3) => { const x = o.x - s.from.x, y = o.y - s.from.y, z = o.z - s.from.z, t = x * d.x + y * d.y + z * d.z; return t < start + 0.6 || dist3(o, c) > R ? 99 : Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t) - t * 0.02; };
    let best: HookAim | null = null, bs = 1.5;
    for (const e of g.enemies) { if (e.dead || e.concealed || e.charmT > 0) continue; const k = off(e.center) - e.radius * e.scale; if (k < bs * 0.75 && g.physics.sees(c, e.center)) { bs = Math.max(0, k); best = { to: e.center, enemy: e, anchor: false, normal: null }; } }
    for (const o of g.props.list) { if (o.def.kind !== 'anchor') continue; const k = off(o.pos); if (k < bs && g.physics.sees(c, o.pos)) { bs = k; best = { to: { ...o.pos }, enemy: null, anchor: true, normal: null }; } }
    if (best) return best;
    const h = g.physics.cast({ x: s.from.x + d.x * start, y: s.from.y + d.y * start, z: s.from.z + d.z * start }, d.x, d.y, d.z, R + 4), w = h && g.physics.cast(c, h.x - c.x, h.y - c.y, h.z - c.z, R); if (!w || w.dist < 2 || w.ny > 0.8) return null;
    const l = Math.hypot(w.nx, w.nz) || 1; return { to: w, enemy: null, anchor: false, normal: { x: w.nx / l, z: w.nz / l } };
  }
  /** Anilla que merece la atención de la cámara: solo explorando y con intención de usarla. */
  interest(g: Game): V3 | null {
    const p = this.p, h = this.hook; if (g.combatT > 0 || g.lock || p.dead) { this.want = 0; return null; }
    const t = h && h.phase !== 'swing' && h.phase !== 'hang' ? null : this.aim(g), on = !!t?.anchor && (!!h || !p.onGround || dist3(t.to, p.center) < 14); if (!on) { this.want = 0; return h?.anchor ? h.to : null; }
    // En el suelo espera a que te pares o vayas hacia ella: pasar de largo no mueve la cámara.
    this.want += 1 / 60; return h || !p.onGround || this.want > 0.45 && (!p.move.x && !p.move.z || Math.abs(wrap(yawOf(t!.to.x - p.pos.x, t!.to.z - p.pos.z) - yawOf(p.move.x, p.move.z))) < 0.6) ? t!.to : null;
  }
  private want = 0;
  private fire(g: Game, t: HookAim | null, byHand = false): void {
    const A = C.artificer, p = this.p, c = p.center, s = byHand ? g.sight : null, yaw = t ? yawOf(t.to.x - c.x, t.to.z - c.z) : s ? yawOf(s.dir.x, s.dir.z) : byHand ? g.camYaw : p.yaw; this.hookCd = A.hookCooldown; this.atk = null; this.charging = this.charged = false; p.endSprint(); if (!this.hook || this.hook.phase !== 'swing') p.faceTo(yaw);
    const to = t?.to ?? (s ? { x: c.x + s.dir.x * A.hookRange * 0.8, y: c.y + s.dir.y * A.hookRange * 0.8, z: c.z + s.dir.z * A.hookRange * 0.8 } : null) ?? { x: c.x + Math.sin(yaw) * A.hookRange * 0.8, y: c.y + 2.5, z: c.z + Math.cos(yaw) * A.hookRange * 0.8 };
    this.hook = { phase: 'out', pos: { x: c.x, y: c.y + 0.3, z: c.z }, to: { x: to.x, y: to.y, z: to.z }, enemy: t?.enemy ?? null, anchor: !!t?.anchor, len: 0, t: 0, normal: t?.normal ?? null }; if (!t) this.hook.len = -1; g.emit('hook', c);
  }
  drives(): boolean { const h = this.hook?.phase; return !!this.rocket || h === 'zip' || h === 'swing' || h === 'hang' || h === 'assault'; }

  tick(dt: number, g: Game): void {
    this.bombCd = Math.max(0, this.bombCd - dt); this.hookCd = Math.max(0, this.hookCd - dt); this.flip = Math.max(0, this.flip - dt); this.launch = this.p.onGround ? 0 : Math.max(0, this.launch - dt);
    const h = this.hook, A = C.artificer, p = this.p; if (!h) return; h.t += dt; const c = p.center;
    if (h.phase === 'out') {
      if (h.enemy) { if (h.enemy.dead) h.phase = 'back'; else h.to = h.enemy.center; }
      const d = dist3(h.to, h.pos), s = A.hookSpeed * dt;
      if (d > s) { h.pos.x += (h.to.x - h.pos.x) / d * s; h.pos.y += (h.to.y - h.pos.y) / d * s; h.pos.z += (h.to.z - h.pos.z) / d * s; return; }
      h.pos = { ...h.to }; h.t = 0; if (h.len < 0) { h.phase = 'back'; return; }
      g.emit('latch', h.pos); if (h.enemy) { h.phase = h.enemy.heavy ? 'assault' : 'pull'; } else h.phase = 'zip';
    } else if (h.phase === 'back') { const d = dist3(c, h.pos), s = A.hookSpeed * 1.2 * dt; if (d < s + 0.8) this.hook = null; else { h.pos.x += (c.x - h.pos.x) / d * s; h.pos.y += (c.y - h.pos.y) / d * s; h.pos.z += (c.z - h.pos.z) / d * s; } }
    else if (h.phase === 'pull') {
      const e = h.enemy!; if (e.dead || h.t > 1) { this.hook = null; return; }
      const d = dist3(c, e.center); h.pos = e.center; e.stun = Math.max(e.stun, 0.25);
      if (d > 1.7) { e.vel = { x: (c.x - e.pos.x) / d * A.pullSpeed, y: (c.y - 0.4 - e.pos.y) / d * A.pullSpeed + C.physics.gravity * dt, z: (c.z - e.pos.z) / d * A.pullSpeed }; e.onGround = false; return; }
      // Bomba pegada al cuerpo: sale despedido contra lo que tenga más cerca.
      e.vel = { x: 0, y: 0, z: 0 }; this.hook = null; g.hitstop = Math.max(g.hitstop, 0.08); g.emit('blast', e.center, { r: 1.6 });
      const to = this.hurlAt(e, g); e.takeDamage(A.grabDamage, { x: 0, z: 0 }, 0, g, { source: 'bomba', stun: 1.2 }); if (!e.dead) e.launchAt(to, g); p.faceTo(yawOf(to.at.x - p.pos.x, to.at.z - p.pos.z));
    }
  }

  /** Contra qué se lanza lo capturado: el enemigo u obstáculo más cercano y, si no hay nada, el suelo. */
  hurlAt(e: Enemy, g: Game): Hurl {
    const R = C.artificer.throwRange, c = e.center, foe = g.nearestEnemy(c, R, (k) => k !== e && !k.concealed && k.charmT <= 0 && k.type !== 'frog' && g.physics.sees(c, k.center)), df = foe ? dist3(foe.center, c) : Infinity;
    let at: V3 | null = null, dw = R; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, h = g.physics.cast({ x: c.x, y: e.pos.y + 0.9, z: c.z }, Math.sin(a), 0, Math.cos(a), dw); if (h && Math.abs(h.ny) < 0.5 && h.dist < dw) { dw = h.dist; at = h; } }
    if (foe && df <= dw) return { kind: 'enemigo', at: foe.center, foe }; if (at) return { kind: 'muro', at, foe: null };
    const p = this.p, y = p.yaw; return { kind: 'suelo', at: { x: e.pos.x + Math.sin(y) * 2.6, y: e.pos.y, z: e.pos.z + Math.cos(y) * 2.6 }, foe: null };
  }

  drive(dt: number, g: Game, inp: KitInput): void {
    const A = C.artificer, p = this.p, r = this.rocket, G = C.physics.gravity * dt;
    if (r) { steer(r, g, p, inp, A.rocketSpeed + Math.max(0, A.rocketStart - A.rocketSpeed) * Math.exp(-r.t * 3), A.rocketTurn, dt); return; }
    const h = this.hook!, c = p.center, dx = h.to.x - c.x, dy = h.to.y - c.y, dz = h.to.z - c.z, d = Math.hypot(dx, dy, dz) || 1; h.pos = h.enemy ? h.enemy.center : h.to; p.onGround = false; p.jumping = false; p.dashT = 0;
    if (h.phase === 'assault') {
      const e = h.enemy!; h.to = e.center; p.vel = { x: dx / d * A.assaultSpeed, y: dy / d * A.assaultSpeed + G, z: dz / d * A.assaultSpeed }; p.yaw = yawOf(dx, dz);
      if (e.dead || h.t > 1) { this.hook = null; return; } if (d > e.radius + 1.3) return;
      this.hook = null; const f = { x: dx / (Math.hypot(dx, dz) || 1), z: dz / (Math.hypot(dx, dz) || 1) }; g.areaDamage(c, 3.6, A.assaultSplash, 8, 'bomba'); e.takeDamage(A.assaultDamage - A.assaultSplash, f, 6, g, { source: 'bomba', stun: 0.9 }); g.emit('blast', c, { r: 3.6 }); g.hitstop = Math.max(g.hitstop, 0.1);
      p.vel = { x: -f.x * 9, y: 17, z: -f.z * 9 }; this.flip = 0.55; p.refreshAir(); return;
    }
    if (h.phase === 'zip') {
      const v = A.zipSpeed; p.vel = { x: dx / d * v, y: dy / d * v + G, z: dz / d * v }; if (Math.hypot(dx, dz) > 0.5) p.yaw = turnTo(p.yaw, yawOf(dx, dz), 20 * dt);
      if (h.anchor ? d < A.swingLength + v * dt : d < 1.15 + v * dt || h.t > 0.75 || (h.t > 0.08 && !!p.wall)) {
        p.refreshAir(); h.t = 0;
        if (h.anchor) { h.phase = 'swing'; h.len = Math.min(A.swingLength, d); const y = inp.moving ? yawOf(inp.move.x, inp.move.z) : p.yaw; p.vel = { x: Math.sin(y) * 13, y: Math.min(6, dy / d * 8), z: Math.cos(y) * 13 }; } else { h.phase = 'hang'; p.vel = { x: 0, y: G, z: 0 }; }
      }
      return;
    }
    if (h.phase === 'hang') { p.vel = { x: 0, y: G, z: 0 }; if (h.normal) p.yaw = yawOf(-h.normal.x, -h.normal.z); if (h.t > A.hangTime) this.hook = null; return; }
    // Balanceo: péndulo con la palanca como impulso.
    if (inp.moving) { p.vel.x += inp.move.x * A.swingPump * dt; p.vel.z += inp.move.z * A.swingPump * dt; }
    p.vel.y -= 0; const nx = -dx / d, ny = -dy / d, nz = -dz / d, out = p.vel.x * nx + (p.vel.y - G) * ny + p.vel.z * nz, over = d - h.len;
    if (over > -0.05) { const k = Math.max(out, 0) + over * 9; p.vel.x -= nx * k; p.vel.y -= ny * k; p.vel.z -= nz * k; }
    const s = Math.hypot(p.vel.x, p.vel.y, p.vel.z), q = Math.min(1, A.swingMax / (s || 1)) * Math.exp(-0.07 * dt); p.vel.x *= q; p.vel.y *= q; p.vel.z *= q; if (p.speed > 3) p.yaw = turnTo(p.yaw, yawOf(p.vel.x, p.vel.z), 8 * dt);
  }
  onJump(g: Game): boolean {
    const h = this.hook, A = C.artificer, p = this.p; if (!h || h.phase === 'out' || h.phase === 'back' || h.phase === 'pull' || h.phase === 'assault') return false;
    const wall = h.phase === 'hang' && h.normal; this.hook = null; p.refreshAir(); this.launch = 0.6;
    if (wall) { const into = p.move.x * wall.x + p.move.z * wall.z; p.vel = { x: p.move.x * 9 + wall.x * (into < -0.3 ? 0 : 7), y: C.player.jumpVel * (into < -0.3 ? 1.15 : 0.95), z: p.move.z * 9 + wall.z * (into < -0.3 ? 0 : 7) }; } else { p.vel.x *= A.swingBoost; p.vel.z *= A.swingBoost; p.vel.y = Math.max(0, p.vel.y) * 0.35 + A.swingLift; if (p.speed < 4 && (p.move.x || p.move.z)) { p.vel.x = p.move.x * 9; p.vel.z = p.move.z * 9; } }
    this.flip = 0.24; g.emit('release', p.center); g.emit('jump', p.pos); return true;
  }

  // --- Carrera cohete ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.rocket = newRide(yaw); g.emit('rocket', this.p.pos); return true; }
  afterMove(g: Game): void {
    const p = this.p, h = this.hook, r = this.rocket, A = C.artificer;
    if (h && p.onGround && h.phase === 'swing' && h.t > 0.12) { this.hook = null; g.emit('release', p.center); }
    if (!r) return; if (r.release > RELEASE && p.onGround) { this.rocket = null; g.emit('skateEnd', p.pos); return; }
    const x = Math.sin(r.yaw), z = Math.cos(r.yaw), wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05, foe = g.enemies.some((e) => !e.dead && !e.concealed && dist3(e.center, p.center) < e.radius + 1.1);
    if (!wall && !foe) return; this.rocket = null; this.flip = 0.5; p.vel = { x: -x * 8, y: 17, z: -z * 8 }; p.onGround = false; p.refreshAir();
    for (const e of g.enemies) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1; if (!e.dead && dist3(e.center, p.center) < A.rocketRadius + e.radius) e.takeDamage(A.rocketDamage, { x: dx / d, z: dz / d }, 0, g, { source: 'bomba', stun: 1.2, fling: 18 }); }
    g.props.blast(g, p.center, A.rocketRadius, 'bomba'); g.hitstop = Math.max(g.hitstop, 0.08); g.emit('blast', p.center, { r: A.rocketRadius });
  }
  /** Entrada: tres bombas a su alrededor y él entre el humo. */
  enter(g: Game): void { const p = this.p, S = C.swap; for (let i = 0; i < 3; i++) { const a = p.yaw + i * 2.094; g.blast({ x: p.pos.x + Math.sin(a) * 2.6, y: p.pos.y + 0.5, z: p.pos.z + Math.cos(a) * 2.6 }, { r: S.bombRadius, damage: S.bombDamage, knock: 13, source: 'bomba' }); } }
}
