// Semillas de luz: se recogen, flotan junto a quien las lleva y se van apagando.
// Las flores de luna las alimentan, los golpes las gastan y, si se agotan,
// vuelven a su nido. Cada una enciende su farol.
import { clamp, dist2, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { Prop } from './props.ts';

const FEED = 4.4, REACH = 3.4, HIT = 4;
export class Seeds {
  carry: Prop | null = null; left = 0; private lamps: V3[]; private fed = 0; private wait = 0;
  constructor(g: { level: Game['level'] }) { this.lamps = g.level.buildings.filter((b) => b.type === 'bloomlamp'); }
  /** Luz que le queda, de 0 a 1. */
  get glow(): number { return this.carry ? clamp(this.left / this.carry.def.v!, 0, 1) : 0; }
  /** Un golpe la hace parpadear. */
  hit(g: Game): void { if (!this.carry) return; this.left -= HIT; g.emit('text', { ...this.carry.pos }, { text: 'La luz tiembla', color: '#ffe9a8' }); }
  drop(g: Game, why: string): void {
    const o = this.carry; if (!o) return; g.emit('fizzle', { ...o.pos }, { color: '#ffe9a8' }); if (why) g.emit('toast', g.player.center, { text: why }); this.carry = null; this.wait = 1.2; o.pos = { x: o.def.x, y: o.def.y, z: o.def.z }; o.since = 0;
  }
  update(dt: number, g: Game): void {
    const s = g.story, p = g.player; if (!s) return; this.wait -= dt; this.fed -= dt;
    if (!this.carry) {
      if (this.wait > 0 || p.dead || !s.began('claro')) return;
      for (const o of g.props.list) { if (o.def.kind !== 'seed' || o.on || o.def.needs && !s.has(o.def.needs) || dist2(o.pos, p.pos) > 1.7 || Math.abs(o.pos.y - p.pos.y) > 2.2) continue; this.carry = o; this.left = o.def.v!; g.emit('seed', { ...o.pos, y: o.pos.y + 1 }, { kind: 'coge' }); s.seedTaken(o); return; }
      return;
    }
    const o = this.carry, V = o.def.v!; if (p.dead) { this.drop(g, ''); return; }
    // Va detrás del hombro, con un poco de pereza.
    const k = 1 - Math.exp(-9 * dt), t = { x: p.pos.x - Math.sin(p.yaw) * 0.9 + Math.cos(p.yaw) * 0.55, y: p.pos.y + 1.55 + Math.sin(g.time * 2.4) * 0.12, z: p.pos.z - Math.cos(p.yaw) * 0.9 - Math.sin(p.yaw) * 0.55 }; o.pos = { x: o.pos.x + (t.x - o.pos.x) * k, y: o.pos.y + (t.y - o.pos.y) * k, z: o.pos.z + (t.z - o.pos.z) * k };
    // Mojada se apaga mucho antes: a nado no se atajan los caminos de flores.
    if (!s.busy) this.left -= dt * (p.swim !== null ? 3 : 1);
    if (this.left < V - 1 && this.lamps.some((l) => dist2(l, p.pos) < FEED && Math.abs(l.y - p.pos.y) < 4)) { this.left = V; if (this.fed <= 0) { this.fed = 2; g.emit('seed', { ...o.pos }, { kind: 'come' }); } }
    const l = g.props.get('lantern', o.def.id); if (l && !l.on && dist2(l.pos, p.pos) < REACH && Math.abs(l.pos.y - p.pos.y) < 2.6) { this.carry = null; o.set(true); l.set(true); s.lanternLit(l); return; }
    if (this.left <= 0) this.drop(g, 'La semilla se apaga y vuelve a su nido');
  }
}
