import { FakeInput } from '../src/core/input.ts';
import { CONFIG, DEFAULTS } from '../src/data/config.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { initPhysics } from '../src/sim/physics.ts';
import type { Action } from '../src/core/controls.ts';
import type { EventType, GameEvent } from '../src/sim/events.ts';

await initPhysics();

/** Partida de prueba: sin enemigos salvo que se pidan, y velocidad 1 para medir en segundos. */
export class Bench {
  g: Game; inp = new FakeInput(); log: GameEvent[] = []; cam = 0;
  constructor(o: { enemies?: boolean; at?: [number, number]; seed?: number } = {}) {
    Object.assign(CONFIG, structuredClone(DEFAULTS));
    CONFIG.general.speed = 1;
    this.g = new Game({ enemies: o.enemies ?? false, seed: o.seed });
    if (o.at) this.put(o.at[0], o.at[1]);
    this.run(0.2);
    this.log = [];
  }
  get p() { return this.g.player; }
  put(x: number, z: number, y?: number) { this.p.pos = { x, y: y ?? this.g.level.height(x, z) + 0.05, z }; this.p.vel = { x: 0, y: 0, z: 0 }; }
  run(s: number, each?: () => void) {
    for (let i = 0; i < Math.round(s / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.log.push(...this.g.takeEvents()); each?.(); }
    return this;
  }
  until(ok: () => boolean, max = 5) { let t = 0; while (!ok() && t < max) { this.run(STEP); t += STEP; } return t; }
  tap(a: Action, wait = 0) { this.inp.tap(a); return this.run(Math.max(STEP, wait)); }
  hold(a: Action, s: number) { this.inp.hold(a); this.run(s); this.inp.hold(a, false); return this.run(STEP); }
  /** Pulsa `a` con la tecla de enfoque mantenida. */
  tech(a: Action, wait = 0) { this.inp.hold('focus'); this.run(STEP); this.inp.tap(a); this.run(STEP); this.inp.hold('focus', false); return this.run(wait); }
  count(t: EventType) { return this.log.filter((e) => e.type === t).length; }
}
