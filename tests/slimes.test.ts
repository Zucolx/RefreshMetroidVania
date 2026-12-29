import test from 'node:test';
import assert from 'node:assert/strict';
import { FollowCamera } from '../src/core/camera.ts';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { dist2, yawOf, type V3 } from '../src/core/math.ts';
import { BENCHES, COILS, HOOPS, LAP, PAGES, ROADS, slickAt, SP, TRACK } from '../src/data/slimes.ts';
import type { CharId } from '../src/data/characters.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { SEALED } from '../src/data/story.ts';
import { buildWorld } from '../src/data/world.ts';
import { Mecha } from '../src/sim/enemies/scrap.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { Metal } from '../src/sim/kits/metal.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: -84, y: level.height(-84, 1464), z: 1464 };
const BASE = ['intro', 'friends', 'friends2', 'equipo', 'gate:claro', 'gate:pantano', 'q_rosa', 'rosa_viva', 'rosa_une', 'metal_habla'], progress = (...f: string[]): Progress => { const p = newProgress(); for (const k of [...BASE, ...f]) p.flags[k] = true; p.team = ['rosa', 'espadachin', 'maga']; p.who = 'rosa'; return p; };
const OPEN = 'gate:taller-puerta', metal = (...f: string[]): Progress => { const p = progress(OPEN, 'metal_une', 'arena:mecha', 'gate:taller', ...f); p.team = ['metal', 'rosa', 'espadachin']; p.who = 'metal'; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; saved: Progress | null = null; cam = 0;
  constructor(d: Progress = progress(OPEN), enemies = false, at: V3 = FIELD) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.s.onSave = (p) => { this.saved = structuredClone(p); }; this.put(at); }
  get p() { return this.g.player; } get s() { return this.g.story!; } get k() { return this.p.kits.metal as Metal; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true, elite = false) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz, elite }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 1200) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.3, 0); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  walk(to: readonly (readonly number[])[], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.5 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
}
const IN = (o: { z: number }) => o.z > 1200;

test('Asentamiento: encaja con el Pantano y no hay costura', () => {
  const a = level.regions.find((r) => r.id === 'pantano')!, b = level.regions.find((r) => r.id === 'slimes')!; let worst = 0; for (let i = 0; i <= 320; i++) worst = Math.max(worst, Math.abs(a.node(i, 320) - b.node(i, 0))); assert.ok(worst < 1e-3, `salto de ${worst}`); assert.ok(level.inside(30, 1258) && level.inside(0, 1618) && !level.inside(300, 1440) && !level.inside(0, 1638));
});
test('Asentamiento: se recorren andando todos los caminos y el circuito', () => {
  const w = new Trip(progress(OPEN, 'gate:taller')); for (const r of [[[32, 1122], ...ROADS[0]], ...ROADS.slice(1), [...TRACK, TRACK[0]]] as number[][][]) for (const q of [r, [...r].reverse()]) { w.put({ x: q[0][0], y: level.height(q[0][0], q[0][1]), z: q[0][1] }); assert.ok(w.walk(q.slice(1), 70), `camino ${q[0]} → ${q[q.length - 1]}, parado en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); }
});
const GATED = Object.keys(SEALED).filter((k) => /sumidero|alambique|condensador|acumulador|alfiler/.test(k)).concat(['sumidero', 'alambique', 'condensador', 'acumulador', 'alfiler']), INSIDE = ['taller', 'metal'];
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: '' })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && !['anchor', 'wisp', 'racer', 'wind', 'hoops', 'hopper'].includes(p.kind)).map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.id }))].filter((s) => IN(s.o));
test('Asentamiento: se llega a todo lo abierto, a nada de lo sellado y nada flota', () => {
  const w = new Trip(), ex = new Explorer(w.g, around(0, 1440)).run({ x: 30, y: 6.4, z: 1264 }), seen = spots(), bad: string[] = []; assert.ok(seen.length > 50, String(seen.length));
  for (const { n, o, id } of seen) { const tight = id.startsWith('vault'), sealed = GATED.includes(id) || INSIDE.includes(id) || id.startsWith('garra-'); if (ex.near(o, tight ? 1.4 : n.startsWith('flask') ? 5 : 2.8, tight ? 1 : 2.4) === sealed) bad.push(`${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN(o)) { const y = w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99; if (Math.abs(y - o.y) > 0.35) bad.push('flota: ' + o.name); }
  for (const t of level.tables) if (IN(t)) { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); if (Math.max(...h) - Math.min(...h) > 0.6) bad.push(`mesa en cuesta: ${t.name} ${(Math.max(...h) - Math.min(...h)).toFixed(2)}`); }
  assert.deepEqual(bad, []); const high = [...ex.reached].filter((s) => IN(s) && s.y > 24 && Math.max(Math.abs(s.x), Math.abs(s.z - 1440)) > 400); assert.equal(high.length, 0, `se trepa a las cumbres: ${high.slice(0, 3).map((s) => `${s.x},${s.y.toFixed(0)},${s.z}`)}`);
});
test('Asentamiento: con las puertas abiertas se llega también al taller y a las casetas', () => { const w = new Trip(); for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const ex = new Explorer(w.g, around(0, 1440)).run({ x: 30, y: 6.4, z: 1264 }); for (const { n, o, id } of spots()) if (GATED.includes(id) || INSIDE.includes(id)) assert.ok(ex.near(o, 2.8), n); });
test('Asentamiento: hay sitio para las monturas y no quedan llanos vacíos', () => {
  const T = level.trees.filter((t) => IN(t) && Math.max(Math.abs(t.x), Math.abs(t.z - 1440)) < 200); let min = 99; for (const a of T) for (const b of T) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); assert.ok(min > 5.5, `árboles a ${min.toFixed(1)} m`); assert.ok(T.length > 90, `${T.length} árboles`); assert.ok(T.every((t) => slickAt(t.x, t.z) === 0));
  const all = [...level.props, ...level.tables, ...level.npcs, ...level.spawns, ...level.buildings].filter(IN); for (let x = -180; x <= 180; x += 20) for (let z = 1230; z <= 1620; z += 20) assert.ok(all.some((o) => Math.hypot(o.x - x, o.z - z) < 60), `vacío en ${x}, ${z}`);
});

test('burbujas: te suben hasta arriba; saltar te suelta con el salto entero', () => {
  const b = level.props.find((p) => p.kind === 'bubble' && p.id === 'matraz')!, w = new Trip(progress(OPEN), false, b); let top = 0, i = 0; w.run(b.h! / C.bubble.speed + 3, () => { top = Math.max(top, w.p.pos.y); if (w.ev.includes('bubble:entra')) i = 1; }); assert.ok(i, 'entra'); assert.ok(top > b.y + b.h! - 1, `sube ${(top - b.y).toFixed(1)} de ${b.h}`);
  w.put(b); w.run(0.1); assert.ok(w.p.pos.y < b.y + 3, 'teletransportarse no lanza a nadie'); let t = 0; while (w.p.pos.y < b.y + 5 && t++ < 600) w.run(STEP); w.tap('jump', 0.05); assert.ok(w.p.vel.y > 12, `salta a ${w.p.vel.y.toFixed(1)}`); assert.equal(w.p.airJumps, 0);
});
test('flanes: rebotan en toda su cara', () => { const f = level.props.find((p) => p.id === 'flan-c')!; for (const d of [0, f.r! * 0.85]) { const w = new Trip(progress(OPEN), false, FIELD); w.p.pos = { x: f.x + d, y: f.y + 3, z: f.z }; w.p.vel = { x: 0, y: -5, z: 0 }; let up = 0; w.run(0.8, () => { up = Math.max(up, w.p.vel.y); }); assert.ok(up > f.v! - 3, `a ${d} m del centro: ${up.toFixed(1)}`); } });
test('gelatina amarilla: corre más quien la pisa y mucho más quien va montado', () => {
  const [a, b] = [TRACK[2], TRACK[3]], y = yawOf(b[0] - a[0], b[1] - a[1]), top = (x: number, z: number, ride: boolean) => { const w = new Trip(progress(OPEN), false, { x, y: level.height(x, z), z }); w.cam = y; w.p.yaw = y; w.inp.stick = { x: 0, y: 1 }; if (ride) { w.tap('dash', 0.45); w.tap('dash', 0.1); } let v = 0; w.run(0.7, () => { v = Math.max(v, w.p.speed); }); return v; };
  assert.ok(slickAt(a[0], a[1]) > 0.9); const foot = top(a[0], a[1], false), ride = top(a[0], a[1], true); assert.ok(foot > 13 && foot < 15, `a pie ${foot.toFixed(1)}`); assert.ok(ride > 28, `montado ${ride.toFixed(1)}`); const off = top(FIELD.x, FIELD.z, false); assert.ok(off < 10, `fuera ${off.toFixed(1)}`);
});
test('circuito: montado da tiempo de sobra; a pie, no', () => {
  const lap = (ride: boolean) => {
    const w = new Trip(progress(OPEN)); const pts = TRACK, start = pts[pts.length - 1]; w.put({ x: start[0], y: level.height(start[0], start[1]), z: start[1] }); let i = 0, t = 0; const goal = () => pts[i % pts.length]; w.cam = yawOf(goal()[0] - w.p.pos.x, goal()[1] - w.p.pos.z); w.p.yaw = w.cam; w.inp.stick = { x: 0, y: 1 }; if (ride) { w.tap('dash', 0.6); w.tap('dash', 0.1); assert.ok(w.p.kit.riding); }
    while (i <= pts.length && t < 60) { const g = goal(); if (Math.hypot(g[0] - w.p.pos.x, g[1] - w.p.pos.z) < 6) i++; w.cam = yawOf(g[0] - w.p.pos.x, g[1] - w.p.pos.z); if (ride && !w.p.kit.riding && w.p.onGround && w.p.sprinting && w.p.dashCd <= 0) w.inp.tap('dash'); w.run(STEP); t += STEP; } w.run(0.3); return { w, t };
  };
  const a = lap(true); assert.ok(a.w.s.has('vuelta:circuito'), `vuelta en ${a.t.toFixed(1)} s, aro ${a.w.prop('hoops', 'circuito').leg} de ${HOOPS.length}`); assert.ok(a.t < LAP.time - 3, `montado: ${a.t.toFixed(1)} s`); const b = lap(false); assert.ok(!b.w.s.has('vuelta:circuito')); assert.ok(b.t > LAP.time, `a pie: ${b.t.toFixed(1)} s`);
});
test('bobina: quema mientras chisporrotea y cae con cuatro golpes cuando se calla', () => {
  const w = new Trip(progress(OPEN)), c = w.prop('coil', 'farallon'); w.put(c.pos, 0, -2.4); w.p.yaw = 0; c.t = 0.2; const hp = w.p.hp; w.tap('attack', 0.3); assert.ok(w.p.hp < hp, 'calambre'); assert.equal(c.leg, 0); for (let i = 0; i < 6 && !c.on; i++) { w.put(c.pos, 0, -2.4); w.p.yaw = 0; w.p.invulnT = 0; c.t = C.coil.live + 0.1; w.p.kit.cancel(w.g); w.run(0.5); w.p.vel = { x: 0, y: 0, z: 0 }; w.tap('attack', 0.4); } assert.ok(c.on && w.s.has('bobina:farallon'), `golpes: ${c.leg}`);
  const d = new Trip(progress(OPEN)), t = d.prop('coil', 'trituradora'); d.put(t.pos, 0, -2.4); t.t = 3; d.tap('attack', 0.3); assert.equal(t.leg, 0, 'la de la sala se gana');
});
test('Slime Metálico: brazo largo, martillo y cuchillas', () => {
  const w = new Trip(metal()), e = w.foe('treant', 4.6); e.state = 'chase'; w.tap('attack', 0.2); assert.equal(e.maxHp - e.hp, C.metal.jab, 'el puñetazo llega a cuatro metros'); const o = w.foe('treant', 1.9); e.dead = true; o.state = 'chase'; w.run(1.2); w.tap('attack', 0.32).tap('attack', 0.36).tap('attack', 0.8); assert.ok(o.maxHp - o.hp >= C.metal.jab + C.metal.smash + C.metal.spin, `daño ${o.maxHp - o.hp}`);
});
test('Slime Metálico: esfera Tesla con recarga, y al cruzarla se vuelve bobina', () => {
  const w = new Trip(metal()), e = w.foe('treant', 6); e.state = 'chase'; w.hold('attack', 1.1).run(0.1); assert.equal(w.g.orbs.length, 1); w.run(1.2); const n = e.maxHp - e.hp; assert.ok(n >= C.metal.orbDamage * 2, `rayos: ${n}`); w.hold('attack', 1.1).run(0.1); assert.equal(w.g.orbs.length, 1, 'recarga');
  const v = new Trip(metal()); v.cam = 0; v.hold('attack', 1.1).run(0.12); v.inp.stick = { x: 0, y: 1 }; v.tap('special', 0.25); assert.ok(v.k.coil, 'bobina humana'); assert.equal(v.g.orbs.length, 0);
});
test('Slime Metálico: el impulso atraviesa, y con pintura duele la mitad más', () => {
  const hit = (paint: boolean) => { const w = new Trip(metal()), e = w.foe('treant', 4); e.state = 'chase'; if (paint) e.paintT = 5; w.cam = 0; w.inp.stick = { x: 0, y: 1 }; const z = w.p.pos.z; w.tap('special', 0.4); assert.ok(w.p.pos.z > z + 6, `avanza ${(w.p.pos.z - z).toFixed(1)}`); return e.maxHp - e.hp; }; assert.equal(hit(false), C.metal.zipDamage); assert.equal(hit(true), C.metal.zipDamage * 1.5);
  const w = new Trip(metal()), e = w.foe('treant', 2.4); e.state = 'chase'; w.p.team = ['rosa', 'metal']; w.p.setWho('rosa'); w.tap('attack', 0.4); assert.ok(e.paintT > 0, 'la brocha mancha');
});
test('Slime Metálico: bola que rebota, pared que resbala y salto desde ella', () => {
  const w = new Trip(metal()), e = w.foe('treant', 0); e.state = 'chase'; w.p.pos = { x: e.pos.x, y: e.pos.y + 6, z: e.pos.z }; w.p.vel = { x: 0, y: 0, z: 0 }; w.p.onGround = false; w.inp.hold('focus'); w.tap('attack', 0.05); w.inp.hold('focus', false); assert.ok(w.k.ball); let up = 0; w.run(0.8, () => { up = Math.max(up, w.p.vel.y); }); assert.ok(up > 20, `rebota a ${up.toFixed(1)}`); assert.ok(e.hp < e.maxHp);
  const v = new Trip(metal()), q = 6 / 26 * Math.PI * 2, s = Math.sin(q), c = Math.cos(q), [WX, WZ] = SP.work; v.p.pos = { x: WX + s * 28, y: level.height(WX, WZ) + 8, z: WZ + c * 28 }; v.p.vel = { x: 0, y: 0, z: 0 }; v.cam = q + Math.PI; v.inp.stick = { x: 0, y: 1 }; v.run(0.6); assert.ok(v.k.cling, 'pegado al muro del taller'); assert.ok(v.p.vel.y > -C.metal.wallSlide - 0.2, `cae a ${v.p.vel.y.toFixed(1)}`); v.tap('jump', 0.05); assert.ok(v.p.vel.y > 15 && v.p.vel.x * s + v.p.vel.z * c > 8, 'salta hacia fuera');
});
test('Slime Metálico: surf que electrocuta sin pararse, y puertas galvánicas', () => {
  const w = new Trip(metal()); w.cam = 0; w.inp.stick = { x: 0, y: 1 }; w.tap('dash', 0.6); w.tap('dash', 0.1); assert.ok(w.k.wave); C.enemies.frozen = true; const e = w.g.spawn({ type: 'treant', x: w.p.pos.x, z: w.p.pos.z + 6 }); e.state = 'chase'; w.run(0.4); assert.ok(w.k.wave, 'sigue surfeando'); assert.ok(e.hp < e.maxHp);
  const r = level.props.find((p) => p.kind === 'volt' && p.id === 'condensador')!, out = { x: r.x + Math.sin(r.yaw!) * 4, y: r.y, z: r.z + Math.cos(r.yaw!) * 4 }; const a = new Trip(progress(OPEN)); a.put(out); a.walk([[r.x, r.z]], 2); assert.ok(!a.prop('volt', 'condensador').on, 'la Rosa no puede'); const b = new Trip(metal()); b.put(out); b.walk([[r.x, r.z]], 2); assert.ok(b.prop('volt', 'condensador').on && b.s.has('gate:condensador'));
});
test('Chatarrín: marca, salta y queda panza arriba; el grande encadena saltos', () => {
  const w = new Trip(), e = w.foe('scrapbot', 7, 0, false); e.onHurt(w.g); let ok = false; for (let i = 0; i < 900 && !ok; i++) { w.p.hp = 95; w.p.invulnT = 1; w.run(STEP); ok = e.state === 'recover'; } assert.ok(ok && w.ev.some((x) => x.startsWith('wave'))); const hp = e.hp; e.takeDamage(10, { x: 0, z: 0 }, 0, w.g, { source: 'x' }); assert.equal(hp - e.hp, 18, 'casi el doble');
  const v = new Trip(), b = v.foe('scrapbot', 9, 0, false, true); assert.equal(b.maxHp, C.scrapBoss.hp); b.hp = b.maxHp * 0.4; let nova = 0; v.run(8, () => { v.p.hp = 95; v.p.invulnT = 1; nova = Math.max(nova, v.g.projectiles.filter((p) => p.kind === 'spark').length); }); assert.ok(nova >= 6, `chispas: ${nova}`);
});
test('Goblin chispero: tira de lejos, y su mochila estalla sobre los demás', () => {
  const w = new Trip(), e = w.foe('sparkgob', 9, 0, false); e.onHurt(w.g); w.run(4, () => { w.p.hp = 95; w.p.invulnT = 1; }); assert.ok(w.ev.includes('spark')); const o = w.g.spawn({ type: 'goblin', x: e.pos.x + 1.4, z: e.pos.z }); C.enemies.frozen = false; e.takeDamage(999, { x: 0, z: 0 }, 0, w.g, { source: 'x' }); assert.ok(!e.dead, 'aún no'); const hp = o.hp; o.stun = 9; o.pos = { ...e.pos, x: e.pos.x + 1.4 }; w.run(C.sparkgob.fuse + 0.2, () => { if (!e.dead) o.pos = { ...e.pos, x: e.pos.x + 1.2 }; }); assert.ok(e.dead && o.hp < hp, 'alcanza a su compañero');
});

const mecha = () => { const w = new Trip(progress(OPEN, 'gate:taller')), e = w.foe('mecha', 9, 0, false, true) as Mecha; return { w, e, safe: () => { w.p.hp = 95; w.p.invulnT = 1; } }; };
test('Mecha Goblin: aprende de lo que más usas y se protege justo de eso', () => {
  for (const [src, melee, kind, k] of [['bolt', false, 'magia', C.mecha.antiMagic], ['sword', true, 'cerca', C.mecha.electricMult], ['bomba', false, 'lejos', C.mecha.armor]] as const) {
    const { w, e, safe } = mecha(); let t = 0; while (!e.adapt.length && t < 25) { safe(); w.p.pos = { x: e.pos.x, y: w.p.pos.y, z: e.pos.z - 9 }; if (e.hp > 1200) e.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: src, melee }); e.hp = e.maxHp; w.run(STEP); t += STEP; } assert.deepEqual(e.adapt, [kind], `${src} → ${e.adapt}`); const hp = e.hp; e.takeDamage(100, { x: 0, z: 0 }, 0, w.g, { source: src, melee }); assert.equal(hp - e.hp, Math.round(100 * k)); assert.ok(e.note!.text.length > 10);
    // Lo contrario sí le duele
    const other = kind === 'magia' ? { source: 'sword', melee: true } : { source: 'bolt' }, was = e.hp; e.takeDamage(100, { x: 0, z: 0 }, 0, w.g, other); assert.equal(was - e.hp, 100); t = 0; while (e.state !== 'reboot' && t < 25) { safe(); w.run(STEP); t += STEP; } assert.equal(e.state, 'reboot', 'se reinicia'); const h2 = e.hp; e.takeDamage(50, { x: 0, z: 0 }, 0, w.g, { source: src, melee }); assert.equal(h2 - e.hp, 100, 'daño doble');
  }
});
test('Mecha Goblin: con media vida, dos defensas; usa todos sus ataques y no se atasca', () => {
  const { w, e, safe } = mecha(), seen = new Set<string>(); e.hp = e.maxHp * 0.52; e.takeDamage(60, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); assert.ok(e.rage); let two = false, a = 0; w.run(75, () => { safe(); seen.add(e.state); a += STEP * 0.7; const r = 5 + 5 * Math.sin(a * 0.4); w.p.pos = { x: FIELD.x + Math.sin(a) * r, y: Math.max(w.p.pos.y, level.height(FIELD.x, FIELD.z)), z: FIELD.z + 9 + Math.cos(a) * r }; if (w.g.rng.chance(0.03)) { e.takeDamage(8, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); e.takeDamage(6, { x: 0, z: 0 }, 0, w.g, { source: 'sword', melee: true }); } e.hp = Math.max(e.hp, 300); two ||= e.adapt.length === 2; }); assert.ok(two, 'combina dos'); for (const s of ['scan', 'reboot', 'mark', 'leap', 'windup', 'sweep', 'net', 'missiles', 'overload']) assert.ok(seen.has(s), `nunca ${s}`); assert.ok(dist2(e.pos, e.home) < 24, 'no sale del taller');
});
test('historia: portón, tres bobinas, el jefe y el Slime Metálico se une', () => {
  const w = new Trip(progress()), t = w.prop('inspect', 'taller'); w.put(t.pos, 0, -2).tap('item', 0.2).finish(); assert.ok(w.s.has(OPEN) && w.prop('workdoor', 'taller-puerta').on); assert.ok(w.walk([[30, 1136], [30, 1250], [30, 1268]], 12), 'se cruza el portón');
  w.npc('guardiana'); assert.equal(w.s.quests().find((q) => !q.done && q.id === 'bobinas')?.id, 'bobinas'); w.s.flag('arena:trituradora'); for (const id of Object.keys(COILS)) { const c = w.prop('coil', id); c.leg = C.coil.hits - 1; c.t = C.coil.live + 0.2; c.since = 9; w.g.props.blast(w.g, { ...c.pos, y: c.pos.y + 1.6 }, 2, 'bomba'); assert.ok(c.on, id); w.run(0.1).finish(); } assert.ok(w.s.has('gate:taller') && w.prop('arc', 'taller').on);
  const [x, z] = SP.work; w.put({ x, y: level.height(x, z), z: z - 14 }); w.run(0.3).finish(); assert.ok(w.s.has('mecha_listo')); w.run(1.6); const e = w.g.enemies.find((q) => q.type === 'mecha')!; assert.ok(e, 'aparece'); assert.equal(w.g.arenas.active?.def.id, 'mecha'); w.p.hp = 95; w.p.invulnT = 9; e.takeDamage(99999, { x: 0, z: 0 }, 0, w.g, { source: 'x' }); assert.ok(!e.dead); w.run(4); assert.ok(e.dead && dist2(e.pos, e.home) < 0.5, 'se desploma en su sitio'); w.finish(); assert.ok(w.s.has('metal_une') && w.s.roster.includes('metal')); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'metal')!));
  w.put(level.tables.find((q) => q.name === 'Puertas del taller')!, 1.6); w.s.pickTeam(['metal', 'rosa', 'maga'] as CharId[]); assert.deepEqual(w.p.team, ['metal', 'rosa', 'maga']); assert.ok(readProgress(JSON.stringify(w.saved))!.team.includes('metal'));
});
test('historia: si caes contra el jefe, vuelve a esperar; y las páginas y el circuito cierran el bioma', () => {
  const w = new Trip(progress(OPEN, 'gate:taller', 'mecha_visto')), [x, z] = SP.work; w.put({ x, y: level.height(x, z), z: z - 14 }); w.run(0.3).finish(); w.run(1.6); assert.ok(w.g.enemies.some((e) => e.type === 'mecha')); w.put({ x, y: level.height(x, z - 60), z: z - 60 }); w.run(0.3); assert.ok(!w.g.enemies.some((e) => e.type === 'mecha') && !w.s.has('mecha_listo') && !w.s.busy, 'se reinicia sin escena'); w.put({ x, y: level.height(x, z), z: z - 14 }); w.run(0.3).finish(); assert.ok(w.s.has('mecha_listo'));
  const v = new Trip(metal('vuelta:circuito', 'q_paginas', 'camp:s1')); assert.equal(v.g.props.of('page').length, PAGES); for (const p of v.g.props.of('page')) { v.put(p.pos); v.run(0.2).finish(); assert.ok(p.on, p.def.id); } v.npc('profesor'); assert.ok(v.s.has('paginas_fin') && v.s.has('slimes_fin'));
});
test('taller: la cámara no se pega al suelo al pelear contra el muro, y los bancos tienen cuerpo', () => {
  const w = new Trip(progress(OPEN, 'gate:taller')), [x, z] = SP.work; let worst = 99; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, at = { x: x + Math.sin(a) * 20.5, y: level.height(x, z), z: z + Math.cos(a) * 20.5 }; w.put(at); const c = new FollowCamera(), s = { pos: w.p.pos, vel: { x: 0, y: 0, z: 0 }, yaw: a + Math.PI, grounded: true, target: null, busy: false }; c.snap(s); for (let k = 0; k < 90; k++) c.update(1 / 60, s, { x: 0, y: 0 }, 0, ((...q: Parameters<typeof w.g.physics.cast>) => w.g.physics.cast(...q)) as never); worst = Math.min(worst, c.closeness); assert.ok(w.g.physics.sees({ x: s.pos.x, y: s.pos.y + 1.45, z: s.pos.z }, c.pos), `tapada a ${i}`); } assert.ok(worst > 4.4, `a ${worst.toFixed(1)} m`);
  for (const [a] of BENCHES) { const q = a + Math.PI; assert.ok((w.g.physics.ground(x + Math.sin(q) * 24.6, level.height(x, z) + 4, z + Math.cos(q) * 24.6, 8)?.y ?? 0) > level.height(x, z) + 0.9, 'banco'); }
});
