import { CONFIG as C } from '../../data/config.ts';
import type { InputFrame } from '../../core/input.ts';
import type { V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Enemy } from '../enemies/enemy.ts';
import type { Player } from '../player.ts';
import type { Prop } from '../props.ts';
import type { Ride } from './ride.ts';

export interface KitInput { f: InputFrame; move: { x: number; z: number }; moving: boolean; locked: boolean }
export type AttackType = 'slash1' | 'slash2' | 'spin' | 'up' | 'pogo' | 'charged' | 'cast1' | 'cast2' | 'cast3' | 'burst' | 'gust' | 'whip1' | 'whip2' | 'whip3' | 'lasso' | 'toss' | 'drop' | 'flask1' | 'flask2' | 'flask3' | 'flaskBig' | 'cloud' | 'brush1' | 'brush2' | 'brush3' | 'brushUp' | 'brushDown' | 'bucket' | 'jab' | 'smash' | 'blades' | 'spike' | 'orb' | 'cut' | 'back' | 'poke' | 'thrust' | 'riposte' | 'rise' | 'plunge' | 'claw1' | 'claw2' | 'claw3' | 'clawUp' | 'clawDown' | 'sab1' | 'sab2' | 'lunge' | 'cross' | 'sabUp' | 'sabDown' | 'shot' | 'shotDown' | 'cannon' | 'draw' | 'key1' | 'key2' | 'key3' | 'keyUp' | 'needle' | 'timeStrike' | 'silk1' | 'silk2' | 'silk3' | 'silkUp' | 'anchor' | 'loom';
export interface Attack { type: AttackType; t: number; dur: number; hit: Set<Enemy>; parried: Set<Enemy>; props: Set<Prop>; done: boolean }
export interface ThrownShield { pos: V3; dir: V3; seg: number; bounces: number; t: number; back: boolean; target: Enemy | null; hit: Set<Enemy>; last: Enemy | null }
/** Gancho del Artificiero. `pos` es la punta. */
export interface Hook { phase: 'out' | 'back' | 'pull' | 'assault' | 'zip' | 'swing' | 'hang'; pos: V3; to: V3; enemy: Enemy | null; anchor: boolean; len: number; t: number; normal: { x: number; z: number } | null }
export interface FairyPal { role: 'cura' | 'ataca'; pos: V3; cd: number; t: number; glow: number }

/** Lo propio de cada personaje. El Player hace lo común (correr, saltar, dash, magia…) y delega aquí el resto. */
export class Kit {
  readonly p: Player;
  atk: Attack | null = null;
  combo = 0; comboT = 0; buffer = 0;
  /** Carga del ataque (s desde que se mantiene atacar). */
  charge = 0; charging = false; charged = false;
  protected tech = false;
  // Estados propios de cada uno; aquí para que el resto del juego los consulte sin saber quién es.
  guarding = false; guardT = 0; blockFlash = 0;
  thrown: ThrownShield | null = null;
  /** Monturas del dash a tope: escudo, cohete, levitación, ola y patinaje de slime. */
  skate: Ride | null = null; rocket: Ride | null = null; hover: Ride | null = null; surf: Ride | null = null; slip: Ride | null = null;
  get riding(): Ride | null { return this.skate ?? this.rocket ?? this.hover ?? this.surf ?? this.slip; }
  /** Apuntando el gancho a mano (s que lleva) o null. */
  sighting: number | null = null;
  /** Tope de caída mientras se apunta en el aire. */
  fallCap(): number { return Infinity; }
  hook: Hook | null = null;
  fairies: { list: FairyPal[]; life: number } | null = null;
  trail: { n: number; spin: number; next: number } | null = null;
  flip = 0;
  /** Alquimista: piel transmutada y tiempo que lleva bebiendo. */
  skin: { kind: 'piedra' | 'etereo'; t: number } | null = null; drink: number | null = null;
  constructor(p: Player) { this.p = p; }

  update(_dt: number, _g: Game, _in: KitInput): void {}
  /** Corre siempre: también aturdido y en el banquillo (objetos en vuelo, enfriamientos…). */
  tick(_dt: number, _g: Game): void {}
  cancel(_g: Game): void { this.atk = null; this.charge = 0; this.charging = this.charged = false; this.buffer = 0; }
  stopRide(): void {}
  swapOut(g: Game): void { this.cancel(g); this.stopRide(); this.flip = 0; }
  /** Entrada heroica, en el momento del impacto. */
  enter(_g: Game): void {}
  moveMult(): number { return this.charging ? 0.55 : 1; }
  /** El kit fija la velocidad (patineta, gancho…). */
  drives(): boolean { return false; }
  drive(_dt: number, _g: Game, _in: KitInput): void {}
  afterMove(_g: Game): void {}
  /** Salto pedido mientras el kit manda (soltarse del gancho). true: ya está hecho. */
  onJump(_g: Game): boolean { return false; }
  /** Recién lanzado por los aires: conserva la inercia. */
  get launching(): boolean { return false; }
  /** Planea sin necesidad de amuleto. */
  glides = false;
  /** Las telarañas no lo enredan. */
  get webproof(): boolean { return false; }
  invulnerable(): boolean { return false; }
  /** Los golpes cuerpo a cuerpo lo atraviesan. */
  get ethereal(): boolean { return false; }
  /** Cuerpo blando: cabe por las rendijas. */
  get soft(): boolean { return false; }
  /** Lleva corriente: abre las puertas galvánicas. */
  get live(): boolean { return false; }
  takenMult(): number { return 1; }
  dmgMult(): number { return 1; }
  blocks(_from: V3): boolean { return false; }
  /** Embiste con la punta: abre las cerraduras de espino. */
  get piercing(): boolean { return false; }
  onBlock(_g: Game, _from: V3, _who?: Enemy): void {}
  superDash(_g: Game, _yaw: number): boolean { return false; }
  busy(): boolean { return !!this.atk || this.charging; }

  protected begin(type: AttackType, dur: number): void { this.atk = { type, t: 0, dur, hit: new Set(), parried: new Set(), props: new Set(), done: false }; this.p.webT = Math.max(0, this.p.webT - 0.45); this.p.stillT = 0; }
  /** Botón de atacar: combo, técnica con enfoque (suelo o aire) y carga al mantener. */
  protected basic(dt: number, g: Game, inp: KitInput, o: { attack(step: number): void; ground(): void; air(): void; release(): void; delay: number; time: number; window: number; color: string }): void {
    const { f } = inp, p = this.p;
    this.buffer -= dt; this.comboT -= dt; if (this.comboT <= 0 && !this.atk) this.combo = 0;
    if (f.pressed.attack) { this.buffer = C.sword.buffer; this.tech = f.held.focus; this.charge = 0; }
    if (this.buffer > 0 && (!this.atk || this.atk.t > this.atk.dur * 0.86)) {
      this.buffer = 0;
      if (!this.tech) { const s = this.combo++ % 3; o.attack(s); this.comboT = (this.atk?.dur ?? 0) + o.window; } else if (p.onGround) o.ground(); else o.air();
    }
    if (f.held.attack && !this.tech) {
      this.charge += dt;
      if (!this.atk && this.charge > o.delay) { this.charging = true; p.endSprint(); if (!this.charged && this.charge > o.delay + o.time) { this.charged = true; g.emit('chargeReady', p.center, { color: o.color }); } }
    } else { if (this.charged) o.release(); this.charge = 0; this.charging = this.charged = false; }
    if (this.atk) { this.atk.t += dt; if (this.atk.t >= this.atk.dur) this.atk = null; }
  }
}
