// Salas de desafío: al entrar se levanta una barrera y llegan oleadas. Al
// vencer la última se abre y su premio queda libre; si caes, vuelve a empezar.
import { dist2 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { ArenaDef } from './level.ts';
import type { Enemy } from './enemies/enemy.ts';

export class Arena {
  readonly def: ArenaDef; state: 'idle' | 'wait' | 'fight' | 'done' = 'idle'; wave = -1; t = 0;
  private foes: Enemy[] = []; private open: (() => void)[] = [];
  private lull = 0;
  constructor(d: ArenaDef) { this.def = d; }
  get closed(): boolean { return this.state === 'wait' || this.state === 'fight'; }
  update(dt: number, g: Game): void {
    const d = this.def, p = g.player; this.t += dt;
    if (this.state === 'done') return;
    if (g.story?.has('arena:' + d.id)) { this.state = 'done'; return; }
    if (this.state === 'idle') { if (g.story && !g.story.beganAt(d)) return; if (d.needs && !g.story?.has(d.needs)) return; if (!p.dead && p.onGround && dist2(p.pos, d) < (d.enter ?? d.r - 2.5) && Math.abs(p.pos.y - d.y) < 4) this.start(g); return; }
    if (p.dead || dist2(p.pos, d) > d.r + 4) { this.reset(g); return; }
    if (this.state === 'wait') { if (this.t > 1.2) this.next(g); return; }
    // Si solo quedan camuflados, se descubren solos: nadie tiene que adivinar qué arbusto falta
    { const L = this.foes.filter((e) => !e.dead); this.lull = L.length && L.every((e) => e.state === 'hidden' && !e.boss) ? this.lull + dt : 0; if (this.lull > 4) { this.lull = 0; for (const e of L) e.reveal(g); } }
    if (this.foes.every((e) => e.dead && !g.enemies.some((o) => !o.dead && o.spawn === e.spawn)) && !g.enemies.some((o) => !o.dead && o.spawn.split && o.spawn.arena === d.id)) { this.state = 'wait'; this.t = 0; if (this.wave + 1 >= d.waves.length) this.finish(g); }
  }
  private start(g: Game): void {
    const d = this.def, n = 20, w = (2 * Math.PI * d.r) / n + 0.6; this.state = 'wait'; this.t = 0; this.wave = -1;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; this.open.push(g.physics.gate({ x: d.x + Math.sin(a) * d.r, y: d.y + 8, z: d.z + Math.cos(a) * d.r }, w, 26, 0.6, a, false, d.id === 'titere')); } g.physics.commit();
    if (d.alone) for (const e of g.enemies) if (!e.dead && e.spawn.arena !== d.id && dist2(e.pos, d) < d.r + 24) e.sendHome(g);
    g.emit('arena', { x: d.x, y: d.y, z: d.z }, { r: d.r, kind: 'cierra' }); g.emit('banner', g.player.center, { text: `${d.name}|${d.text ?? d.boss ?? d.sub ?? `Sobrevive a ${d.waves.length} oleadas`}` });
  }
  private next(g: Game): void {
    const d = this.def; this.wave++; this.state = 'fight'; this.t = 0;
    this.foes = d.waves[this.wave].map((w) => { const e = g.spawn({ type: w.type, x: d.x + w.x, z: d.z + w.z, y: w.y !== undefined ? d.y + w.y : (g.physics.ground(d.x + w.x, d.y + 6, d.z + w.z, 30)?.y ?? d.y) + 0.05, elite: w.elite, arena: d.id, summoned: true }); if (e.state === 'idle' && e.type !== 'fairy' && e.type !== 'blackFairy') e.onHurt(g); g.emit('wave', e.center); return e; });
    if (d.waves.length > 1) g.emit('toast', g.player.center, { text: `Oleada ${this.wave + 1} de ${d.waves.length}` });
  }
  private unlock(g: Game): void { for (const f of this.open) f(); this.open = []; g.physics.commit(); }
  /** Se da por vencida aunque el rival siga en pie (se ha rendido). */ settle(g: Game): void { if (this.closed) this.finish(g); }
  private finish(g: Game): void { const d = this.def; this.state = 'done'; this.unlock(g); g.emit('arena', { x: d.x, y: d.y, z: d.z }, { r: d.r, kind: 'abre' }); g.story?.arenaWon(d); }
  /** Se acaba sin vencedor: los rivales se van y hay que volver a aceptarla si pedía permiso. */
  reset(g: Game): void { if (this.def.needs && g.story) delete g.story.data.flags[this.def.needs]; for (const e of g.enemies) if (e.spawn.arena === this.def.id) { e.dead = e.lost = true; } this.foes = []; this.unlock(g); this.state = 'idle'; this.wave = -1; }
}
export class Arenas {
  list: Arena[]; constructor(d: ArenaDef[]) { this.list = d.map((a) => new Arena(a)); }
  update(dt: number, g: Game): void { for (const a of this.list) a.update(dt, g); }
  /** ¿Es un duelo? Entonces perderlo no tumba a nadie. */
  yield(g: Game): boolean { const a = this.active; if (!a?.def.text) return false; a.reset(g); g.story?.duelLost(); return true; }
  /** Sala en la que se está peleando. */
  get active(): Arena | null { return this.list.find((a) => a.closed) ?? null; }
}
