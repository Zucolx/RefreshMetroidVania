// El castillo del vampiro: recorrerlo entero, los siete relojes, sus enemigos, el Conde y el Relojero en el equipo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import { dist2, dist3, yawOf, type V3 } from '../src/core/math.ts';
import type { Action } from '../src/core/controls.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { CLOCKS, fromKeep, KEEP, LIFTS, LV, PANELS, pieces, RING, toKeep, wingAt } from '../src/data/castle.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { readProgress, type Progress } from '../src/sim/progress.ts';
import type { Armor, Bat, Conde, Ghost } from '../src/sim/enemies/castle.ts';
import type { Clockmaker } from '../src/sim/kits/clockmaker.ts';
import { Projectile } from '../src/sim/projectile.ts';
import { Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), GATE: V3 = { x: 531, y: 36, z: 81 }, at = fromKeep;
const start = (id: string, ...f: string[]): Progress => { const p = trialProgress(TRIALS.find((t) => t.id === id)!); for (const k of f) p.flags[k] = true; return p; }, inside = (...f: string[]) => start('castillo', 'gate:castillo', 'castillo_visto', ...f), mine = (...f: string[]) => start('relojero', ...f);
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; cam = 0;
  constructor(d: Progress = inside(), enemies = false, o: V3 = GATE) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.put(o); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.4, o.z + dz, 14)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe<T>(type: EnemyType, dx: number, dz: number, frozen = true, y = 0.1): T { C.enemies.frozen = frozen; const o = this.p.pos, e = this.g.spawn({ type, x: o.x + dx, y: o.y + y, z: o.z + dz }); this.run(0.05); return e as T; }
  finish() { let n = 0; while (this.s.busy && n++ < 2400) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.3, 0); return this.tap('item', 0.2).finish(); }
  use(kind: string, id: string, d = 1.3) { const o = this.prop(kind, id), y = o.def.yaw ?? 0; this.put(o.pos, Math.sin(y) * d, Math.cos(y) * d); return this.tap('item', 0.2).finish(); }
  /** Camina (sin saltar) hasta un punto del castillo. */
  go(x: number, z: number, why: string, max = 6) { const to = at(x, 0, z); let t = 0; while (dist2(to, this.p.pos) > 0.7 && t < max) { this.cam = yawOf(to.x - this.p.pos.x, to.z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; this.run(0.1); assert.ok(t < max, `llega a ${why}: está en ${JSON.stringify(toKeep(this.p.pos))}, ${(this.p.pos.y - KEEP.y).toFixed(1)}`); return this; }
  high(y: number, why: string) { assert.ok(Math.abs(this.p.pos.y - KEEP.y - y) < 0.4, `${why}: ${(this.p.pos.y - KEEP.y).toFixed(2)} ≠ ${y}`); return this; }
}
const near = (o: { x: number; z: number }) => Math.abs(o.x - KEEP.x) < 27 && Math.abs(o.z - KEEP.z) < 25, HALL = at(5, LV.hall, 5), ROOM = at(0, LV.noble, 5), THRONE = at(0, LV.noble, -1), lit = (...no: string[]) => CLOCKS.filter((c) => c.id !== 'trono' && !no.includes(c.id)).map((c) => 'reloj:' + c.id);
const explore = (d: Progress, open = true) => { const g = new Game({ level, enemies: false, progress: d }); if (open) for (const o of g.props.of('keepdoor')) if (!o.on) g.props.open(o, g); return new Explorer(g, (x, z) => Math.abs(x - KEEP.x) < 40 && Math.abs(z - KEEP.z) < 40).run(GATE); };
/** Lo que pide una habilidad: tras telaraña, bajo losa agrietada, tras el mecanismo o con el viento. */
const SHUT = new Set(['conde-carta', 'estudio', 'sepulcro', 'maquinas']);

test('castillo: con las puertas abiertas se llega a todo, menos a lo que pide una habilidad', () => {
  const ex = explore(inside()), bad: string[] = [], leak: string[] = []; for (const p of [...level.props.filter((q) => near(q)).map((q) => ({ n: `${q.kind} ${q.id}`, id: q.id, kind: q.kind as string, x: q.x, y: q.y, z: q.z })), ...level.tables.filter(near).map((q) => ({ n: 'mesa', id: '', kind: '', ...q })), ...level.spawns.filter((q) => near(q) && q.type !== 'bat').map((q) => ({ n: q.type, id: '', kind: '', x: q.x, y: q.y!, z: q.z }))]) { const ok = ex.near(p, 2.6), shut = SHUT.has(p.id) && p.kind !== 'web' || p.kind === 'score'; if (p.id === 'nicho' || p.kind === 'tictac') continue; if (!ok && !shut) bad.push(p.n); if (ok && shut) leak.push(p.n); }
  assert.deepEqual([bad, leak], [[], []]); assert.ok(explore(inside('reloj:salon')).near(level.props.find((q) => q.kind === 'chest' && q.id === 'nicho')!, 2.6), 'con el salón en hora, la araña sube hasta el nicho');
});
test('castillo: cerrado no se entra; lo sellado se abre con su habilidad', () => {
  const ex = explore(start('castillo'), false); assert.ok([...ex.reached].every((s) => wingAt(s) === null), 'nadie pasa la puerta'); for (const [id, list] of [['comedor', ['estudio']], ['sepulcro', ['sepulcro']], ['maquinas', ['maquinas']]] as const) { const e = explore(inside('gate:' + id)); for (const c of list) assert.ok(e.near(level.props.find((q) => q.kind === 'chest' && q.id === c)!, 2.6), c); }
  assert.ok(explore(inside('gate:comedor')).near(at(-16, 0.2, 18.8), 3));
});
test('castillo: planos sin rendijas: ningún muro se solapa con un paso y todo suelo tiene pared alrededor', () => {
  assert.ok(PANELS.reduce((n, p) => n + pieces(p).length, 0) > 80); const g = new Game({ level, enemies: false, progress: start('castillo') }); // rayos desde el centro de cada sala: no ven el cielo ni el campo
  for (const [n, o] of [['vestíbulo', at(0, 3, 15)], ['salón', at(0, 5, 3)], ['biblioteca', at(-17.5, 16, 1)], ['corredor', at(0, 17, 15)], ['cripta', at(0, -8, 0)], ['torre', at(15, 20, 6)], ['trono', at(0, 18, -2)], ['comedor', at(-14, 3, 16)]] as const) for (let i = 0; i < 48; i++) for (const e of [-0.9, -0.5, -0.2, 0, 0.25, 0.6, 1.1]) { const a = i * Math.PI / 24, h = g.physics.cast(o, Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), 90); assert.ok(h && Math.abs(toKeep(h).x) < 23.2 && toKeep(h).z < 20.6 + (n === 'vestíbulo' ? 8 : 0), `${n}: se escapa la vista por ${i}, ${e}`); }
});
test('plataformas: sobre cada escalón, libro y engranaje cabe un salto doble sin dar de cabeza', () => {
  const g = new Game({ level, enemies: false }); for (const l of LIFTS) if (l.kind !== 'lampara' && l.kind !== 'montacargas') for (const [dx, dz] of l.kind === 'escalon' ? [[0, 0]] : [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const h = g.physics.cast({ x: l.x + dx, y: l.y + 0.9, z: l.z + dz }, 0, 1, 0, 9); assert.ok(!h || h.dist + 0.9 > (l.kind === 'escalon' ? 4 : 5.4), `${l.id}: ${h?.dist.toFixed(1)} m`); }
});
test('castillo: se recorre andando: puertas, salón, escalera de la cripta y torre', () => {
  const w = new Trip(inside('gate:salon', 'gate:torre', ...lit())); w.go(0, 23, 'la terraza').high(0, 'terraza'); w.go(0, 15, 'el vestíbulo'); assert.equal(wingAt(w.p.pos), 'vestibulo'); w.go(0, 6, 'el salón'); w.go(6.2, 10 - 1.4, 'junto al pozo'); w.go(9.7, 9.1, 'la boca de la escalera'); w.go(9.7, -7.4, 'la cripta', 9).high(LV.crypt, 'cripta'); w.go(6.6, -7, 'el lado de la escalera'); w.go(6.6, 4, 'la base'); w.go(15, 4, 'el pie de la torre'); assert.equal(wingAt(w.p.pos), 'torre'); w.go(6.6, 4, 'otra vez la cripta'); w.go(6.6, -7.4, 'el pie'); w.go(9.7, -7.4, 'la escalera'); w.go(9.7, 9.1, 'el salón', 9).high(0, 'salón'); w.go(5, 9, 'el lado del pozo');
  w.go(0, 6, 'el pie de la gran escalera'); w.go(0, -9.2, 'el entresuelo', 8).high(LV.mez, 'entresuelo'); w.go(0, 4, 'abajo', 8).high(0, 'salón'); w.go(-10, 4, 'la puerta de la biblioteca'); w.go(-15, 4, 'la biblioteca'); assert.equal(wingAt(w.p.pos), 'biblioteca'); w.put(HALL); w.go(10, -4, 'la puerta de la torre'); w.go(15, -4, 'la torre'); assert.equal(wingAt(w.p.pos), 'torre');
});
test('tiempo parado: los escalones flotan hasta dar la hora y luego forman una escalera; la araña lleva a quien va encima', () => {
  const w = new Trip(inside('gate:salon', 'reloj:vestibulo')), L = (id: string) => w.g.lifts.list.find((l) => l.def.id === id)!, e = L('escalon2'), p0 = { ...e.pos }; w.put(HALL); w.run(1); assert.deepEqual(e.pos, p0); assert.ok(dist3(p0, e.def.slide!) > 1.5); w.s.flag('reloj:salon'); w.run(2.2); assert.ok(dist3(e.pos, e.def.slide!) < 0.02);
  const a = L('arana0'); w.put({ ...a.pos, y: a.pos.y + 0.3 }); let top = 0, off = 0; w.run(13, () => { top = Math.max(top, w.p.pos.y); if (w.p.onGround) off = Math.max(off, dist2(w.p.pos, a.pos)); }); assert.ok(top - KEEP.y > 8.8, `sube a ${(top - KEEP.y).toFixed(1)}`); assert.ok(off < 0.4, 'no resbala');
  const t = new Trip(inside('gate:salon', ...lit())), r = t.g.lifts.list.find((l) => l.def.id === 'rueda3')!; t.put(r.pos, 1.2, 0); const y0 = t.p.yaw, x0 = t.p.pos.x - r.pos.x; t.run(2); assert.ok(Math.abs(t.p.yaw - y0) > 0.6, 'el engranaje gira con quien lleva'); assert.ok(Math.abs(t.p.pos.x - r.pos.x - x0) > 0.2); assert.ok(dist2(t.p.pos, r.pos) < 1.5);
});
for (const [id, floor] of [['montalibros', LV.books], ['montatorre', LV.noble]] as const) test(id + ': en su viaje no atraviesan suelos y te dejan arriba', () => {
  const d = start('castillo'); d.flags['reloj:biblioteca'] = d.flags['reloj:corredor'] = true; const g = new Game({ level, enemies: false, progress: d }), l = g.lifts.list.find((q) => q.def.id === id)!, inp = new FakeInput(); let top = -99;
  g.player.pos = { x: l.pos.x, y: l.pos.y + 0.02, z: l.pos.z }; for (let i = 0; i < 60 * 17; i++) { if (i % 6 === 0 && Math.hypot(g.player.pos.x - l.pos.x, g.player.pos.z - l.pos.z) > 0.3) assert.fail('se cae'); g.step(STEP, inp.step(), 0); top = Math.max(top, g.player.pos.y - KEEP.y); assert.ok(Math.abs(g.player.pos.y - l.pos.y) < 0.5, `a ${(g.player.pos.y - l.pos.y).toFixed(1)} m de la tabla, planta ${(l.pos.y - KEEP.y).toFixed(1)}`); } assert.ok(top > floor - 0.2, String(top));
});
test('historia: la campana abre las puertas; sin ella siguen cerradas', () => {
  const d = start('castillo'); delete d.flags.campana_puesta; const a = new Trip(d); a.use('keepdoor', 'castillo', -2); assert.ok(!a.s.has('gate:castillo')); assert.ok(!a.s.quests().some((q) => q.id === 'castillo'));
  const w = new Trip(start('castillo')); assert.equal(w.s.quests().find((q) => q.id === 'castillo')!.done, false); w.use('keepdoor', 'castillo', 2.2); assert.ok(w.s.has('gate:castillo') && w.prop('keepdoor', 'castillo').on); assert.ok(w.ev.includes('toll:lejos')); w.put(at(0, 0, 15)); w.run(0.3); assert.ok(w.s.busy, 'escena del segundo parado'); w.finish(); assert.ok(w.s.has('castillo_visto')); assert.match(w.s.quests().find((q) => q.id === 'relojes')!.text, /0\/7/);
});
test('historia: siete relojes, puerta del trono, el Conde y el Relojero', () => {
  const w = new Trip(); C.debug.godMode = true; w.use('clock', 'vestibulo'); assert.ok(w.s.has('gate:salon') && w.prop('keepdoor', 'salon').on); w.use('clock', 'salon'); assert.ok(w.s.has('gate:torre')); w.use('clock', 'corredor'); assert.ok(!w.s.has('reloj:corredor'), 'lo guardan'); for (const c of ['k4', 'k5']) w.s.campCleared(c); for (const c of ['biblioteca', 'corredor', 'cripta']) { w.use('clock', c); assert.ok(w.s.has('reloj:' + c), c); } assert.ok(!w.prop('keepdoor', 'trono').on); w.use('clock', 'torre'); assert.ok(w.prop('keepdoor', 'trono').on); assert.match(w.s.quests().find((q) => q.id === 'relojes')!.text, /trono/);
  w.put(at(0, LV.noble, 14)); w.run(0.2); assert.ok(w.s.has('conde_listo')); w.go(0, 2, 'el trono'); w.run(1.6); assert.equal(w.g.arenas.active?.def.id, 'conde'); const e = w.g.enemies.find((x) => x.type === 'conde') as Conde; assert.ok(e && e.boss); w.run(2.5); e.takeDamage(9999, { x: 0, z: 0 }, 0, w.g, { source: 'bomba' }); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'conde')!)); w.run(2).finish(); assert.ok(w.s.has('arena:conde')); assert.ok(w.s.present(level.npcs.find((n) => n.id === 'conde')!) && !w.s.condeDown, 'el Conde, libre y en pie'); w.use('clock', 'trono'); assert.ok(w.s.has('relojero_une') && w.s.roster.includes('relojero')); assert.equal(w.s.quests().find((q) => q.id === 'relojes')!.done, true); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'relojero')!));
  const b = new Trip(readProgress(JSON.stringify(w.s.data))!); assert.ok(b.prop('clock', 'trono').on && b.prop('keepdoor', 'trono').on && b.g.lifts.list.filter((l) => near(l.def)).every((l) => l.t >= 0)); assert.ok(!b.g.arenas.active);
});
test('el Conde está poseído: lleva la pupila del Ojo, pide ayuda cuando se le para la cuerda y, libre, vive en el castillo', () => {
  const w = new Trip(inside(...lit(), 'gate:salon', 'gate:torre', 'gate:trono', 'conde_listo')); C.debug.godMode = true; w.put(THRONE); w.run(1.8); const e = w.g.enemies.find((x) => x.type === 'conde') as Conde, said = new Set<string>(); assert.ok(e.haunted && !e.possessed);
  w.run(60, () => { if (e.state === 'tired' && e.speech) said.add(e.speech.text); }); assert.ok(said.size > 1, [...said].join()); C.debug.godMode = false;
  const v = new Trip(inside(...lit(), 'gate:salon', 'gate:torre', 'gate:trono', 'arena:conde', 'reloj:trono', 'relojero_une')); v.npc('conde'); assert.ok(v.s.has('conde_charla'));
});
test('perder con el Conde: la sala se reinicia y vuelve a esperar', () => {
  const w = new Trip(inside(...lit(), 'gate:salon', 'gate:torre', 'gate:trono', 'conde_listo')); w.put(THRONE); w.run(1.8); assert.ok(w.g.arenas.active); w.g.arenas.active!.reset(w.g); w.run(0.2); assert.ok(!w.g.enemies.some((e) => e.type === 'conde')); assert.ok(!w.s.has('conde_listo')); w.put(at(0, LV.noble, 15)); w.run(0.2); assert.ok(w.s.has('conde_listo'));
});
test('murciélago: cuelga del techo, pasa en arco por encima, chilla y vuelve a colgarse', () => {
  const w = new Trip(); C.debug.godMode = true; w.put(ROOM); w.p.yaw = 0; const b = w.g.spawn({ type: 'bat', ...at(3, 24.7, 1) }) as Bat; w.run(0.05); assert.ok(b.hangs); let low = 99, cry = false; w.run(4.5, () => { if (b.state === 'leap') low = Math.min(low, b.pos.y - w.p.pos.y); cry ||= w.g.projectiles.some((q) => q.kind === 'sonic'); }); assert.ok(low > 1.6 && low < 3.4, `lo más bajo, a ${low.toFixed(2)} m`); assert.ok(cry, 'chilla'); w.p.pos = at(0, 0.05, 18); w.run(6); assert.ok(b.pos.y - KEEP.y > 23.5, `cuelga a ${(b.pos.y - KEEP.y).toFixed(1)}`);
});
test('fantasma: niebla si lo miras, te persigue por la espalda, y el acero no lo toca', () => {
  const w = new Trip(); C.debug.godMode = true; C.ghost.anger = 0; C.ghost.nerve = 99; w.put(ROOM); w.p.yaw = 0; const e = w.foe<Ghost>('ghost', 0, 6, false, 1); w.run(1.5); assert.ok(e.form < 0.1 && e.state === 'chase', 'delante, niebla'); w.p.yaw = Math.PI; let whole = 0; w.run(1.05, () => { whole = Math.max(whole, e.form); }); assert.equal(whole, 1); const d = dist2(e.pos, w.p.pos); assert.ok(d < 4.5, `se acerca: ${d.toFixed(1)}`); w.p.yaw = yawOf(e.pos.x - w.p.pos.x, e.pos.z - w.p.pos.z); w.run(0.1); assert.ok(e.form < 0.5, 'al volverte se deshace');
  const hp = e.hp; e.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'sword', melee: true }); assert.equal(e.hp, hp); e.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); assert.ok(e.hp < hp); C.ghost.anger = 1; w.p.yaw = Math.PI + w.p.yaw; w.run(1.5); w.p.yaw = yawOf(e.pos.x - w.p.pos.x, e.pos.z - w.p.pos.z); let mad = false; w.run(1, () => { mad ||= e.state === 'leap'; }); assert.ok(mad, 'se enfada');
  // De frente todo el rato también hay salida: pierde la paciencia y se queda mareado, entero
  C.ghost.anger = 0; const v = new Trip(); C.debug.godMode = true; C.ghost.anger = 0; v.put(ROOM); v.p.yaw = 0; const f = v.foe<Ghost>('ghost', 0, 6, false, 1); let open = 0; v.run(6, () => { v.p.yaw = yawOf(f.pos.x - v.p.pos.x, f.pos.z - v.p.pos.z); if (f.state === 'recover') { open += STEP; assert.equal(f.form, 1); } }); assert.ok(open > 0.4, `mareado ${open.toFixed(1)} s`);
});
test('armadura: a veces devuelve el golpe con una media luna, salta de lejos y pincha de cerca', () => {
  const w = new Trip(); w.put(ROOM); C.armor.counter = 1; const e = w.foe<Armor>('armor', 0, 3, false); w.run(1.2); e.state = 'chase'; const hp = e.hp; e.takeDamage(20, { x: 0, z: 1 }, 2, w.g, { source: 'sword', melee: true }); assert.equal(e.hp, hp); assert.equal(e.state, 'riposte'); let moon = false; w.run(0.5, () => { moon ||= w.g.projectiles.some((q) => q.kind === 'crescent' && q.owner === 'enemy'); }); assert.ok(moon); e.takeDamage(20, { x: 0, z: 1 }, 2, w.g, { source: 'sword', melee: true }); assert.ok(e.hp < hp, 'no dos seguidas');
  const b = new Trip(); C.debug.godMode = true; C.armor.counter = 0; b.put(ROOM); const f = b.foe<Armor>('armor', 1, 9, false), seen = new Set<string>(); let slam = false; b.run(9, () => { seen.add(f.state); slam ||= b.ev.includes('quake'); }); assert.ok(seen.has('leap') && slam, [...seen].join()); assert.ok(seen.has('axe'), [...seen].join());
});
test('el Conde: pelea completa, agujas que se saltan, ecos a media vida y siempre dentro de su esfera', () => {
  const w = new Trip(inside(...lit(), 'gate:salon', 'gate:torre', 'gate:trono', 'conde_listo')); C.debug.godMode = true; w.put(THRONE); w.run(1.8); const e = w.g.enemies.find((x) => x.type === 'conde') as Conde, seen = new Set<string>(), m = at(RING.x, RING.y, RING.z); let far = 0, echo = 0, hands = 0, i = 0;
  w.run(70, () => { i++; seen.add(e.state); far = Math.max(far, dist2(e.pos, m)); echo = Math.max(echo, e.echoes.length); if (e.hands) hands++; if (i === 1800) e.hp = e.maxHp * 0.45, e.takeDamage(1, { x: 0, z: 0 }, 0, w.g, { source: 'bolt' }); if (i % 90 === 0) { const a = i * 0.013; w.p.pos = { x: m.x + Math.sin(a) * 5, y: m.y + 0.05, z: m.z + Math.cos(a) * 5 }; } });
  for (const s of ['windup', 'axe', 'thrust', 'leap', 'hands', 'tired']) assert.ok(seen.has(s), `${s} en ${[...seen].join()}`); assert.ok(far < RING.r, far.toFixed(1)); assert.ok(e.rage && echo > 0); assert.ok(hands > 300);
  // Las agujas: quieto en el suelo te dan; en el aire, no.
  const hit = (air: boolean) => { const t = new Trip(inside(...lit(), 'gate:trono', 'conde_listo')); t.put(THRONE); t.run(1.8); const c = t.g.enemies.find((x) => x.type === 'conde') as Conde; c.pos = { ...m }; c.state = 'hands'; c.timer = 6; c.hands = { long: 0, short: 2, t: 6 }; t.p.pos = { x: m.x + 5, y: m.y + 0.05, z: m.z }; const hp = t.p.hp; t.run(4.5, () => { if (air) t.p.pos.y = m.y + 1.4, t.p.vel.y = 0; }); return hp - t.p.hp; }; assert.ok(hit(false) >= 15); assert.equal(hit(true), 0);
});
const me = (w: Trip) => w.p.kits.relojero as Clockmaker;
test('Relojero: cada golpe se repite, la burbuja frena enemigos y disparos y detiene mecanismos', () => {
  const w = new Trip(mine(), false, ROOM); assert.equal(w.p.who, 'relojero'); const e = w.foe<Armor>('armor', 0, 2.2); C.armor.counter = 0; w.p.amulets.clear(); w.p.yaw = 0; const hp = e.hp; w.tap('attack', 0.25); const one = hp - e.hp; assert.ok(one > 0); assert.equal(me(w).echoes.length, 1); w.run(0.5); assert.ok(Math.abs(hp - e.hp - one * 1.5) <= 1, `${one} y eco: ${hp - e.hp}`);
  w.hold('attack', 1.1); w.run(0.1); assert.ok(me(w).bubble, 'burbuja'); assert.ok(e.slowT > 0); const b = me(w).bubble!, q = new Projectile({ kind: 'spark', owner: 'enemy', pos: { x: b.pos.x - 3, y: b.pos.y, z: b.pos.z + 1 }, vel: { x: 8, y: 0, z: 0 }, radius: 0.2, damage: 1, range: 60, ghost: true }); w.g.projectiles.push(q); const x0 = q.pos.x; w.run(0.5); const slow = q.pos.x - x0; assert.ok(slow < 8 * C.enemies.shotSpeed * 0.5 * 0.4, slow.toFixed(2)); w.run(4); assert.ok(!me(w).bubble);
  const t = new Trip(mine(), false, at(17.5, LV.crypt, 6.6)), o = t.prop('tictac', 'maquinas'); assert.ok(!o.on); t.p.yaw = yawOf(o.pos.x - t.p.pos.x, o.pos.z - t.p.pos.z); t.hold('attack', 1.1); t.run(0.3); assert.ok(o.on && t.s.has('gate:maquinas')); t.go(17.5, 14, 'la sala de máquinas');
});
test('Relojero: marca y retroceso; aguja que rebota en el suelo; engranaje con estela', () => {
  const w = new Trip(mine(), false, ROOM), p0 = { ...w.p.pos }; w.tap('special', 0.2); assert.ok(me(w).mark); w.cam = Math.PI; w.inp.stick = { x: 0.6, y: 0.8 }; w.run(1); w.inp.stick = { x: 0, y: 0 }; assert.ok(dist2(w.p.pos, p0) > 4); w.tap('special', 0.1); assert.ok(dist3(w.p.pos, p0) < 0.4, 'vuelve'); assert.ok(me(w).markCd > 4); assert.ok(w.ev.includes('rewind')); w.tap('special', 0.1); assert.ok(!me(w).mark, 'enfría'); w.run(5.2); w.tap('special', 0.1); assert.ok(me(w).mark); w.run(5.2); assert.ok(!me(w).mark, 'caduca');
  w.put(ROOM); w.tap('jump', 0.25); w.inp.hold('focus'); w.run(STEP * 2); w.inp.tap('attack'); let up = false; w.run(1, () => { up ||= w.p.vel.y > 14 && w.ev.includes('tick:aguja'); }); w.inp.hold('focus', false); assert.ok(up, 'rebota en el suelo');
  const r = new Trip(mine(), false, { x: 516, y: 30, z: 62 }); r.put({ x: 531, y: 36, z: 84 }); r.g.player.yaw = 0; assert.ok(me(r).superDash(r.g, -Math.PI / 2)); r.cam = -Math.PI / 2; r.inp.stick = { x: 0, y: 1 }; const x0 = r.p.pos.x; r.run(0.6); assert.ok(x0 - r.p.pos.x > 9, 'corre'); assert.ok(me(r).wake.length > 4, 'deja estela'); const e = r.g.spawn({ type: 'wolf', x: me(r).wake[1].x, y: me(r).wake[1].y, z: me(r).wake[1].z }); r.run(0.1); assert.ok(e.slowT > 0, 'la estela frena'); r.inp.stick = { x: 0, y: 0 }; r.run(0.6); assert.ok(!me(r).gear);
});
test('Relojero: entra, sale y convive con el relevo; su ficha y su voz existen', () => {
  const w = new Trip(mine(), false, ROOM); w.tap('special', 0.1); w.tap('swap', 0.5); assert.notEqual(w.p.who, 'relojero'); w.run(4); w.inp.tap('char1'); w.run(1.2); assert.equal(w.p.who, 'relojero'); w.run(6); assert.ok(!me(w).mark && !me(w).echoes.length);
});
