// El Gran Teatro de Marionetas: llegar, los tres actos, las cuerdas, sus actores, el Títere Gigante y el Titiritero, que teje.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { dist2, dist3, yawOf, type V3 } from '../src/core/math.ts';
import type { Action } from '../src/core/controls.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { pieces } from '../src/data/castle.ts';
import { ACTS, BOARDS, fromTheater, POSTER, roomAt, STAGEHOUSE as H, T_LIFTS, T_PANELS, TL, toTheater } from '../src/data/theater.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { surface, type EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import type { Enemy } from '../src/sim/enemies/enemy.ts';
import type { JackClown, LaughMask, Marionette, Puppet, ShadowActor } from '../src/sim/enemies/theater.ts';
import type { Puppeteer } from '../src/sim/kits/puppeteer.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), at = fromTheater, GATE: V3 = { x: 778, y: 36, z: 82 }, STAGE = at(0, TL.stage, -11), HALL = at(0, 0, 8);
const start = (id: string, ...f: string[]): Progress => { const p = trialProgress(TRIALS.find((t) => t.id === id)!); for (const k of f) p.flags[k] = true; return p; }, inside = (...f: string[]) => start('teatro', 'entrada', 'gate:teatro', 'teatro_visto', ...f), mine = (...f: string[]) => start('titiritero', ...f);
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = inside(), enemies = false, o: V3 = GATE) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(o); }
  get p() { return this.g.player; } get s() { return this.g.story!; } get k() { return this.p.kits.titiritero as Puppeteer; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.4, o.z + dz, 14)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe<T extends Enemy>(type: EnemyType, dx: number, dz: number, frozen = true, y = 0.1): T { C.enemies.frozen = frozen; const o = this.p.pos, e = this.g.spawn({ type, x: o.x + dx, y: o.y + y, z: o.z + dz }); e.yaw = Math.PI; this.run(0.05); return e as T; }
  finish() { let n = 0; while (this.s.busy && n++ < 2600) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  use(kind: string, id: string, d = 1.3) { const o = this.prop(kind, id), y = o.def.yaw ?? 0; this.put(o.pos, Math.sin(y) * d, Math.cos(y) * d); return this.tap('item', 0.2).finish(); }
  npc(id: string) { const n = level.npcs.find((q) => q.id === id)!; this.put(n, Math.sin(n.yaw) * 1.4, Math.cos(n.yaw) * 1.4); return this.tap('item', 0.2).finish(); }
  lift(id: string) { return this.g.lifts.list.find((l) => l.def.id === id)!; }
  /** Sube a escena y espera a que empiece la sala. */
  act(id: string) { const a = at(-8, TL.stage, -7.2); this.put(a); this.run(0.2); this.put(STAGE); this.run(1.8); assert.equal(this.g.arenas.active?.def.id, id); return this; }
  sweep(max = 14) { for (let n = 0; this.g.arenas.active && n < max * 10; n++) { for (const e of this.g.enemies) if (!e.dead) { e.hp = 1; e.takeDamage(99, { x: 0, z: 0 }, 0, this.g, { source: 'bomba' }); } this.run(0.1); } return this; }
}
const TERR = (o: { x: number; z: number }) => o.x > 740 && Math.abs(o.z) < 200, explore = (d: Progress, open: string[] | 'todo' = []) => { const g = new Game({ level, enemies: false, progress: d }); for (const o of g.props.list) if (GATES.has(o.def.kind) && !o.on && TERR(o.def) && (open === 'todo' || open.includes(o.def.id))) g.props.open(o, g); return new Explorer(g, (x, z) => x > 724 && x < 1160 && Math.abs(z) < 210).run(GATE); };
const HIGH = new Set(['spot', 'rope', 'trapdoor']);

test('avenida y teatro: con todo abierto se llega a cada cosa; nadie sube a las cumbres ni cae fuera', () => {
  const ex = explore(mine(), 'todo'), bad: string[] = []; for (const p of level.props) if (TERR(p) && !HIGH.has(p.kind) && !p.id.startsWith('garra-') && !ex.near(p, 2.6)) bad.push(`${p.kind} ${p.id}`); for (const t of [...level.tables, ...level.npcs]) if (TERR(t) && !ex.near(t, 2.6)) bad.push(t.name); for (const s of level.spawns) if (TERR(s) && s.type !== 'mascara' && !ex.near({ x: s.x, y: s.y ?? level.height(s.x, s.z), z: s.z }, 2.6)) bad.push(`${s.type} ${s.x.toFixed(0)},${s.z.toFixed(0)}`); assert.deepEqual(bad, []);
  for (const s of ex.reached) { assert.ok(s.x < 955 && Math.abs(s.z) < 186, `${s.x}, ${s.z}`); assert.ok(roomAt(s) || s.y < 56, `cumbre ${s.x.toFixed(0)}, ${s.z.toFixed(0)}`); } assert.ok(surface(level, 700, 0) < -90);
});
test('el teatro se abre por partes, y cada parte solo tras la anterior', () => {
  const rooms = (d: Progress, open: string[] = []) => [...new Set([...explore(d, open).reached].map((s) => roomAt(s)).filter(Boolean))].sort().join(); assert.equal(rooms(start('teatro')), ''); const first = rooms(inside()); assert.ok(first.includes('escenario') && !first.includes('sotano'), first); const f = explore(inside()); assert.ok(!f.near(level.props.find((p) => p.kind === 'tramoya' && p.id === 'mar')!, 2.6), 'los camerinos, tras el primer acto');
  const c = explore(inside('arena:acto1', 'gate:bastidores')); for (const id of ['mar'] as const) assert.ok(c.near(level.props.find((p) => p.kind === 'tramoya' && p.id === id)!, 2.6)); assert.ok(!c.near(level.props.find((p) => p.kind === 'tramoya' && p.id === 'luna')!, 2.6));
  const l = explore(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar', 'arena:acto2', 'gate:escotillon')); assert.ok(l.near(level.props.find((p) => p.kind === 'tramoya' && p.id === 'luna')!, 2.6)); const r = new Trip(inside()); r.use('tramoya', 'final'); assert.ok(!r.s.has('tramoya:final'), 'la última cuerda espera su turno');
  const t = explore(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar', 'arena:acto2', 'tramoya:luna', 'gate:utileria', 'arena:acto3', 'gate:telares')); assert.ok(t.near(level.props.find((p) => p.kind === 'tramoya' && p.id === 'final')!, 2.6));
  const s = explore(mine(), []); for (const id of ['taller-titere', 'foso-teatro', 'desague-teatro', 'vault-atrezo', 'vault-candilejas', 'vault-bambalina']) assert.ok(!s.near(level.props.find((p) => p.kind === 'chest' && p.id === id)!, id.startsWith('vault') ? 1.4 : 2.6, id.startsWith('vault') ? 1 : 2.4), id);
});
test('planos: muros sin rendijas y sitio para saltar sobre cada pieza que se pisa', () => {
  assert.ok(T_PANELS.reduce((n, p) => n + pieces(p).length, 0) > 60); const g = new Game({ level, enemies: false, progress: start('teatro') }); for (const [n, o] of [['vestíbulo', at(0, 3, 24)], ['patio', at(0, 6, 6)], ['escenario', at(0, 5, -16)], ['bastidores', at(-22, 3, -4)], ['camerinos', at(-22, 9, -4)], ['ensayo', at(22, 4, 5)], ['taller', at(22, 4, -16)], ['sótano', at(2, -6, 0)], ['telares', at(3, 15, -16)]] as const) for (let i = 0; i < 40; i++) for (const e of [-0.9, -0.4, -0.1, 0.2, 0.6, 1.1]) { const a = i * Math.PI / 20, h = g.physics.cast(o, Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), 60); assert.ok(h, `${n}: se ve fuera hacia ${a.toFixed(2)}, ${e}`); }
  for (const l of T_LIFTS) { if (l.kind === 'tiovivo' || l.kind === 'noria' || l.set) continue; const h = g.physics.cast({ x: l.x, y: l.y + 0.9, z: l.z }, 0, 1, 0, 9); assert.ok(!h || h.dist + 0.9 > 5.4, `${l.id}: ${h?.dist.toFixed(1)} m`); }
});
test('historia: el Conde da su abono, Pizpireta las entradas, y el patio se vuelve a mirar', () => {
  const d = start('relojero'); const w = new Trip(d); assert.equal(w.prop('stagedoor', 'cochera').on, false); w.npc('conde'); assert.ok(w.s.has('abono') && w.s.has('gate:cochera') && w.prop('stagedoor', 'cochera').on); assert.equal(w.s.quests().find((q) => q.id === 'abono')!.done, false);
  w.npc('pizpireta'); assert.ok(w.s.has('entrada') && w.prop('stagedoor', 'teatro').on); assert.ok(w.s.quests().find((q) => q.id === 'abono')!.done); assert.equal(w.s.veil, 0); w.put(HALL); w.run(0.3); assert.ok(w.s.busy); w.finish(); assert.ok(w.s.has('teatro_visto') && w.s.has('acto1_listo')); assert.equal(w.s.scenery, 'bosque'); assert.equal(w.s.veil, 1); assert.match(w.s.quests().find((q) => q.id === 'funcion')!.text!, /Acto I/);
});
test('la función: tres actos, tres cuerdas, decorados que suben y bajan, el Títere Gigante y el Titiritero', () => {
  const w = new Trip(inside()); C.debug.godMode = true; const seen: string[] = []; for (const [i, a] of ACTS.entries()) {
    w.put(at(-8, 0, 0)); w.run(2.8); assert.equal(w.s.scenery, a.set); for (const l of w.g.lifts.list) if (l.def.set) assert.equal(l.down, l.def.set === a.set ? 1 : 0, l.def.id); w.act(a.id).sweep(); w.run(0.4).finish(); assert.ok(w.s.has('arena:' + a.id) && w.s.has('gate:' + a.opens), a.id); assert.ok(w.prop('stagedoor', a.opens).on); seen.push(a.opens); if (i === 2) break; const r = i === 0 ? 'mar' : 'luna'; w.use('tramoya', r); assert.ok(w.s.has('tramoya:' + r)); if (r === 'luna') { assert.ok(!w.prop('stagedoor', 'escotillon').on, 'el escotillón vuelve a cerrarse'); assert.ok(w.prop('stagedoor', 'utileria').on); }
  }
  w.put(at(0, 0, 4)); w.run(2); assert.equal(w.s.scenery, null); w.use('tramoya', 'final'); assert.ok(w.s.has('titere_listo')); w.put(STAGE); w.run(2); assert.equal(w.g.arenas.active?.def.id, 'titere'); const e = w.g.enemies.find((x) => x.type === 'titere') as Puppet; assert.ok(e?.boss); assert.ok(e.asleep, 'baja colgando, sin vida'); for (let i = 0; i < 60 && (e.state !== 'chase' || w.s.busy); i++) w.run(0.2); assert.ok(!e.asleep && w.s.has('titere_visto') && !w.s.busy); e.takeDamage(99999, { x: 0, z: 0 }, 0, w.g, { source: 'bomba' }); assert.equal(e.state, 'ending', 'cae hilo a hilo'); w.run(5.4).finish(); assert.ok(w.s.has('titiritero_une') && w.s.roster.includes('titiritero')); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'titiritero')!)); assert.equal(w.s.quests().find((q) => q.id === 'funcion')!.done, true); assert.equal(seen.join(), 'bastidores,escotillon,telares');
  const b = new Trip(readProgress(JSON.stringify(w.s.data))!); assert.ok(b.s.scenery === null && b.lift('noria0').t >= 0 && !b.g.arenas.active);
});
test('a mitad de función también se puede guardar y volver', () => {
  const b = new Trip(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar', 'arena:acto2', 'gate:escotillon')); assert.ok(b.prop('stagedoor', 'escotillon').on); assert.equal(b.s.scenery, null); b.put(at(0, 0, 6)); b.p.pos = { ...at(0, TL.stage + 0.5, -17) }; b.run(2); assert.equal(roomAt(b.p.pos), 'sotano');
  const m = new Trip(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar')); assert.equal(m.lift('barco').down, 1); m.put(at(0, 0, 4)); m.run(0.2); assert.ok(m.s.has('acto2_listo'));
});
test('perder un acto: la sala se reinicia y vuelve a esperar al otro lado del escenario', () => {
  const w = new Trip(inside()); w.act('acto1'); w.g.arenas.active!.reset(w.g); w.run(0.2); assert.ok(!w.s.has('acto1_listo')); w.put(at(0, 0, 6)); w.run(0.2); assert.ok(w.s.has('acto1_listo'));
});
test('cinco trozos de cartel: se recogen, y Pizpireta los paga', () => {
  const w = new Trip(inside()); for (const id of Object.keys(POSTER)) { const o = w.prop('cartel', id); w.put(o.pos, 0.6, 0.6); w.tap('item', 0.2).finish(); assert.ok(o.on, id); } assert.match(w.s.quests().find((q) => q.id === 'cartel')!.text!, /Pizpireta/); const c = w.s.data.coins; w.npc('pizpireta'); assert.ok(w.s.has('cartel_fin') && w.s.data.coins > c);
});
test('la palanca pone en marcha el tiovivo, y quien va encima gira con él', () => {
  const w = new Trip(start('teatro')); w.use('tramoya', 'feria'); assert.ok(w.s.has('feria_viva')); const l = w.lift('tiovivo'); w.p.pos = { x: l.pos.x + 3, y: l.pos.y + 0.05, z: l.pos.z }; w.p.vel = { x: 0, y: 0, z: 0 }; w.run(0.2); const x0 = w.p.pos.x; w.run(2); assert.ok(Math.abs(w.p.pos.x - x0) > 0.4 && Math.abs(w.p.pos.y - l.pos.y) < 0.3);
});
test('noria y contrapesos: llevan a quien va encima sin tirarlo ni aplastarlo', () => {
  const w = new Trip(mine()); C.debug.godMode = true; const l = w.lift('noria1'); w.p.pos = { ...l.pos, y: l.pos.y + 0.05 }; w.p.vel = { x: 0, y: 0, z: 0 }; let lo = 99, hi = -99, off = 0; w.run(15, () => { const y = w.p.pos.y - H.y; lo = Math.min(lo, y); hi = Math.max(hi, y); off = Math.max(off, dist2(w.p.pos, l.pos)); }); assert.ok(hi - lo > 6, `sube ${(hi - lo).toFixed(1)}`); assert.ok(off < 1.6, `se aparta ${off.toFixed(1)}`);
});
test('trampillas, focos y cuerdas', () => {
  const w = new Trip(inside('gate:bastidores', 'arena:acto1')), o = w.prop('trapdoor', 'camerino0'); w.p.pos = { ...o.pos, y: o.pos.y + 0.05 }; w.p.vel = { x: 0, y: 0, z: 0 }; w.run(8); assert.ok(w.p.pos.y - H.y < 1, 'cae a bastidores'); assert.ok(w.ev.includes('trap:aviso') && w.ev.includes('trap:abre'));
  const f = new Trip(inside('gate:bastidores', 'arena:acto1')), s = f.prop('spot', 'foco1'); f.put({ x: s.pos.x, y: H.y + 6, z: s.pos.z }); const hp = f.p.hp; f.run(2); assert.ok(f.p.hp < hp, 'le cae el foco'); const g = new Trip(inside('gate:bastidores', 'arena:acto1')); g.put({ x: s.pos.x, y: H.y + 6, z: s.pos.z }); const h2 = g.p.hp; g.put({ x: s.pos.x + 3, y: H.y + 6, z: s.pos.z }); g.run(2); assert.equal(g.p.hp, h2, 'apartándose, no');
});

// --- La compañía ---
test('marioneta: avanza a tirones, da un latigazo que se puede parar y se queda colgando', () => {
  const w = new Trip(inside()); C.debug.godMode = true; w.put(at(6, 0, -1.6)); const e = w.foe<Marionette>('marioneta', 0, 5, false), seen = new Set<string>(); w.run(14, () => seen.add(e.state)); for (const s of ['jerk', 'windup', 'axe', 'limp']) assert.ok(seen.has(s), `${s} en ${[...seen]}`);
  let ok = false; const v = new Trip(inside()); v.put(at(6, 0, -1.6)); const f = v.foe<Marionette>('marioneta', 0, 2, false); v.run(9, () => { if (!ok && f.parryT > 0 && f.parryT < 0.2 && f.state === 'windup' && dist2(f.pos, v.p.pos) < 2.6) { v.p.yaw = yawOf(f.pos.x - v.p.pos.x, f.pos.z - v.p.pos.z); v.inp.tap('attack'); } ok ||= v.ev.includes('parry'); }); assert.ok(ok, 'se puede parar');
});
test('actor sombra: repite el golpe, el dash y el salto medio segundo después', () => {
  const w = new Trip(inside()); C.debug.godMode = true; w.p.amulets.clear(); w.put(STAGE); const e = w.foe<ShadowActor>('sombra', 0, 3, false); w.run(0.6); const acts = new Set<string>(), look = () => { if (e.act) acts.add(e.act.kind); }; w.tap('attack', 0.1); assert.equal(e.act, null, 'aún no'); w.run(1.2, look); w.tap('jump', 1.6); w.run(0.1, look); w.inp.tap('jump'); w.run(1.7, look); w.inp.tap('dash'); w.run(1.4, look); for (const k of ['tajo', 'salto', 'embestida']) assert.ok(acts.has(k), `${k} en ${[...acts]}`);
});
test('máscara: esquiva cuatro de cada diez, pero no mientras se ríe ni ante una explosión', () => {
  const w = new Trip(inside()); C.mascara.dodge = 1; w.put(STAGE); const e = w.foe<LaughMask>('mascara', 0, 4, true, 1); e.state = 'chase'; const hp = e.hp; e.takeDamage(5, { x: 0, z: 1 }, 0, w.g, { source: 'sword' }); assert.equal(e.hp, hp); w.run(1); e.takeDamage(5, { x: 0, z: 1 }, 0, w.g, { source: 'bomba' }); assert.ok(e.hp < hp); const h2 = e.hp; e.state = 'windup'; e.takeDamage(5, { x: 0, z: 1 }, 0, w.g, { source: 'sword' }); assert.ok(e.hp < h2);
  const v = new Trip(inside()); C.debug.godMode = true; v.put(STAGE); v.foe<LaughMask>('mascara', 0, 6, false, 2); let sonic = false; v.run(6, () => { sonic ||= v.g.projectiles.some((q) => q.kind === 'sonic' && q.owner === 'enemy'); }); assert.ok(sonic);
});
test('payaso: parece un regalo, pega a quien se acerca y después queda abierto', () => {
  const w = new Trip(inside()); w.put(STAGE); const e = w.foe<JackClown>('payaso', 0, 7, false); w.run(1); assert.ok(e.concealed); const hp = w.p.hp; w.put(e.pos, 0, -2.4); let low = hp; const seen = new Set<string>(); w.run(2, () => { seen.add(e.state); low = Math.min(low, w.p.hp); }); assert.ok(low < hp && seen.has('axe') && seen.has('recover'), [...seen].join());
});
const final = () => { const w = new Trip(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar', 'arena:acto2', 'tramoya:luna', 'gate:utileria', 'arena:acto3', 'gate:telares', 'tramoya:final')); w.put(at(0, 0, 4)); w.run(0.2); w.put(STAGE); w.run(1.8); const e = w.g.enemies.find((x) => x.type === 'titere') as Puppet; assert.ok(e, 'sale'); for (let i = 0; i < 60 && (e.state !== 'chase' || w.s.busy); i++) w.run(0.2); assert.ok(!w.s.busy && !e.asleep); return { w, e }; };
test('el Títere Gigante: pelea entera con todos sus ataques, siempre sobre las tablas, y pierde la cabeza', () => {
  const { w, e } = final(); C.debug.godMode = true; const seen = new Set<string>(), m = at(BOARDS.x, BOARDS.y, BOARDS.z); let far = 0, i = 0, sacks = 0, heads = 0; w.run(110, () => { i++; seen.add(e.state); far = Math.max(far, dist2(e.pos, m)); sacks = Math.max(sacks, e.sacks.length); if (e.head) heads++; if (w.p.captured) w.p.captured.n = 99; if (i >= 3000 && !e.headless) e.takeDamage(Math.max(1, e.hp - e.maxHp * 0.5), { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); if (i % 80 === 0) { const a = i * 0.017, r = i % 160 ? 4 : 7.4; w.p.pos = { x: m.x + Math.sin(a) * r, y: m.y + 0.05, z: m.z + Math.cos(a) * r }; w.p.vel = { x: 0, y: 0, z: 0 }; } });
  for (const s of ['windup', 'axe', 'pounce', 'spin', 'headWarn', 'threads', 'hang', 'drop', 'landed', 'down']) assert.ok(seen.has(s), `${s} en ${[...seen].join()}`); assert.ok(far < BOARDS.r, far.toFixed(1)); assert.ok(e.headless && e.cut >= 2 && sacks > 0 && heads > 30);
});
test('el Títere Gigante: cuelga sin vida hasta que te acercas o le pegas, no habla, y la cabeza perdida se queda mirando', () => {
  const w = new Trip(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar', 'arena:acto2', 'tramoya:luna', 'gate:utileria', 'arena:acto3', 'gate:telares', 'tramoya:final', 'titere_visto')); w.put(at(0, 0, 4)); w.run(0.2); w.put(STAGE); w.run(1.6); const e = w.g.enemies.find((x) => x.type === 'titere') as Puppet, hp = e.hp; assert.ok(e.state === 'lower' && e.pos.y > BOARDS.y + 28); for (let i = 0; i < 20 && e.state === 'lower'; i++) w.run(0.2); assert.equal(e.state, 'wait'); assert.equal(e.gloom, 1);
  e.takeDamage(50, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); assert.ok(e.state === 'wake' && e.hp === hp, 'el golpe solo lo despierta'); w.run(3.2); assert.equal(e.state, 'chase'); e.takeDamage(e.maxHp * 0.5 / w.p.power, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); assert.ok(e.headless && e.stray && !e.speech); C.debug.godMode = true; w.run(3); assert.ok(e.stray!.rest && dist2(e.stray!.pos, at(BOARDS.x, 0, BOARDS.z)) < BOARDS.r && Math.abs(e.stray!.pos.y - 28 - BOARDS.y - 0.6) < 0.2);
});
const near = (w: Trip, e: Puppet, d = 2.6) => { e.yaw = 0; w.p.pos = { x: e.pos.x, y: e.pos.y + 0.05, z: e.pos.z + d }; w.p.vel = { x: 0, y: 0, z: 0 }; w.p.yaw = Math.PI; w.p.faceYaw = Math.PI; }, blow = (e: Puppet, w: Trip, n: number, melee = true) => e.takeDamage(n, { x: 0, z: 0 }, 0, w.g, { source: melee ? 'sword' : 'bolt', melee });
test('el Títere Gigante: a la tercera parada se le rompe la postura, y entonces duele más', () => {
  const { w, e } = final(); for (let i = 1; i <= C.titere.poise; i++) { e.state = 'recoil'; e.timer = 9; w.run(0.6); near(w, e); w.g.hitstop = 0; e.state = 'windup'; e.arm = 0; e.timer = 0.15; w.run(0.05); assert.ok(e.parryT > 0, 'la garra brilla justo antes del golpe'); const hp = w.p.hp; w.tap('attack', 0.12); assert.equal(e.state, i < C.titere.poise ? 'recoil' : 'stagger', `parada ${i}`); assert.equal(w.p.hp, hp); assert.equal(e.broken, i % C.titere.poise); } assert.ok(e.open); { const q = final(); near(q.w, q.e, 5); q.e.state = 'windup'; q.e.parryT = 0.2; blow(q.e, q.w, 9, false); assert.equal(q.e.state, 'recoil', 'un disparo a la garra encendida también para'); } const was = e.hp; blow(e, w, 10); assert.equal(was - e.hp, Math.round(Math.round(10 * C.titere.openMult) * w.p.power));
});
test('el Títere Gigante también para: de frente contraataca, los disparos vuelven, y por la espalda o con fuerza se le rompe la guardia', () => {
  const guard = () => { const { w, e } = final(); near(w, e); e.state = 'guard'; e.timer = 1; return { w, e, hp: e.hp }; }; const a = guard(); blow(a.e, a.w, 12); assert.ok(a.e.hp === a.hp && a.e.state === 'windup' && a.e.arm === 2, 'contraataca'); const h = a.w.p.hp; a.w.p.vel.z = 0; let low = h; a.w.run(0.8, () => { low = Math.min(low, a.w.p.hp); }); assert.ok(low < h, 'y duele');
  const b = guard(); blow(b.e, b.w, 12, false); assert.ok(b.e.hp === b.hp && b.w.g.projectiles.some((q) => q.owner === 'enemy'), 'el disparo vuelve'); const c = guard(); blow(c.e, c.w, C.titere.guardBreak + 1); assert.ok(c.e.hp < c.hp && c.e.state === 'stagger', 'golpe fuerte'); const d = guard(); d.w.p.pos.z = d.e.pos.z - 2.6; blow(d.e, d.w, 12); assert.ok(d.e.hp < d.hp && d.e.state === 'stagger', 'por la espalda');
  const m = final(); near(m.w, m.e); m.e.state = 'chase'; for (let i = 0; i < 9 && !m.e.guarding; i++) { blow(m.e, m.w, 4); m.w.run(0.05); if (m.e.state !== 'guard') { m.e.state = 'chase'; (m.e as unknown as { cd: number }).cd = 1; } } assert.ok(m.e.guarding, 'si lo aporreas, cruza las garras');
});
test('el Títere Gigante: la cabeza lanzada se devuelve de un golpe, y el molinete se salta', () => {
  const { w, e } = final(); near(w, e, 7); e.state = 'headWarn'; e.timer = 0.02; w.run(0.05); assert.ok(e.head); const hp = e.hp, me = w.p.hp; for (let i = 0; i < 60 && e.head && !e.head.bat; i++) { if (Math.hypot(e.head.pos.x - w.p.pos.x, e.head.pos.z - w.p.pos.z) < 3.4) w.tap('attack', 0.02); else w.run(0.02); } assert.ok(e.head?.bat, 'devuelta'); w.run(1.2); assert.ok(e.hp < hp && w.p.hp === me);
  const spin = (y: number) => { const q = final(); near(q.w, q.e, 3); const h = q.w.p.hp; q.e.state = 'spin'; q.e.timer = 0.3; q.w.p.pos.y += y; q.w.p.vel.y = y ? 8 : 0; let low = h; q.w.run(0.25, () => { low = Math.min(low, q.w.p.hp); }); return h - low; }; assert.ok(spin(0) > 0); assert.equal(spin(1.6), 0);
});
test('atrapado por los hilos: machacando atacar se sale; sin hacer nada, bocado', () => {
  const grab = () => { const { w, e } = final(); w.p.pos = { x: e.pos.x - 6, y: e.pos.y + 0.05, z: e.pos.z }; w.p.captured = { by: e, n: 0, need: C.titere.struggle }; e.state = 'reel'; e.timer = 6; return { w, e }; }; const a = grab(), hp = a.w.p.hp; for (let i = 0; i < 14 && a.w.p.captured; i++) a.w.tap('attack', 0.1); assert.ok(!a.w.p.captured && a.e.state === 'stagger'); assert.equal(a.w.p.hp, hp); const b = grab(), h2 = b.w.p.hp; let low = h2; b.w.run(5, () => { low = Math.min(low, b.w.p.hp); }); assert.ok(!b.w.p.captured && h2 - low >= C.titere.chomp - 1, `${h2 - low}`);
});

// --- El Titiritero ---
test('Titiritero: cada golpe ata un hilo, hasta tres; frenan, beben y curan solo hasta tres cuartos', () => {
  const w = new Trip(mine(), false, STAGE); assert.equal(w.p.who, 'titiritero'); const e = w.foe<Marionette>('marioneta', 0, 3); e.hp = e.maxHp = 9999; w.p.yaw = 0; for (let i = 1; i <= 4; i++) { w.tap('attack', 0.36); assert.equal(e.silk?.n, Math.min(3, i), `golpe ${i}`); } w.p.hp = 10; const hp = e.hp; w.run(3.1); assert.ok(e.hp < hp && w.p.hp > 15, `bebe: ${w.p.hp}`); w.p.hp = w.p.maxHp * 0.9; w.tap('attack', 0.4); const h2 = w.p.hp; w.run(2.2); assert.ok(w.p.hp <= h2 + 0.01); w.run(8); assert.equal(e.silk, null, 'caducan'); assert.equal(w.k.tied.size, 0);
  const x = w.foe<Marionette>('marioneta', 0, 3); w.tap('attack', 0.3); assert.ok(x.silk); w.p.pos.x += 40; w.run(0.2); assert.equal(x.silk, null, 'de lejos se rompen');
  // El amuleto de los hilos ata dos por golpe
  w.put(STAGE); w.p.amulets.add('hilos'); const y = w.foe<Marionette>('marioneta', 0, 3); y.hp = 999; w.p.yaw = 0; w.tap('attack', 0.3); assert.equal(y.silk?.n, 2);
});
test('capullo: quien cae con tres hilos se envuelve; se pisa, para disparos, alimenta y revienta atando a los demás', () => {
  const make = () => { const w = new Trip(mine('titi_come'), false, STAGE), e = w.foe<Marionette>('marioneta', 0, 3); w.k.tie(e, w.g, 3); e.takeDamage(9999, { x: 0, z: 0 }, 0, w.g, { source: 'seda' }); w.run(0.5); assert.equal(w.k.cocoons.length, 1); const c = w.k.cocoons[0]; assert.equal(c.state, 'quieto'); return { w, c }; };
  const a = make(); a.w.p.hp = 20; a.w.put(a.c.pos, 0, -1.5); a.w.tap('item', 0.3); assert.equal(a.c.state, 'seco'); assert.equal(Math.round(a.w.p.hp), 32); a.w.run(1); assert.equal(a.w.k.cocoons.length, 0);
  const b = make(); b.w.run(0.2); b.w.p.pos = { ...b.c.pos, y: b.c.pos.y + b.c.h + 0.6 }; b.w.p.vel = { x: 0, y: 0, z: 0 }; b.w.run(0.6); assert.ok(b.w.p.onGround && b.w.p.pos.y > b.c.pos.y + b.c.h * 0.8, 'se sube'); const q = new Projectile({ kind: 'spark', owner: 'enemy', pos: { x: b.c.pos.x + 2, y: b.c.pos.y + 0.6, z: b.c.pos.z }, vel: { x: -12, y: 0, z: 0 }, radius: 0.2, damage: 1, range: 30 }); b.w.g.projectiles.push(q); b.w.run(0.4); assert.ok(q.dead);
  const d = make(), f = d.w.foe<Marionette>('marioneta', 1.8, 3.4); f.hp = 999; d.w.put(d.c.pos, 0, -2); d.w.p.yaw = 0; C.puppeteer.reach = 2.6; d.w.g.setLock(null); d.w.tap('attack', 0.3); assert.equal(d.c.state, 'roto'); assert.ok((f.silk?.n ?? 0) >= 2); d.w.run(9); assert.equal(d.w.k.cocoons.length, 0);
});
test('tirón y corte: arrastra a los atados, tambalea a los pesados, no mueve al jefe, y cortar mata y envuelve', () => {
  const w = new Trip(mine(), false, STAGE), e = w.foe<Marionette>('marioneta', 0, 7), big = w.g.spawn({ type: 'marioneta', ...at(6, TL.stage, -14), elite: true }); big.scale = 1.5; w.tap('special', 0.2); assert.equal(w.k.pullCd, 0, 'sin hilos no gasta'); w.k.tie(e, w.g, 1); w.k.tie(big, w.g, 1); const d0 = dist2(e.pos, w.p.pos), b0 = { ...big.pos }; w.tap('special', 0.7); assert.ok(dist2(e.pos, w.p.pos) < d0 - 3, `${d0.toFixed(1)} → ${dist2(e.pos, w.p.pos).toFixed(1)}`); assert.ok(dist3(big.pos, b0) < 0.6 && w.k.pullCd > 0);
  w.k.tie(e, w.g, 3); e.hp = 10; const bh = big.hp; w.hold('special', 0.5); assert.ok(e.dead && big.hp < bh); assert.equal(w.k.tied.size, 0); assert.equal(w.k.cocoons.length, 1); assert.ok(w.k.cutCd > 0);
});
test('telar pega y ata; el ancla rebota en el suelo, en enemigos y en pinchos; las telarañas no lo enredan y planea', () => {
  const w = new Trip(mine(), false, STAGE); const e = w.foe<Marionette>('marioneta', 0, 3); e.hp = 9999; w.hold('attack', 1.05); w.run(0.2); assert.equal(w.k.looms.length, 1); assert.ok(e.stuckT > 0); w.run(1.6); assert.ok((e.silk?.n ?? 0) >= 2); w.run(2); assert.equal(w.k.looms.length, 0);
  const a = new Trip(mine(), false, STAGE); a.tap('jump', 0.32); a.inp.hold('focus'); a.tap('attack', 0.05); let up = 0; a.run(0.3, () => { up = Math.max(up, a.p.vel.y); }); a.inp.hold('focus', false); assert.ok(up > 14, `rebota a ${up.toFixed(1)}`);
  const v = new Trip(mine(), false, STAGE); v.g.projectiles.push(new Projectile({ kind: 'web', owner: 'enemy', pos: { ...v.p.center, x: v.p.center.x + 2 }, vel: { x: -14, y: 0, z: 0 }, radius: 0.4, damage: 0, range: 20 })); v.run(0.4); assert.equal(v.p.webT, 0); assert.ok(v.k.glides);
});
test('hilos tendidos: al esprintar a tope deja seda que corta y ata a quien la cruza', () => {
  const w = new Trip(mine(), false, { x: 832, y: level.height(832, 66), z: 66 }); w.p.amulets.clear(); w.cam = 1.9; w.inp.stick = { x: 0, y: 1 }; w.tap('dash', 0.9); assert.ok(w.p.sprinting); w.tap('dash', 0.7); assert.ok(w.k.strands.length > 3, `${w.k.strands.length}`); const s = w.k.strands[w.k.strands.length - 1], e = w.g.spawn({ type: 'marioneta', x: (s.a.x + s.b.x) / 2, y: s.a.y - 0.7, z: (s.a.z + s.b.z) / 2 }); C.enemies.frozen = true; const hp = e.hp; w.run(0.2); assert.ok(e.hp < hp && e.silk); w.inp.stick = { x: 0, y: 0 }; w.run(2.4); assert.equal(w.k.strands.length, 0);
});
test('el cerrojo del taller: un tirón de seda por la rendija lo descorre; nadie más puede', () => {
  const w = new Trip(mine()), o = w.prop('cerrojo', 'taller-titere'); w.put(o.pos, -2, 0); if (roomAt(w.p.pos) !== 'ensayo') w.put(o.pos, 2, 0); w.tap('special', 0.3); assert.ok(o.on && w.s.has('gate:taller-titere')); const ex = explore(mine('gate:taller-titere')); assert.ok(ex.near(level.props.find((p) => p.kind === 'chest' && p.id === 'taller-titere')!, 2.6));
});
test('la primera comida la comenta la Maga, y solo una vez', () => {
  const w = new Trip(mine(), false, STAGE), feast = () => { const e = w.foe<Marionette>('marioneta', 0, 2.6); w.k.tie(e, w.g, 3); e.takeDamage(9999, { x: 0, z: 0 }, 0, w.g, { source: 'seda' }); w.run(0.5); const c = w.k.cocoons[w.k.cocoons.length - 1]; w.put(c.pos, 0, -1.5); w.tap('item', 0.2); }; feast(); assert.ok(w.s.busy && w.s.has('titi_come')); w.finish(); w.run(1); feast(); assert.ok(!w.s.busy);
});
void toTheater;

// --- Lo que salió al jugarlo seguido ---
test('la obertura empieza aunque te persigan desde el vestíbulo, y los perseguidores vuelven a su sitio', () => {
  const w = new Trip(start('teatro', 'entrada', 'gate:teatro')); w.put(at(0, 0, 21)); const e = w.foe('mascara', 0, 2, false, 2); e.onHurt(w.g); w.run(0.3); assert.ok(w.g.inDanger()); w.p.pos = HALL; w.run(0.4); assert.ok(w.s.busy, 'empieza la escena'); assert.ok(e.state === 'idle' && dist2(e.pos, e.home) < 0.6); w.finish(); assert.ok(w.s.has('acto1_listo'));
});
test('en un acto nadie se queda sin rival: las máscaras vuelan bajo y dentro, los payasos salen de su caja y todos saltan las olas', () => {
  const w = new Trip(inside('arena:acto1', 'gate:bastidores', 'tramoya:mar')); C.debug.godMode = true; w.put(at(-8, 0, 0)); w.run(2.8); w.act('acto2'); for (const e of w.g.enemies) e.dead = e.lost = true; const A = w.g.arenas.active!.def, add = (type: EnemyType, x: number, z: number, y = 0.05) => { const o = at(x, TL.stage + y, z), e = w.g.spawn({ type, ...o, arena: A.id }); e.onHurt(w.g); return e; };
  w.put(at(0, TL.stage, -11)); const m = add('mascara', 2, -20, 4), c = w.g.spawn({ type: 'payaso', ...at(-6, TL.stage + 0.05, -24), arena: A.id }) as JackClown; let high = 0, out = 0; w.run(6, () => { high = Math.max(high, m.pos.y - w.p.pos.y); out = Math.max(out, dist2(m.pos, A)); }); assert.ok(out < A.r, `máscara a ${out.toFixed(1)} m`); w.run(3, () => { high = m.pos.y - w.p.pos.y; assert.ok(high < 3.4); }); assert.notEqual(c.state, 'hidden'); m.dead = c.dead = m.lost = c.lost = true;
  for (const t of ['sombra', 'marioneta'] as const) { w.put(at(0, TL.stage, -12.4)); const e = add(t, 0, -17.6); let near = 99; w.run(12, () => { near = Math.min(near, dist2(e.pos, w.p.pos)); }); assert.ok(near < 3, `${t} se queda a ${near.toFixed(1)} m`); e.dead = e.lost = true; }
});
test('el decorado que se recoge no se lleva a nadie al telar', () => {
  const w = new Trip(inside()); w.put(at(-8, 0, 0)); w.run(2.8); const l = w.lift('arbol0'); w.p.pos = { x: l.pos.x, y: l.pos.y + 0.05, z: l.pos.z }; w.p.vel = { x: 0, y: 0, z: 0 }; w.run(0.2); assert.ok(w.p.onGround && w.p.pos.y > 28 + 6); w.s.data.flags['arena:acto1'] = true; let top = 0; w.run(2.5, () => { top = Math.max(top, w.p.pos.y); }); assert.ok(top < l.def.y + 0.6 && w.p.pos.y < 28 + TL.stage + 0.3, `${(top - 28).toFixed(1)} m`);
});
test('caer contra el Títere Gigante: la sala se recoge, no queda nada suelto y se puede volver a intentar', () => {
  const { w, e } = final(); e.state = 'reel'; e.timer = 6; w.p.captured = { by: e, n: 0, need: 99 }; e.sacks.push({ x: 0, y: 0, z: 0, t: 0, T: 9, hit: false }); for (const c of w.p.team) w.p.ko.add(c); w.p.dead = true; w.p.captured = null; w.run(0.5); assert.ok(!w.g.arenas.active && !w.g.enemies.some((q) => q.type === 'titere')); w.p.respawn(w.g); w.run(0.5); assert.ok(!w.p.dead && !w.p.captured); w.put(at(0, 0, 4)); w.run(0.3); assert.ok(w.s.has('titere_listo'), 'vuelve a esperar'); w.put(STAGE); w.run(2); assert.equal(w.g.enemies.filter((q) => q.type === 'titere').length, 1);
});
