import type { InputFrame } from '../../core/input.ts';
import type { V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { Player } from '../player.ts';

export interface KitInput { f: InputFrame; move: { x: number; z: number }; moving: boolean; locked: boolean }

/** Lo propio de cada personaje. El Player hace lo común (correr, saltar, dash, magia…) y delega aquí el resto. */
export class Kit {
  readonly p: Player;
  constructor(p: Player) { this.p = p; }
  update(_dt: number, _g: Game, _in: KitInput): void {}
  /** Corre siempre, también aturdido (objetos en vuelo…). */
  tick(_dt: number, _g: Game): void {}
  cancel(_g: Game): void {}
  moveMult(): number { return 1; }
  /** El kit fija la velocidad horizontal (patineta…). */
  drives(): boolean { return false; }
  drive(_dt: number, _g: Game, _in: KitInput): void {}
  afterMove(_g: Game): void {}
  invulnerable(): boolean { return false; }
  blocks(_from: V3): boolean { return false; }
  onBlock(_g: Game, _from: V3): void {}
  superDash(_g: Game, _yaw: number): boolean { return false; }
  busy(): boolean { return false; }
}
