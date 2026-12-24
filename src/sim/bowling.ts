// La bolera de Grum: diez huesos en triángulo y un armadillo que se presta a
// hacer de bola. Dos tiradas por partida. Nada aquí hace daño a nadie.
import { clamp, wrap, yawOf, type V3 } from '../core/math.ts';
import { LANE } from '../data/moor.ts';
import type { Game } from './game.ts';

export interface Pin { x: number; z: number; /** Sitio de partida. */ hx: number; hz: number; vx: number; vz: number; /** 0 de pie … 1 en el suelo. */ down: number; dir: number }
const GAP = 0.98, PIN = 0.24, BALL = 0.5;
export class Bowling {
  pins: Pin[] = []; pos: V3 = { x: LANE.x, y: LANE.y, z: LANE.z0 }; yaw = 0; spin = 0;
  state: 'ready' | 'roll' | 'settle' | 'back' = 'ready'; private v = 0; private t = 0; /** Tiradas hechas y bolos que caen en cada una. */ throws: number[] = []; /** Reposición de los bolos (0…1). */ rack = 1; private gutter = false;
  constructor() { this.reset(); }
  get fallen(): number { return this.pins.filter((p) => p.down > 0).length; }
  private reset(): void { this.pins = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) { const x = LANE.x + (i - r / 2) * GAP, z = LANE.z1 + r * GAP * 0.87; this.pins.push({ x, z, hx: x, hz: z, vx: 0, vz: 0, down: 0, dir: 0 }); } this.throws = []; this.rack = 0; }
  /** Un golpe lo manda rodando en la dirección en que se le da. */
  hit(yaw: number, g: Game): boolean {
    if (this.state !== 'ready' || this.rack < 1) return false; const a = clamp(wrap(yaw) * 0.35, -0.2, 0.2); if (Math.abs(wrap(yaw)) > 1.5) { g.emit('clonk', this.pos, { text: 'Los huesos, al otro lado', color: '#ffe9a0' }); return false; }
    this.yaw = a; this.v = 17; this.t = 0; this.gutter = false; this.state = 'roll'; g.emit('bowl', { ...this.pos, y: this.pos.y + 0.5 }, { kind: 'sale' }); g.hitstop = Math.max(g.hitstop, 0.05); return true;
  }
  update(dt: number, g: Game): void {
    const p = g.player.pos; if (Math.abs(p.x - LANE.x) > 60 || Math.abs(p.z - LANE.z0) > 60) return; this.t += dt; this.rack = Math.min(1, this.rack + dt * 1.6);
    for (const q of this.pins) if (q.down > 0) { q.down = Math.min(1, q.down + dt * 3.4); q.x += q.vx * dt; q.z += q.vz * dt; const k = Math.exp(-dt * 3.2); q.vx *= k; q.vz *= k; if (q.down < 0.85) for (const o of this.pins) if (o.down === 0 && Math.hypot(o.x - q.x, o.z - q.z) < PIN * 2 + 0.16 * q.down) this.knock(o, o.x - q.x, o.z - q.z, Math.hypot(q.vx, q.vz) * 0.9 + 0.6, g); }
    if (this.state === 'roll') {
      const dx = Math.sin(this.yaw), dz = Math.cos(this.yaw); this.pos.x += dx * this.v * dt; this.pos.z += dz * this.v * dt; this.spin += this.v * dt * 2; if (!this.gutter && Math.abs(this.pos.x - LANE.x) > LANE.half) { this.gutter = true; g.emit('bowl', this.pos, { kind: 'canal' }); } if (this.gutter) { this.pos.x = LANE.x + Math.sign(this.pos.x - LANE.x) * (LANE.half + 0.45); this.yaw = 0; this.pos.y = LANE.y - 0.18; }
      else for (const o of this.pins) { const x = o.x - this.pos.x, z = o.z - this.pos.z, d = Math.hypot(x, z); if (o.down === 0 && d < PIN + BALL) { this.knock(o, x + dx * 0.35, z + dz * 0.35, this.v * 0.7, g); this.yaw = clamp(this.yaw - (x / (d || 1)) * 0.1, -0.7, 0.7); this.v *= 0.965; } }
      if (this.pos.z > LANE.z1 + 5.4) { this.state = 'settle'; this.t = 0; }
    } else if (this.state === 'settle' && this.t > 1.1) this.score(g);
    else if (this.state === 'back') { const x = LANE.x + LANE.half + 1.5, to = this.pos.z > LANE.z0 + 1.2 && this.pos.x < x - 0.4 && this.t < 0.7 ? { x, z: this.pos.z } : this.pos.z > LANE.z0 + 0.4 && this.pos.x > LANE.x + 1 ? { x, z: LANE.z0 } : { x: LANE.x, z: LANE.z0 }, ax = to.x - this.pos.x, az = to.z - this.pos.z, l = Math.hypot(ax, az), s = Math.min(l, dt * 9); this.pos.y = LANE.y; if (l > 0.02) { this.pos.x += ax / l * s; this.pos.z += az / l * s; this.yaw = yawOf(ax, az); this.spin += s * 2; } if (Math.hypot(this.pos.x - LANE.x, this.pos.z - LANE.z0) < 0.12) { this.pos = { x: LANE.x, y: LANE.y, z: LANE.z0 }; this.yaw = 0; this.state = 'ready'; } }
  }
  private knock(o: Pin, x: number, z: number, v: number, g: Game): void { const l = Math.hypot(x, z) || 1; o.down = 0.01; o.dir = yawOf(x, z); o.vx = x / l * v; o.vz = z / l * v; g.emit('bowl', { x: o.x, y: LANE.y + 0.6, z: o.z }, { kind: 'hueso' }); }
  private score(g: Game): void {
    const before = this.throws.reduce((a, b) => a + b, 0), n = this.fallen - before; this.throws.push(n); this.state = 'back'; this.t = 0; const all = this.fallen >= 10, first = this.throws.length === 1;
    g.emit('bowl', { x: LANE.x, y: LANE.y + 2.4, z: LANE.z1 }, { kind: all ? 'gana' : 'cuenta', text: all ? first ? '¡Los diez de golpe!' : '¡Los diez!' : n ? `${this.fallen} de 10` : 'Ninguno' }); g.story?.bowled(this.fallen, this.throws.length); if (all || this.throws.length >= 2) this.reset();
  }
}
