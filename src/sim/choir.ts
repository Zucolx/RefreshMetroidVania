// El coro de la ciénaga: cuatro ranas cantan una melodía y hay que repetirla
// tocándolas en orden. Tres rondas, cada una con una nota más.
import { dist2 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { Prop } from './props.ts';

const BEAT = 0.62, ROUNDS = [3, 4, 5];
export class Choir {
  state: 'calla' | 'canta' | 'escucha' | 'fin' = 'calla'; round = 0; song: number[] = []; at = 0; private t = 0;
  readonly frogs: Prop[];
  constructor(frogs: Prop[]) { this.frogs = frogs; }
  /** Cuántas notas llevas bien de la ronda. */
  get done(): number { return this.state === 'escucha' ? this.at : 0; }
  private sing(g: Game, i: number): void { const f = this.frogs[i]; f.since = 0; g.emit('croak', { ...f.pos, y: f.pos.y + 1.2 }, { a: i }); }
  private start(g: Game, wait: number): void { this.state = 'canta'; this.at = 0; this.t = -wait; void g; }
  update(dt: number, g: Game): void {
    if (this.state === 'fin' || !this.frogs.length) return; if (g.story?.has('coro:pantano')) { this.state = 'fin'; return; }
    const p = g.player, c = { x: (this.frogs[0].pos.x + this.frogs[2].pos.x) / 2, z: (this.frogs[0].pos.z + this.frogs[2].pos.z) / 2 }, d = dist2(p.pos, c); this.t += dt;
    if (this.state === 'calla') { if (d < 10 && !p.dead && !g.inDanger() && !g.story?.busy) { this.round = 0; this.compose(g); this.start(g, 0.8); g.story?.tip('coro'); } return; }
    if (d > 17 || p.dead) { this.state = 'calla'; return; }
    if (this.state === 'canta') { if (this.t >= this.at * BEAT && this.t >= 0) { this.sing(g, this.song[this.at]); if (++this.at >= this.song.length) { this.state = 'escucha'; this.at = 0; this.t = 0; } } return; }
    // Demasiado rato en silencio: vuelven a cantarla.
    if (this.t > 7) this.start(g, 0);
  }
  /** Sin dos notas iguales seguidas: se oye mejor. */
  private compose(g: Game): void { this.song = []; while (this.song.length < ROUNDS[this.round]) { const n = Math.floor(g.rng.range(0, 3.999)); if (n !== this.song[this.song.length - 1]) this.song.push(n); } }
  /** Alguien toca una rana. */
  touch(o: Prop, g: Game): void {
    const i = this.frogs.indexOf(o); if (i < 0 || o.since < 0.3) return; this.sing(g, i); if (this.state !== 'escucha') return; this.t = 0;
    if (i !== this.song[this.at]) { g.emit('denied', o.pos, { text: 'Las ranas se miran entre ellas. Otra vez.' }); this.start(g, 1.4); return; }
    if (++this.at < this.song.length) return;
    if (++this.round >= ROUNDS.length) { this.state = 'fin'; g.story?.choirDone(); return; }
    g.emit('toast', g.player.center, { text: `Bien: ronda ${this.round + 1} de ${ROUNDS.length}` }); this.compose(g); this.start(g, 1.3);
  }
}
