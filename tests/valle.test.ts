import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import type { V3 } from '../src/core/math.ts';
import { yawOf } from '../src/core/math.ts';
import type { CharId } from '../src/data/characters.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { VP } from '../src/data/valley.ts';
import { wingAt } from '../src/data/castle.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: 426, y: level.height(426, 46), z: 46 };
const PARTY = ['intro', 'friends', 'friends2', 'equipo'], progress = (...f: string[]): Progress => { const p = newProgress(); for (const k of [...PARTY, ...f]) p.flags[k] = true; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; saved: Progress | null = null; cam = 0;
  constructor(d: Progress = progress('gate:valle'), enemies = false) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.alchemist.charmChance = 0; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.s.onSave = (p) => { this.saved = structuredClone(p); }; this.put(FIELD); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type)); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true, elite = false) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz, elite }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 500) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.3, 0); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  walk(to: [number, number][], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.5 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
}
const alq = (...f: string[]) => { const p = progress('alq_une', 'gate:valle', ...f); p.team = ['alquimista', 'maga', 'espadachin']; p.who = 'alquimista'; return p; };
const IN_VALLEY = (o: V3) => o.x > 240 && o.x < 720 && Math.abs(o.z) < 240;

test('las regiones encajan: misma altura a los dos lados del borde', () => {
  const [a, b] = level.regions; for (let j = 0; j <= 320; j++) assert.ok(Math.abs(a.node(320, j) - b.node(0, j)) < 1e-4); assert.ok(level.inside(296, -108)); assert.ok(!level.inside(296, -290) && !level.inside(-246, 0) && !level.inside(1206, 0));
});
test('con el rastrillo bajado no se entra; al levantarlo se cruza andando sin saltos ni cortes', () => {
  const w = new Trip(progress()), g = w.prop('portcullis', 'valle'); w.put({ x: 210, y: 9, z: -108 }); assert.ok(!w.walk([[236, -108]], 7), 'cerrado'); w.g.props.open(g, w.g); w.put({ x: 180, y: 9, z: -108 }); let drop = 0, y = w.p.pos.y; w.run(0.1);
  assert.ok(w.walk([[225, -108], [302, -107], [328, -102], [358, -84], [386, -62], [405, -48]], 30), `llega andando: ${JSON.stringify(w.p.pos)}`); drop = Math.abs(w.p.pos.y - y); assert.ok(drop < 6); y = 0;
});
/** Lo que pide una habilidad en el Valle. */
const GATED = ['cripta', 'valle', 'vault-celda', 'sima', 'vault-grieta', 'vault-relojero', 'vault-duelista'], AIR = ['vigia', 'valdecuervo'];
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: '' })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && p.kind !== 'anchor').map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.kind === 'relic' || p.kind === 'score' || p.kind === 'chest' || p.kind === 'gem' || p.kind === 'bounce' ? p.id : '·' }))].filter((s) => IN_VALLEY(s.o) && !wingAt(s.o)); // el castillo por dentro tiene sus propias pruebas
test('Valle: se llega a todo lo abierto, a nada de lo sellado y nada flota', () => {
  const w = new Trip(); w.g.props.open(w.prop('portcullis', 'valle'), w.g); const ex = new Explorer(w.g, around(480, 0)).run({ x: 256, y: 9, z: -108 }), seen = spots(); assert.ok(seen.length > 25);
  for (const { n, o, id } of seen) { if (AIR.includes(id) || n.startsWith('townbell')) continue; if (n.startsWith('bell')) { assert.ok(ex.near(o, 4, 6), n); continue; } const tight = id.startsWith('vault'), sealed = GATED.includes(id) || id.startsWith('garra-'); assert.equal(ex.near(o, tight ? 1.4 : 2.6, tight ? 1 : 2.4), !sealed, `${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN_VALLEY(o)) assert.ok(Math.abs((w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99) - o.y) < 0.35, 'flota: ' + o.name);
  for (const t of level.tables) if (IN_VALLEY(t) && !wingAt(t) && t.name !== 'Acueducto') { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); assert.ok(Math.max(...h) - Math.min(...h) < 0.6, 'mesa en cuesta: ' + t.name); }
  assert.ok(![...ex.reached].some((s) => s.y > 44), 'nadie trepa a las cumbres');
});
test('Valle: con las puertas abiertas se llega también a cripta, celda y sima', () => {
  const w = new Trip(); for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const ex = new Explorer(w.g, around(480, 0)).run({ x: 256, y: 9, z: -108 }); for (const { n, o, id } of spots()) if (GATED.includes(id)) assert.ok(ex.near(o), n);
});
test('Alquimista: combo de frascos en arco que cae sobre el enemigo', () => {
  const w = new Trip(alq()), e = w.foe('treant', 9); e.state = 'chase'; w.tap('attack', 0.36).tap('attack', 0.36).tap('attack', 1.2); assert.equal(e.maxHp - e.hp, 9 + 9 + 15);
});
test('Alquimista: el ácido deja charco, frena y disuelve rejas; una bomba no puede', () => {
  const w = new Trip(alq()), e = w.foe('treant', 7); e.state = 'chase'; w.hold('attack', 1.1).run(0.9); assert.equal(w.g.zones.length, 1); const hp = e.hp; w.run(1.5); assert.ok(hp - e.hp >= 12, `charco: ${hp - e.hp}`); assert.ok(e.slowT > 0); e.dead = true; w.run(6); assert.equal(w.g.zones.length, 0);
  const r = w.prop('rust', 'bodega'), a = r.def.yaw!, out = { x: r.pos.x + Math.sin(a) * 6, y: r.pos.y, z: r.pos.z + Math.cos(a) * 6 }; w.g.areaDamage(r.pos, 4, 30, 0, 'bomba'); assert.ok(!r.on); w.put(out); w.p.yaw = a + Math.PI; w.cam = a + Math.PI; w.inp.stick = { x: 0, y: 0.2 }; w.run(0.1); w.inp.stick = { x: 0, y: 0 }; w.hold('attack', 1.1).run(1.5); assert.ok(r.on, 'el ácido abre la reja'); assert.ok(w.s.has('gate:bodega'));
});
test('Alquimista: piedra, mitad de daño; etérea, los golpes lo atraviesan pero los proyectiles no', () => {
  const w = new Trip(alq()), e = w.foe('wolf', 20); w.tap('special', 0.2); assert.equal(w.p.kit.skin?.kind, 'piedra'); const hp = w.p.hp; w.p.hurt(20, FIELD, w.g, { attacker: e }); assert.equal(hp - w.p.hp, 10); w.run(5); assert.equal(w.p.kit.skin, null); w.tap('special', 0.3); assert.equal(w.p.kit.skin, null, 'en espera'); w.run(5.2);
  w.hold('special', 0.6); assert.ok(w.p.kit.ethereal); assert.equal(w.p.hurt(20, FIELD, w.g, { attacker: e }), 'ignored'); assert.equal(w.p.power, 1.5); assert.equal(w.p.hurt(5, FIELD, w.g, { projectile: true }), 'hit');
});
test('Alquimista: el frasco inestable lo impulsa y la nube aparta', () => {
  const w = new Trip(alq()); w.tap('jump', 0.12); let top = 0; w.inp.hold('focus'); w.run(STEP); w.inp.tap('attack'); w.run(0.8, () => { top = Math.max(top, w.p.pos.y - FIELD.y); }); w.inp.hold('focus', false); assert.ok(top > 5, `altura ${top.toFixed(1)}`);
  w.run(1); w.put(FIELD); const e = w.foe('patroller', 2.4); w.inp.hold('focus'); w.run(STEP); w.inp.tap('attack'); w.run(0.3); w.inp.hold('focus', false); assert.ok(e.hp < e.maxHp); assert.ok(w.g.zones.some((z) => z.kind === 'vapor'));
});
test('frasco azul: el enemigo encantado pelea de tu lado y no te daña', () => {
  const w = new Trip(alq()), a = w.foe('wolf', 5, 0, false), b = w.foe('orc', 8, 0, false); w.g.charm(a.center, 1); assert.ok(a.charmT > 0); const hp = b.hp; w.run(3); assert.ok(b.hp < hp, 'pega al orco'); assert.equal(w.p.hurt(10, FIELD, w.g, { attacker: a }), 'ignored'); w.run(6); assert.ok(a.charmT <= 0 || a.dead);
});
test('velo de ánimas: solo cede ante la piel etérea', () => {
  const w = new Trip(alq()), v = w.prop('veil', 'cripta'); w.put({ x: v.pos.x - 1.2, y: 1.6, z: v.pos.z }); w.tap('special', 0.4); assert.ok(!v.on, 'de piedra no'); w.run(10); w.hold('special', 0.6); w.run(0.2); assert.ok(v.on); assert.ok(w.s.has('gate:cripta'));
});
test('orco: avisa con el hacha y se puede parar; de lejos lanza rocas', () => {
  const w = new Trip(), e = w.foe('orc', 2, 0, false); let hit = 0, warned = false; for (let i = 0; i < 300 && !hit; i++) { const hp = w.p.hp; w.run(STEP); if (e.state === 'windup') warned = true; if (w.p.hp < hp) hit = hp - w.p.hp; } assert.ok(warned && hit === C.orc.axeDamage, `golpe ${hit}`); e.dead = true;
  w.run(2); w.p.hp = 100; const f = w.foe('orc', 12, 0, false); let rock = false; for (let i = 0; i < 480 && !rock; i++) { f.pos.z = FIELD.z + 12; w.run(STEP); rock = w.g.projectiles.some((p) => p.kind === 'rock'); } assert.ok(rock);
});
test('Caudillo: salta y deja una onda que se esquiva saltando; a media vida llama a los lobos', () => {
  const fight = (jump: boolean) => { const w = new Trip(), e = w.foe('orc', 9, 0, false, true); assert.equal(e.maxHp, C.orcChief.hp); let hurt = -1; for (let i = 0; i < 1500 && hurt < 0; i++) { w.g.projectiles.length = 0; w.p.invulnT = 0; w.p.hp = 100; if (e.state === 'chase') e.pos = { x: FIELD.x, y: e.pos.y, z: FIELD.z + 9 }; const was = e.state; if (jump && was === 'leap' && e.pos.y - FIELD.y < 2.4 && e.vel.y < 0) w.inp.hold('jump'); w.run(STEP); if (was === 'leap' && e.state === 'recover') hurt = 100 - w.p.hp; } return { hurt, w, e }; };
  assert.equal(fight(false).hurt, C.orcChief.leapDamage); const j = fight(true); assert.equal(j.hurt, 0, 'saltar la esquiva'); j.e.hp = j.e.maxHp * 0.4; j.w.run(4); assert.ok(j.w.g.enemies.some((k) => k.type === 'wolf'));
});
test('historia: rastrillo, dos ingredientes, el Alquimista se une y se elige equipo en la mesa', () => {
  const w = new Trip(progress('alch_done', 'q_alquimista', 'ing_seta', 'ing_flor', 'ing_baya')); assert.ok(w.s.quests().some((q) => q.id === 'valle' && !q.done)); w.npc('guardia'); assert.ok(w.prop('portcullis', 'valle').on); assert.ok(w.s.has('gate:valle'));
  for (const id of ['raiz', 'musgo']) { w.put(w.prop('ingredient', id).pos); w.run(0.2); assert.ok(w.s.has('ing_' + id), id); } w.npc('alquimista'); assert.ok(w.s.has('alq_une')); assert.deepEqual(w.s.roster, ['espadachin', 'maga', 'artificiero', 'alquimista']); assert.equal(w.p.team.length, 3); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'alquimista')!));
  const T: CharId[] = ['espadachin', 'alquimista', 'artificiero']; w.put(FIELD); w.s.pickTeam(T); assert.ok(!w.p.team.includes('alquimista'), 'lejos de una mesa no'); w.put(level.tables.find((t) => t.name === 'Valdecuervo')!, 1.4); w.s.pickTeam(T); assert.deepEqual(w.p.team, T); w.tap('char2', 0.7); assert.equal(w.p.who, 'alquimista'); w.s.save();
  const d = readProgress(JSON.stringify(w.saved))!; assert.deepEqual(d.team, T); const g = new Game({ level, enemies: false, progress: d }); assert.deepEqual(g.player.team, T); assert.equal(g.player.who, 'alquimista'); assert.ok(g.props.list.find((p) => p.def.kind === 'portcullis')!.on);
});
test('historia: la campana de Valdecuervo, de la fortaleza al campanario, y el Valle queda en paz', () => {
  const w = new Trip(progress('gate:valle', 'alq_une', 'gate:cripta'), true); C.enemies.frozen = true; const fairies = () => w.g.enemies.filter((e) => e.spawn.unless === 'campana_puesta').length; assert.equal(fairies(), 2); w.npc('elvira'); assert.ok(w.s.has('q_campana'));
  const b = w.prop('relic', 'campana'); C.debug.godMode = true; w.s.flag('arena:cuartel'); w.put(b.pos, 0.4); w.run(0.3).finish(); assert.ok(b.on && w.s.has('campana')); w.npc('elvira'); assert.ok(w.s.has('campana_puesta')); w.run(0.2); assert.equal(fairies(), 0); assert.ok(w.s.has('valle_fin')); assert.ok(w.s.quests().every((q) => q.id !== 'campana' || q.done));
});
test('partidas de la fase 3: siguen valiendo y descubren el Valle aparte', () => {
  const old = JSON.parse(JSON.stringify(progress('amulet_agua', 'fase3'))); delete old.team; delete old.fogs; const d = readProgress(JSON.stringify(old))!; assert.deepEqual([d.team, d.fogs], [[], {}]); const w = new Trip(d); assert.deepEqual(w.p.team, ['espadachin', 'maga', 'artificiero']); w.run(1); assert.ok(w.s.visited('valle')); assert.ok(!d.fog.includes('1') || w.s.visited('brisaclara'));
});
test('mapa sin sitios vacíos: siempre hay algo a menos de 60 m en el Valle', () => {
  const pts = [...level.tables, ...level.props.filter((p) => p.kind !== 'anchor'), ...level.npcs, ...level.arenas].filter(IN_VALLEY); let worst = 0; for (let x = 280; x < 690; x += 12) for (let z = -180; z < 190; z += 12) worst = Math.max(worst, Math.min(...pts.map((p) => Math.hypot(p.x - x, p.z - z)))); assert.ok(worst < 60, `hueco de ${worst.toFixed(0)} m`); assert.ok(VP.castle[0] > 500);
});
test('fiereza del Valle: ven de lejos, se avisan, cargan y atacan de dos en dos; en otras tierras aprietan algo menos', () => {
  // Un lobo te ve a 22 m y levanta a su compañero, que está más lejos y no te ve.
  const w = new Trip(), b = w.foe('wolf', 34, 3, false); w.run(0.4); assert.equal(b.state, 'idle'); const a = w.foe('wolf', 22, 0, false); w.run(0.4); assert.ok(a.wild && a.state !== 'idle' && b.state !== 'idle', `${a.state}, ${b.state}`);
  // El patrullero deja de pasear y viene.
  const q = new Trip(), z = q.foe('patroller', 10, 0, false); q.put(FIELD); q.run(1.2); assert.equal(z.state, 'charge'); assert.ok(Math.hypot(z.pos.x - q.p.pos.x, z.pos.z - q.p.pos.z) < 6);
  // Turnos: tres en el Valle, dos fuera.
  const t = new Trip(), wolves = [0, 1, 2, 3].map((i) => t.foe('wolf', 5, i * 2)); assert.deepEqual(wolves.map((e) => t.g.takeToken(e)), [true, true, true, false]);
  const c = new Trip(); c.put({ x: 6, y: 2, z: -76 }); const calm = [0, 2].map((i) => c.g.spawn({ type: 'wolf', x: 6 + i, z: -80 })); assert.ok(calm.every((e) => e.fierce.haste < C.valleyFierce.haste)); assert.deepEqual(calm.map((e) => c.g.takeToken(e)), [true, true]);
});
test('proyectiles enemigos: llegan antes y caen en el mismo sitio; los tuyos no cambian', () => {
  const land = (speed: number, owner: 'enemy' | 'player') => { const w = new Trip(); w.put(FIELD, -30); C.enemies.shotSpeed = speed; const r = new Projectile({ kind: 'rock', owner, pos: { ...FIELD, y: FIELD.y + 3 }, vel: { x: 0, y: 8, z: 9 }, gravity: 30, radius: 0.3, damage: 1, range: 60 }); w.g.projectiles.push(r); let t = 0; while (!r.dead && t < 4) { w.run(STEP); t += STEP; } return { t, z: r.pos.z - FIELD.z }; };
  const slow = land(1, 'enemy'), fast = land(1.4, 'enemy'), mine = land(1.4, 'player'); assert.ok(Math.abs(fast.z - slow.z) < 0.6, `${slow.z} ${fast.z}`); assert.ok(Math.abs(slow.t / fast.t - 1.4) < 0.12, `${slow.t} ${fast.t}`); assert.ok(Math.abs(mine.t - slow.t) < 0.04);
});
test('turno de ataque: si te vas mientras alguien iba a golpear, los demás siguen atacando', () => {
  const w = new Trip(progress(), false), T = (w.g as unknown as { tokens: Map<unknown, number> }).tokens, far = { x: 0, y: 8, z: -100 }; C.debug.godMode = true; w.put(far); const a = w.g.spawn({ type: 'wolf', x: 2, z: -95 }); let n = 0; while (!T.has(a) && n++ < 900) w.run(STEP); assert.ok(T.has(a), 'el lobo pide turno');
  w.put({ x: 0, y: 2, z: 10 }); w.run(1); const b = w.g.spawn({ type: 'wolf', x: 3, z: 16 }); let bites = 0; for (let i = 0; i < 900; i++) { w.run(STEP); if (b.state === 'bite') bites++; } assert.ok(bites > 0, 'el segundo lobo ataca'); assert.ok(!T.has(a));
});
