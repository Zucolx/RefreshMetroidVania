// El galeón: recorrerlo entero, el puzle de la mecha, la capitana y Sunny ya en el equipo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { dist2, yawOf, type V3 } from '../src/core/math.ts';
import type { Action } from '../src/core/controls.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { belowDecks, FLOORS, fromShip, MASTS, onDeck, SPARS } from '../src/data/galleon.ts';
import { HP } from '../src/data/harbor.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { surface, type EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { readProgress, type Progress } from '../src/sim/progress.ts';
import type { SunnyBoss } from '../src/sim/enemies/captain.ts';
import type { Enemy } from '../src/sim/enemies/enemy.ts';
import type { Sunny } from '../src/sim/kits/sunny.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), AT = { x: HP.ship[0], z: HP.ship[1] }, on = (x: number, y: number, z: number): V3 => ({ ...fromShip(AT, x, z), y }), QUAY = on(10.5, 0.5, -28);
const start = (id: string, ...f: string[]): Progress => { const p = trialProgress(TRIALS.find((t) => t.id === id)!); for (const k of f) p.flags[k] = true; return p; }, progress = (...f: string[]) => start('barco', ...f), mine = (...f: string[]) => start('sunny', ...f);
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = progress(), enemies = false, at: V3 = QUAY) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(at); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  /** Lo deja en el aire sobre este punto (para caer al agua). */
  drop(x: number, z: number, y = 1.5) { this.p.pos = { x, y, z }; this.p.vel = { x: 0, y: 0, z: 0 }; return this.run(1); }
  foe<T>(type: EnemyType, dx: number, dz: number, o: V3 = this.p.pos, frozen = true): T { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: o.x + dx, y: o.y + 0.1, z: o.z + dz }); this.run(0.05); return e as T; }
  finish() { let n = 0; while (this.s.busy && n++ < 2400) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { const n = level.npcs.find((q) => q.id === id)!; assert.ok(this.s.present(n), `${id} está en su sitio`); this.put(n, Math.sin(n.yaw) * 1.4, Math.cos(n.yaw) * 1.4); this.tap('item', 0.2); assert.ok(this.s.busy, `${id} habla`); return this.finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  use(kind: string, id: string, dx = 1.2, dz = 0) { this.put(this.prop(kind, id).pos, dx, dz); return this.tap('item', 0.2).finish(); }
  touch(kind: string, id: string) { this.put(this.prop(kind, id).pos); return this.run(0.3).finish(); }
}
const aboard = (o: { x: number; z: number }) => dist2(o, AT) < 48;

test('galeón: desde la balsa se llega andando a todo lo de a bordo, con la reja abierta', () => {
  const g = new Game({ level, enemies: false, progress: mine() }); for (const o of g.props.of('shipdoor')) if (!o.on) g.props.open(o, g); const ex = new Explorer(g, (x, z) => dist2({ x, z }, AT) < 46).run(QUAY), bad: string[] = [];
  for (const p of level.props) if (aboard(p) && p.y > 0 && !['anchor'].includes(p.kind) && !ex.near(p, 2.6)) bad.push(`${p.kind} ${p.id} (${p.x.toFixed(0)}, ${p.y.toFixed(1)}, ${p.z.toFixed(0)})`); for (const s of level.spawns) if (aboard(s) && (s.y ?? -9) > 1 && !ex.near({ x: s.x, y: s.y!, z: s.z }, 2.6)) bad.push(`${s.type} ${s.y}`); for (const t of level.tables) if (aboard(t) && !ex.near(t, 2.6)) bad.push('mesa'); assert.deepEqual(bad, []);
});
test('galeón: antes del banquete la porta está cerrada y dentro no se entra; la noche de los cañones la abre', () => {
  const a = new Trip(start('mareas'), false, on(9.6, FLOORS.guns, -6)); a.run(0.4); assert.ok(!a.prop('shipdoor', 'porta').on); a.cam = yawOf(-1, 0); a.inp.stick = { x: 0, y: 1 }; a.run(1.5); assert.ok(!belowDecks(AT, a.p.pos), 'la porta para'); a.inp.stick = { x: 0, y: 0 }; a.tap('item', 0.2); assert.ok(a.s.busy, 'se examina'); a.finish();
  const d = progress(); delete d.flags['gate:porta']; const b = new Trip(d, false, on(9.6, FLOORS.guns, -6)); b.run(0.4); assert.ok(b.prop('shipdoor', 'porta').on); b.cam = yawOf(-1, 0); b.inp.stick = { x: 0, y: 1 }; b.run(1.2); assert.ok(belowDecks(AT, b.p.pos), 'dentro'); assert.ok(b.s.has('porta_vista')); assert.ok(b.s.harborNight);
});
test('galeón: escaleras de verdad: balsa → cañones → bodega → cañones → cubierta → popa, sin saltar', () => {
  const w = new Trip(mine(), false), go = (x: number, z: number, n: string) => { const q = fromShip(AT, x, z); let t = 0; while (dist2(w.p.pos, q) > 0.9 && t < 14) { w.cam = yawOf(q.x - w.p.pos.x, q.z - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; w.run(STEP); t += STEP; } assert.ok(t < 14, `${n}: se queda en ${w.p.pos.y.toFixed(1)}`); }, y = (v: number, n: string) => assert.ok(Math.abs(w.p.pos.y - v) < 0.5, `${n}: ${w.p.pos.y.toFixed(2)}`);
  go(10.2, -25, 'pie de la plancha'); go(10.2, -7, 'plancha'); y(FLOORS.guns, 'rellano'); go(10, -6, 'rellano'); go(4, -6, 'porta'); go(2.6, 2, 'pasillo'); go(5.8, 2.6, 'boca de la bodega'); go(5.85, 13.2, 'bajada'); y(FLOORS.hold, 'bodega'); go(5.85, 2.6, 'subida'); y(FLOORS.guns, 'cañones'); go(2.6, 2, 'vuelta'); go(0, -13.6, 'popa'); go(-5.8, -14, 'reja'); go(-5.85, -2.6, 'escalera de cubierta'); y(FLOORS.deck, 'cubierta'); go(0, -4, 'cubierta'); go(6.1, -4.6, 'pie del castillo'); go(6.1, -15, 'castillo'); y(FLOORS.poop, 'popa');
});
test('jarcias: de verga en verga hasta la cofa, y el puente lleva a la otra', () => {
  const w = new Trip(mine(), false), P = [FLOORS.deck, ...SPARS.map(([y]) => y), MASTS[0][1]]; for (let i = 1; i < P.length; i++) assert.ok(P[i] - P[i - 1] < 4.3 && P[i] - P[i - 1] > 2, `escalón de ${(P[i] - P[i - 1]).toFixed(1)}`); for (const [y, s] of SPARS) { w.put(on(s * 2.4, y, 2)); assert.ok(Math.abs(w.p.pos.y - y) < 0.4, `verga a ${y}`); }
  w.put(on(0, MASTS[0][1], 3.6)); const q = on(0, MASTS[1][1], 13); let t = 0; while (dist2(w.p.pos, q) > 0.9 && t < 6) { w.cam = yawOf(q.x - w.p.pos.x, q.z - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; w.run(STEP); t += STEP; } assert.ok(t < 6 && Math.abs(w.p.pos.y - MASTS[1][1]) < 1, 'cruza el puente');
});
test('mecha: la bodega la guarda, el cañón la pide y la reja vuela', () => {
  const w = new Trip(progress(), true); C.debug.godMode = true; w.use('shipgun', 'reja', 1.4, 0); assert.ok(!w.s.has('gate:reja')); w.put(w.prop('relic', 'mecha').pos, 0, -1.4); w.run(0.3); assert.ok(!w.s.has('mecha'), 'hasta despejar la bodega, no');
  for (const e of w.g.enemies) if (e.spawn.camp === 'b1') e.takeDamage(9999, { x: 0, z: 0 }, 0, w.g, { source: 'x' }); w.run(0.5); assert.ok(w.s.has('camp:b1')); w.touch('relic', 'mecha'); assert.ok(w.s.has('mecha')); w.p.hp = w.p.maxHp; for (const e of w.g.enemies) if (e.spawn.camp === 'b2') e.dead = true; w.use('shipgun', 'reja', 1.4, 0); assert.ok(w.s.has('gate:reja') && w.prop('shipdoor', 'reja').on); assert.ok(w.ev.some((e) => e === 'cannon'));
});
const duel = (...f: string[]) => { const w = new Trip(progress('gate:reja', ...f), false, on(0, FLOORS.deck, -4)); w.run(0.4); w.finish(); let n = 0; while (!w.g.enemies.some((e) => e.type === 'sunny') && n++ < 400) w.run(STEP); return { w, b: w.g.enemies.find((e) => e.type === 'sunny') as SunnyBoss }; };
test('cubierta: Sunny baja de la cofa, habla y empieza el duelo; la escotilla se cierra', () => {
  const { w, b } = duel(); assert.ok(b, 'aparece'); assert.ok(w.s.has('sunny_vista') && w.ev.includes('parrot:grito')); assert.equal(w.g.arenas.active?.def.id, 'sunny'); assert.ok(w.s.hatch); const h = w.g.physics.ground(on(-5.8, 0, -8).x, FLOORS.deck + 1, on(-5.8, 0, -8).z, 6); assert.ok(h && Math.abs(h.y - FLOORS.deck) < 0.1, 'no hay hueco'); w.run(0.3); assert.ok(!w.s.sunnyHere);
});
test('Sunny: usa todo su repertorio, nunca se sale de la cubierta y se cansa', () => {
  const { w, b } = duel(); C.debug.godMode = true; const seen = new Set<string>(); b.hp = b.maxHp = 5000; w.run(75, () => { seen.add(b.state); if (b.bird) seen.add('loro'); assert.ok(onDeck(AT, b.pos, -0.6) || b.pos.y > FLOORS.deck, `${b.state} en ${JSON.stringify(b.pos)} muerta ${b.dead} sala ${w.g.arenas.active?.def.id} tapa ${w.s.hatch} jug ${JSON.stringify(w.p.pos)}`); const a = Math.sin(w.s.data.time * 0.7); w.inp.stick = { x: a, y: w.s.data.time % 16 < 9 ? 0.6 : -0.6 }; w.cam = yawOf(b.pos.x - w.p.pos.x, b.pos.z - w.p.pos.z); if (w.s.data.time % 3 < STEP) w.inp.tap('attack'); }); C.debug.godMode = false; for (const s of ['combo', 'cross', 'thrust', 'shots', 'cannonWarn', 'leap', 'tired']) assert.ok(seen.has(s), `falta ${s}: ${[...seen]}`);
});
test('Sunny: la guardia para los golpes de frente y contraataca; por la espalda o con explosiones se rompe', () => {
  const { w, b } = duel(); C.enemies.frozen = true; const p = w.p, face = () => { b.yaw = yawOf(p.pos.x - b.pos.x, p.pos.z - b.pos.z); }, guard = () => { b.state = 'guard'; b.timer = 2; b.stun = 0; }; w.put({ ...b.pos }, 0, 1.6); face(); guard(); const hp = b.hp; b.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'sword', melee: true }); assert.equal(b.hp, hp); assert.equal(b.state, 'counter'); guard(); b.yaw += Math.PI; b.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'sword', melee: true }); assert.ok(b.hp < hp); assert.equal(b.state, 'tired'); guard(); face(); b.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'bomba' }); assert.equal(b.state, 'tired');
});
test('Sunny: quien cae al mar vuelve por los aires', () => {
  const { w, b } = duel(); const o = on(14, 0, 4); w.p.pos = { ...o, y: 0.5 }; w.run(1.2); assert.ok(b); assert.ok(w.p.pos.y > FLOORS.deck - 0.5 && onDeck(AT, { ...w.p.pos, y: FLOORS.deck }), 'de vuelta en cubierta'); assert.ok(!w.p.dead);
});
test('Sunny se rinde, recibe la insignia, amanece, y se une', () => {
  const { w, b } = duel(); b.takeDamage(99999, { x: 0, z: 0 }, 0, w.g, { source: 'sword' }); assert.ok(b.yielding && !b.dead); w.finish(); assert.ok(b.dead); for (const f of ['sunny_une', 'insignia_dada', 'gate:camarote']) assert.ok(w.s.has(f), f); assert.ok(!w.s.harborNight, 'amanece'); w.run(0.4); assert.ok(w.s.has('arena:sunny')); assert.ok(!w.s.hatch); assert.ok(w.s.roster.includes('sunny')); assert.ok(w.prop('shipdoor', 'camarote').on); assert.ok(level.npcs.some((n) => n.id === 'contramaestre' && w.s.present(n))); w.s.save(); const v = new Trip(readProgress(JSON.stringify(w.s.data))!); assert.ok(v.s.sailed);
});
test('si pierdes, Sunny te espera: el duelo vuelve a empezar sin repetir la charla', () => {
  const { w } = duel(); w.p.hp = 1; w.p.team.forEach((k) => { w.p.bench[k] = 1; }); w.g.arenas.active!.reset(w.g); w.run(0.2); w.put(on(0, FLOORS.deck, -4)); let n = 0; while (!w.g.arenas.active && n++ < 300) w.run(STEP); assert.equal(w.g.arenas.active?.def.id, 'sunny'); assert.ok(!w.s.busy);
});
test('timón: el Corazón del Mar os deja en tierra firme en cada destino', () => {
  for (let i = 0; i < 4; i++) { const w = new Trip(mine(), false); w.put(w.prop('helm', 'timon').pos, 0.4, -1.3); w.tap('item', 0.2); assert.ok(w.s.busy); let n = 0; while (!w.s.dialog?.options && n++ < 60) w.tap('jump', 0.1); for (let k = 0; k < i; k++) w.tap('down', 0.1); w.finish(); w.run(0.5); assert.ok(w.p.onGround && w.p.swim === null && w.p.tread === null, `destino ${i}: en el suelo`); assert.ok(dist2(w.p.pos, AT) > 20 && w.p.pos.y > 0.5, `destino ${i}`); }
});

// --- Sunny en el equipo ---
const K = (w: Trip) => w.p.kits.sunny as Sunny, FIELD: V3 = { x: -686, y: 4.6, z: -374 };
test('Sunny jugable: la espada encadena, el aspa golpea dos veces y el parry funciona', () => {
  const w = new Trip(mine(), false, FIELD), e = w.foe<Enemy>('treant', 0, 1.9); e.hp = e.maxHp = 900; for (let i = 0; i < 3; i++) { w.tap('attack', 0.42); } const a = 900 - e.hp; assert.ok(a >= 2 * C.sunny.damage1 + C.sunny.damage3 - 1, `combo: ${a}`); e.pos.x = w.p.pos.x; e.pos.z = w.p.pos.z + 1.9; const h = e.hp; w.run(0.6); w.hold('attack', 0.8); w.run(0.5); assert.ok(h - e.hp >= 2 * C.sunny.crossDamage, `aspa: ${h - e.hp}`);
});
test('Sunny jugable: carabina y cañón de mano, con retroceso; apuntado al suelo la lanza por los aires', () => {
  const w = new Trip(mine(), false, FIELD), e = w.foe<Enemy>('treant', 0, 11); e.hp = e.maxHp = 900; w.tap('special', 0.6); assert.equal(K(w).mode, 'carabina'); w.tap('attack', 0.8); assert.ok(900 - e.hp >= C.sunny.shotDamage); const h = e.hp; w.hold('attack', 1.5); w.run(1); assert.ok(h - e.hp >= C.sunny.cannonDamage, `cañón: ${h - e.hp}`);
  e.dead = true; const y = w.p.pos.y; w.run(0.6); w.inp.hold('attack'); w.run(1.5); w.inp.hold('focus'); w.run(0.1); w.inp.hold('attack', false); let top = y; w.run(1, () => { top = Math.max(top, w.p.pos.y); }); w.inp.hold('focus', false); assert.ok(top - y > 6, `sube ${(top - y).toFixed(1)} m`);
});
test('Sunny jugable: planea con el loro sin amuleto, y al entrar en combate el loro pelea', () => {
  const d = mine(); d.off = ['viento']; const w = new Trip(d, false, FIELD); w.tap('jump', 0.25); w.inp.hold('jump'); let flew = false; w.run(1.1, () => { flew ||= w.p.gliding; }); assert.ok(flew, 'planea'); w.inp.hold('jump', false); w.run(1.5); const e = w.foe<Enemy>('treant', 3, 4), h = e.hp; w.p.swapTo(w.g, 'maga'); w.run(4); w.p.swapTo(w.g, 'sunny'); w.run(2.2); assert.ok(h - e.hp >= C.sunny.parrotDamage, `loro: ${h - e.hp}`);
});
test('Sunny jugable: la ola cruza la bahía sin amuleto de las mareas y arrastra a quien pille', () => {
  const d = mine(); d.off = ['mareas']; const w = new Trip(d, false, { x: -760, y: 2.6, z: -384 }); assert.ok(!w.p.tides); w.cam = yawOf(-1, -0.45); w.inp.stick = { x: 0, y: 1 }; w.p.sprinting = true; w.p.kit.superDash(w.g, w.cam); let wet = 0; w.run(3, () => { if (surface(level, w.p.pos.x, w.p.pos.z) > -1 && (w.g.physics.ground(w.p.pos.x, w.p.pos.y + 0.5, w.p.pos.z, 1.6)?.y ?? -9) < -0.5) wet += STEP; assert.ok(w.p.swim === null, 'no se hunde'); }); assert.ok(wet > 1.5, `${wet.toFixed(1)} s sobre el mar`);
});
test('Sunny jugable: se guarda y se carga en el equipo, y el retroceso hacia abajo solo vale una vez por salto', () => {
  const w = new Trip(mine(), false, FIELD); w.s.save(); assert.equal(readProgress(JSON.stringify(w.s.data))!.who, 'sunny'); w.tap('special', 0.5); w.tap('jump', 0.3); w.inp.hold('focus'); w.tap('attack', 0.05); const v = w.p.vel.y; w.run(0.4); w.tap('attack', 0.05); assert.ok(v > 8, `sube: ${v}`); assert.ok(w.p.vel.y < 4, 'la segunda ya no'); w.inp.hold('focus', false); void Projectile;
});
