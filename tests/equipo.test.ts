import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import type { V3 } from '../src/core/math.ts';
import type { CharId } from '../src/data/characters.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import type { Artificer } from '../src/sim/kits/artificer.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: 30, y: level.height(30, -66), z: -66 };
const progress = (...flags: string[]): Progress => { const p = newProgress(); for (const f of ['intro', 'friends', 'friends2', 'equipo', ...flags]) p.flags[f] = true; return p; };
class Team {
  g: Game; inp = new FakeInput(); ev: string[] = []; saved: Progress | null = null; cam = 0;
  constructor(who: CharId = 'espadachin', ...flags: string[]) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.mage.morphChance = 0; C.enemies.meleeStunChance = 0; const d = progress(...flags); d.who = who; this.g = new Game({ level, enemies: false, progress: d }); this.g.story!.onSave = (p) => { this.saved = structuredClone(p); }; this.put(FIELD); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type)); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  tech(a: Action, t = 0.1) { this.inp.hold('focus'); this.run(STEP); this.inp.tap(a); this.run(STEP); this.inp.hold('focus', false); return this.run(t); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 2, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 300) this.tap('jump', 0.1); return this; }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  until(ok: () => boolean, max: number) { let t = 0; while (!ok() && t < max) { this.run(STEP); t += STEP; } return ok(); }
}

test('relevo: S pasa al siguiente, A+S al anterior, con espera y vida propia', () => {
  const w = new Team(); w.p.hp = 60; w.tap('swap', 0.7); assert.equal(w.p.who, 'maga'); assert.equal(w.p.maxHp, 85); assert.equal(w.p.hp, 85); assert.ok(w.ev.includes('entry'));
  w.tap('swap', 0.2); assert.equal(w.p.who, 'maga', 'aún en espera'); w.run(3); w.tech('swap', 0.7); assert.equal(w.p.who, 'espadachin'); assert.ok(w.p.hp > 65 && w.p.hp < 72, `recupera en el banquillo: ${w.p.hp}`);
});
test('en solitario no hay relevo', () => { const w = new Team(); w.p.team = ['espadachin']; w.tap('swap', 0.3); assert.equal(w.p.who, 'espadachin'); });
test('si uno cae entra el siguiente; si caen los tres, se reaparece con todos', () => {
  const w = new Team(), fall = () => { w.p.invulnT = 0; w.p.entryT = 0; w.p.hurt(999, FIELD, w.g); };
  fall(); assert.equal(w.p.who, 'maga'); assert.ok(!w.p.dead); w.run(0.7); w.p.swapCd = 0; w.tap('swap', 0.7); assert.equal(w.p.who, 'artificiero'); w.run(3); w.tap('swap', 0.7); assert.equal(w.p.who, 'maga', 'el caído no entra');
  fall(); assert.equal(w.p.who, 'artificiero'); fall(); assert.ok(w.p.dead); w.run(2.2); assert.ok(!w.p.dead); assert.equal(w.p.ko.size, 0);
});
test('la partida recuerda quién va delante, estrellas y amuletos', () => {
  const w = new Team('artificiero', 'amulet_agua', 'amulet_fuego'); w.s.data.coins = 150; assert.equal(w.s.cannotForge('artificiero'), null); w.s.forge('artificiero'); assert.equal(w.s.data.coins, 50); assert.equal(w.p.power, C.stars.damage[1]); assert.match(w.s.cannotForge('maga')!, /50 monedas/);
  w.s.data.taken['gem:hondo'] = true; w.s.forge('maga'); assert.equal(w.s.starsOf('maga'), 2); assert.equal(w.s.data.coins, 50, 'la gema paga'); w.s.toggleAmulet('agua'); assert.ok(!w.p.water);
  const d = readProgress(JSON.stringify(w.saved))!; assert.deepEqual([d.who, d.stars, d.off, d.gems], ['artificiero', { artificiero: 2, maga: 2 }, ['agua'], 1]); const b = readProgress('{"v":1,"who":"x","stars":{"maga":9},"off":[3,"zz"]}')!; assert.deepEqual([b.who, b.stars, b.off], ['espadachin', { maga: 3 }, []]);
});
test('Maga: combo de chispas a distancia y ráfaga de mariposas', () => {
  const w = new Team('maga'), e = w.foe('wolf', 9); w.tap('attack', 0.3).tap('attack', 0.3).tap('attack', 0.9); assert.equal(e.maxHp - e.hp, 9 + 9 + 15);
  const f = w.foe('treant', 10, 3); f.state = 'chase'; e.dead = true; w.hold('attack', 1.4).run(2); assert.ok(f.maxHp - f.hp >= 50, `mariposas: ${f.maxHp - f.hp}`);
});
test('Maga: viento bajo los pies, planeo y hadas que curan desde el banquillo', () => {
  const w = new Team('maga'), e = w.foe('patroller', 0.6); w.p.pos.y += 4; w.run(0.05); w.tech('attack', 0.05); assert.ok(w.p.vel.y > 18, `impulso ${w.p.vel.y}`); assert.ok(e.hp < e.maxHp); e.dead = true;
  w.put(FIELD); w.tap('jump', 0.25); w.inp.hold('jump'); w.run(0.8); assert.ok(w.p.gliding); assert.ok(w.p.vel.y > -4); w.inp.hold('jump', false); w.run(1.5);
  w.tap('special', 0.3); assert.ok(w.p.kits.maga.fairies); w.run(3); w.tap('swap', 0.6); w.p.hp = 40; w.run(3); assert.ok(w.p.hp >= 48, `cura ${w.p.hp}`); w.run(20); assert.equal(w.p.kits.maga.fairies, null);
});
test('Maga: una chispa puede convertir en rana, y la rana da las monedas', () => {
  const w = new Team('maga'); C.mage.morphChance = 1; const e = w.foe('wolf', 7); w.tap('attack', 0.5); const f = w.g.enemies.find((k) => k.type === 'frog'); assert.ok(e.dead && f && !f.dead); f.takeDamage(5, { x: 0, z: 0 }, 0, w.g, { source: 'spark' }); w.run(0.05); assert.ok(w.g.props.coins.length > 0);
});
test('Artificiero: cadena, bomba rebotadora y bomba que impulsa', () => {
  const w = new Team('artificiero'), e = w.foe('wolf', 3.5); w.tap('attack', 0.36).tap('attack', 0.36).tap('attack', 0.6); assert.equal(e.maxHp - e.hp, 36); e.hp = e.maxHp; e.vel = { x: 0, y: 0, z: 0 }; e.pos.z = FIELD.z + 8;
  w.hold('attack', 1).run(2.6); assert.ok(e.dead || e.maxHp - e.hp >= 40, `bomba: ${e.maxHp - e.hp}`); w.put(FIELD); w.tap('jump', 0.12); let top = 0; w.inp.hold('focus'); w.run(STEP); w.inp.tap('attack'); w.run(0.8, () => { top = Math.max(top, w.p.pos.y - FIELD.y); }); assert.ok(top > 5, `salto bomba: ${top.toFixed(1)}`);
});
test('gancho: atrae al ligero, asalta al pesado', () => {
  const w = new Team('artificiero'), e = w.foe('wolf', 11); C.enemies.frozen = false; e.state = 'idle'; w.tap('special', 0.55); assert.ok(e.hp < e.maxHp || e.dead); assert.ok(Math.abs(w.p.pos.z - FIELD.z) < 2, 'el Artificiero no se mueve'); e.dead = true; w.run(1);
  w.put(FIELD); const t = w.foe('treant', 11); t.state = 'chase'; w.tap('special', 0.6); assert.ok(t.maxHp - t.hp >= 28); assert.ok(w.p.pos.z > FIELD.z + 4, 'vuela hacia él');
});
test('gancho: el Peñón del Viento se sube de anilla en anilla', () => {
  const w = new Team('artificiero'); w.put({ x: -72, y: 9, z: -138 });
  const top = w.prop('amulet', 'viento').pos;
  for (let i = 0; i < 4; i++) {
    const a = w.prop('anchor', 'penon' + i).pos, face = () => { w.cam = Math.atan2(a.x - w.p.pos.x, a.z - w.p.pos.z); }; face(); w.inp.stick = { x: 0, y: 1 }; w.tap('special'); const k = w.p.kit as Artificer;
    assert.ok(w.until(() => k.hook?.phase === 'swing', 1.5), `no alcanza la anilla ${i} desde ${JSON.stringify(w.p.pos)}`); const n = i < 3 ? w.prop('anchor', 'penon' + (i + 1)).pos : top; w.cam = Math.atan2(n.x - w.p.pos.x, n.z - w.p.pos.z); w.run(0.3); w.tap('jump', 0.12);
  }
  w.inp.stick = { x: 0, y: 1 }; for (let i = 0; i < 90 && !(w.p.onGround && w.p.pos.y > 39); i++) { w.cam = Math.atan2(top.x - w.p.pos.x, top.z - w.p.pos.z); if (i === 12) w.inp.tap('jump'); w.run(STEP); } assert.ok(w.p.pos.y > 39, `altura ${w.p.pos.y.toFixed(1)}`);
});
test('las puertas de habilidad solo ceden a lo suyo, y se recuerdan', () => {
  const w = new Team('artificiero', 'amulet_fuego', 'amulet_tierra'), r = w.prop('rubble', 'cantera'); w.put(r.pos, 9); w.g.areaDamage(r.pos, 8, 10, 0, 'explosion'); assert.ok(!r.on); w.p.yaw = -Math.PI / 2; w.cam = -Math.PI / 2; w.inp.stick = { x: 0, y: 0.2 }; w.run(0.1); w.inp.stick = { x: 0, y: 0 }; w.hold('attack', 1).run(2.6); assert.ok(r.on, 'la bomba abre el derrumbe'); assert.ok(w.s.has('gate:cantera'));
  const n = w.prop('web', 'nido'); w.put(n.pos, 8); w.p.mana = 15; w.p.yaw = -Math.PI / 2; w.tech('special', 1.5); assert.ok(n.on, 'el fuego quema la telaraña');
  const s = w.prop('slab', 'hondo1'); w.put(s.pos); w.tap('jump', 1.2); assert.ok(!s.on, 'un salto normal no basta'); w.inp.hold('focus'); w.run(STEP); w.inp.hold('jump'); w.run(1.5); w.inp.hold('jump', false); w.run(STEP); w.inp.hold('focus', false); w.run(2); assert.ok(s.on, 'la caída alta lo rompe'); assert.ok(w.p.pos.y < 2);
  const g = new Game({ level, enemies: false, progress: w.saved! }); assert.ok(g.props.list.filter((p) => p.def.kind === 'rubble' || p.def.kind === 'web').every((p) => p.on));
});
test('sala de desafío: se cierra, tres oleadas y premio; si cae el equipo, se reinicia', () => {
  const w = new Team('espadachin', 'gate:cantera'), d = level.arenas.find((a) => a.id === 'forja')!, a = w.g.arenas.list.find((k) => k.def === d)!; w.put(d); w.run(1.5); assert.equal(a.state, 'fight'); assert.equal(w.g.arenas.active, a);
  w.p.team = ['espadachin']; w.p.invulnT = 0; w.p.hurt(999, d, w.g); w.run(0.1); assert.equal(a.state, 'idle'); assert.ok(!w.g.enemies.some((e) => e.spawn.arena && !e.dead)); w.run(2.5); w.put(d); w.run(1.6);
  C.debug.godMode = true; for (let i = 0; i < 3; i++) { for (const e of [...w.g.enemies]) e.takeDamage(9999, { x: 0, z: 0 }, 0, w.g, { source: 'sword' }); w.run(1.6); } assert.equal(a.state, 'done'); assert.ok(w.s.has('arena:forja')); w.put(w.prop('amulet', 'fuego').pos); w.finish(); assert.ok(w.p.amulets.has('fuego'));
});
test('amuleto de viento: todos planean y hay un dash más en el aire', () => {
  const w = new Team('espadachin', 'amulet_viento'); w.tap('jump', 0.25); w.inp.hold('jump'); w.run(0.8); assert.ok(w.p.gliding); assert.equal(w.p.airDashes, 2);
  const c = level.props.find((p) => p.id === 'copa')!, t = level.tables.find((k) => k.name === 'Copas')!; w.inp.hold('jump', false); w.p.pos = { x: 15, y: 33.6, z: 68 }; w.p.vel = { x: 0, y: 0, z: 0 }; w.run(0.2); w.cam = Math.atan2(c.x - 15, c.z - 68); w.inp.stick = { x: 0, y: 1 }; w.tap('jump', 0.3); w.inp.hold('jump'); assert.ok(w.until(() => { const dx = c.x - 1.4 - w.p.pos.x, dz = c.z - w.p.pos.z; w.cam = Math.atan2(dx, dz); if (Math.hypot(dx, dz) < 1.6) { w.inp.hold('jump', false); w.inp.stick = { x: 0, y: 0.2 }; } return w.p.onGround && Math.abs(w.p.pos.y - c.y) < 0.6; }, 8), `llega planeando desde ${t.name}: ${JSON.stringify(w.p.pos)}`);
});
test('la Tejedora cae en picado: daña al que se queda, no al que salta, y luego queda aturdida', () => {
  const run = (jump: boolean) => { const w = new Team(); C.enemies.frozen = false; const e = w.g.spawn({ type: 'spider', x: FIELD.x, z: FIELD.z + 6, y: FIELD.y + 12, elite: true }), hits: string[] = []; w.p.hp = 100; let hp = 100, slam = 0, down = false;
    for (let i = 0; i < 900 && !down; i++) { const was = e.state; if (jump && e.state === 'mark' && e.timer < 0.15) w.inp.hold('jump'); if (e.state === 'down') { down = true; break; } w.p.webT = 0; w.p.invulnT = 0; w.g.projectiles.length = 0; w.run(STEP); if (was === 'drop' && e.state === 'down') { slam = hp - w.p.hp; hits.push(e.state); } hp = w.p.hp; } return { slam, down }; };
  const still = run(false), jumped = run(true); assert.ok(still.down && still.slam > 0, `quieto: ${JSON.stringify(still)}`); assert.ok(jumped.down && jumped.slam <= 0, `saltando: ${JSON.stringify(jumped)}`);
});
