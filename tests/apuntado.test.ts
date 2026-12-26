import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import type { V3 } from '../src/core/math.ts';
import type { CharId } from '../src/data/characters.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { SEALED } from '../src/data/story.ts';
import { PLACES, WATER, buildWorld } from '../src/data/world.ts';
import { Compass, findOf } from '../src/sim/compass.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: 30, y: level.height(30, -66), z: -66 };
class Run {
  g: Game; inp = new FakeInput(); ev: { type: string; kind?: string }[] = []; cam = 0; saved: Progress | null = null;
  constructor(who: CharId = 'espadachin', ...flags: string[]) {
    Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; const d = newProgress(); for (const f of ['intro', 'friends', 'friends2', 'equipo', 'alq_une', ...flags]) d.flags[f] = true; d.team = [who, ...(['espadachin', 'maga', 'artificiero', 'alquimista'] as CharId[]).filter((c) => c !== who).slice(0, 2)]; d.who = who;
    this.g = new Game({ level, enemies: false, progress: d }); this.s.onSave = (p) => { this.saved = structuredClone(p); }; this.put(FIELD);
  }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents()); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 2, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz }); this.run(0.05); return e; }
  has(type: string, kind?: string) { return this.ev.some((e) => e.type === type && (!kind || e.kind === kind)); }
  /** Esprinta y lanza el dash a tope hacia el este. */
  ride() { this.inp.hold('up'); this.tap('dash', 0.75); assert.ok(this.p.sprinting, 'esprinta'); this.tap('dash', 0.15); return this.p.kit.riding; }
}

test('modo apuntado: no se activa solo por estar cerca un momento, sí al atacar', () => {
  const w = new Run(), e = w.foe('wolf', 9); e.state = 'chase'; w.run(2); assert.equal(w.g.focus, null, 'te persigue, pero no apunta'); assert.ok(w.g.threats.length > 0, 'los avisos siguen'); w.tap('attack', 0.1); assert.equal(w.g.focus, e); w.run(C.lock.engageTime - 0.6); assert.equal(w.g.focus, e); w.run(1); assert.equal(w.g.focus, null, 'se apaga si dejas de pelear');
});
for (const a of ['magic', 'special', 'burst'] as Action[]) test(`modo apuntado: también con ${a}`, () => { const w = new Run('maga'), e = w.foe('treant', 9); e.state = 'chase'; w.p.mana = 15; w.tap(a, 0.05); assert.equal(w.g.focus, e); });
test('modo apuntado: a los cuatro segundos junto al mismo enemigo, y no al pasar entre varios', () => {
  const w = new Run(), e = w.foe('patroller', 5); w.run(3.6); assert.equal(w.g.focus, null); w.run(0.8); assert.equal(w.g.focus, e); e.pos.z += 30; w.run(1.2); assert.equal(w.g.focus, null);
  const q = new Run(); let k = q.foe('patroller', 5); for (let i = 0; i < 4; i++) { q.run(1.6); k.dead = true; k = q.foe('patroller', 5, i % 2 ? 2 : -2); } assert.equal(q.g.focus, null, 'cada uno cuenta desde cero');
});
test('modo apuntado: atacar sin nadie cerca no hace nada, y fijar a mano sigue funcionando', () => {
  const w = new Run(), e = w.foe('wolf', 19); w.tap('attack', 0.2); assert.equal(w.g.focus, null); w.tap('focus', 0.1); assert.equal(w.g.lock, e);
});
for (const [who, name] of [['espadachin', 'patineta'], ['maga', 'levitación'], ['artificiero', 'cohete'], ['alquimista', 'ola']] as [CharId, string][]) test(`montura (${name}): dura mientras se mantiene la dirección, salta y se acaba al soltar`, () => {
  const w = new Run(who); w.put({ x: 0, y: 8, z: -172 }); w.cam = 0;
  assert.ok(w.ride(), 'monta'); w.run(1.8); assert.ok(w.p.kit.riding, 'sigue a los dos segundos'); assert.ok(w.p.speed > 18, `velocidad ${w.p.speed.toFixed(1)}`); w.inp.hold('jump'); w.run(0.15); assert.ok(w.p.kit.riding && w.p.vel.y > 5, `salta montado ${w.p.vel.y.toFixed(1)}`); w.inp.hold('jump', false); w.inp.hold('up', false); w.run(1.4); assert.equal(w.p.kit.riding, null, 'al soltar se baja');
});
test('la Maga levita: no toca el suelo y cruza el río y el lago sin caer', () => {
  const w = new Run('maga'); w.put({ x: 30, y: 3, z: -52 }); w.cam = 0; const hp = w.p.hp; assert.ok(w.ride()); let low = 9, over = false, wet = false; w.run(1.6, () => { if (!w.p.kit.hover) return; const y = Math.max(w.g.physics.ground(w.p.pos.x, w.p.pos.y, w.p.pos.z)?.y ?? -9, level.water(w.p.pos.x, w.p.pos.z)); if (w.p.kit.hover.t > 0.4) low = Math.min(low, w.p.pos.y - y); if (level.height(w.p.pos.x, w.p.pos.z) < WATER.river - 1) over = true; if (w.p.pos.y < WATER.river) wet = true; });
  assert.ok(over, 'pasa sobre el río'); assert.ok(!wet && low > 0.25, `altura mínima ${low.toFixed(2)}`); assert.equal(w.p.hp, hp); assert.ok(w.p.pos.z > -20); assert.ok((w.p.kit.trail?.n ?? 0) > 3, 'mariposas alrededor');
});
test('la Maga no trepa montañas levitando', () => { const w = new Run('maga'); w.put({ x: -60, y: 8, z: -150 }); w.cam = -Math.PI / 2; let top = -9; w.inp.hold('up'); for (let k = 0; k < 4; k++) { w.tap('dash', 0.75); w.tap('dash', 0.1); w.run(2, () => { top = Math.max(top, w.p.pos.y); }); } assert.ok(top < 26, `altura ${top.toFixed(0)}`); });
test('las monturas esquivan un poste fino, pero no una pared', () => {
  const go = (assist: number) => { const w = new Run('espadachin'); C.ride.assist = assist; w.put({ x: 0, y: 8, z: -172 }); w.cam = 0; w.g.physics.cylinder({ x: 0, y: 9, z: -132 }, 0.4, 4, true); w.g.physics.commit(); w.ride(); w.run(1.5); return w.has('crash'); };
  assert.ok(go(0), 'sin ayuda choca'); assert.ok(!go(1), 'con ayuda lo rodea');
});
test('gancho: un toque engancha; mantenido, se apunta a mano y se lanza al soltar', () => {
  const w = new Run('artificiero'), near = w.foe('wolf', 7), far = w.foe('wolf', 12, 5); w.inp.hold('special'); w.run(0.5); assert.ok(w.p.kit.sighting !== null, 'apunta'); assert.equal(w.p.kit.hook, null, 'aún no lanza'); assert.ok(w.has('sight'));
  const c = w.p.center, to = far.center, d = Math.hypot(to.x - c.x, to.y - c.y, to.z - c.z); w.g.sight = { from: { ...c }, dir: { x: (to.x - c.x) / d, y: (to.y - c.y) / d, z: (to.z - c.z) / d } }; w.run(0.2); w.inp.hold('special', false); w.run(0.05); assert.equal((w.p.kit.hook as { enemy: unknown } | null)?.enemy, far, 'va al que señala la mira, no al más cercano'); assert.ok(near.hp === near.maxHp);
});
test('gancho: atacar mientras se apunta lo cancela, y apuntar en el aire frena la caída', () => {
  const w = new Run('artificiero'); w.inp.hold('special'); w.run(0.4); w.tap('attack', 0.05); assert.equal(w.p.kit.sighting, null); assert.equal(w.p.kit.hook, null); w.inp.hold('special', false); w.run(0.5); w.p.pos.y += 14; w.p.onGround = false; w.inp.hold('special'); w.run(0.7); assert.ok(w.p.vel.y > -4, `cae a ${w.p.vel.y.toFixed(1)}`);
});
test('gancho: lo capturado sale contra el enemigo más cercano', () => {
  const w = new Run('artificiero'), a = w.foe('wolf', 9), b = w.foe('treant', 3, -7); b.state = 'chase'; w.tap('special', 1.1); assert.ok(w.has('hurl', 'enemigo') && w.has('slam', 'enemigo')); assert.ok(b.maxHp - b.hp >= C.artificer.throwDamage, `recibe ${b.maxHp - b.hp}`); assert.ok(a.hp < a.maxHp);
});
test('gancho: sin enemigos, contra el muro; y sin nada, contra el suelo', () => {
  const w = new Run('artificiero'); w.g.physics.box({ x: FIELD.x - 6, y: FIELD.y + 1, z: FIELD.z }, 1, 6, 8); w.g.physics.commit(); const a = w.foe('wolf', 9); w.tap('special', 1.2); assert.ok(w.has('hurl', 'muro') && w.has('slam', 'muro'), 'muro'); assert.ok(a.dead || a.maxHp - a.hp >= 18 + 26);
  const q = new Run('artificiero'); C.artificer.throwRange = 0.1; const b = q.foe('wolf', 9); q.tap('special', 1.6); assert.ok(q.has('hurl', 'suelo') && q.has('slam', 'suelo'), 'suelo'); assert.ok(b.dead || b.maxHp - b.hp >= 18 + 22);
});
test('brújula: la regala Nela, señala lo más a mano y se puede elegir qué busca', () => {
  const w = new Run(); assert.ok(w.s.quests().some((q) => q.id === 'brujula' && !q.done)); w.tap('compass', 0.1); assert.equal(w.s.data.compass, '', 'aún no la tiene'); const n = level.npcs.find((k) => k.id === 'nela')!; w.put(n, 1.3); w.tap('item', 0.2); for (let i = 0; i < 200 && w.s.busy; i++) w.tap('jump', 0.1); assert.ok(w.s.has('brujula')); assert.equal(w.s.data.compass, 'todo'); w.run(0.5);
  const t = w.g.compass.target!; assert.ok(t); assert.ok(!SEALED[t.def.id], 'primero lo que ya se puede coger'); t.set(true); w.s.data.taken['chest:' + t.def.id] = true; w.run(0.1); assert.notEqual(w.g.compass.target, t, 'pasa al siguiente');
  w.s.setCompass('mana'); w.run(0.5); assert.equal(w.g.compass.find, 'mana'); w.s.setCompass('corazon'); w.run(0.5); assert.equal(findOf(w.g.compass.target!), 'corazon'); w.tap('compass', 0.1); assert.equal(w.s.data.compass, ''); assert.equal(w.g.compass.target, null); w.tap('compass', 0.1); assert.equal(w.s.data.compass, 'corazon', 'recuerda la última elección'); assert.equal(readProgress(JSON.stringify(w.saved))!.compass, 'corazon');
});
test('brújula: avisa de lo que falta para cada tesoro sellado', () => {
  const w = new Run('espadachin', 'brujula'); for (const p of w.g.props.list) if (findOf(p) && (p.def.lock || SEALED[p.def.id])) assert.ok(Compass.barrier(p, w.g).length > 4, p.def.id);
  const gates = new Set(level.props.filter((p) => ['rubble', 'web', 'slab', 'rust', 'veil', 'crack', 'volt', 'arc', 'thornlock', 'thorndoor', 'minedoor', 'plug', 'boulder', 'drift', 'customs', 'shipdoor', 'keepdoor', 'tictac', 'stagedoor', 'cerrojo'].includes(p.kind)).map((p) => p.id)); for (const [id, [g]] of Object.entries(SEALED)) { assert.ok(gates.has(g), `${id}: no existe la puerta ${g}`); assert.ok(level.props.some((p) => p.id === id), id); } assert.ok(PLACES.quarry);
});
test('espacio para recorrer el mapa montado: árboles separados y caminos sin choques', () => {
  const T = level.trees.filter((t) => (Math.max(Math.abs(t.x), Math.abs(t.z)) < 148 || t.x > 200 && Math.max(Math.abs(t.x - 384), Math.abs(t.z)) < 148)); let tight = 0; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (Math.hypot(T[i].x - T[j].x, T[i].z - T[j].z) < 6.5) tight++; assert.ok(tight <= 14, `${tight} parejas de árboles demasiado juntas`);
  // Del puente al bosque y vuelta, siguiendo el camino con las dos primeras monturas.
  const road: [number, number][] = [[7, -62], [2, -42], [2, -13], [12, 6], [4, 26], [-10, 44], [-12, 66], [-8, 90], [-22, 118], [-20, 150]];
  for (const who of ['espadachin', 'maga'] as CharId[]) for (const pts of [road, [...road].reverse()]) { const w = new Run(who); w.put({ x: pts[0][0], y: level.height(...pts[0]), z: pts[0][1] }); w.p.kit.superDash(w.g, Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])); let i = 1, t = 0; while (i < pts.length && t < 25) { const [x, z] = pts[i]; if (Math.hypot(x - w.p.pos.x, z - w.p.pos.z) < 6) { i++; continue; } w.cam = Math.atan2(x - w.p.pos.x, z - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; w.run(STEP); t += STEP; assert.ok(w.p.kit.riding, `${who} se choca en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); } assert.equal(i, pts.length, `${who} no llega`); }
});
test('montura: pulsar el dash un poco pronto también vale', () => { const w = new Run('maga'); w.put({ x: 0, y: 8, z: -172 }); w.inp.hold('up'); w.tap('dash', 0.35); w.tap('dash', 0.6); assert.ok(w.p.kit.hover); });
