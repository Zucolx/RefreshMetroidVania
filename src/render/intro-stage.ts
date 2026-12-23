// Decorados de la introducción: las bestias que brotan de la tierra bajo la
// mirada del Ojo y el campo donde descansan quienes intentaron cerrarlo.
import * as THREE from 'three';
import { EYE, INTRO } from '../data/story.ts';
import { clamp, smooth, type V3 } from '../core/math.ts';
import type { Game } from '../sim/game.ts';
import { createEnemy } from '../sim/enemies/types.ts';
import type { EnemyType } from '../sim/level.ts';
import { StaticKit } from './static-kit.ts';
import { toon } from './toon.ts';
import { enemyView, type EnemyView } from './enemy-view.ts';
import type { OpenWorld } from './open-world.ts';

type Shot = { pos: V3; look: V3; cut: boolean };
/** Prado despejado con el Ojo de frente. */
const FIELD = [57, -50] as const, GRAVES = [82, -88] as const;
const F = (() => { const l = Math.hypot(EYE[0], EYE[2]); return [EYE[0] / l, EYE[2] / l] as const; })();
/** Bestias: tipo, a la derecha, hacia delante y cuándo brotan. */
const BEASTS: [EnemyType, number, number, number][] = [['wolf', -2.1, 0.4, 0.2], ['orc', 0.6, 3.2, 0.9], ['wolf', 2.5, 1.2, 0.5], ['treant', -4.6, 4.2, 1.3], ['goblin', 4.4, 3.6, 1.1], ['patroller', -1.4, 5, 1.7]];

export class IntroStage {
  readonly group = new THREE.Group();
  private beasts: { v: EnemyView; x: number; y: number; z: number; at: number }[] = []; private dirt: THREE.Mesh[] = []; private graves: THREE.Group | null = null;
  constructor(g: Game, scene: THREE.Scene) {
    scene.add(this.group); const h = (x: number, z: number) => g.level.height(x, z), side = [F[1], -F[0]] as const, k = new StaticKit();
    for (const [type, r, f, at] of BEASTS) {
      const x = FIELD[0] + side[0] * r + F[0] * f, z = FIELD[1] + side[1] * r + F[1] * f, e = createEnemy(g, { type, x, z }); g.physics.remove(e.capsule); e.onGround = true; e.yaw = Math.atan2(-F[0], -F[1]) + r * 0.09; const v = enemyView(e); this.group.add(v.group); this.beasts.push({ v, x, y: h(x, z), z, at });
      const d = new StaticKit(); for (let i = 0; i < 11; i++) { const a = i * 0.571, q = 0.55 + (i % 3) * 0.12; d.add(new THREE.DodecahedronGeometry(0.17 + (i % 4) * 0.045), i % 2 ? '#6a4a34' : '#54382a', [Math.sin(a) * q, 0.02, Math.cos(a) * q], [i, i * 2, i], { top: '#7d5a40' }); } const m = new THREE.Mesh(d.build(), toon({ vertexColors: true })); m.position.set(x, h(x, z), z); m.castShadow = m.receiveShadow = true; this.group.add(m); this.dirt.push(m);
    }
    // Espadas clavadas, yelmos y una lanza: nadie volvió a por ellas
    for (let i = 0; i < 26; i++) {
      const f = 1.6 + i * 0.95 + Math.sin(i * 5) * 0.4, r = Math.sin(i * 2.4) * (1.6 + i * 0.34), x = GRAVES[0] + side[0] * r + F[0] * f, z = GRAVES[1] + side[1] * r + F[1] * f, y = h(x, z), tilt = Math.sin(i * 3.7) * 0.22, S = 1.05 + (i % 3) * 0.12; if (Math.abs(r) < 0.7 && f < 4) continue;
      k.at(x, y, z, Math.atan2(F[0], F[1]) + Math.sin(i * 1.7) * 0.7, S); k.add(new THREE.SphereGeometry(0.42, 12, 6).scale(1.25, 0.34, 0.8), '#6f7f52', [0, 0, 0.1], undefined, { top: '#8b9a62' });
      if (i % 5 === 4) { k.cyl(0.03, 0.03, 2.3, '#6b4f33', [0, 1.05, 0], [tilt, 0, tilt * 0.7], 7); k.add(new THREE.ConeGeometry(0.07, 0.34, 6), '#8f98b0', [-Math.sin(tilt * 0.7) * 1.2, 2.32, Math.sin(tilt) * 1.2], [tilt, 0, tilt * 0.7]); }
      else { k.sub(() => { k.box(0.085, 1.0, 0.022, '#8f98b0', [0, 0.36, 0], undefined, { top: '#c6cede' }); k.box(0.4, 0.06, 0.07, '#a8873f', [0, 0.88, 0]); k.cyl(0.024, 0.028, 0.24, '#5a4030', [0, 1.02, 0], undefined, 8); k.ball(0.045, '#a8873f', [0, 1.16, 0], undefined, 8); }, [0, 0, 0], [tilt, 0, tilt * 0.8]); if (i % 3 === 0) k.add(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), '#7e879c', [0.06, 0.82, 0.05], [0.25, 0.6, tilt], { top: '#aab4c8' }); }
      if (i % 4 === 1) { k.add(new THREE.PlaneGeometry(0.26, 0.62, 2, 4), '#8d2c45', [0, 0.62, 0.05], [0.15, 0, tilt]); }
    }
    this.graves = new THREE.Group(); const m = new THREE.Mesh(k.build(), toon({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; this.graves.add(m); this.group.add(this.graves);
  }
  /** Coloca el decorado de la viñeta y devuelve el encuadre. */
  show(it: { i: number; s: number }, g: Game, w: OpenWorld, dt: number): Shot {
    const k = INTRO[it.i][1], s = it.s, t = Math.min(16, s), H = (x: number, z: number) => g.level.height(x, z), shot = (x: number, y: number, z: number, lx: number, ly: number, lz: number): Shot => ({ pos: { x, y, z }, look: { x: lx, y: ly, z: lz }, cut: true }), E = (v: number) => smooth(clamp(v, 0, 1));
    for (const b of this.beasts) b.v.group.visible = k === 'beasts'; for (const d of this.dirt) d.visible = k === 'beasts'; this.graves!.visible = k === 'graves';
    w.stage = k === 'sky' ? { reveal: 0, doom: 0.12 * E(s / 5), open: 1 } : k === 'eye' ? { reveal: E(s / 1.2), doom: 0.35 + 0.6 * E(s / 2), open: 0.03 + 1.02 * E((s - 1) / 2.2), size: 0.118, look: [0, -0.15] } : k === 'beasts' ? { reveal: 1, doom: 0.86, open: 1.12, size: 0.112, look: [-0.05, -0.9] } : k === 'graves' ? { reveal: 0.82, doom: 0.72, open: 1, size: 0.112, look: [0, -0.7] } : { reveal: 0, doom: 0, open: 1 };
    if (k === 'sky') return shot(-40 + t, 60, -120, 0, 86 - t * 1.6, 60);
    if (k === 'eye') { const y = 30 + t * 0.25; return shot(40 + F[0] * t * 0.8, y, -80 + F[1] * t * 0.8, 40 + F[0] * 100, y + 27, -80 + F[1] * 100); }
    if (k === 'beasts') {
      for (const b of this.beasts) { const q = E((s - b.at) / 1.1), tall = b.v.e.height * b.v.e.scale + 0.5; b.v.e.pos = { x: b.x + Math.sin(s * 40) * 0.03 * (1 - q) * (s > b.at ? 1 : 0), y: b.y - tall * (1 - q), z: b.z }; b.v.update(dt, dt, g); b.v.group.visible = s > b.at; } this.dirt.forEach((d, i) => { const q = E((s - this.beasts[i].at) / 0.5); d.scale.set(q, q * 1.3, q); d.visible = q > 0.01; });
      const x = FIELD[0] - F[0] * (5.6 - t * 0.12), z = FIELD[1] - F[1] * (5.6 - t * 0.12), y = H(x, z) + 0.95; return shot(x, y, z, x + F[0] * 20, y + 3.1, z + F[1] * 20);
    }
    if (k === 'graves') { const x = GRAVES[0] - F[0] * (3 - t * 0.22), z = GRAVES[1] - F[1] * (3 - t * 0.22), y = H(x, z) + 1.05; return shot(x, y, z, x + F[0] * 20, y + 3.0, z + F[1] * 20); }
    return shot(26 - t * 1.4, 19 - t * 0.3, -172, 0, 9, -116);
  }
  end(scene: THREE.Scene, w: OpenWorld): void { scene.remove(this.group); w.stage = null; }
}
