// Mapa de pantalla: fijo al norte o girando con la vista.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_IDS, controls, loadControls, MOUSE_KEYS, SCHEMES, setScheme } from '../src/core/controls.ts';
import { arrowTurn, mapTurn, onMap } from '../src/ui/map-math.ts';

const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} y no ${b}`), VIEWS = Array.from({ length: 16 }, (_, i) => (i / 8 - 1) * Math.PI);
test('Fijo: el norte (+x) arriba y el este (+z) a la derecha, mires donde mires', () => {
  for (const v of VIEWS) { const t = mapTurn('fijo', v), n = onMap(10, 0, t, 2), e = onMap(0, 10, t, 2); near(n.x, 0, 'norte x'); near(n.y, -20, 'norte arriba'); near(e.x, 20, 'este a la derecha'); near(e.y, 0, 'este y'); }
});
test('Giratorio: lo que tienes delante sale arriba y lo de tu derecha, a la derecha', () => {
  // Con rumbo v se mira hacia (sen v, cos v); la derecha de la cámara es (−cos v, sen v), como en Player.update.
  for (const v of VIEWS) { const t = mapTurn('gira', v), f = onMap(Math.sin(v) * 10, Math.cos(v) * 10, t, 1), r = onMap(-Math.cos(v) * 10, Math.sin(v) * 10, t, 1); near(f.x, 0, 'delante x'); near(f.y, -10, 'delante arriba'); near(r.x, 10, 'derecha'); near(r.y, 0, 'derecha y'); }
});
test('La flecha señala lo mismo que el mapa en los dos modos', () => {
  for (const v of VIEWS) for (const yaw of VIEWS) for (const m of ['fijo', 'gira'] as const) { const t = mapTurn(m, v), a = arrowTurn(yaw, t), p = onMap(Math.sin(yaw), Math.cos(yaw), t, 1); near(Math.sin(a), p.x, 'flecha x'); near(-Math.cos(a), p.y, 'flecha y'); }
  near(Math.sin(arrowTurn(1.1, mapTurn('gira', 1.1))), 0, 'yendo de frente, recta hacia arriba');
});
test('La tecla del mapa no choca con ninguna y la estrena quien ya tenía ajustes', () => {
  for (const s of Object.values(SCHEMES)) { assert.deepEqual(s.keys.mapMode, ['KeyG']); const all = ACTION_IDS.flatMap((a) => s.keys[a]); assert.equal(new Set(all).size, all.length, 'teclas repetidas'); }
  const { mapMode: _, ...old } = structuredClone(MOUSE_KEYS); loadControls({ scheme: 'raton', keys: old }); assert.deepEqual(controls.keys.mapMode, ['KeyG']);
  loadControls({ scheme: 'raton', keys: { ...old, item: ['KeyG'] } }); assert.deepEqual([controls.keys.item, controls.keys.mapMode], [['KeyG'], []]); setScheme('raton');
});
