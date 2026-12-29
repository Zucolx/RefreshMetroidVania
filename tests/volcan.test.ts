import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { dist2, yawOf, type V3 } from '../src/core/math.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import type { CharId } from '../src/data/characters.ts';
import { SEALED } from '../src/data/story.ts';
import { BONES, FP, GAPS, HATCH, LAIR, LAMPS, LAVA, polar, RAIL, railAt, ROADS, VC } from '../src/data/forge.ts';
import { buildWorld } from '../src/data/world.ts';
import { FatLizard, Golem, Hyena, Lizard } from '../src/sim/enemies/volcano.ts';
import { lampAt } from '../src/sim/cart.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { WolfDragon } from '../src/sim/kits/wolfdragon.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), R = level.regions.find((r) => r.id === 'fragua')!, FIELD: V3 = { x: FP.town[0], y: 9, z: FP.town[1] + 9 };
const BASE = ['intro', 'friends', 'friends2', 'equipo', 'gate:fragua', 'amulet_agua', 'dura'], progress = (...f: string[]): Progress => { const p = newProgress(); for (const k of [...BASE, ...f]) p.flags[k] = true; p.team = ['espadachin', 'maga', 'artificiero']; p.who = 'espadachin'; return p; };
const DONE = ['q_mina', 'gate:mina', 'amulet_magma', 'gate:lagarto', 'arena:lagarto', 'lobo_une'], wolf = (...f: string[]): Progress => { const p = progress(...DONE, ...f); p.team = ['lobodragon', 'maga', 'espadachin']; p.who = 'lobodragon'; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = progress(), enemies = false, at: V3 = FIELD) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(at); }
  get p() { return this.g.player; } get s() { return this.g.story!; } get k() { return this.p.kits.lobodragon as WolfDragon; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, y: 9.1, z: FIELD.z + dz }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 1600) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.2, 0.4); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  walk(to: readonly (readonly number[])[], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.6 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
}
const IN = (o: { x: number; z: number }) => Math.abs(o.x) < 192 && Math.abs(o.z + 432) < 192;

test('Fragua: encaja con Brisaclara sin costuras', () => {
  const home = level.regions.find((r) => r.id === 'brisaclara')!, N = 256; let a = 0; for (let i = 0; i <= N; i++) a = Math.max(a, Math.abs(home.node(i + 32, 0) - R.node(i, N)));
  assert.ok(a < 0.01, `salto de ${a}`); assert.ok(level.inside(0, -248) && level.inside(0, -608) && !level.inside(0, -628) && !level.inside(200, -432));
});
test('Fragua: se recorren andando todos los caminos, de ida y de vuelta', () => {
  const w = new Trip(progress('gate:mina', 'gate:lagarto', 'amulet_magma')), bad: string[] = []; const over = (z: number) => z > -354 && z < -308;
  for (const r of [[[0, -176], ...ROADS[0]], ...ROADS.slice(1)] as number[][][]) for (const q of [r, [...r].reverse()]) { const y = over(q[0][1]) ? 17 : level.height(q[0][0], q[0][1]); w.put({ x: q[0][0], y, z: q[0][1] }); if (!w.walk(q.slice(1), 70)) bad.push(`${q[0].map((v) => v.toFixed(0))} → ${q[q.length - 1].map((v) => v.toFixed(0))}, parado en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.y.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); } assert.deepEqual(bad, []);
});
const GATED = ['escoria', 'ceniza', 'crisol', 'lima'].flatMap((k) => [k, 'vault-' + k]).concat(['garra-ceniza']), INNER = (id: string) => SEALED[id]?.[0] === 'mina' || ['mina', 'brasa', 'hollin', 'magma', 'galeria', 'mesa Boca del volcán', 'mesa Galería superior', 'mesa Cámara del amuleto', 'mesa Galería inferior'].includes(id), DEEP = ['lagarto', 'lobo'];
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: 'mesa ' + t.name })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && !['anchor', 'wisp', 'wind'].includes(p.kind)).map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.kind === 'inspect' && p.id === 'mina' ? 'tablón' : p.id }))].filter((s) => IN(s.o));
test('Fragua: se llega a todo lo de fuera, a nada de lo sellado y nada flota', () => {
  const w = new Trip(), ex = new Explorer(w.g, around(0, -432, 192)).run({ x: 0, y: 8.2, z: -244 }, 24), seen = spots(), bad: string[] = []; assert.ok(seen.length > 45, String(seen.length));
  for (const { n, o, id } of seen) { const tight = id.startsWith('vault') || id.startsWith('garra'), sealed = GATED.includes(id) || DEEP.includes(id) || INNER(id) || n.startsWith('geyser'); if (n.startsWith('clawwall ceniza')) continue; if (ex.near(o, tight ? 1.4 : 2.6, tight ? 1 : 2.4) === sealed) bad.push(`${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN(o)) { const y = w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99; if (Math.abs(y - o.y) > 0.35) bad.push('flota: ' + o.name); }
  for (const t of level.tables) if (IN(t)) { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); if (Math.max(...h) - Math.min(...h) > 0.7) bad.push(`mesa en cuesta: ${t.name} ${(Math.max(...h) - Math.min(...h)).toFixed(2)}`); }
  assert.deepEqual(bad, []); const high = [...ex.reached].filter((s) => IN(s) && Math.max(Math.abs(s.x), Math.abs(s.z + 432)) > 180 && s.z < -284 && !(s.x < -170 && s.z > -378 && s.z < -344)); assert.equal(high.length, 0, `se trepa a las cumbres: ${high.slice(0, 3).map((s) => `${s.x},${s.y.toFixed(0)},${s.z}`)}`);
});
test('Volcán: con la mina abierta se llega a todas las galerías, y con el tapón, a la cámara', () => {
  const w = new Trip(progress('gate:mina')); let ex = new Explorer(w.g, around(0, -432, 192)).run({ x: 0, y: 9.2, z: -348 }, 24); const near = () => spots().filter(({ id, n }) => INNER(id) && !n.startsWith('gem')).filter(({ o }) => !ex.near(o, 2.8)).map((s) => s.n); assert.deepEqual(near(), []); assert.ok(!ex.near(level.npcs.find((n) => n.id === 'lobo')!, 3), 'el tapón corta el paso');
  for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); ex = new Explorer(w.g, around(0, -432, 192)).run({ x: 0, y: 9.2, z: -348 }, 24); assert.deepEqual(spots().filter(({ id }) => (DEEP.includes(id) || GATED.includes(id)) && !id.startsWith('garra')).filter(({ o }) => !ex.near(o, 2.8)).map((s) => s.n), []);
});
test('Fragua: hay sitio para las monturas y no quedan llanos vacíos', () => {
  const T = level.trees.filter((t) => IN(t) && Math.max(Math.abs(t.x), Math.abs(t.z + 432)) < 150); let min = 99; for (const a of T) for (const b of T) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); assert.ok(min > 5.5, `árboles a ${min.toFixed(1)} m`); assert.ok(T.length > 45, `${T.length} árboles`);
  const all = [...level.props, ...level.tables, ...level.npcs, ...level.spawns, ...level.buildings.filter((b) => b.type !== 'volcano')].filter(IN), bad: string[] = []; for (let x = -140; x <= 140; x += 20) for (let z = -524; z <= -224; z += 20) if (Math.hypot(x - VC.x, z - VC.z) < 74 || z > -350) if (Math.hypot(x, z - VC.z) > 134 || Math.hypot(x, z - VC.z) < 74) if (!all.some((o) => Math.hypot(o.x - x, o.z - z) < 58)) bad.push(`${x}, ${z}`); assert.deepEqual(bad, []);
});

const safe = (w: Trip) => { w.p.hp = w.p.maxHp; w.p.invulnT = 1; };
test('mina: Brok abre el portón, y el desprendimiento cede con una bomba', () => {
  const d = progress(); delete d.flags['gate:fragua']; const w = new Trip(d, false, { x: 0, y: 8, z: -164 }), o = w.prop('rubble', 'fragua'); assert.ok(!o.on && w.s.quests().some((q) => q.id === 'fragua' && !q.done)); assert.ok(!w.walk([[0, -184]], 3), 'cerrado'); w.g.blast({ x: o.pos.x, y: o.pos.y + 1, z: o.pos.z + 2 }, { r: 4, damage: 40, knock: 5, source: 'bomba' }); w.run(0.2); assert.ok(o.on && w.s.has('gate:fragua')); w.put({ x: 0, y: 8, z: -164 }); assert.ok(w.walk([[0, -184], [0, -248]], 8), 'abierto');
  const g = w.prop('minedoor', 'mina'); assert.ok(!g.on); w.npc('brok'); assert.ok(w.s.has('gate:mina') && g.on, 'la mina se abre'); assert.ok(w.s.quests().some((q) => q.id === 'magma' && !q.done));
});
test('lava: quema y devuelve a suelo firme; con el amuleto de magma cuaja bajo los pies', () => {
  const at = { x: FP.pool[0] + 21, y: 10.4, z: FP.pool[1] }, w = new Trip(progress(), false, at); w.run(0.5); const hp = w.p.hp; w.cam = yawOf(-1, 0); w.inp.stick = { x: 0, y: 1 }; w.run(1.6); w.inp.stick = { x: 0, y: 0 }; assert.ok(w.p.hp < hp, 'quema'); w.run(0.4); assert.ok(level.lava(w.p.pos.x, w.p.pos.z) < w.p.pos.y, 'vuelve a tierra');
  const m = new Trip(progress('amulet_magma'), false, at); m.run(0.5); const h2 = m.p.hp; assert.ok(m.walk([[FP.pool[0] + 4, FP.pool[1]]], 8), 'cruza'); assert.equal(m.p.hp, h2); assert.ok(m.ev.includes('basalt')); m.put({ x: FP.pool[0] + 14, y: 9, z: FP.pool[1] }); m.p.pos.y = 9.4; m.run(4.5); assert.ok(m.p.hp < h2, 'parado, el basalto se deshace');
});
test('tapón de magma: solo lo enfría quien lleva el amuleto', () => {
  const [x, z] = polar(-2.31, 78), at = { x, y: 10, z }, w = new Trip(progress('gate:mina'), false, at); w.run(2.5); assert.ok(!w.prop('plug', 'lagarto').on); const m = new Trip(progress('gate:mina', 'amulet_magma'), false, at); m.run(2.2); assert.ok(m.prop('plug', 'lagarto').on && m.s.has('gate:lagarto'));
});
test('respiradero: avisa, sopla, lanza al jugador y daña a los enemigos', () => {
  const w = new Trip(progress('gate:mina')), o = w.g.props.list.find((p) => p.def.kind === 'geyser' && p.def.id.startsWith('inf-1'))!; w.put(o.pos); const e = w.g.spawn({ type: 'golem', x: o.pos.x + 0.6, y: o.pos.y + 0.1, z: o.pos.z }); C.enemies.frozen = true; let top = 0; w.run(6.5, () => { top = Math.max(top, w.p.pos.y - o.pos.y); }); assert.ok(w.ev.includes('geyser:aviso') && w.ev.includes('geyser:sopla')); assert.ok(top > 4.5, `sube ${top.toFixed(1)}`); assert.ok(e.hp < e.maxHp);
});
test('vagoneta: recorre la vía saltando los huecos, golpea los faroles y vuelve', () => {
  const w = new Trip(progress('gate:mina', 'q_vagoneta')); w.put(w.prop('cart', 'mina').pos, 0.5, 0); w.tap('item', 0.2); assert.ok(w.p.cart, 'sube'); let n = 0; const drive = () => { const c = w.p.cart; if (!c) return; const g = c.gapAhead(); if (g !== null && g > 0 && g < c.v * 0.1 + 0.4 && !c.air) w.inp.tap('jump'); if (c.reach() >= 0) w.inp.tap('attack'); }; while (w.p.cart && n++ < 1800) { drive(); w.run(STEP); } assert.ok(!w.p.cart, 'llega'); assert.ok(n * STEP > 8 && n * STEP < 22, `tarda ${(n * STEP).toFixed(1)} s`); assert.ok(dist2(w.p.pos, w.prop('cartstop', 'mina').pos) < 5); assert.ok(w.s.has('vagoneta_5'), 'los cinco faroles'); w.run(0.3); assert.ok(w.p.hp >= w.p.maxHp, `${w.p.hp} de ${w.p.maxHp}: ${w.ev.filter((k) => /haz|hurt/.test(k))}`);
  w.put(w.prop('cartstop', 'mina').pos, 0.5, 0); w.tap('item', 0.2); assert.equal((w.p.cart as { dir: number } | null)?.dir, -1); n = 0; while (w.p.cart && n++ < 1800) { drive(); w.run(STEP); } assert.ok(dist2(w.p.pos, w.prop('cart', 'mina').pos) < 5, 'y al revés'); w.npc('picapedrero'); assert.ok(w.s.has('vagoneta_fin') && w.s.data.taken['gem:tolva']);
  const f = new Trip(progress('gate:mina')); f.put(f.prop('cart', 'mina').pos, 0.5, 0); f.tap('item', 0.2); f.run(9); assert.ok(!f.p.cart && f.ev.includes('cart:sinvia'), 'sin saltar, se cae'); assert.ok(dist2(f.p.pos, f.prop('cart', 'mina').pos) < 5, 'y vuelve a la estación');
  assert.ok(RAIL.len > 150 && GAPS.every(([a, b]) => b - a < 6.5) && LAMPS.every((_, i) => lampAt(i).y > LAVA + 4)); for (let s = 0; s < RAIL.len; s += 2) { const q = railAt(s).p; assert.ok(level.height(q.x, q.z) < q.y + 0.4, `la vía se hunde en ${s}`); }
});
test('lagarto: escupe, se atraganta si le golpean la garganta y panza arriba duele más', () => {
  const w = new Trip(), e = w.foe('lizard', 5, 0, false) as Lizard; e.onHurt(w.g); let burned = false; const hp = w.p.hp; for (let t = 0; t < 14 && !burned; t += 0.1) { w.run(0.1); burned = w.p.hp < hp; } assert.ok(burned && w.ev.includes('fire:soplo'), 'la llamarada quema'); let ok = false; for (let t = 0; t < 40 && !ok; t += STEP) { safe(w); w.p.invulnT = 0; w.run(STEP); if (e.state === 'windup' && e.parryT > 0 && dist2(e.pos, w.p.pos) < 3.2) { w.p.yaw = yawOf(e.pos.x - w.p.pos.x, e.pos.z - w.p.pos.z); w.tap('attack', 0.15); ok = (e.state as string) === 'choke'; } } assert.ok(ok, 'se atraganta'); const h = e.hp; e.takeDamage(10, { x: 0, z: 0 }, 0, w.g, { source: 'espada' }); assert.equal(h - e.hp, 15);
});
test('gólem: quema de cerca, estalla al caer y con agua se vuelve piedra', () => {
  const w = new Trip(), e = w.foe('golem', 2, 0, false) as Golem; e.onHurt(w.g); w.run(0.4); assert.ok(w.p.hp < w.p.maxHp, 'aura'); safe(w); w.put(FIELD, 0, -3); const o = w.foe('lizard', 4, 1.4); e.takeDamage(999, { x: 0, z: 0 }, 0, w.g, { source: 'espada' }); assert.ok(!e.dead && e.state === 'fuse', 'cuenta atrás'); C.enemies.frozen = false; w.p.pos.z -= 6; w.run(2.3); assert.ok(e.dead && w.ev.includes('blast:fuego')); assert.ok(o.dead || o.hp < o.maxHp, 'y alcanza a los demás');
  const c = w.foe('golem', 3) as Golem; c.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'agua' }); assert.ok(c.cold); c.takeDamage(999, { x: 0, z: 0 }, 0, w.g, { source: 'espada' }); assert.ok(c.dead, 'se desmorona sin estallar');
});
test('hiena: su zarpazo se para, embiste en línea y se estampa', () => {
  const w = new Trip(), e = w.foe('hyena', 6, 0, false) as Hyena; e.onHurt(w.g); assert.ok(w.ev.length >= 0); let par = false, dash = false; for (let t = 0; t < 40 && !(par && dash); t += STEP) { safe(w); w.p.invulnT = 0; w.run(STEP); if (e.state === 'charge') dash = true; if (e.hp < 40) e.hp = e.maxHp; if (!par && e.state === 'windup' && e.parryT > 0) { w.p.yaw = yawOf(e.pos.x - w.p.pos.x, e.pos.z - w.p.pos.z); w.tap('attack', 0.15); par = w.ev.includes('parry'); } } assert.ok(par, 'parry'); assert.ok(dash, 'embestida');
});
const fight = (d = progress('gate:mina', 'amulet_magma', 'gate:lagarto', 'lagarto_listo')) => { const w = new Trip(d); w.put({ x: LAIR.x + 6, y: 9, z: LAIR.z + 6 }); w.run(1.6); const b = w.g.enemies.find((e) => e instanceof FatLizard) as FatLizard; return { w, b }; };
test('Gran Lagarto: usa todos sus ataques, rebota, deja fuego, tira rocas y no sale de su cámara', () => {
  const { w, b } = fight(); assert.ok(b && b.boss, 'aparece'); const seen = new Set<string>(); let far = 0, rocks = 0, rings = 0, fire = 0; for (let t = 0; t < 75; t += STEP) { safe(w); if (Math.floor(t * 2) !== Math.floor((t - STEP) * 2)) { const a = t * 0.5; w.p.pos.x += Math.sin(a) * 0; } w.cam = yawOf(LAIR.x - w.p.pos.x, LAIR.z - w.p.pos.z) + 1.4; w.inp.stick = { x: 0, y: t % 3 < 2 ? 0.8 : 0 }; w.run(STEP); seen.add(b.state); far = Math.max(far, dist2(b.pos, LAIR)); rocks = Math.max(rocks, b.rocks.length); rings = Math.max(rings, b.rings.length); fire = Math.max(fire, w.g.zones.filter((z) => z.kind === 'fuego' && z.hostile).length); if (t > 40 && !b.rage) b.hp = Math.min(b.hp, b.maxHp / 2 - 1); }
  for (const s of ['sleep', 'wake', 'curl', 'roll', 'dizzy', 'inhale', 'flame', 'pant', 'crouch', 'leap', 'land', 'tailup', 'roar']) assert.ok(seen.has(s), `no hace ${s}: ${[...seen]}`); assert.ok(far < 20.5, `llega a ${far.toFixed(1)}`); assert.ok(rocks >= 3 && rings >= 1 && fire >= 4, `${rocks} rocas, ${rings} olas, ${fire} llamas`); assert.ok(b.rage);
});
test('Gran Lagarto: acorazado casi no nota nada, el agua en la boca lo apaga y un escudo lo frena', () => {
  const { w, b } = fight(); w.run(2); b.state = 'curl'; b.timer = 9; let h = b.hp; b.takeDamage(100, { x: 0, z: 0 }, 0, w.g, { source: 'espada' }); assert.equal(h - b.hp, 35); b.state = 'inhale'; b.timer = 1; b.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'agua' }); assert.equal(b.state, 'doused'); h = b.hp; b.takeDamage(100, { x: 0, z: 0 }, 0, w.g, { source: 'espada' }); assert.equal(h - b.hp, 150); assert.ok(b.note);
  b.state = 'roll'; b.timer = 9; b.roll = 15; b.heading = yawOf(w.p.pos.x - b.pos.x, w.p.pos.z - b.pos.z); w.p.yaw = b.heading + Math.PI; w.p.invulnT = 0; w.inp.hold('special'); let stop = false; for (let t = 0; t < 3 && !stop; t += STEP) { w.p.yaw = yawOf(b.pos.x - w.p.pos.x, b.pos.z - w.p.pos.z); w.run(STEP); stop = (b.state as string) === 'dizzy'; } w.inp.hold('special', false); assert.ok(stop, 'el escudo lo para');
});
test('Gran Lagarto: al caer rueda hasta la pared, el techo lo entierra y llega el Lobo-Dragón', () => {
  const { w, b } = fight(); w.run(2); b.takeDamage(99999, { x: 0, z: 0 }, 0, w.g, { source: 'espada' }); assert.ok(!b.dead && b.state === 'finale'); let n = 0; while (!w.s.busy && n++ < 700) { safe(w); w.run(STEP); } assert.ok(b.dead && w.s.has('arena:lagarto')); let seen = false; n = 0; while (w.s.busy && n++ < 900) { w.tap('jump', 0.1); seen ||= w.s.wolfHere && w.s.present(level.npcs.find((k) => k.id === 'lobo')!); } assert.ok(seen, 'se ve al Lobo-Dragón'); assert.ok(w.s.has('lobo_une') && w.s.roster.includes('lobodragon') && !w.s.wolfHere);
  w.npc('brok'); assert.ok(w.s.has('fragua_viva')); w.put(w.prop('anvil', 'brok').pos, 1.4, 0); w.tap('item', 0.1); assert.equal(w.s.request, 'anvil'); w.s.request = null; w.npc('runa'); for (const id of Object.keys(HATCH)) { w.put(w.prop('cria', id).pos, 1, 0); w.tap('item', 0.2).finish(); assert.ok(w.s.has('cria:' + id), id); } w.npc('runa'); assert.ok(w.s.has('crias_fin') && w.s.has('fragua_fin')); assert.ok(w.s.gaze <= 1);
});
test('Gran Lagarto: si caes, la pelea se rehace al volver', () => { const { w } = fight(); w.run(1); w.p.team = ['espadachin']; w.p.hurt(9999, LAIR as unknown as V3, w.g); w.run(3.5); assert.ok(!w.g.enemies.some((e) => e instanceof FatLizard)); w.put({ x: LAIR.x + 6, y: 9, z: LAIR.z + 6 }); w.run(1.6); assert.ok(w.g.enemies.some((e) => e instanceof FatLizard), 'vuelve a esperar'); });

test('Lobo-Dragón: tres zarpazos, el calor sube y a tope entra en furia', () => {
  const w = new Trip(wolf()), e = w.foe('golem', 1.9); e.hp = e.maxHp = 9999; (e as Golem).cold = true; w.p.yaw = 0; for (let i = 0; i < 3; i++) w.tap('attack', 0.3); assert.ok(e.hp <= 9999 - 38, `daño ${9999 - e.hp}`); assert.ok(w.k.heat >= 40 && w.k.heat < 46, `calor ${w.k.heat}`); let n = 0; while (!w.k.furious && n++ < 20) { e.pos.x = w.p.pos.x; e.pos.z = w.p.pos.z + 1.9; w.tap('attack', 0.3); } assert.ok(w.k.furious, 'furia'); w.tap('attack', 0.3); assert.ok(e.burnT > 0, 'quema'); w.run(7); assert.ok(!w.k.furious && w.k.heat < 5, 'se enfría');
});
test('Lobo-Dragón: lanzallamas al soltar, que quema proyectiles y telarañas', () => {
  const w = new Trip(wolf()), e = w.foe('orc', 4); e.hp = e.maxHp = 999; w.p.yaw = 0; w.inp.hold('attack'); w.run(1.1); w.inp.hold('attack', false); w.run(1.5); assert.ok(999 - e.hp > 28 && 999 - e.hp < 60, `daño ${999 - e.hp}`); assert.ok(w.ev.includes('fire:lanzallamas'));
  const o = w.prop('web', 'nido'); w.g.props.blast(w.g, o.pos, 2, 'fuego'); assert.ok(o.on);
});
test('Lobo-Dragón: la zarpada engancha, da tres zarpazos y sale de espaldas; mantenida, llega más lejos', () => {
  const w = new Trip(wolf()), e = w.foe('orc', 6.5); e.hp = e.maxHp = 999; w.p.yaw = 0; w.tap('special', 0.05); let on = false; w.run(1.6, () => { on ||= !!w.k.pounce?.on; if (w.k.pounce?.on) assert.ok(w.k.invulnerable()); }); assert.ok(on, 'se agarra'); assert.equal(999 - e.hp, 21); assert.ok(w.k.pounceCd >= 0 && dist2(w.p.pos, e.pos) > 1.4, 'se aparta de un salto'); w.run(1.5);
  const f = w.foe('orc', 11.5); f.hp = f.maxHp = 999; e.dead = true; w.put(FIELD); w.k.pounceCd = 0; w.hold('special', 0.95); w.run(1.8); assert.equal(999 - f.hp >= 36, true, `daño ${999 - f.hp}`); assert.ok(f.burnT > 0 || f.hp < 960, 'y quema');
});
test('Lobo-Dragón: planea sin amuleto, rebota a zarpazos y corre a cuatro patas dejando fuego', () => {
  const w = new Trip(wolf()); assert.ok(w.k.glides); const e = w.foe('orc', 0.1); e.hp = e.maxHp = 999; w.p.pos.y = e.pos.y + 4; w.p.onGround = false; w.inp.hold('focus'); w.inp.tap('attack'); w.run(0.7); w.inp.hold('focus', false); assert.ok(w.ev.includes('pogo'));
  const r = new Trip(wolf(), false, { x: -4, y: 9, z: -266 }); r.cam = 0; r.inp.stick = { x: 0, y: 1 }; r.tap('dash', 0.35); r.tap('dash', 0.5); assert.ok(r.k.runner, 'a cuatro patas'); r.run(0.6); assert.ok(r.g.zones.some((z) => z.kind === 'fuego' && !z.hostile)); assert.ok(r.p.speed > 20); r.inp.stick = { x: 0, y: 0 }; r.run(0.6); assert.ok(!r.k.runner);
});
test('paredes arañadas: hay una en cada tierra, solo las trepa el Lobo-Dragón y arriba espera un cofre', () => {
  const T = level.props.filter((p) => p.kind === 'clawwall'); assert.deepEqual([...new Set(T.map((p) => level.region(p.x, p.z)!.id))].sort(), level.regions.map((r) => r.id).sort());
  for (const t of T.filter((p) => p.id !== 'galeria')) {
    const c = level.props.find((p) => p.kind === 'chest' && p.id === 'garra-' + t.id)!, s = Math.sin(t.yaw!), k = Math.cos(t.yaw!), go = (d: Progress) => { const w = new Trip(d); w.put({ x: t.x + s * 2.4, y: t.y + 0.6, z: t.z + k * 2.4 }); w.cam = yawOf(-s, -k); w.inp.stick = { x: 0, y: 1 }; let top = -99; w.run(4.5, () => { top = Math.max(top, w.p.pos.y - t.y); if (dist2(w.p.pos, c) < 1.4) w.inp.stick = { x: 0, y: 0 }; }); w.inp.stick = { x: 0, y: 0 }; w.run(0.4); return { w, top }; }; const a = go(wolf()); assert.ok(a.w.p.pos.y > c.y - 0.6, `${t.id}: sube ${a.top.toFixed(1)} de ${t.h}`); assert.ok(dist2(a.w.p.pos, c) < 3, `${t.id}: junto al cofre`); a.w.tap('item', 0.2); assert.ok(a.w.s.data.taken['chest:garra-' + t.id], `${t.id}: lo abre`); assert.ok(go(progress()).top < 3, `${t.id}: los demás no`);
  }
});
test('Lobo-Dragón: se guarda y se carga en el equipo', () => { const w = new Trip(wolf()); w.s.save(); const d = readProgress(JSON.stringify(w.s.data))!; const v = new Trip(d); assert.equal(v.p.who, 'lobodragon' as CharId); assert.ok(v.s.roster.includes('lobodragon')); assert.equal(v.p.maxHp, 105 + v.p.bonusHp); });
void BONES;
