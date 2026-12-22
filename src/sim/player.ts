import { CONFIG as C } from '../data/config.ts';
import type { InputFrame } from '../core/input.ts';
import { approach, clamp, dist2, turnTo, yawOf, type V3 } from '../core/math.ts';
import { Actor } from './actor.ts';
import type { Game } from './game.ts';
import { hazardAt, hazardNear, type Table } from './level.ts';
import type { Enemy } from './enemies/enemy.ts';
import { Projectile } from './projectile.ts';
import type { KitInput } from './kits/kit.ts';
import { Swordsman } from './kits/swordsman.ts';

export type HurtResult = 'ignored' | 'blocked' | 'hit';

/** Movimiento, magia, daño y estados comunes a todos los personajes. */
export class Player extends Actor {
  kit = new Swordsman(this);
  maxHp = C.player.maxHp;
  maxMana = C.magic.maxMana;
  /** Amuleto de agua: la magia cargada es de agua. */
  water = false;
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
  dashT = 0; dashCd = 0; private dashYaw = 0;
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
  endSprint(): void { this.sprinting = false; }
  setSafe(): void { this.safe = { ...this.pos }; }
  /** Se detiene del todo (escenas, viajes). */
  halt(g: Game): void { this.kit.cancel(g); this.kit.skate = null; this.endSprint(); this.dashT = 0; this.highT = null; this.magicT = null; this.resting = null; this.vel.x = this.vel.z = 0; }
  get topSpeed(): number { return C.player.runSpeed * (this.sprinting ? C.sprint.speedMult : 1); }

  update(dt: number, g: Game, f: InputFrame, camYaw: number): void {
    for (const k of ['webT', 'drainT', 'invulnT', 'mercyT', 'hurtT', 'dashCd', 'boltCd', 'castT', 'shieldT', 'potionCd', 'landT', 'coyote', 'jumpBuf'] as const) this[k] = Math.max(0, this[k] - dt);
    this.kit.tick(dt, g);
    if (this.dead) { this.updateDead(dt, g); return; }

    if (this.resting) { this.updateRest(dt, g, f); return; }
    // Palanca → mundo, según la cámara.
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    this.move = { x: s * f.my - c * f.mx, z: c * f.my + s * f.mx };
    const moving = Math.hypot(f.mx, f.my) > 0.15;
    if (!moving) this.move = { x: 0, z: 0 };
    this.nearTable = g.level.tables.find((t) => dist2(t, this.pos) < 2.6 && Math.abs(t.y - this.pos.y) < 1.5) ?? null;

    this.updateFocus(dt, g, f);
    const free = this.hurtT <= 0;
    const inp: KitInput = { f, move: this.move, moving, locked: !!g.lock };
    if (free) {
      this.updateJump(dt, g, f);
      this.updateDash(g, f, moving);
      this.kit.update(dt, g, inp);
      this.updateMagic(dt, g, f);
      if (f.pressed.item) this.useItem(g);
    }
    this.updateMotion(dt, g, inp, free);
    this.updateMana(dt, g, f, moving);
    this.updateGroundState(dt, g);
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
    if (f.pressed.jump) {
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
    if (!f.pressed.dash || this.dashCd > 0 || this.kit.drives()) return;
    if (!this.onGround && this.airDashes <= 0) return;
    const yaw = moving ? yawOf(this.move.x, this.move.z) : this.yaw;
    if (this.sprinting && this.onGround && this.speed >= C.player.runSpeed * C.sprint.speedMult * 0.9 && this.kit.superDash(g, yaw)) { this.dashCd = C.dash.cooldown; return; }
    if (!this.onGround) this.airDashes--;
    this.kit.cancel(g); this.highT = null; this.magicT = null;
    this.dashT = C.dash.duration; this.dashCd = C.dash.cooldown + C.dash.duration; this.dashYaw = yaw;
    this.yaw = yaw; this.faceYaw = null; this.vel.y = 0;
    g.emit('dash', this.center);
  }

  private updateMagic(dt: number, g: Game, f: InputFrame): void {
    const M = C.magic;
    if (f.pressed.special && f.held.focus && this.spend(M.explosionCost, g)) {
      this.castT = 0.35; this.webT = 0;
      g.areaDamage(this.center, M.explosionRadius, M.explosionDamage, 16, 'explosion');
      for (const pr of g.projectiles) if (pr.owner === 'enemy' && Math.hypot(pr.pos.x - this.pos.x, pr.pos.z - this.pos.z) < M.explosionRadius) pr.dead = true;
      g.hitstop = Math.max(g.hitstop, 0.05);
      g.emit('explosion', this.center, { r: M.explosionRadius });
    }
    if (f.pressed.magic) {
      if (f.held.focus) {
        if (this.spend(M.shieldCost, g)) { this.shieldT = M.shieldDuration; this.castT = 0.3; g.emit('magicShield', this.center); }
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
    this.hp = Math.max(this.hp, this.maxHp * C.rest.healTo);
    this.mana = this.maxMana; if (!g.story) this.potions = C.potion.max;
    this.checkpoint = { pos: { ...this.pos }, yaw: yawOf(t.x - this.pos.x, t.z - this.pos.z), name: t.name };
    g.emit('rest', this.center, { text: t.name, kind: g.story ? 'mesa' : undefined });
    if (!g.story) return;
    // Se sienta en el taburete más cercano, mirando a la mesa.
    const seats = [0.6, 2.7].map((a) => ({ x: t.x + Math.sin(a + t.yaw) * 1.15, z: t.z + Math.cos(a + t.yaw) * 1.15 })), s = seats.sort((a, b) => dist2(a, this.pos) - dist2(b, this.pos))[0];
    this.halt(g); this.resting = t; this.restT = 0; this.pos = { x: s.x, y: g.physics.ground(s.x, this.pos.y + 1, s.z, 4)?.y ?? this.pos.y, z: s.z }; this.yaw = yawOf(t.x - s.x, t.z - s.z);
    g.story.rested(t);
  }
  private updateRest(dt: number, g: Game, f: InputFrame): void {
    this.restT += dt; this.hp = Math.min(this.maxHp, this.hp + C.rest.regen * dt); this.mana = this.maxMana; this.vel = { x: 0, y: 0, z: 0 };
    if (this.restT < 0.5 || !(Math.hypot(f.mx, f.my) > 0.4 || f.pressed.jump || f.pressed.attack || f.pressed.dash || f.pressed.item || f.pressed.special)) return;
    const p = g.standBy(this.resting!); this.resting = null; this.pos = p; this.safe = { ...p };
  }

  private updateMotion(dt: number, g: Game, inp: KitInput, free: boolean): void {
    const P = C.player;
    if (this.faceYaw !== null) {
      this.yaw = turnTo(this.yaw, this.faceYaw, 34 * dt);
      this.faceT -= dt;
      if (this.faceT <= 0 && !this.kit.atk) this.faceYaw = null;
    }
    if (this.kit.drives()) this.kit.drive(dt, g, inp);
    else if (this.dashT > 0) {
      this.dashT -= dt;
      this.vel.x = Math.sin(this.dashYaw) * C.dash.speed; this.vel.z = Math.cos(this.dashYaw) * C.dash.speed;
      this.vel.y = 0;
      if (this.dashT <= 0) {
        // Al acabar el dash con la dirección pulsada se sigue en sprint.
        if (inp.moving && !this.kit.busy()) { this.sprinting = true; this.sprintLost = 0; g.emit('sprint', this.pos); }
        const v = inp.moving ? this.topSpeed : P.runSpeed * 0.4;
        this.vel.x = Math.sin(this.dashYaw) * v; this.vel.z = Math.cos(this.dashYaw) * v;
      }
    } else {
      if (this.sprinting) {
        if (!inp.moving && this.onGround) this.sprintLost += dt; else this.sprintLost = 0;
        if (this.sprintLost > C.sprint.keepTime) this.sprinting = false;
      }
      const strafe = !!g.lock && !this.sprinting && this.onGround;
      let mult = this.kit.moveMult() * (this.highT !== null ? 0 : 1) * (strafe && !this.kit.guarding ? 0.85 : 1) * (this.webT > 0 ? 0.45 : 1);
      if (!free) mult = 0;
      const tx = this.move.x * this.topSpeed * mult, tz = this.move.z * this.topSpeed * mult;
      const rate = (this.onGround ? P.groundAccel : P.airAccel * (inp.moving ? 1 : 0.45)) * (free ? (this.kit.atk && this.onGround ? 0.35 : 1) : 0.25);
      const dx = tx - this.vel.x, dz = tz - this.vel.z, l = Math.hypot(dx, dz) || 1, st = approach(0, l, rate * dt) / l;
      this.vel.x += dx * st; this.vel.z += dz * st;
      if (free && this.faceYaw === null) {
        if (g.lock && !this.sprinting) this.yaw = turnTo(this.yaw, yawOf(g.lock.pos.x - this.pos.x, g.lock.pos.z - this.pos.z), P.turnRate * dt);
        else if (inp.moving && !this.kit.atk) this.yaw = turnTo(this.yaw, yawOf(this.move.x, this.move.z), P.turnRate * (this.onGround ? 1 : 0.7) * dt);
      }
    }
    if (this.dashT <= 0) this.vel.y = Math.max(-C.physics.maxFall, this.vel.y - C.physics.gravity * dt);
    const wasGround = this.onGround, impact = this.integrate(dt, g.physics);
    if (this.onGround) {
      this.airJumps = P.maxAirJumps; this.airDashes = C.dash.airDashes; this.jumping = false;
      if (impact > 4) { this.landT = 0.22; this.landPower = clamp(impact / 32, 0.15, 1); g.emit('land', this.pos, { a: this.landPower }); }
    } else if (wasGround && this.vel.y <= 0) this.coyote = C.player.coyoteTime;
    this.kit.afterMove(g);
    if (this.onGround && !this.kit.skate && this.speed > 1) {
      const before = Math.floor(this.runPhase / Math.PI);
      this.runPhase += (this.speed * dt) / (this.sprinting ? 0.95 : 0.78);
      if (Math.floor(this.runPhase / Math.PI) !== before) g.emit('step', this.pos, { a: this.sprinting ? 1 : 0.6 });
    }
  }

  private updateMana(dt: number, g: Game, f: InputFrame, moving: boolean): void {
    const M = C.magic;
    const acting = moving || !this.onGround || this.hurtT > 0 || this.kit.busy() || Object.keys(f.pressed).length > 0 || this.magicT !== null || this.highT !== null || this.speed > 0.8;
    this.stillT = acting ? 0 : this.stillT + dt;
    const cap = this.maxHp * M.meditateHpCap;
    const needs = this.mana < this.maxMana || this.hp < cap;
    const can = this.stillT > M.meditateDelay && !g.inDanger() && this.drainT <= 0 && !g.story?.busy && this.hp > this.maxHp * M.meditateMinHp;
    if (can && needs && !this.meditating) { this.meditating = true; g.emit('meditate', this.center); }
    if (this.meditating && (!can || !needs)) { this.meditating = false; if (!needs) g.emit('recovered', this.center, { text: '¡Recuperado!' }); }
    if (this.drainT <= 0) this.gainMana((this.meditating ? M.meditateMana : this.stillT > M.stillDelay ? M.regenStill : M.regenBase) * dt);
    if (this.meditating && this.hp < cap) this.hp = Math.min(cap, this.hp + M.meditateHp * dt);
  }

  private updateGroundState(dt: number, g: Game): void {
    const hz = hazardAt(g.level, this.pos);
    if (hz || this.pos.y < -30) {
      this.damage(hz ? C.hazards[hz.kind] : 10, g);
      g.emit(hz?.kind === 'water' ? 'splash' : 'hazard', this.pos, { kind: hz?.kind });
      this.kit.cancel(g); this.kit.skate = null; this.sprinting = false; this.dashT = 0;
      if (!this.dead) { this.pos = { ...this.safe }; this.vel = { x: 0, y: 0, z: 0 }; this.invulnT = this.mercyT = C.player.invulnTime; g.emit('respawn', this.center); g.snapCamera = true; }
      return;
    }
    this.safeT = this.onGround ? this.safeT + dt : 0;
    // Solo cuenta como seguro el suelo firme alejado de los peligros.
    if (this.safeT > 0.25 && !hazardNear(g.level, this.pos, 1.2)) this.safe = { ...this.pos };
  }

  private damage(v: number, g: Game): void {
    if (C.debug.godMode) return;
    if (v <= 0) return;
    this.hp -= v;
    if (this.hp > 0) return;
    this.hp = 0; this.dead = true; this.deadT = 0; g.setLock(null);
    g.emit('ko', this.center);
  }

  hurt(dmg: number, from: V3, g: Game, o: { projectile?: boolean; attacker?: Enemy } = {}): HurtResult {
    if (this.dead || this.dashT > 0 || this.kit.invulnerable()) return 'ignored';
    const dx = this.pos.x - from.x, dz = this.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
    const shoved = (v: number) => { if (o.attacker) { o.attacker.vel.x -= dx / d * v; o.attacker.vel.z -= dz / d * v; } };
    if (this.shieldT > 0) { shoved(10); g.emit('block', from); return 'blocked'; }
    if (this.kit.blocks(from)) { this.kit.onBlock(g, from); shoved(9); this.vel.x += dx / d * 3; this.vel.z += dz / d * 3; return 'blocked'; }
    if (this.invulnT > 0 || C.debug.godMode) return 'ignored';
    this.kit.cancel(g); this.highT = null; this.magicT = null; this.sprinting = false;
    this.hurtT = 0.28; this.invulnT = this.mercyT = C.player.invulnTime;
    this.vel.x = dx / d * C.player.hurtKnockback; this.vel.z = dz / d * C.player.hurtKnockback; this.vel.y = 9; this.onGround = false; this.jumping = false;
    g.hitstop = Math.max(g.hitstop, 0.06);
    g.emit('hurt', this.center, { a: dmg });
    this.damage(dmg, g);
    return 'hit';
  }

  private updateDead(dt: number, g: Game): void {
    this.deadT += dt;
    this.vel.x *= Math.exp(-4 * dt); this.vel.z *= Math.exp(-4 * dt);
    this.vel.y = Math.max(-C.physics.maxFall, this.vel.y - C.physics.gravity * dt);
    this.integrate(dt, g.physics);
    if (this.deadT > 1.8) this.respawn(g);
  }
  respawn(g: Game): void {
    this.dead = false; this.hp = Math.max(1, this.maxHp * 0.5); this.mana = Math.max(this.mana, 5);
    this.pos = { ...this.checkpoint.pos }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = this.checkpoint.yaw; this.safe = { ...this.pos };
    this.kit.cancel(g); this.kit.skate = null; this.kit.thrown = null; this.sprinting = false; this.invulnT = this.mercyT = 1.5; this.dashT = 0; this.hurtT = 0; this.webT = 0; this.resting = null; this.faceYaw = null;
    g.setLock(null); g.snapCamera = true;
    g.emit('respawn', this.center);
  }
}
