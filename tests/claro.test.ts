import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { yawOf, type V3 } from '../src/core/math.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { keepIn } from '../src/data/extras.ts';
import { GP, LANTERNS, RACES, ROADS } from '../src/data/glade.ts';
import { SEALED } from '../src/data/story.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { newRide } from '../src/sim/kits/ride.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: GP.meadow[0], y: level.height(GP.meadow[0], GP.meadow[1]), z: GP.meadow[1] };
const PARTY = ['intro', 'friends', 'friends2', 'equipo'], progress = (...f: string[]): Progress => { const p = newProgress(); for (const k of [...PARTY, ...f]) p.flags[k] = true; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; saved: Progress | null = null; cam = 0;
  constructor(d: Progress = progress('gate:claro'), enemies = false) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.s.onSave = (p) => { this.saved = structuredClone(p); }; this.put(FIELD); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type)); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true, elite = false) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz, elite }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 900) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.3, 0); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  walk(to: readonly (readonly number[])[], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.5 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
  /** Coge la semilla y la deja junto a su farol. */
  light(id: string) { const s = this.prop('seed', id), l = this.prop('lantern', id); this.put(s.pos); assert.equal(this.g.seeds.carry, s, 'coge la semilla ' + id); this.put(l.pos, 1.6); this.run(0.2); assert.ok(l.on, 'arde ' + id); }
}
const IN = (o: V3) => o.x < 240 && o.z > 240 && o.z < 720;

test('Claro: la costura con el bosque no se nota y el mapa tiene forma de L', () => {
  const a = level.regions.find((r) => r.id === 'brisaclara')!, b = level.regions.find((r) => r.id === 'claro')!; for (let i = 0; i <= 320; i++) assert.ok(Math.abs(a.node(i, 320) - b.node(i, 0)) < 1e-4);
  assert.ok(level.inside(0, 396) && level.inside(-20, 656)); assert.ok(!level.inside(0, 1648)); const k = keepIn(400, 700); assert.ok(level.inside(k.x, k.z), 'el editor no deja piezas fuera de la L');
});
test('Claro: el velo cierra la senda hasta que Lila lo aparta, y luego se cruza andando', () => {
  const w = new Trip(progress()); w.put({ x: -20, y: 9, z: 204 }); assert.ok(!w.walk([[-20, 226]], 5), 'cerrado'); const m = w.prop('mist', 'claro'); assert.ok(!m.on); w.put(m.pos, 0, -2.5).tap('item', 0.2).finish(); assert.ok(m.on && w.s.has('gate:claro')); assert.ok(w.saved!.flags['gate:claro']);
  assert.ok(w.walk(ROADS[0].slice(1), 40), `llega al pueblo: ${JSON.stringify(w.p.pos)}`); const solo = new Trip((() => { const p = newProgress(); p.flags.intro = true; return p; })()); solo.put(m.pos, 0, -2.5).tap('item', 0.2).finish(); assert.ok(!solo.s.has('gate:claro'), 'sin el equipo, solo se mira');
});
test('Claro: se recorren andando todos los caminos', () => {
  const w = new Trip(); for (const r of ROADS) { w.put({ x: r[0][0], y: level.height(r[0][0], r[0][1]), z: r[0][1] }); assert.ok(w.walk(r.slice(1), 60), `camino ${r[0]} → ${r[r.length - 1]}, parado en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); }
});
/** Lo que pide una habilidad en el Claro, y lo que solo sale tras la sala. */
const GATED = Object.keys(SEALED).filter((k) => ['poza', 'vault-jardin', 'vault-capullo', 'vault-raicilla', 'vault-rocio', 'vault-aguja'].includes(k)).concat(['jardin', 'capullo', 'raicilla', 'rocio', 'aguja']);
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: '' })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && p.kind !== 'anchor' && p.kind !== 'racer' && p.kind !== 'wisp').map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.id }))].filter((s) => IN(s.o));
test('Claro: se llega a todo lo abierto, a nada de lo sellado y nada flota', () => {
  const w = new Trip(), ex = new Explorer(w.g, around(0, 480)).run({ x: -20, y: 9, z: 262 }), seen = spots(); assert.ok(seen.length > 45, String(seen.length)); const bad: string[] = [];
  for (const { n, o, id } of seen) { if (n.startsWith('bell')) { if (!ex.near(o, 4, 6)) bad.push(n); continue; } const tight = id.startsWith('vault'), sealed = GATED.includes(id) || id.startsWith('garra-'); if (ex.near(o, tight ? 1.4 : 2.6, tight ? 1 : 2.4) === sealed) bad.push(`${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN(o)) { const y = w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99; if (Math.abs(y - o.y) > 0.35) bad.push('flota: ' + o.name); }
  for (const t of level.tables) if (IN(t) && !t.name.startsWith('Corona')) { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); if (Math.max(...h) - Math.min(...h) > 0.6) bad.push(`mesa en cuesta: ${t.name} ${(Math.max(...h) - Math.min(...h)).toFixed(2)}`); }
  assert.deepEqual(bad, []); assert.ok(![...ex.reached].some((s) => IN(s) && s.y > 50), 'nadie trepa a las cumbres'); assert.ok(![...ex.reached].some((s) => s.z > 574 || s.z > 200 && Math.abs(s.x) > 190), 'nadie se sale');
});
test('Claro: con las puertas abiertas se llega también a la poza, la caseta y el capullo', () => {
  const w = new Trip(); for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const ex = new Explorer(w.g, around(0, 480)).run({ x: -20, y: 9, z: 262 }); for (const { n, o, id } of spots()) if (GATED.includes(id)) assert.ok(ex.near(o), n);
});
test('Claro: hay sitio para las monturas y no quedan llanos vacíos', () => {
  const T = level.trees.filter((t) => IN(t) && Math.max(Math.abs(t.x), Math.abs(t.z - 480)) < 200); let min = 99; for (const a of T) for (const b of T) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); assert.ok(min > 5.5, `árboles a ${min.toFixed(1)} m`); assert.ok(T.length > 120, `${T.length} árboles`);
  const all = [...level.props, ...level.tables, ...level.npcs, ...level.spawns, ...level.buildings].filter((o) => o.z > 240 && o.z < 720); for (let x = -180; x <= 180; x += 20) for (let z = 270; z <= 690; z += 20) assert.ok(all.some((o) => Math.hypot(o.x - x, o.z - z) < 60), `vacío en ${x}, ${z}`);
});

test('semilla de luz: se apaga sola, las flores la alimentan y los golpes la gastan', () => {
  const w = new Trip(), s = w.prop('seed', 'lago'), S = w.g.seeds, V = s.def.v!; w.put(s.pos); assert.equal(S.carry, s); assert.ok(w.s.has('q_luz')); w.run(3); assert.ok(S.left < V - 2.5); const left = S.left; w.p.invulnT = 0; w.p.hurt(5, { x: w.p.pos.x + 1, y: w.p.pos.y, z: w.p.pos.z }, w.g); assert.ok(S.left <= left - 3.9);
  const lamp = level.buildings.find((b) => b.type === 'bloomlamp' && b.z > 240)!; w.put(lamp, 1.5); assert.ok(S.left > V - 0.5, 'la flor la repone'); w.put(FIELD).run(V + 0.5); assert.equal(S.carry, null, 'se apaga'); assert.ok(Math.hypot(s.pos.x - s.def.x, s.pos.z - s.def.z) < 0.01, 'vuelve a su nido');
});
test('semillas de lago y Setario: hay tiempo de llegar a pie de flor en flor', () => {
  const lamps = level.buildings.filter((b) => b.type === 'bloomlamp'), hop: Record<string, [number, number][]> = { lago: [[-138, 380], [-129, 384.5], [-112, 377], [-95, 379], [-78, 386], [-63, 397], [-56, 414], [-60, 432], [-67, 434]], setario: [[84, 339], [91, 343], [100, 350]], luna: [[86, 590], [70, 599], [57, 602], [31, 614], [12, 620]] };
  for (const [id, path] of Object.entries(hop)) { const w = new Trip(progress('gate:claro', 'arena:crisalida')), s = w.prop('seed', id); w.put(s.pos); assert.equal(w.g.seeds.carry, s, id); const ok = w.walk(path, 60); assert.ok(ok && w.g.seeds.carry === s, `${id}: le quedan ${w.g.seeds.left.toFixed(1)} s en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); }
  assert.ok(lamps.length > 20);
});
test('historia del Claro: tres faroles, la fuente despierta y las polillas se van', () => {
  const w = new Trip(progress('gate:claro'), true); w.npc('reina'); assert.ok(w.s.has('q_luz')); assert.equal(w.s.quests().find((q) => q.id === 'luz')!.done, false); const near = () => w.g.enemies.filter((e) => e.spawn.unless === 'farol:lago').length; assert.ok(near() > 2);
  w.put(w.prop('seed', 'luna').pos); assert.equal(w.g.seeds.carry, null, 'la guarda la Crisálida'); w.s.flag('arena:crisalida'); for (const e of w.g.enemies) if (e.type !== 'moth') e.dead = e.lost = true;
  for (const id of Object.keys(LANTERNS)) { w.p.invulnT = 9; w.light(id); } assert.equal(w.s.count('farol:'), 3); w.run(0.2); assert.equal(near(), 0); const coins = w.s.data.coins, hp = w.p.maxHp; w.npc('reina'); assert.ok(w.s.has('claro_luz')); assert.equal(w.s.data.coins, coins + 120); assert.ok(w.p.maxHp > hp);
  w.put(w.prop('fount', 'claro').pos, 3.6).tap('item', 0.1); assert.equal(w.s.request, 'fount');
});
test('corro: montado se alcanza a cada hada, y las tres vuelven a la fuente', () => {
  const w = new Trip(); w.npc('lila'); assert.ok(w.s.has('q_corro'));
  for (const R of RACES) {
    const o = w.prop('racer', R.id); let t = 0; w.put(level.regions[2].water(o.pos.x, o.pos.z) > -50 ? { x: o.pos.x, y: o.pos.y, z: o.pos.z } : { x: o.pos.x, y: o.pos.y, z: o.pos.z }, 4); w.run(0.1);
    while (!w.s.has('racer:' + R.id) && t < 70) { w.cam = yawOf(o.pos.x - w.p.pos.x, o.pos.z - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; if (!w.p.kit.riding) w.p.kit.skate = newRide(w.cam); w.run(STEP); t += STEP; } w.inp.stick = { x: 0, y: 0 }; assert.ok(w.s.has('racer:' + R.id), `${R.name} se escapa (${t.toFixed(0)} s)`); assert.ok(t > 1.5, 'no se deja coger a la primera'); w.p.kit.stopRide(); w.run(0.3);
  }
  const f = w.prop('fount', 'claro').pos; for (const R of RACES) assert.ok(Math.hypot(w.prop('racer', R.id).pos.x - f.x, w.prop('racer', R.id).pos.z - f.z) < 5); w.npc('lila'); assert.ok(w.s.has('corro_fin') && w.s.data.taken['gem:lila']); assert.equal(w.s.cannotForge('maga'), null, 'la gema paga una mejora');
});
test('polilla: se encoge, se lanza y un tajo a tiempo la detiene; de lejos la llama la semilla', () => {
  const w = new Trip(), e = w.foe('moth', 7, 0, false); e.onHurt(w.g); let warned = false, hit = 0; for (let i = 0; i < 900 && !hit; i++) { const hp = w.p.hp; w.run(STEP); if (e.state === 'windup' && e.parryT > 0) warned = true; if (w.p.hp < hp) hit = hp - w.p.hp; } assert.ok(warned && hit === C.moth.damage, `golpe ${hit}`); e.dead = true;
  const near = w.foe('moth', 19, 0, false); near.home = { ...near.pos }; w.run(1); assert.equal(near.state, 'idle'); w.g.seeds.carry = w.prop('seed', 'lago'); w.g.seeds.left = 9; w.run(0.5); assert.notEqual(near.state, 'idle', 'acude a la luz');
});
test('Polilla lunar: cae a tu altura tras los picados y a media vida pide ayuda', () => {
  const w = new Trip(), e = w.foe('moth', 9, 0, false, true); assert.equal(e.maxHp, C.moonMoth.hp); e.onHurt(w.g); let rest = false, low = 99, sonic = false; for (let i = 0; i < 1500; i++) { w.p.hp = 100; w.p.invulnT = 1; w.run(STEP); if (e.state === 'recover') { rest = true; low = Math.min(low, e.pos.y - FIELD.y); } sonic ||= w.g.projectiles.some((p) => p.kind === 'sonic'); } assert.ok(rest && low < 1.6, `se posa a ${low.toFixed(1)}`); assert.ok(sonic, 'onda de polvo');
  e.hp = e.maxHp * 0.4; w.run(6, () => { w.p.hp = 100; w.p.invulnT = 1; }); assert.ok(w.g.enemies.filter((k) => k.type === 'moth' && k !== e).length >= 2);
});
test('duelo: hay que aceptarlo; perderlo no tumba a nadie y ganarlo da su premio una vez', () => {
  const w = new Trip(), A = level.arenas.find((a) => a.id === 'duelo')!, foe = () => w.g.enemies.find((e) => e.type === 'fencer' && !e.dead); w.put(A).run(1); assert.equal(w.g.arenas.active, null, 'sin aceptar no empieza'); w.npc('esgrimista'); assert.ok(w.s.has('duelo_si')); w.put(A).run(2); assert.ok(foe()); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'esgrimista')!), 'está en el círculo, no en dos sitios');
  w.p.hp = 3; w.p.invulnT = 0; w.p.hurt(9, A, w.g); assert.ok(!w.p.dead); w.finish(); assert.ok(!foe() && !w.s.has('duelo_si') && !w.s.has('arena:duelo')); assert.ok(w.p.hp >= w.p.maxHp * 0.45);
  w.npc('esgrimista'); w.put(A).run(3); const e = foe()!; e.state = 'recover'; e.timer = 2; e.takeDamage(9999, { x: 0, z: 1 }, 0, w.g, { source: 'espada' }); w.run(1); w.finish(); assert.ok(w.s.has('arena:duelo') && w.s.data.taken['heart:duelo']); w.put(A).run(1.5); assert.equal(w.g.arenas.active, null, 'no se repite');
});
test('Esgrimista: desvía de frente en guardia y avisa antes de cada estocada', () => {
  const w = new Trip(), e = w.foe('fencer', 6, 0, false, true); C.fencer.block = 1; e.state = 'chase'; e.yaw = Math.PI; const hp = e.hp; e.takeDamage(20, { x: 0, z: 1 }, 0, w.g, { source: 'espada', melee: true }); assert.equal(e.hp, hp, 'desvía'); assert.equal(e.state, 'windup'); let parry = false, hurt = 0; for (let i = 0; i < 900 && !hurt; i++) { w.p.hp = 100; w.run(STEP); parry ||= e.parryT > 0; hurt = 100 - w.p.hp; } assert.ok(parry && hurt > 0 && hurt <= C.fencer.lungeDamage);
});
test('partida antigua: el velo sigue cerrado y nada se pierde', () => {
  const old = progress('gate:valle', 'alq_une', 'valle_fin'); old.coins = 77; const p = readProgress(JSON.stringify(old))!; const w = new Trip(p); assert.equal(w.s.data.coins, 77); assert.ok(!w.prop('mist', 'claro').on); assert.ok(w.s.quests().some((q) => q.id === 'claro' && !q.done)); assert.equal(w.s.count('farol:'), 0);
});
