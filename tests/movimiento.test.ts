import test from 'node:test';
import assert from 'node:assert/strict';
import { Bench } from './util.ts';
import { CONFIG as C } from '../src/data/config.ts';

test('corre hacia delante según la cámara y alcanza su velocidad', () => {
  const b = new Bench({ at: [0, -40] });
  b.inp.hold('up'); b.run(0.6);
  assert.ok(Math.abs(b.p.speed - C.player.runSpeed) < 0.2, `velocidad ${b.p.speed}`);
  assert.ok(b.p.pos.z > -37 && Math.abs(b.p.pos.x) < 0.1);
});
test('derecha en pantalla es derecha en el mundo con cualquier cámara', () => {
  for (const cam of [0, 1.2, -2.5]) {
    const b = new Bench({ at: [0, 0] }); b.cam = cam;
    b.inp.hold('right'); b.run(0.4);
    const dx = b.p.pos.x, dz = b.p.pos.z, l = Math.hypot(dx, dz);
    // derecha = adelante × arriba
    assert.ok((dx * -Math.cos(cam) + dz * Math.sin(cam)) / l > 0.99);
  }
});
test('salto: altura según gravedad, variable al soltar, y doble salto', () => {
  const top = (hold: number, second = false) => {
    const b = new Bench({ at: [0, 0] }); let y = 0;
    b.inp.hold('jump'); b.run(hold, () => { y = Math.max(y, b.p.pos.y); }); b.inp.hold('jump', false);
    if (second) { b.until(() => b.p.vel.y <= 0); b.inp.hold('jump'); }
    b.run(1.4, () => { y = Math.max(y, b.p.pos.y); });
    return y;
  };
  const full = top(0.5), short = top(0.05), dbl = top(0.5, true);
  assert.ok(Math.abs(full - C.player.jumpVel ** 2 / (2 * C.physics.gravity)) < 0.35, `altura ${full}`);
  assert.ok(short < full * 0.6, `corto ${short}`);
  assert.ok(dbl > full + 1.8, `doble ${dbl}`);
});
test('solo hay un salto en el aire y se recupera al aterrizar', () => {
  const b = new Bench({ at: [0, 0] });
  b.tap('jump', 0.15).tap('jump', 0.15).tap('jump', 0.1);
  assert.equal(b.count('doubleJump'), 1);
  b.until(() => b.p.onGround); b.tap('jump', 0.1).tap('jump', 0.1);
  assert.equal(b.count('doubleJump'), 2);
});
test('coyote: aún se salta justo después de salir de un borde', () => {
  const b = new Bench();
  b.put(-38, 6, 10.1); b.run(0.2); assert.ok(b.p.onGround);
  b.inp.hold('up'); b.until(() => !b.p.onGround); b.run(0.05); b.log = []; b.tap('jump', 0.02);
  assert.equal(b.count('jump'), 1); assert.equal(b.count('doubleJump'), 0);
});
test('salto alto: enfoque + salto mantenido, con onda a plena carga', () => {
  const b = new Bench({ at: [0, 0] }); let y = 0;
  b.inp.hold('focus'); b.run(0.05); b.inp.hold('jump'); b.run(C.highJump.maxCharge + 0.1);
  assert.ok(b.p.onGround, 'carga quieto en el suelo');
  b.inp.hold('jump', false); b.inp.hold('focus', false); b.run(1, () => { y = Math.max(y, b.p.pos.y); });
  assert.ok(y > 9.5, `altura ${y}`);
  assert.equal(b.count('highJump'), 1); assert.equal(b.count('shockwave'), 1);
});
test('dash: recorre su distancia, y seguir con la dirección pasa a sprint', () => {
  const b = new Bench({ at: [0, -20] }); const z = b.p.pos.z;
  b.inp.hold('up'); b.tap('dash'); b.until(() => b.p.dashT <= 0);
  assert.ok(b.p.pos.z - z > C.dash.speed * C.dash.duration * 0.85);
  b.run(0.3); assert.ok(b.p.sprinting); assert.ok(b.p.speed > C.player.runSpeed * 1.25);
  b.inp.hold('up', false); b.run(0.4); assert.ok(!b.p.sprinting);
});
test('un solo dash en el aire', () => {
  const b = new Bench({ at: [0, 0] });
  b.p.pos.y = 14; b.run(0.05); b.tap('dash', 0.7); b.tap('dash', 0.05);
  assert.ok(!b.p.onGround || b.p.pos.y >= 0); assert.equal(b.count('dash'), 1);
});
test('no atraviesa muros ni con dash', () => {
  const b = new Bench({ at: [34 - 10, -44] }); b.cam = Math.PI / 2; // hacia +x, contra la casa
  b.inp.hold('up'); for (let i = 0; i < 4; i++) b.tap('dash', 0.7);
  assert.ok(b.p.pos.x < 34 - 7, `x ${b.p.pos.x}`);
});
test('sube la rampa de la meseta andando', () => {
  const b = new Bench({ at: [4, 22] });
  b.inp.hold('up'); b.run(3);
  assert.ok(b.p.pos.y > 5, `y ${b.p.pos.y} z ${b.p.pos.z}`);
});
test('patineta: dash a máxima velocidad, choca con el muro y da la voltereta', () => {
  const b = new Bench({ at: [20, -76] }); b.cam = Math.PI / 2;
  b.inp.hold('up'); b.tap('dash', 0.8); assert.ok(b.p.sprinting);
  b.tap('dash', 0.2); assert.ok(b.p.kit.skate, 'va en patineta'); assert.ok(b.p.speed > 19);
  b.until(() => b.count('crash') > 0, 4);
  assert.equal(b.count('crash'), 1); assert.ok(!b.p.kit.skate); assert.ok(b.p.vel.x < 0);
});
test('la torre se puede subir con saltos dobles por sus plataformas', () => {
  const b = new Bench(); const ps = b.g.level.blocks.filter((k) => k.w === 5 && k.d === 5 && k.h === 0.6);
  let from = { x: -40, y: 0, z: -14 };
  for (const k of [...ps, { x: -54, y: 24.25, z: -8, h: 0.5, w: 11, d: 11 }]) {
    const top = k.y + k.h / 2, rise = top - from.y;
    const gap = Math.max(Math.abs(k.x - from.x) - k.w / 2 - 2.5, Math.abs(k.z - from.z) - k.d / 2 - 2.5, 0);
    assert.ok(rise < 6.4 && gap < 8, `salto imposible: sube ${rise}, hueco ${gap}`);
    from = { x: k.x, y: top, z: k.z };
  }
});
test('pinchos: hacen daño y devuelven a suelo seguro', () => {
  const b = new Bench({ at: [20, -31] }); const hp = b.p.hp;
  b.inp.hold('up'); b.until(() => b.count('hazard') > 0, 3); b.inp.hold('up', false); b.run(0.1);
  assert.equal(b.p.hp, hp - C.hazards.spike);
  assert.ok(b.p.pos.y > -0.5 && b.p.pos.z < -27, JSON.stringify(b.p.pos));
});
