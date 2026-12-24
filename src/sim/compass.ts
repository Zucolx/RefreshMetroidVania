// Brújula Destinofortuna: señala el tesoro por recoger que tengas más a mano.
import { dist2, dist3 } from '../core/math.ts';
import { SEALED, SUNKEN } from '../data/story.ts';
import type { Game } from './game.ts';
import type { Prop } from './props.ts';

export type Sort = 'todo' | 'corazon' | 'mana' | 'cofres' | 'gemas';
export const SORTS: Record<Sort, { name: string; text: string }> = {
  todo: { name: 'Todo', text: 'Cualquier tesoro o coleccionable' }, corazon: { name: 'Corazón', text: 'Fragmentos de corazón' }, mana: { name: 'Maná', text: 'Fragmentos de maná' },
  cofres: { name: 'Cofres', text: 'Cofres sin abrir' }, gemas: { name: 'Gemas y partituras', text: 'Gemas estelares y partituras' },
};
export type Find = 'corazon' | 'mana' | 'cofre' | 'gema' | 'partitura';
export const FIND_NAMES: Record<Find, string> = { corazon: 'Fragmento de corazón', mana: 'Fragmento de maná', cofre: 'Cofre', gema: 'Gema estelar', partitura: 'Partitura' };
/** Qué es para la brújula (null: no lo busca). Un cofre con un fragmento dentro cuenta como fragmento. */
export function findOf(p: Prop): Find | null {
  const d = p.def; return d.kind === 'heart' || d.gives === 'heart' ? 'corazon' : d.kind === 'mana' || d.gives === 'mana' ? 'mana' : d.kind === 'chest' ? 'cofre' : d.kind === 'gem' ? 'gema' : d.kind === 'score' ? 'partitura' : null;
}
const FITS: Record<Sort, (p: Prop, f: Find) => boolean> = { todo: () => true, corazon: (_p, f) => f === 'corazon', mana: (_p, f) => f === 'mana', cofres: (p) => p.def.kind === 'chest', gemas: (_p, f) => f === 'gema' || f === 'partitura' };

export class Compass {
  target: Prop | null = null; find: Find = 'cofre'; dist = 0;
  /** Lo que falta para poder cogerlo, o ''. */
  hint = ''; /** 0 lejos … 1 encima. */ heat = 0;
  private wait = 0; private beat = 0;

  /** Qué impide cogerlo todavía. */
  static barrier(p: Prop, g: Game): string {
    const s = g.story!, seal = SEALED[p.def.id]; if (seal && !s.has('gate:' + seal[0])) return seal[1]; if (p.def.id.startsWith('garra-') && !s.has('lobo_une')) return 'En lo alto de una pared arañada'; if (SUNKEN.has(p.def.id) && !s.has('amulet_mareas')) return 'Bajo el agua: hay que saber bucear';
    const l = p.def.lock; if (l && !s.has(l)) { const k = l.split(':')[0]; return k === 'camp' ? 'Lo guardan unos enemigos' : k === 'bell' ? 'Haz sonar las tres campanas' : k === 'arena' ? 'Supera la sala de desafío' : k === 'vuelta' ? 'Da una vuelta al circuito' : 'Sigue a la luz perdida'; } return '';
  }
  update(dt: number, g: Game): void {
    const s = g.story; if (!s || !s.has('brujula') || !s.data.compass) { this.target = null; this.heat = 0; return; }
    const p = g.player; this.wait -= dt;
    if (this.wait <= 0 || this.target?.on) {
      this.wait = 0.4; const sort = s.data.compass as Sort, here = g.level.region(p.pos.x, p.pos.z); let best: Prop | null = null, bs = Infinity;
      for (const o of g.props.list) {
        if (o.on) continue; const f = findOf(o); if (!f || !FITS[sort](o, f)) continue; const r = g.level.region(o.pos.x, o.pos.z); if (r !== here && r && !s.visited(r.id)) continue;
        // Antes lo que ya se puede coger; no salta de uno a otro por unos metros.
        const k = dist2(o.pos, p.pos) + Math.abs(o.pos.y - p.pos.y) * 0.6 + (r !== here ? 600 : 0) + (Compass.barrier(o, g) ? (SEALED[o.def.id] ? 260 : 25) : 0) - (o === this.target ? 14 : 0); if (k < bs) { bs = k; best = o; }
      }
      this.target = best; if (best) { this.find = findOf(best)!; this.hint = Compass.barrier(best, g); }
    }
    const t = this.target; if (!t) { this.heat = 0; return; }
    this.dist = dist3(t.pos, p.pos); this.heat = Math.max(0, Math.min(1, 1 - (this.dist - 4) / 46)) ** 1.4;
    // Late más deprisa cuanto más cerca.
    if (this.dist < 40 && !s.busy && g.aimT <= 0) { this.beat -= dt; if (this.beat <= 0) { this.beat = 0.5 + 2.6 * (1 - this.heat); g.emit('compass', t.pos, { a: this.heat }); } }
  }
}
