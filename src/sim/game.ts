import { Compass } from './compass.ts';
import { CONFIG as C } from '../data/config.ts';
import { emptyFrame, type InputFrame } from '../core/input.ts';
import { Rng, dist2, dist3, wrap, yawOf, type V3 } from '../core/math.ts';
import { Physics } from './physics.ts';
import { addToPhysics, buildTestLevel, type Level, type Spawn, type Table } from './level.ts';
import { Player } from './player.ts';
import type { Enemy } from './enemies/enemy.ts';
import { hash } from '../data/terrain.ts';
import { Idle } from './idle.ts';
import type { Crystal } from './level.ts';
import { createEnemy } from './enemies/types.ts';
import type { Blast, Projectile } from './projectile.ts';
import { Zone } from './zone.ts';
import { Arenas } from './arena.ts';
import type { EventType, GameEvent } from './events.ts';
import type { Progress } from './progress.ts';
import { Props } from './props.ts';
import { Seeds } from './seeds.ts';
import { Lifts } from './lifts.ts';
import type { Clockmaker } from './kits/clockmaker.ts';
import { Bowling } from './bowling.ts';
import { Choir } from './choir.ts';
import type { Floe, PaintWave } from './paint.ts';
import type { Orb } from './tesla.ts';
import { Story } from './story.ts';

export const STEP = 1 / 60;
/** Estados de quien no te ha visto y de quien está atacando. */
const CALM = new Set(['idle', 'return', 'walk', 'hidden', 'hiding', 'lurk']), ATTACKING = new Set(['aim', 'windup', 'bite', 'mark', 'drop', 'axe', 'leap', 'crouch', 'ready', 'charge']);

/** Estado completo de la partida. No sabe nada de pantalla, sonido ni teclas. */
/** Animales y gente con cuerpo propio. A los slimes no: «quizá no tenemos nada que poseer». Al Claro la mirada no llega. */
const POSSESSABLE = new Set<Spawn['type']>(['wolf', 'patroller', 'shooter', 'orc', 'goblin', 'sparkgob', 'spider', 'bug', 'lizard', 'hyena']);
export class Game {
  physics = new Physics();
  level: Level;
  rng: Rng;
  player: Player;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  /** Charcos de ácido y vapores. */
  zones: Zone[] = [];
  events: GameEvent[] = [];
  props: Props; lifts: Lifts; arenas: Arenas; seeds: Seeds; choir: Choir; /** Bolera de Grum. */ bowling = new Bowling();
  /** Ondas de pintura en marcha y placas de hielo sobre el agua. */
  paints: PaintWave[] = []; floes: Floe[] = []; /** Esferas Tesla. */ orbs: Orb[] = [];
  /** Solo en el mundo abierto; el campo de pruebas no tiene historia. */
  story: Story | null = null;
  /** Enemigo fijado. */
  lock: Enemy | null = null;
  /** Enfoque automático: el enemigo que más importa ahora mismo, o null. */
  focus: Enemy | null = null;
  /** Enemigos que participan en la pelea (para la cámara y los avisos). */
  threats: Enemy[] = [];
  /** > 0: hay combate. Aguanta un poco al terminar para que la cámara no dé tirones. */
  combatT = 0; private focusT = 0; /** Descanso: animaciones de reposo y el equipo a la mesa. */ readonly idle = new Idle();
  /** Mira de la cámara (la pone quien dibuja): sirve para apuntar el gancho a mano. */
  sight: { from: V3; dir: V3 } | null = null;
  /** Modo apuntado: tiempo que le queda, y a quién se tiene al lado y desde cuándo. */
  readonly compass = new Compass();
  aimT = 0; private besideE: Enemy | null = null; besideT = 0;
  hitstop = 0;
  time = 0;
  kills = 0;
  camYaw = 0;
  /** La cámara debe saltar a su sitio (reaparición). */
  snapCamera = false;
  /** Quién tiene ahora el turno de atacar y desde cuándo. */ private tokens = new Map<Enemy, number>();
  private respawns: { spawn: Spawn; t: number }[] = [];
  private pending: InputFrame | null = null;

  constructor(o: { level?: Level; seed?: number; enemies?: boolean; progress?: Progress } = {}) {
    this.level = o.level ?? buildTestLevel();
    this.props = new Props(this.level.props); this.arenas = new Arenas(this.level.arenas); this.seeds = new Seeds(this); this.choir = new Choir(this.props.of('croaker'));
    this.rng = new Rng(o.seed ?? 7);
    addToPhysics(this.level, this.physics);
    this.lifts = new Lifts(this.level.lifts, this); const s = this.level.start;
    this.player = new Player(this, { x: s.x, y: this.level.height(s.x, s.z) + 0.05, z: s.z }, s.yaw);
    if (o.progress) { this.story = new Story(this, o.progress); this.light(); this.temper(); }
    this.props.close(this); this.lifts.load(this);
    if (o.enemies !== false) for (const sp of this.level.spawns) if (!(sp.unless && this.story?.has(sp.unless)) && (!sp.camp || !this.story?.has('camp:' + sp.camp))) this.wild(sp);
  }

  emit(type: EventType, at: V3, extra: Partial<GameEvent> = {}): void { this.events.push({ type, x: at.x, y: at.y, z: at.z, ...extra }); }
  takeEvents(): GameEvent[] { const e = this.events; this.events = []; return e; }

  /** Criatura del mundo: cuantas más salas vences, más las alcanza la mirada del Ojo. */
  private wild(s: Spawn): void { const e = this.spawn(s); if (this.story && !s.elite && !s.arena && POSSESSABLE.has(s.type) && hash(Math.round(s.x * 7), Math.round(s.z * 7)) < this.story.dread && this.level.region(s.x, s.z)?.id !== 'claro') e.possess(); }
  spawn(s: Spawn): Enemy {
    const e = createEnemy(this, s);
    this.enemies.push(e);
    this.emit('enemySpawn', e.center);
    return e;
  }

  step(dt: number, f: InputFrame, camYaw: number): void {
    this.camYaw = camYaw;
    // Las pulsaciones hechas durante una pausa de impacto no se pierden.
    if (this.pending) { f = { ...f, pressed: { ...this.pending.pressed, ...f.pressed }, released: { ...this.pending.released, ...f.released } }; this.pending = null; }
    if (this.hitstop > 0) { this.hitstop -= dt; this.pending = f; return; }
    dt *= C.general.speed;
    this.time += dt;
    // En una escena el mundo sigue, pero nadie pelea.
    if (this.story) { const was = this.story.busy; this.story.update(dt, f); if (was || this.story.busy) { this.lifts.update(dt, this); this.player.update(dt, this, emptyFrame(), camYaw); this.idle.update(dt, this, emptyFrame()); this.props.update(dt, this); this.seeds.update(dt, this); this.lock = this.focus = null; this.threats = []; this.combatT = this.aimT = this.besideT = 0; return; } }
    if ((f.pressed.attack || f.pressed.magic || f.pressed.burst || f.pressed.special) && !this.player.kit.riding) this.engage();
    this.lifts.update(dt, this); this.player.update(dt, this, f, camYaw); this.idle.update(dt, this, f);
    this.props.update(dt, this); this.seeds.update(dt, this); this.choir.update(dt, this); if (this.level.regions.length) this.bowling.update(dt, this); this.arenas.update(dt, this); if (f.pressed.compass) this.story?.toggleCompass(); this.compass.update(dt, this);
    const far = this.level.style === 'mundo' ? C.world.sleep : Infinity;
    for (const e of this.enemies) if (dist2(e.pos, this.player.pos) < far) e.update(dt, this);
    const watch = this.player.kits.relojero as Clockmaker; for (const p of this.projectiles) if (!p.dead) p.update(p.owner === 'enemy' && watch.holds(p.pos) ? dt * C.clockmaker.bubbleShots : dt, this);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    for (const z of this.zones) z.update(dt, this); if (this.zones.some((z) => z.dead)) this.zones = this.zones.filter((z) => !z.dead);
    for (const w of this.paints) w.update(dt, this); if (this.paints.some((w) => w.dead)) this.paints = this.paints.filter((w) => !w.dead); for (const f of this.floes) f.update(dt); if (this.floes.some((f) => f.dead)) this.floes = this.floes.filter((f) => !f.dead);
    for (const o of this.orbs) o.update(dt, this); if (this.orbs.some((o) => o.dead)) this.orbs = this.orbs.filter((o) => !o.dead);
    this.hunt(dt); this.separate(); this.repel(dt);
    for (const e of this.enemies) if (e.dead) this.bury(e);
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);
    for (const r of this.respawns) r.t += dt;
    const back = this.respawns.filter((r) => r.spawn.fuse ? r.t > C.bramble.regrow && dist2(r.spawn, this.player.pos) > 2.6 : r.t > C.enemies.respawnDelay * (this.story ? 4 : 1) && dist2(r.spawn, this.player.pos) > (this.story ? 45 : 16));
    if (back.length) { this.respawns = this.respawns.filter((r) => !back.includes(r)); for (const r of back) if (!(r.spawn.unless && this.story?.has(r.spawn.unless))) this.wild(r.spawn); }
    this.updateLock(); this.updateFocus(dt);
  }

  private bury(e: Enemy): void {
    e.thaw();
    this.physics.remove(e.capsule);
    // La rana en la que se ha convertido ocupa su lugar.
    if (this.enemies.some((o) => !o.dead && o.type === 'frog' && o.spawn === e.spawn)) return;
    this.kills++; if (e.spawn.arena) { if (this.story && !e.lost) this.props.drop(this, e.center, e.boss ? C.drops[e.type][0] : e.spawn.elite ? C.drops.weaver[0] : 2); return; }
    const camp = e.spawn.camp;
    if (!e.spawn.summoned && !camp) this.respawns.push({ spawn: e.spawn, t: 0 });
    if (!this.story) { if (camp) this.respawns.push({ spawn: e.spawn, t: 0 }); return; }
    const d = C.drops[e.origin ?? e.type]; if (d && !e.lost) this.props.drop(this, e.center, Math.round(this.rng.range(d[0], d[1]) * (e.possessed ? C.possessed.coins : 1)));
    if (camp && !this.enemies.some((o) => !o.dead && o.spawn.camp === camp)) this.story.campCleared(camp);
  }
  /** Un huevo se abre: nace una arañita. */
  hatch(p: V3): void { if (this.enemies.filter((e) => e.type === 'spiderling').length < C.spiderling.max) { this.spawn({ type: 'spiderling', x: p.x, y: p.y + 0.2, z: p.z, summoned: true }); this.emit('pop', p, { r: 0.6, kind: 'huevo' }); } }
  /** Sitio libre junto a una mesa. */
  standBy(t: Table): V3 { const a = t.yaw + 1.65, x = t.x + Math.sin(a) * 1.7, z = t.z + Math.cos(a) * 1.7; return { x, y: (this.physics.ground(x, t.y + 2, z, 8)?.y ?? t.y) + 0.05, z }; }

  /** Los cuerpos no se amontonan: los enemigos se apartan entre sí y del jugador. */
  private separate(): void {
    const push = (e: Enemy, x: number, z: number) => { const m = this.physics.move(e.capsule, e.pos, x, 0, z, false); e.pos.x += m.x; e.pos.z += m.z; };
    // Los lejanos duermen: no hay a quién apartar.
    const near = this.level.style === 'mundo' ? this.enemies.filter((e) => dist2(e.pos, this.player.pos) < C.world.sleep) : this.enemies;
    for (let i = 0; i < near.length; i++) {
      const a = near[i];
      if (a.dead || a.flying) continue;
      for (const b of [this.player, ...near.slice(i + 1)]) {
        if (b.dead || (b as Enemy).flying || Math.abs(a.pos.y - b.pos.y) > Math.min(a.height, b.height)) continue;
        const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 0.01, gap = a.radius + b.radius - d;
        if (gap > 0) push(a, dx / d * gap * 0.5, dz / d * gap * 0.5);
      }
    }
  }

  // --- Turnos de ataque ---
  takeToken(e: Enemy): boolean {
    // Quien se queda lejos, dormido, helado o tarda demasiado pierde el turno: si no, los demás no atacarían nunca más.
    for (const [o, t] of this.tokens) if (o.dead || o !== e && (dist2(o.pos, this.player.pos) > 34 || o.iceT > 0 || o.stun > 0.05 || this.time - t > 6)) this.tokens.delete(o);
    if (this.tokens.has(e)) return true;
    if (this.tokens.size >= Math.max(C.enemies.attackTokens, e.fierce.tokens)) return false;
    this.tokens.set(e, this.time);
    return true;
  }
  releaseToken(e: Enemy): void { this.tokens.delete(e); }
  /** ¿Tiene el turno? */ holds(e: Enemy): boolean { return this.tokens.has(e); } /** Cuándo esquivó alguien por última vez. */ dodged = -9;

  // --- Búsquedas ---
  nearestEnemy(p: V3, range: number, ok: (e: Enemy) => boolean = () => true): Enemy | null {
    let best: Enemy | null = null, bd = range;
    for (const e of this.enemies) { const d = dist3(e.center, p); if (!e.dead && d < bd && ok(e)) { bd = d; best = e; } }
    return best;
  }
  /** Hay enemigos persiguiendo o apuntando cerca del jugador. */
  // --- La mirada del Ojo y los cristales ---
  /** Ajusta a un enemigo a su tierra: si está protegida y falta su amuleto, el Ojo lo azuza. */
  gaze(e: Enemy): void { e.cursed = !!this.story && !e.spawn.arena && !this.story.spared(e.homeland); e.fierce = e.cursed ? C.gaze.fierce : e.calmFierce; }
  /** Se ha ganado algún amuleto de tierra. */
  temper(): void { for (const e of this.enemies) this.gaze(e); }
  private markT = C.gaze.first;
  /** Sin el amuleto de esta tierra, el Ojo os señala: los que haya cerca dejan lo que hacían y vienen, aunque no os hayan visto. Junto a un cristal despierto os pierde. */
  private hunt(dt: number): void {
    const s = this.story, p = this.player, G = C.gaze; if (!s) return; for (const e of this.enemies) if (e.huntT > 0) e.huntT -= dt; if (s.busy || p.dead || p.resting || this.arenas.active) return;
    if (s.spared(this.level.region(p.pos.x, p.pos.z)?.id ?? '') || this.warded(p.pos, 3)) { this.markT = Math.max(this.markT, G.first); return; } if ((this.markT -= dt) > 0) return; this.markT = G.every;
    const L = this.enemies.filter((e) => e.cursed && !e.dead && !e.boss && !e.spawn.arena && !e.concealed && Math.abs(e.pos.y - p.pos.y) < 16 && dist2(e.pos, p.pos) < G.call), idle = L.filter((e) => e.resting).sort((a, b) => dist2(a.pos, p.pos) - dist2(b.pos, p.pos)), n = Math.min(G.send, G.most - (L.length - idle.length));
    for (const e of L) if (!e.resting) e.huntT = Math.max(e.huntT, G.hunt * 0.6); if (n <= 0 || !idle.length) return; this.emit('gaze', p.center); for (const e of idle.slice(0, n)) { e.huntT = G.hunt; e.mind.called = true; e.onHurt(this); }
  }
  /** Cristal despierto que protege ese punto. */
  warded(p: V3, m = 0): Crystal | null { if (!this.story || this.arenas.active) return null; for (const c of this.wards) if (Math.abs(c.y - p.y) < 14 && Math.hypot(c.x - p.x, c.z - p.z) < c.r + m) return c; return null; }
  private wards: Crystal[] = []; private wardT = 0;
  /** Cristales despiertos ahora mismo. */
  light(): void { this.wards = this.level.tables.filter((t) => t.crystal && this.story?.data.rests.includes(t.name)).map((t) => t.crystal!); }
  /** Al sentarse, quien se había alejado de su sitio persiguiendo vuelve a él. Los vencidos siguen vencidos. */
  settleDown(): void { if (this.story) for (const e of this.enemies) if (!e.dead && !e.boss && !e.spawn.arena && dist2(e.pos, e.home) > 1.5) e.sendHome(this); }
  /** Los monstruos no entran donde brilla un cristal, ni sus disparos. */
  private repel(dt: number): void {
    if (!this.wards.length) return; this.wardT -= dt; const p = this.player.pos;
    for (const e of this.enemies) {
      if (e.dead || e.boss || e.spawn.arena || e.charmT > 0 || dist2(e.pos, p) > C.world.sleep) continue; const c = this.warded(e.pos, e.radius); if (!c) continue;
      const dx = e.pos.x - c.x, dz = e.pos.z - c.z, d = Math.hypot(dx, dz) || 0.01, ux = dx / d, uz = dz / d, step = Math.min(c.r + e.radius - d + 0.02, C.ward.push * dt), v = e.vel.x * ux + e.vel.z * uz; if (v < 0) { e.vel.x -= ux * v; e.vel.z -= uz * v; }
      if (e.flying) { e.pos.x += ux * step; e.pos.z += uz * step; } else { const m = this.physics.move(e.capsule, e.pos, ux * step, 0, uz * step, false); e.pos.x += m.x; e.pos.y += Math.max(0, m.y); e.pos.z += m.z; }
      if (this.holds(e)) this.releaseToken(e); if (this.wardT <= 0 && dist2(e.pos, p) < 40) { this.wardT = 0.35; this.emit('ward', { x: c.x + ux * c.r, y: e.pos.y + 1, z: c.z + uz * c.r }); }
    }
    for (const q of this.projectiles) if (q.owner === 'enemy' && !q.dead && !q.source?.spawn.arena && this.warded(q.pos)) { q.dead = true; this.emit('ward', { ...q.pos }, { a: 1 }); }
  }
  inDanger(): boolean { return !this.warded(this.player.pos) && this.enemies.some((e) => !CALM.has(e.state) && dist2(e.pos, this.player.pos) < 24); }
  /** Enemigos en un sector horizontal, a la vista y entre dos alturas. */
  sector(o: V3, yaw: number, range: number, half: number, y0: number, y1: number): Enemy[] {
    return this.enemies.filter((e) => {
      if (e.dead || e.pos.y > y1 || e.pos.y + e.height < y0) return false;
      const dx = e.pos.x - o.x, dz = e.pos.z - o.z, d = Math.hypot(dx, dz);
      if (d - e.radius > range) return false;
      if (d > e.radius + 0.5 && Math.abs(wrap(yawOf(dx, dz) - yaw)) > half + Math.asin(Math.min(1, e.radius / d))) return false;
      // Lo que es sólido (una zarza) se taparía a sí mismo: basta con ver su cara de delante.
      const c = e.center, k = e.solid ? Math.max(0, 1 - e.radius * 1.15 / Math.max(d, 0.01)) : 1; return k < 0.05 || this.physics.sees(o, { x: o.x + (c.x - o.x) * k, y: o.y + (c.y - o.y) * k, z: o.z + (c.z - o.z) * k });
    });
  }
  /** Enemigo más a mano delante del jugador (ayuda de puntería). */
  aimAssist(p: Player, range: number, degrees: number): Enemy | null {
    const yaw = p.move.x || p.move.z ? yawOf(p.move.x, p.move.z) : p.yaw, half = (degrees * Math.PI) / 180;
    let best: Enemy | null = null, bs = Infinity;
    for (const e of this.enemies) {
      const d = dist2(e.pos, p.pos), a = Math.abs(wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - yaw));
      if (e.dead || e.concealed || d - e.radius > range || a > half || Math.abs(e.pos.y - p.pos.y) > Math.max(3, range * 0.5)) continue;
      const s = d * (1 + a * 1.4);
      if (s < bs && this.physics.sees(p.center, e.center)) { bs = s; best = e; }
    }
    return best;
  }
  aimTarget(p: Player, range: number): Enemy | null {
    if (this.lock && dist3(this.lock.center, p.center) < range * 1.3) return this.lock;
    // Lo que tienes justo delante manda; si no hay nada, el enfoque automático.
    return this.aimAssist(p, range, 32) ?? this.softTarget(p, range);
  }
  /** El enfoque automático, salvo que estés empujando claramente hacia otro lado. */
  softTarget(p: Player, range: number, degrees = 110): Enemy | null {
    const e = this.focus; if (!e || e.dead || dist3(e.center, p.center) - e.radius > range) return null;
    if (!p.move.x && !p.move.z) return e;
    return Math.abs(wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - yawOf(p.move.x, p.move.z))) < degrees * Math.PI / 180 ? e : null;
  }
  /** Dirección de disparo: al objetivo si lo hay; si no, de frente. */
  aimDir(p: Player, range: number): V3 {
    const t = this.aimTarget(p, range), c = p.center;
    if (t) { const e = t.center, d = dist3(e, c) || 1; return { x: (e.x - c.x) / d, y: (e.y - c.y) / d, z: (e.z - c.z) / d }; }
    const yaw = p.move.x || p.move.z ? yawOf(p.move.x, p.move.z) : p.yaw;
    return { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  }
  /** Explosión de una bomba o bola de fuego: daña, rompe lo rompible y puede impulsarte. */
  blast(at: V3, b: Blast, tint?: number): void {
    const soft = b.source === 'frasco' || b.source === 'acido', ink = b.source === 'pintura'; this.areaDamage(at, b.r, b.damage, b.knock, b.source, soft && b.r < 2 ? 0 : 8); if (ink) this.emit('paint', at, { r: b.r, kind: 'arcoiris' }); else this.emit('blast', at, { r: b.r, kind: soft ? 'frasco' : b.source, a: tint }); this.hitstop = Math.max(this.hitstop, soft ? 0.015 : 0.03);
    const p = this.player, d = dist3(at, p.pos); if (b.boost && !p.dead && d < 3.4 && at.y < p.pos.y + 0.6) { p.vel.y = Math.max(p.vel.y, b.boost * (1 - d * 0.08)); p.onGround = false; p.jumping = false; p.refreshAir(); this.emit('pogo', p.pos); }
  }
  /** Derrama ácido en el suelo bajo un punto. */
  spill(at: V3, a: { r: number; time: number; dps: number }): void { const y = this.physics.ground(at.x, at.y + 0.4, at.z, 12)?.y; if (y === undefined) return; const p = { x: at.x, y: y + 0.03, z: at.z }; this.zones.push(new Zone('acido', p, a.r, a.time, a.dps)); this.emit('puddle', p, { r: a.r }); }
  /** Frasco azul: el enemigo alcanzado pelea de tu lado un rato. A los grandes solo les duele. */
  charm(at: V3, r: number): void {
    const e = this.nearestEnemy(at, r + 1.4, (k) => k.charmT <= 0 && !k.concealed && k.type !== 'frog'); if (!e) return;
    if (e.spawn.elite) { e.takeDamage(C.alchemist.charmElite, { x: 0, z: 0 }, 0, this, { source: 'encanto' }); return; } e.charmT = C.alchemist.charmTime; this.releaseToken(e); if (this.lock === e) this.setLock(null); this.emit('charm', e.center, { text: '¡Encantado!' });
  }
  private tangled = new Map<number, number>();
  /** Amuleto de los hilos: ata a quien golpeas y, de vez en cuando, le trae a los de alrededor. */
  tangle(e: Enemy): void {
    if (this.player.who === 'titiritero') return; // el suyo ata dos hilos
    const T = C.threads; e.slowT = Math.max(e.slowT, T.slow); if ((this.tangled.get(e.id) ?? -99) > this.time - T.every) return; this.tangled.set(e.id, this.time); let n = 0;
    for (const o of this.enemies) { const d = dist2(o.pos, e.pos); if (o === e || o.dead || o.boss || o.heavy || o.concealed || o.flying || d > T.radius || d < 1.2) continue; o.vel.x += (e.pos.x - o.pos.x) / d * T.pull; o.vel.z += (e.pos.z - o.pos.z) / d * T.pull; o.vel.y = Math.max(o.vel.y, 5); o.onGround = false; o.slowT = Math.max(o.slowT, T.slow); this.emit('threads', o.center, { kind: 'tira', to: { ...e.center } }); n++; } if (n || this.tangled.size === 1) this.emit('threads', e.center, { kind: 'ata' });
  }
  /** Burbuja de las mareas: encierra un momento a los ligeros, y a cada uno solo de vez en cuando. */
  trap(e: Enemy): void { const T = C.tides; if (e.dead || e.heavy || e.boss || e.spawn.elite || e.solid || e.concealed || this.time - e.bubbleAt < T.again) return; e.bubbleAt = this.time; e.bubbleT = T.trap; e.parryT = 0; this.releaseToken(e); this.emit('bubble', e.center, { kind: 'atrapa' }); }
  /** La Maga convierte a un enemigo en rana. */
  morph(e: Enemy): void {
    if (e.dead || e.spawn.elite || e.type === 'frog' || e.hp <= 0) return; e.dead = e.lost = true; this.releaseToken(e);
    const f = createEnemy(this, { ...e.spawn, type: 'frog', x: e.pos.x, y: e.pos.y + 0.2, z: e.pos.z }); f.origin = e.type; f.spawn = e.spawn; this.enemies.push(f); this.emit('morph', e.center, { text: '¡Croac!' });
  }
  areaDamage(o: V3, r: number, dmg: number, knock: number, source: string, lift?: number): void {
    this.props.blast(this, o, r, source);
    for (const e of [...this.enemies]) {
      const dx = e.pos.x - o.x, dz = e.pos.z - o.z, d = Math.hypot(dx, dz) || 1;
      if (e.dead || dist3(e.center, o) - e.radius > r) continue;
      e.takeDamage(dmg, { x: dx / d, z: dz / d }, knock, this, { source, lift });
    }
  }

  // --- Enfoque automático ---
  /** Atacar, usar magia o la habilidad con alguien cerca activa el modo apuntado. */
  engage(): void {
    const L = C.lock, c = this.player.center; if (this.player.dead || this.player.resting) return;
    if (!this.enemies.some((e) => this.lockable(e, L.engageRange) && e.type !== 'frog' && this.physics.sees(c, e.center))) return;
    this.aimT = L.engageTime; this.focusT = 0; this.updateFocus(0);
  }
  /** Quedarse un rato junto al mismo enemigo también lo activa. */
  private beside(dt: number): void {
    const L = C.lock, p = this.player, near = (e: Enemy, r: number) => this.lockable(e, 30) && e.type !== 'frog' && dist2(e.pos, p.pos) - e.radius < r && Math.abs(e.pos.y - p.pos.y) < 5;
    if (p.kit.riding) { this.besideE = null; this.besideT = 0; this.aimT = Math.max(0, this.aimT - dt * 3); return; }
    if (!this.besideE || !near(this.besideE, L.dwellRange * 1.15)) { this.besideT = 0; this.besideE = this.enemies.filter((e) => near(e, L.dwellRange) && this.physics.sees(p.center, e.center)).sort((a, b) => dist2(a.pos, p.pos) - dist2(b.pos, p.pos))[0] ?? null; }
    if (this.besideE && (this.besideT += dt) >= L.dwellTime) this.aimT = Math.max(this.aimT, 0.7);
  }
  private updateFocus(dt: number): void {
    const p = this.player, L = C.lock; this.combatT = Math.max(0, this.combatT - dt); this.aimT = Math.max(0, this.aimT - dt);
    if (p.dead) { this.focus = null; this.threats = []; this.aimT = this.besideT = 0; return; } this.beside(dt);
    if (this.focus && (this.focus.dead || !this.lockable(this.focus, L.autoRange * 1.35))) { this.focus = null; this.focusT = 0; }
    this.focusT -= dt; if (this.focusT > 0) return; this.focusT = 0.1;
    // Participan los que ya te han visto o acaban de recibir un golpe tuyo.
    const c = p.center, near = this.enemies.filter((e) => !e.dead && !e.concealed && !e.lost && e.charmT <= 0 && e.type !== 'frog' && dist3(e.center, c) < L.range && (!CALM.has(e.state) || e.showHp > 1));
    this.threats = near.filter((e) => this.physics.sees(c, e.center) || e === this.focus);
    if (this.threats.length) this.combatT = L.linger;
    if (!L.auto || this.aimT <= 0) { this.focus = null; return; }
    // Quien aún no te ha visto también cuenta si está a mano.
    const list = [...this.threats, ...this.enemies.filter((e) => !this.threats.includes(e) && !e.lost && e.type !== 'frog' && this.lockable(e, L.engageRange) && this.physics.sees(c, e.center))];
    // Hacia dónde mira la intención: la palanca si te mueves; si no, la cámara.
    const yaw = p.move.x || p.move.z ? yawOf(p.move.x, p.move.z) : this.camYaw; let best: Enemy | null = null, bs = Infinity;
    for (const e of list) {
      const d = Math.max(0, dist2(e.pos, p.pos) - e.radius); if (d > L.autoRange) continue;
      const a = Math.abs(wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - yaw)); let s = (d + 1.5) * (1 + a * 0.55);
      if (ATTACKING.has(e.state) && d < 9) s *= 0.7; if (e.showHp > 1.5) s *= 0.8; if (e === this.focus) s *= L.keep;
      if (s < bs) { bs = s; best = e; }
    }
    this.focus = best;
  }
  /** ¿Está a punto de golpear? (avisos en el borde de la pantalla) */
  isAttacking(e: Enemy): boolean { return ATTACKING.has(e.state); }

  // --- Fijar enemigo ---
  private lockable(e: Enemy, range: number): boolean { return !e.dead && !e.concealed && e.charmT <= 0 && dist3(e.center, this.player.center) < range; }
  setLock(e: Enemy | null): void {
    if (e === this.lock) return;
    this.lock = e;
    this.emit(e ? 'lock' : 'unlock', (e ?? this.player).center);
  }
  toggleLock(): void {
    if (this.lock) { this.setLock(null); return; }
    if (this.focus) { this.setLock(this.focus); return; }
    let best: Enemy | null = null, bs = Infinity;
    for (const e of this.enemies) {
      if (!this.lockable(e, C.lock.range)) continue;
      const a = Math.abs(wrap(yawOf(e.pos.x - this.player.pos.x, e.pos.z - this.player.pos.z) - this.camYaw)), d = dist2(e.pos, this.player.pos);
      if (a > 1.7 && d > 6) continue;
      const s = d * (1 + a);
      if (s < bs && this.physics.sees(this.player.center, e.center)) { bs = s; best = e; }
    }
    if (best) this.setLock(best); else this.emit('recenter', this.player.center);
  }
  /** Pasa al siguiente enemigo hacia un lado (+1 derecha, -1 izquierda). */
  switchLock(side: number): void {
    if (!this.lock) return;
    const p = this.player.pos, base = yawOf(this.lock.pos.x - p.x, this.lock.pos.z - p.z);
    let best: Enemy | null = null, ba = Infinity;
    for (const e of this.enemies) {
      if (e === this.lock || !this.lockable(e, C.lock.range)) continue;
      const a = -wrap(yawOf(e.pos.x - p.x, e.pos.z - p.z) - base) * side;
      const s = a > 0 ? a : a + Math.PI * 2;
      if (s < ba) { ba = s; best = e; }
    }
    if (best) this.setLock(best);
  }
  private updateLock(): void {
    if (!this.lock) return;
    if (this.lock.dead) this.setLock(this.nearestEnemy(this.player.center, 13, (e) => this.physics.sees(this.player.center, e.center)));
    else if (!this.lockable(this.lock, C.lock.loseRange)) this.setLock(null);
  }
}
