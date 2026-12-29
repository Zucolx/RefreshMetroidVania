// Modelos y animación de los enemigos.
import { CaptainView } from './sunny-view.ts';
import { ArmorView, BatView, CondeView, GhostView } from './castle-enemies.ts';
import { GiantView } from './giant-view.ts';
import { CatView } from './cat-view.ts';
import { BrushView, PhialView } from './lair-enemies.ts';
import { JackView, MarionetteView, MaskView, ShadowView } from './theater-enemies.ts';
import * as THREE from 'three';
import { LOOKS } from '../data/looks.ts';
import { clamp, damp, lerp } from '../core/math.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import type { Game } from '../sim/game.ts';
import { EnemyView } from './enemy-base.ts';
import { FairyView, SpiderView, TreantView } from './forest-view.ts';
import { BugView, GoblinView, SlimeView } from './bog-view.ts';
import { MechaView, ScrapView, SparkView } from './scrap-view.ts';
import { BrambleView, CageView, PaleView, VineTreantView, WitchView } from './thorn-view.ts';
import { FencerView, MothView } from './glade-view.ts';
import { FatLizardView, GolemView, HyenaView, LizardView } from './forge-view.ts';
import { ArmadilloView, EagleView, ScorpionView, TrollView } from './moor-view.ts';
import { CannonView, PiranhaView, PirateView, SharkView } from './harbor-view.ts';
import { OrcView } from './orc-view.ts';
import { FrogView } from './frog-view.ts';
import { MeshBuilder, type Weight } from './geometry.ts';
import { buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { stride } from './player-view.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';

const W0: Weight = [[0, 1]];

/** Escarabajo blindado. */
class BeetleView extends EnemyView {
  private legs: THREE.Group[] = []; private head: THREE.Group; private shell: THREE.Group; private jaws: THREE.Group[] = [];
  constructor(e: Enemy) {
    super(e);
    const S = '#7a1c33', D = '#4d1122', K = '#2a2026', G = '#c5a059';
    const under = new MeshBuilder().add(new THREE.SphereGeometry(1, 16, 10), K, W0, { at: [0, 0.42, -0.02], scale: [0.5, 0.24, 0.62] });
    this.part(this.body, under);
    const sh = new MeshBuilder(), dome = (v: THREE.Vector3) => { if (v.y < 0) v.y *= 0.15; };
    sh.add(new THREE.SphereGeometry(1, 24, 16), S, W0, { at: [0, 0.44, -0.12], scale: [0.6, 0.6, 0.66], deform: dome });
    sh.add(new THREE.TorusGeometry(1, 0.075, 8, 28), G, W0, { at: [0, 0.45, -0.12], rot: [Math.PI / 2, 0, 0], scale: [0.6, 0.66, 0.6] });
    sh.strand([0, 0.6, 0.48], [0, 1.1, -0.1], [0, 0.55, -0.8], [0.018, 0.035, 0.018], G, W0);
    for (const s of [1, -1]) { sh.add(new THREE.SphereGeometry(1, 10, 8), D, W0, { at: [s * 0.3, 0.93, -0.1], scale: [0.12, 0.05, 0.13], rot: [0, 0, -s * 0.5] }); sh.add(new THREE.SphereGeometry(1, 10, 8), D, W0, { at: [s * 0.34, 0.83, -0.42], scale: [0.09, 0.05, 0.1], rot: [-0.5, 0, -s * 0.6] }); }
    this.shell = this.part(this.body, sh);
    const h = new MeshBuilder().add(new THREE.SphereGeometry(1, 16, 12), K, W0, { scale: [0.3, 0.25, 0.27] })
      .strand([0, 0.1, 0.2], [0, 0.3, 0.42], [0, 0.55, 0.38], [0.09, 0.07, 0.008], G, W0);
    for (const s of [1, -1]) h.strand([s * 0.12, 0.18, 0.1], [s * 0.26, 0.42, 0.2], [s * 0.42, 0.42, 0.36], [0.016, 0.013, 0.012], K, W0).add(new THREE.SphereGeometry(0.034, 8, 6), G, W0, { at: [s * 0.42, 0.42, 0.36] });
    this.head = this.part(this.body, h, 0, 0.46, 0.52);
    for (const s of [1, -1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd76a' })); eye.position.set(s * 0.15, 0.06, 0.21); eye.scale.y = 1.2; this.head.add(eye);
      const j = new MeshBuilder().strand([0, 0, 0], [s * 0.1, -0.02, 0.16], [-s * 0.05, -0.02, 0.27], [0.045, 0.04, 0.004], G, W0);
      this.jaws.push(this.part(this.head, j, s * 0.12, -0.12, 0.2));
      for (let i = 0; i < 3; i++) {
        const z = 0.26 - i * 0.34;
        const l = new MeshBuilder().strand([0, 0, 0], [s * 0.34, 0.24, 0], [s * 0.44, -0.36, (1 - i) * 0.12], [0.055, 0.05, 0.022], K, W0, { side: [0, 0, 1] });
        this.legs.push(this.part(this.body, l, s * 0.36, 0.37, z));
      }
    }
  }
  animate(): void {
    this.legs.forEach((l, i) => { const a = this.phase * 5.5 + (i % 2) * Math.PI; l.rotation.y = Math.sin(a) * 0.35; l.rotation.z = Math.max(0, Math.cos(a)) * 0.3 * (i < 3 ? 1 : -1) * (this.e.speed > 0.3 ? 1 : 0); });
    this.body.position.y = Math.abs(Math.sin(this.phase * 5.5)) * 0.035;
    this.head.rotation.y = Math.sin(this.t * 1.7) * 0.16; this.head.rotation.x = Math.sin(this.t * 2.3) * 0.06;
    this.jaws.forEach((j, i) => { j.rotation.y = Math.sin(this.t * 6) * 0.16 * (i ? -1 : 1); });
    this.shell.scale.setScalar(1 + Math.sin(this.t * 2.2) * 0.008);
  }
}

class WolfView extends EnemyView {
  private torso: THREE.Group; private neck: THREE.Group; private head: THREE.Group; private jaw: THREE.Group; private tail: THREE.Group; private tail2: THREE.Group;
  private legs: { up: THREE.Group; low: THREE.Group; front: boolean; side: number }[] = [];
  private crouch = 0; private open = 0; private look = 0;
  constructor(e: Enemy) {
    super(e);
    const F = '#59627a', D = '#3a4157', L = '#c9cede', K = '#1e1e26';
    this.torso = new THREE.Group(); this.torso.position.y = 0.84; this.body.add(this.torso);
    // Tronco a lo largo de z: pecho profundo y cintura fina
    const b = new MeshBuilder();
    const sec = (z: number, y: number, rx: number, ry: number) => ({ y: z, z: -y, rx, rz: ry, w: W0 });
    b.tube([sec(0.52, 0.06, 0.14, 0.17), sec(0.4, 0.02, 0.24, 0.29), sec(0.2, -0.01, 0.26, 0.31), sec(-0.1, 0.03, 0.2, 0.23), sec(-0.35, 0.05, 0.185, 0.2), sec(-0.56, 0.05, 0.2, 0.21), sec(-0.7, 0.05, 0.11, 0.12)], F, { seg: 16 });
    const bg = b; // el tubo se construye en vertical y se tumba
    const torsoMesh = this.part(this.torso, bg); torsoMesh.rotation.x = Math.PI / 2;
    // Crin: mechones por el lomo y el cuello
    const mane = new MeshBuilder();
    for (let i = 0; i < 7; i++) for (const s of i % 2 ? [-1, 1] : [0, -1.6, 1.6]) { const z = 0.5 - i * 0.17, w = 0.085 * (1 - i * 0.07); mane.strand([s * w, 0.2 - i * 0.008, z], [s * w * 1.5, 0.36 - i * 0.02, z - 0.1], [s * w * 1.7, 0.37 - i * 0.025, z - 0.28], [0.09, 0.06, 0.003], i < 5 ? D : F, W0, { flat: 0.6 }); }
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) mane.strand([s * 0.18, 0.05 - i * 0.12, 0.42], [s * 0.3, -0.02 - i * 0.12, 0.36], [s * 0.29, -0.13 - i * 0.12, 0.2], [0.09, 0.07, 0.003], i === 1 ? L : F, W0, { flat: 0.6 });
    mane.strand([0, -0.18, 0.44], [0, -0.36, 0.44], [0, -0.42, 0.28], [0.12, 0.09, 0.003], L, W0);
    this.part(this.torso, mane);
    this.neck = this.part(this.torso, new MeshBuilder().strand([0, -0.05, -0.06], [0, 0.1, 0.12], [0, 0.24, 0.26], [0.23, 0.19, 0.15], F, W0).strand([0, -0.12, 0.06], [0, 0, 0.24], [0, 0.12, 0.3], [0.13, 0.12, 0.06], L, W0), 0, 0.06, 0.42);
    const h = new MeshBuilder()
      .add(new THREE.SphereGeometry(1, 16, 12), F, W0, { at: [0, 0.03, 0.02], scale: [0.2, 0.175, 0.21] })
      .strand([0, 0.015, 0.12], [0, 0.0, 0.3], [0, -0.02, 0.44], [0.125, 0.09, 0.055], F, W0).strand([0, -0.045, 0.14], [0, -0.05, 0.3], [0, -0.05, 0.43], [0.095, 0.068, 0.045], L, W0)
      .add(new THREE.SphereGeometry(1, 10, 8), K, W0, { at: [0, 0.015, 0.475], scale: [0.045, 0.035, 0.03] });
    for (const s of [1, -1]) {
      h.strand([s * 0.1, 0.14, -0.02], [s * 0.15, 0.3, -0.03], [s * 0.15, 0.42, -0.08], [0.085, 0.06, 0.003], D, W0, { flat: 0.5 });
      h.strand([s * 0.15, 0, 0.02], [s * 0.27, -0.03, -0.06], [s * 0.28, -0.13, -0.2], [0.1, 0.07, 0.003], L, W0, { flat: 0.6 });
      for (const [z, l] of [[0.41, 0.08], [0.33, 0.05]]) h.strand([s * 0.045, -0.05, z], [s * 0.05, -0.08, z], [s * 0.045, -0.07 - l, z], [0.014, 0.011, 0.001], '#fffdf5', W0);
    }
    this.head = this.part(this.neck, h, 0, 0.29, 0.3);
    for (const s of [1, -1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffcf3a' })); eye.position.set(s * 0.115, 0.065, 0.175); eye.scale.set(1.2, 0.65, 0.8); eye.rotation.z = s * 0.5; this.head.add(eye);
      // Desde que el Ojo los miró, la pupila en rombo
      const pupil = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#12040e' })); pupil.scale.set(0.0085, 0.024, 0.012); pupil.position.set(s * 0.125, 0.066, 0.198); pupil.rotation.y = s * 0.55; this.head.add(pupil); }
    this.jaw = this.part(this.head, new MeshBuilder().strand([0, 0, 0], [0, -0.025, 0.14], [0, -0.01, 0.29], [0.075, 0.055, 0.03], L, W0), 0, -0.09, 0.12);
    const tl = new MeshBuilder().strand([0, 0, 0], [0, 0.04, -0.16], [0, 0.02, -0.34], [0.07, 0.12, 0.12], F, W0);
    this.tail = this.part(this.torso, tl, 0, 0.1, -0.64);
    this.tail2 = this.part(this.tail, new MeshBuilder().strand([0, 0, 0.04], [0, 0.03, -0.18], [0, 0.02, -0.44], [0.12, 0.13, 0.003], L, W0), 0, 0.02, -0.32);
    for (const front of [true, false]) for (const s of [1, -1]) {
      const up = this.part(this.torso, new MeshBuilder().add(new THREE.SphereGeometry(1, 12, 10), F, W0, { at: [0, -0.1, front ? 0 : 0.03], scale: [0.105, front ? 0.24 : 0.27, front ? 0.15 : 0.2] }).strand([0, -0.18, 0], [0, -0.32, front ? -0.02 : 0.05], [0, -0.44, front ? -0.03 : 0], [0.09, 0.065, 0.058], F, W0), s * 0.17, front ? -0.02 : 0.02, front ? 0.34 : -0.5);
      const low = this.part(up, new MeshBuilder().strand([0, 0.03, 0], [0, -0.16, front ? 0.01 : -0.06], [0, -0.35, front ? 0.03 : 0.01], [0.058, 0.044, 0.045], D, W0).add(new THREE.SphereGeometry(1, 10, 8), L, W0, { at: [0, -0.385, front ? 0.08 : 0.06], scale: [0.068, 0.042, 0.105] }), 0, -0.42, front ? -0.03 : 0);
      this.legs.push({ up, low, front, side: s });
    }
  }
  animate(dt: number, g: Game): void {
    const e = this.e, sp = e.speed, air = !e.onGround, run = clamp(sp / 9, 0, 1), k = this.phase * (sp > 5 ? 2.1 : 3.4);
    const wind = e.state === 'windup', bite = e.state === 'bite', howl = e.state === 'howl';
    this.crouch = damp(this.crouch, wind ? 1 : 0, 16, dt); this.open = damp(this.open, bite ? 1 : howl ? 0.6 : wind ? 0.45 : 0, 24, dt); this.look = damp(this.look, howl ? 1 : 0, 6, dt);
    for (const l of this.legs) {
      // Galope: delanteras y traseras casi a la par; al paso, en diagonal.
      const ph = sp > 5 ? k + (l.front ? 0 : 2.4) + l.side * 0.3 : k + (l.front === l.side > 0 ? 0 : Math.PI);
      const amp = sp > 0.3 ? lerp(0.35, 0.95, run) : 0, a = Math.sin(ph) * amp, fold = Math.max(0, Math.cos(ph)) * amp * 1.3;
      l.up.rotation.x = air ? (l.front ? -0.9 : 0.8) : -a + this.crouch * (l.front ? -0.35 : 0.3);
      l.low.rotation.x = air ? (l.front ? 0.5 : 0.35) : (l.front ? fold : fold * 0.9) + this.crouch * (l.front ? 0.6 : -0.15);
    }
    this.torso.position.y = 0.84 - this.crouch * 0.16 + (sp > 5 ? Math.sin(k + 0.6) * 0.06 : Math.sin(this.t * 2.4) * 0.008);
    this.torso.rotation.x = (sp > 5 && !air ? Math.sin(k) * 0.1 : 0) + this.crouch * 0.16 - this.look * 0.22 + (air ? clamp(-e.vel.y * 0.03, -0.4, 0.4) : 0);
    const hunting = e.state !== 'idle' && e.state !== 'return';
    this.neck.rotation.x = (hunting ? 0.3 : 0.05) - this.look * 0.75 + this.crouch * 0.25; this.head.rotation.x = (hunting ? -0.1 : 0.12) - this.look * 0.7 - this.open * 0.25;
    this.head.rotation.y = e.state === 'idle' ? Math.sin(this.t * 0.7) * 0.35 : 0;
    this.jaw.rotation.x = this.open * 0.75;
    this.tail.rotation.x = 0.55 - run * 0.55 - this.crouch * 0.5; this.tail.rotation.y = Math.sin(this.t * (hunting ? 7 : 3)) * 0.2; this.tail2.rotation.y = Math.sin(this.t * (hunting ? 7 : 3) - 0.9) * 0.3;
    void g;
  }
}

/** Tirador: humanoide menudo con el esqueleto común. */
class ShooterView extends EnemyView {
  private m: HumanoidModel; private pose: Pose = { ...REST }; private orb: THREE.Mesh; private charge = 0; private recoil = 0; private was = '';
  constructor(e: Enemy) {
    super(e);
    this.m = buildHumanoid(LOOKS.tirador); this.body.add(this.m.group); this.mats.push(...this.m.materials);
    this.orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), new THREE.MeshBasicMaterial({ color: '#c77dff' })); this.orb.position.set(0, 1.05, 0.5); this.body.add(this.orb);
  }
  animate(dt: number): void {
    const e = this.e, T: Pose = { ...REST }, set = (o: Partial<Pose>) => Object.assign(T, o), aim = e.state === 'aim', sin = Math.sin(e.yaw), cos = Math.cos(e.yaw);
    const vx = e.vel.x * cos - e.vel.z * sin, vz = e.vel.x * sin + e.vel.z * cos;
    if (this.was === 'aim' && e.state !== 'aim') this.recoil = 1; this.was = e.state; this.recoil = damp(this.recoil, 0, 7, dt); this.charge = damp(this.charge, aim ? 1 : 0, aim ? 6 : 30, dt);
    set({ hy: -0.06 + Math.sin(this.t * 2) * 0.008, Lx: 0.06, Ly: -0.2, Lz: 0.22, Rx: -0.06, Ry: -0.2, Rz: 0.22, Le: 0.8, Re: 0.8, bx: 0, by: -1, bz: 0.2 });
    if (!e.onGround) set({ hy: 0, ly: 0.35, lz: 0.2, lp: 0.5, ry: 0.15, rz: -0.25, rp: 1, Lx: 0.35, Ly: 0.05, Rx: -0.35, Ry: 0.05, Lz: 0, Rz: 0 });
    else if (e.speed > 0.6) stride(this.phase / 0.55, vx / e.speed, vz / e.speed, 0.26, 0.13, 0.07, T);
    if (aim) set({ hy: -0.13, lz: 0.2, rz: -0.18, Lx: -0.06, Ly: -0.06, Lz: 0.36, Rx: 0.06, Ry: -0.06, Rz: 0.36, sPitch: 0.1 });
    if (this.recoil > 0.05) { T.sPitch -= this.recoil * 0.5; T.Lz -= this.recoil * 0.2; T.Rz -= this.recoil * 0.2; T.Ly += this.recoil * 0.2; T.Ry += this.recoil * 0.2; }
    if (e.stun > 0) set({ sPitch: 0.35, nPitch: 0.4, Ly: -0.42, Ry: -0.42, Lz: 0.1, Rz: 0.1, hy: -0.16 });
    const f = 1 - Math.exp(-18 * dt); for (const k of KEYS) this.pose[k] += (T[k] - this.pose[k]) * f;
    applyPose(this.m.rig, this.pose);
    this.orb.scale.setScalar(0.45 + this.charge * 0.9 + Math.sin(this.t * 20) * 0.06); this.orb.position.y = 1.0 + Math.sin(this.t * 2.6) * 0.03; this.orb.visible = e.stun <= 0;
  }
}

export type { EnemyView };
export function enemyView(e: Enemy): EnemyView {
  switch (e.type) {
    case 'wolf': return new WolfView(e); case 'shooter': return new ShooterView(e); case 'treant': return new TreantView(e);
    case 'sunny': return new CaptainView(e); case 'bat': return new BatView(e); case 'ghost': return new GhostView(e); case 'armor': return new ArmorView(e); case 'conde': return new CondeView(e); case 'marioneta': return new MarionetteView(e); case 'sombra': return new ShadowView(e); case 'mascara': return new MaskView(e); case 'payaso': return new JackView(e); case 'titere': return new GiantView(e); case 'gato': return new CatView(e); case 'frasco': return new PhialView(e); case 'cepillo': return new BrushView(e); case 'bramble': return new BrambleView(e); case 'vinetreant': return new VineTreantView(e); case 'palegob': return new PaleView(e); case 'witch': return new WitchView(e); case 'cage': return new CageView(e); case 'lizard': return new LizardView(e); case 'golem': return new GolemView(e); case 'hyena': return new HyenaView(e); case 'fatlizard': return new FatLizardView(e); case 'armadillo': return new ArmadilloView(e); case 'troll': return new TrollView(e); case 'eagle': return new EagleView(e); case 'scorpion': return new ScorpionView(e); case 'pirata': return new PirateView(e); case 'canonero': return new CannonView(e); case 'pirana': return new PiranhaView(e); case 'tiburon': return new SharkView(e);
    case 'scrapbot': return new ScrapView(e); case 'sparkgob': return new SparkView(e); case 'mecha': return new MechaView(e);
    case 'spider': case 'spiderling': return new SpiderView(e); case 'fairy': case 'blackFairy': return new FairyView(e); case 'orc': return new OrcView(e); case 'moth': return new MothView(e); case 'fencer': return new FencerView(e); case 'goblin': return new GoblinView(e); case 'greenSlime': return new SlimeView(e); case 'bug': return new BugView(e); case 'frog': return new FrogView(e);
    default: return new BeetleView(e);
  }
}
