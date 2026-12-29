import { CONFIG as C } from '../data/config.ts';
import type { InputFrame } from '../core/input.ts';
import { approach, clamp, dist2, turnTo, yawOf, type V3 } from '../core/math.ts';
import { Actor } from './actor.ts';
import type { Game } from './game.ts';
import { hazardAt, hazardNear, surface, type Table } from './level.ts';
import type { Enemy } from './enemies/enemy.ts';
import { Projectile } from './projectile.ts';
import { CHARS, type AmuletId, type CharId } from '../data/characters.ts';
import { SEAT_R, SEATS } from '../data/idles.ts';
import { Alchemist } from './kits/alchemist.ts';
import { Artificer } from './kits/artificer.ts';
import type { Kit, KitInput } from './kits/kit.ts';
import { Mage } from './kits/mage.ts';
import { Metal } from './kits/metal.ts';
import { Duelist } from './kits/duelist.ts';
import { Sunny } from './kits/sunny.ts';
import { Clockmaker } from './kits/clockmaker.ts';
import { Puppeteer } from './kits/puppeteer.ts';
import { WolfDragon } from './kits/wolfdragon.ts';
import type { Cart } from './cart.ts';
import { Floe } from './paint.ts';
import { Painter } from './kits/painter.ts';
import { Swordsman } from './kits/swordsman.ts';
import type { Bug } from './enemies/bog.ts';
import { Zone } from './zone.ts';

/** Las teclas 1, 2 y 3 son los puestos del equipo. */
const DIRECT = ['char1', 'char2', 'char3'] as const;
/** Primer golpe del combo de cada uno. */
const OPENERS = new Set(['slash1', 'cast1', 'whip1', 'flask1', 'brush1', 'jab', 'cut', 'claw1', 'sab1', 'shot', 'key1', 'silk1']);
export type HurtResult = 'ignored' | 'blocked' | 'hit';

/** Movimiento, magia, daño y estados comunes a todos los personajes. */
export class Player extends Actor {
  // --- Equipo ---
  who: CharId = 'espadachin';
  team: CharId[] = ['espadachin'];
  readonly kits: Record<CharId, Kit> = { espadachin: new Swordsman(this), maga: new Mage(this), artificiero: new Artificer(this), alquimista: new Alchemist(this), rosa: new Painter(this), metal: new Metal(this), esgrimista: new Duelist(this), lobodragon: new WolfDragon(this), sunny: new Sunny(this), relojero: new Clockmaker(this), titiritero: new Puppeteer(this) };
  /** Montado en la vagoneta de la mina. */ cart: Cart | null = null; private slab: V3 | null = null;
  /** Mosquito agarrado a la espalda. */
  leech: Bug | null = null; /** Atado por los hilos del Títere Gigante: machacando botones se rompen. */ captured: { by: Enemy; n: number; need: number } | null = null; private mudAt = 0;
  kit: Kit = this.kits.espadachin;
  /** Vida de los que descansan y quiénes han caído. */
  bench: Partial<Record<CharId, number>> = {}; ko = new Set<CharId>();
  swapCd = 0; /** Entrada heroica en curso (s). */ entryT = 0;
  bonusHp = 0; bonusMana = 0;
  /** Estrellas de cada uno: daño y ritmo. */
  stars: Partial<Record<CharId, number>> = {};
  amulets = new Set<AmuletId>();
  gliding = false; private fallTop = -99;
  maxHp = C.player.maxHp;
  maxMana = C.magic.maxMana;
  /** Amuleto de agua: la magia cargada es de agua. */
  get water(): boolean { return this.amulets.has('agua'); }
  get power(): number { return C.stars.damage[(this.stars[this.who] ?? 1) - 1] * this.kit.dmgMult(); }
  get pace(): number { return C.stars.pace[(this.stars[this.who] ?? 1) - 1]; }
  hp = this.maxHp;
  mana = C.magic.maxMana;
  potions = C.potion.max;
  /** Dirección pedida en este paso (mundo). */
  move = { x: 0, z: 0 };
  /** Rumbo al que gira deprisa (ataques, disparos). */
  faceYaw: number | null = null;
  private faceT = 0;

  jumping = false;
  airJumps = 1; airDashes = 1;
  private coyote = 0; private jumpBuf = 0;
  /** Carga del salto alto (s) o null. */
  highT: number | null = null;
  dashT = 0; dashCd = 0; private dashBuf = 0; private dashYaw = 0; private dashV = 0;
  sprinting = false; private sprintLost = 0;
  magicT: number | null = null; private boltCd = 0; private magicReady = false;
  castT = 0;
  shieldT = 0;
  focusT = 0; private focusUsed = false;
  invulnT = 0; hurtT = 0; deadT = 0; potionCd = 0;
  /** Parpadeo tras un daño o al reaparecer. El parry también da invulnerabilidad, pero no parpadea. */
  mercyT = 0;
  /** Enredado en telaraña, y con un hada robando maná (no se medita). */
  webT = 0; drainT = 0;
  /** Sentado en una mesa. */
  resting: Table | null = null; private restT = 0;
  stillT = 0; meditating = false;
  runPhase = 0;
  /** Impacto del último aterrizaje (para el render). */
  landT = 0; landPower = 0;
  private safe: V3; private safeT = 0;
  checkpoint: { pos: V3; yaw: number; name: string };
  nearTable: Table | null = null;

  constructor(g: Game, pos: V3, yaw: number) {
    super(g.physics, pos, C.body.radius, C.body.height);
    this.yaw = yaw; this.safe = { ...pos };
    this.checkpoint = { pos: { ...pos }, yaw, name: 'Inicio' };
  }

  gainMana(v: number): void { this.mana = Math.min(this.maxMana, this.mana + v); }
  private spend(v: number, g: Game): boolean {
    if (C.debug.infiniteMana) return true;
    if (this.mana < v) { g.emit('noMana', this.center); return false; }
    this.mana -= v;
    return true;
  }
  faceTo(yaw: number): void { this.faceYaw = yaw; this.faceT = 0.3; }
  maxHpOf(id: CharId): number { return CHARS[id].hp() + this.bonusHp; }
  /** Recupera saltos y dashes en el aire, y olvida desde dónde caía. */
  refreshAir(): void { this.airJumps = C.player.maxAirJumps; this.airDashes = C.dash.airDashes + (this.amulets.has('viento') ? 1 : 0); this.fallTop = this.pos.y; }

  // --- Relevo ---
  /** Pasa al siguiente (1) o al anterior (-1) que siga en pie. */
  swap(g: Game, dir: 1 | -1): boolean {
    const n = this.team.length, i = this.team.indexOf(this.who);
    for (let k = 1; k < n; k++) { const id = this.team[(i + dir * k + n * k) % n]; if (!this.ko.has(id)) { if (this.swapCd > 0) { g.emit('denied', this.center, { text: `Relevo en ${Math.ceil(this.swapCd)} s` }); return false; } this.enter(id, g); this.swapCd = C.swap.cooldown; return true; } }
    g.emit('denied', this.center, { text: n > 1 ? 'Nadie puede relevarte' : 'Aún viajas solo' }); return false;
  }
  /** Cambia los puestos del equipo (en las mesas). Si quien va delante se queda, pasa el primero. */
  setTeam(ids: CharId[]): void {
    this.bench[this.who] = this.hp; const was = this.team; this.team = [...ids]; for (const id of ids) if (!was.includes(id)) { this.ko.delete(id); this.bench[id] = this.maxHpOf(id); } for (const id of was) if (!ids.includes(id)) { delete this.bench[id]; this.ko.delete(id); }
    const next = ids.includes(this.who) && !this.ko.has(this.who) ? this.who : ids.find((i) => !this.ko.has(i)) ?? ids[0]; this.setWho(next);
  }
  /** Relevo directo a un compañero (teclas 1, 2 y 3). */
  swapTo(g: Game, id: CharId): boolean {
    if (id === this.who || !this.team.includes(id)) return false;
    if (this.ko.has(id)) { g.emit('denied', this.center, { text: `${CHARS[id].name} está fuera de combate` }); return false; }
    if (this.swapCd > 0) { g.emit('denied', this.center, { text: `Relevo en ${Math.ceil(this.swapCd)} s` }); return false; }
    this.enter(id, g); this.swapCd = C.swap.cooldown; return true;
  }
  private enter(id: CharId, g: Game): void {
    if (!this.ko.has(this.who)) this.bench[this.who] = this.hp;
    this.swim = null; this.kit.swapOut(g); this.setWho(id); this.highT = null; this.magicT = null; this.dashT = 0; this.sprinting = false; this.hurtT = 0; this.webT = 0; this.faceYaw = null; this.leech?.shake(g);
    this.entryT = 0.55; this.invulnT = Math.max(this.invulnT, C.swap.invuln); g.emit('swap', this.center, { kind: id }); g.story?.swapped(id);
  }
  /** Cambia de cuerpo sin entrada (cargar partida, mesas). */
  setWho(id: CharId): void { this.who = id; this.kit = this.kits[id]; this.maxHp = this.maxHpOf(id); this.hp = Math.min(this.maxHp, this.bench[id] ?? this.maxHp); delete this.bench[id]; }
  reviveAll(k: number): void { this.ko.clear(); for (const id of this.team) if (id !== this.who) this.bench[id] = Math.max(this.bench[id] ?? 0, this.maxHpOf(id) * k); }

  endSprint(): void { this.sprinting = false; }
  setSafe(): void { this.safe = { ...this.pos }; }
  /** Se detiene del todo (escenas, viajes). */
  halt(g: Game): void { this.kit.cancel(g); this.kit.stopRide(); this.endSprint(); this.dashT = 0; this.gliding = false; this.highT = null; this.magicT = null; this.resting = null; this.vel.x = this.vel.z = 0; }
  get topSpeed(): number { return C.player.runSpeed * (this.sprinting ? (this.amulets.has('viento') ? C.amulets.windSprint : C.sprint.speedMult) : 1); }

  update(dt: number, g: Game, f: InputFrame, camYaw: number): void {
    for (const k of ['swapCd', 'webT', 'drainT', 'invulnT', 'mercyT', 'hurtT', 'dashCd', 'boltCd', 'castT', 'shieldT', 'potionCd', 'landT', 'coyote', 'jumpBuf', 'dashBuf'] as const) this[k] = Math.max(0, this[k] - dt);
    for (const id of this.team) { this.kits[id].tick(dt, g); if (id !== this.who && !this.ko.has(id)) this.bench[id] = Math.min(this.maxHpOf(id), (this.bench[id] ?? this.maxHpOf(id)) + C.swap.benchRegen * dt); }
    // El golpe de la entrada llega cuando toca suelo o aparece.
    if (this.entryT > 0) { const was = this.entryT; this.entryT -= dt; if (was > 0.3 && this.entryT <= 0.3 && !this.dead) { this.kit.enter(g); g.emit('entry', this.pos, { kind: this.who }); } }
    if (this.dead) { this.updateDead(dt, g); return; }

    if (this.resting) { this.updateRest(dt, g, f); return; }
    if (this.cart) { this.cart.update(dt, g, f); return; }
    if (this.captured) { const c = this.captured, hit = ['attack', 'jump', 'dash', 'special', 'magic', 'item'].filter((k) => f.pressed[k as 'attack']).length; if (hit) { c.n += hit; g.emit('snap', this.center, { kind: 'forcejeo' }); } if (f.pressed.burst) c.n += 4; this.vel = { x: 0, y: 0, z: 0 }; this.onGround = false; this.jumping = false; this.move = { x: 0, z: 0 }; this.kit.afterMove(g); this.fallTop = this.pos.y; if (c.by.dead) this.captured = null; return; }
    // Palanca → mundo, según la cámara.
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    this.move = { x: s * f.my - c * f.mx, z: c * f.my + s * f.mx };
    const moving = Math.hypot(f.mx, f.my) > 0.15;
    if (!moving) this.move = { x: 0, z: 0 };
    this.nearTable = g.level.tables.find((t) => dist2(t, this.pos) < 2.6 && Math.abs(t.y - this.pos.y) < 1.5) ?? null;

    // En el esquema 3D, atacar en el aire con alguien debajo es el golpe hacia abajo.
    if (f.plunge && f.pressed.attack && !f.held.focus && !this.onGround && this.below(g)) { f = { ...f, held: { ...f.held, focus: true } }; this.focusUsed = true; }
    this.updateFocus(dt, g, f);
    if (f.pressed.swap && g.story !== null || f.pressed.swap && this.team.length > 1) { if (f.held.focus) this.focusUsed = true; this.swap(g, f.held.focus ? -1 : 1); }
    DIRECT.forEach((k, i) => { if (f.pressed[k]) { if (this.team[i]) this.swapTo(g, this.team[i]); else g.emit('denied', this.center, { text: 'Aún viajas solo' }); } });
    if (this.leech && (f.pressed.attack || f.pressed.dash || f.pressed.burst)) this.leech.shake(g);
    const free = this.hurtT <= 0;
    const inp: KitInput = { f, move: this.move, moving, locked: !!g.lock };
    this.updateSwim(dt, g, moving); if (this.diving && !this.tides) this.diving = false;
    if (this.diving) { if (free) this.diveKeys(dt, g, f, moving); } else if (free && this.swim !== null) this.swimKeys(g, f, moving);
    else if (free && this.entryT <= 0.3) {
      this.updateJump(dt, g, f);
      this.updateDash(g, f, moving);
      const was = this.kit.atk; this.kit.update(dt, g, inp); if (this.kit.atk && this.kit.atk !== was && OPENERS.has(this.kit.atk.type)) this.foam(g);
      this.updateMagic(dt, g, f);
      if (f.pressed.item) this.useItem(g);
    }
    this.updateMotion(dt, g, inp, free);
    this.updateMana(dt, g, f, moving);
    this.updateGroundState(dt, g);
  }

  /** Nadando: altura del agua. null: fuera del agua o haciendo pie. */
  swim: number | null = null; /** Amuleto de las mareas: altura del agua sobre la que está de pie, y si bucea. */ tread: number | null = null; diving = false; /** Inclinación al bucear (radianes, + hacia arriba). */ divePitch = 0; private volley = 0; private diveDash: V3 | null = null;
  get tides(): boolean { return this.amulets.has('mareas'); }
  /** Avance de la brazada (para la animación y las ondas). */ stroke = 0; private swimOut = 0; private wake = 0;
  private updateSwim(dt: number, g: Game, moving: boolean): void {
    if (this.diving) return; if (this.tides) { if (this.swim !== null) { this.pos.y = this.swim; this.swim = null; this.vel.y = 0; } return; }
    const S = C.swim; this.swimOut = Math.max(0, this.swimOut - dt); const w = surface(g.level, this.pos.x, this.pos.z), deep = w - this.pos.y, in_ = this.swim !== null;
    if (w < -90 || deep < (in_ ? S.deep - 0.12 : S.deep) || deep > 9 || this.swimOut > 0) { if (in_) { this.swim = null; this.sprinting = false; } return; }
    if (!in_) {
      this.kit.cancel(g); this.kit.stopRide(); this.highT = null; this.magicT = null; this.gliding = false; this.dashT = 0; this.endSprint(); this.wake = 0; this.stroke = 0;
      const hit = -this.vel.y; this.vel.y *= 0.45; g.emit('splash', { x: this.pos.x, y: w - 1, z: this.pos.z }, { a: clamp(hit / 26, 0.25, 1), kind: 'water' }); g.story?.tip('nadar');
    }
    this.swim = w; this.onGround = false; this.refreshAir(); this.jumping = false; this.fallTop = this.pos.y; this.stroke += dt * (this.dashT > 0 ? 11 : moving ? (this.sprinting ? 6.4 : 4.7) : 2.2);
    this.wake -= dt; if (this.wake <= 0) { this.wake = moving ? (this.sprinting ? 0.24 : 0.36) : 1.1; g.emit('swim', { x: this.pos.x, y: w, z: this.pos.z }, { a: moving ? 1 : 0 }); }
  }
  // --- Amuleto de las mareas: bucear ---
  /** ¿Hay agua de sobra debajo para sumergirse? */
  canDive(g: Game): boolean { return this.tread !== null && this.tread - g.level.height(this.pos.x, this.pos.z) > C.tides.depth && (g.physics.ground(this.pos.x, this.tread + 0.2, this.pos.z, C.tides.depth)?.y ?? -99) < this.tread - C.tides.depth; }
  submerge(g: Game): void {
    this.kit.cancel(g); this.kit.stopRide(); this.endSprint(); this.highT = null; this.magicT = null; this.gliding = false; this.dashT = 0; this.focusUsed = true; this.diving = true; this.onGround = false; const w = this.tread ?? this.pos.y; this.tread = null; this.pos.y = w - 1; this.vel = { x: this.vel.x * 0.6, y: -7, z: this.vel.z * 0.6 }; this.stroke = 0; this.volley = 0; this.diveDash = null;
    g.emit('splash', { x: this.pos.x, y: w, z: this.pos.z }, { a: 0.7, kind: 'mar' }); g.emit('dive', this.center, { kind: 'entra' }); g.story?.tip('bucear2');
  }
  /** Sale a la superficie y se queda de pie sobre ella. */
  private emerge(g: Game, w: number, hop: boolean): void { this.diving = false; this.divePitch = 0; this.dashT = 0; this.diveDash = null; this.pos.y = w; this.tread = w; this.onGround = !hop; this.vel.y = hop ? C.player.jumpVel * 0.62 : 0; this.jumping = false; this.refreshAir(); g.emit('splash', { x: this.pos.x, y: w, z: this.pos.z }, { a: 0.6, kind: 'mar' }); g.emit('dive', this.center, { kind: 'sale' }); }
  private diveKeys(dt: number, g: Game, f: InputFrame, moving: boolean): void {
    const D = C.dive; this.volley = Math.max(0, this.volley - dt); if (f.pressed.item) this.useItem(g);
    if (f.pressed.dash && this.dashCd <= 0) { const up = (f.held.jump ? 1 : 0) - (f.held.focus ? 1 : 0), d = moving || up ? { x: this.move.x, y: up || this.lookUp(g, f), z: this.move.z } : { x: Math.sin(this.yaw), y: 0, z: Math.cos(this.yaw) }, l = Math.hypot(d.x, d.y, d.z) || 1; this.diveDash = { x: d.x / l, y: d.y / l, z: d.z / l }; this.dashT = C.dash.duration * 1.25; this.dashCd = C.dash.cooldown + this.dashT; if (d.x || d.z) this.yaw = yawOf(d.x, d.z); g.emit('dash', this.center); g.emit('dive', this.center, { kind: 'brazada' }); }
    // Abajo no hay sitio para la esgrima: se ataca con ráfagas de burbujas que buscan.
    if (f.held.attack && this.volley <= 0) { this.volley = D.volley * this.pace; this.castT = 0.25; const d = g.aimDir(this, 20), c = this.center, y = yawOf(d.x, d.z); this.faceTo(y); for (const k of [-0.22, 0, 0.22]) g.projectiles.push(new Projectile({ kind: 'burbuja', owner: 'player', pos: { x: c.x + Math.sin(y + k) * 0.7, y: c.y, z: c.z + Math.cos(y + k) * 0.7 }, vel: { x: Math.sin(y + k) * 15, y: d.y * 17, z: Math.cos(y + k) * 15 }, radius: 0.34, damage: D.bubble / 2, range: 20, target: g.aimTarget(this, 20), mana: 0.3 })); g.emit('bubble', c, { kind: 'rafaga' }); }
    this.updateMagic(dt, g, f);
  }
  /** Con el ratón, nadar hacia delante es nadar hacia donde se mira. */
  private lookUp(g: Game, f: InputFrame): number { const s = f.plunge && g.sight && !g.lock ? g.sight.dir.y : 0; return Math.abs(s) > 0.2 ? clamp(s * 1.5, -0.95, 0.95) * f.my : 0; }
  private swimDeep(dt: number, g: Game, f: InputFrame, free: boolean): void {
    const D = C.dive, w = surface(g.level, this.pos.x, this.pos.z); this.stroke += dt * (this.dashT > 0 ? 12 : 2 + Math.hypot(this.vel.x, this.vel.y, this.vel.z) * 0.62); this.fallTop = this.pos.y; this.wake -= dt; if (this.wake <= 0) { this.wake = 0.5; g.emit('bubble', { ...this.center, y: this.pos.y + 1.5 }, { kind: 'suelta' }); }
    const moving = Math.hypot(this.move.x, this.move.z) > 0.15, up = free ? (f.held.jump ? 1 : 0) - (f.held.focus ? 1 : 0) || this.lookUp(g, f) : 0;
    if (this.dashT > 0 && this.diveDash) { this.dashT -= dt; const d = this.diveDash; this.vel = { x: d.x * D.dash, y: d.y * D.dash, z: d.z * D.dash }; if (this.dashT <= 0) { this.diveDash = null; this.sprinting = moving; } }
    else { if (!moving && !up) this.sprinting = false; const v = free ? (this.sprinting ? D.fast : D.speed) : 0, tx = this.move.x * v * (1 - Math.abs(up) * 0.25), tz = this.move.z * v * (1 - Math.abs(up) * 0.25), ty = up * v * 0.85, dx = tx - this.vel.x, dy = ty - this.vel.y, dz = tz - this.vel.z, l = Math.hypot(dx, dy, dz) || 1, st = approach(0, l, D.accel * dt) / l; this.vel.x += dx * st; this.vel.y += dy * st; this.vel.z += dz * st; }
    if (free && this.faceYaw === null && moving) this.yaw = turnTo(this.yaw, yawOf(this.move.x, this.move.z), D.turn * dt); const h = Math.hypot(this.vel.x, this.vel.z), sp = Math.hypot(h, this.vel.y); this.divePitch += ((sp > 1 ? Math.atan2(this.vel.y, Math.max(h, 0.6)) : 0) - this.divePitch) * Math.min(1, dt * 7);
    // Arriba, la superficie: se sale empujando hacia ella; si no, se queda justo debajo.
    if (w < -90) { this.diving = false; return; } if (this.pos.y > w - 1.05) { if (this.vel.y > 1.5 && this.dashT <= 0 || this.dashT > 0 && this.vel.y > 6) { this.emerge(g, w, this.dashT > 0 || f.held.jump); return; } this.pos.y = Math.min(this.pos.y, w - 1); this.vel.y = Math.min(this.vel.y, 0); }
  }
  /** Lo que pesa el agua bajo los pies: se queda de pie encima. */
  private stand(dt: number, g: Game): void {
    if (!this.tides || this.diving) { this.tread = null; return; } const w = surface(g.level, this.pos.x, this.pos.z), was = this.tread;
    if (w < -90 || this.pos.y > w + 0.03 || this.vel.y > 0.5 || this.pos.y < w - 2.4) { if (w > -90 && this.pos.y < w - 2.4 && this.pos.y > w - 30 && g.level.height(this.pos.x, this.pos.z) < w - 2) { this.tread = w; this.submerge(g); this.pos.y = Math.min(this.pos.y, w - 1); return; } this.tread = null; return; }
    const hit = -this.vel.y; this.pos.y += clamp(w - this.pos.y, 0, was === null ? 9 : Math.max(0.02, 8 * dt)); this.vel.y = 0; this.onGround = true; this.tread = w; if (was === null && hit > 5) g.emit('splash', { x: this.pos.x, y: w, z: this.pos.z }, { a: clamp(hit / 30, 0.2, 0.9), kind: 'mar' }); g.story?.tip('mareas2');
    this.wake -= dt * (this.speed > 1 ? 1 : 0.25); if (this.wake <= 0) { const ride = !!this.kit.riding; this.wake = ride ? 0.05 : this.sprinting ? 0.2 : 0.34; g.emit(ride ? 'spray' : 'swim', { x: this.pos.x, y: w, z: this.pos.z }, { a: this.speed > 1 ? 1 : 0, color: '#e8fbff' }); }
  }
  /** Lo lanzan por los aires (el bocado del tiburón devuelve a quien se cae). */
  toss(v: V3): void { this.diving = false; this.swim = null; this.tread = null; this.swimOut = 0.5; this.vel = { ...v }; this.onGround = false; this.jumping = false; this.refreshAir(); }
  /** Burbujas del primer golpe de cada combo. */
  foam(g: Game): void { if (!this.tides || this.diving) return; const T = C.tides, c = this.center, y = this.faceYaw ?? this.yaw; for (let i = 0; i < T.bubbles; i++) { const a = y + (i - (T.bubbles - 1) / 2) * 0.42; g.projectiles.push(new Projectile({ kind: 'burbuja', owner: 'player', pos: { x: c.x + Math.sin(a) * 0.8, y: c.y + 0.1, z: c.z + Math.cos(a) * 0.8 }, vel: { x: Math.sin(a) * T.bubbleSpeed, y: 0.6, z: Math.cos(a) * T.bubbleSpeed }, radius: 0.32, damage: T.bubbleDamage, range: T.bubbleRange })); } g.emit('bubble', c, { kind: 'rafaga' }); }
  /** En el agua solo se nada: salir de un salto, brazada fuerte (dash), usar y relevo. */
  private swimKeys(g: Game, f: InputFrame, moving: boolean): void {
    if (f.pressed.jump) { this.swim = null; this.swimOut = 0.3; this.dashT = 0; this.jump(C.swim.jump, g, 'jump'); this.jumping = false; /* un toque basta */ g.emit('splash', { x: this.pos.x, y: this.pos.y + 0.1, z: this.pos.z }, { a: 0.3 }); return; }
    this.updateDash(g, f, moving); if (f.pressed.item) this.useItem(g);
  }
  /** Se mueve por la superficie; al llegar a una orilla baja, se encarama solo. */
  private paddle(dt: number, g: Game, inp: KitInput, free: boolean): void {
    const S = C.swim, w = this.swim!, v = free ? (this.sprinting ? S.fast : S.speed) : 0, dx = this.move.x * v - this.vel.x, dz = this.move.z * v - this.vel.z, l = Math.hypot(dx, dz) || 1, st = approach(0, l, S.accel * dt) / l;
    this.vel.x += dx * st; this.vel.z += dz * st; this.vel.y += ((w - S.float + Math.sin(this.stroke) * 0.03 - this.pos.y) * 46 - this.vel.y * 8.5) * dt; if (!inp.moving) this.sprinting = false; else if (free && this.faceYaw === null) this.yaw = turnTo(this.yaw, yawOf(this.move.x, this.move.z), 7 * dt);
    const n = this.wall; if (!free || !n || !inp.moving || n.x * this.move.x + n.z * this.move.z > -0.35 || this.vel.y > 4) return;
    const top = g.physics.ground(this.pos.x - n.x * 0.75, w + S.lip + 0.6, this.pos.z - n.z * 0.75, S.lip + 1.4); if (top && top.ny > 0.62 && top.y < w + S.lip) { this.swim = null; this.swimOut = 0.35; this.vel.y = Math.sqrt(2 * C.physics.gravity * (top.y - this.pos.y + 0.45)); }
  }

  /** ¿Hay alguien justo debajo y nadie delante a la misma altura? */
  private below(g: Game): boolean {
    const c = this.pos; let down = false;
    for (const e of g.enemies) { if (e.dead || e.concealed) continue; const d = dist2(e.pos, c) - e.radius, top = e.pos.y + e.height * e.scale; if (d < 1.3 && top < c.y + 0.35 && c.y - top < 6) down = true; else if (d < 2.4 && Math.abs(e.center.y - this.center.y) < 1.3) return false; }
    return down;
  }
  // --- Enfoque: toque = fijar; mantenida = técnica ---
  private updateFocus(dt: number, g: Game, f: InputFrame): void {
    if (f.pressed.focus) { this.focusT = 0; this.focusUsed = false; }
    if (f.held.focus) {
      this.focusT += dt;
      if (f.pressed.attack || f.pressed.magic || f.pressed.special || f.pressed.jump) this.focusUsed = true;
    }
    if (f.released.focus && !this.focusUsed && this.focusT <= C.lock.tapTime) g.toggleLock();
  }

  private updateJump(dt: number, g: Game, f: InputFrame): void {
    if (f.pressed.jump && this.kit.onJump(g)) return;
    if (f.pressed.jump) {
      if (f.held.focus && this.canDive(g) && !this.kit.drives()) { this.submerge(g); return; }
      if (f.held.focus && this.onGround && !this.kit.busy()) { this.highT = 0; this.endSprint(); } else this.jumpBuf = C.player.jumpBuffer;
    }
    if (this.highT !== null) {
      if (!this.onGround) { this.highT = null; return; }
      const H = C.highJump, was = this.highT;
      this.highT += dt;
      if (was < H.minCharge && this.highT >= H.minCharge || was < H.maxCharge && this.highT >= H.maxCharge) g.emit('chargeReady', this.pos, { color: '#c5a059' });
      if (f.held.jump) return;
      const t = this.highT; this.highT = null;
      if (t < H.minCharge) { this.jump(C.player.jumpVel, g, 'jump'); return; }
      const k = clamp((t - H.minCharge) / (H.maxCharge - H.minCharge), 0, 1);
      this.jump(H.minVel + (H.maxVel - H.minVel) * k, g, 'highJump');
      this.jumping = false;
      if (k >= 1) { g.areaDamage(this.pos, H.waveRadius, H.waveDamage, H.waveKnock, 'shockwave'); g.emit('shockwave', this.pos, { r: H.waveRadius }); }
      return;
    }
    if (this.jumpBuf > 0 && !this.kitLocksJump()) {
      const m = this.sprinting ? C.sprint.jumpMult : 1;
      if (this.onGround || this.coyote > 0) this.jump(C.player.jumpVel * m, g, 'jump');
      else if (this.airJumps > 0 && this.dashT <= 0) { this.airJumps--; this.jump(C.player.doubleJumpVel, g, 'doubleJump'); }
    }
    if (!f.held.jump && this.jumping && this.vel.y > 0) { this.vel.y *= C.player.jumpCut; this.jumping = false; }
  }
  private kitLocksJump(): boolean { return this.kit.guarding && this.onGround; }
  private jump(v: number, g: Game, type: 'jump' | 'doubleJump' | 'highJump'): void {
    this.vel.y = v; this.onGround = false; this.jumping = true; this.jumpBuf = 0; this.coyote = 0; this.dashT = 0;
    if (type === 'doubleJump' && (this.move.x || this.move.z)) {
      // El doble salto permite corregir el rumbo.
      const sp = Math.max(this.speed, C.player.runSpeed * 0.8);
      this.vel.x = this.move.x * sp; this.vel.z = this.move.z * sp;
    }
    g.emit(type, this.pos);
  }

  private updateDash(g: Game, f: InputFrame, moving: boolean): void {
    // Esprintando, un dash pulsado algo pronto se guarda: la montura sale en cuanto puede.
    if (f.pressed.dash && this.dashCd > 0 && (this.sprinting || this.dashT > 0)) this.dashBuf = 0.45;
    if (!f.pressed.dash && !(this.dashBuf > 0 && this.sprinting) || this.dashCd > 0 || this.kit.drives()) return; this.dashBuf = 0;
    if (!this.onGround && this.airDashes <= 0) return;
    const yaw = moving ? yawOf(this.move.x, this.move.z) : this.yaw;
    if (this.sprinting && this.onGround && this.speed >= C.player.runSpeed * C.sprint.speedMult * 0.9 && this.kit.superDash(g, yaw)) { this.dashCd = C.dash.cooldown; return; }
    if (!this.onGround && this.swim === null) this.airDashes--;
    const w = this.amulets.has('viento'); this.dashV = C.dash.speed * (w ? C.amulets.windDash : 1);
    this.kit.cancel(g); this.highT = null; this.magicT = null;
    this.dashT = C.dash.duration * (w ? C.amulets.windTime : 1); this.dashCd = C.dash.cooldown + C.dash.duration; this.dashYaw = yaw;
    this.yaw = yaw; this.faceYaw = null; this.vel.y = 0;
    g.emit('dash', this.center);
  }

  /** Amuleto de arena: una sacudida y un remolino que gira a tu alrededor. */
  private whirl(g: Game): void { const A = C.amulets; g.areaDamage(this.center, A.sandRadius, A.sandDamage, 14, 'arena', 8); for (const z of g.zones) if (z.kind === 'arena') z.dead = true; const w = new Zone('arena', this.pos, A.whirlRadius, A.whirlTime, A.whirlDps); w.follow = this; g.zones.push(w); }
  private updateMagic(dt: number, g: Game, f: InputFrame): void {
    const M = C.magic;
    if ((f.pressed.burst || f.pressed.special && f.held.focus) && this.spend(M.explosionCost, g)) {
      this.castT = 0.35; this.webT = 0;
      const fire = this.amulets.has('fuego'), sand = this.amulets.has('arena');
      if (fire) this.fireOrbs(g); else if (sand) this.whirl(g); else g.areaDamage(this.center, M.explosionRadius, M.explosionDamage, 16, 'explosion', 9);
      if (!fire) for (const pr of g.projectiles) if (pr.owner === 'enemy' && Math.hypot(pr.pos.x - this.pos.x, pr.pos.z - this.pos.z) < M.explosionRadius) pr.dead = true;
      if (!fire) { g.hitstop = Math.max(g.hitstop, 0.05); g.emit('explosion', this.center, { r: M.explosionRadius, kind: sand ? 'arena' : undefined }); }
    }
    if (f.pressed.magic) {
      if (f.held.focus) {
        if (this.spend(M.shieldCost, g)) { this.shieldT = M.shieldDuration + (this.amulets.has('tierra') ? C.amulets.earthShield : 0); this.castT = 0.3; g.emit('magicShield', this.center); }
        this.magicT = null;
      } else { this.magicT = 0; this.magicReady = false; }
    }
    if (this.magicT === null) return;
    this.magicT += dt;
    if (!this.magicReady && this.magicT >= M.chargeTime) { this.magicReady = true; g.emit('chargeReady', this.center, { color: '#9fd8ff' }); }
    if (f.held.magic && !f.released.magic) return;
    this.magicT = null;
    const big = this.magicReady && this.mana >= M.chargedCost;
    if (!big && this.boltCd > 0) return;
    if (!this.spend(big ? M.chargedCost : M.boltCost, g)) return;
    if (!big) this.boltCd = M.boltCooldown;
    const d = g.aimDir(this, 26), sp = big ? M.chargedSpeed : M.boltSpeed, ctr = this.center;
    this.faceTo(yawOf(d.x, d.z)); this.castT = 0.3;
    g.projectiles.push(new Projectile({ kind: big ? 'charged' : 'bolt', owner: 'player', radius: big ? 0.55 : 0.28, damage: big ? M.chargedDamage * (this.water ? C.amulets.waterMult : 1) : M.boltDamage, water: big && this.water, range: 34, pierce: big,
      pos: { x: ctr.x + d.x * 0.7, y: ctr.y + 0.35, z: ctr.z + d.z * 0.7 }, vel: { x: d.x * sp, y: d.y * sp, z: d.z * sp }, target: g.aimTarget(this, 26) }));
    g.emit(big ? 'boltCharged' : 'bolt', ctr);
  }

  /** Amuleto de fuego: tres bolas que buscan a un enemigo cada una, o algo que arda. */
  private fireOrbs(g: Game): void {
    const A = C.amulets, c = this.center, foes = g.enemies.filter((e) => !e.dead && !e.concealed && dist2(e.pos, this.pos) < 25 && g.physics.sees(c, e.center)).sort((a, b) => dist2(a.pos, this.pos) - dist2(b.pos, this.pos)), burn = g.props.burnable(c, 16), yaw = g.lock ? yawOf(g.lock.pos.x - c.x, g.lock.pos.z - c.z) : this.yaw;
    for (let i = 0; i < A.fireOrbs; i++) { const a = yaw + (i - 1) * 0.9, wood = burn && (i === 1 || !foes.length); g.projectiles.push(new Projectile({ kind: 'fire', owner: 'player', pos: { x: c.x + Math.sin(a) * 0.8, y: c.y + 0.5, z: c.z + Math.cos(a) * 0.8 }, vel: { x: Math.sin(a) * A.fireSpeed, y: 5, z: Math.cos(a) * A.fireSpeed }, radius: 0.4, damage: 0, range: 34, target: wood ? null : foes[i % Math.max(1, foes.length)] ?? null, to: wood ? burn : null, wait: 0.12, blast: { r: A.fireRadius, damage: A.fireDamage, knock: 9, source: 'fuego' } })); }
    g.emit('fire', c);
  }

  private useItem(g: Game): void {
    if (g.story?.use()) return;
    if (this.nearTable) { this.rest(this.nearTable, g); return; }
    if (this.potionCd > 0) return;
    if (this.potions <= 0 || this.hp >= this.maxHp) { g.emit('denied', this.center, { text: this.potions <= 0 ? 'Sin pociones' : 'Vida llena' }); return; }
    this.potions--; this.potionCd = C.potion.cooldown;
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * C.potion.heal);
    g.emit('potion', this.center);
  }
  private rest(t: Table, g: Game): void {
    this.hp = Math.max(this.hp, this.maxHp * C.rest.healTo); this.reviveAll(g.story ? 1 : C.rest.healTo);
    this.mana = this.maxMana; if (!g.story) this.potions = C.potion.max;
    this.checkpoint = { pos: { ...this.pos }, yaw: yawOf(t.x - this.pos.x, t.z - this.pos.z), name: t.name };
    g.emit('rest', this.center, { text: t.name, kind: g.story ? 'mesa' : undefined });
    if (!g.story) return;
    // Se sienta en el taburete más cercano, mirando a la mesa.
    const seats = SEATS.map((a) => ({ x: t.x + Math.sin(a + t.yaw) * SEAT_R, z: t.z + Math.cos(a + t.yaw) * SEAT_R })), s = seats.sort((a, b) => dist2(a, this.pos) - dist2(b, this.pos))[0];
    g.settleDown(); this.halt(g); this.resting = t; this.restT = 0; this.pos = { x: s.x, y: g.physics.ground(s.x, this.pos.y + 1, s.z, 4)?.y ?? this.pos.y, z: s.z }; this.yaw = yawOf(t.x - s.x, t.z - s.z);
    g.story.rested(t);
  }
  private updateRest(dt: number, g: Game, f: InputFrame): void {
    this.restT += dt; this.hp = Math.min(this.maxHp, this.hp + C.rest.regen * dt); this.mana = this.maxMana; this.vel = { x: 0, y: 0, z: 0 };
    if (this.restT < 0.5 || !(Math.hypot(f.mx, f.my) > 0.4 || f.pressed.jump || f.pressed.attack || f.pressed.dash || f.pressed.item || f.pressed.special)) return;
    if (f.pressed.special && g.story && g.story.roster.length > 3) { g.story.request = 'team'; return; }
    const p = g.standBy(this.resting!); this.resting = null; this.pos = p; this.safe = { ...p };
  }

  private updateMotion(dt: number, g: Game, inp: KitInput, free: boolean): void {
    const P = C.player;
    if (this.faceYaw !== null) {
      this.yaw = turnTo(this.yaw, this.faceYaw, 34 * dt);
      this.faceT -= dt;
      if (this.faceT <= 0 && !this.kit.atk) this.faceYaw = null;
    }
    if (this.diving) this.swimDeep(dt, g, inp.f, free);
    else if (this.kit.drives()) this.kit.drive(dt, g, inp);
    else if (this.dashT > 0) {
      this.dashT -= dt;
      this.vel.x = Math.sin(this.dashYaw) * this.dashV; this.vel.z = Math.cos(this.dashYaw) * this.dashV;
      this.vel.y = 0;
      if (this.dashT <= 0) {
        // Al acabar el dash con la dirección pulsada se sigue en sprint.
        if (inp.moving && !this.kit.busy()) { this.sprinting = true; this.sprintLost = 0; g.emit('sprint', this.pos); }
        const v = inp.moving ? this.topSpeed : P.runSpeed * 0.4;
        this.vel.x = Math.sin(this.dashYaw) * v; this.vel.z = Math.cos(this.dashYaw) * v;
      }
    } else if (this.swim !== null) this.paddle(dt, g, inp, free);
    else {
      if (this.sprinting) {
        if (!inp.moving && this.onGround) this.sprintLost += dt; else this.sprintLost = 0;
        if (this.sprintLost > C.sprint.keepTime) this.sprinting = false;
      }
      const strafe = !!g.lock && !this.sprinting && this.onGround;
      let mult = this.kit.moveMult() * (this.highT !== null ? 0 : 1) * (strafe && !this.kit.guarding ? 0.85 : 1) * (this.webT > 0 ? 0.45 : 1) * this.footing(g);
      if (!free) mult = 0;
      const tx = this.move.x * this.topSpeed * mult, tz = this.move.z * this.topSpeed * mult;
      const rate = (this.onGround ? P.groundAccel : P.airAccel * (inp.moving ? 1 : 0.45)) * (free ? (this.kit.atk && this.onGround ? 0.35 : 1) : 0.25) * (this.kit.launching && !this.onGround ? 0.3 : 1);
      const dx = tx - this.vel.x, dz = tz - this.vel.z, l = Math.hypot(dx, dz) || 1, st = approach(0, l, rate * dt) / l;
      this.vel.x += dx * st; this.vel.z += dz * st;
      if (free && this.faceYaw === null) {
        if (g.lock && !this.sprinting) this.yaw = turnTo(this.yaw, yawOf(g.lock.pos.x - this.pos.x, g.lock.pos.z - this.pos.z), P.turnRate * dt);
        // En guardia: parado, mira a quien importa. Corriendo, manda la dirección.
        else if (!inp.moving && this.onGround && !this.kit.atk && this.kit.sighting === null && g.focus && !this.sprinting) this.yaw = turnTo(this.yaw, yawOf(g.focus.pos.x - this.pos.x, g.focus.pos.z - this.pos.z), P.turnRate * 0.6 * dt);
        else if (inp.moving && !this.kit.atk) this.yaw = turnTo(this.yaw, yawOf(this.move.x, this.move.z), P.turnRate * (this.onGround ? 1 : 0.7) * dt);
      }
    }
    if (this.dashT <= 0 && this.swim === null && !this.diving) this.vel.y = Math.max(-Math.min(C.physics.maxFall, this.kit.fallCap()), this.vel.y - C.physics.gravity * dt);
    // Planeo: mantener saltar después del doble salto.
    const was = this.gliding; this.gliding = free && this.swim === null && !this.diving && !this.onGround && this.airJumps <= 0 && inp.f.held.jump && this.vel.y < 0 && this.dashT <= 0 && !this.kit.drives() && !this.kit.atk && (this.kit.glides || this.amulets.has('viento'));
    if (this.gliding) { this.vel.y = Math.max(this.vel.y, -C.amulets.glideFall); this.fallTop = this.pos.y; if (!was) g.emit('glide', this.center); }
    this.fallTop = Math.max(this.fallTop, this.pos.y);
    const wasGround = this.onGround, vy = this.vel.y, impact = this.integrate(dt, g.physics); if (this.diving) { this.onGround = false; return; } this.stand(dt, g); if (this.diving) return; const slope = this.onGround && this.tread === null && this.swim === null ? g.physics.steep(this.pos, this.radius) : null;
    if (slope) {
      // Pared: resbala hacia abajo y no recupera saltos, así que no se escala a brincos.
      const into = Math.min(0, this.vel.x * slope.x + this.vel.z * slope.z); this.onGround = false; this.wall = slope; this.vel.x += slope.x * (2.4 - into); this.vel.z += slope.z * (2.4 - into); this.vel.y = Math.max(-Math.min(18, this.kit.fallCap()), Math.min(vy, -6));
    }
    if (this.onGround) {
      const fall = this.fallTop - this.pos.y; this.refreshAir(); this.jumping = false;
      if (this.amulets.has('tierra') && fall > C.amulets.earthFall && !wasGround) { const A = C.amulets; g.areaDamage(this.pos, A.earthRadius, A.earthDamage + Math.min(20, fall), 13, 'tierra', 8); g.emit('quake', this.pos, { r: A.earthRadius }); g.hitstop = Math.max(g.hitstop, 0.05); }
      if (impact > 4) { this.landT = 0.22; this.landPower = clamp(impact / 32, 0.15, 1); g.emit('land', this.pos, { a: this.landPower }); }
    } else if (wasGround && this.vel.y <= 0) this.coyote = C.player.coyoteTime;
    // Amuleto de lodo: el dash a ras de suelo va dejando charcos.
    if (this.amulets.has('lodo') && this.dashT > 0 && this.pos.y - g.level.height(this.pos.x, this.pos.z) < 0.5) { this.mudAt -= this.dashV * dt; if (this.mudAt <= 0) { const A = C.amulets; this.mudAt = A.mudEvery; g.zones.push(new Zone('lodo', { ...this.pos, y: this.pos.y + 0.03 }, A.mudRadius, A.mudTime, A.mudDps)); } }
    this.kit.afterMove(g);
    if (this.onGround && !this.kit.riding && this.speed > 1) {
      const before = Math.floor(this.runPhase / Math.PI);
      this.runPhase += (this.speed * dt) / (this.sprinting ? 0.95 : 0.78);
      if (Math.floor(this.runPhase / Math.PI) !== before) g.emit('step', this.pos, { a: this.sprinting ? 1 : 0.6 });
    }
  }

  /** Barro y agua por las rodillas: frenan a quien va a pie. */
  private footing(g: Game): number {
    if (!this.onGround || this.tread !== null || this.pos.y - g.level.height(this.pos.x, this.pos.z) > 0.3) return 1; const lodo = this.amulets.has('lodo'), m = lodo ? 0 : g.level.mud(this.pos.x, this.pos.z), w = g.level.water(this.pos.x, this.pos.z) - this.pos.y;
    if (m > 0.5) g.story?.tip('barro'); return (1 - 0.5 * m) * (w > 0.3 && !lodo ? 0.82 : 1) * (1 + C.slick.run * g.level.slick(this.pos.x, this.pos.z));
  }
  /** Vida que se va sin golpe ni retroceso. */
  sip(v: number, g: Game): void { if (!this.dead && this.shieldT <= 0) this.damage(v, g); }
  private updateMana(dt: number, g: Game, f: InputFrame, moving: boolean): void {
    const M = C.magic;
    const acting = moving || !this.onGround || this.swim !== null || this.diving || this.hurtT > 0 || this.kit.busy() || Object.keys(f.pressed).length > 0 || this.magicT !== null || this.highT !== null || this.speed > 0.8;
    this.stillT = acting ? 0 : this.stillT + dt;
    const cap = this.maxHp * M.meditateHpCap;
    const needs = this.mana < this.maxMana || this.hp < cap;
    const can = this.stillT > M.meditateDelay && !g.inDanger() && this.drainT <= 0 && !g.story?.busy && this.hp > this.maxHp * M.meditateMinHp;
    if (can && needs && !this.meditating) { this.meditating = true; g.emit('meditate', this.center); }
    if (this.meditating && (!can || !needs)) { this.meditating = false; if (!needs) g.emit('recovered', this.center, { text: '¡Recuperado!' }); }
    if (this.drainT <= 0) this.gainMana((this.meditating ? M.meditateMana : this.stillT > M.stillDelay ? M.regenStill : M.regenBase) * CHARS[this.who].regen * dt);
    if (this.meditating && this.hp < cap) this.hp = Math.min(cap, this.hp + M.meditateHp * dt);
  }

  private updateGroundState(dt: number, g: Game): void {
    if (this.amulets.has('magma')) this.cool(g); const hz = hazardAt(g.level, this.pos, 0, true);
    if (hz || this.pos.y < -30) {
      this.damage(hz ? C.hazards[hz.kind] : 10, g);
      g.emit('hazard', this.pos, { kind: hz?.kind });
      this.kit.cancel(g); this.kit.stopRide(); this.sprinting = false; this.dashT = 0;
      if (!this.dead) { this.pos = { ...this.safe }; this.vel = { x: 0, y: 0, z: 0 }; this.invulnT = this.mercyT = C.player.invulnTime; g.emit('respawn', this.center); g.snapCamera = true; }
      return;
    }
    this.safeT = this.onGround ? this.safeT + dt : 0;
    // Solo cuenta como seguro el suelo firme alejado de los peligros.
    if (this.safeT > 0.25 && !hazardNear(g.level, this.pos, 1.2)) this.safe = { ...this.pos };
  }

  /** Amuleto de magma: la lava cuaja justo donde se va a pisar. */
  private cool(g: Game): void {
    const B = C.basalt, k = 0.07, x = this.pos.x + this.vel.x * k, z = this.pos.z + this.vel.z * k, y = g.level.lava(x, z); if (y < -90 || this.pos.y > y + 2.4 || this.pos.y < y - 0.6 || this.vel.y > 2 || g.level.height(x, z) > y - 0.05) { if (this.onGround && y < -90) this.slab = null; return; }
    if (this.speed < 1.5 && this.pos.y < y + 0.9) return; // parado no cuaja nada nuevo
    if (this.slab && dist2(this.slab, { x, z }) < B.gap && g.floes.some((f) => !f.dead && f.hot && f.t < B.time * 0.6 && dist2(f.pos, { x, z }) < B.gap)) return; const at = { x, y, z }; this.slab = at; g.floes.push(new Floe(g, at, true)); g.emit('basalt', { ...at, y: y + 0.3 }); g.story?.tip('basalto');
  }
  private damage(v: number, g: Game): void {
    // En un duelo amistoso nadie cae: se para en el último toque.
    if (v >= this.hp && g.arenas.yield(g)) { this.hp = Math.max(1, this.hp); return; }
    if (C.debug.godMode) return;
    if (v <= 0) return;
    this.hp -= v;
    if (this.hp > 0) return;
    this.hp = 0; this.captured = null; g.emit('ko', this.center, { kind: this.who });
    // Si queda alguien en pie, entra al momento; si no, cae el equipo.
    this.ko.add(this.who); const n = this.team.length, i = this.team.indexOf(this.who);
    for (let k = 1; k < n; k++) { const id = this.team[(i + k) % n]; if (this.ko.has(id)) continue; g.emit('relay', this.center, { text: `¡${CHARS[id].name} al relevo!` }); this.enter(id, g); this.invulnT = this.mercyT = 1.5; return; }
    this.dead = true; this.deadT = 0; g.setLock(null);
  }

  hurt(dmg: number, from: V3, g: Game, o: { projectile?: boolean; /** Quema: el amuleto de magma lo rebaja. */ fire?: boolean; attacker?: Enemy; /** Quién lo ha lanzado. */ shooter?: Enemy } = {}): HurtResult {
    if (this.dead || this.cart || this.dashT > 0 || this.kit.invulnerable() || o.attacker && (this.kit.ethereal || o.attacker.charmT > 0)) return 'ignored';
    dmg = Math.max(1, Math.round(dmg * ((o.attacker ?? o.shooter)?.cursed ? C.gaze.hit : 1) * this.kit.takenMult() * (o.fire && this.amulets.has('magma') ? 0.5 : 1)));
    const dx = this.pos.x - from.x, dz = this.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
    const shoved = (v: number) => { if (o.attacker) { o.attacker.vel.x -= dx / d * v; o.attacker.vel.z -= dz / d * v; } };
    if (this.shieldT > 0) { shoved(10); g.emit('block', from); if (this.amulets.has('espinas')) this.bristle(g, o.attacker ?? o.shooter); return 'blocked'; }
    if (this.kit.blocks(from)) { this.kit.onBlock(g, from, o.attacker ?? o.shooter); shoved(9); this.vel.x += dx / d * 3; this.vel.z += dz / d * 3; return 'blocked'; }
    if (this.invulnT > 0 || C.debug.godMode) return 'ignored';
    this.kit.cancel(g); this.highT = null; this.magicT = null; this.sprinting = false;
    this.hurtT = 0.28; this.invulnT = this.mercyT = C.player.invulnTime;
    this.vel.x = dx / d * C.player.hurtKnockback; this.vel.z = dz / d * C.player.hurtKnockback; this.vel.y = this.diving ? 0 : 9; this.onGround = false; this.jumping = false;
    g.hitstop = Math.max(g.hitstop, 0.06);
    g.emit('hurt', this.center, { a: dmg }); g.seeds.hit(g);
    this.damage(dmg, g);
    return 'hit';
  }

  private thornCd = 0;
  /** Amuleto de espinas: el escudo devuelve el golpe y brotan zarzas aliadas. */
  bristle(g: Game, who?: Enemy): void {
    const T = C.thorns; if (g.time < this.thornCd) return; this.thornCd = g.time + T.cooldown; const f = g.physics.ground(this.pos.x, this.pos.y + 0.6, this.pos.z, 4);
    if (who && !who.dead) { const d = dist2(who.pos, this.pos) || 1; who.takeDamage(T.damage, { x: (who.pos.x - this.pos.x) / d, z: (who.pos.z - this.pos.z) / d }, 8, g, { source: 'espinas' }); } if (f) { g.zones.push(new Zone('espinos', { x: this.pos.x, y: f.y + 0.03, z: this.pos.z }, T.radius, T.time, T.dps)); g.emit('spikes', { x: this.pos.x, y: f.y, z: this.pos.z }, { r: T.radius, kind: 'aliadas' }); }
  }
  private updateDead(dt: number, g: Game): void {
    this.deadT += dt;
    this.vel.x *= Math.exp(-4 * dt); this.vel.z *= Math.exp(-4 * dt);
    if (this.diving) this.vel.y = 1.4; else if (this.swim !== null) this.vel.y = (this.swim - 0.25 - this.pos.y) * 4; // flota
    else this.vel.y = Math.max(-C.physics.maxFall, this.vel.y - C.physics.gravity * dt);
    this.integrate(dt, g.physics);
    if (this.deadT > 1.8) this.respawn(g);
  }
  respawn(g: Game): void {
    this.dead = false; this.swim = null; this.diving = false; this.tread = null; this.reviveAll(0.5); this.hp = Math.max(1, this.maxHp * 0.5); this.entryT = 0; this.mana = Math.max(this.mana, 5);
    this.pos = { ...this.checkpoint.pos }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = this.checkpoint.yaw; this.safe = { ...this.pos };
    this.kit.cancel(g); this.kit.stopRide(); this.kit.thrown = null; this.sprinting = false; this.fallTop = this.pos.y; this.invulnT = this.mercyT = 1.5; this.dashT = 0; this.hurtT = 0; this.webT = 0; this.resting = null; this.faceYaw = null;
    g.setLock(null); g.snapCamera = true;
    g.emit('respawn', this.center);
  }
}
