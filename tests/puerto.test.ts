import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { yawOf, type V3 } from '../src/core/math.ts';
import type { Action } from '../src/core/controls.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { BOTTLES, BUOYS, CLUES, COFA, DECK, HOUSES, HP, LIGHT, OLD, RACE, RIGS, ROADS, TIDE } from '../src/data/harbor.ts';
import { DROWNED, SEALED, SUNKEN } from '../src/data/story.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { carry } from '../src/data/atlas.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { surface, type EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import type { Progress } from '../src/sim/progress.ts';
import type { Canonero, Pirana, Pirata, SharkPirate } from '../src/sim/enemies/pirates.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), R = level.regions.find((r) => r.id === 'puerto')!, QUAY: V3 = { x: -718, y: 2.6, z: -440 };
const start = (id: string, ...f: string[]): Progress => { const p = trialProgress(TRIALS.find((t) => t.id === id)!); for (const k of f) p.flags[k] = true; return p; }, progress = (...f: string[]) => start('puerto', ...f), tides = (...f: string[]) => start('mareas', ...f);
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
const IN = (o: { x: number; z: number }) => Math.abs(o.x - R.cx) < 192 && Math.abs(o.z - R.cz) < 192;

test('Puerto: encaja con el Páramo sin costuras y todo lo demás es mar', () => {
  const N = level.regions.find((r) => r.id === 'paramo')!; for (let z = -623; z <= -241; z += 3) assert.ok(Math.abs(N.height(-576, z) - R.height(-576, z)) < 0.35, `junta en z ${z}`);
  for (let i = -190; i <= 190; i += 10) { assert.ok(R.height(-958, -432 + i) < -6, 'mar al sur'); if (i > -150 && i < 150) for (const s of [-1, 1]) assert.ok(R.height(-768 + i, -432 + s * 190) < -3, `mar a los lados ${i}`); } assert.equal(level.water(-800, -432), TIDE); assert.equal(level.region(HP.ship[0], HP.ship[1])!.id, 'puerto');
});
test('Puerto: se recorren andando todos los caminos, de ida y de vuelta', () => {
  const w = new Trip(progress('gate:puerto', 'arena:bateria'), false); C.debug.godMode = true;
  for (const r of ROADS) for (const path of [r, [...r].reverse()]) { const P = path.filter(([x]) => x < -572); w.put({ x: P[0][0], y: level.height(P[0][0], P[0][1]), z: P[0][1] }); let t = 0; for (const [x, z] of P) { while (Math.hypot(x - w.p.pos.x, z - w.p.pos.z) > 2 && t < 70) { w.cam = yawOf(x - w.p.pos.x, z - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; w.run(STEP); t += STEP; } assert.ok(t < 70, `no llega a ${x}, ${z}: se queda en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.y.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); } w.inp.stick = { x: 0, y: 0 }; }
});
test('Puerto: a pie y a nado se llega a todo, menos a lo sellado', () => {
  const g = new Game({ level, enemies: false, progress: progress('gate:puerto') }), ex = new Explorer(g, (x) => x < -556).run({ x: -606, y: 7.2, z: -432 }), bad: string[] = [], tight = (id: string) => /^vault|^garra/.test(id);
  for (const p of level.props) { if (!IN(p) || ['mist', 'fogbank', 'shipdoor', 'hoops', 'wisp', 'anchor', 'clawwall', 'wind'].includes(p.kind)) continue; const shut = tight(p.id) || p.id === 'aduana' && p.kind === 'chest' || p.kind === 'diary' || ['bodega', 'canones', 'camarote', 'mapa-sunny', 'mecha'].includes(p.id) || p.kind === 'shipgun', ok = ex.near(p, shut ? 1.3 : 2.4); if (ok === shut) bad.push(`${p.kind} ${p.id} ${ok ? 'debería estar sellado' : 'no se alcanza'} (${p.x.toFixed(0)}, ${p.y.toFixed(1)}, ${p.z.toFixed(0)})`); } for (const n of level.npcs) if (IN(n) && !ex.near(n)) bad.push('vecino ' + n.id); for (const t of level.tables) if (IN(t) && !ex.near(t) && t.name !== 'Rancho del galeón') bad.push('mesa ' + t.name); assert.deepEqual(bad, []);
});
test('cofres hundidos: hay agua de sobra encima, desde arriba no se abren y buceando sí', () => {
  for (const q of DROWNED) { const [dx, dz] = carry(q.x, q.z), d = { ...q, x: dx, z: dz }; const c = level.props.find((p) => p.kind === 'chest' && p.id === d.id)!, w0 = surface(level, d.x, d.z); assert.ok(w0 - c.y > 2.4, `${d.id}: ${(w0 - c.y).toFixed(1)} m`);
    const w = new Trip(tides(), false); w.drop(d.x, d.z, w0 + 0.4); assert.ok(w.p.tread !== null, `${d.id}: de pie sobre el agua`); assert.ok(!w.s.near || w.s.near.name !== 'Cofre', `${d.id}: desde arriba no`); assert.ok(w.p.canDive(w.g), `${d.id}: se puede bucear`);
    w.p.submerge(w.g); w.p.pos.y = c.y + 0.4; w.run(0.15); w.tap('item', 0.2); w.run(0.5); assert.ok(w.s.data.taken['chest:' + d.id], `${d.id}: se abre buceando`); }
});
test('faro: la rampa se sube andando y arriba hay sitio; las vergas llevan a la cofa y el puente a la otra', () => {
  const w = new Trip(progress('gate:puerto'), false), L = LIGHT, y0 = level.height(L.x, L.z), b = level.buildings.find((q) => q.type === 'lighthouse')!, a0 = b.yaw; w.put({ x: L.x + Math.sin(a0) * L.path, y: y0, z: L.z + Math.cos(a0) * L.path }); let a = a0, t = 0; while (w.p.pos.y < y0 + L.h - 0.7 && t < 40) { a = Math.atan2(w.p.pos.x - L.x, w.p.pos.z - L.z); const n = a + 0.32; w.cam = yawOf(L.x + Math.sin(n) * L.path - w.p.pos.x, L.z + Math.cos(n) * L.path - w.p.pos.z); w.inp.stick = { x: 0, y: 1 }; w.run(STEP); t += STEP; } assert.ok(w.p.pos.y > y0 + L.h - 0.8, `se queda a ${(w.p.pos.y - y0).toFixed(1)} m`);
  w.cam = yawOf(L.x - w.p.pos.x, L.z - w.p.pos.z); w.tap('jump', 0.1).run(0.5); w.inp.stick = { x: 0, y: 0 }; w.run(0.4); assert.ok(Math.abs(w.p.pos.y - y0 - L.h) < 0.6 && Math.hypot(w.p.pos.x - L.x, w.p.pos.z - L.z) < 4.6, 'en la galería');
  const top = level.solids.filter((s) => s.kind === 'wood' && Math.abs(s.x - RIGS[0].x) < 0.1 && s.y > 18); assert.ok(top.length > 8, 'puente de cuerda entre las cofas'); const c = w.prop('relic', 'catalejo'); assert.ok(c.pos.y > COFA); assert.ok(w.g.physics.ground(c.pos.x, c.pos.y + 1, c.pos.z, 2));
});
test('niebla: el arco no deja pasar, ni por tierra ni por mar, hasta encender el farol', () => {
  const w = new Trip(progress(), false, { x: -560, y: 9, z: -432 }); C.debug.godMode = true; w.cam = -Math.PI / 2; w.inp.stick = { x: 0, y: 1 }; w.run(3); assert.ok(w.p.pos.x > -570, `por el arco llega a ${w.p.pos.x.toFixed(1)}`); for (const z of [-440, -340, -300]) { w.drop(-562, z, 1); w.inp.stick = { x: 0, y: 1 }; w.run(4); assert.ok(w.p.pos.x > -571, `a nado por ${z} llega a ${w.p.pos.x.toFixed(1)}`); } w.inp.stick = { x: 0, y: 0 };
  w.put({ x: -566.5, y: 9, z: -432 }); w.tap('item', 0.2); assert.ok(w.s.busy); w.finish(); assert.ok(w.s.has('gate:puerto')); w.put({ x: -564, y: 9, z: -432 }); w.inp.stick = { x: 0, y: 1 }; w.run(5); assert.ok(w.p.pos.x < -590, `abierto, llega a ${w.p.pos.x.toFixed(1)}`);
});

test('mareas: sin el amuleto se nada; con él, el mar se pisa, se corre y se cabalga', () => {
  const a = new Trip(progress('gate:puerto')); a.drop(-800, -458); assert.ok(a.p.swim !== null && a.p.tread === null, 'sin amuleto, nada');
  const w = new Trip(tides()); w.drop(-800, -458); assert.equal(w.p.swim, null); assert.ok(w.p.tread !== null && w.p.onGround && Math.abs(w.p.pos.y - TIDE) < 0.06, `de pie a ${w.p.pos.y.toFixed(2)}`); const x0 = w.p.pos.x; w.cam = Math.PI / 2; w.inp.stick = { x: 0, y: 1 }; w.run(1.5); assert.ok(w.p.pos.x > x0 + 11 && Math.abs(w.p.pos.y) < 0.06, 'corre por encima'); w.hold('jump', 0.25); assert.ok(w.p.pos.y > 1.5, 'salta desde el agua'); w.run(1); assert.ok(w.p.tread !== null);
  w.inp.tap('dash'); let ride = 0; w.run(4, () => { if (w.p.sprinting && !w.p.kit.riding) w.inp.tap('dash'); if (w.p.kit.riding) ride++; }); assert.ok(ride > 60, `montado ${ride} pasos`); w.inp.stick = { x: 0, y: 0 };
  for (const who of ['maga', 'artificiero', 'rosa', 'metal', 'esgrimista', 'lobodragon', 'alquimista'] as const) { const d = tides(); d.team = [who, ...['espadachin', 'maga', 'artificiero'].filter((k) => k !== who)].slice(0, 3); d.who = who; const v = new Trip(d); v.drop(-790, -378); v.cam = -Math.PI / 2; v.inp.stick = { x: 0, y: 1 }; let r = 0, low = 9; v.inp.tap('dash'); v.run(4, () => { if (v.p.sprinting && !v.p.kit.riding) v.inp.tap('dash'); if (v.p.kit.riding) r++; low = Math.min(low, v.p.pos.y); }); assert.ok(r > 40 && low > -0.3, `${who}: montado ${r}, mínimo ${low.toFixed(2)}`); }
});
test('mareas: enfoque y salto para bucear; se sube, se baja y se sale; sin aire que contar', () => {
  const w = new Trip(tides()); w.drop(-800, -448); w.inp.hold('focus'); w.tap('jump', 0.2); assert.ok(w.p.diving, 'se sumerge'); w.run(1.2); w.inp.hold('focus', false); const low = w.p.pos.y; assert.ok(low < -5, `baja hasta ${low.toFixed(1)}`); const hp = w.p.hp; w.run(20); assert.ok(w.p.diving && w.p.hp >= hp && Math.abs(w.p.pos.y - low) < 1.5, 'no le falta el aire ni se hunde');
  w.cam = 0; w.inp.stick = { x: 0, y: 1 }; const z0 = w.p.pos.z; w.run(1.5); assert.ok(w.p.pos.z > z0 + 6, 'nada hacia delante'); w.inp.stick = { x: 0, y: 0 }; w.tap('dash', 0.25); assert.ok(w.ev.includes('dive:brazada')); w.inp.hold('jump'); w.run(3); w.inp.hold('jump', false); w.run(1); assert.ok(!w.p.diving && w.p.tread !== null, `sale: y ${w.p.pos.y.toFixed(1)}`); assert.ok(w.p.pos.y > level.height(w.p.pos.x, w.p.pos.z));
  w.put({ x: -716, y: 2.6, z: -432 }); w.inp.hold('focus'); w.tap('jump', 0.4); w.inp.hold('focus', false); assert.ok(!w.p.diving, 'en tierra sigue siendo el salto alto');
});
test('mareas: burbujas en el primer golpe del combo; atrapan a los ligeros y no a los pesados', () => {
  const w = new Trip(tides()), a = w.foe<Pirata>('pirata', 0, 3.4), b = w.foe<Canonero>('canonero', 1.4, 3.6); w.p.yaw = 0; w.cam = 0; w.tap('attack', 0.05); assert.ok(w.g.projectiles.filter((p) => p.kind === 'burbuja').length >= 2); w.run(0.5); assert.ok(a.bubbleT > 0 && b.bubbleT <= 0); const y = a.pos.y; w.run(0.6); assert.ok(a.pos.y > y - 0.05, 'flota'); w.run(1.2); assert.ok(a.bubbleT <= 0); w.g.trap(a); assert.ok(a.bubbleT <= 0, 'no se repite enseguida');
});
test('bajo el agua: se ataca con burbujas, los de tierra no te ven y los del fondo sí', () => {
  const w = new Trip(tides()); w.drop(-812, -478); w.inp.hold('focus'); w.tap('jump', 0.2); w.run(1); w.inp.hold('focus', false); const y = level.height(w.p.pos.x + 5, w.p.pos.z), e = w.foe<Pirata>('pirata', 5, 0, { x: w.p.pos.x, y, z: w.p.pos.z }); assert.ok(e.aquatic, 'vive en el fondo'); const hp = e.hp; w.g.setLock(e); w.hold('attack', 1.2); assert.ok(e.hp < hp - 10, `burbujas: ${hp} → ${e.hp}`); C.enemies.frozen = false; w.g.setLock(null); w.run(2); assert.notEqual(e.state, 'idle', 'te ve');
  const v = new Trip(tides()); v.drop(-733, -448, 1); const land = v.foe<Pirata>('pirata', 0, 0, { x: -718, y: 2.6, z: -448 }, false); v.inp.hold('focus'); v.tap('jump', 0.2); v.run(0.6); v.inp.hold('focus', false); assert.ok(v.p.diving && !land.aquatic); land.state = 'idle'; v.run(1.5); assert.equal(land.state, 'idle');
});

test('pirata: sablazo que se para, salto con el sable y, por la borda, al agua', () => {
  const w = new Trip(progress('gate:puerto'), false, { x: -686, y: 4.4, z: -424 }), e = w.foe<Pirata>('pirata', 0, 7); assert.ok(e.dancing); C.enemies.frozen = false; const seen = new Set<string>(); C.debug.godMode = true; w.run(9, () => seen.add(e.state)); for (const k of ['chase', 'windup', 'slash', 'crouch', 'leap']) assert.ok(seen.has(k), k);
  C.debug.godMode = false; e.dead = true; w.put({ x: -686, y: 4.4, z: -424 }); const b = w.foe<Pirata>('pirata', 0, 1.6); b.state = 'windup'; b.timer = 0.4; b.parryT = 0.5; b.yaw = Math.PI; w.p.yaw = 0; w.p.hp = w.p.maxHp; w.run(0.3); b.pos = { ...w.p.pos, z: w.p.pos.z + 1.5 }; b.parryT = 0.5; w.tap('attack', 0.35); assert.ok(w.ev.includes('parry'));
  const c = w.foe<Pirata>('pirata', 0, 0, { x: -723.4, y: 2.6, z: -408 }); C.enemies.frozen = false; c.vel = { x: -14, y: 4, z: 0 }; c.stun = 3; w.run(1.6); assert.ok(c.dead, `se ahoga: ${c.pos.x.toFixed(1)}, ${c.pos.y.toFixed(1)}`);
});
test('cañonero: tarda en girar, de frente lo tapa el cañón y por detrás le duele más; la bala se devuelve', () => {
  const w = new Trip(progress('gate:puerto'), false, { x: -718, y: 2.6, z: -444 }), e = w.foe<Canonero>('canonero', 0, -14, undefined, false); C.debug.godMode = true; e.state = 'push'; e.yaw = Math.PI; w.run(0.4); assert.equal(e.state, 'turn'); let shot = false; w.run(6, () => { shot ||= w.g.projectiles.some((p) => p.kind === 'bala'); }); assert.ok(shot, 'dispara'); C.enemies.frozen = true; const h = e.hp; e.yaw = 0; w.g.projectiles = []; e.takeDamage(20, { x: 0, z: -1 }, 0, w.g, { source: 'x', melee: true }); const front = h - e.hp, h2 = e.hp; e.takeDamage(20, { x: 0, z: 1 }, 0, w.g, { source: 'x', melee: true }); assert.ok(h2 - e.hp > front * 2.4, `${front} de frente, ${h2 - e.hp} por detrás`);
  C.debug.godMode = false; w.p.shieldT = 2; const b = new Projectile({ kind: 'bala', owner: 'enemy', pos: { ...w.p.center, z: w.p.pos.z - 2 }, vel: { x: 0, y: 0, z: 12 }, radius: 0.34, damage: 17, range: 60, source: e }); w.g.projectiles.push(b); const q = e.hp; w.run(1.6); assert.equal(b.owner, 'player'); assert.ok(e.hp < q, 'le vuelve');
});
test('piraña: avisa, salta por encima y, si cae en seco, aletea hasta morir', () => {
  const w = new Trip(progress('gate:puerto'), false, { x: -722.6, y: 2.6, z: -440 }), e = w.foe<Pirana>('pirana', 0, 0, { x: -730, y: -1.4, z: -440 }, false); C.debug.godMode = true; const seen = new Set<string>(); w.run(6, () => seen.add(e.state)); assert.ok(seen.has('mark') && seen.has('leap'), [...seen].join()); assert.ok(w.ev.includes('bubble:aviso')); const f = w.foe<Pirana>('pirana', 0, 0, { x: -716, y: 4, z: -440 }, false); f.state = 'leap'; f.vel = { x: 0, y: 2, z: 0 }; w.run(4.5); assert.ok(f.dead);
});

const duel = (d = progress('gate:puerto', 'diario', 'faro', 'tiburon_listo')) => { const w = new Trip(d, false, { x: OLD.x + 4, y: DECK, z: OLD.z }); C.debug.godMode = true; w.run(1.6); return { w, boss: () => w.g.enemies.find((e) => e.boss) as SharkPirate }; };
test('domatiburones: hace su ciclo entero; sumergido no se le toca', () => {
  const { w, boss } = duel(), b = boss(); assert.ok(b); const seen = new Set<string>(); w.run(46, () => { seen.add(b.state); if (b.concealed) { const h = b.hp; b.takeDamage(50, { x: 0, z: 1 }, 0, w.g, { source: 'x' }); assert.equal(b.hp, h); } }); for (const k of ['emerge', 'swim', 'leap', 'command', 'summon', 'hop', 'rifle', 'ready', 'charge']) assert.ok(seen.has(k), `${k} (${[...seen].join()})`); assert.ok(w.ev.includes('bubble:muelle') && w.ev.includes('throw:ancla') && w.ev.includes('blast:fusil'));
});
test('domatiburones: contra un noray se queda aturdido y recibe más; a media vida se enfurece', () => {
  const { w, boss } = duel(), b = boss(), P = OLD.posts[3]; b.state = 'ready'; b.timer = 0.05; b.pos = { x: OLD.x + P[0], y: DECK, z: OLD.z - 6 }; b.yaw = 0; w.p.pos = { x: OLD.x + P[0], y: DECK, z: OLD.z + P[1] + 1.6 }; let hit = false; w.run(1.4, () => { hit ||= b.state === 'stunned'; }); assert.ok(hit, b.state); b.state = 'stunned'; b.timer = 2; const h = b.hp; b.takeDamage(20, { x: 0, z: 1 }, 0, w.g, { source: 'x' }); assert.equal(h - b.hp, Math.round(20 * C.tiburon.openMult)); b.hp = b.maxHp * 0.45; w.run(14); assert.ok(b.rage);
});
test('domatiburones: a quien se cae al agua lo devuelve al muelle de un bocado', () => { const { w, boss } = duel(), b = boss(); C.debug.godMode = false; w.p.hp = w.p.maxHp = 400; w.run(2); b.state = 'swim'; b.timer = 5; w.p.pos = { x: OLD.x - 14, y: -1, z: OLD.z }; const h = w.p.hp; let up = false; w.run(5, () => { up ||= w.p.hp < h && w.p.pos.y > 1.5; }); assert.ok(up, `vida ${h} → ${w.p.hp}, y ${w.p.pos.y.toFixed(1)}`); });
test('domatiburones: el tiburón se harta, el capitán apunta y desaparece de un bocado; los demás se van', () => {
  const { w, boss } = duel(), b = boss(), crew = w.foe<Pirata>('pirata', 0, 0, { x: -716, y: 2.6, z: -448 }); crew.spawn.unless = 'arena:tiburon'; C.enemies.frozen = false; C.debug.godMode = false; b.state = 'rifle'; b.timer = 1; b.pos = { x: OLD.x, y: DECK, z: OLD.z + 13 }; b.takeDamage(99999, { x: 0, z: 1 }, 0, w.g, { source: 'x' }); assert.ok(w.s.busy, 'empieza la escena'); const poses = new Set<string>(); let n = 0; while (w.s.busy && n++ < 1600) { if (w.s.dialog) w.inp.tap('jump'); w.run(0.05); if (b.capt) poses.add(b.capt.pose); } for (const k of ['fly', 'down', 'up', 'aim', 'eaten']) assert.ok(poses.has(k), k); w.run(3); assert.ok(w.s.has('arena:tiburon')); assert.ok(crew.dead, 'la fiesta se acaba'); assert.ok(w.s.has('camp:h1') && !w.s.busy);
});

test('historia: refugio, pistas, loro, diario, faro, amuleto, arca y banquete', () => {
  const w = new Trip(progress('gate:puerto', 'camp:h1', 'camp:h2', 'camp:h3', 'camp:h4')), q = (id: string) => w.s.quests().find((k) => k.id === id); w.npc('vigia').npc('marea'); assert.ok(w.s.has('q_puerto')); w.npc('bruno').npc('lia').npc('loro'); assert.ok(!w.s.has('gate:aduana'), 'sin disfraz no se pasa');
  for (const k of Object.keys(CLUES)) { w.touch('relic', k); assert.ok(w.s.has(k), k); assert.ok(q('capitan')!.at, k); } w.npc('loro'); assert.ok(w.s.has('gate:aduana') && w.prop('customs', 'aduana').on); w.use('beacon', 'faro', 2.4, 0); assert.ok(!w.s.has('faro'), 'sin llave no se enciende'); w.use('diary', 'capitan', 0, -1.7); assert.ok(w.s.has('diario')); w.use('beacon', 'faro', 2.4, 0); assert.ok(w.s.has('faro') && w.prop('fogbank', 'viejo').on); assert.equal(q('tiburon')!.done, false);
  w.s.flag('arena:tiburon'); w.npc('marea2'); assert.ok(w.p.amulets.has('mareas')); const a = w.prop('relic', 'arca'); w.p.pos = { ...a.pos, y: a.pos.y + 0.6 }; w.p.diving = true; w.run(0.3).finish(); assert.ok(w.s.has('arca') && w.s.has('insignia')); const coins = w.s.data.coins; w.npc('marea2'); assert.ok(w.s.has('banquete') && w.s.has('puerto_fin') && w.s.harborNight && w.s.data.coins >= coins + 200); const t = level.tables.find((k) => k.name === 'Plaza del puerto')!; w.put(t, 1.6, 0); w.tap('item', 0.2); assert.ok(w.s.harborNight, 'la noche de los cañones dura hasta subir al galeón');
  assert.deepEqual(w.s.quests().filter((k) => ['fiesta', 'capitan', 'faro', 'tiburon', 'mareas', 'arca'].includes(k.id) && !k.done).map((k) => k.id), []);
});
test('botellas: cinco recados y un corazón; regata: ocho boyas montado sobre el mar', () => {
  const w = new Trip(tides()); w.npc('bruno2'); for (const id of Object.keys(BOTTLES)) { const o = w.prop('bottle', id); w.p.pos = { x: o.pos.x + 0.8, y: o.pos.y + 0.1, z: o.pos.z }; w.p.vel = { x: 0, y: 0, z: 0 }; w.p.diving = id === 'arrecife'; w.run(0.1); w.tap('item', 0.2).finish(); assert.ok(w.s.has('botella:' + id), id); w.p.diving = false; } w.npc('bruno2'); assert.ok(w.s.has('botellas_fin') && w.s.data.taken['heart:botellas']);
  w.npc('lia2'); assert.ok(w.s.has('q_regata')); const [x0, z0] = BUOYS[0]; w.drop(x0 + 4, z0 - 22); let t = 0, i = 0; const T = [...BUOYS, BUOYS[0]]; w.inp.stick = { x: 0, y: 1 }; while (!w.s.has('regata') && t < 90) { const [x, z] = T[Math.min(i, T.length - 1)]; w.cam = yawOf(x - w.p.pos.x, z - w.p.pos.z); if (!w.p.kit.riding) w.inp.tap('dash'); w.run(STEP); t += STEP; if (Math.hypot(x - w.p.pos.x, z - w.p.pos.z) < 3.6) i = Math.min(i + 1, T.length - 1); } assert.ok(w.s.has('regata'), `en ${t.toFixed(0)} s, boya ${i}`); assert.ok(RACE.time < 60); w.inp.stick = { x: 0, y: 0 }; w.run(0.5); w.npc('lia2'); assert.ok(w.s.data.taken['gem:lia']);
});
test('gigante dormido del puerto: tesoros, sellos, casas y mesas cuadran', () => {
  const t = TRIALS.find((q) => q.id === 'puerto')!; assert.equal(level.region(t.at[0], t.at[1])!.id, 'paramo'); const v = level.props.filter((p) => p.kind === 'chest' && IN(p) && p.id.startsWith('vault-')); assert.equal(v.length, 5); for (const p of v) assert.ok(p.id in SEALED, p.id); for (const id of SUNKEN) { const p = level.props.find((k) => k.id === id && k.kind === 'chest')!; assert.ok(p, id); if (IN(p)) assert.ok(p.y < TIDE + 1.6, `${id} a ${p.y.toFixed(1)}`); } assert.equal(HOUSES.length, 9); assert.equal(level.tables.filter(IN).length, 7); for (const id of Object.keys(BOTTLES)) assert.ok(level.props.some((p) => p.kind === 'bottle' && p.id === id)); for (const [x, z] of BUOYS) assert.ok(surface(level, x, z) > -90 && level.height(x, z) < -3, `boya ${x}, ${z}`);
  const hearts = level.props.filter((p) => p.kind === 'heart' || p.gives === 'heart').length; assert.equal((hearts + 4) % 4, 0, `${hearts} corazones y 4 regalados`);
});
