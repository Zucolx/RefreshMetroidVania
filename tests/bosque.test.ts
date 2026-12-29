import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { dist2, yawOf, type V3 } from '../src/core/math.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import type { CharId } from '../src/data/characters.ts';
import { SEALED } from '../src/data/story.ts';
import { FUSES, MEMORIES, PETAL, ROADS, ROOTS, STEMS, TP } from '../src/data/thorn.ts';
import { buildWorld } from '../src/data/world.ts';
import { Bramble, PaleGoblin, VineTreant, Witch } from '../src/sim/enemies/thorn.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { Duelist } from '../src/sim/kits/duelist.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: 352, y: 12, z: 600 }, R = level.regions.find((r) => r.id === 'espinoso')!;
const BASE = ['intro', 'friends', 'friends2', 'equipo', 'gate:claro', 'claro_luz', 'q_duelo', 'duelo_si', 'arena:duelo', 'gate:bosque', 'arena:zarzas'], progress = (...f: string[]): Progress => { const p = newProgress(); for (const k of [...BASE, ...f]) p.flags[k] = true; p.team = ['espadachin', 'maga', 'artificiero']; p.who = 'espadachin'; return p; };
const DONE = ['raiz:linde', 'raiz:rosaleda', 'raiz:zarzal', 'gate:cima', 'guarida_visto', 'guarida_fin', 'arena:bruja', 'gate:rosas', 'esgrimista_une'], elf = (...f: string[]): Progress => { const p = progress(...DONE, ...f); p.team = ['esgrimista', 'maga', 'espadachin']; p.who = 'esgrimista'; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = progress(), enemies = false, at: V3 = FIELD) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(at); }
  get p() { return this.g.player; } get s() { return this.g.story!; } get k() { return this.p.kits.esgrimista as Duelist; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 1600) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.2, 0.4); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  walk(to: readonly (readonly number[])[], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.6 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
}
const IN = (o: { x: number; z: number; y?: number }) => (o.y ?? 0) < 250 && Math.abs(o.x - 480) < 240 && Math.abs(o.z - 480) < 240;

test('Bosque: encaja con el Claro y con el Valle, sin costuras', () => {
  const claro = level.regions.find((r) => r.id === 'claro')!, valle = level.regions.find((r) => r.id === 'valle')!, N = 320; let a = 0, b = 0; for (let i = 0; i <= N; i++) { a = Math.max(a, Math.abs(claro.node(N, i) - R.node(0, i))); b = Math.max(b, Math.abs(valle.node(i, N) - R.node(i, 0))); }
  assert.ok(a < 0.01, `salto con el Claro de ${a}`); assert.ok(b < 0.01, `salto con el Valle de ${b}`); assert.ok(level.inside(296, 500) && level.inside(656, 496) && !level.inside(676, 496) && !level.inside(480, 676));
});
test('Bosque: se recorren andando todos los caminos, de ida y de vuelta', () => {
  const w = new Trip(progress('gate:cima', 'gate:rosas')), bad: string[] = [];
  for (const r of [[[180, 500], ...ROADS[0]], ...ROADS.slice(1)] as number[][][]) for (const q of [r, [...r].reverse()]) { w.put({ x: q[0][0], y: level.height(q[0][0], q[0][1]), z: q[0][1] }); if (!w.walk(q.slice(1), 50)) bad.push(`${q[0]} → ${q[q.length - 1]}, parado en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.y.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); } assert.deepEqual(bad, []);
});
test('Bosque: los dos tallos gigantes se suben a pie y sin caerse', () => {
  const w = new Trip(); for (const [i, s] of STEMS.entries()) { const a = s.path[0]; w.put({ x: a.x, y: a.y, z: a.z }); const ok = w.walk(s.path.slice(1).map((p) => [p.x, p.z]), 40), e = s.path[s.path.length - 1]; assert.ok(ok && Math.abs(w.p.pos.y - e.y) < 1.6, `tallo ${i}: acaba a ${w.p.pos.y.toFixed(1)} y no a ${e.y.toFixed(1)}`); }
});
const GATED = ['esqueje', 'trepadora', 'sepia', 'dedal', 'corchete'].flatMap((k) => [k, 'vault-' + k]).concat(['hoyo']), TOWN = ['pueblo', 'corral', 'rosas', 'tienda-rosas', 'espina', 'zarzamora', 'jardinero2', 'cardo', 'cartero2', 'guarda2', 'mesa Pueblo de las Rosas'], LAIR = ['entrar', 'bruja', 'guarida', 'cardo_cima', 'esgri_fin'];
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: 'mesa ' + t.name })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && !['anchor', 'wisp', 'wind'].includes(p.kind)).map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.kind === 'score' ? 'hoyo' : p.id }))].filter((s) => IN(s.o));
test('Bosque: se llega a todo lo abierto, a nada de lo sellado y nada flota', () => {
  const w = new Trip(), ex = new Explorer(w.g, around(480, 480)).run({ x: 310, y: 11.2, z: 500 }), seen = spots(), bad: string[] = []; assert.ok(seen.length > 45, String(seen.length));
  for (const { n, o, id } of seen) { const tight = id.startsWith('vault'), sealed = GATED.includes(id) || TOWN.includes(id) || LAIR.includes(id) || id.startsWith('garra-'); if (ex.near(o, tight ? 1.4 : n.startsWith('root') ? 3.6 : 2.6, tight ? 1 : 2.4) === sealed) bad.push(`${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN(o)) { const y = w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99; if (Math.abs(y - o.y) > 0.35) bad.push('flota: ' + o.name); }
  for (const t of level.tables) if (IN(t)) { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); if (Math.max(...h) - Math.min(...h) > 0.7) bad.push(`mesa en cuesta: ${t.name} ${(Math.max(...h) - Math.min(...h)).toFixed(2)}`); }
  assert.deepEqual(bad, []); const high = [...ex.reached].filter((s) => IN(s) && s.y > 60 && Math.hypot(s.x - TP.rosal[0], s.z - TP.rosal[1]) > 14 && Math.hypot(s.x - TP.pueblo[0], s.z - TP.pueblo[1]) > 50); assert.equal(high.length, 0, `se trepa a las cumbres: ${high.slice(0, 3).map((s) => `${s.x},${s.y.toFixed(0)},${s.z}`)}`);
});
test('Bosque: con las puertas abiertas se llega también a la guarida, al pueblo y a las casetas', () => { const w = new Trip(); for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const ex = new Explorer(w.g, around(480, 480)).run({ x: 310, y: 11.2, z: 500 }), bad = spots().filter(({ o, id }) => (GATED.includes(id) || TOWN.includes(id) || LAIR.includes(id)) && !ex.near(o, 2.8)).map((s) => s.n); assert.deepEqual(bad, []); });
test('Bosque: hay sitio para las monturas y no quedan llanos vacíos', () => {
  const T = level.trees.filter((t) => IN(t) && Math.max(Math.abs(t.x - 480), Math.abs(t.z - 480)) < 200); let min = 99; for (const a of T) for (const b of T) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); assert.ok(min > 5.5, `árboles a ${min.toFixed(1)} m`); assert.ok(T.length > 110, `${T.length} árboles`);
  const all = [...level.props, ...level.tables, ...level.npcs, ...level.spawns, ...level.buildings].filter(IN), bad: string[] = []; for (let x = 270; x <= 660; x += 20) for (let z = 270; z <= 660; z += 20) if (!all.some((o) => Math.hypot(o.x - x, o.z - z) < 58)) bad.push(`${x}, ${z}`); assert.deepEqual(bad, []);
});

const safe = (w: Trip) => { w.p.hp = w.p.maxHp; w.p.invulnT = 1; };
test('zarza: corta el paso, pincha al rozarla y se quita a golpes', () => {
  const w = new Trip(), e = w.foe('bramble', 4, 0, false) as Bramble; w.run(0.8); assert.ok(e.concealed && w.g.focus !== e, 'no atrae la puntería'); const hp = w.p.hp; w.cam = 0; w.inp.stick = { x: 0, y: 1 }; w.run(1.2); w.inp.stick = { x: 0, y: 0 }; assert.ok(w.p.hp < hp, 'pincha'); assert.ok(w.p.pos.z < e.pos.z - 0.8, 'no se atraviesa');
  for (let i = 0; i < 12 && !e.dead; i++) { w.put(e.pos, 0, -1.7); w.p.yaw = 0; w.p.invulnT = 1; w.tap('attack', 0.35); } assert.ok(e.dead, 'cae a espadazos'); w.put(e.pos, 0, -4); w.p.yaw = 0; assert.ok(w.walk([[e.pos.x, e.pos.z + 3]], 3), 'y deja pasar');
});
test('mechas: la rosa de brasa prende la primera zarza y el fuego llega al corazón', () => {
  for (const [id, f] of Object.entries(FUSES)) {
    const w = new Trip(progress(), true), o = w.prop('ember', id), r = w.prop('root', id), n = () => w.g.enemies.filter((e) => e instanceof Bramble && e.spawn.unless === 'raiz:' + id && !e.dead).length; assert.equal(n(), f.path.length, `${id}: zarzas`); C.enemies.frozen = true; for (const e of w.g.enemies) if (!(e instanceof Bramble)) { e.dead = true; }
    w.put(o.pos, 0, -1.5); w.p.yaw = 0; w.p.invulnT = 9; w.tap('attack', 0.3); assert.ok(o.on, `${id}: se cierra al golpearla`); let t = 0; while (!r.on && t < 12) { w.p.invulnT = 1; w.run(0.1); t += 0.1; } assert.ok(r.on, `${id}: el corazón arde`); assert.ok(t < 8, `${id}: tarda ${t.toFixed(1)} s`); w.finish(); assert.ok(w.s.has('raiz:' + id)); w.run(2); assert.equal(n(), 0, `${id}: no queda ni una`);
  }
});
test('mechas: si cortas la hilera, el fuego no llega; y las zarzas rebrotan', () => {
  const w = new Trip(progress(), true), id = 'zarzal', r = w.prop('root', id), mine = () => w.g.enemies.filter((e) => e instanceof Bramble && e.spawn.unless === 'raiz:' + id && !e.dead); C.enemies.frozen = true; const l = mine(); for (const e of l.slice(3, 5)) e.takeDamage(999, { x: 0, z: 0 }, 0, w.g, { source: 'sword' }); assert.equal(mine().length, l.length - 2);
  w.put(w.prop('ember', id).pos, 0, -1.5); w.p.yaw = 0; w.tap('attack', 0.3); w.put(w.p.pos, 9, 0); for (let i = 0; i < 40; i++) { safe(w); w.run(0.1); } assert.ok(!r.on, 'se corta la mecha'); for (let i = 0; i < (C.bramble.regrow + 8) * 10; i++) { safe(w); w.run(0.1); } assert.equal(mine().length, l.length, 'rebrota entera'); assert.ok(!w.prop('ember', id).on, 'y la rosa vuelve a humear');
  const v = new Trip(progress(), false), c = v.prop('root', 'rosaleda'); v.put(c.pos, 0, -3); v.p.yaw = 0; for (let i = 0; i < 4; i++) v.tap('attack', 0.4); assert.ok(!c.on, 'a espadazos no se quema'); const s = new Trip(progress()); delete s.s.data.flags['arena:zarzas']; const q = s.prop('root', 'linde'); s.g.props.scorch(s.g, q.pos, 4); assert.ok(!q.on, 'el del Claro de las zarzas se gana primero');
});
test('rosal que respira: escondido hasta que te acercas; la liana se esquiva de lado o se corta', () => {
  const w = new Trip(), e = w.foe('vinetreant', 14, 0, false) as VineTreant; assert.ok(e.concealed); w.run(1); assert.equal(e.state, 'hidden', 'de lejos, un rosal más'); w.put(e.pos, 0, -7); w.run(0.9, () => safe(w)); assert.notEqual(e.state, 'hidden'); assert.ok(!e.concealed);
  // Quieto: da. De lado: falla.
  const lash = (move: boolean) => { const v = new Trip(), q = v.foe('vinetreant', 7, 0, false) as VineTreant; q.onHurt(v.g); let hit = 0, t = 0; const hp = (v.p.hp = v.p.maxHp); while (t < 7 && !hit) { if (move && q.state === 'windup' && (q as unknown as { timer: number }).timer < 0.19) { v.cam = 0; v.inp.stick = { x: 1, y: 0 }; if ((q as unknown as { timer: number }).timer > 0.16) v.inp.tap('dash'); } else v.inp.stick = { x: 0, y: 0 }; v.run(STEP); t += STEP; if (v.p.hp < hp) hit = 1; if (q.state === 'retract') break; } return hit; }; assert.equal(lash(false), 1, 'quieto, te alcanza'); assert.equal(lash(true), 0, 'de lado, no');
  const c = new Trip(), q = c.foe('vinetreant', 5, 0, false) as VineTreant; q.onHurt(c.g); let t = 0; while (q.state !== 'stagger' && t < 9) { c.p.invulnT = 0; c.p.hp = c.p.maxHp; if (q.state === 'windup' && (q as unknown as { timer: number }).timer < 0.03) c.inp.tap('attack'); c.run(STEP); t += STEP; } assert.equal(q.state, 'stagger', 'un tajo a tiempo la corta'); assert.ok(c.ev.includes('parry'));
});
test('goblin pálido: dispara de lejos y huye de cerca', () => {
  const w = new Trip(), e = w.foe('palegob', 12, 0, false) as PaleGoblin; let shots = 0; w.run(6, () => { safe(w); shots = Math.max(shots, w.ev.filter((x) => x === 'throw:tirachinas').length); }); assert.ok(shots >= 2, `${shots} pedradas`); w.put(e.pos, 0, -3); const d0 = dist2(e.pos, w.p.pos); w.run(1.1, () => safe(w)); assert.ok(dist2(e.pos, w.p.pos) > d0 + 2.5, 'se aparta'); const v = new Trip(), q = v.foe('palegob', 9, 0, false); q.onHurt(v.g); const hp = (v.p.hp = v.p.maxHp); v.run(5); assert.ok(v.p.hp < hp, 'acierta a quien no se mueve');
});

const den: V3 = { x: TP.cima[0], y: 46, z: TP.cima[1] }, CIMA = [...DONE.slice(0, 6), 'cima_habla', 'bruja_vista'];
const witch = (...f: string[]) => { const w = new Trip(progress(...CIMA, ...f)); w.put(den, 0, -8); w.run(1.6).finish(); const e = w.g.enemies.find((x): x is Witch => x instanceof Witch)!; assert.ok(e && e.state !== 'wait', 'empieza la pelea'); return { w, e }; };
test('bruja: tres golpes a la jaula la tiran al suelo; mientras cae no cuentan, y en el suelo duele más', () => {
  const { w, e } = witch(); assert.ok(e.ally && !e.ally.dead, 'el Esgrimista os cubre'); assert.ok(e.pos.y > den.y + 4, 'vuela alto'); const c = e.cage!; assert.ok(c.pos.y < e.pos.y - 1.5 && c.pos.y > den.y + 1.4, `la jaula cuelga a ${(c.pos.y - den.y).toFixed(1)} m`);
  for (let i = 1; i <= C.witch.cageHits; i++) { let t = 0; while (e.cageCd > 0 && t++ < 200) w.run(STEP, () => safe(w)); c.takeDamage(5, { x: 0, z: 0 }, 0, w.g); if (i < C.witch.cageHits) assert.equal(e.cageHits, i); } assert.equal(e.state, 'falling'); c.takeDamage(5, { x: 0, z: 0 }, 0, w.g); assert.equal(e.cageHits, 0); let t = 0; while ((e.state as string) !== 'fallen' && t < 3) { safe(w); w.run(STEP); t += STEP; } assert.equal(e.state, 'fallen'); assert.ok(Math.abs(e.pos.y - den.y) < 0.3); const hp = e.hp; e.takeDamage(100, { x: 0, z: 0 }, 0, w.g, { source: 'sword', melee: true }); assert.equal(hp - e.hp, 100 * C.witch.fallMult); t = 0; while (e.pos.y < den.y + 4 && t < 9) { safe(w); w.run(STEP); t += STEP; } assert.ok(e.pos.y > den.y + 4, 'vuelve a subir');
});
test('bruja: la jaula se alcanza desde el suelo con lo que lleva cualquiera', () => {
  const { w, e } = witch(); w.p.setWho('espadachin'); let n = 0; for (let i = 0; i < 40 && !n; i++) { safe(w); const c = e.cage!.pos; w.p.pos = { x: c.x, y: den.y + 0.05, z: c.z - 1.6 }; w.p.vel = { x: 0, y: 0, z: 0 }; w.p.yaw = 0; w.cam = 0; w.p.refreshAir(); w.run(0.05); w.tap('jump', 0.24); w.tap('attack', 0.3); n = e.cageHits; } assert.ok(n > 0, 'saltando con la espada'); const m = new Trip(progress(...CIMA)); m.put(den, 0, -8); m.run(1.6).finish(); const q = m.g.enemies.find((x): x is Witch => x instanceof Witch)!; m.p.setWho('maga'); let k = 0; for (let i = 0; i < 60 && !k; i++) { safe(m); m.p.mana = 9; m.g.setLock(q.cage); m.tap('attack', 0.3); k = q.cageHits; } assert.ok(k > 0, 'y con la magia, apuntando');
});
test('bruja: parada a tiempo en una pasada, cae; y usa todo su repertorio', () => {
  const { w, e } = witch(), seen = new Set<string>(), brews = new Set<number>(); let a = 0, zones = 0, marks = 0, bram = 0; e.hp = e.maxHp * 0.49; e.takeDamage(1, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); assert.ok(e.rage); assert.ok(e.ally!.pulled !== null, 'las lianas se llevan al Esgrimista');
  w.run(70, () => { safe(w); seen.add(e.state); a += STEP * 0.5; w.p.pos = { x: den.x + Math.sin(a) * 9, y: Math.max(w.p.pos.y, den.y), z: den.z + Math.cos(a) * 9 }; e.hp = Math.max(e.hp, 500); for (const p of w.g.projectiles) if (p.kind === 'brew') brews.add(p.o.tint!); zones = Math.max(zones, w.g.zones.filter((z) => z.hostile).length); marks = Math.max(marks, e.marks.length); bram = Math.max(bram, w.g.enemies.filter((x) => x instanceof Bramble && !x.dead).length); assert.ok(dist2(e.pos, den) < 24 && dist2(e.cage!.pos, den) < 24, 'no sale de la guarida'); });
  for (const s of ['hover', 'cast', 'fire', 'ready', 'swoop', 'laugh']) assert.ok(seen.has(s), `nunca ${s}`); assert.equal(brews.size, 3, 'las tres pociones'); assert.ok(zones > 0 && marks >= 3 && bram >= 2 && bram <= C.witch.maxBrambles, `charcos ${zones}, espinas ${marks}, zarzas ${bram}`);
  let t = 0; while (e.state !== 'swoop' && t < 40) { safe(w); w.run(STEP); t += STEP; } assert.ok(e.parryT > 0, 'brilla'); e.onParried(w.g); assert.equal(e.state, 'falling');
});
test('bruja: sus proyectiles se bloquean con el escudo y la poción roja quema sus propias zarzas', () => {
  const { w, e } = witch(); w.p.setWho('espadachin'); const b = w.g.spawn({ type: 'bramble', x: den.x + 3, z: den.z, arena: 'bruja', summoned: true }) as Bramble; w.run(0.6, () => safe(w)); w.g.projectiles.push(new Projectile({ kind: 'fire', owner: 'enemy', pos: { x: b.pos.x, y: b.pos.y + 1, z: b.pos.z - 4 }, vel: { x: 0, y: 0, z: 16 }, radius: 0.38, damage: 5, range: 20, source: e })); w.run(0.4, () => safe(w)); assert.ok(b.burning > 0 || b.dead, 'arde');
});
test('historia: del campamento a la cima, la bruja cae y el Esgrimista se une', () => {
  const w = new Trip(); let saved: Progress | null = null; w.s.onSave = (p) => { saved = structuredClone(p); }; w.npc('esgri_linde'); assert.ok(w.s.has('linde')); assert.equal(w.s.quests().find((q) => q.id === 'raices')!.done, false); for (const id of Object.keys(ROOTS)) { const r = w.prop('root', id); w.g.props.scorch(w.g, r.pos, 4); assert.ok(r.on, id); w.run(0.2).finish(); } assert.ok(w.s.has('gate:cima') && w.prop('thorndoor', 'cima').on);
  w.npc('esgri_cima'); /* la casa se prueba en guarida.test.ts */ for (const f of ['guarida_visto', 'guarida_fin']) w.s.flag(f); assert.ok(w.walk([[574.6, 468], [572, 480]], 12), 'se entra en la guarida'); w.run(1.6).finish(); const e = w.g.enemies.find((x): x is Witch => x instanceof Witch)!; assert.equal(w.g.arenas.active?.def.id, 'bruja'); safe(w); w.p.invulnT = 99; e.takeDamage(99999, { x: 0, z: 0 }, 0, w.g, { source: 'x' }); assert.ok(w.s.busy, 'escena final'); let bound = 0, ball = 0; for (let i = 0; i < 1500 && w.s.busy; i++) { w.tap('jump', 0.1); bound = Math.max(bound, w.s.bound); ball = Math.max(ball, e.finale?.ball ?? 0); } assert.ok(!w.s.busy, 'termina'); assert.ok(bound > 0.95 && ball > 2.4, 'lianas y bola de fuego'); assert.equal(w.s.bound, 0);
  assert.ok(w.s.has('esgrimista_une') && w.s.has('arena:bruja') && w.s.has('gate:rosas')); assert.ok(w.s.roster.includes('esgrimista')); assert.ok(w.prop('thorndoor', 'rosas').on && w.prop('hat', 'bruja').on); assert.ok(!w.g.enemies.some((x) => ['witch', 'cage', 'fencer', 'bramble'].includes(x.type) && !x.dead && x.spawn.arena === 'bruja')); assert.ok(readProgress(JSON.stringify(saved))!.flags.esgrimista_une);
});
test('historia: si caes contra la bruja, vuelve a esperar y no repite la presentación larga', () => {
  const { w } = witch(); w.put({ x: 573, y: 46, z: 438 }); w.run(0.4); assert.ok(!w.g.enemies.some((e) => e instanceof Witch) && !w.s.busy && !w.s.has('arena:bruja')); w.run(0.3); w.put(den, 0, -8); w.run(1.6); let n = 0; while (w.s.busy && n < 60) { w.tap('jump', 0.1); n++; } assert.ok(n < 30, `${n} pasos`); assert.ok(w.g.enemies.some((e) => e instanceof Witch));
});
test('historia: los recuerdos de Lino, la lápida y el Pueblo de las Rosas cierran el bioma', () => {
  const w = new Trip(elf()); assert.equal(w.g.props.of('memory').length, MEMORIES); for (const p of w.g.props.of('memory')) { w.put(p.pos); w.run(0.2); if (!p.on) w.tap('item', 0.2); w.finish(); assert.ok(p.on, p.def.id); } const c = w.s.data.coins; w.put(w.prop('tomb', 'lino').pos, 0.8, 0.8).tap('item', 0.2).finish(); assert.ok(w.s.has('lino_fin') && w.s.data.coins > c);
  const n = level.npcs.find((k) => k.id === 'espina')!; w.put(n, 1.1, 0.4).tap('item', 0.2); let k = 0; while (w.s.busy && k++ < 900) w.tap('jump', 0.1); assert.ok(w.s.has('rosas_visto') && w.s.has('espinoso_fin')); assert.equal(w.s.request, 'temper', 'ofrece templar la ropera');
});

test('Esgrimista: combo rápido, y la estocada cargada corre y se para en el primero', () => {
  const w = new Trip(elf()), e = w.foe('treant', 2); e.state = 'chase'; w.tap('attack', 0.2).tap('attack', 0.2).tap('attack', 0.4); assert.ok(e.maxHp - e.hp >= C.duelist.cut * 2 + C.duelist.poke, `daño ${e.maxHp - e.hp}`); const v = new Trip(elf()), a = v.foe('treant', 7), b = v.g.spawn({ type: 'treant', x: FIELD.x, z: FIELD.z + 11 }); a.state = b.state = 'chase'; C.duelist.crit = 0; const z = v.p.pos.z; v.hold('attack', C.duelist.chargeDelay + C.duelist.chargeTime + 0.15).run(0.5); assert.ok(v.p.pos.z > z + 3, `corre ${(v.p.pos.z - z).toFixed(1)}`); assert.ok(a.hp < a.maxHp && b.hp === b.maxHp, 'se para en el primero');
  const c = new Trip(elf()), p = c.foe('treant', 5), q = c.g.spawn({ type: 'treant', x: FIELD.x, z: FIELD.z + 8 }); p.state = q.state = 'chase'; C.duelist.crit = 1; c.hold('attack', C.duelist.chargeDelay + C.duelist.chargeTime + 0.15).run(1.4); assert.ok(p.hp < p.maxHp && q.hp < q.maxHp, 'crítica: los atraviesa'); assert.ok(c.ev.filter((x) => x === 'phantom').length >= C.duelist.phantoms * 2, 'y deja cortes fantasma');
});
test('Esgrimista: la guardia devuelve golpes y pedradas a quien los manda', () => {
  const w = new Trip(elf()), e = w.foe('palegob', 9, 0); w.tap('special', 0.1); assert.ok(w.k.stance !== null); const hp = w.p.hp; w.g.projectiles.push(new Projectile({ kind: 'rock', owner: 'enemy', pos: { x: w.p.pos.x, y: w.p.pos.y + 1, z: w.p.pos.z + 3 }, vel: { x: 0, y: 0, z: -20 }, radius: 0.2, damage: 10, range: 30, source: e })); w.run(0.6); assert.equal(w.p.hp, hp, 'ni un rasguño'); assert.ok(e.hp < e.maxHp, 'la contra llega'); assert.ok(w.ev.includes('parry'));
  const v = new Trip(elf()); v.tap('special', C.duelist.stanceTime + 0.3); assert.equal(v.k.stance, null); assert.ok(v.k.stanceCd > 0, 'si nadie ataca, toca esperar');
});
test('Esgrimista: la escoba de la bruja vuela sobre el agua y su punta abre las cerraduras de espino', () => {
  const w = new Trip(elf(), false, { x: 346, y: 11.4, z: 434 }); w.cam = Math.PI; w.p.yaw = Math.PI; w.inp.stick = { x: 0, y: 1 }; w.tap('dash', 0.6); w.tap('dash', 0.1); w.inp.hold('dash'); assert.ok(w.k.broom, 'se monta'); let low = 99, wet = false; w.run(1.1, () => { if (Math.hypot(w.p.pos.x - TP.poza[0], w.p.pos.z - TP.poza[1]) < 20) low = Math.min(low, w.p.pos.y); wet ||= w.p.swim !== null; }); assert.ok(!wet && low > PETAL + 0.3, `pasa a ${(low - PETAL).toFixed(1)} m del agua`);
  const r = level.props.find((p) => p.kind === 'thornlock' && p.id === 'dedal')!, out = { x: r.x + Math.sin(r.yaw!) * 4, y: r.y, z: r.z + Math.cos(r.yaw!) * 4 }, aim = yawOf(r.x - out.x, r.z - out.z); const a = new Trip(progress()); a.put(out); a.p.yaw = aim; for (let i = 0; i < 3; i++) { a.walk([[r.x, r.z]], 1); a.tap('attack', 0.4); } assert.ok(!a.prop('thornlock', 'dedal').on, 'la espada no cabe'); const b = new Trip(elf()); b.put(out); b.p.yaw = b.cam = aim; b.hold('attack', C.duelist.chargeDelay + C.duelist.chargeTime + 0.15).run(0.5); assert.ok(b.prop('thornlock', 'dedal').on && b.s.has('gate:dedal'), 'la estocada sí');
});
test('amuleto de espinas: el escudo devuelve el golpe y brotan zarzas aliadas', () => {
  const o = level.props.find((p) => p.kind === 'amulet' && p.id === 'espinas')!, w = new Trip(); w.put(o); w.run(0.4).finish(); if (!w.s.has('amulet_espinas')) w.tap('item', 0.2).finish(); assert.ok(w.s.has('amulet_espinas'), 'se recoge en la corola'); const v = new Trip(progress('amulet_espinas')), e = v.foe('treant', 1.6); e.state = 'chase'; const hp = e.hp; v.p.invulnT = 0; v.p.shieldT = 2; v.p.hurt(5, e.center, v.g, { attacker: e }); v.run(0.2); assert.ok(e.hp < hp, `daño ${hp - e.hp}`); assert.ok(v.ev.includes('spikes:aliadas'));
});
test('tesoros sellados del bosque: cada uno dice qué puerta lo guarda', () => { for (const k of GATED) if (!k.startsWith('vault') && k !== 'hoyo') assert.ok(SEALED[k] || SEALED['vault-' + k], k); });
export type { CharId };
