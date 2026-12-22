import test from 'node:test';
import assert from 'node:assert/strict';
import { FollowCamera, type CameraSubject } from '../src/core/camera.ts';
import { ACTION_IDS, bind, controls, DEFAULT_KEYS, loadControls, resetControls } from '../src/core/controls.ts';
import { applyPreset, CONFIG as C, DEFAULTS, getPath, overrides, TUNABLES } from '../src/data/config.ts';
import { wrap } from '../src/core/math.ts';
import { Bench } from './util.ts';

const subject = (o: Partial<CameraSubject> = {}): CameraSubject => ({ pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, grounded: true, target: null, busy: false, ...o });
const spin = (c: FollowCamera, s: CameraSubject, t: number, cast = (): null => null) => { for (let i = 0; i < t * 60; i++) c.update(1 / 60, s, { x: 0, y: 0 }, 0, cast); };

test('se coloca detrás del personaje', () => { const c = new FollowCamera(), s = subject({ yaw: 1 }); c.snap(s); assert.ok(c.pos.x < 0 && c.pos.z < 0 && c.pos.y > 1.5); });
test('gira hacia el rumbo al ir de lado, y no al venir hacia ella', () => {
  const c = new FollowCamera(); c.snap(subject()); spin(c, subject({ vel: { x: 9, y: 0, z: 0 } }), 1); assert.ok(c.yaw > 0.4 && c.yaw < Math.PI / 2 + 0.01);
  const d = new FollowCamera(); d.snap(subject()); spin(d, subject({ vel: { x: 0, y: 0, z: -9 } }), 2); assert.ok(Math.abs(d.yaw) < 0.01);
});
test('quieto no se mueve; recentrar la pone detrás', () => {
  const c = new FollowCamera(); c.snap(subject()); spin(c, subject({ yaw: 2 }), 1); assert.ok(Math.abs(c.yaw) < 1e-6);
  c.recenter(); spin(c, subject({ yaw: 2 }), 0.6); assert.ok(Math.abs(wrap(c.yaw - 2)) < 0.1);
});
test('con un enemigo fijado lo encuadra', () => { const c = new FollowCamera(); c.snap(subject()); spin(c, subject({ target: { x: -8, y: 1, z: 0 } }), 2); assert.ok(Math.abs(wrap(c.yaw + Math.PI / 2 - 0.2)) < 0.1); });
test('la cámara manual manda un rato y luego vuelve la automática', () => {
  const c = new FollowCamera(), s = subject({ vel: { x: 9, y: 0, z: 0 } }); c.snap(s); c.update(1 / 60, s, { x: 0.5, y: 0 }, 0, () => null);
  const y = c.yaw; assert.ok(y < -0.4); spin(c, s, 1); assert.equal(c.yaw, y); spin(c, s, 2); assert.ok(c.yaw > y);
});
test('no queda detrás de las paredes (casa en ruinas y meseta)', () => {
  const b = new Bench({ at: [30, -40] });
  for (const [x, z] of [[30, -40], [38, -48], [34, -38], [4, 40], [-49, -8]]) for (let a = 0; a < 6; a++) {
    b.put(x, z); b.run(0.1); const c = new FollowCamera(), s = subject({ pos: b.p.pos, yaw: a }); c.snap(s); c.yaw = a;
    spin(c, s, 1, ((...k: Parameters<typeof b.g.physics.cast>) => b.g.physics.cast(...k)) as never);
    assert.ok(b.g.physics.sees({ x: s.pos.x, y: s.pos.y + 1.45, z: s.pos.z }, c.pos), `tapada en ${x},${z} giro ${a}`);
  }
});
test('teclas por defecto del autor', () => {
  assert.deepEqual([DEFAULT_KEYS.jump, DEFAULT_KEYS.attack, DEFAULT_KEYS.dash, DEFAULT_KEYS.item].flat(), ['KeyX', 'KeyC', 'KeyD', 'KeyZ']);
  assert.deepEqual([DEFAULT_KEYS.magic, DEFAULT_KEYS.special, DEFAULT_KEYS.swap, DEFAULT_KEYS.focus].flat(), ['KeyV', 'KeyF', 'KeyS', 'KeyA']);
  const all = ACTION_IDS.flatMap((a) => DEFAULT_KEYS[a]); assert.equal(new Set(all).size, all.length, 'sin teclas repetidas');
});
test('reasignar quita la tecla a quien la tenía; cargar datos rotos no rompe nada', () => {
  bind('keys', 'jump', 'KeyC'); assert.deepEqual(controls.keys.attack, []); assert.deepEqual(controls.keys.jump, ['KeyC']);
  loadControls({ keys: { dash: 5 as never } }); assert.deepEqual(controls.keys.dash, ['KeyD']); resetControls(); assert.deepEqual(controls.keys.attack, ['KeyC']);
});
test('panel de ajustes: rutas válidas, dentro de rango, y preajustes reversibles', () => {
  Object.assign(C, structuredClone(DEFAULTS));
  for (const g of TUNABLES) for (const [p, , a, z] of g.items) { const v = getPath(p); assert.ok(v >= a && v <= z, `${p} = ${v}`); }
  applyPreset('original'); assert.equal(C.physics.gravity, 100); assert.ok(Object.keys(overrides()).length > 5);
  applyPreset('tres'); assert.deepEqual(overrides(), {});
});
