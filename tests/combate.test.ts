import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './util.ts';
import { CONFIG as C } from '../src/data/config.ts';
import { Projectile } from '../src/sim/projectile.ts';
import type { Spawn } from '../src/sim/level.ts';

function duel(type: Spawn['type'], z = 2, frozen = true) {
  const b = new Bench({ at: [0, 0] });
  C.enemies.frozen = frozen; C.enemies.meleeStunChance = 0;
  const e = b.g.spawn({ type, x: 0, z }); b.run(0.1); b.log = [];
  return { b, e };
}
const orb = (b: Bench, z: number) => { const p = new Projectile({ kind: 'orb', owner: 'enemy', pos: { x: 0, y: 1, z }, vel: { x: 0, y: 0, z: -14 }, radius: 0.28, damage: 12, range: 40 }); b.g.projectiles.push(p); return p; };

test('combo de tres: 12 + 12 + 20, y da maná', () => {
  const { b, e } = duel('wolf'); b.p.mana = 5; const hp = e.hp;
  b.tap('attack', 0.3).tap('attack', 0.3).tap('attack', 0.6);
  assert.deepEqual(b.log.filter((x) => x.type === 'swing').map((x) => x.kind), ['slash1', 'slash2', 'spin']);
  assert.equal(hp - e.hp, C.sword.damage1 + C.sword.damage2 + C.sword.damage3);
  assert.ok(b.p.mana >= 6.5);
});
test('no golpea a través de los muros ni a su espalda', () => {
  const { b, e } = duel('wolf', -2.2); const hp = e.hp;
  C.sword.magnetRange = 0; b.p.yaw = 0; b.tap('attack', 0.4); assert.equal(e.hp, hp);
  const c = new Bench({ at: [34 - 8, -44] }); C.enemies.frozen = true;
  const w = c.g.spawn({ type: 'wolf', x: 34 - 6, z: -44 }); w.pos = { x: 34 - 6, y: 0.05, z: -44 }; c.p.yaw = Math.PI / 2; c.tap('attack', 0.4);
  assert.equal(w.hp, w.maxHp);
});
test('ayuda de puntería: se gira hacia el enemigo cercano', () => {
  const { b, e } = duel('wolf', 2); e.pos.x = 2; e.pos.z = 1.4; b.p.yaw = 0;
  b.tap('attack', 0.4); assert.ok(e.hp < e.maxHp); assert.ok(b.p.yaw > 0.6);
});
test('media luna: mantener atacar y soltar', () => {
  const { b, e } = duel('wolf', 9);
  b.hold('attack', C.sword.chargeDelay + C.sword.chargeTime + 0.4); b.run(0.6);
  assert.equal(b.count('charged'), 1); assert.equal(e.maxHp - e.hp, C.sword.crescentDamage);
});
test('enfoque + atacar: golpe alto en el suelo, rebote en el aire', () => {
  const { b, e } = duel('wolf', 1.6);
  b.tech('attack', 0.3); assert.equal(b.log.find((x) => x.type === 'swing')?.kind, 'up'); assert.ok(e.pos.y > 0.3, 'lo levanta');
  const c = duel('patroller', 0.6); c.b.p.pos.y = 4; c.b.tech('attack', 0.6);
  assert.equal(c.b.count('pogo'), 1); assert.equal(c.e.maxHp - c.e.hp, C.pogo.damage); assert.equal(c.b.p.hp, 100);
});
test('rebote sobre pinchos sin recibir daño', () => {
  const b = new Bench(); b.put(20, -24, 2.5); b.p.vel.y = -8;
  b.tech('attack', 0.45); assert.equal(b.count('pogo'), 1); assert.equal(b.p.hp, 100); assert.ok(b.p.pos.y > 0);
});
test('parry: el tajo durante el aviso del lobo lo aturde y no hace daño al jugador', () => {
  const { b, e } = duel('wolf', 2.1, false); b.p.invulnT = 0;
  e.state = 'chase'; const mana = (b.p.mana = 5);
  b.until(() => e.parryT > 0, 3); assert.ok(e.parryT > 0, 'abre ventana');
  b.tap('attack', 0.3);
  assert.equal(b.count('parry'), 1); assert.ok(e.stun > 0); assert.equal(b.p.hp, 100); assert.ok(b.p.mana >= mana + 1);
});
test('el lobo muerde si no se le para', () => {
  const { b, e } = duel('wolf', 5, false); e.state = 'chase';
  b.until(() => b.count('hurt') > 0, 5); assert.equal(b.count('hurt'), 1); assert.ok(b.p.hp < 100);
});
test('varios lobos atacan por turnos', () => {
  const b = new Bench({ at: [0, 0] }); C.debug.godMode = true; let max = 0;
  const ws = [[3, 4], [-3, 4], [0, -5]].map(([x, z]) => b.g.spawn({ type: 'wolf', x, z })); for (const w of ws) w.state = 'chase';
  b.run(8, () => { max = Math.max(max, ws.filter((w) => w.state === 'windup' || w.state === 'bite').length); });
  C.debug.godMode = false;
  assert.equal(max, 1); assert.ok(b.count('bite') >= 3, `mordiscos ${b.count('bite')}`);
});
test('escudo estelar: para lo que viene de frente, no lo de la espalda', () => {
  const b = new Bench({ at: [0, 0] }); b.p.yaw = 0;
  b.inp.hold('special'); b.run(0.1); orb(b, 6); b.run(0.6); assert.equal(b.count('block'), 1); assert.equal(b.p.hp, 100);
  const s = orb(b, -6); s.vel.z = 14; b.run(0.6); assert.equal(b.p.hp, 88);
});
test('escudo lanzado: rebota entre enemigos y vuelve', () => {
  const b = new Bench({ at: [0, -4] }); C.enemies.frozen = true;
  const es = [[0, 4], [5, 6], [-4, 8]].map(([x, z]) => b.g.spawn({ type: 'wolf', x, z })); b.run(0.1); b.p.yaw = 0;
  b.hold('special', C.guard.throwTime + 0.1); assert.ok(b.p.kit.thrown);
  b.until(() => !b.p.kit.thrown, 4); assert.equal(b.count('catch'), 1);
  for (const e of es) assert.ok(e.hp < e.maxHp, 'todos golpeados');
});
test('magia: normal, cargada, escudo que refleja y explosión', () => {
  const { b, e } = duel('wolf', 9); const m = b.p.mana;
  b.tap('magic', 0.5); assert.equal(e.maxHp - e.hp, C.magic.boltDamage); assert.ok(b.p.mana < m);
  e.hp = e.maxHp; b.hold('magic', C.magic.chargeTime + 0.05); b.run(0.6); assert.equal(e.maxHp - e.hp, C.magic.chargedDamage);
  b.p.mana = 15; e.hp = e.maxHp; b.tech('magic', 0.05); assert.ok(b.p.shieldT > 0);
  orb(b, 5); b.run(1.2); assert.equal(b.count('reflect'), 1); assert.equal(e.maxHp - e.hp, 24); assert.equal(b.p.hp, 100);
  const c = duel('shooter', 4); c.b.tech('special', 0.05); assert.ok(c.e.dead); assert.equal(c.b.count('explosion'), 1);
});
test('sin maná no hay magia', () => { const b = new Bench({ at: [0, 0] }); b.p.mana = 0.2; b.tap('magic', 0.05); assert.equal(b.count('noMana'), 1); assert.equal(b.count('bolt'), 0); });
test('los tajos destruyen proyectiles', () => { const b = new Bench({ at: [0, 0] }); b.p.yaw = 0; orb(b, 3); b.tap('attack', 0.3); assert.equal(b.count('cut'), 1); assert.equal(b.p.hp, 100); });
test('el tirador dispara con aviso y guarda la distancia', () => {
  const b = new Bench({ at: [0, 0] }); C.debug.godMode = true; const e = b.g.spawn({ type: 'shooter', x: 0, z: 5 });
  b.run(6); C.debug.godMode = false;
  assert.ok(b.count('aim') >= 2 && b.count('shoot') >= 2); assert.ok(Math.hypot(e.pos.x, e.pos.z) > 6);
});
test('fijar: toque de enfoque; al vencerlo pasa al siguiente', () => {
  const b = new Bench({ at: [0, 0] }); C.enemies.frozen = true;
  const a = b.g.spawn({ type: 'wolf', x: 0, z: 5 }), c = b.g.spawn({ type: 'wolf', x: 3, z: 7 }); b.run(0.1);
  b.tap('focus', 0.05); assert.equal(b.g.lock, a);
  b.g.switchLock(-1); assert.equal(b.g.lock, c); b.g.switchLock(1); assert.equal(b.g.lock, a);
  a.takeDamage(999, { x: 0, z: 1 }, 0, b.g, { source: 'test' }); b.run(0.05); assert.equal(b.g.lock, c);
  b.tap('focus', 0.05); assert.equal(b.g.lock, null);
});
test('usar enfoque como técnica no fija a nadie', () => { const { b } = duel('wolf', 2); b.tech('attack', 0.2); assert.equal(b.g.lock, null); });
test('mesa: cura al 50 %, llena maná y pociones, y es donde se reaparece', () => {
  const b = new Bench({ at: [5.5, -52] }); Object.assign(b.p, { hp: 20, mana: 1, potions: 0 }); b.run(0.05);
  b.tap('item', 0.1); assert.equal(b.count('rest'), 1); assert.equal(b.p.hp, 50); assert.equal(b.p.potions, 3);
  b.put(0, 0); b.p.hp = 1; b.p.invulnT = 0; b.p.hurt(50, { x: 0, y: 0, z: 2 }, b.g); assert.ok(b.p.dead);
  b.run(2.2); assert.ok(!b.p.dead); assert.ok(Math.abs(b.p.pos.x - 5.5) < 0.5); assert.equal(b.p.hp, 50);
});
test('poción: cura la mitad y se gasta', () => { const b = new Bench({ at: [0, 0] }); b.p.hp = 30; b.tap('item', 0.05); assert.equal(b.p.hp, 80); assert.equal(b.p.potions, 2); });
test('meditar: tras 3 s quieto, hasta el 75 %', () => { const b = new Bench({ at: [0, 0] }); b.p.hp = 60; b.run(6); assert.equal(b.count('meditate'), 1); assert.equal(b.p.hp, 75); });
test('no se medita con enemigos al acecho', () => { const { b, e } = duel('wolf', 8, false); C.debug.godMode = true; e.state = 'chase'; b.p.mana = 1; b.run(5); C.debug.godMode = false; assert.equal(b.count('meditate'), 0); });
test('los enemigos vencidos reaparecen lejos del jugador', () => {
  const { b, e } = duel('patroller', 20); e.takeDamage(999, { x: 0, z: 1 }, 0, b.g, { source: 'test' }); b.run(1); assert.equal(b.g.enemies.length, 0);
  C.enemies.respawnDelay = 2; b.run(2); assert.equal(b.g.enemies.length, 1);
});
test('las pulsaciones durante la pausa de impacto no se pierden', () => { const { b } = duel('wolf', 9); b.g.hitstop = 0.1; b.inp.tap('jump'); b.run(0.2); assert.equal(b.count('jump'), 1); });
test('misma semilla, misma partida', () => {
  const play = () => { const b = new Bench({ enemies: true, at: [40, 6], seed: 3 }); b.inp.hold('up'); b.run(3); b.tap('attack', 1); return JSON.stringify(b.g.enemies.map((e) => [e.pos.x, e.pos.z, e.hp])); };
  assert.equal(play(), play());
});
