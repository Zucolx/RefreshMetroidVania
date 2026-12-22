import { CONFIG as C } from '../data/config.ts';
import type { InputFrame } from '../core/input.ts';
import { Rng, dist2, dist3, wrap, yawOf, type V3 } from '../core/math.ts';
import { Physics } from './physics.ts';
import { addToPhysics, buildTestLevel, type Level, type Spawn } from './level.ts';
import { Player } from './player.ts';
import type { Enemy } from './enemies/enemy.ts';
import { createEnemy } from './enemies/types.ts';
import type { Projectile } from './projectile.ts';
import type { EventType, GameEvent } from './events.ts';

export const STEP = 1 / 60;

/** Estado completo de la partida. No sabe nada de pantalla, sonido ni teclas. */
export class Game {
  physics = new Physics();
  level: Level;
  rng: Rng;
  player: Player;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  events: GameEvent[] = [];
  /** Enemigo fijado. */
  lock: Enemy | null = null;
  hitstop = 0;
  time = 0;
  kills = 0;
  camYaw = 0;
  /** La cámara debe saltar a su sitio (reaparición). */
  snapCamera = false;
  private tokens = new Set<Enemy>();
  private respawns: { spawn: Spawn; t: number }[] = [];
  private pending: InputFrame | null = null;

  constructor(o: { level?: Level; seed?: number; enemies?: boolean } = {}) {
    this.level = o.level ?? buildTestLevel();
    this.rng = new Rng(o.seed ?? 7);
    addToPhysics(this.level, this.physics);
    const s = this.level.start;
    this.player = new Player(this, { x: s.x, y: this.level.height(s.x, s.z) + 0.05, z: s.z }, s.yaw);
    if (o.enemies !== false) for (const sp of this.level.spawns) this.spawn(sp);
  }

  emit(type: EventType, at: V3, extra: Partial<GameEvent> = {}): void { this.events.push({ type, x: at.x, y: at.y, z: at.z, ...extra }); }
  takeEvents(): GameEvent[] { const e = this.events; this.events = []; return e; }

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
    this.player.update(dt, this, f, camYaw);
    for (const e of this.enemies) e.update(dt, this);
    for (const p of this.projectiles) if (!p.dead) p.update(dt, this);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    this.separate();
    for (const e of this.enemies) if (e.dead) { this.kills++; this.respawns.push({ spawn: e.spawn, t: 0 }); this.physics.remove(e.capsule); }
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);
    for (const r of this.respawns) r.t += dt;
    const back = this.respawns.filter((r) => r.t > C.enemies.respawnDelay && dist2(r.spawn, this.player.pos) > 16);
    if (back.length) { this.respawns = this.respawns.filter((r) => !back.includes(r)); for (const r of back) this.spawn(r.spawn); }
    this.updateLock();
  }

  /** Los cuerpos no se amontonan: los enemigos se apartan entre sí y del jugador. */
  private separate(): void {
    const push = (e: Enemy, x: number, z: number) => { const m = this.physics.move(e.capsule, e.pos, x, 0, z, false); e.pos.x += m.x; e.pos.z += m.z; };
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.dead) continue;
      for (const b of [this.player, ...this.enemies.slice(i + 1)]) {
        if (b.dead || Math.abs(a.pos.y - b.pos.y) > Math.min(a.height, b.height)) continue;
        const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 0.01, gap = a.radius + b.radius - d;
        if (gap > 0) push(a, dx / d * gap * 0.5, dz / d * gap * 0.5);
      }
    }
  }

  // --- Turnos de ataque ---
  takeToken(e: Enemy): boolean {
    if (this.tokens.has(e)) return true;
    if (this.tokens.size >= C.enemies.attackTokens) return false;
    this.tokens.add(e);
    return true;
  }
  releaseToken(e: Enemy): void { this.tokens.delete(e); }

  // --- Búsquedas ---
  nearestEnemy(p: V3, range: number, ok: (e: Enemy) => boolean = () => true): Enemy | null {
    let best: Enemy | null = null, bd = range;
    for (const e of this.enemies) { const d = dist3(e.center, p); if (!e.dead && d < bd && ok(e)) { bd = d; best = e; } }
    return best;
  }
  /** Hay enemigos persiguiendo o apuntando cerca del jugador. */
  inDanger(): boolean { return this.enemies.some((e) => !['idle', 'return', 'walk'].includes(e.state) && dist2(e.pos, this.player.pos) < 24); }
  /** Enemigos en un sector horizontal, a la vista y entre dos alturas. */
  sector(o: V3, yaw: number, range: number, half: number, y0: number, y1: number): Enemy[] {
    return this.enemies.filter((e) => {
      if (e.dead || e.pos.y > y1 || e.pos.y + e.height < y0) return false;
      const dx = e.pos.x - o.x, dz = e.pos.z - o.z, d = Math.hypot(dx, dz);
      if (d - e.radius > range) return false;
      if (d > e.radius + 0.5 && Math.abs(wrap(yawOf(dx, dz) - yaw)) > half + Math.asin(Math.min(1, e.radius / d))) return false;
      return this.physics.sees(o, e.center);
    });
  }
  /** Enemigo más a mano delante del jugador (ayuda de puntería). */
  aimAssist(p: Player, range: number, degrees: number): Enemy | null {
    const yaw = p.move.x || p.move.z ? yawOf(p.move.x, p.move.z) : p.yaw, half = (degrees * Math.PI) / 180;
    let best: Enemy | null = null, bs = Infinity;
    for (const e of this.enemies) {
      const d = dist2(e.pos, p.pos), a = Math.abs(wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - yaw));
      if (e.dead || d - e.radius > range || a > half || Math.abs(e.pos.y - p.pos.y) > Math.max(3, range * 0.5)) continue;
      const s = d * (1 + a * 1.4);
      if (s < bs && this.physics.sees(p.center, e.center)) { bs = s; best = e; }
    }
    return best;
  }
  aimTarget(p: Player, range: number): Enemy | null {
    return this.lock && dist3(this.lock.center, p.center) < range * 1.3 ? this.lock : this.aimAssist(p, range, 32);
  }
  /** Dirección de disparo: al objetivo si lo hay; si no, de frente. */
  aimDir(p: Player, range: number): V3 {
    const t = this.aimTarget(p, range), c = p.center;
    if (t) { const e = t.center, d = dist3(e, c) || 1; return { x: (e.x - c.x) / d, y: (e.y - c.y) / d, z: (e.z - c.z) / d }; }
    const yaw = p.move.x || p.move.z ? yawOf(p.move.x, p.move.z) : p.yaw;
    return { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  }
  areaDamage(o: V3, r: number, dmg: number, knock: number, source: string): void {
    for (const e of [...this.enemies]) {
      const dx = e.pos.x - o.x, dz = e.pos.z - o.z, d = Math.hypot(dx, dz) || 1;
      if (e.dead || dist3(e.center, o) - e.radius > r) continue;
      e.takeDamage(dmg, { x: dx / d, z: dz / d }, knock, this, { source, lift: source === 'explosion' ? 9 : undefined });
    }
  }

  // --- Fijar enemigo ---
  private lockable(e: Enemy, range: number): boolean { return !e.dead && dist3(e.center, this.player.center) < range; }
  setLock(e: Enemy | null): void {
    if (e === this.lock) return;
    this.lock = e;
    this.emit(e ? 'lock' : 'unlock', (e ?? this.player).center);
  }
  toggleLock(): void {
    if (this.lock) { this.setLock(null); return; }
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
