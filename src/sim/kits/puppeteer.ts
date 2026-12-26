// El Titiritero, medio araña: desciende de gente que pactó con la Tejedora. Ya
// no tiene títere: teje. Cada golpe de seda ata un hilo al enemigo (hasta tres),
// y los hilos lo frenan y le beben la vida. Quien cae con tres queda envuelto
// en un capullo, que se pisa, se bebe o se revienta. Cargado, tiende un telar en
// el suelo; en el aire, se ancla y rebota. Su habilidad tira de todos los
// hilos o, mantenida, los corta de golpe.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import { hazardAt } from '../level.ts';
import type { Attack } from './kit.ts';
import { sweep } from './melee.ts';
import { Kit, type KitInput } from './kit.ts';

/** Tela de araña en el suelo: pega y ata a quien la pisa. */
export interface Loom { pos: V3; r: number; t: number; ticks: Map<Enemy, number> }
/** Un enemigo envuelto en seda. */
export interface Cocoon { pos: V3; r: number; h: number; life: number; state: 'cae' | 'quieto' | 'seco' | 'roto'; t: number; vy: number; yaw: number }
/** Hilo tendido al esprintar. */
export interface Strand { a: V3; b: V3; t: number }

/** A quién no se le puede atar un hilo. */
const canTie = (e: Enemy): boolean => !e.dead && !e.concealed && !e.solid && e.charmT <= 0 && e.type !== 'ghost', canWrap = (e: Enemy): boolean => !e.boss && !e.lost && !e.solid && e.type !== 'ghost';

export class Puppeteer extends Kit {
  readonly tied = new Set<Enemy>(); looms: Loom[] = []; cocoons: Cocoon[] = []; strands: Strand[] = []; private blocks_ = new Map<Cocoon, () => void>();
  /** Habilidad pulsada: tirón al soltar, corte si se mantiene. */ spec: { t: number; done: boolean } | null = null; pullCd = 0; cutCd = 0;
  /** Para el dibujo: brazos de araña desplegados (0…1), ojillos encendidos, comiendo, latido del drenaje e hilo de anclaje. */ arms = 0; glow = 0; feedT = 0; pulse = 0; anchor: { to: V3; t: number; len: number; stuck: boolean } | null = null;
  /** Va dejando hilos. */ trailing: V3 | null = null; private drainT = 1; private cutAt = new Map<Enemy, number>(); private done = new WeakSet<Enemy>(); private burstBy = new WeakMap<Attack, Set<Cocoon>>();
  glides = true;
  get webproof(): boolean { return true; }
  get threads(): number { let n = 0; for (const e of this.tied) n += e.silk?.n ?? 0; return n; }
  private get perHit(): number { return this.p.amulets.has('hilos') ? 2 : 1; }

  update(dt: number, g: Game, inp: KitInput): void {
    const K = C.puppeteer, p = this.p, f = inp.f;
    if (this.spec) { const s = this.spec; s.t += dt; if (!s.done && s.t >= K.holdTime) { s.done = true; this.cut(g); } if (!f.held.special) { if (!s.done) this.pull(g); this.spec = null; } return; }
    if (f.pressed.special && !f.held.focus) { this.cancel(g); this.spec = { t: 0, done: false }; return; }
    if (!g.story && f.pressed.item) { const c = this.nearest(1.9); if (c && p.onGround) this.feed(c, g); }
    this.basic(dt, g, inp, { attack: (s) => this.lash(s, g), ground: () => { this.begin('silkUp', C.upArc.duration * p.pace); this.glow = 0.3; g.emit('swing', p.center, { kind: 'seda' }); }, air: () => { this.begin('anchor', 0.42); this.anchor = { to: { ...p.pos }, t: 0, len: 0, stuck: false }; p.vel.y = Math.min(p.vel.y, -3); g.emit('swing', p.center, { kind: 'seda' }); }, release: () => this.weave(g), delay: K.chargeDelay, time: K.chargeTime, window: K.comboWindow, color: '#e4e7f0' });
    const a = this.atk; if (!a) return; const k = a.t / a.dur; if (a.type === 'anchor') { this.reach(dt, g, a); return; } if (a.type === 'loom' || k <= 0.16 || k >= 0.8) return;
    const up = a.type === 'silkUp', pull = a.type === 'silk3', had = new Set(a.hit), range = up ? C.upArc.range + 0.5 : pull ? K.reach * 1.1 : K.reach, half = up ? 1.8 : pull ? 0.42 : 1.15;
    sweep(g, p, a, { range, half, damage: up ? C.upArc.damage : pull ? K.damage3 : K.damage1, knock: pull ? -K.pullKnock : up ? 3 : 4, high: up ? 2.8 : 1.1, lift: up ? C.upArc.lift : undefined, source: 'seda' }); for (const e of a.hit) if (!had.has(e)) this.tie(e, g, this.perHit);
    // Los golpes revientan los capullos
    const seen = this.burstBy.get(a) ?? new Set<Cocoon>(); this.burstBy.set(a, seen); const y = p.faceYaw ?? p.yaw; for (const c of this.cocoons) if (c.state === 'quieto' && !seen.has(c) && dist2(c.pos, p.pos) < range + c.r && Math.abs(c.pos.y - p.pos.y) < 2.6 && Math.abs(wrap(yawOf(c.pos.x - p.pos.x, c.pos.z - p.pos.z) - y)) < half + 0.35) { seen.add(c); this.burst(c, g); }
  }
  /** Abanico, cruce y tirón seco. */
  private lash(step: number, g: Game): void {
    const K = C.puppeteer, p = this.p; this.begin((['silk1', 'silk2', 'silk3'] as const)[step], (step === 2 ? K.duration3 : K.duration1) * p.pace); this.glow = 0.3; g.emit('swing', p.center, { a: step, kind: 'seda' });
    const t = g.lock && dist2(g.lock.pos, p.pos) < K.reach + 4 ? g.lock : g.aimAssist(p, K.reach + 1.4, C.sword.magnetAngle) ?? g.softTarget(p, K.reach + 1.4); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z));
    // Un paso, solo si se queda corto
    const gap = t ? dist2(t.pos, p.pos) - t.radius : 0, v = 9 * clamp((gap - K.reach + 0.7) / 1.4, 0, 1) * (p.onGround ? 1 : 0.6), y = p.faceYaw ?? p.yaw; p.vel.x = p.vel.x * 0.4 + Math.sin(y) * v; p.vel.z = p.vel.z * 0.4 + Math.cos(y) * v; if (!p.onGround) p.vel.y = Math.max(p.vel.y, -4);
  }

  // --- Hilos atados ---
  tie(e: Enemy, g: Game, k = 1): void {
    const K = C.puppeteer; if (!canTie(e)) return; if (!this.tied.has(e) && this.tied.size >= K.maxTied) this.untie(this.tied.values().next().value!); const was = e.silk?.n ?? 0, n = Math.min(K.maxThreads, was + k); e.silk = { n, t: K.threadTime, cut: false }; this.tied.add(e); g.emit('threads', e.center, { kind: 'ata' }); g.story?.weaver(e.type);
    if (n >= K.maxThreads && was < n) g.emit('text', { ...e.center, y: e.pos.y + e.height + 0.5 }, { text: e.boss ? '¡Hilos!' : '¡Atrapado!', color: '#f4f6fb' });
  }
  private untie(e: Enemy): void { e.silk = null; this.tied.delete(e); }
  private untieAll(): void { for (const e of this.tied) e.silk = null; this.tied.clear(); }
  /** Caducan, se rompen de lejos y, cada segundo, beben. */
  private threadsTick(dt: number, g: Game): void {
    const K = C.puppeteer, p = this.p; for (const e of [...this.tied]) { if (e.dead) { this.wrap(e, g); this.untie(e); continue; } if (!e.silk) { this.tied.delete(e); continue; } e.silk.t -= dt; if (e.silk.t <= 0 || dist3(e.center, p.center) > K.breakRange) { g.emit('fizzle', e.center, { color: '#e4e7f0' }); this.untie(e); } }
    this.pulse = Math.max(0, this.pulse - dt); this.drainT -= dt; if (this.drainT > 0) return; this.drainT = 1; if (!this.tied.size || p.dead) return; let heal = 0; for (const e of [...this.tied]) { const n = e.silk!.n; heal += n * K.drainHeal * (e.boss ? K.drainBossMult : 1); e.takeDamage(n * K.drainDamage, { x: 0, z: 0 }, 0, g, { source: 'drenaje' }); if (e.dead) { this.wrap(e, g); this.untie(e); } }
    this.pulse = 0.45; const cap = p.maxHp * K.drainCap; if (p.hp < cap && heal > 0) { const got = Math.min(heal, K.drainMax, cap - p.hp); p.hp += got; g.emit('text', { ...p.center, y: p.center.y + 1.1 }, { text: '+' + Math.max(1, Math.round(got)), color: '#ff7a8a' }); }
  }

  // --- Capullos ---
  /** Quien cae con tres hilos, o por un corte, queda envuelto. */
  private wrap(e: Enemy, g: Game): void {
    const K = C.puppeteer; if (this.done.has(e) || !canWrap(e) || !e.silk || !(e.silk.n >= K.maxThreads || e.silk.cut) || hazardAt(g.level, e.pos)) return; this.done.add(e); const s = e.scale; if (this.cocoons.length >= 6) this.drop(this.cocoons[0], g); this.cocoons.push({ pos: { ...e.pos }, r: clamp(e.radius * s + 0.14, 0.45, 0.95), h: clamp(e.height * s * 0.95, 1.05, 2.1), life: K.cocoonTime, state: 'cae', t: 0, vy: 0, yaw: e.yaw }); g.emit('text', { ...e.center, y: e.pos.y + e.height + 0.4 }, { text: 'Capullo', color: '#f4f6fb' }); g.emit('threads', e.center, { kind: 'envuelve' }); g.story?.tip('capullo');
  }
  /** El capullo entero más cercano. */
  nearest(r: number): Cocoon | null { let best: Cocoon | null = null, bd = r; for (const c of this.cocoons) { const d = dist2(c.pos, this.p.pos) - c.r; if (c.state === 'quieto' && d < bd && Math.abs(c.pos.y - this.p.pos.y) < 1.6) { bd = d; best = c; } } return best; }
  feed(c: Cocoon, g: Game): void {
    const K = C.puppeteer, p = this.p; if (c.state !== 'quieto') return; this.loosen(c, g); c.state = 'seco'; c.t = 0; p.hp = Math.min(p.maxHp, p.hp + K.feedHp); p.gainMana(K.feedMana); this.feedT = 0.7; this.glow = 0.9; p.yaw = yawOf(c.pos.x - p.pos.x, c.pos.z - p.pos.z); const at = { ...c.pos, y: c.pos.y + c.h / 2 }; g.emit('text', { ...p.center, y: p.center.y + 1.1 }, { text: '+' + K.feedHp, color: '#ff7a8a' }); g.emit('threads', at, { kind: 'bebe', to: { ...p.center } }); g.story?.fed();
  }
  private burst(c: Cocoon, g: Game): void {
    const K = C.puppeteer, at = { ...c.pos, y: c.pos.y + c.h / 2 }; this.loosen(c, g); c.state = 'roto'; c.t = 0; for (const e of g.enemies) { const d = dist2(e.pos, c.pos); if (e.dead || e.concealed || d > K.burstRadius + e.radius || Math.abs(e.center.y - at.y) > 3) continue; e.takeDamage(K.burstDamage, { x: (e.pos.x - c.pos.x) / (d || 1), z: (e.pos.z - c.pos.z) / (d || 1) }, 5, g, { source: 'seda' }); this.tie(e, g, K.burstThreads); } g.emit('threads', at, { kind: 'onda', r: K.burstRadius }); g.emit('text', { ...at, y: at.y + 1.2 }, { text: '¡Seda!', color: '#f4f6fb' });
  }
  private loosen(c: Cocoon, g: Game): void { const b = this.blocks_.get(c); if (b) { b(); this.blocks_.delete(c); g.physics.commit(); } }
  private drop(c: Cocoon, g: Game): void { this.loosen(c, g); this.cocoons = this.cocoons.filter((q) => q !== c); }
  private cocoonsTick(dt: number, g: Game): void {
    const p = this.p; for (const c of [...this.cocoons]) {
      c.t += dt; if (c.state === 'seco' || c.state === 'roto') { if (c.t > 0.5) this.drop(c, g); continue; } c.life -= dt; if (c.life <= 0) { g.emit('fizzle', { ...c.pos, y: c.pos.y + c.h / 2 }, { color: '#e4e7f0' }); this.drop(c, g); continue; }
      if (c.state === 'cae') { c.vy = Math.max(-26, c.vy - C.physics.gravity * dt); const h = g.physics.ground(c.pos.x, c.pos.y + 0.6, c.pos.z, 1.4 - c.vy * dt), ny = c.pos.y + c.vy * dt; if (h && ny <= h.y + 0.02) { c.pos.y = h.y; c.state = 'quieto'; c.t = 0; } else { c.pos.y = ny; if (ny < -40) this.drop(c, g); } continue; }
      // Se vuelve macizo en cuanto no hay nadie dentro, y para los disparos
      if (!this.blocks_.has(c) && (dist2(p.pos, c.pos) > c.r + p.radius + 0.05 || p.pos.y > c.pos.y + c.h - 0.1)) { this.blocks_.set(c, g.physics.gate({ x: c.pos.x, y: c.pos.y + c.h / 2, z: c.pos.z }, c.r * 1.9, c.h, c.r * 1.9, 0, true)); g.physics.commit(); }
      for (const q of g.projectiles) if (q.owner === 'enemy' && !q.dead && q.kind !== 'sonic' && dist2(q.pos, c.pos) < c.r + q.radius + 0.1 && q.pos.y > c.pos.y && q.pos.y < c.pos.y + c.h) { q.dead = true; c.life -= 0.5; g.emit('cut', q.pos); }
    }
  }

  // --- Telar ---
  private weave(g: Game): void {
    const K = C.puppeteer, p = this.p, t = g.aimTarget(p, K.loomDist + 3); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); this.begin('loom', 0.42 * p.pace); this.glow = 0.5; const y = p.faceYaw ?? p.yaw, want = t ? clamp(dist2(t.pos, p.pos), 1.4, K.loomDist + 3) : K.loomDist, x = Math.sin(y), z = Math.cos(y), w = g.physics.cast(p.center, x, 0, z, want + 0.5), d = w ? Math.max(0.6, w.dist - 0.5) : want, h = g.physics.ground(p.pos.x + x * d, p.pos.y + 0.8, p.pos.z + z * d, 9); const pos = { x: p.pos.x + x * d, y: h?.y ?? p.pos.y, z: p.pos.z + z * d }; this.looms.push({ pos, r: K.loomRadius, t: K.loomTime, ticks: new Map() }); if (this.looms.length > 3) this.looms.shift(); g.emit('charged', p.center); g.emit('threads', { ...pos, y: pos.y + 0.2 }, { kind: 'telar', r: K.loomRadius }); g.story?.tip('telar');
  }
  private loomsTick(dt: number, g: Game): void {
    const K = C.puppeteer, on = this.p.who === 'titiritero'; for (const l of this.looms) { l.t -= dt; for (const e of g.enemies) { if (e.dead || e.concealed || dist2(e.pos, l.pos) > l.r + e.radius || e.pos.y < l.pos.y - 1.2 || e.pos.y > l.pos.y + 1.5) continue; if (!e.boss) e.stuckT = Math.max(e.stuckT, 0.25); else e.slowT = Math.max(e.slowT, 0.2); const t = (l.ticks.get(e) ?? 0) - dt; l.ticks.set(e, t <= 0 ? K.loomTick : t); if (t <= 0 && on) this.tie(e, g); } } if (this.looms.length) this.looms = this.looms.filter((l) => l.t > 0);
  }

  // --- Ancla de seda ---
  /** Un hilo hacia abajo: en lo primero que toque se ancla y tira de él hacia arriba. */
  private reach(dt: number, g: Game, a: Attack): void {
    const K = C.puppeteer, p = this.p, A = this.anchor; if (a.done || !A) return; A.len = Math.min(K.diveRange, A.len + K.diveSpeed * dt); const tip = p.pos.y - A.len, foe = g.enemies.filter((e) => !e.dead && !e.concealed && dist2(e.pos, p.pos) < e.radius + 0.95 && e.pos.y < p.pos.y + 0.4 && e.pos.y + e.height * e.scale > tip).sort((x, y) => y.pos.y - x.pos.y)[0], shot = g.projectiles.find((q) => q.owner === 'enemy' && !q.dead && dist2(q.pos, p.pos) < 1 && q.pos.y < p.pos.y + 0.4 && q.pos.y > tip - 0.3), h = g.physics.ground(p.pos.x, p.pos.y + 0.3, p.pos.z, A.len + 0.35); A.to = { x: p.pos.x, y: tip, z: p.pos.z };
    if (foe) { A.to = { ...foe.center }; foe.takeDamage(K.dive, { x: 0, z: 0 }, 0, g, { source: 'seda', melee: true }); this.tie(foe, g, this.perHit); p.gainMana(C.sword.manaOnHit); this.rebound(g, a, K.bounce); } else if (shot) { shot.dead = true; g.emit('cut', shot.pos); A.to = { ...shot.pos }; this.rebound(g, a, K.bounce); } else if (h) { A.to = { x: p.pos.x, y: h.y, z: p.pos.z }; const prick = !!hazardAt(g.level, { x: p.pos.x, y: h.y, z: p.pos.z }); this.rebound(g, a, K.bounce * (prick ? K.spikeMult : 1)); if (prick) this.wave(g, A.to, K.waveRadius, K.wave); } else if (g.props.touch(g, A.to, 0.5)) this.rebound(g, a, K.bounce); else if (A.len >= K.diveRange) { a.done = true; a.t = Math.max(a.t, a.dur - 0.12); }
  }
  private rebound(g: Game, a: Attack, v: number): void { const p = this.p; a.done = true; a.t = a.dur - 0.2; this.anchor!.stuck = true; p.vel.y = v; p.onGround = false; p.jumping = false; p.refreshAir(); p.invulnT = Math.max(p.invulnT, 0.12); g.emit('pogo', this.anchor!.to); g.emit('threads', this.anchor!.to, { kind: 'ata' }); }
  private wave(g: Game, at: V3, r: number, dmg: number): void { for (const e of g.enemies) { const d = dist2(e.pos, at); if (e.dead || e.concealed || d > r + e.radius || Math.abs(e.center.y - at.y) > 3) continue; e.takeDamage(dmg, { x: (e.pos.x - at.x) / (d || 1), z: (e.pos.z - at.z) / (d || 1) }, 6, g, { source: 'seda' }); this.tie(e, g); } g.emit('threads', { ...at, y: at.y + 0.4 }, { kind: 'onda', r }); }

  // --- Habilidad: tirón y corte ---
  private pull(g: Game): void {
    const K = C.puppeteer, p = this.p; if (g.props.unbolt(g, p.pos, K.unbolt)) { this.glow = 0.4; return; } if (this.pullCd > 0) { g.emit('denied', p.center, { text: `Tirón en ${this.pullCd.toFixed(1)} s` }); return; } if (!this.tied.size) { g.emit('denied', p.center, { text: 'Sin hilos atados' }); return; } this.pullCd = K.pullCooldown; this.glow = 0.4;
    for (const e of this.tied) { if (e.dead) continue; g.emit('threads', p.center, { kind: 'tira', to: { ...e.center } }); if (e.boss) continue; if (e.heavy) { e.stun = Math.max(e.stun, K.pullStun * 0.6); g.releaseToken(e); continue; } const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, T = 0.45, v = Math.min(K.pullSpeed, Math.max(0, d - 1.7) / T); e.stun = Math.max(e.stun, K.pullStun); g.releaseToken(e); e.dragged(T + 0.1); e.vel = { x: dx / d * v, y: e.flying ? (p.center.y - e.center.y) / T : clamp((p.pos.y - e.pos.y) / T, -8, 14) + C.physics.gravity * T / 2, z: dz / d * v }; e.onGround = false; }
    g.emit('text', { ...p.center, y: p.center.y + 1.2 }, { text: '¡Tirón!', color: '#f4f6fb' });
  }
  private cut(g: Game): void {
    const K = C.puppeteer, p = this.p; if (this.cutCd > 0) { g.emit('denied', p.center, { text: `Corte en ${this.cutCd.toFixed(1)} s` }); return; } if (!this.tied.size) { g.emit('denied', p.center, { text: 'Sin hilos atados' }); return; } this.cutCd = K.cutCooldown; this.glow = 0.6; let n = 0;
    for (const e of [...this.tied]) { const k = e.silk?.n ?? 0; if (e.dead || !k) { this.untie(e); continue; } e.silk!.cut = true; const d = dist2(e.pos, p.pos) || 1; g.emit('threads', p.center, { kind: 'corta', to: { ...e.center } }); e.takeDamage(K.cutPerThread * k, { x: (e.pos.x - p.pos.x) / d, z: (e.pos.z - p.pos.z) / d }, 7, g, { source: 'seda' }); g.emit('threads', e.center, { kind: 'onda', r: 0.9 + k * 0.35 }); n += k; if (e.dead) this.wrap(e, g); this.untie(e); }
    g.hitstop = Math.max(g.hitstop, 0.07); g.emit('text', { ...p.center, y: p.center.y + 1.2 }, { text: `¡Corte! ×${n}`, color: '#ffffff' });
  }

  // --- Dash a tope: hilos tendidos ---
  superDash(g: Game): boolean { this.trailing = { ...this.p.center }; g.emit('threads', this.p.center, { kind: 'tiende' }); g.emit('text', { ...this.p.center, y: this.p.center.y + 1.2 }, { text: '¡Hilos!', color: '#f4f6fb' }); return false; }
  afterMove(): void { const p = this.p, t = this.trailing; if (!t) return; if (!p.sprinting && p.dashT <= 0) { this.trailing = null; return; } const c = { x: p.pos.x, y: p.pos.y + 0.75, z: p.pos.z }; if (dist3(c, t) < C.puppeteer.weaveGap) return; this.strands.push({ a: { ...t }, b: c, t: C.puppeteer.weaveLife }); this.trailing = c; if (this.strands.length > 60) this.strands.shift(); }
  private strandsTick(dt: number, g: Game): void {
    const K = C.puppeteer; for (const s of this.strands) s.t -= dt; while (this.strands.length && this.strands[0].t <= 0) this.strands.shift(); if (!this.strands.length) { this.cutAt.clear(); return; }
    for (const e of g.enemies) { if (e.dead || e.concealed || e.charmT > 0 || g.time - (this.cutAt.get(e) ?? -9) < K.weaveRehit) continue; const hit = this.strands.some((s) => { const lx = s.b.x - s.a.x, lz = s.b.z - s.a.z, k = clamp(((e.pos.x - s.a.x) * lx + (e.pos.z - s.a.z) * lz) / (lx * lx + lz * lz || 1), 0, 1), y = s.a.y + (s.b.y - s.a.y) * k; return y > e.pos.y - 0.4 && y < e.pos.y + e.height * e.scale + 0.4 && Math.hypot(e.pos.x - s.a.x - lx * k, e.pos.z - s.a.z - lz * k) < e.radius + 0.22; }); if (!hit) continue; this.cutAt.set(e, g.time); const d = dist2(e.pos, this.p.pos) || 1; e.takeDamage(K.weave, { x: (e.pos.x - this.p.pos.x) / d, z: (e.pos.z - this.p.pos.z) / d }, 4, g, { source: 'seda' }); this.tie(e, g); }
  }

  tick(dt: number, g: Game): void {
    this.pullCd = Math.max(0, this.pullCd - dt); this.cutCd = Math.max(0, this.cutCd - dt); this.glow = Math.max(0, this.glow - dt); this.feedT = Math.max(0, this.feedT - dt); this.flip = Math.max(0, this.flip - dt); if (this.p.who === 'titiritero') { this.p.webT = 0; this.threadsTick(dt, g); } this.loomsTick(dt, g); this.cocoonsTick(dt, g); this.strandsTick(dt, g); if (this.anchor && (this.anchor.t += dt) > 0.5) this.anchor = null;
    // Los brazos de araña salen al tejer, al cortar, al comer y en el tercer golpe
    const a = this.atk, open = this.feedT > 0 || (this.spec?.t ?? 0) > 0.08 || this.charging || a?.type === 'silk3' || a?.type === 'loom' || this.p.entryT > 0 ? 1 : 0; this.arms += (open - this.arms) * Math.min(1, dt * (open ? 14 : 7));
  }
  /** Entrada: baja boca abajo por su hilo y ata a los de alrededor. */
  enter(g: Game): void { const K = C.puppeteer, p = this.p; this.wave(g, p.pos, K.entryRadius, K.entry); if (this.tied.size) g.emit('text', { ...p.center, y: p.center.y + 1.2 }, { text: '¡Atrapados!', color: '#f4f6fb' }); }
  cancel(g: Game): void { super.cancel(g); this.spec = null; }
  stopRide(): void { this.trailing = null; }
  moveMult(): number { return this.atk ? (this.atk.type === 'loom' ? 0.2 : this.p.onGround ? 0.5 : 0.9) : this.charging ? 0.6 : this.spec ? 0.8 : 1; }
  busy(): boolean { return super.busy() || !!this.spec; }
  swapOut(g: Game): void { super.swapOut(g); this.untieAll(); this.trailing = null; this.strands = []; this.anchor = null; }
}
