import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { dist2, yawOf, type V3 } from '../src/core/math.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import type { CharId } from '../src/data/characters.ts';
import { SEALED } from '../src/data/story.ts';
import { PASS, RIFT } from '../src/data/forge.ts';
import { BURROW, CLIFF, LANE, MP, NEST, riftX, ROADS, SEA, SHELLS } from '../src/data/moor.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Armadillo, Eagle, Scorpion, Troll } from '../src/sim/enemies/wasteland.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), R = level.regions.find((r) => r.id === 'paramo')!, FIELD: V3 = { x: -394, y: 30, z: -461 };
const progress = (...f: string[]): Progress => { const p = trialProgress(TRIALS.find((t) => t.id === 'paramo')!); for (const k of f) p.flags[k] = true; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = progress(), enemies = false, at: V3 = FIELD) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(at); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe<T>(type: EnemyType, dz: number, dx = 0, frozen = true): T { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, y: 30.1, z: FIELD.z + dz }); this.run(0.05); return e as T; }
  finish() { let n = 0; while (this.s.busy && n++ < 1600) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.2, 0.4); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  use(kind: string, id: string, dx = 1.2, dz = 0) { this.put(this.prop(kind, id).pos, dx, dz); return this.tap('item', 0.2).finish(); }
  walk(to: readonly (readonly number[])[], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.8 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
}
const IN = (o: { x: number; z: number }) => Math.abs(o.x + 384) < 192 && Math.abs(o.z + 432) < 192, up = (o: { x: number; z: number }, dx = 0, dz = 0): V3 => ({ x: o.x + dx, y: level.height(o.x + dx, o.z + dz), z: o.z + dz });

test('Páramo: encaja con la Fragua sin costuras', () => {
  const f = level.regions.find((r) => r.id === 'fragua')!, N = 256; let a = 0; for (let j = 0; j <= N; j++) a = Math.max(a, Math.abs(f.node(0, j) - R.node(N, j)));
  assert.ok(a < 0.01, `salto de ${a}`); assert.ok(level.inside(-200, -448) && level.inside(-560, -432) && level.inside(-572, -432) && !level.inside(-384, -240));
});
test('Páramo: se recorren andando todos los caminos, la grieta y el paso, de ida y de vuelta', () => {
  const w = new Trip(), bad: string[] = []; for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const cut = (r: number[][]) => r.filter(([x]) => x > -566);
  for (const r of [...ROADS.map(cut), RIFT.map(([x, z]) => [x, z]), PASS.map(([x, z]) => [x, z]), BURROW.path.map(([x, z]) => [x, z])]) for (const q of [r, [...r].reverse()]) { const under = r[0][0] === BURROW.path[0][0]; const y = under ? (q[0][0] === r[0][0] ? BURROW.path[0][2] : BURROW.path[4][2]) : level.height(q[0][0], q[0][1]); w.put({ x: q[0][0], y, z: q[0][1] }); if (!w.walk(q.slice(1), 95)) bad.push(`${q[0].map((v) => v.toFixed(0))} → ${q[q.length - 1].map((v) => v.toFixed(0))}, parado en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.y.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); } assert.deepEqual(bad, []);
});
const SHUT = (id: string) => id in SEALED && !['bodega-barco'].includes(id), AIR = ['garra-paramo'], tight = (id: string) => /^vault|^garra|hornacina|bodega-barco/.test(id);
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: 'mesa ' + t.name })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && !['anchor', 'wisp', 'wind', 'score'].includes(p.kind)).map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.id }))].filter((s) => IN(s.o));
const SOUTH = ['mesa Camino de la costa', 'paso-puerto', 'botella', 'cala', 'mirador-mar'];
test('Páramo: desde la grieta se llega a todo, menos a lo sellado; la costa espera al amuleto', () => {
  const w = new Trip(), ex = new Explorer(w.g, around(-384, -432, 192)).run({ x: -226, y: 19, z: -450 }, 24), seen = spots(), bad: string[] = []; assert.ok(seen.length > 45, String(seen.length));
  for (const { n, o, id } of seen) { const sealed = SHUT(id) && !n.startsWith('mesa') || id === 'bodega-barco' || SOUTH.includes(id) || AIR.includes(id); if (ex.near(o, tight(id) ? 1.3 : 2.6, tight(id) ? 1.2 : 2.4) === sealed) bad.push(`${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN(o)) { const y = w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99; if (Math.abs(y - o.y) > 0.35) bad.push('flota: ' + o.name); }
  for (const t of level.tables) if (IN(t)) { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); if (Math.max(...h) - Math.min(...h) > 0.7) bad.push(`mesa en cuesta: ${t.name}`); }
  const all = [...ex.reached].filter(IN); if (all.some((s) => s.x < -500)) bad.push('se pasa por encima de la muralla'); const high = all.filter((s) => Math.abs(s.z + 432) > 178 || s.x < -470 && s.x > -496 && s.y > 40); if (high.length) bad.push(`se trepa a ${high[0].x}, ${high[0].y.toFixed(0)}, ${high[0].z}`); assert.deepEqual(bad, []);
});
test('Páramo: con todo abierto se llega también a la costa y a las casetas, y hay sitio para montar', () => {
  const w = new Trip(progress('amulet_arena')); for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const ex = new Explorer(w.g, around(-384, -432, 192)).run({ x: MP.stop[0], y: 20, z: MP.stop[1] }, 24); assert.deepEqual(spots().filter(({ id }) => (SOUTH.includes(id) || SHUT(id) || id === 'bodega-barco') && !AIR.includes(id)).filter(({ o, id }) => !ex.near(o, tight(id) ? 1.6 : 2.8)).map((s) => s.n), []);
  const T = level.trees.filter((t) => IN(t) && Math.max(Math.abs(t.x + 384), Math.abs(t.z + 432)) < 155); for (const a of T) for (const b of T) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 5.5); assert.ok(T.length > 60, String(T.length));
});
test('térmica: con el amuleto de viento sube al risco de las águilas y se planea hasta arriba', () => {
  const w = new Trip(), t = w.prop('wind', 'termica'); w.put(t.pos); w.run(0.3); let n = 0; while (w.p.pos.y < CLIFF.y + 6 && n++ < 900) w.run(STEP); assert.ok(w.p.pos.y > CLIFF.y + 5, `sube a ${w.p.pos.y}`); w.cam = yawOf(CLIFF.x - w.p.pos.x, CLIFF.z - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; w.inp.hold('jump'); n = 0; while (!w.p.onGround && n++ < 900) w.run(STEP); assert.ok(Math.abs(w.p.pos.y - CLIFF.y) < 0.6 && Math.hypot(w.p.pos.x - CLIFF.x, w.p.pos.z - CLIFF.z) < CLIFF.r + 0.5, `aterriza en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.y.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`);
});
test('mar: se nada, no se muere y se vuelve por la cala', () => {
  assert.equal(level.water(-560, -432 + 60), SEA); const w = new Trip(progress('gate:costa')); w.p.pos = { x: -560, y: 1, z: MP.cove[1] - 30 }; w.run(1.2); assert.ok(w.p.swim !== null && !w.p.dead); assert.ok(w.walk([[-562, MP.cove[1] - 4], [-554, MP.cove[1]]], 30), 'llega a la cala'); assert.ok(w.p.swim === null);
});

test('armadillo: se encoge, rueda, cerrado casi no nota los golpes y acaba mareado', () => {
  const w = new Trip(), e = w.foe<Armadillo>('armadillo', 8, 0, false); let n = 0; while (!e.balled && n++ < 400) w.run(STEP); assert.equal(e.state, 'curl'); while ((e.state as string) !== 'roll' && n++ < 600) w.run(STEP); w.p.pos.x += 12; const hp = e.hp; e.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'sword' }); assert.ok(hp - e.hp <= 6 && hp - e.hp > 0); const h2 = e.hp; e.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'explosion' }); assert.ok(h2 - e.hp >= 19, 'la explosión lo atraviesa'); n = 0; while ((e.state as string) !== 'dizzy' && n++ < 600) w.run(STEP); assert.equal(e.state, 'dizzy');
});
test('armadillo: un golpe lo lanza como un bolo contra otro enemigo', () => {
  const w = new Trip(), e = w.foe<Armadillo>('armadillo', 2.2), t = w.foe<Troll>('troll', 13, 1.2); e.state = 'curl'; e.timer = 9; C.enemies.frozen = false; t.state = 'recover'; t.timer = 9; w.p.yaw = 0; w.cam = 0; w.tap('attack', 0.3); assert.equal(e.state, 'bowl'); let n = 0; const hp = t.hp; while (t.hp === hp && n++ < 200) w.run(STEP); assert.ok(hp - t.hp >= 30, `le quita ${hp - t.hp}`); assert.ok(t.stun > 1); assert.ok(w.p.hp === w.p.maxHp);
});
test('peñascos: las bombas no pueden; un armadillo lanzado, sí', () => {
  const w = new Trip(), o = w.prop('boulder', 'hornacina'), f = { x: Math.sin(o.def.yaw!), z: Math.cos(o.def.yaw!) }; w.g.props.blast(w.g, o.pos, 6, 'bomba'); assert.ok(!o.on); const e = w.g.spawn({ type: 'armadillo', x: o.pos.x + f.x * 9 + f.z * 1.4, z: o.pos.z + f.z * 9 - f.x * 1.4, y: o.pos.y + 0.3 }) as Armadillo; w.put(o.pos, f.x * 11, f.z * 11); e.launch({ x: -f.x, z: -f.z }, w.g); w.run(1.2); assert.ok(o.on && w.s.has('gate:hornacina')); w.use('chest', 'hornacina', f.x * 1.1, f.z * 1.1); assert.ok(w.prop('chest', 'hornacina').on);
});
test('troll: se cura si lo dejas, el barrido se para y el garrotazo se salta', () => {
  const w = new Trip(), e = w.foe<Troll>('troll', 16, 0, false); e.hp = 60; e.calm = 0; w.g.player.pos.x += 34; w.run(2.6); assert.ok(e.hp < 62); w.run(2); assert.ok(e.hp > 64, `vida ${e.hp}`); assert.ok(e.heavy);
  const a = new Trip(), t = a.foe<Troll>('troll', 2.4); C.enemies.frozen = false; t.state = 'windup'; t.slam = false; t.timer = 0.2; a.run(0.05); assert.ok(t.parryT > 0); a.p.yaw = 0; a.tap('attack', 0.25); assert.equal(a.p.hp, a.p.maxHp); assert.equal(t.state, 'recover');
  const b = new Trip(), u = b.foe<Troll>('troll', 2.4); C.enemies.frozen = false; u.state = 'windup'; u.slam = true; u.timer = 0.35; b.inp.hold('jump'); b.run(0.7); assert.equal(b.p.hp, b.p.maxHp, 'en el aire no llega'); const c = new Trip(), v = c.foe<Troll>('troll', 2.4); C.enemies.frozen = false; v.state = 'windup'; v.slam = true; v.timer = 0.2; c.run(0.6); assert.ok(c.p.hp < c.p.maxHp);
});
test('águila: planea arriba, chilla, se lanza y sube; un golpe a tiempo la tira al suelo', () => {
  const w = new Trip(), e = w.g.spawn({ type: 'eagle', x: FIELD.x + 5, y: 38, z: FIELD.z + 5 }) as Eagle; let n = 0; while (e.state !== 'aim' && n++ < 900) w.run(STEP); assert.equal(e.state, 'aim'); assert.ok(e.pos.y > w.p.pos.y + 3); while ((e.state as string) !== 'dive' && n++ < 1200) w.run(STEP); while ((e.state as string) === 'dive' && n++ < 1500) w.run(STEP); assert.ok(w.p.hp < w.p.maxHp, 'quieto, te da'); assert.ok(w.ev.includes('howl:aguila'));
  e.state = 'dive'; e.onParried(w.g); assert.equal(e.state, 'down'); w.run(0.9); assert.ok(e.pos.y < w.p.pos.y + 1.2, `en el suelo: ${e.pos.y}`); w.run(1.6); assert.ok(e.flying);
});

const nest = (f: string[] = ['q_rueda']) => { const w = new Trip(progress(...f), false, { x: NEST.x, y: NEST.y, z: NEST.z - 14 }); w.run(1.5); return { w, b: w.g.enemies.find((e) => e.type === 'scorpion') as Scorpion }; };
test('Escorpión: duerme enterrado, despierta y hace su ciclo entero', () => {
  const { w, b } = nest(); assert.ok(b && b.state === 'sleep' && b.buried); C.debug.godMode = true; const seen = new Set<string>(); for (let i = 0; i < 60 * 40; i++) { w.run(STEP); seen.add(b.state); if (i % 200 === 0) w.put({ x: NEST.x + Math.sin(i) * 8, y: NEST.y, z: NEST.z + Math.cos(i) * 8 }); } for (const s of ['wake', 'stalk', 'pinchup', 'pinch', 'mark', 'sting', 'stuck', 'dig', 'under', 'tremble', 'burst']) assert.ok(seen.has(s), `le falta ${s}: ${[...seen]}`); assert.ok(dist2(b.pos, NEST) < 18.5); assert.ok(!seen.has('spit'), 'el veneno, solo furioso');
});
test('Escorpión: atascado recibe más, enterrado solo le llegan temblores, y la explosión lo saca', () => {
  const { w, b } = nest(); b.state = 'rest'; b.timer = 5; b.deep = 0; const hit = (src: string) => { const h = b.hp; b.takeDamage(100, { x: 0, z: 0 }, 0, w.g, { source: src }); return h - b.hp; }, base = hit('sword'); b.state = 'stuck'; b.timer = 5; assert.ok(Math.abs(hit('sword') / base - 1.5) < 0.02); b.state = 'under'; b.timer = 5; assert.equal(hit('sword'), 0); assert.ok(b.concealed); assert.ok(hit('arena') > 0); assert.equal(b.state, 'dazed'); b.state = 'under'; b.timer = 5; assert.ok(hit('bomba') > 0); b.state = 'pinchup'; b.onParried(w.g); assert.equal(b.state, 'dazed');
});
test('Escorpión: a media vida se enfurece y escupe veneno; al caer se vuelca y deja el amuleto', () => {
  const { w, b } = nest(); C.debug.godMode = true; w.run(4); b.hp = b.maxHp * 0.49; const seen = new Set<string>(); for (let i = 0; i < 60 * 30 && !(b.rage && seen.has('spit')); i++) { w.run(STEP); seen.add(b.state); } assert.ok(b.rage && seen.has('roar') && seen.has('spit')); assert.ok(!w.prop('amulet', 'arena').on);
  b.state = 'rest'; b.timer = 3; b.takeDamage(9999, { x: 0, z: 0 }, 0, w.g, { source: 'sword' }); assert.equal(b.state, 'finale'); assert.ok(!b.dead); w.run(4.5).finish(); assert.ok(b.dead && w.s.has('arena:escorpion')); w.put(w.prop('amulet', 'arena').pos); w.run(0.4).finish(); assert.ok(w.s.has('amulet_arena'));
});
test('amuleto de arena: comparte pétalo con el de fuego, el remolino te sigue y barre la duna', () => {
  const w = new Trip(progress('amulet_arena', 'amulet_fuego')); w.s.data.off = ['arena']; w.s.toggleAmulet('arena'); assert.ok(w.p.amulets.has('arena') && !w.p.amulets.has('fuego')); const e = w.foe<Troll>('troll', 3); w.p.mana = w.p.maxMana; w.tap('burst', 0.2); const h = e.hp; assert.ok(e.maxHp - h >= 50); const z = w.g.zones.find((q) => q.kind === 'arena')!; assert.ok(z); w.run(1.6); assert.ok(e.hp < h, 'el remolino desgasta'); w.p.pos.x += 5; w.run(0.1); assert.ok(dist2(z.pos, w.p.pos) < 0.5); w.run(4); assert.ok(z.dead);
  const d = w.prop('drift', 'costa'); w.g.props.blast(w.g, d.pos, 7, 'explosion'); assert.ok(!d.on, 'una explosión corriente no basta'); w.put(d.pos, 7, -0.6); w.p.mana = w.p.maxMana; w.tap('burst', 0.3); assert.ok(d.on && w.s.has('gate:costa'));
});

test('bolera: golpear a Canto lo echa a rodar, los huesos se empujan entre ellos y diez dan la gema', () => {
  const w = new Trip(), B = () => w.g.bowling; w.npc('grum'); assert.ok(w.s.has('q_bolos')); const throwIt = (dx: number) => { let n = 0; while ((B().state !== 'ready' || B().rack < 1) && n++ < 900) w.run(STEP); w.put({ x: LANE.x + dx, y: LANE.y, z: LANE.z0 - 1.3 }); w.p.yaw = w.cam = yawOf(-dx, 1.3); w.tap('attack', 0.4); return B(); };
  assert.equal(throwIt(0).state, 'roll'); w.run(1.6); const first = B().fallen; assert.ok(first >= 6 && first < 10, `de frente caen ${first}`); w.run(1.5); let best = 0; for (const dx of [0, 0.3, 0.09, -0.09, 0.2, -0.2]) { throwIt(dx); w.run(3.2); if (w.s.has('bolos_10')) break; best = Math.max(best, B().fallen); } assert.ok(w.s.has('bolos_10'), `nadie tumba los diez (mejor: ${best})`); w.npc('grum'); assert.ok(w.s.has('bolos_fin') && w.s.data.taken['gem:grum']);
});
test('historia: la rueda, las caracolas, la costa y el cierre del Páramo', () => {
  const w = new Trip(progress(), false, up({ x: MP.stop[0], z: MP.stop[1] })); w.run(0.3); assert.ok(w.s.has('paramo_visto')); w.npc('salmuera'); assert.ok(w.s.has('q_rueda')); const shop = w.prop('shop', 'tienda-paramo'); w.put(shop.pos, 0.6); w.run(0.1); assert.notEqual(w.s.near?.name, 'Tienda');
  w.put(w.prop('relic', 'rueda').pos); w.run(0.2); assert.ok(!w.s.has('rueda'), 'antes, los trolls'); w.s.flag('camp:m1'); w.run(0.3).finish(); assert.ok(w.s.has('rueda')); w.npc('salmuera'); assert.ok(w.s.has('rueda_puesta')); w.put(shop.pos, 0.6); w.run(0.1); assert.equal(w.s.near?.name, 'Tienda');
  w.npc('caliza'); w.s.flag('gate:costa'); for (const id of Object.keys(SHELLS)) { w.use('shell', id, -0.6, 0.8); assert.ok(w.s.has('caracola:' + id), id); } w.npc('caliza'); assert.ok(w.s.has('caracolas_fin')); w.s.flag('arena:escorpion'); w.s.flag('amulet_arena'); assert.ok(!w.s.has('paramo_fin')); const g0 = w.s.gaze; w.put(up({ x: MP.look[0], z: MP.look[1] })); w.run(0.5).finish(); assert.ok(w.s.has('costa_vista') && w.s.has('paramo_fin')); assert.ok(w.s.gaze > g0 || g0 === 1); w.run(1); for (const q of w.s.quests()) if (['grieta', 'rueda', 'escorpion', 'costa', 'caracolas'].includes(q.id)) assert.ok(q.done, q.title);
});
test('la grieta se abre al vencer al Gran Lagarto, y una partida que ya lo venció la encuentra abierta', () => {
  const old = progress(); delete old.flags['gate:brecha']; delete old.flags.paramo_visto; assert.ok(new Trip(old).prop('breach', 'brecha').on); const f = progress(); for (const k of ['gate:brecha', 'arena:lagarto', 'lobo_une', 'fragua_viva', 'fragua_fin']) delete f.flags[k]; f.team = ['espadachin', 'maga', 'artificiero']; f.who = 'espadachin'; const w = new Trip(f, false, { x: -60, y: 10, z: -472 }); assert.ok(!w.prop('breach', 'brecha').on); const a = level.arenas.find((k) => k.id === 'lagarto')!; w.s.arenaWon(a); w.finish(); assert.ok(w.s.has('lobo_une') && w.prop('breach', 'brecha').on);
});
test('portón de huesos: por el norte está atrancado; por el sur se abre y une el Páramo con la Fragua', () => {
  const w = new Trip(), o = w.prop('bonegate', 'huesos'); w.put(o.pos, 2.2); w.run(0.1); assert.equal(w.s.near?.label, 'Examinar'); w.put(o.pos, -2.4); w.run(0.1); assert.equal(w.s.near?.label, 'Quitar la tranca'); w.tap('item', 0.3); assert.ok(o.on); assert.ok(w.walk([[-176, -359], [-152, -354], [-124, -351]], 30));
});
test('gigante dormido: los trials, los tesoros y las casetas cuadran', () => {
  const t = TRIALS.find((q) => q.id === 'paramo')!; assert.equal(level.region(t.at[0], t.at[1])!.id, 'paramo'); const seals = level.props.filter((p) => p.kind === 'chest' && IN(p) && p.id.startsWith('vault-')); assert.equal(seals.length, 5); for (const p of seals) assert.ok(p.id in SEALED, p.id); assert.ok(level.props.some((p) => p.id === 'garra-paramo')); assert.ok(Math.abs(riftX(-400) - MP.bridge[0]) < 4); void (0 as unknown as CharId);
});
test('Slime Metálico: por la roca viva no se trepa sin fin, así que no se salta ni la muralla ni el borde de ninguna tierra', () => {
  const d = progress(); d.team = ['metal', 'maga', 'espadachin']; d.who = 'metal'; const w = new Trip(d), bad: string[] = []; let n = 0;
  const climb = (name: string, x: number, z: number, a: number): void => { const y0 = level.height(x, z); w.put({ x, y: y0, z }); w.inp.stick = { x: 0, y: 1 }; w.cam = a; let top = y0, k = 0; w.run(7, () => { k++; const p = w.p; if (p.onGround ? k % 9 === 0 : p.vel.y < 3 && (p.airJumps > 0 || p.wall) && k % 6 === 0) w.inp.tap('jump'); if (!p.onGround && k % 31 === 0) w.inp.tap('special'); if (p.onGround) top = Math.max(top, p.pos.y); }); n++; if (top - y0 > 14) bad.push(`${name} ${x},${z}: sube ${(top - y0).toFixed(0)} m`); };
  for (const z of [-515, -465, -340]) climb('muralla', -466, z, -Math.PI / 2);
  // En cada tierra, por el borde: donde el acantilado sube más de 14 m en 12.
  for (const r of level.regions) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let done = 0; for (let i = -140; i <= 140 && !done; i += 20) for (let q = 120; q < 176; q += 4) { const x = r.cx + (dx ? dx * q : i), z = r.cz + (dz ? dz * q : i), h = level.height(x, z), s = Math.hypot(level.height(x + 1, z) - h, level.height(x, z + 1) - h); if (s < 0.4 && level.height(x + dx * 12, z + dz * 12) - h > 16 && level.water(x, z) < h && !level.solids.some((b) => Math.hypot(b.x - x, b.z - z) < 14)) { climb(r.id, x, z, yawOf(dx, dz)); done = 1; break; } } }
  assert.ok(n >= 12, `probados ${n}`); assert.deepEqual(bad, []);
});
