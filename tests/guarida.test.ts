// La Guarida: la casa que encoge. Planos, caminos, los tres ingredientes, los bichos, el Gato y la salida al claro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { dist2, type V3 } from '../src/core/math.ts';
import type { Action } from '../src/core/controls.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { fromLair, lairAt, LAIRHOUSE, REMEDY, ROOMS, RUG, shrunk, toLair } from '../src/data/lair.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Brush, Cat, Phial } from '../src/sim/enemies/lair.ts';
import type { Enemy } from '../src/sim/enemies/enemy.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), at = fromLair, DOOR = at(0, 0, -15.4), start = (id: string, ...f: string[]): Progress => { const p = trialProgress(TRIALS.find((t) => t.id === id)!); for (const k of f) p.flags[k] = true; return p; }, IN = ['guarida_visto', 'guarida_dentro', 'q_guarida'], inside = (...f: string[]) => start('guarida', ...IN, ...f);
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = inside(), enemies = false, o: V3 = DOOR) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(o); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.4, o.z + dz, 14)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe<T extends Enemy>(type: EnemyType, dx: number, dz: number, frozen = true): T { C.enemies.frozen = frozen; const o = this.p.pos, e = this.g.spawn({ type, x: o.x + dx, y: o.y + 0.1, z: o.z + dz }); this.run(0.05); return e as T; }
  finish() { let n = 0; while (this.s.busy && n++ < 2600) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  use(kind: string, id: string, dx = 0, dz = -1) { this.put(this.prop(kind, id).pos, dx, dz); return this.tap('item', 0.2).finish(); }
  npc(id: string) { const n = level.npcs.find((q) => q.id === id)!; this.put(n, Math.sin(n.yaw) * 1.3, Math.cos(n.yaw) * 1.3); return this.tap('item', 0.2).finish(); }
  cat() { return this.g.enemies.find((e): e is Cat => e instanceof Cat && !e.dead)!; }
}
const HOME = (o: { y: number }) => shrunk(o), explore = (d: Progress, open: string[] | 'todo' = []) => { const g = new Game({ level, enemies: false, progress: d }); for (const o of g.props.list) if (GATES.has(o.def.kind) && !o.on && HOME(o.def) && (open === 'todo' || open.includes(o.def.id))) g.props.open(o, g); return new Explorer(g, (x, z) => Math.abs(x - LAIRHOUSE.x) < 64 && Math.abs(z - LAIRHOUSE.z) < 56, [LAIRHOUSE.y + 34, LAIRHOUSE.y - 3]).run(DOOR); };
const ALL = ['brote:1', 'brote:2', 'brote:3', 'sartenes', 'remedio:raiz', 'remedio:polvo'];

test('planos: habitaciones cerradas y sitio para saltar sobre cada pieza que se mueve', () => {
  const g = new Game({ level, enemies: false, progress: inside(...ALL) }); for (const [k, r] of Object.entries(ROOMS)) { const o = at((r.x0 + r.x1) / 2 + 0.7, r.y + r.h * 0.6, (r.z0 + r.z1) / 2 + 0.9); assert.equal(lairAt(o), k); for (let i = 0; i < 48; i++) for (const e of [-1.2, -0.7, -0.35, -0.1, 0.15, 0.5, 1]) { const a = i * Math.PI / 24, h = g.physics.cast(o, Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), 90); assert.ok(h, `${k}: se ve fuera hacia ${a.toFixed(2)}, ${e}`); } }
  for (const l of g.lifts.list) if (shrunk(l.def)) { const p = l.def.slide ?? (l.def.ride && l.def.ride.to.y > l.def.y ? l.def.ride.to : { x: l.def.x, y: l.def.y, z: l.def.z }); const h = g.physics.cast({ x: p.x, y: p.y + 0.6, z: p.z }, 0, 1, 0, 9); assert.ok(!h || h.dist + 0.6 > 5.2, `${l.def.id}: ${h?.dist.toFixed(1)} m libres`); }
});
test('con todo abierto se llega a cada cosa de la casa', () => {
  const ex = explore(inside(...ALL), 'todo'), bad: string[] = []; for (const p of level.props) if (HOME(p) && !ex.near(p, 2.6)) bad.push(`${p.kind} ${p.id}`); for (const t of [...level.tables, ...level.npcs]) if (HOME(t) && !ex.near(t, 2.6)) bad.push(t.name); for (const s of level.spawns) if (s.y && HOME(s as V3) && !['bug', 'moth', 'blackFairy'].includes(s.type) && !ex.near({ x: s.x, y: s.y, z: s.z }, 2.6)) bad.push(`${s.type} ${toLair(s as V3).x.toFixed(0)},${toLair(s as V3).z.toFixed(0)}`); assert.deepEqual(bad, []);
});
test('cada ingrediente pide lo suyo: el agua, el fuego y las sartenes', () => {
  const R = (d: Progress, open: string[] = []) => { const e = explore(d, open); return Object.entries(REMEDY).filter(([, r]) => e.near(at(...r.at), 2.6)).map(([k]) => k).join(); };
  assert.equal(R(inside()), ''); assert.equal(R(inside('brote:1', 'brote:2')), ''); assert.equal(R(inside('brote:1', 'brote:2', 'brote:3')), 'raiz'); assert.equal(R(inside(), ['botica0']), ''); assert.equal(R(inside(), ['botica0', 'botica1']), 'polvo'); assert.equal(R(inside('sartenes')), 'lagrima');
  const e = explore(inside()); assert.ok(!e.near(level.props.find((p) => p.id === 'guarida-reloj')!, 2.2), 'el reloj, con su mecanismo'); assert.ok(e.near(level.props.find((p) => p.id === '1' && p.kind === 'grifo')!, 2.6));
});
const CIMA: V3 = { x: LAIRHOUSE.x, y: 46, z: LAIRHOUSE.z }, safe = (w: Trip) => { w.p.hp = w.p.maxHp; w.p.invulnT = Math.max(w.p.invulnT, 0.2); };
test('historia: la puerta, el encogimiento, los ratones y los tres ingredientes', () => {
  const w = new Trip(start('guarida'), false, { ...CIMA, z: CIMA.z - 34 }); w.npc('esgri_cima'); assert.ok(!w.s.has('bruja_lista'), 'la bruja no sale todavía'); w.put(CIMA, 0, -8); w.run(0.3); assert.ok(w.s.busy, 'la casa llama'); w.finish(); assert.ok(w.s.has('guarida_visto') && !w.g.arenas.active);
  w.use('casita', 'entrar', 0, -1); assert.ok(shrunk(w.p.pos) && lairAt(w.p.pos) === 'cocina'); assert.ok(w.s.has('q_guarida')); w.npc('raton_cartero'); assert.match(w.s.quests().find((q) => q.id === 'guarida')!.text, /0\/3/); for (const m of ['raton_costurera', 'raton_guarda']) w.npc(m); w.use('jaula', 'cardo', 0.5, 0.5); assert.ok(w.s.has('cardo_jaula'));
  w.use('olla', 'casa', 0.2, 0); assert.ok(!w.s.has('olla'), 'faltan ingredientes'); for (const [i, k] of ['1', '2', '3'].entries()) { w.use('grifo', k, 0, 0.9); assert.ok(w.s.has('brote:' + k)); w.run(2.4); assert.ok(w.g.lifts.list.filter((l) => l.def.flag === 'brote:' + (i + 1)).every((l) => Math.abs(l.pos.y - l.def.slide!.y) < 0.05), 'las hojas han crecido'); }
  w.use('remedio', 'raiz', 0.6, 0); assert.ok(!w.s.has('sartenes')); w.use('remedio', 'polvo', 0.6, 0); assert.ok(w.s.has('sartenes')); w.use('remedio', 'lagrima', 0.6, 0.4); assert.equal(w.s.count('remedio:'), 3);
  w.put(w.prop('zocalo', 'tabla').pos, 1.4); w.tap('item', 0.2); assert.ok(w.prop('zocalo', 'tabla').on && w.s.has('gate:tabla')); w.use('casita', 'salir', 0, 1); assert.ok(!shrunk(w.p.pos)); w.run(0.5); assert.ok(!w.g.arenas.active, 'y se puede volver a entrar'); w.use('casita', 'entrar', 0, -1); assert.ok(shrunk(w.p.pos));
  const b = new Trip(readProgress(JSON.stringify(w.s.data))!); assert.ok(b.prop('remedio', 'raiz').on && b.prop('grifo', '1').on && b.g.lifts.list.filter((l) => l.def.kind === 'sarten').every((l) => Math.abs(l.pos.y - l.def.slide!.y) < 0.05));
});
test('historia: la olla despierta al Gato; libre, la casa os suelta y la bruja sale al claro', () => {
  const w = new Trip(start('gato', ...[]), true, at(-6, 0, 17)); delete w.s.data.flags.olla; w.use('olla', 'casa', 0.2, 0); assert.ok(w.s.has('olla')); w.put(at(12, 0, 17)); w.run(0.3); assert.ok(w.s.has('gato_listo')); w.put(at(RUG.x, 0, RUG.z), 0, -6); w.run(1.6); assert.equal(w.g.arenas.active?.def.id, 'gato'); const e = w.g.enemies.find((q): q is Cat => q instanceof Cat && !!q.spawn.arena)!; assert.ok(e.boss); for (let i = 0; i < 30 && (e.state === 'drop' || w.s.busy); i++) { safe(w); w.run(0.3); } assert.ok(w.s.has('gato_visto'));
  e.takeDamage(99999, { x: 0, z: 0 }, 0, w.g, { source: 'bomba' }); assert.equal(e.state, 'ending'); for (let i = 0; i < 20 && !w.s.busy; i++) w.run(0.3); w.finish(); assert.ok(w.s.has('arena:gato') && w.s.has('guarida_fin') && w.s.has('bruja_lista')); assert.ok(!shrunk(w.p.pos), 'fuera, a tamaño normal'); w.put(CIMA); w.run(1.8); assert.equal(w.g.arenas.active?.def.id, 'bruja'); assert.ok(!w.g.enemies.some((q) => q instanceof Cat && q.spawn.arena));
});
test('partidas de antes: quien ya venció a la bruja también tiene casa, y quien no, pasa primero por ella', () => {
  const old = start('esgrimista'); for (const k of Object.keys(old.flags)) if (/^guarida|^remedio|^gato|^olla|^sartenes|arena:gato|gate:t(abla|iro)|q_guarida|raton/.test(k)) delete old.flags[k]; const w = new Trip(old, false, CIMA); w.run(0.5); assert.ok(!w.s.busy && !w.s.quests().some((q) => q.id === 'guarida')); w.use('casita', 'entrar', 0, -1); assert.ok(shrunk(w.p.pos) && w.s.has('q_guarida')); for (const f of ['remedio:raiz', 'remedio:polvo', 'remedio:lagrima', 'sartenes', 'olla', 'gato_visto']) w.s.flag(f); w.s.arenaWon(level.arenas.find((a) => a.id === 'gato')!); w.finish(); assert.ok(w.s.has('guarida_fin') && !shrunk(w.p.pos) && !w.g.arenas.active); assert.ok(w.s.present(level.npcs.find((n) => n.id === 'cartero2')!));
  const mid = start('guarida', 'bruja_lista', 'bruja_vista'), v = new Trip(mid, false, CIMA); assert.ok(!v.s.has('bruja_lista')); v.run(1.6); assert.ok(!v.g.arenas.active);
});
test('el Gato ronda: duerme, se despierta con el ruido, no mira hacia arriba y mete la zarpa en el agujero', () => {
  const w = new Trip(inside(), true); let c = w.cat(); assert.ok(c.prowler && !c.boss); w.put(at(12, 0, -17)); w.run(2, () => safe(w)); assert.equal(c.state, 'nap', 'andando no se entera'); w.put(at(-2, 0, -14)); w.p.dashT = 0.1; w.run(0.1); assert.notEqual(c.state, 'nap', 'un dash lo despierta'); w.run(1, () => safe(w)); assert.equal(c.state === 'nap', false); const hp = c.hp; c.takeDamage(500, { x: 0, z: 0 }, 0, w.g, { source: 'bomba' }); assert.equal(c.hp, hp, 'todavía no se le puede');
  w.put(at(17, 9.6, 0)); w.run(1.4, () => safe(w)); let near = 99; w.run(8, () => { if (w.p.pos.y > at(0, 9, 0).y) near = Math.min(near, c.state === 'axe' ? 0 : 1); }); assert.equal(w.p.hurtT > 0, false); assert.ok(near > 0, 'en la mesa no pega'); assert.ok(['look', 'round'].includes(c.state), c.state);
  const v = new Trip(inside('remedio:raiz'), true, at(20, 0, 12.2)); c = v.cat(); c.pos = { ...at(8, 0, 12) }; c.state = 'round'; c.onHurt(v.g); v.run(0.8, () => safe(v)); v.put(at(29, 0, 12.2)); let paw = false; v.run(7, () => { paw ||= c.state === 'paw'; safe(v); }); assert.ok(paw, 'mete la zarpa'); assert.ok(toLair(c.pos).x < 26, 'pero no cabe');
});
test('frascos y cepillos: volar, estallar, quemar telarañas y chocar', () => {
  const w = new Trip(inside(), false, at(33, 0, 30)); const f = w.foe<Phial>('frasco', 0, 1.6); f.onHurt(w.g); const o = w.foe<Brush>('cepillo', 0, 5.4); C.enemies.frozen = false; const hp = o.hp; f.takeDamage(10, { x: 0, z: 1 }, 0, w.g, { source: 'espada', melee: true }); w.run(0.9, () => safe(w)); assert.ok(f.dead); assert.ok(o.hp < hp || o.dead, 'le revienta al otro');
  const v = new Trip(inside(), false, at(48, 7.4, 37)); const web = v.prop('web', 'botica0'); assert.ok(!web.on); v.p.yaw = 0; v.g.props.strike(v.g, v.p.center, 0, 3, 1, v.p.pos.y, v.p.pos.y + 2, new Set()); v.run(0.2); assert.ok(web.on, 'el frasco rojo quema la telaraña');
  const b = new Trip(inside(), false, at(0, 0, 0)); const k = b.foe<Brush>('cepillo', 0, 7, false); k.onHurt(b.g); let down = 0, hits = 0; b.run(14, () => { if (k.state === 'down') down++; b.p.hp = 100; }); hits = b.ev.filter((x) => x === 'hurt').length; assert.ok(hits > 0, 'embiste'); const q = new Trip(inside(), false, at(24, 0, -16)); const r = q.foe<Brush>('cepillo', -8, 0, false); r.onHurt(q.g); let flip = false; q.run(9, () => { flip ||= r.state === 'down'; if (r.state === 'charge') q.put(at(24, 6, -16)); else if (!q.p.onGround) q.put(at(24, 0, -16)); }); void down; assert.ok(flip, 'si choca, panza arriba');
});
test('el Gato pelea: usa todo su repertorio, se para, se distrae con el ovillo y a oscuras se le puede tumbar', () => {
  const w = new Trip(start('gato', 'gato_listo', 'gato_visto'), true, at(RUG.x, 0, RUG.z - 6)); w.run(3.2, () => safe(w)); const e = w.g.enemies.find((q): q is Cat => q instanceof Cat && !!q.spawn.arena)!, seen = new Set<string>(); const go = (t: number) => w.run(t, () => { safe(w); w.p.dashT = 0; seen.add(e.state); assert.ok(Number.isFinite(e.pos.x) && dist2(e.pos, at(RUG.x, 0, RUG.z)) < RUG.r); }); go(40); for (const s of ['windup', 'axe', 'crouch', 'leap', 'sweep', 'bite', 'hiss']) assert.ok(seen.has(s), `falta ${s}: ${[...seen].join()}`);
  for (let i = 0; i < 3; i++) { e.state = 'windup'; e.timer = 0.1; e.parryT = 0.15; e.onParried(w.g); } assert.equal(e.state, 'stagger', 'tres paradas y panza arriba'); go(4); e.yarn!.cd = 0; e.state = 'chase'; (e as unknown as { cd: number }).cd = 1; e.yarn!.pos = { ...e.pos, y: e.yarn!.pos.y }; e.yarn!.vel = { x: 8, y: 0, z: 0 }; w.run(0.1, () => safe(w)); assert.equal(e.state, 'play'); go(3);
  e.parryT = 0; e.state = 'recover'; e.timer = 1; e.takeDamage(e.hp - e.maxHp * 0.45, { x: 0, z: 0 }, 0, w.g, { source: 'bomba' }); assert.equal(e.state, 'vanish'); let amb = false; w.run(12, () => { safe(w); if (e.state === 'ambush' && e.parryT > 0 && !amb) { amb = true; e.onParried(w.g); } }); assert.ok(amb); assert.ok(e.hp < e.maxHp * 0.5);
});
