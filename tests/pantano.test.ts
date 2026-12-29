import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeInput } from '../src/core/input.ts';
import type { Action } from '../src/core/controls.ts';
import { dist2, yawOf, type V3 } from '../src/core/math.ts';
import { BOG, BP, DECK, FROGS, MUD, ROADS, WALKS } from '../src/data/bog.ts';
import { GP } from '../src/data/glade.ts';
import type { CharId } from '../src/data/characters.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { SEALED } from '../src/data/story.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { newRide } from '../src/sim/kits/ride.ts';
import type { EnemyType } from '../src/sim/level.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress, readProgress, type Progress } from '../src/sim/progress.ts';
import { GATES } from '../src/sim/props.ts';
import { around, Explorer } from './explorador.ts';

await initPhysics();
const level = buildWorld(), FIELD: V3 = { x: GP.meadow[0], y: level.height(...GP.meadow), z: GP.meadow[1] };
const PARTY = ['intro', 'friends', 'friends2', 'equipo', 'gate:claro'], progress = (...f: string[]): Progress => { const p = newProgress(); for (const k of [...PARTY, ...f]) p.flags[k] = true; return p; };
const rosa = (...f: string[]): Progress => { const p = progress('gate:pantano', 'rosa_une', ...f); p.team = ['rosa', 'espadachin', 'maga']; p.who = 'rosa'; return p; };
class Trip {
  g: Game; inp = new FakeInput(); ev: string[] = []; saved: Progress | null = null; cam = 0;
  constructor(d: Progress = progress('gate:pantano'), enemies = false, at: V3 = FIELD) { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; C.enemies.meleeStunChance = 0; this.g = new Game({ level, enemies, progress: d }); this.s.onSave = (p) => { this.saved = structuredClone(p); }; this.put(at); }
  get p() { return this.g.player; } get s() { return this.g.story!; }
  run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { this.g.step(STEP, this.inp.step(), this.cam); this.ev.push(...this.g.takeEvents().map((e) => e.type + (e.kind ? ':' + e.kind : ''))); each?.(); } return this; }
  tap(a: Action, t = 0.1) { this.inp.tap(a); return this.run(t); }
  hold(a: Action, t: number) { this.inp.hold(a); this.run(t); this.inp.hold(a, false); return this.run(STEP); }
  put(o: V3, dx = 0, dz = 0) { this.p.pos = { x: o.x + dx, y: (this.g.physics.ground(o.x + dx, o.y + 1.6, o.z + dz, 12)?.y ?? o.y) + 0.05, z: o.z + dz }; this.p.vel = { x: 0, y: 0, z: 0 }; this.p.yaw = 0; this.p.refreshAir(); return this.run(0.15); }
  foe(type: EnemyType, dz: number, dx = 0, frozen = true, elite = false) { C.enemies.frozen = frozen; const e = this.g.spawn({ type, x: FIELD.x + dx, z: FIELD.z + dz, elite }); this.run(0.05); return e; }
  finish() { let n = 0; while (this.s.busy && n++ < 900) this.tap('jump', 0.1); assert.ok(!this.s.busy, 'la escena termina'); return this; }
  npc(id: string) { this.put(level.npcs.find((n) => n.id === id)!, 1.3, 0); return this.tap('item', 0.2).finish(); }
  prop(kind: string, id: string) { return this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)!; }
  walk(to: readonly (readonly number[])[], max = 60) { let t = 0; for (const [x, z] of to) while (Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > 1.5 && t < max) { this.cam = yawOf(x - this.p.pos.x, z - this.p.pos.z); this.inp.stick = { x: 0, y: 1 }; this.run(STEP); t += STEP; } this.inp.stick = { x: 0, y: 0 }; return t < max; }
}
const IN = (o: { z: number }) => o.z > 720 && o.z < 1200;

test('Pantano: encaja con el Claro y no hay costura', () => {
  const a = level.regions.find((r) => r.id === 'claro')!, b = level.regions.find((r) => r.id === 'pantano')!; let worst = 0; for (let i = 0; i <= 320; i++) worst = Math.max(worst, Math.abs(a.node(i, 320) - b.node(i, 0))); assert.ok(worst < 1e-3, `salto de ${worst}`); assert.ok(level.inside(-44, 782) && level.inside(0, 1132) && !level.inside(300, 960));
});
test('Pantano: el puente está hundido hasta que el Artificiero lo saca, y se cruza andando', () => {
  const w = new Trip(progress()), m = w.prop('mudbridge', 'pantano'); w.put({ x: -44, y: 9, z: 706 }); assert.ok(!w.walk([[-44, 740]], 5), 'cerrado'); assert.ok(!m.on); w.put({ x: -44, y: 9, z: 718.6 }).tap('item', 0.2).finish(); assert.ok(m.on && w.s.has('gate:pantano')); assert.ok(w.walk([[-44, 770], ...ROADS[0].slice(1)], 40), `llega al embarcadero: ${JSON.stringify(w.p.pos)}`);
});
test('Pantano: se recorren andando todos los caminos y pasarelas', () => {
  const w = new Trip(); for (const r of [...ROADS, ...WALKS, [[-4, 906], [-3, 927], [6, 929]], [[32, 946], [31, 929], [22, 929]]]) for (const q of [r, [...r].reverse()]) { w.put({ x: q[0][0], y: Math.max(DECK, level.height(q[0][0], q[0][1])), z: q[0][1] }); assert.ok(w.walk(q.slice(1), 60), `camino ${q[0]} → ${q[q.length - 1]}, parado en ${w.p.pos.x.toFixed(0)}, ${w.p.pos.z.toFixed(0)}`); }
});
const GATED = Object.keys(SEALED).filter((k) => /cienaga|hondon|desague|turbina|aguijon/.test(k)).concat(['cienaga', 'hondon', 'desague', 'turbina', 'aguijon']);
const spots = () => [...level.tables.map((t) => ({ n: 'mesa ' + t.name, o: t as V3, id: '' })), ...level.npcs.map((t) => ({ n: t.name, o: t as V3, id: t.id })), ...level.props.filter((p) => !GATES.has(p.kind) && !p.id.startsWith('hundido') && !['anchor', 'wisp', 'racer', 'wind'].includes(p.kind)).map((p) => ({ n: p.kind + ' ' + p.id, o: p as V3, id: p.id }))].filter((s) => IN(s.o));
test('Pantano: se llega a todo lo abierto, a nada de lo sellado y nada flota', () => {
  const w = new Trip(), ex = new Explorer(w.g, around(0, 960)).run({ x: -44, y: 6, z: 792 }), seen = spots(), bad: string[] = []; assert.ok(seen.length > 45, String(seen.length));
  for (const { n, o, id } of seen) { const tight = id.startsWith('vault'), sealed = GATED.includes(id) || id.startsWith('garra-'); if (ex.near(o, tight ? 1.4 : n.startsWith('pond') || id === 'rosa' ? 8 : 2.6, tight ? 1 : 2.4) === sealed) bad.push(`${n} ${sealed ? 'debería estar sellado' : 'es inalcanzable'} (${o.x.toFixed(0)}, ${o.y.toFixed(1)}, ${o.z.toFixed(0)})`); }
  for (const o of [...level.tables, ...level.npcs]) if (IN(o)) { const y = w.g.physics.ground(o.x, o.y + 1, o.z)?.y ?? 99; if (Math.abs(y - o.y) > 0.35) bad.push('flota: ' + o.name); if (o.y < BOG + 0.1) bad.push('en el agua: ' + o.name); }
  for (const t of level.tables) if (IN(t)) { const h = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => level.height(t.x + Math.sin(i * 0.785) * 2, t.z + Math.cos(i * 0.785) * 2)); if (Math.max(...h) - Math.min(...h) > 0.7) bad.push(`mesa en cuesta: ${t.name} ${(Math.max(...h) - Math.min(...h)).toFixed(2)}`); }
  for (const b of level.buildings) if (IN(b) && ['gobhut', 'bonfire', 'stilthouse', 'counter', 'totem'].includes(b.type) && level.height(b.x, b.z) < BOG + 0.2) bad.push(`${b.type} en el agua`);
  assert.deepEqual(bad, []); const high = [...ex.reached].filter((s) => IN(s) && s.y > 24 && Math.max(Math.abs(s.x), Math.abs(s.z - 960)) > 400); assert.equal(high.length, 0, `se trepa a las cumbres: ${high.slice(0, 3).map((s) => `${s.x},${s.y.toFixed(0)},${s.z}`)}`);
});
test('Pantano: con las puertas abiertas se llega también a las casetas', () => { const w = new Trip(); for (const p of w.g.props.list) if (GATES.has(p.def.kind)) w.g.props.open(p, w.g); const ex = new Explorer(w.g, around(0, 960)).run({ x: -44, y: 6, z: 792 }); for (const { n, o, id } of spots()) if (GATED.includes(id)) assert.ok(ex.near(o), n); });
test('Pantano: hay sitio para las monturas y no quedan llanos vacíos', () => {
  const T = level.trees.filter((t) => IN(t) && Math.max(Math.abs(t.x), Math.abs(t.z - 960)) < 200); let min = 99; for (const a of T) for (const b of T) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z)); assert.ok(min > 5.5, `árboles a ${min.toFixed(1)} m`); assert.ok(T.length > 100, `${T.length} árboles`);
  const all = [...level.props, ...level.tables, ...level.npcs, ...level.spawns, ...level.buildings].filter(IN); for (let x = -180; x <= 180; x += 20) for (let z = 750; z <= 1170; z += 20) assert.ok(all.some((o) => Math.hypot(o.x - x, o.z - z) < 60), `vacío en ${x}, ${z}`);
});
test('Slime Rosa: combo que salpica, parry y golpe abajo que rebota', () => {
  const w = new Trip(rosa()), e = w.foe('treant', 2.2); e.state = 'chase'; w.tap('attack', 0.36).tap('attack', 0.36).tap('attack', 0.9); assert.ok(e.maxHp - e.hp >= 39, `daño ${e.maxHp - e.hp}`); e.dead = true; w.run(0.1);
  const o = w.foe('goblin', 1.8, 0, false); o.state = 'chase'; let ok = false; for (let i = 0; i < 400 && !ok; i++) { w.p.hp = 95; w.p.invulnT = 0; if (o.parryT > 0) w.inp.tap('attack'); w.run(STEP); ok = w.ev.includes('parry'); } assert.ok(ok, 'para el garrote');
});
test('Slime Rosa: el color de la onda depende de cuánto se mantenga', () => {
  const hue = (t: number) => { const w = new Trip(rosa()), e = w.foe('treant', 7); e.state = 'chase'; w.hold('special', t).run(1); return { w, e }; };
  const r = hue(0.2); assert.equal(r.e.maxHp - r.e.hp, C.painter.redDamage); const v = hue(0.7); assert.ok(v.w.g.zones.some((z) => z.kind === 'veneno')); const a = hue(1.2); assert.ok(a.e.iceT > 3, 'helado'); assert.equal(a.e.hp, a.e.maxHp);
});
test('hielo: el cubo se pisa, recibe más daño y se deshace; a los grandes solo los frena', () => {
  const w = new Trip(rosa()), e = w.foe('orc', 5, 0, false); e.freeze(5, w.g); w.run(0.1); const top = w.g.physics.ground(e.pos.x, e.pos.y + 5, e.pos.z, 8)!.y; assert.ok(top > e.pos.y + 1.5, `se pisa a ${(top - e.pos.y).toFixed(1)} m`); const x = e.pos.x; w.run(1); assert.equal(e.pos.x, x, 'no se mueve'); const hp = e.hp; e.takeDamage(20, { x: 0, z: 0 }, 0, w.g, { source: 'x' }); assert.equal(hp - e.hp, 27); w.run(4.2); assert.ok(e.iceT <= 0 && w.g.physics.ground(e.pos.x, FIELD.y + 5, e.pos.z, 8)!.y < FIELD.y + 1, 'el hielo se va');
  const b = w.foe('greenSlime', 9, 0, false, true); b.freeze(5, w.g); assert.ok(b.iceT <= 0 && b.slowT > 0);
});
test('onda azul sobre el agua: deja placas de hielo por las que se cruza', () => {
  const w = new Trip(rosa()); const from = { x: -43, z: 904 }; w.p.pos = { x: from.x, y: level.height(from.x, from.z) + 0.1, z: from.z }; w.cam = yawOf(14 - from.x, 930 - from.z); w.p.yaw = w.cam; w.inp.stick = { x: 0, y: 0.2 }; w.run(0.1); w.inp.stick = { x: 0, y: 0 }; w.hold('special', 1.2).run(1.2); assert.ok(w.g.floes.length >= 3, `${w.g.floes.length} placas`);
  const f = w.g.floes[1]; w.p.pos = { ...f.pos, y: f.pos.y + 0.6 }; w.p.vel = { x: 0, y: 0, z: 0 }; w.run(0.5); assert.ok(w.p.onGround && w.p.pos.y > BOG - 0.1, 'sostiene'); w.run(C.painter.floeTime); assert.equal(w.g.floes.length, 0);
});
test('rendija: nadie más cabe; la Slime Rosa la abre para todos', () => {
  const r = level.props.find((p) => p.kind === 'crack' && p.id === 'desague')!, out = { x: r.x + Math.sin(r.yaw!) * 3.4, y: r.y, z: r.z + Math.cos(r.yaw!) * 3.4 }, inside = level.props.find((p) => p.id === 'vault-desague')!;
  const a = new Trip(progress('gate:pantano', 'alq_une')); a.put(out); a.walk([[inside.x, inside.z]], 3); assert.ok(!a.prop('crack', 'desague').on); const b = new Trip(rosa()); b.put(out); b.walk([[r.x, r.z]], 3); assert.ok(b.prop('crack', 'desague').on && b.s.has('gate:desague'));
});
test('patinaje: esprintar y dash; deja bolas de slime y rebota al chocar', () => {
  const w = new Trip(rosa()); w.cam = 0; w.inp.stick = { x: 0, y: 1 }; w.tap('dash', 0.5); w.tap('dash', 0.6); assert.ok(w.p.kit.slip, 'patina'); assert.ok(w.g.zones.filter((z) => z.kind === 'baba').length > 2); assert.ok(w.p.speed > 20);
});
test('goblins: uno avisa a los demás; heridos, se lo piensan', () => {
  const w = new Trip(), a = w.foe('goblin', 7, 0, false), b = w.foe('goblin', 9, 3, false); a.yaw = Math.PI; w.run(0.5); assert.notEqual(a.state, 'idle'); assert.notEqual(b.state, 'idle'); let hit = 0; for (let i = 0; i < 600 && !hit; i++) { const hp = w.p.hp; w.p.invulnT = 0; w.run(STEP); hit = hp - w.p.hp; } assert.equal(hit, C.goblin.damage); assert.ok(w.g.enemies.filter((e) => e.state === 'windup').length <= 1, 'atacan por turnos');
});
test('slime verde: el grande se parte en dos y los pequeños no', () => {
  const w = new Trip(), e = w.foe('greenSlime', 5); e.takeDamage(999, { x: 0, z: 1 }, 0, w.g, { source: 'x' }); w.run(0.1); const kids = w.g.enemies.filter((k) => k.type === 'greenSlime' && !k.dead); assert.equal(kids.length, 2); for (const k of kids) k.takeDamage(999, { x: 0, z: 1 }, 0, w.g, { source: 'x' }); w.run(0.1); assert.equal(w.g.enemies.filter((k) => k.type === 'greenSlime').length, 0);
});
test('mosquito: pica, se agarra y chupa; un dash lo suelta', () => {
  const w = new Trip(), e = w.foe('bug', 6, 0, false); e.onHurt(w.g); for (let i = 0; i < 1500 && !w.p.leech; i++) { w.p.hp = 100; w.p.invulnT = 0; w.run(STEP); } assert.equal(w.p.leech, e); const hp = w.p.hp; w.run(1.4); assert.ok(w.p.hp < hp, 'chupa'); w.inp.stick = { x: 0, y: 1 }; w.tap('dash', 0.1); assert.equal(w.p.leech, null); assert.notEqual(e.state, 'latch');
});
test('Gran Slime: avisa dónde cae, encoge y suelta trozos; la sala espera a que no quede ninguno', () => {
  const w = new Trip(), e = w.foe('greenSlime', 9, 0, false, true); assert.equal(e.maxHp, C.bigSlime.hp); e.onHurt(w.g); let leap = false; for (let i = 0; i < 900 && !leap; i++) { w.p.hp = 100; w.p.invulnT = 1; w.run(STEP); leap = e.state === 'leap'; } assert.ok(leap && w.ev.some((x) => x.startsWith('wave'))); const s = e.scale; e.hp = e.maxHp * 0.5; w.run(1.5, () => { w.p.hp = 100; w.p.invulnT = 1; }); assert.ok(e.scale < s); assert.equal(w.g.enemies.filter((k) => k.spawn.split).length, C.bigSlime.shed);
});
test('barro: frena a pie, no con el amuleto de lodo; y el dash deja charcos', () => {
  const [mx, mz] = MUD[5], at = { x: mx, y: level.height(mx, mz), z: mz }, top = (d: Progress) => { const w = new Trip(d, false, at); w.cam = 0; w.inp.stick = { x: 0, y: 1 }; let v = 0; w.run(0.6, () => { v = Math.max(v, w.p.speed); }); return { w, v }; };
  const a = top(progress('gate:pantano')), b = top(progress('gate:pantano', 'amulet_lodo')); assert.ok(a.v < 6 && b.v > 9, `${a.v.toFixed(1)} y ${b.v.toFixed(1)}`); b.w.put(FIELD); b.w.inp.stick = { x: 0, y: 1 }; b.w.tap('dash', 0.25); assert.ok(b.w.g.zones.some((z) => z.kind === 'lodo'));
});
test('coro: hay que repetir la melodía; un fallo la reinicia', () => {
  const w = new Trip(), c = w.g.choir, hit = (i: number) => { const f = c.frogs[i]; f.since = 9; c.touch(f, w.g); w.run(0.35); }; w.put({ x: BP.choir[0], y: 6, z: BP.choir[1] }); w.run(0.3); assert.equal(c.state, 'canta'); const listen = () => { for (let i = 0; i < 900 && c.state !== 'escucha'; i++) w.run(STEP); assert.equal(c.state, 'escucha'); };
  listen(); hit((c.song[0] + 1) % 4); assert.equal(c.state, 'canta'); for (let r = 0; r < 3; r++) { listen(); for (const n of [...c.song]) hit(n); } assert.ok(w.s.has('coro:pantano')); assert.equal(FROGS.length, 4); const p = w.prop('piece', 'coro'); w.put(p.pos); w.run(0.2); assert.ok(p.on, 'la rana suelta el pedazo');
});
test('historia: seis pedazos, el estanque y la Slime Rosa se une', () => {
  const w = new Trip(); w.npc('juncia'); assert.ok(w.s.has('q_rosa') && w.s.has('q_pertiga')); const P = w.g.props.of('piece'); assert.equal(P.length, 6); w.put(w.prop('piece', 'olla').pos); w.run(0.1); assert.ok(!w.prop('piece', 'olla').on, 'el de la olla se gana'); w.s.flag('arena:olla'); w.s.flag('coro:pantano'); for (const p of P) { w.put(p.pos); w.run(0.1); assert.ok(p.on, p.def.id); }
  assert.equal(w.s.count('pieza:'), 6); w.put(w.prop('pond', 'mangle').pos, -5, -3).tap('item', 0.2).finish(); assert.ok(w.s.has('rosa_une')); assert.ok(w.s.roster.includes('rosa')); assert.ok(!w.s.present(level.npcs.find((n) => n.id === 'rosa')!));
  w.put(level.tables.find((t) => t.name === 'Portón del taller')!, 1.6); w.s.pickTeam(['rosa', 'maga', 'espadachin'] as CharId[]); assert.deepEqual(w.p.team, ['rosa', 'maga', 'espadachin']); w.put(w.prop('inspect', 'taller').pos, 0, -2).tap('item', 0.2).finish(); assert.ok(w.s.has('metal_habla') && w.s.has('pantano_fin')); const back = readProgress(JSON.stringify(w.saved))!; assert.ok(back.team.includes('rosa'));
});
test('Juncia: con su pértiga, cruza a otra orilla', () => {
  const w = new Trip(progress('gate:pantano', 'q_rosa', 'juncia', 'camp:p2')), r = w.prop('relic', 'pertiga'); w.put(r.pos); w.run(0.2).finish(); assert.ok(w.s.has('pertiga')); w.put(level.npcs.find((n) => n.id === 'juncia')!, 1.3); w.tap('item', 0.2); const from = { ...w.p.pos }; w.finish(); assert.ok(w.s.has('barca')); assert.ok(dist2(from, w.p.pos) > 30, 'ha cruzado'); assert.ok(w.p.pos.y > 5, 'en seco'); w.run(0.5); assert.ok(w.p.onGround);
});
test('partida antigua: el puente sigue hundido y no se pierde nada', () => { const old = progress('claro_luz', 'corro_fin'); old.coins = 31; const w = new Trip(readProgress(JSON.stringify(old))!); assert.equal(w.s.data.coins, 31); assert.ok(!w.prop('mudbridge', 'pantano').on); assert.ok(w.s.quests().some((q) => q.id === 'puente' && !q.done)); });

test('Monturas: la ayuda bordea el agua honda en vez de meterse en ella', () => {
  const w = new Trip(rosa()), sunk = [0, 1].map((assist) => {
    C.ride.assist = assist; let n = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, x = BP.mangrove[0] + Math.sin(a) * 54, z = BP.mangrove[1] + Math.cos(a) * 54; if (level.height(x, z) < level.water(x, z) - 0.6) continue;
      w.put({ x, y: level.height(x, z), z }); w.ev = []; w.cam = a + Math.PI / 2 + 0.3; w.inp.stick = { x: 0, y: 1 }; w.p.kit.stopRide(); const k = w.p.kit as unknown as { slip: ReturnType<typeof newRide> | null }; k.slip = newRide(w.cam); for (let j = 0; j < 80 && k.slip; j++) w.run(STEP); if (w.ev.includes('splash:water')) n++;
    } return n;
  });
  assert.ok(sunk[0] >= 8, `sin ayuda se hunde ${sunk[0]} veces`); assert.ok(sunk[1] <= sunk[0] / 2, `con ayuda, ${sunk[1]} de ${sunk[0]}`);
});

test('Probar un bioma: cada prueba empieza en suelo firme, con el equipo hecho y su misión a la vista', () => {
  const first: Record<string, string> = { pantano: 'puente', rosa: 'taller', claro: 'claro', valle: 'valle', slimes: 'porton', metal: 'vuelta', espinoso: 'raices', esgrimista: 'rosas', fragua: 'mina', lobodragon: 'yunque', paramo: 'rueda', puerto: 'arco', mareas: 'arca', barco: 'galeon', sunny: 'botellas', castillo: 'castillo', relojero: 'abono', teatro: 'abono', titere: 'funcion', titiritero: 'cartel', guarida: 'guarida', gato: 'guarida' };
  for (const t of TRIALS) {
    const d = trialProgress(t); assert.deepEqual(readProgress(JSON.stringify(d)), d, `${t.id}: se guarda y se lee igual`); const w = new Trip(d); for (const c of t.team) assert.ok(w.s.roster.includes(c as CharId), `${t.id}: ${c}`); assert.equal(w.p.who, t.team[0]);
    w.put({ x: t.at[0], y: t.at[3] ?? level.height(t.at[0], t.at[1]), z: t.at[1] }); w.run(1); assert.ok(w.p.onGround && Math.hypot(w.p.pos.x - t.at[0], w.p.pos.z - t.at[1]) < 0.6, `${t.id}: de pie en su sitio`); assert.equal(w.s.tracked()?.id, first[t.id], `${t.id}: misión ${w.s.tracked()?.id}`);
  }
});
