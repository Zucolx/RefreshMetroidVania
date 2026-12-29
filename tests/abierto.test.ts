// Mundo abierto: que las tierras casan, que se cruza cada frontera, que los
// cristales protegen y que los amuletos de cada tierra calman a los enemigos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { carry } from '../src/data/atlas.ts';
import { LAND_AMULETS, OPENS } from '../src/data/land-amulets.ts';
import { BORDERS, FORD, roadAt, SPILL } from '../src/data/borders.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { surface } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), start = (...f: string[]): Progress => { const p = newProgress(); for (const k of ['intro', 'friends', 'friends2', 'equipo', ...f]) p.flags[k] = true; return p; };
const fresh = (p: Progress, enemies = false) => { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; return new Game({ level, enemies, progress: p }); };
const run = (g: Game, t: number, inp = new FakeInput()) => { const ev: string[] = []; for (let i = 0; i < t / STEP; i++) { g.step(STEP, inp.step(), 0); ev.push(...g.takeEvents().map((e) => e.type)); } return ev; };
const put = (g: Game, x: number, z: number, y = level.height(x, z)) => { g.player.pos = { x, y: y + 0.05, z }; g.player.vel = { x: 0, y: 0, z: 0 }; g.player.refreshAir(); };

test('las juntas casan: a un lado y a otro de cada frontera, la misma altura', () => {
  for (const b of BORDERS) for (let t = b.from + 2; t < b.to - 2; t += 3) { const at = (e: number) => b.axis === 'x' ? level.height(b.at + e, t) : level.height(t, b.at + e); assert.ok(Math.abs(at(-0.02) - at(0.02)) < 0.35, `${b.a}|${b.b} en ${t}: ${(at(-0.02) - at(0.02)).toFixed(2)}`); }
});
test('se pasa de una tierra a otra sin abrir ninguna puerta, salvo a la Fragua', () => {
  const g = fresh(start()), go = (b: (typeof BORDERS)[number], from: [number, number], to: [number, number], half = 70) => { const c = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], ex = new Explorer(g, around(c[0], c[1], half, 0)).run({ x: from[0], y: level.height(...from), z: from[1] }); return ex.near({ x: to[0], y: level.height(...to), z: to[1] }, 4, 3) ? '' : `${b.a} → ${b.b}`; };
  const way: Record<string, [[number, number], [number, number]]> = { arroyo: [[-150, 205], [-150, 280]], tajo: [[196, FORD.z], [284, FORD.z]], cienaga: [[-90, 672], [-90, 772]], dique: [[SPILL.x, 1160], [SPILL.x, 1246]], campos: [[690, 60], [754, 60]] }, bad: string[] = [];
  for (const b of BORDERS) { if (b.kind === 'sierra') continue; const w = way[b.kind] ?? (b.axis === 'x' ? [[204, 560], [276, 560]] : [[520, 204], [520, 276]]) as [[number, number], [number, number]]; bad.push(go(b, ...w)); }
  assert.deepEqual(bad.filter(Boolean), []); const s = BORDERS.find((b) => b.kind === 'sierra')!, [x, z] = roadAt('sierra'); assert.ok(go(s, [x, z + 44], [x, z - 30], 60), 'el derrumbe de la Fragua sigue pidiendo una explosión');
});
test('cristales: cada mesa tiene el suyo, en suelo firme, seco y sin enemigos dentro', () => {
  assert.ok(level.tables.length > 60); for (const t of level.tables) { const c = t.crystal!; assert.ok(c, t.name); assert.ok(Math.hypot(c.x - t.x, c.z - t.z) < 26, t.name); if (c.kind !== 'altar' && c.kind !== 'arbol') { assert.ok(Math.abs(level.height(c.x, c.z) - c.y) < 0.6, `${t.name} flota`); assert.ok(surface(level, c.x, c.z) < c.y, `${t.name} en el agua`); } }
  const kinds = new Set(level.tables.map((t) => t.crystal!.kind)); for (const k of ['torre', 'arco', 'aguja', 'arbol', 'muro', 'altar', 'tocon']) assert.ok(kinds.has(k as never), k);
});
test('cristal: se despierta sin sentarse, guarda, y ningún monstruo entra en su luz ni dispara hacia dentro', () => {
  const g = fresh(start()), s = g.story!, t = level.tables.find((q) => q.name === 'Puente del río')!, c = t.crystal!; let saved = false; s.onSave = () => { saved = true; }; const y0 = t.yaw; void y0;
  put(g, c.x + 3.6, c.z); assert.equal(g.warded(g.player.pos), null); run(g, 0.3); assert.equal(s.near?.label, 'Despertar'); const inp = new FakeInput(); inp.tap('item'); const ev = run(g, 2.6, inp); assert.ok(!s.busy); assert.ok(ev.includes('wake') && saved && s.data.rests.includes(t.name)); assert.ok(g.warded(g.player.pos)); assert.ok(!g.player.resting, 'no hace falta sentarse');
  C.enemies.frozen = false; const e = g.spawn({ type: 'wolf', x: c.x + c.r + 5, z: c.z }); e.onHurt(g); let near = 99; for (let i = 0; i < 480; i++) { g.player.hp = 100; run(g, STEP); near = Math.min(near, Math.hypot(e.pos.x - c.x, e.pos.z - c.z)); } assert.ok(near > c.r - 0.6, `llega a ${near.toFixed(1)} m`); assert.equal(g.player.hp, 100);
  const f = g.spawn({ type: 'wolf', x: c.x - 4, z: c.z }); run(g, 3); assert.ok(Math.hypot(f.pos.x - c.x, f.pos.z - c.z) > c.r - 0.6, 'el que ya estaba dentro sale empujado');
});
test('al sentarse, los que perseguían vuelven a su sitio y los vencidos siguen vencidos', () => {
  const g = fresh(start(), true), t = level.tables.find((q) => q.name === 'Entrada del bosque')!; g.story!.data.rests.push(t.name); g.light(); const [a, b] = g.enemies.filter((e) => !e.dead && !e.flying && e.type === 'patroller'), n = g.enemies.length; b.takeDamage(9999, { x: 0, z: 1 }, 0, g, { source: 'x' }); run(g, 1.5); a.pos.x += 24; const left = g.enemies.filter((e) => !e.dead).length;
  put(g, t.x + 1.6, t.z, t.y); { const inp = new FakeInput(); assert.ok(Math.hypot(a.pos.x - a.home.x, a.pos.z - a.home.z) > 20); inp.tap('item'); run(g, 0.2, inp); assert.ok(g.player.resting, 'se sienta'); } for (let i = 0; i < 30 && Math.hypot(a.pos.x - a.home.x, a.pos.z - a.home.z) > 3; i++) run(g, 0.5); assert.ok(Math.hypot(a.pos.x - a.home.x, a.pos.z - a.home.z) < 3.1, 'vuelve'); assert.ok(g.enemies.filter((e) => !e.dead).length <= left && g.enemies.length <= n, 'nadie revive');
});
test('amuletos de tierra: sin él los enemigos aguantan y pegan más; con él, los de siempre', () => {
  for (const [land, b] of Object.entries(LAND_AMULETS)) {
    const g = fresh(start(), false), r = level.regions.find((q) => q.id === land)!, sp = level.spawns.find((s) => level.region(s.x, s.z) === r && !s.arena && !s.elite && !s.y)!, e = g.spawn(sp); assert.ok(e.cursed && e.haunted, land); const hp = e.hp; e.takeDamage(20, { x: 0, z: 0 }, 0, g, { source: 'x' }); const soft = hp - e.hp; assert.ok(soft > 0 && soft < 13, `${land}: ${soft}`);
    g.story!.flag(b!.flag); assert.ok(!e.cursed && !e.haunted); const was = e.hp; e.takeDamage(20, { x: 0, z: 0 }, 0, g, { source: 'x' }); assert.ok(was - e.hp > soft * 1.7 || e.dead, `${land} con amuleto`);
  }
  const g = fresh(start()), w = g.spawn({ type: 'wolf', x: 6, z: -80 }); assert.ok(!w.cursed, 'Brisaclara es libre');
});
test('llegar antes de tiempo: se puede mirar y abrir cofres, pero la historia espera', () => {
  const g = fresh(start()), s = g.story!, r = level.regions.find((q) => q.id === 'pantano')!; assert.ok(!s.began('pantano') && s.began('brisaclara')); const n = level.npcs.find((q) => level.region(q.x, q.z) === r)!; put(g, n.x + 1.3, n.z, n.y); run(g, 0.2); const before = Object.keys(s.data.flags).length, inp = new FakeInput(); inp.tap('item'); run(g, 0.3, inp); for (let i = 0; i < 80 && s.busy; i++) { inp.tap('jump'); run(g, 0.1, inp); } assert.ok(!s.busy); assert.ok(Object.keys(s.data.flags).filter((f) => !f.startsWith('tip')).length <= before + 1, 'no adelanta nada');
  const a = level.arenas.find((q) => level.region(q.x, q.z) === r)!; put(g, a.x, a.z, a.y); run(g, 1); assert.equal(g.arenas.active, null, 'la sala no se cierra'); s.flag(OPENS.pantano!); assert.ok(s.began('pantano'));
});
test('amuletos de tierra: se enseñan al darlos, se cuelga el de la tierra en que estás y quedan guardados', () => {
  const p = start(); for (const k of ['q_luz']) delete p.flags[k]; const g = fresh(p), s = g.story!, n = level.npcs.find((q) => q.id === 'guardia')!; assert.equal(s.worn('valle'), null); put(g, n.x + Math.sin(n.yaw) * 1.4, n.z + Math.cos(n.yaw) * 1.4, n.y); run(g, 0.2);
  const inp = new FakeInput(); inp.tap('item'); run(g, 0.2, inp); let seen = 0; for (let i = 0; i < 260 && s.busy; i++) { inp.tap('jump'); run(g, 0.1, inp); if (s.token) { seen++; assert.equal(s.token.land, 'valle'); } } assert.ok(!s.busy && !s.token); assert.ok(seen > 20, `se ve ${seen / 10} s`); assert.ok(s.spared('valle')); assert.equal(s.worn('valle'), 'valle');
  s.flag('gate:bosque'); assert.equal(s.worn('valle'), 'valle'); assert.equal(s.worn('espinoso'), 'espinoso'); assert.equal(s.worn('brisaclara'), 'espinoso', 'en tierra libre, el último que te dieron');
});
test('partidas antiguas: el mapa descubierto se muda con su tierra', () => {
  const p = start('gate:valle'); p.rests.push('Puente del río'); const same = readProgress(JSON.stringify(p))!; assert.deepEqual(same, readProgress(JSON.stringify(same))); assert.deepEqual(carry(384, 0), [480, 0]); assert.ok(same.rests.includes('Puente del río'));
});
test('el Ojo os señala: sin amuleto vienen a buscaros aunque no os vean; con él, o junto a un cristal despierto, no', () => {
  const far = (p: Progress, prep?: (g: Game) => void) => { const g = fresh(p), r = level.regions.find((q) => q.id === 'pantano')!, x = r.cx - 20, z = r.cz - 120; put(g, x, z); const e = g.spawn({ type: 'goblin', x: x + 38, z }); e.yaw = 1.57; C.enemies.frozen = false; prep?.(g); let near = 99, seen = false; for (let i = 0; i < 660; i++) { g.player.hp = 100; if (run(g, STEP).includes('gaze')) seen = true; near = Math.min(near, Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z)); } return { near, seen }; };
  const bare = far(start()); assert.ok(bare.seen && bare.near < 6, `llega a ${bare.near.toFixed(0)} m`); const safe = far(start('gate:pantano')); assert.ok(!safe.seen && safe.near > 25, `con amuleto, a ${safe.near.toFixed(0)} m`);
  const g = fresh(start()), t = level.tables.find((q) => level.region(q.x, q.z)?.id === 'pantano' && q.crystal!.kind !== 'altar')!; g.story!.data.rests.push(t.name); g.light(); put(g, t.x + 1.5, t.z, t.y); C.enemies.frozen = true; g.spawn({ type: 'goblin', x: t.x + 34, z: t.z }); assert.ok(!run(g, 14).includes('gaze'), 'la luz del cristal os esconde');
});
test('salas: si solo quedan enemigos camuflados, se descubren solos', () => {
  const g = fresh(start(...Object.values(OPENS) as string[])), a = level.arenas.find((q) => q.id === 'zarzas')!; C.debug.godMode = true; put(g, a.x + 6, a.z, a.y); let hidden = false, out = false;
  for (let i = 0; i < 4000 && !out; i++) { run(g, STEP); g.player.pos = { x: a.x + 13, y: g.physics.ground(a.x + 13, a.y + 4, a.z, 12)!.y + 0.05, z: a.z }; const L = g.enemies.filter((e) => !e.dead && e.spawn.arena); for (const e of L) if (e.state !== 'hidden' && !hidden) e.takeDamage(9999, { x: 0, z: 1 }, 0, g, { source: 'x' }); const q = L.filter((e) => e.type === 'vinetreant'); if (L.length && L.every((e) => e.state === 'hidden')) hidden = true; if (hidden && q.some((e) => e.state !== 'hidden')) out = true; }
  assert.ok(hidden, 'queda uno camuflado'); assert.ok(out, 'sale sin que nadie se acerque');
});
