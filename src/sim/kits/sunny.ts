// Sunny, el corazón del mar. Dos armas que se cambian con la habilidad: la
// espada pirata, rápida y de cerca, y la carabina, que cargada se vuelve un
// cañón de mano con un retroceso que también sirve para volar. La acompaña un
// loro de alas arcoíris: la sostiene al planear y se lanza con ella al
// combate. De montura, una ola que cruza la tierra y el mar.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, dist2, dist3, yawOf, type V3 } from '../../core/math.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Game } from '../game.ts';
import { Projectile } from '../projectile.ts';
import { stomp, sweep } from './melee.ts';
import { newRide, RELEASE, skim, steer } from './ride.ts';
import { Kit, type KitInput } from './kit.ts';

export interface Parrot { pos: V3; vel: V3; t: number; hits: number; hit: Set<Enemy>; target: Enemy | null; leaving: boolean }

export class Sunny extends Kit {
  mode: 'espada' | 'carabina' = 'espada';
  swapCd = 0; parrot: Parrot | null = null; /** Retroceso del cañón, para la postura (1 → 0). */ kick = 0; private recoiled = false; private second = false;
  private bumped = new Map<Enemy, number>(); private lift = 0;
  glides = true; /** Hacia dónde apunta, en vertical (seno). */ elev = 0;
  get gun(): boolean { return this.mode === 'carabina'; }
  /** El cañón de mano está fuera. */
  get cannon(): boolean { return this.gun && (this.charging || this.atk?.type === 'cannon'); }

  update(dt: number, g: Game, inp: KitInput): void {
    const S = C.sunny, p = this.p, f = inp.f; if (this.surf) return; if (p.onGround) this.recoiled = false;
    if (f.pressed.special && !f.held.focus) { if (this.swapCd > 0) g.emit('denied', p.center, { text: 'Un momento…' }); else this.change(g); return; }
    const down = f.held.focus;
    if (!this.gun) this.basic(dt, g, inp, { attack: (s) => this.slash(s, g), ground: () => { this.begin('sabUp', C.upArc.duration * p.pace); g.emit('swing', p.center, { kind: 'up' }); }, air: () => { this.begin('sabDown', 0.34); p.vel.y = Math.min(p.vel.y, -4); g.emit('swing', p.center, { kind: 'pogo' }); }, release: () => this.cross(g), delay: S.chargeDelay, time: S.chargeTime, window: S.comboWindow, color: '#ffd84a' });
    else this.basic(dt, g, inp, { attack: () => this.shoot(g), ground: () => this.fan(g), air: () => this.shootDown(g), release: () => this.fire(g, down), delay: S.chargeDelay, time: S.cannonTime, window: 0.35, color: '#ff9a3a' });
    if (this.charging && this.gun) this.elev = g.aimDir(p, S.cannonRange).y;
    const a = this.atk; if (!a) return; const k = a.t / a.dur;
    if (a.type === 'sabDown') { stomp(g, p, a, C.pogo.damage, 'sable'); if (p.onGround) this.atk = null; return; }
    if (a.type === 'cross' && !this.second && k > 0.5) { this.second = true; a.hit.clear(); a.props.clear(); g.emit('swing', p.center, { a: 1, kind: 'sable' }); this.push(p.faceYaw ?? p.yaw, S.crossLunge * 0.5); }
    if (k <= 0.1 || k >= 0.82) return;
    if (a.type === 'cross') sweep(g, p, a, { range: S.crossRange, half: 1.35, damage: S.crossDamage, knock: 9, high: 1, source: 'sable' });
    else if (a.type === 'sabUp') sweep(g, p, a, { range: C.upArc.range, half: 1.8, damage: C.upArc.damage, knock: 4, high: 2.4, lift: C.upArc.lift, source: 'sable' });
    else if (a.type === 'lunge') sweep(g, p, a, { range: S.range + 0.8, half: 0.5, damage: S.damage3, knock: 12, high: 0.6, source: 'sable' });
    else if (a.type === 'sab1' || a.type === 'sab2') sweep(g, p, a, { range: S.range, half: 1.25, damage: S.damage1, knock: 7, high: 0.7, source: 'sable' });
  }
  private push(yaw: number, v: number): void { const p = this.p, k = p.onGround ? 1 : 0.6; p.vel.x = p.vel.x * 0.35 + Math.sin(yaw) * v * k; p.vel.z = p.vel.z * 0.35 + Math.cos(yaw) * v * k; if (!p.onGround) p.vel.y = Math.max(p.vel.y, -4); }
  private change(g: Game): void { const p = this.p; this.cancel(g); this.mode = this.gun ? 'espada' : 'carabina'; this.swapCd = C.sunny.swapCooldown; this.combo = 0; this.begin('draw', C.sunny.swapTime); g.emit('weapon', p.center, { kind: this.mode, text: this.gun ? '¡Carabina!' : '¡Espada!' }); g.story?.tip('carabina'); }

  // --- Espada pirata ---
  private aim(g: Game, range: number): number { const p = this.p, S = C.sword, t = g.lock && dist2(g.lock.pos, p.pos) < 9 ? g.lock : g.aimAssist(p, S.magnetRange, S.magnetAngle) ?? g.softTarget(p, S.magnetRange); if (t) p.faceTo(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z)); else if (p.move.x || p.move.z) p.faceTo(yawOf(p.move.x, p.move.z)); return t ? clamp((dist2(t.pos, p.pos) - t.radius - p.radius - range) / 1.2, 0, 1) : 1; }
  private slash(step: number, g: Game): void {
    const S = C.sunny, p = this.p; this.begin((['sab1', 'sab2', 'lunge'] as const)[step], [S.duration1, S.duration2, S.duration3][step] * p.pace); g.emit('swing', p.center, { a: step, kind: 'sable' }); const k = this.aim(g, step === 2 ? 1.2 : 0.7); this.push(p.faceYaw ?? p.yaw, (step === 2 ? 12.5 : 6.5) * k);
  }
  /** Cargado: dos tajos en aspa; cada uno golpea a todos. */
  private cross(g: Game): void { const S = C.sunny, p = this.p; this.begin('cross', S.crossTime * p.pace); this.second = false; const k = this.aim(g, 1); this.push(p.faceYaw ?? p.yaw, S.crossLunge * k); g.emit('swing', p.center, { a: 2, kind: 'sable' }); }

  // --- Carabina ---
  private bullet(g: Game, d: V3, dmg: number, range: number): void { const S = C.sunny, p = this.p, c = p.center; this.elev = d.y; const at = { x: c.x + d.x * 1.1, y: c.y + 0.18 + d.y * 1.1, z: c.z + d.z * 1.1 }; g.projectiles.push(new Projectile({ kind: 'plomo', owner: 'player', pos: at, vel: { x: d.x * S.shotSpeed, y: d.y * S.shotSpeed, z: d.z * S.shotSpeed }, radius: 0.24, damage: dmg, range, target: g.aimTarget(p, S.shotRange), mana: 0.4 })); g.emit('rifle', at, { to: { x: at.x + d.x, y: at.y + d.y, z: at.z + d.z } }); }
  private shoot(g: Game): void { const S = C.sunny, p = this.p, d = g.aimDir(p, S.shotRange); this.begin('shot', S.shotTime * p.pace); p.faceTo(yawOf(d.x, d.z)); this.bullet(g, d, S.shotDamage, S.shotRange); if (p.onGround) { p.vel.x -= d.x * 2.2; p.vel.z -= d.z * 2.2; } }
  /** Con enfoque: perdigonada corta que abre hueco. */
  private fan(g: Game): void { const S = C.sunny, p = this.p, d = g.aimDir(p, S.shotRange), y = yawOf(d.x, d.z), h = Math.hypot(d.x, d.z); this.begin('shot', S.shotTime * 1.6 * p.pace); p.faceTo(y); for (const q of [-0.3, -0.1, 0.1, 0.3]) this.bullet(g, { x: Math.sin(y + q) * h, y: d.y, z: Math.cos(y + q) * h }, S.shotDamage * 0.7, 9); p.vel.x -= Math.sin(y) * 9; p.vel.z -= Math.cos(y) * 9; }
  /** En el aire, hacia abajo: el retroceso la levanta una vez por salto; si hay algo debajo, siempre. */
  private shootDown(g: Game): void {
    const S = C.sunny, p = this.p; this.begin('shotDown', 0.3); this.bullet(g, { x: 0, y: -1, z: 0 }, S.shotDamage * 1.4, 7);
    const foe = g.enemies.some((e) => !e.dead && !e.concealed && dist2(e.pos, p.pos) < e.radius + 1 && p.pos.y - e.pos.y < 7 && p.pos.y > e.pos.y); if (!foe && this.recoiled) return; this.recoiled = !foe; p.vel.y = Math.max(p.vel.y, foe ? C.pogo.bounceVel : S.recoil); p.jumping = false; if (foe) p.refreshAir(); g.emit('pogo', p.pos);
  }
  /** Cargado: el cañón de mano. Apuntando al suelo (enfoque), la lanza por los aires. */
  private fire(g: Game, down: boolean): void {
    const S = C.sunny, p = this.p; this.begin('cannon', 0.45); this.kick = 1; p.endSprint(); g.hitstop = Math.max(g.hitstop, 0.03); g.story?.tip('canon');
    if (down) { g.blast({ ...p.pos, y: p.pos.y + 0.2 }, { r: 3.2, damage: S.cannonDamage * 0.7, knock: 12, source: 'canon' }); p.vel.y = C.highJump.maxVel * 0.94; p.onGround = false; p.jumping = false; p.refreshAir(); g.emit('cannon', p.pos, { to: { ...p.pos, y: p.pos.y - 1 } }); return; }
    const d = g.aimDir(p, S.cannonRange), c = p.center; this.elev = d.y; const at = { x: c.x + d.x * 1.3, y: c.y + d.y * 1.3, z: c.z + d.z * 1.3 }, t = g.aimTarget(p, S.cannonRange), T = (t ? dist3(t.center, at) : 14) / S.cannonSpeed, v = S.cannonSpeed; p.faceTo(yawOf(d.x, d.z));
    g.projectiles.push(new Projectile({ kind: 'bala', owner: 'player', pos: at, vel: { x: d.x * v, y: d.y * v + S.cannonGravity * T / 2, z: d.z * v }, gravity: S.cannonGravity, radius: 0.36, damage: 0, range: S.cannonRange * 1.6, mana: 1, blast: { r: S.cannonRadius, damage: S.cannonDamage, knock: 15, source: 'canon' } }));
    p.vel.x -= d.x * S.cannonRecoil; p.vel.z -= d.z * S.cannonRecoil; if (!p.onGround) p.vel.y = Math.max(p.vel.y, 7); g.emit('cannon', at, { to: { x: at.x + d.x, y: at.y + d.y, z: at.z + d.z } });
  }

  // --- El loro ---
  private launch(g: Game, at: V3): void { this.parrot = { pos: { ...at }, vel: { x: 0, y: 3, z: 0 }, t: 0, hits: 0, hit: new Set(), target: null, leaving: false }; g.emit('parrot', at, { kind: 'grito' }); }
  private fly(dt: number, g: Game): void {
    const b = this.parrot!, S = C.sunny, p = this.p; b.t += dt; if (!b.leaving && (!b.target || b.target.dead || b.hit.has(b.target))) { b.target = null; let bd = S.parrotRange; for (const e of g.enemies) { const d = dist3(e.center, p.center); if (!e.dead && !e.concealed && e.charmT <= 0 && !b.hit.has(e) && d < bd && g.physics.sees(b.pos, e.center)) { bd = d; b.target = e; } } }
    if (!b.target || b.hits >= S.parrotTargets || b.t > 3.5) b.leaving = true; const c = b.leaving ? { x: p.pos.x + Math.sin(p.yaw) * 6, y: p.pos.y + 16, z: p.pos.z + Math.cos(p.yaw) * 6 } : b.target!.center, d = dist3(c, b.pos) || 1, v = b.leaving ? 13 : S.parrotSpeed, k = Math.min(1, dt * (b.leaving ? 3 : 9));
    for (const a of ['x', 'y', 'z'] as const) { b.vel[a] += ((c[a] - b.pos[a]) / d * v - b.vel[a]) * k; b.pos[a] += b.vel[a] * dt; } if (b.leaving) { if (b.t > 6 || d < 2.5) this.parrot = null; return; }
    const e = b.target!; if (d > e.radius + 0.7) return; b.hit.add(e); b.hits++; const l = Math.hypot(b.vel.x, b.vel.z) || 1; e.takeDamage(S.parrotDamage, { x: b.vel.x / l, z: b.vel.z / l }, 7, g, { source: 'loro' }); g.emit('parrot', b.pos, { kind: 'zarpa', a: b.hits }); b.vel.y = 9;
  }
  tick(dt: number, g: Game): void { this.swapCd = Math.max(0, this.swapCd - dt); this.kick = Math.max(0, this.kick - dt * 4); this.flip = Math.max(0, this.flip - dt); if (this.parrot) { if (this.p.gliding && this.p.kit === this) this.parrot = null; else this.fly(dt, g); } }
  /** Entrada: llega colgada del loro, que se lanza contra los más cercanos. */
  enter(g: Game): void { const p = this.p; g.areaDamage(p.pos, 4, 12, 9, 'loro', 7); this.launch(g, { x: p.pos.x, y: p.pos.y + 2.3, z: p.pos.z }); g.emit('text', { ...p.center, y: p.center.y + 1.2 }, { text: '¡Al abordaje!', color: '#ffd84a' }); }

  // --- Dash a velocidad máxima: surf sobre una ola que arrastra ---
  superDash(g: Game, yaw: number): boolean { this.cancel(g); this.p.endSprint(); this.surf = newRide(yaw); this.lift = 0; this.bumped.clear(); g.emit('surf', this.p.pos, { kind: 'ola' }); return true; }
  drives(): boolean { return !!this.surf; }
  invulnerable(): boolean { return !!this.surf; }
  drive(dt: number, g: Game, inp: KitInput): void {
    const p = this.p, S = C.sunny; steer(this.surf!, g, p, inp, S.waveSpeed, S.waveTurn, dt, true); this.lift = Math.max(0, this.lift - dt); const y = skim(g, p), up = y === null ? 99 : p.pos.y - y; p.jumping = false;
    if (this.lift <= 0 && up < 1.1) { p.refreshAir(); p.onGround = false; p.vel.y = clamp((0.42 - up) * 10, -10, 13) + C.physics.gravity * dt; } else p.vel.y = Math.max(p.vel.y, -16);
  }
  onJump(g: Game): boolean { if (!this.surf) return false; const y = skim(g, this.p); if (y === null || this.p.pos.y - y > 1.4) return true; this.lift = 0.3; this.p.vel.y = C.ride.hoverJump; this.p.onGround = false; g.emit('jump', this.p.pos); return true; }
  afterMove(g: Game): void {
    const p = this.p, r = this.surf, S = C.sunny; if (!r) return; const x = Math.sin(r.yaw), z = Math.cos(r.yaw);
    for (const e of g.enemies) if (!e.dead && !e.concealed && e.charmT <= 0 && dist2(e.pos, p.pos) < e.radius + 1.3 && Math.abs(e.center.y - p.center.y) < 2 && r.t - (this.bumped.get(e) ?? -9) > 0.7) { this.bumped.set(e, r.t); e.takeDamage(S.waveDamage, { x, z }, 12, g, { source: 'ola', fling: e.heavy || e.boss ? undefined : 17 }); g.emit('splash', e.pos, { a: 0.6, kind: 'mar' }); }
    const wall = p.wall && p.wall.x * x + p.wall.z * z < -0.6 && r.t > 0.05; if (r.release <= RELEASE && !wall) return; this.surf = null; g.emit('skateEnd', p.pos); if (!wall) return;
    // Rompe contra la pared y salpica a todos.
    this.flip = 0.5; p.vel = { x: -x * 7, y: 15, z: -z * 7 }; p.onGround = false; p.jumping = false; p.refreshAir(); g.areaDamage(p.center, 3.8, S.waveDamage, 12, 'ola', 8); g.emit('splash', { x: p.pos.x + x, y: p.pos.y, z: p.pos.z + z }, { a: 1, kind: 'mar' });
  }
  stopRide(): void { this.surf = null; }
  moveMult(): number { return this.atk ? (this.p.onGround ? (this.gun ? 0.45 : 0.32) : 0.85) : this.charging ? 0.55 : 1; }
  busy(): boolean { return super.busy() || !!this.surf; }
}
