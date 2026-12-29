// Explorador automático: recorre el mundo por capas de suelo con los saltos que
// el personaje puede dar. Sirve para saber si algo ha quedado inalcanzable.
import type { Game } from '../src/sim/game.ts';
import { hazardAt, surface } from '../src/sim/level.ts';
import { CONFIG as C } from '../src/data/config.ts';

const CELL = 1.5, UP = 5.8, REACH = 5; // salto doble con margen; hueco máximo en casillas
export interface Spot { x: number; y: number; z: number; /** Nadando. */ swim?: boolean }

/** Una tierra y la franja que la rodea. El mundo ya no tiene murallas: sin esto, el explorador se va de paseo por todo el continente. */
export const around = (cx: number, cz: number, half = 240, m = 14) => (x: number, z: number): boolean => Math.abs(x - cx) < half + m && Math.abs(z - cz) < half + m;

export class Explorer {
  private layers = new Map<string, Spot[]>(); reached = new Set<Spot>();
  private g: Game;
  /** Hasta dónde se mira (para no recorrer el continente entero). */ private within: (x: number, z: number) => boolean;
  /** De qué altura a qué altura se busca suelo. */ private span: [number, number];
  constructor(g: Game, within: (x: number, z: number) => boolean = () => true, span: [number, number] = [95, -20]) { this.within = within; this.span = span; this.g = g; for (const p of g.props.list) p.t = 0; }
  private at(i: number, j: number): Spot[] {
    const k = i + ',' + j; let l = this.layers.get(k); if (l) return l;
    l = []; const x = i * CELL, z = j * CELL; let y = this.span[0];
    if (!this.within(x, z)) { this.layers.set(k, l); return l; }
    if (this.g.level.inside(x, z)) for (let n = 0, k = 0; n < 14 && k < 90; k++) {
      const h = this.g.physics.ground(x, y, z, y + 30) ?? this.g.physics.cast({ x, y, z }, 0, -1, 0, y + 30); if (!h) break; if (h.y > y - 0.01) { y -= 1; continue; } n++; // dentro de una roca gruesa: sigue bajando
      // Suelo pisable, con sitio para estar de pie y sin peligro.
      if (h.ny > 0.62 && !this.g.physics.cast({ x, y: h.y + 0.15, z }, 0, 1, 0, 1.6) && !hazardAt(this.g.level, { x, y: h.y, z })) l.push({ x, y: h.y, z });
      { const e = this.g.physics.cast({ x, y, z }, 0, -1, 0, y + 30); if (e && e.y > h.y + 0.5 && e.ny > 0.62 && !hazardAt(this.g.level, { x, y: e.y, z })) l.push({ x, y: e.y, z }); } // justo en el filo de una repisa
      y = h.y - 0.9; if (y < this.span[1]) break;
    }
    // El agua honda también se cruza: se nada por arriba y se sale de un salto.
    const w = surface(this.g.level, x, z); if (w > -90 && this.g.level.inside(x, z)) { const f = w - C.swim.float, b = this.g.physics.ground(x, w + 0.5, z, 12); if ((!b || b.y < w - C.swim.deep) && w - this.g.level.height(x, z) < (x < -576 ? 24 : 9) && !this.g.physics.cast({ x, y: w, z }, 0, 1, 0, 0.9)) l.push({ x, y: f, z, swim: true }); }
    this.layers.set(k, l); return l;
  }
  /** `drop`: caída máxima que se acepta (para fingir que no se salta a un cráter). */
  run(from: Spot, drop = Infinity): this {
    const cell = (v: number) => Math.round(v / CELL), start = this.at(cell(from.x), cell(from.z)).sort((a, b) => Math.abs(a.y - from.y) - Math.abs(b.y - from.y))[0];
    const q = [start]; this.reached.add(start); const P = this.g.physics;
    const boost = this.g.props.list.filter((p) => p.def.kind === 'bounce' || p.def.kind === 'wind' || p.def.kind === 'bubble').map((p) => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: p.def.r ?? 1, up: p.def.kind === 'wind' || p.def.kind === 'bubble' ? p.def.h! + 4 : p.def.v! ** 2 / 124 + 4 }));
    while (q.length) {
      const s = q.pop()!, i = cell(s.x), j = cell(s.z), b = boost.find((k) => Math.hypot(k.x - s.x, k.z - s.z) < (k.r > 1.6 && k.r < 4 ? k.r + 1.5 : 3) && Math.abs(k.y - s.y) < 2), up = b ? b.up : s.swim ? 5.2 : UP, R = REACH;
      for (let di = -R; di <= R; di++) for (let dj = -R; dj <= R; dj++) {
        if ((!di && !dj) || Math.hypot(di, dj) > R + 0.3) continue;
        for (const t of this.at(i + di, j + dj)) {
          const dy = t.y - s.y, far = Math.hypot(di, dj) > 3.2; if (dy > (far && !b ? 2 : up) || -dy > drop || this.reached.has(t)) continue;
          if (s.swim && t.swim) { if (Math.abs(di) > 1 || Math.abs(dj) > 1) continue; this.reached.add(t); q.push(t); continue; }
          const y = Math.max(s.y, t.y) + 1.1;
          if (!P.sees({ x: s.x, y: s.y + 0.5, z: s.z }, { x: s.x, y, z: s.z }) || !P.sees({ x: s.x, y, z: s.z }, { x: t.x, y, z: t.z }) || !P.sees({ x: t.x, y, z: t.z }, { x: t.x, y: t.y + 0.5, z: t.z })) continue;
          this.reached.add(t); q.push(t);
        }
      }
    }
    return this;
  }
  near(p: Spot, r = 2.4, dy = 2.2): boolean { for (const s of this.reached) if (Math.hypot(s.x - p.x, s.z - p.z) < r && Math.abs(s.y - p.y) < dy) return true; return false; }
}
