// Descansar y conversar: animaciones de reposo, el equipo a la mesa y los planos de los diálogos.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FakeInput } from '../src/core/input.ts';
import { wrap, yawOf, type V3 } from '../src/core/math.ts';
import { CHAR_IDS, type CharId } from '../src/data/characters.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { DUO, IDLE_NAMES, REST_TIME as R, SEATS, SEAT_R } from '../src/data/idles.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, type Progress } from '../src/sim/progress.ts';
import type { GameEvent } from '../src/sim/events.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: -10, y: 8, z: -84 };
const TEAM = ['intro', 'friends', 'friends2', 'equipo', 'amulet_agua', 'gate:claro', 'gate:valle', 'gate:pantano', 'gate:cantera'];
const ALL = [...TEAM, 'alq_une', 'rosa_viva', 'rosa_une', 'metal_libre', 'metal_une', 'gate:bosque', 'gate:cima', 'esgrimista_une', 'lobo_une', 'sunny_une', 'relojero_une', 'titiritero_une'];
class Trip {
  g: Game; inp = new FakeInput(); ev: GameEvent[] = [];
  constructor(flags: string[] = ALL, team: CharId[] = ['espadachin', 'maga', 'artificiero'], at: V3 = FIELD) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; const d: Progress = newProgress(); for (const f of flags) d.flags[f] = true; d.team = team; d.who = team[0]; this.g = new Game({ level, enemies: false, progress: d }); this.s.tip = () => {}; this.put(at); this.p.hp = this.p.maxHp; this.p.mana = this.p.maxMana; }
  get p() { return this.g.player; } get s() { return this.g.story!; } get i() { return this.g.idle; } solo() { return this.i.solo; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), 0); this.ev.push(...this.g.takeEvents()); each?.(); } return this; }
  put(o: V3) { this.p.pos = { x: o.x, y: (this.g.physics.ground(o.x, o.y + 1.6, o.z, 12)?.y ?? o.y) + 0.05, z: o.z }; this.p.vel = { x: 0, y: 0, z: 0 }; return this.run(0.1); }
  sit(name: string) { const t = level.tables.find((q) => q.name === name)!; this.put({ x: t.x + Math.sin(t.yaw + 0.6) * 1.8, y: t.y, z: t.z + Math.cos(t.yaw + 0.6) * 1.8 }); this.inp.tap('item'); this.run(0.2); assert.ok(this.p.resting, 'se sienta'); return t; }
  texts() { return this.ev.filter((e) => e.text).map((e) => e.text!); }
}

test('reposo: quieto 3,5 s hace la primera, y luego alterna las dos', () => {
  for (const who of CHAR_IDS) {
    const w = new Trip(ALL, [who, ...(['espadachin', 'maga', 'artificiero'] as CharId[]).filter((c) => c !== who).slice(0, 2)]); w.ev = []; w.run(R.delay - 0.3); assert.equal(w.solo(), null, `${who}: aún espera`); w.run(0.5); assert.equal(w.solo()?.kind, 0, `${who}: empieza`); assert.ok(w.texts().includes(IDLE_NAMES[who][0]), who);
    w.run(R.time); assert.equal(w.solo(), null, `${who}: descansa entre una y otra`); w.run(R.gap); assert.equal(w.solo()?.kind, 1, `${who}: la segunda`); assert.ok(w.ev.filter((e) => e.type === 'idle').length > 3, `${who}: suena y chispea`);
  }
});
test('reposo: se corta al moverse, al atacar, con enemigos cerca, sin vida o al hablar', () => {
  const w = new Trip(); w.run(4.5); assert.ok(w.i.solo); w.inp.stick = { x: 0, y: 1 }; w.run(0.1); assert.equal(w.i.solo, null, 'andar'); w.inp.stick = { x: 0, y: 0 };
  w.run(4.6); assert.ok(w.i.solo); w.inp.tap('attack'); w.run(0.05); assert.equal(w.i.solo, null, 'atacar');
  w.run(5.2); assert.ok(w.i.solo); C.enemies.frozen = true; const e = w.g.spawn({ type: 'wolf', x: w.p.pos.x + 8, z: w.p.pos.z }); e.state = 'chase'; w.run(0.1); assert.equal(w.i.solo, null, 'enemigo cerca'); e.dead = e.lost = true; w.run(0.1); C.enemies.frozen = false;
  w.p.hp = w.p.maxHp * 0.6; w.run(0.2); assert.ok(w.p.meditating && !w.i.solo, 'herido, medita'); w.p.hp = w.p.maxHp; w.p.mana = w.p.maxMana; let q = 0; while (!w.i.solo && (q += STEP) < 12) w.run(STEP); assert.ok(w.i.solo, 'curado y pasado el combate, vuelve a entretenerse');
  w.s.play((function* () { let t = 0; yield (dt: number) => (t += dt) > 1; })() as never); w.run(0.1); assert.equal(w.i.solo, null, 'en una escena');
});
test('reposo: el Lobo-Dragón lleva la camiseta rota hasta que la cose', () => { const w = new Trip(ALL, ['lobodragon', 'maga', 'espadachin']); w.run(R.delay + 1); assert.ok(!w.i.torn); w.run(1); assert.ok(w.i.torn, 'desgarrada'); w.run(R.time + R.gap - 1); assert.ok(w.i.torn, 'sigue rota al empezar a coser'); w.run(5); assert.ok(!w.i.torn, 'como nueva'); });
test('reposo: con los dos slimes, la tercera es un baile y el otro sale a bailar', () => { const w = new Trip(ALL, ['rosa', 'metal', 'espadachin']); w.run(R.delay + (R.time + R.gap) * 2 + 1); assert.equal(w.i.solo?.kind, DUO); assert.equal(w.i.mate?.who, 'metal'); const m = w.i.mate!; assert.ok(Math.hypot(m.pos.x - w.p.pos.x, m.pos.z - w.p.pos.z) > 1); w.inp.stick = { x: 1, y: 0 }; w.run(0.1); assert.equal(w.i.mate, null); });

test('mesas: en todas caben tres, sentados en suelo firme y sin paredes en medio', () => {
  const g = new Game({ level, enemies: false }), bad: string[] = [];
  for (const t of level.tables) for (const a of SEATS) { const x = t.x + Math.sin(a + t.yaw) * SEAT_R, z = t.z + Math.cos(a + t.yaw) * SEAT_R, y = g.physics.ground(x, t.y + 1, z, 4)?.y; if (y === undefined || Math.abs(y - t.y) > 0.4) bad.push(`${t.name} ${a}: suelo ${y?.toFixed(2)} y mesa ${t.y.toFixed(2)}`); else if (!g.physics.sees({ x: t.x, y: t.y + 1, z: t.z }, { x, y: y + 1, z })) bad.push(`${t.name} ${a}: hay una pared`); }
  assert.deepEqual(bad, []);
});
test('mesa: el equipo se sienta, se levantan por turnos y los demás aplauden', () => {
  const w = new Trip(); w.sit('Puente del río'); assert.deepEqual(w.i.seats.map((s) => s.e.who).sort(), ['artificiero', 'espadachin', 'maga']); assert.ok(w.i.seats.every((s) => s.e.act === 'sit')); assert.equal(w.i.others('espadachin').length, 2);
  const seen = new Set<CharId>(); const until = (ok: () => boolean, max: number, what: string) => { let t = 0; while (!ok() && (t += STEP) < max) w.run(STEP); assert.ok(ok(), what); }; for (let k = 0; k < 3; k++) { w.ev = []; until(() => !!w.i.show, R.table + 1, `turno ${k}`); const e = w.i.seats[w.i.show!.i].e; seen.add(e.who); w.run(R.rise + 1); assert.equal(e.act, 'show'); w.run(R.time - 0.6); assert.equal(w.i.seats.filter((s) => s.e.act === 'clap').length, 2, 'aplauden los otros dos'); assert.equal(w.ev.filter((q) => q.kind === 'aplauso').length, 2); w.run(R.cheer + 0.4); assert.ok(w.i.seats.every((s) => s.e.act === 'sit'), 'vuelven a sentarse'); }
  assert.equal(seen.size, 3, 'actúan los tres'); w.inp.tap('jump'); w.run(0.2); assert.equal(w.p.resting, null); assert.equal(w.i.seats.length, 0); assert.equal(w.i.others('espadachin').length, 0);
});
test('mesa: los slimes bailan juntos sin salir dos veces, y al cambiar de equipo cambian los asientos', () => {
  const w = new Trip(ALL, ['metal', 'rosa', 'espadachin']); w.sit('Puente del río'); w.run(R.table + R.rise + 1.5); assert.equal(w.i.show && w.i.seats[w.i.show.i].e.who, 'metal'); const who = w.i.others('metal').map((e) => e.who); assert.deepEqual([...who].sort(), ['espadachin', 'rosa']); assert.equal(w.i.mate?.who, 'rosa');
  w.p.setTeam(['metal', 'maga', 'alquimista']); w.run(0.1); assert.deepEqual(w.i.seats.map((s) => s.e.who).sort(), ['alquimista', 'maga', 'metal']); assert.equal(w.i.mate, null);
});
test('mesa: solo al principio del viaje también se descansa', () => { const w = new Trip(['intro'], ['espadachin']); w.sit('Puente del río'); assert.equal(w.i.seats.length, 1); w.run(R.table + R.rise + R.time + R.rise + 1); assert.ok(!w.p.dead && w.i.seats[0].e.act === 'sit'); });

/** Habla con un vecino y mira cada plano. */
function talk(id: string, flags: string[], who: CharId, narrow = false): { voices: Set<string>; lines: number; cast: Set<string> } {
  const w = new Trip(flags, who === 'espadachin' ? ['espadachin', 'maga', 'artificiero'] : [who, 'espadachin', 'artificiero']), n = level.npcs.find((k) => k.id === id)!, a = n.yaw + 0.3, st = w.s.stage, voices = new Set<string>(), cast = new Set<string>(); st.narrow = narrow; w.put({ x: n.x + Math.sin(a) * 1.7, y: n.y, z: n.z + Math.cos(a) * 1.7 }); w.inp.tap('item'); let last = '', by = '', lines = 0, side = 0, held = { x: 0, z: 0 };
  for (let i = 0; i < 60 * 80; i++) {
    if (i % 6 === 5) w.inp.tap('jump'); w.run(STEP); if (!w.s.busy && i > 20) break; const d = w.s.dialog, f = st.frame, T = st.talker; if (!d || !f || !T) continue; for (const c of st.cast) cast.add(c.who); const tag = `${id} con ${who}, ${d.who}: «${d.text.slice(0, 30)}»`;
    // Mientras habla la misma persona, el plano no salta
    if (by === d.who) assert.ok(Math.hypot(f.pos.x - held.x, f.pos.z - held.z) < 0.35 || d.text !== last, tag + ' salta a mitad de frase'); held = { x: f.pos.x, z: f.pos.z }; by = d.who; if (d.text === last) continue; last = d.text; lines++; voices.add(d.who);
    const vx = f.look.x - f.pos.x, vy = f.look.y - f.pos.y, vz = f.look.z - f.pos.z, hx = T.x - f.pos.x, hy = T.y - f.pos.y, hz = T.z - f.pos.z, D = Math.hypot(hx, hy, hz), h = Math.abs(wrap(yawOf(hx, hz) - yawOf(vx, vz))), v = Math.atan2(hy, Math.hypot(hx, hz)) - Math.atan2(vy, Math.hypot(vx, vz));
    assert.ok(h < (narrow ? 0.12 : 0.3), `${tag} se sale por un lado (${h.toFixed(2)})`); assert.ok(v > 0 && v < 0.3, `${tag} mal de altura (${v.toFixed(2)})`); assert.ok(D > 1.2 && D < 4.5, `${tag} a ${D.toFixed(1)} m`); assert.ok(!w.g.physics.cast({ x: T.x, y: T.y, z: T.z }, -hx, -hy, -hz, D - 0.05, true), `${tag} tapado por una pared`);
    // Siempre del mismo lado de la línea entre los dos
    const P = w.p.pos, N = w.s.partner; if (N) { const s = Math.sign((f.pos.x - P.x) * (N.z - P.z) - (f.pos.z - P.z) * (N.x - P.x)); if (side && s !== side) assert.fail(tag + ' cruza la línea'); side = s; }
  }
  assert.ok(!w.s.busy, `${id}: termina`); assert.equal(st.cast.length, 0, 'al acabar no queda nadie de más'); assert.equal(st.frame, null); return { voices, lines, cast };
}
test('diálogos: cada voz tiene su plano, en escena, a la vista y sin cruzar la línea', () => {
  const CASES: [string, string[], string[]][] = [['maga', ['intro'], ['Maga', 'Artificiero', 'Espadachín']], ['elvira', TEAM, ['Espadachín']], ['reina', TEAM, ['Maga']], ['esgrimista', TEAM, ['Artificiero']], ['juncia', TEAM, ['Artificiero', 'Maga']], ['brok', [...TEAM, 'gate:fragua'], ['Artificiero']], ['dura', TEAM, ['Artificiero']], ['guardiana', [...TEAM, 'rosa_viva', 'rosa_une', 'gate:taller-puerta'], ['Slime Rosa']], ['espina', [...TEAM, 'gate:bosque', 'gate:cima', 'gate:rosas', 'esgrimista_une', 'arena:bruja'], ['Esgrimista']]];
  for (const [id, flags, want] of CASES) for (const who of (flags.includes('equipo') ? ['espadachin', 'maga'] : ['espadachin']) as CharId[]) for (const narrow of [false, true]) { const r = talk(id, flags, who, narrow); for (const v of want) assert.ok(r.voices.has(v), `${id}: habla ${v}`); assert.ok(r.lines > 3); }
});
test('diálogos: quien habla sin estar en el equipo también aparece, y el Espadachín aunque no vaya delante', () => {
  assert.ok(talk('guardiana', [...TEAM, 'rosa_viva', 'rosa_une', 'gate:taller-puerta'], 'maga').cast.has('rosa')); assert.ok(talk('elvira', TEAM, 'maga').cast.has('espadachin'));
});
