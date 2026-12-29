import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { INGREDIENTS } from '../src/data/story.ts';
import { buildWorld, PATHS, WATER } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType, Table } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { GATES } from '../src/sim/props.ts';
import type { V3 } from '../src/core/math.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld();
/** Partida en el mundo, con la introducción ya vista. */
class World {
  g: Game; inp = new FakeInput(); saved: Progress | null = null; events: string[] = [];
  constructor(data: Progress = { ...newProgress(), flags: { intro: true } }, enemies = false) {
    Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1;
    this.g = new Game({ level, enemies, progress: data }); this.g.story!.onSave = (p) => { this.saved = structuredClone(p); }; this.run(0.3);
  }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), 0); this.events.push(...this.g.takeEvents().map((e) => e.type)); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  put(o: V3, dx = 0, dz = 0) { const y = this.g.physics.ground(o.x + dx, o.y + 2, o.z + dz, 9)?.y ?? o.y; this.p.pos = { x: o.x + dx, y: y + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; return this.run(0.15); }
  /** Pasa los diálogos hasta que termina la escena. */
  finish() { let n = 0; while (this.s.busy && n++ < 300) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { return this.put(level.npcs.find((n) => n.id === id)!, 1.4, 0).tap('item', 0.2); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  foe(type: EnemyType, o: V3, dx: number, dz: number, y?: number) { return this.g.spawn({ type, x: o.x + dx, z: o.z + dz, y }); }
}
const MEADOW: V3 = { x: 30, y: level.height(30, -66), z: -66 };

/** Lo que pide una habilidad: amuletos, equipo o planeo. */
const GATED = ['fuego', 'forja', 'dura', 'cantera', 'tierra', 'nido', 'hondo1', 'hondo2', 'hondo', 'viento', 'penon', 'torre', 'copa', 'vault-bodega', 'vault-madriguera', 'vault-molino', 'vault-estoque', 'estoque'], AIR = ['viento', 'penon', 'torre', 'copa'];
type SpotDef = [string, V3, number, number, string];
const SPOTS: SpotDef[] = [
  ...level.tables.map((t): SpotDef => [t.name, t, 2.6, 1, t.name === 'Cantera' ? 'cantera' : t.name.startsWith('Peñón') ? 'penon' : '']), ...level.npcs.map((n): SpotDef => [n.name, n, 2.6, 1, n.id]),
  ...level.props.filter((p) => !['anchor', 'rubble', 'web', 'slab', 'rust', 'veil', 'portcullis', 'crack', 'thornlock', 'thorndoor'].includes(p.kind)).map((p): SpotDef => [p.kind + ' ' + p.id, p, p.kind === 'bell' ? 4 : 2.6, p.kind === 'bell' ? 6 : 2.4, p.id]),
].filter((s) => (s as SpotDef)[1].x < 222 && (s as SpotDef)[1].z < 222 && (s as SpotDef)[1].z > -215).map((s) => (s[4].startsWith('vault-') ? [s[0], s[1], 1.4, 1, s[4]] : s)) as SpotDef[];
test('sin habilidades se alcanza todo lo abierto y nada de lo sellado', () => {
  const w = new World(), ex = new Explorer(w.g, around(0, 0)).run(w.p.pos);
  for (const [n, p, r, dy, id] of SPOTS) { const ok = ex.near(p, r, dy), gated = GATED.includes(id) || id.startsWith('garra-') || id.startsWith('hundido-'); assert.equal(ok, !gated, `${n} ${ok ? 'se alcanza sin habilidad' : 'es inalcanzable'} (${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) assert.ok(Math.abs((w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99) - o.y) < 0.3, 'flota: ' + (o as Table).name);
});
test('con las puertas de habilidad abiertas se llega a cantera, nido y pozos', () => {
  const w = new World(); for (const p of w.g.props.list) if (['rubble', 'web', 'slab', 'rust', 'crack', 'volt', 'thornlock'].includes(p.def.kind)) w.g.props.open(p, w.g);
  const ex = new Explorer(w.g, around(0, 0)).run(w.p.pos); for (const [n, p, r, dy, id] of SPOTS) if (GATED.includes(id) && !AIR.includes(id)) assert.ok(ex.near(p, r, dy), `${n} es inalcanzable`);
});
test('los enemigos aparecen en sitio firme y no caen al vacío', () => {
  const w = new World(undefined, true); C.enemies.frozen = true; const at = new Map(w.g.enemies.map((e) => [e, { ...e.pos }]));
  for (const e of w.g.enemies) for (let i = 0; i < 60; i++) e.update(STEP, w.g);
  for (const [e, a] of at) assert.ok(!e.dead && (e.flying || Math.abs(e.pos.y - a.y) < 1.2), `${e.type} en ${a.x.toFixed(0)}, ${a.z.toFixed(0)}: ${a.y.toFixed(1)} → ${e.pos.y.toFixed(1)}`);
});
test('la introducción empieza sola, se puede saltar y guarda', () => {
  const w = new World(newProgress()); w.s.begin(); assert.ok(w.s.intro); w.inp.hold('up'); w.run(0.5); assert.ok(w.p.speed < 0.1, 'no se mueve durante la escena'); w.inp.hold('up', false);
  w.tap('pause'); assert.equal(w.s.intro, null); w.finish(); assert.ok(w.s.has('intro')); assert.ok(w.saved?.flags.intro);
});
test('misión completa: amigos, tres raíces, amuleto y regreso', () => {
  const w = new World(); assert.equal(w.s.tracked()?.id, 'amigos');
  w.npc('maga'); assert.ok(w.s.dialog); w.finish(); assert.ok(w.s.has('friends')); assert.equal(w.s.tracked()?.id, 'recuerda');
  const cage = w.prop('amulet', 'agua'); w.put(cage.pos, 1.2); assert.ok(!cage.on, 'la jaula sigue cerrada');
  for (const id of ['monticulo', 'copas', 'tronco']) { const c = w.prop('crystal', id); w.put(c.pos, 0, -1.3); w.p.yaw = 0; w.tap('attack', 0.5); assert.ok(c.on, 'despierta ' + id); w.finish(); }
  assert.ok(w.s.has('sala')); const base = w.p.water; assert.ok(!base); w.put(cage.pos); w.run(0.3); w.finish(); assert.ok(w.p.water);
  w.npc('artificiero'); w.finish(); assert.ok(w.s.has('friends2')); assert.equal(w.s.quests().find((q) => q.id === 'recuerda')!.done, true);
});
test('encargo del alquimista', () => {
  const w = new World(); w.npc('alquimista'); w.finish(); assert.ok(w.s.has('q_alquimista'));
  for (const id of Object.keys(INGREDIENTS)) { w.put(w.prop('ingredient', id).pos); assert.ok(w.s.has('ing_' + id), id); }
  const hp = w.p.maxHp; w.npc('alquimista'); w.finish(); assert.ok(w.s.has('alch_done')); assert.equal(w.p.maxHp, hp + 10);
});
test('mesa: sienta, cura, guarda, descubre el mapa y permite viajar', () => {
  const w = new World(), t = level.tables.find((k) => k.name === 'Entrada del bosque')!; w.p.hp = 20; const fog = [...w.s.data.fog].filter((c) => c === '1').length;
  assert.equal(w.s.travel(t.name), false, 'no se viaja a una mesa sin visitar'); w.put(t, 1.6).tap('item', 1.8); assert.ok(w.p.resting); assert.ok(w.p.hp > 90); assert.ok([...w.s.data.fog].filter((c) => c === '1').length > fog + 100); assert.equal(w.saved?.last, t.name);
  w.inp.hold('down'); w.run(0.3); w.inp.hold('down', false); assert.ok(!w.p.resting);
  w.put(level.start); assert.ok(w.s.travel(t.name)); assert.ok(Math.hypot(w.p.pos.x - t.x, w.p.pos.z - t.z) < 3);
  const again = new World(readProgress(JSON.stringify(w.saved))!); assert.ok(Math.hypot(again.p.pos.x - t.x, again.p.pos.z - t.z) < 3, 'continúa en la última mesa');
});
test('campamento: al vencerlo entero se abre el cofre y no vuelve', () => {
  const w = new World(undefined, true), c = w.prop('chest', 'campo-pradera'); w.put(c.pos, 1.2).tap('item', 0.2); assert.ok(!c.on, 'cerrado');
  for (const e of w.g.enemies.filter((k) => k.spawn.camp === 'c1')) e.takeDamage(999, { x: 0, z: 0 }, 0, w.g, { source: 'sword' });
  w.run(0.1); assert.ok(w.s.has('camp:c1')); C.debug.godMode = true; w.put(c.pos, 1.2).tap('item', 0.2); assert.ok(c.on); w.run(3); assert.ok(w.s.data.coins >= 30);
  assert.ok(!new World(w.saved!, true).g.enemies.some((e) => e.spawn.camp === 'c1'));
});
test('campanas: las tres dentro del plazo', () => {
  const w = new World(), hit = (i: number) => { const b = w.g.props.of('bell')[i]; w.g.props.touch(w.g, b.pos, 0.3); };
  w.put(level.props.find((p) => p.id === 'ruinas')!, 2); hit(0); hit(1); w.run(C.world.bellTime + 0.5); hit(2); assert.ok(!w.s.has('bell:ruinas'), 'fuera de plazo'); hit(0); w.run(1); hit(1); assert.ok(w.s.has('bell:ruinas'));
});
test('hada guía: avanza si la sigues y abre su cofre', () => {
  const w = new World(), o = w.prop('wisp', 'w1'); w.run(1); assert.equal(o.leg, 0); for (let i = 0; i < 12 && !w.s.has('wisp:w1'); i++) { w.put({ ...o.pos, y: o.pos.y }); w.run(1.5); } assert.ok(w.s.has('wisp:w1'));
});
test('cuatro corazones suben la vida; las setas y el viento elevan', () => {
  const w = new World(); for (const id of ['pilar', 'islote', 'tronco']) { w.put(w.prop('heart', id).pos); assert.ok(w.s.data.taken['heart:' + id], id); }
  assert.equal(w.p.maxHp, 100); w.s.flag('camp:c2'); const c = w.prop('chest', 'lobos'); w.put(c.pos, 1.2).tap('item', 0.2); assert.equal(w.p.maxHp, 110);
  const b = w.prop('bounce', 'b1'); w.p.pos = { ...b.pos, y: b.pos.y + 2 }; let top = 0; for (let i = 0; i < 80; i++) { w.run(STEP); top = Math.max(top, w.p.pos.y - b.pos.y); } assert.ok(top > 9, `sube ${top.toFixed(1)}`);
  const v = w.prop('wind', 'v1'); w.put(v.pos); w.run(1); assert.ok(w.p.pos.y < v.pos.y + 1, 'sin el agua no hay corriente'); w.s.flag('sala'); w.run(2); assert.ok(w.p.pos.y > v.pos.y + 14);
});
test('treant: camuflado, lanza bayas y estalla si se la devuelves', () => {
  const w = new World(), e = w.put(MEADOW).foe('treant', MEADOW, 0, 12); w.run(0.3); assert.equal(e.state, 'hidden'); w.p.yaw = 0; w.g.toggleLock(); assert.equal(w.g.lock, null);
  w.put(MEADOW, 0, 5); w.run(0.8); assert.notEqual(e.state, 'hidden'); const b = new Projectile({ kind: 'berry', owner: 'enemy', pos: { ...w.p.center, z: w.p.pos.z + 1.6 }, vel: { x: 0, y: 0, z: -8 }, radius: 0.3, damage: 14, range: 40, source: e }); w.g.projectiles.push(b);
  w.tap('attack', 0.3); assert.equal(b.owner, 'player'); w.run(3); assert.ok(e.dead, 'reacción en cadena');
});
test('araña: enreda, el tajo suelta y la explosión la espanta', () => {
  const w = new World(), e = w.put(MEADOW).foe('spider', MEADOW, 0, 4, w.p.pos.y + 7); for (let i = 0; i < 400 && w.p.webT <= 0; i++) w.run(STEP); assert.ok(w.p.webT > 0); const t = w.p.webT; w.tap('attack', STEP); assert.ok(w.p.webT < t - 0.3);
  w.inp.hold('focus'); w.run(STEP); w.tap('special', 0.2); w.inp.hold('focus', false); assert.equal(e.state, 'hiding'); assert.ok(!e.dead); assert.equal(w.p.webT, 0);
});
test('hada: roba maná, impide meditar y cae de un golpe', () => {
  const w = new World(); C.fairy.dodgeChance = 0; w.put(MEADOW); w.p.mana = 10; const e = w.foe('fairy', MEADOW, 0, 5); w.run(5); assert.ok(w.p.mana < 8, `maná ${w.p.mana}`); assert.ok(!w.p.meditating);
  e.takeDamage(1, { x: 0, z: 0 }, 0, w.g, { source: 'sword' }); assert.ok(e.dead);
});
test('caer al agua: se nada, sin daño y sin volver atrás', () => {
  const w = new World(); w.put({ x: 40, y: 2, z: -52 }); w.run(0.5); const hp = w.p.hp; w.p.pos = { x: 40, y: 1, z: -28 }; w.run(1); assert.ok(w.events.includes('splash')); assert.ok(!w.events.includes('respawn')); assert.equal(w.p.hp, hp); assert.ok(w.p.swim !== null && w.p.pos.z > -32, 'sigue en el río, a flote'); assert.ok(Math.abs(w.p.pos.y - (WATER.river - C.swim.float)) < 0.15);
  w.inp.stick = { x: 0, y: -1 }; w.run(9); assert.ok(w.p.swim === null && w.p.onGround, 'y sale nadando por su pie'); assert.equal(w.p.hp, hp);
});
test('Nadar: brazada, salto para salir, orilla alta y nada de ataques', () => {
  const w = new World(), afloat = () => { w.put({ x: 40, y: 2, z: -52 }); w.p.pos = { x: 40, y: -1.4, z: -31 }; w.p.vel = { x: 0, y: 0, z: 0 }; w.inp.stick = { x: 0, y: 0 }; w.run(0.6); assert.ok(w.p.swim !== null); };
  afloat(); const hp = w.p.hp; w.inp.tap('attack'); w.run(0.2); assert.equal(w.p.kit.atk, null); const x0 = w.p.pos.x; w.inp.stick = { x: -1, y: 0 }; w.run(1); const slow = Math.abs(w.p.pos.x - x0); assert.ok(slow > 3 && slow < 7, String(slow));
  w.inp.tap('dash'); w.run(1); assert.ok(Math.abs(w.p.pos.x - x0) - slow > slow * 1.3, 'la brazada fuerte corre más'); assert.ok(w.p.swim !== null, 'y no saca del agua');
  afloat(); w.inp.tap('jump'); w.run(0.35); assert.ok(w.p.swim === null && w.p.pos.y > WATER.river + 0.5); w.run(1.5); assert.ok(w.p.swim !== null, 'vuelve a caer al agua'); assert.equal(w.p.hp, hp);
});
test('Paredes: el talud de una región no se escala a saltos', () => {
  for (const dir of [1, -1]) { const w = new World(); let x = 120 * dir; const z = 60; while (Math.abs(x) < 186 && (level.height(x + 1.5 * dir, z) - level.height(x, z)) / 1.5 < 2) x += 0.75 * dir; assert.ok(Math.abs(x) < 186); const y0 = level.height(x - 2 * dir, z); w.put({ x: x - 2 * dir, y: y0, z }, 0.2); let top = 0; w.inp.stick = { x: -dir, y: 0 };
    for (let i = 0; i < 70; i++) { w.inp.tap('jump'); w.run(0.15); if (w.p.onGround) top = Math.max(top, w.p.pos.y - y0); } assert.ok(top < 7, `sube ${top.toFixed(1)} m`); }
});
test('tienda y datos rotos', () => {
  const w = new World(); assert.match(w.s.buy('potion')!, /Te faltan 30/); w.s.data.coins = 200; w.p.potions = 0; assert.equal(w.s.buy('potion'), null); assert.equal(w.s.buy('shard'), null); assert.equal(w.s.data.coins, 20); assert.equal(w.p.maxHp, 105);
  for (const bad of [null, '', '{', '{"v":9}', '[]']) assert.equal(readProgress(bad), null); const p = readProgress('{"v":1,"coins":-5,"potions":99,"fog":"x","rests":[1,"a"]}')!; assert.deepEqual([p.coins, p.potions, p.rests, p.fog.length], [0, 3, ['a'], 2304]);
});

/** Empuja la palanca hacia un punto y avanza un paso. */
const steer = (w: World, x: number, z: number) => { const dx = x - w.p.pos.x, dz = z - w.p.pos.z, l = Math.hypot(dx, dz) || 1; w.inp.stick = { x: -dx / l, y: dz / l }; w.run(STEP); return l; };
test('se recorre a pie el camino principal, de la aldea a la salida, sin saltar', () => {
  const w = new World(); let t = 0;
  // Rodea la fuente de la plaza, como cualquiera.
  for (const [x, z] of PATHS[0].slice(1, -1).map(([a, b]) => (b === -122 ? [5, b] : [a, b]))) { let n = 0; while (steer(w, x, z) > 2 && n++ < 900) t += STEP; assert.ok(n < 900, `atascado hacia ${x}, ${z} en ${w.p.pos.x.toFixed(1)}, ${w.p.pos.z.toFixed(1)}`); }
  assert.ok(w.p.pos.z > 145); assert.ok(!w.events.includes('splash')); assert.ok(t > 25 && t < 70, `${t.toFixed(0)} s`);
});
test('el Gran Árbol se escala repisa a repisa con saltos normales', () => {
  const w = new World(), all = level.pillars.filter((p) => p.kind === 'shelf' && p.z < 222).sort((a, b) => a.y - b.y), top = level.tables.find((t) => t.name === 'Copas')!, deck = level.pillars.filter((p) => p.kind === 'moss' && Math.abs(p.y + p.h / 2 - top.y) < 0.3);
  const s0 = all[0]; w.put({ x: s0.x * 1.75 - 8 * 0.75, y: 5, z: s0.z * 1.75 - 62 * 0.75 });
  const last = all[all.length - 1], first = deck.sort((a, b) => Math.hypot(a.x - last.x, a.z - last.z) - Math.hypot(b.x - last.x, b.z - last.z))[0];
  for (const s of [...all, first]) { const y = s.y + s.h / 2; w.inp.stick = { x: 0, y: 0 }; w.run(0.25); w.inp.hold('jump'); let n = 0, second = false; while (n++ < 150 && !(w.p.onGround && n > 8 && Math.abs(w.p.pos.y - y) < 0.4 && Math.hypot(w.p.pos.x - s.x, w.p.pos.z - s.z) < s.r * 0.7)) { if (!second && w.p.vel.y < 3 && n > 6) { w.inp.hold('jump', false); w.run(STEP); w.inp.hold('jump'); second = true; } steer(w, s.x, s.z); } w.inp.hold('jump', false); assert.ok(n < 150, `no llega a la repisa de ${y.toFixed(1)} m (está a ${w.p.pos.y.toFixed(1)})`); }
  assert.ok(w.p.pos.y > 33);
});
test('identificadores: nada se llama igual en dos tierras (abrir una cosa no abre otra)', () => {
  const at = (o: { x: number; z: number }) => level.region(o.x, o.z)!.id, seen = new Map<string, string>(), bad: string[] = [], add = (k: string, o: { x: number; z: number }) => { const w = seen.get(k); if (w) bad.push(`${k}: ${w} y ${at(o)}`); else seen.set(k, at(o)); };
  for (const p of level.props) { if (!['inspect', 'bell', 'anchor'].includes(p.kind)) add(p.kind + ':' + p.id, p); if (GATES.has(p.kind)) add('puerta:' + p.id, p); } for (const a of level.arenas) add('sala:' + a.id, a); for (const n of level.npcs) add('vecino:' + n.id, n); for (const t of level.tables) add('mesa:' + t.name, t);
  const camps = new Map<string, Set<string>>(); for (const s of level.spawns) if (s.camp) (camps.get(s.camp) ?? camps.set(s.camp, new Set()).get(s.camp)!).add(at(s)); for (const [k, v] of camps) if (v.size > 1) bad.push(`campamento ${k}: ${[...v].join(' y ')}`); for (const p of level.props) if (p.lock?.startsWith('camp:')) assert.ok(camps.get(p.lock.slice(5))?.has(at(p)), `${p.id}: su campamento está en otra tierra`); assert.deepEqual(bad, []);
});
test('enemigos: los de a pie nacen en suelo llano, no colgados de una ladera', () => {
  const g = new Game({ level }), air = new Set<EnemyType>(['fairy', 'blackFairy', 'moth', 'bug', 'eagle', 'spider', 'pirana', 'bat', 'ghost', 'mascara']), bad: string[] = [];
  for (const e of g.enemies) { if (e.boss || air.has(e.type)) continue; const h = e.home, q = g.physics.ground(h.x, h.y + 1.5, h.z, 6); if (!q || q.ny < 0.74 || Math.abs(q.y - h.y) > 0.8) bad.push(`${e.type} ${h.x}, ${h.z}: ${q ? `cuesta ${q.ny.toFixed(2)}, a ${(h.y - q.y).toFixed(1)} m` : 'sin suelo'}`); } assert.deepEqual(bad, []);
});
