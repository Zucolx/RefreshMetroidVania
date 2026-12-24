// Zonas del suelo que dañan y frenan a los enemigos: ácido, vapores, veneno, bolas de slime y lodo.
import { dist2, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { Enemy } from './enemies/enemy.ts';

export type ZoneKind = 'acido' | 'vapor' | 'veneno' | 'baba' | 'lodo' | 'brebaje' | 'espinos' | 'fuego' | 'arena';
export class Zone {
  readonly kind: ZoneKind; pos: V3; r: number; life: number; readonly total: number; dps: number; dead = false; /** Daña al jugador en vez de a los enemigos. */ readonly hostile: boolean; /** Se mueve con quien la lleva. */ follow: { pos: V3 } | null = null; private bite = 0; private next = new Map<Enemy, number>();
  constructor(kind: ZoneKind, pos: V3, r: number, life: number, dps: number, hostile = false) { this.hostile = hostile; this.kind = kind; this.pos = { ...pos }; this.r = r; this.life = this.total = life; this.dps = dps; }
  update(dt: number, g: Game): void {
    this.life -= dt; if (this.life <= 0) { this.dead = true; return; } if (this.follow) this.pos = { ...this.follow.pos, y: this.follow.pos.y + 0.04 }; const T = 0.5, tall = this.kind === 'vapor' || this.kind === 'veneno' ? 1.8 : this.kind === 'arena' ? 2.4 : 1;
    if (this.hostile) { const p = g.player; this.bite -= dt; if (this.bite <= 0 && !p.dead && p.onGround && dist2(p.pos, this.pos) < this.r + p.radius * 0.5 && Math.abs(p.pos.y - this.pos.y) < 0.8 && p.hurt(this.dps, this.pos, g, { projectile: true, fire: this.kind === 'fuego' }) !== 'ignored') this.bite = 0.8; return; }
    for (const e of g.enemies) {
      if (e.dead || e.charmT > 0 || dist2(e.pos, this.pos) > this.r + e.radius || e.pos.y > this.pos.y + tall || e.pos.y + e.height * e.scale < this.pos.y - 0.6) continue;
      if (this.kind !== 'fuego' && this.kind !== 'arena') e.slowT = Math.max(e.slowT, 0.6);
      // `next` guarda la vida de la zona a la que toca el siguiente tic.
      if (this.life > (this.next.get(e) ?? Infinity)) continue; this.next.set(e, this.life - T); e.takeDamage(this.dps * T, { x: 0, z: 0 }, 0, g, { source: this.kind === 'espinos' ? 'espinas' : this.kind === 'fuego' ? 'brasa' : this.kind === 'arena' ? 'arena' : 'charco' });
    }
  }
}
