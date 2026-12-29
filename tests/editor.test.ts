import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { applyExtras, LIMIT, packExtras, PIECES, readExtras, type Extra } from '../src/data/extras.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress } from '../src/sim/progress.ts';

await initPhysics();
const base = buildWorld(), X = 30, Z = -66, Y = base.height(X, Z);
const piece = (k: string, o: Partial<Extra> = {}): Extra => readExtras(JSON.stringify(packExtras([{ id: 'a1', k, x: X, y: Y, z: Z, yaw: 0, p: {}, ...o } as Extra])))[0];
const play = (list: Extra[]) => { const p = newProgress(); for (const f of ['intro', 'friends', 'friends2', 'equipo']) p.flags[f] = true; return new Game({ level: applyExtras(buildWorld(), list), progress: p, enemies: list.some((e) => PIECES.find((q) => q.k === e.k)!.group === 'Enemigos') }); };

test('el editor descarta datos rotos y limita los valores', () => {
  assert.deepEqual(readExtras('no es json'), []); assert.deepEqual(readExtras('{"a":1}'), []); assert.deepEqual(readExtras('[null, 3, {"k":"dragon","x":1,"y":1,"z":1}, {"k":"oak","x":"1","y":0,"z":0}]'), []);
  const [a, b] = readExtras(JSON.stringify({ map: 2, extras: [{ id: 'x', k: 'stone', x: 9999, y: 2, z: 0, p: { w: 500, h: -3 } }, { id: 'x', k: 'sign', x: 0, y: 0, z: 0, text: '<img src=x onerror=alert(1)>hola' }] }));
  assert.ok(a.x > 1150 && a.x < 1200 && base.inside(a.x, a.z), 'lo de fuera se queda en la orilla'); assert.deepEqual(a.p, { w: 24, h: 0.4, d: 4 }); assert.notEqual(a.id, b.id); assert.ok(!/[<>&]/.test(b.text!));
  assert.equal(readExtras(JSON.stringify(Array.from({ length: LIMIT + 50 }, () => ({ k: 'oak', x: 0, y: 0, z: 0 })))).length, LIMIT);
});
test('las piezas puestas en el mapa antiguo viajan con su tierra, una sola vez', () => {
  const old = readExtras(JSON.stringify([{ id: 'v', k: 'oak', x: 384, y: 5, z: 0 }, { id: 'b', k: 'oak', x: 20, y: 5, z: -60 }])); assert.deepEqual(old.map((e) => [e.x, e.z]), [[480, 0], [20, -60]]);
  assert.deepEqual(readExtras(JSON.stringify(packExtras(old))), old);
});
test('guardar y leer no cambia nada', () => { const l = PIECES.map((p, i) => piece(p.k, { id: 'k' + i, yaw: 1.2 })); assert.deepEqual(readExtras(JSON.stringify(packExtras(l))), l); });
test('todas las piezas entran en el nivel y la partida arranca y avanza con ellas', () => {
  const l = PIECES.map((p, i) => piece(p.k, { id: 'k' + i, x: 20 + (i % 6) * 6, z: -84 + Math.floor(i / 6) * 7, y: base.height(20 + (i % 6) * 6, -84 + Math.floor(i / 6) * 7) })), g = play(l), inp = new FakeInput();
  for (let i = 0; i < 180; i++) g.step(STEP, inp.step(), 0); assert.equal(g.level.spawns.length - base.spawns.length, 13); assert.ok(Number.isFinite(g.player.pos.y));
});
test('se pisa lo que se ve: bloque, plataforma y columna', () => {
  for (const [k, top] of [['stone', 2], ['wood', 0.4], ['moss', 0], ['rock', 5]] as const) { const e = piece(k, { y: Y + 3 }), g = play([e]); assert.ok(Math.abs(g.physics.ground(X, Y + 20, Z)!.y - (Y + 3 + top)) < 0.05, `${k}: ${g.physics.ground(X, Y + 20, Z)!.y - Y}`); }
});
test('el cofre del editor da monedas y se recuerda; la mesa sirve para descansar', () => {
  const g = play([piece('chest', { p: { coins: 35 } }), piece('table', { id: 'a2', x: X + 8 })]), inp = new FakeInput(), p = g.player; p.pos = { x: X, y: Y + 0.1, z: Z - 1.2 }; for (let i = 0; i < 20; i++) g.step(STEP, inp.step(), 0);
  inp.tap('item'); for (let i = 0; i < 400; i++) g.step(STEP, inp.step(), 0); assert.equal(g.story!.data.taken['chest:ed-a1'], true); assert.equal(g.story!.data.coins, 35);
  p.pos = { x: X + 8, y: Y + 0.3, z: Z - 1.4 }; for (let i = 0; i < 20; i++) g.step(STEP, inp.step(), 0); assert.ok(p.nearTable?.name.startsWith('Mesa '));
});
