// La cabeza común de los enemigos: se avisan, rodean, esquivan, castigan los descuidos y apuntan por delante.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { dist2, wrap, yawOf, type V3 } from '../src/core/math.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import type { Enemy } from '../src/sim/enemies/enemy.ts';
import { lead } from '../src/sim/enemies/mind.ts';
import { initPhysics } from '../src/sim/physics.ts';

await initPhysics();
const level = buildWorld(), PLAZA: V3 = { x: -672, y: 5, z: -384 };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = [];
  constructor(at: V3 = PLAZA, seed = 3) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.debug.godMode = true; this.g = new Game({ level, enemies: false, seed, progress: trialProgress(TRIALS.find((t) => t.id === 'mareas')!) }); this.p.pos = { x: at.x, y: (this.g.physics.ground(at.x, at.y + 3, at.z, 12)?.y ?? at.y) + 0.05, z: at.z }; this.run(0.2); }
  get p() { return this.g.player; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), 0); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  foe(type: EnemyType, dx: number, dz: number): Enemy { const x = this.p.pos.x + dx, z = this.p.pos.z + dz; const e = this.g.spawn({ type, x, z, y: (this.g.physics.ground(x, this.p.pos.y + 3, z, 9)?.y ?? this.p.pos.y) + 0.05 }); e.hp = e.maxHp = 9000; return e; }
}
test('todas las tierras aprietan; la de casa, la que menos, y el Valle, la que más', () => {
  const w = new Trip(), at = (x: number, z: number) => w.g.spawn({ type: 'wolf', x, z }).fierce; const casa = at(6, -80), valle = at(300, 0), puerto = at(-672, -384); assert.ok(casa.haste > 1 && casa.haste < puerto.haste && puerto.haste < valle.haste, `${casa.haste} ${puerto.haste} ${valle.haste}`); for (const f of [casa, puerto, valle]) assert.ok(f.warn > 0.75 && f.warn < 1, 'el aviso se acorta, pero se sigue viendo');
});
test('se avisan: basta con que uno te vea, y la voz no da la vuelta al mapa', () => {
  const w = new Trip(), a = w.foe('pirata', 0, 9), b = w.foe('pirata', 6, 14), c = w.foe('pirata', 0, 9 + C.fierce.pack + 14); w.run(1.2); assert.notEqual(a.state, 'idle'); assert.notEqual(b.state, 'idle'); assert.equal(c.state, 'idle');
});
test('rodean: tres atacantes acaban repartidos y no en fila', () => {
  let ok = 0; for (const seed of [1, 2, 3, 4]) { const w = new Trip(PLAZA, seed), es = [-1, 0, 1].map((i) => w.foe('pirata', i * 0.8, 9)); w.run(6); const a = es.map((e) => yawOf(e.pos.x - w.p.pos.x, e.pos.z - w.p.pos.z)); if (Math.max(...a.flatMap((x) => a.map((y) => Math.abs(wrap(x - y))))) > 1.2) ok++; } assert.ok(ok >= 3, `${ok} de 4`);
});
test('esquivan algunos golpes, nunca todos ni en mitad de un ataque', () => {
  const w = new Trip(), e = w.foe('pirata', 0, 2.2); let n = 0, hops = 0; for (let i = 0; i < 90; i++) { e.pos.x = w.p.pos.x; e.pos.z = w.p.pos.z + 2; e.pos.y = w.p.pos.y; e.vel = { x: 0, y: 0, z: 0 }; e.onGround = true; e.state = 'chase'; e.stun = 0; w.p.yaw = 0; w.run(1); w.inp.tap('attack'); const y = e.pos.y; let up = false; w.run(0.3, () => { if (e.mind.dodging) up = true; }); void y; n++; if (up) hops++; } assert.ok(hops > n * 0.08 && hops < n * 0.5, `${hops} de ${n}`);
  e.state = 'windup'; e.timer = 2; w.inp.tap('attack'); let moved = false; w.run(0.4, () => { moved ||= e.mind.dodging; }); assert.ok(!moved, 'comprometido con su golpe');
});
test('quien recibe tiros desde un sitio al que no llega se aparta', () => {
  const w = new Trip(), e = w.foe('pirata', 0, 10); w.run(0.5); e.state = 'chase'; const p = w.p, y0 = p.pos.y; const from = { ...e.pos }; for (let i = 0; i < 2; i++) { p.pos.y = y0 + 6; e.takeDamage(1, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); } const d0 = dist2(from, p.pos); w.run(1.1, () => { p.pos.y = y0 + 6; p.vel.y = 0; }); assert.ok(dist2(e.pos, p.pos) > d0, `se queda a ${dist2(e.pos, p.pos).toFixed(1)} m`);
});
test('apuntan por delante de quien corre, sin acertar por adivinos', () => {
  const w = new Trip(), p = w.p, o = { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z + 14 }; p.vel = { x: 10, y: 0, z: 0 }; const a = lead(w.g, o, 18); assert.ok(a.x > p.pos.x + 1 && a.x < p.pos.x + 10 * 14 / (18 * C.enemies.shotSpeed), `${(a.x - p.pos.x).toFixed(1)} m por delante`); p.vel.x = 0; assert.ok(Math.abs(lead(w.g, o, 18).x - p.pos.x) < 0.01);
});
test('atacan varios a la vez, pero con tope: los turnos siguen existiendo', () => {
  const w = new Trip(); C.debug.godMode = true; const es = [0, 1, 2, 3, 4].map((i) => w.foe('pirata', Math.sin(i) * 4, Math.cos(i) * 4)); assert.equal(es.filter((e) => w.g.takeToken(e)).length, C.fierce.tokens);
});
