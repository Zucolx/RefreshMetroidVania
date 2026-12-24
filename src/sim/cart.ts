// La vagoneta de la mina: corre sola por la vía del cráter. Se salta sobre los
// tramos sin raíl y se golpean los faroles que cuelgan a los lados. Funciona en
// los dos sentidos; si se cae, vuelve a la estación de la que salió.
import { GAPS, LAMPS, RAIL, railAt } from '../data/forge.ts';
import { CONFIG as C } from '../data/config.ts';
import type { InputFrame } from '../core/input.ts';
import { approach, clamp, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';

/** Dónde cuelga cada farol. */
export const lampAt = (i: number): V3 => { const [s, side] = LAMPS[i], r = railAt(s); return { x: r.p.x + Math.cos(r.yaw) * side * 2.3, y: r.p.y + 2.1, z: r.p.z - Math.sin(r.yaw) * side * 2.3 }; };
export class Cart {
  /** 1: desde la boca; -1: de vuelta. */ readonly dir: 1 | -1; /** Metros recorridos y velocidad. */ s = 0; v = C.cart.start; /** Altura del salto. */ y = 0; private vy = 0; t = 0;
  /** Faroles golpeados en este viaje. */ lamps = new Set<number>(); /** Último golpe (s) y a qué lado. */ swing = 0; side: 1 | -1 = 1; /** Cayendo al vacío (s). */ fall: number | null = null; private clack = 0;
  constructor(dir: 1 | -1) { this.dir = dir; }
  /** Metro de la vía en el que está. */
  get at(): number { return this.dir > 0 ? this.s : RAIL.len - this.s; }
  get air(): boolean { return this.y > 0.02 || this.vy > 0; }
  /** Farol al alcance que aún no se ha golpeado. */
  reach(): number { for (const [i, [s]] of LAMPS.entries()) if (!this.lamps.has(i) && Math.abs(s - this.at) < C.cart.reach) return i; return -1; }
  /** Metros hasta el próximo hueco (para avisar), o null. */
  gapAhead(): number | null { let best: number | null = null; for (const [a, b] of GAPS) { const d = this.dir > 0 ? a - this.at : this.at - b; if (d > -0.5 && (best === null || d < best)) best = d; } return best; }
  update(dt: number, g: Game, f: InputFrame): void {
    const K = C.cart, p = g.player; this.t += dt; this.swing = Math.max(0, this.swing - dt);
    if (this.fall !== null) { this.fall += dt; this.vy -= K.gravity * dt; p.pos.y += this.vy * dt; p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; if (this.fall > 0.85) { this.out(g, this.dir > 0 ? 0 : RAIL.len); g.emit('hazard', p.pos, { kind: 'lava' }); g.emit('toast', p.center, { text: 'Hay tramos sin vía: salta a tiempo' }); g.snapCamera = true; } return; }
    const r = railAt(this.at), pitch = r.pitch * this.dir; this.v = clamp(approach(this.v, K.cruise, 3 * dt) - Math.sin(pitch) * K.slope * dt, K.min, K.max); if (!this.air) this.v = Math.max(this.v, Math.min(K.cruise * 0.8, this.v + 6 * dt)); this.s += this.v * dt;
    if (f.pressed.jump && !this.air) { this.vy = K.jump; g.emit('jump', p.pos); } if (this.air) { this.vy -= K.gravity * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = this.vy = 0; if (!GAPS.some(([a, b]) => this.at > a && this.at < b)) g.emit('cart', p.pos, { kind: 'cae' }); } }
    if (f.pressed.attack || f.pressed.special) { const i = this.reach(); this.swing = 0.3; if (i >= 0) { this.lamps.add(i); this.side = (LAMPS[i][1] * this.dir) as 1 | -1; const at = lampAt(i); g.emit('cart', at, { kind: 'farol', a: this.lamps.size }); g.props.drop(g, p.center, C.cart.lamp); } else g.emit('swing', p.center, { a: 0 }); }
    const n = railAt(this.at); p.pos = { x: n.p.x, y: n.p.y + 0.55 + this.y, z: n.p.z }; p.yaw = n.yaw + (this.dir > 0 ? 0 : Math.PI); p.vel = { x: Math.sin(p.yaw) * this.v, y: 0, z: Math.cos(p.yaw) * this.v }; p.onGround = true;
    this.clack -= this.v * dt; if (this.clack <= 0 && !this.air) { this.clack = 3.2; g.emit('cart', p.pos, { kind: 'traca', a: this.v / K.max }); }
    if (!this.air && GAPS.some(([a, b]) => this.at > a && this.at < b)) { this.fall = 0; this.vy = 2; g.emit('cart', p.pos, { kind: 'sinvia', text: '¡Sin vía!' }); return; }
    if (this.s >= RAIL.len) { const k = this.lamps.size; this.out(g, this.at > RAIL.len / 2 ? RAIL.len : 0); g.emit('cart', p.pos, { kind: 'llega' }); g.story?.cartDone(k); }
  }
  /** Se baja en una estación. */
  private out(g: Game, at: number): void {
    const p = g.player, r = railAt(at), away = at === 0 ? -1 : 1, x = r.p.x + Math.sin(r.yaw) * away * 2.2, z = r.p.z + Math.cos(r.yaw) * away * 2.2, y = (g.physics.ground(x, r.p.y + 2.5, z, 8)?.y ?? r.p.y) + 0.05; p.cart = null; p.pos = { x, y, z }; p.vel = { x: 0, y: 0, z: 0 }; p.onGround = true; p.setSafe();
  }
}
