// La mirada de la Calamidad sobre el mundo y la anatomía de las posturas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FakeInput } from '../src/core/input.ts';
import { CONFIG as C, DEFAULTS } from '../src/data/config.ts';
import { EYE, INTRO } from '../src/data/story.ts';
import { TRIALS, trialProgress } from '../src/data/trials.ts';
import { buildWorld } from '../src/data/world.ts';
import { applyPose, arm, REST } from '../src/render/pose.ts';
import { buildRig, FAMILIES } from '../src/render/skeleton.ts';
import { Game, STEP } from '../src/sim/game.ts';
import { initPhysics } from '../src/sim/physics.ts';
import { newProgress } from '../src/sim/progress.ts';

await initPhysics(); const level = buildWorld();
const world = (flags: string[], enemies = true) => { Object.assign(C, structuredClone(DEFAULTS)); C.general.speed = 1; const d = newProgress(); for (const f of ['intro', 'friends', 'friends2', 'equipo', ...flags]) d.flags[f] = true; const g = new Game({ level, enemies, progress: d }), inp = new FakeInput(); return { g, inp, run(t: number, each?: () => void) { for (let i = 0; i < Math.round(t / STEP); i++) { g.step(STEP, inp.step(), 0); each?.(); } } }; };

test('Poseídos: ninguno al empezar; crecen con cada sala vencida, nunca slimes ni en el Claro', () => {
  const count = (n: number) => world(['forja', 'nido', 'cuartel', 'crisalida', 'olla'].slice(0, n).map((k) => 'arena:' + k)).g.enemies.filter((e) => e.possessed);
  assert.equal(count(0).length, 0); const two = count(2).length, five = count(5); assert.ok(two > 0 && five.length > two, `${two} → ${five.length}`);
  assert.ok(five.every((e) => !/lime/.test(e.type) && level.region(e.pos.x, e.pos.z)!.id !== 'claro')); assert.ok(five.length < world([]).g.enemies.length * 0.35);
});
test('Poseídos: aguantan más, lanzan esquirlas al verte y avisan la primera vez', () => {
  const w = world([], false), p = w.g.player.pos, plain = w.g.spawn({ type: 'wolf', x: p.x + 20, z: p.z }), e = w.g.spawn({ type: 'wolf', x: p.x, z: p.z + 8 }); e.possess(); assert.ok(e.maxHp > plain.maxHp * 1.5); C.enemies.frozen = false; let shards = 0; w.run(4, () => { shards += w.g.projectiles.filter((q) => q.kind === 'spark' && q.owner === 'enemy').length; e.pos.z = w.g.player.pos.z + 8; e.pos.x = w.g.player.pos.x; }); assert.ok(shards > 0, 'lanza esquirlas'); assert.ok(w.g.story!.has('tip_poseido'));
});
test('Presagio: al cerrar un bioma la Calamidad se asoma, y cada vez se fija más en vosotros', () => {
  const w = world(['arena:forja', 'campana', 'campana_puesta', 'alq_une'], false), s = w.g.story!, before = s.gaze; (s as unknown as { flag(f: string): boolean }).flag('gate:cripta'); (s as unknown as { finishValley(): void }).finishValley(); assert.ok(s.gaze > before); let omen = false, sky = false; w.run(12, () => { omen ||= w.g.takeEvents().some((e) => e.type === 'omen'); if (s.shot) sky ||= s.shot.look.y > s.shot.pos.y + 5 && Math.sign(s.shot.look.z - s.shot.pos.z) === Math.sign(EYE[2]); if (s.dialog) w.inp.tap('jump'); }); assert.ok(omen, 'hay presagio'); assert.ok(sky, 'la cámara mira al Ojo'); assert.ok(!s.busy, 'la escena termina');
  assert.deepEqual(INTRO.map((k) => k[1]), ['sky', 'eye', 'beasts', 'graves', 'town']);
  for (const t of TRIALS) assert.ok(new Game({ level, enemies: false, progress: trialProgress(t) }).story!.gaze <= 1);
});
test('Posturas: con la mano baja o detrás, el codo nunca sube hasta el hombro', () => {
  const r = buildRig(FAMILIES.media), sh = new THREE.Vector3(), el = new THREE.Vector3(), ha = new THREE.Vector3(); let worst = 9, where = '';
  for (let x = 0.05; x < 0.36; x += 0.1) for (let y = -0.44; y <= -0.25; y += 0.06) for (let z = -0.4; z <= 0.1; z += 0.05) for (const e of [0.35, 0.7, 1]) {
    applyPose(r, { ...REST, Lx: x, Ly: y, Lz: z, Le: e, Rx: -x, Ry: y, Rz: z, Re: e }); r.root.updateMatrixWorld(true);
    for (const s of ['L', 'R'] as const) { r.bones[`arm${s}`].getWorldPosition(sh); r.bones[`fore${s}`].getWorldPosition(el); r.bones[`hand${s}`].getWorldPosition(ha); assert.ok([el, ha].every((v) => Number.isFinite(v.x + v.y + v.z))); if (sh.y - el.y < worst) { worst = sh.y - el.y; where = [x, y, z, e, s].map((k) => (typeof k === 'number' ? k.toFixed(2) : k)).join(' '); } }
  }
  assert.ok(worst > 0.07, `codo a ${worst.toFixed(3)} del hombro en ${where}`); const [y, z] = arm(0, 0); assert.ok(Math.abs(y + 0.485) < 1e-6 && Math.abs(z) < 1e-6);
});
test('Agarre: corriendo, saltando y en el dash, el arma sale por el lado del pulgar y la punta va delante', async () => {
  // La vista solo necesita un lienzo para pintar los halos: vale uno de mentira.
  const g2 = globalThis as { document?: unknown }, ctx: unknown = new Proxy(() => ctx, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : ctx), apply: () => ctx, set: () => true });
  g2.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }), createElementNS: () => ({ style: {}, addEventListener() {} }) };
  const { PlayerView } = await import('../src/render/player-view.ts'), z = new THREE.Vector3(), a = new THREE.Vector3(), fore = new THREE.Quaternion(), seen = new Set<string>();
  for (const who of ['espadachin', 'maga', 'rosa'] as const) {
    const w = world([], false), p = w.g.player, view = new PlayerView(new THREE.Scene()); p.team = [who, 'artificiero']; p.setWho(who); const step = () => view.update(STEP, w.g, STEP); w.inp.stick = { x: 0, y: 1 };
    const check = (name: string, ahead: boolean) => {
      const { bones, root } = view.model.rig; root.updateWorldMatrix(true, true); z.set(0, 0, 1).applyQuaternion(bones.handR.quaternion); const twist = Math.abs(Math.atan2(z.x, z.z)) * 57.3; seen.add(`${who} ${name}`);
      assert.ok(twist < 115, `${who} ${name}: la muñeca gira ${twist.toFixed(0)}°`);
      if (ahead) { bones.handR.getWorldQuaternion(fore); a.set(0, 0, 1).applyQuaternion(fore); const f = a.x * Math.sin(p.yaw) + a.z * Math.cos(p.yaw); assert.ok(f > 0.2, `${who} ${name}: la punta va hacia atrás (${f.toFixed(2)})`); }
    };
    let n = 0; w.run(1.2, step); w.run(0.6, () => { step(); if (p.onGround && p.speed > 3 && n++ % 5 === 0) check('correr', true); });
    w.inp.tap('jump'); w.run(0.7, () => { step(); if (!p.onGround && p.dashT <= 0) check('salto', false); }); w.run(0.8, step);
    w.inp.tap('dash'); let dash = 0; w.run(1.4, () => { step(); if (p.dashT > 0) dash += STEP; if (p.dashT > 0 && dash > 0.08) check('dash', who !== 'espadachin'); });
  }
  assert.equal(seen.size, 9, [...seen].join(', '));
});
