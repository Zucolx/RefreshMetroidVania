// Modelos del editor: los mismos que usa la partida, montados de uno en uno.
import * as THREE from 'three';
import { applyExtras, type Extra } from '../data/extras.ts';
import { Buildings } from '../render/buildings.ts';
import { enemyView } from '../render/enemy-view.ts';
import { propModel } from '../render/props-view.ts';
import { buildTables } from '../render/tables.ts';
import { Trees } from '../render/trees.ts';
import { createEnemy } from '../sim/enemies/types.ts';
import type { Game } from '../sim/game.ts';
import { PLAIN, type Level } from '../sim/level.ts';
import { Prop } from '../sim/props.ts';

export interface Model { group: THREE.Group; update(dt: number, t: number): void; dispose(): void }
const trees = new Map<string, THREE.Group>();

export function modelOf(e: Extra, g: Game): Model {
  const base = g.level, mini: Level = { ...base, ...PLAIN, style: 'mundo', height: base.height, node: base.node, blocks: [], pillars: [], solids: [], posts: [], trees: [], buildings: [], props: [], npcs: [], spawns: [], tables: [], arenas: [], zones: [] };
  applyExtras(mini, [e]); const group = new THREE.Group(), ticks: ((dt: number, t: number) => void)[] = []; let own = true;
  if (mini.trees.length) {
    const T = mini.trees[0]; let m = trees.get(T.kind); if (!m) { m = new Trees({ ...mini, trees: [{ ...T, x: 0, y: 0, z: 0, s: 1, yaw: 0 }] }).group; trees.set(T.kind, m); }
    // Copia ligera: comparte geometría y material con las demás del mismo tipo.
    const c = m.clone(); c.position.set(T.x, T.y, T.z); c.rotation.y = T.yaw; c.scale.setScalar(T.s); group.add(c); own = false;
  }
  if (mini.buildings.length || mini.pillars.length) group.add(new Buildings(mini).group);
  if (mini.tables.length) { const t = buildTables(mini); group.add(t.group); ticks.push((_d, s) => t.update(s)); }
  for (const d of mini.props) { const p = new Prop(d), v = propModel(p); if (!v) continue; v.g.position.set(d.x, d.y, d.z); group.add(v.g); ticks.push((dt, t) => v.update(dt, t, p, g)); }
  for (const s of mini.spawns) { const en = createEnemy(g, s), v = enemyView(en); group.add(v.group); ticks.push((dt) => v.update(dt, dt, g)); }
  return { group, update: (dt, t) => { for (const f of ticks) f(dt, t); }, dispose: () => { if (own) group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); } };
}
