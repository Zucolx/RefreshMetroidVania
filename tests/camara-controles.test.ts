import test from 'node:test';
import assert from 'node:assert/strict';
import { FollowCamera, type CameraSubject } from '../src/core/camera.ts';
import { ACTION_IDS, bind, CLASSIC_KEYS, controls, loadControls, MOUSE_KEYS, resetControls, setScheme } from '../src/core/controls.ts';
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
test('con una pared a la espalda sube y mira desde arriba; con techo bajo, no; al despejarse, vuelve', () => {
  const wall = (z: number, roof = 99) => ((o: { x: number; y: number; z: number }, x: number, y: number, dz: number, m: number) => { const l = Math.hypot(x, y, dz) || 1, a = dz < 0 ? (z - o.z) / (dz / l) : 1e9, b = y > 0 ? (roof - o.y) / (y / l) : 1e9, d = Math.min(a, b); return d > 0 && d < m ? { dist: d } : null; }) as never, s = subject();
  const c = new FollowCamera(); c.snap(s); const pitch = c.pitch; spin(c, s, 2.5, wall(-2)); const near = 2 / Math.cos(pitch) - 0.25; assert.ok(c.lift > 0.3, `sube ${c.lift.toFixed(2)}`); assert.ok(c.closeness > near * 1.35, `a ${c.closeness.toFixed(1)} m; pegada estaría a ${near.toFixed(1)}`);
  spin(c, s, 4, () => null); assert.ok(c.lift < 0.03 && c.closeness > C.camera.distance * 0.9, 'vuelve a su sitio'); const d = new FollowCamera(); d.snap(s); spin(d, s, 2, wall(-2, 2.4)); assert.ok(d.pos.y < 2.4, 'no atraviesa el techo');
  // Pared a la espalda y un enemigo delante: los dos dentro de la imagen, y el enemigo no tapa al personaje.
  for (const z of [-1, -2, -4, -7, -30]) for (const f of [3, 7, 14]) for (const free of [true, false]) { const e = new FollowCamera(), foe = { x: 0, y: 2, z: f }, q = subject({ combat: true, focus: foe, foes: [foe], size: 2.2, free }); e.snap(q); spin(e, q, 3, wall(z)); const seen = (o: { x: number; y: number; z: number }, wide: number, name: string) => { const v = { x: e.look.x - e.pos.x, y: e.look.y - e.pos.y, z: e.look.z - e.pos.z }, l = Math.hypot(v.x, v.z), fx = v.x / l, fz = v.z / l, el = Math.atan2(v.y, l), w = { x: o.x - e.pos.x, y: o.y - e.pos.y, z: o.z - e.pos.z }, k = w.x * fx + w.z * fz, deep = k * Math.cos(el) + w.y * Math.sin(el), up = Math.atan2(-k * Math.sin(el) + w.y * Math.cos(el), deep), out = Math.atan2(Math.abs(w.x * fz - w.z * fx), deep); assert.ok(Math.abs(up) < 0.43 && out < wide, `pared a ${-z}, enemigo a ${f}: ${name} a ${(up * 57.3).toFixed(0)}° y ${(out * 57.3).toFixed(0)}°`); return deep; }; const me = seen({ x: 0, y: 0.7, z: 0 }, 0.66, 'el personaje'), it = seen(foe, 0.9, 'el enemigo'); if (f < 14) assert.ok(it > me - 1.5, `pared a ${-z}, enemigo a ${f}: el enemigo queda delante`); }
});
test('acorralado: la cámara se abre a un lado y vuelve detrás cuando hay sitio; con el ratón en la mano, no se mueve sola', () => {
  // Pasillo a lo largo de x: detrás hay una pared a 1,5 m, a los lados sitio.
  const wall = ((o: { z: number }, x: number, y: number, dz: number, m: number) => { const l = Math.hypot(x, y, dz) || 1, d = dz < 0 ? (-1.5 - o.z) / (dz / l) : 1e9; return d > 0 && d < m ? { dist: d } : null; }) as never, foe = { x: 0, y: 1, z: 4 }, q = subject({ combat: true, focus: foe, foes: [foe], size: 1.9, free: true });
  const c = new FollowCamera(); c.snap(q); spin(c, q, 2.5, wall); assert.ok(Math.abs(wrap(c.yaw)) > 0.6, `giro ${c.yaw.toFixed(2)}`); assert.ok(c.closeness > 6, `a ${c.closeness.toFixed(1)} m`);
  const d = new FollowCamera(); d.snap(q); for (let i = 0; i < 120; i++) d.update(1 / 60, q, { x: i % 2 ? 0.01 : -0.01, y: 0 }, 0, wall); assert.ok(Math.abs(d.yaw) < 0.05, 'manda la mano');
});
test('teclas por defecto del autor', () => {
  assert.deepEqual([CLASSIC_KEYS.jump, CLASSIC_KEYS.attack, CLASSIC_KEYS.dash, CLASSIC_KEYS.item].flat(), ['KeyX', 'KeyC', 'KeyD', 'KeyZ']);
  assert.deepEqual([CLASSIC_KEYS.magic, CLASSIC_KEYS.special, CLASSIC_KEYS.swap, CLASSIC_KEYS.focus].flat(), ['KeyV', 'KeyF', 'KeyS', 'KeyA']);
  const all = ACTION_IDS.flatMap((a) => CLASSIC_KEYS[a]); assert.equal(new Set(all).size, all.length, 'sin teclas repetidas');
});
test('esquema 3D por defecto, sin teclas repetidas, y el clásico a un paso', () => {
  assert.equal(controls.scheme, 'raton'); assert.deepEqual([MOUSE_KEYS.up[0], MOUSE_KEYS.attack[0], MOUSE_KEYS.jump[0]], ['KeyW', 'Mouse0', 'Space']);
  const all = ACTION_IDS.flatMap((a) => MOUSE_KEYS[a]); assert.equal(new Set(all).size, all.length, 'sin teclas repetidas'); setScheme('clasico'); assert.deepEqual(controls.keys, CLASSIC_KEYS); setScheme('raton');
});
test('ajustes antiguos: sin cambios estrenan el 3D; con teclas propias se respetan', () => {
  loadControls({ keys: { ...CLASSIC_KEYS } }); assert.equal(controls.scheme, 'raton'); assert.deepEqual(controls.keys, MOUSE_KEYS);
  loadControls({ keys: { ...CLASSIC_KEYS, jump: ['KeyJ'] } }); assert.equal(controls.scheme, 'clasico'); assert.deepEqual(controls.keys.jump, ['KeyJ']);
  loadControls({ scheme: 'raton', keys: { ...MOUSE_KEYS, dash: ['Mouse1'] } }); assert.deepEqual([controls.scheme, controls.keys.dash], ['raton', ['Mouse1']]); setScheme('raton');
});
test('en combate se aleja, se inclina y mantiene a la vista al enfocado; al acabar vuelve', () => {
  const c = new FollowCamera(), s = subject(); c.snap(s); spin(c, s, 1); const d0 = c.closeness, p0 = c.pitch, focus = { x: 0, y: 1, z: -6 }, fight = subject({ combat: true, focus, foes: [focus, { x: 5, y: 1, z: 2 }] });
  spin(c, fight, 3); assert.ok(c.closeness > d0 + 2, `distancia ${c.closeness}`); assert.ok(c.pitch > p0 + 0.2, `inclinación ${c.pitch}`); assert.ok(Math.abs(wrap(Math.PI - c.yaw)) < 0.8, 'el enemigo de detrás entra en cuadro');
  spin(c, s, 6); assert.ok(Math.abs(c.closeness - d0) < 0.4); assert.ok(Math.abs(c.pitch - p0) < 0.05);
});
test('con el ratón, la cámara de combate no pelea con la mano', () => {
  const f = { x: 0, y: 1, z: -6 }, s = subject({ combat: true, focus: f, foes: [f], free: true }), c = new FollowCamera(); c.snap(s); c.update(1 / 60, s, { x: 0.4, y: 0.1 }, 0, () => null); const y = c.yaw, p = c.pitch; spin(c, s, 1.5); assert.equal(c.yaw, y); assert.equal(c.pitch, p);
});
test('al explorar con el gancho mira hacia la anilla y la mete en la imagen', () => {
  const at = { x: -6, y: 9, z: 6 }, s = subject({ interest: at }), c = new FollowCamera(); c.snap(s); spin(c, s, 3); assert.ok(Math.abs(wrap(c.yaw + Math.PI / 4)) < 0.25, `giro ${c.yaw}`);
  const dx = at.x - c.pos.x, dy = at.y - c.pos.y, dz = at.z - c.pos.z, l = Math.hypot(dx, dy, dz), vx = c.look.x - c.pos.x, vy = c.look.y - c.pos.y, vz = c.look.z - c.pos.z, a = Math.acos((dx * vx + dy * vy + dz * vz) / l / Math.hypot(vx, vy, vz)); assert.ok(a < 29 * Math.PI / 180, `ángulo ${(a * 57.3).toFixed(0)}°`);
});
test('reasignar quita la tecla a quien la tenía; cargar datos rotos no rompe nada', () => {
  setScheme('clasico');
  bind('keys', 'jump', 'KeyC'); assert.deepEqual(controls.keys.attack, []); assert.deepEqual(controls.keys.jump, ['KeyC']);
  loadControls({ keys: { dash: 5 as never } }); assert.deepEqual(controls.keys.dash, ['KeyD']); resetControls(); assert.deepEqual(controls.keys.attack, ['KeyC']); setScheme('raton');
});
test('panel de ajustes: rutas válidas, dentro de rango, y preajustes reversibles', () => {
  Object.assign(C, structuredClone(DEFAULTS));
  for (const g of TUNABLES) for (const [p, , a, z] of g.items) { const v = getPath(p); assert.ok(v >= a && v <= z, `${p} = ${v}`); }
  applyPreset('original'); assert.equal(C.physics.gravity, 100); assert.ok(Object.keys(overrides()).length > 5);
  applyPreset('tres'); assert.deepEqual(overrides(), {});
});
