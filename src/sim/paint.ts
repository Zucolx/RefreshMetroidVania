// Lo que deja la pintura de la Slime Rosa: ondas que corren por el suelo y
// placas de hielo sobre el agua, que se pisan mientras duran.
import { CONFIG as C } from '../data/config.ts';
import { dist2, dist3, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import { Zone } from './zone.ts';

export type Hue = 'rojo' | 'verde' | 'azul';
export const HUES: Hue[] = ['rojo', 'verde', 'azul'];
export const HUE_COLORS: Record<Hue, string> = { rojo: '#ff4a4a', verde: '#5ae86a', azul: '#4ab8ff' };

export class PaintWave {
  readonly hue: Hue; pos: V3; yaw: number; t = 0; gone = 0; dead = false; private floe = 0;
  constructor(hue: Hue, pos: V3, yaw: number) { this.hue = hue; this.pos = { ...pos }; this.yaw = yaw; }
  update(dt: number, g: Game): void {
    const P = C.painter, v = P.waveSpeed * dt, x = Math.sin(this.yaw), z = Math.cos(this.yaw); this.t += dt; this.gone += v; this.floe += v;
    const wall = g.physics.cast({ x: this.pos.x, y: this.pos.y + 0.6, z: this.pos.z }, x, 0, z, v + 0.4), nx = this.pos.x + x * v, nz = this.pos.z + z * v, wet = g.level.water(nx, nz), floor = g.physics.ground(nx, this.pos.y + 1.2, nz, 4)?.y, y = Math.max(floor ?? -99, wet);
    if (wall && wall.ny < 0.5 || y < -50 || y < this.pos.y - 3) { this.burst(g); return; }
    this.pos = { x: nx, y, z: nz };
    // El azul hiela el agua a su paso: queda un camino de placas.
    if (this.hue === 'azul' && wet > (floor ?? -99) + 0.05 && this.floe > P.floeGap) { this.floe = 0; g.floes.push(new Floe(g, { x: nx, y: wet, z: nz })); }
    if (g.enemies.some((e) => !e.dead && !e.concealed && e.touchesSphere({ x: nx, y: y + 0.8, z: nz }, 1)) || g.props.touch(g, { x: nx, y: y + 0.8, z: nz }, 0.9) || this.gone > P.waveRange) this.burst(g);
  }
  private burst(g: Game): void {
    if (this.dead) return; this.dead = true; const P = C.painter, at = { x: this.pos.x, y: this.pos.y + 0.7, z: this.pos.z }, r = this.hue === 'rojo' ? P.redRadius : this.hue === 'verde' ? P.greenRadius : P.blueRadius;
    if (this.hue === 'rojo') { g.areaDamage(at, r, P.redDamage, 13, 'pintura', 9); g.hitstop = Math.max(g.hitstop, 0.04); }
    else if (this.hue === 'verde') { g.areaDamage(at, r, P.greenDamage, 4, 'pintura'); g.zones.push(new Zone('veneno', { ...this.pos, y: this.pos.y + 0.03 }, P.cloudRadius, P.cloudTime, P.cloudDps)); }
    else for (const e of g.enemies) if (!e.dead && !e.concealed && dist3(e.center, at) - e.radius < r) e.freeze(P.freeze, g);
    g.emit('paint', at, { kind: this.hue, r });
  }
}
/** Placa de hielo sobre el agua. */
export class Floe {
  pos: V3; t = 0; dead = false; /** Basalto sobre la lava, en vez de hielo. */ readonly hot: boolean; private free: () => void;
  constructor(g: Game, at: V3, hot = false) { this.hot = hot; const r = hot ? C.basalt.size : C.painter.floe, up = hot ? 0.34 : 0.12; this.pos = { ...at, y: at.y + up }; for (const f of g.floes) if (!f.dead && dist2(f.pos, at) < (hot ? 0.7 : 1.1)) f.melt(); this.free = g.physics.gate({ x: at.x, y: at.y + up - 0.2, z: at.z }, r * 2, 0.4, r * 2, 0, true); g.physics.commit(); }
  private get span(): number { return this.hot ? C.basalt.time : C.painter.floeTime; }
  /** 1 entera … 0 a punto de deshacerse. */
  get life(): number { return 1 - this.t / this.span; }
  update(dt: number): void { this.t += dt; if (this.t > this.span) this.melt(); }
  melt(): void { if (!this.dead) { this.dead = true; this.free(); } }
}
