import * as THREE from 'three';
import { LOOKS } from '../data/looks.ts';
import { clamp, damp, easeOut, lerp, smooth, wrap } from '../core/math.ts';
import { CONFIG as C } from '../data/config.ts';
import type { Attack } from '../sim/kits/kit.ts';
import type { Game } from '../sim/game.ts';
import { CHAR_IDS, type CharId } from '../data/characters.ts';
import type { Mood } from './head.ts';
import { buildHumanoid, buildShield, buildSword, type HumanoidModel, type Look } from './humanoid.ts';
import { applyPose, arm, KEYS, REST, type Pose } from './pose.ts';
import { Chain } from './springs.ts';
import { held } from './npc-view.ts';
import { buildBroom, buildGale, buildRocket, buildWave } from './rides.ts';
import { MouseParts } from './lair-props.ts';
import { elfEars, rapier } from './glade-view.ts';
import type { Duelist } from '../sim/kits/duelist.ts';
import { halo } from './props-view.ts';
import { Trail } from './trail.ts';
import { buildBrush, buildStaff, ChainView } from './weapons.ts';
import { HUE_COLORS } from '../sim/paint.ts';
import type { Painter } from '../sim/kits/painter.ts';
import { jelly } from './bog-view.ts';
import type { Metal } from '../sim/kits/metal.ts';
import type { WolfDragon } from '../sim/kits/wolfdragon.ts';
import { dressWolf, wolfPose, type WolfParts } from './wolf-view.ts';
import type { Sunny } from '../sim/kits/sunny.ts';
import type { Clockmaker } from '../sim/kits/clockmaker.ts';
import type { Puppeteer } from '../sim/kits/puppeteer.ts';
import { SILK_IDLE, silkAttack, silkCharge, silkFeed, SilkFx, silkGlide, silkPull, WeaverParts } from './silk-view.ts';
import { buildGear, CLOCK_IDLE, clockAttack, ClockArms, clockCharge, clockRide, GEAR_R, KEY } from './clock-view.ts';
import { CUTLASS, RainbowParrot, SunnyArms, sunnyAttack, sunnyCharge } from './sunny-view.ts';
import { Bolts, MetalView } from './metal-view.ts';
import { actPose, type Act } from './idle-pose.ts';
import { IdleProps } from './idle-props.ts';

const RAINBOW = ['#ff4a4a', '#ff9a3a', '#ffe23a', '#5ae86a', '#4aa8ff', '#a86aff'];
const SPARKS = ['#7fd8ff', '#c08bff', '#ffffff'];
const swing = (a: number, tilt: number) => ({ bx: Math.sin(a) * Math.cos(tilt), by: Math.sin(tilt), bz: Math.cos(a) * Math.cos(tilt) });
/** Mano de la espada sobre un arco: ángulo horizontal (0 = al frente, + = izquierda), altura y extensión. */
const reach = (a: number, y: number, r = 0.42) => ({ Rx: 0.1 + Math.sin(a) * r, Ry: y, Rz: Math.cos(a) * r });

/** Zancada: el pie apoya de delante atrás y vuelve por el aire. */
export function stride(phase: number, dirX: number, dirZ: number, S: number, lift: number, side: number, out: Partial<Pose>): void {
  for (const L of [true, false]) {
    const a = (((phase + (L ? 0 : Math.PI)) / (Math.PI * 2)) % 1 + 1) % 1, st = 0.42;
    let k: number, y: number, p: number;
    if (a < st) { const t = a / st; k = lerp(1, -1, t); y = 0; p = lerp(-0.3, 0.55, t * t); }
    else { const t = (a - st) / (1 - st); k = -Math.cos(t * Math.PI); y = Math.sin(t * Math.PI) ** 0.8 * lift * (1 + 0.5 * (1 - t)); p = lerp(1.15, -0.35, smooth(t)); }
    const x = (L ? side : -side) + dirX * k * S, z = dirZ * k * S * (k < 0 ? 1.15 : 0.95);
    if (L) { out.lx = x; out.lz = z; out.ly = y; out.lp = p * dirZ; out.lt = 0.05; } else { out.rx = x; out.rz = z; out.ry = y; out.rp = p * dirZ; out.rt = -0.05; }
  }
}

/** Guardia de combate: piernas abiertas, el pie de atrás girado hacia fuera. */
const STANCE: Partial<Pose> = { lx: 0.15, lz: 0.22, lt: 0.12, rx: -0.17, rz: -0.24, rt: -0.75 }, SWITCH: Partial<Pose> = { rx: -0.15, rz: 0.24, rt: -0.12, lx: 0.17, lz: -0.24, lt: 0.75 };
/** Dash: brazos del todo estirados hacia atrás, recogidos junto al tronco; el arma sigue la línea del brazo. */
const DASH: Partial<Pose> = { hx: 0, hYaw: 0, hRoll: 0, sYaw: 0, sRoll: 0, nYaw: 0, Lx: 0.005, Ly: -0.45, Lz: -0.25, Le: 0.2, Rx: -0.005, Ry: -0.45, Rz: -0.25, Re: 0.2, bx: -0.13, by: -0.93, bz: -0.33 };
/** Con bastón o brocha: el brazo recto junto al costado y la punta por delante, igual que al correr. */
const DASH_POLE: Partial<Pose> = { Rx: -0.03, Ry: -0.48, Rz: -0.09, bx: 0, by: 0.62, bz: 0.78 };
/** Con el pecho girado `turn`, llevar la mano y la punta de la ropera al frente. */
const ahead = (turn: number, r: number, y: number, tip: number): Partial<Pose> => ({ Rx: -Math.sin(turn) * r, Ry: y, Rz: Math.cos(turn) * r, bx: -Math.sin(turn), by: tip, bz: Math.cos(turn) });
/** Guardia de esgrima: de perfil, brazo libre atrás y punta al frente. */
const FENCE: Partial<Pose> = { hy: -0.1, hYaw: 0.75, sYaw: 0.2, nYaw: -0.9, sPitch: 0.04, lx: 0.1, lz: -0.26, lt: 0.9, rx: -0.02, rz: 0.28, rt: -0.7, ...ahead(0.95, 0.33, -0.1, 0.2), Re: 0.5, Lx: 0.16, Ly: 0.12, Lz: -0.3, Le: 1 };
interface Body { model: HumanoidModel; pose: Pose; chains: Chain[] }
/** Postura de reposo de quien no lleva espada. */
export const STAND: Record<CharId, Partial<Pose>> = {
  espadachin: {}, maga: { Rx: -0.2, Ry: -0.2, Rz: 0.2, Re: 0.5, bx: 0, by: 1, bz: 0.12, Lx: 0.07, Ly: -0.42, Lz: 0.09, Le: 0.5, hYaw: -0.1, sYaw: 0.05 },
  artificiero: { Lx: 0.13, Ly: -0.35, Lz: 0.03, Le: 1, Rx: -0.11, Ry: -0.44, Rz: 0.06, Re: 0.6, lx: 0.15, rx: -0.16, sPitch: 0.01 },
  rosa: { sPitch: 0.03, nPitch: -0.02, Lx: 0.12, Ly: -0.42, Lz: 0.06, Le: 0.6, Rx: -0.1, Ry: -0.2, Rz: 0.2, Re: 0.6, bx: 0.1, by: 1, bz: -0.25, hRoll: 0.05 },
  // Las manos enfrentadas a la altura del pecho: entre ellas salta la corriente
  metal: { sPitch: 0.03, nPitch: 0.03, Lx: 0.07, Ly: -0.2, Lz: 0.25, Le: 0.8, Rx: -0.07, Ry: -0.2, Rz: 0.25, Re: 0.8, hYaw: 0, sYaw: 0, nYaw: 0 },
  // De perfil, la mano libre en la cadera y la punta baja
  esgrimista: { hYaw: 0.25, sYaw: 0.1, nYaw: -0.32, sPitch: -0.02, hRoll: 0.03, Lx: 0.13, Ly: -0.36, Lz: 0.01, Le: 1, Rx: -0.16, Ry: -0.33, Rz: 0.13, Re: 0.5, bx: -0.18, by: -0.52, bz: 0.83, lx: 0.12, lz: -0.05, lt: 0.55, rx: -0.09, rz: 0.08, rt: -0.2 },
  // Encorvado, con las zarpas colgando y la cabeza por delante
  lobodragon: { hy: -0.1, hx: 0, hYaw: 0, hRoll: 0, sYaw: 0, sRoll: 0, nYaw: 0, sPitch: 0.36, nPitch: -0.33, lx: 0.16, lz: 0.09, lt: 0.35, rx: -0.16, rz: -0.09, rt: -0.42, Lx: 0.16, Ly: -0.4, Lz: 0.13, Le: 0.85, Rx: -0.16, Ry: -0.4, Rz: 0.13, Re: 0.85, bx: 0, by: -0.6, bz: 0.8 },
  // Una mano en la cadera, el peso en una pierna y la espada baja
  sunny: { hx: 0.02, hRoll: 0.05, hYaw: -0.1, sRoll: -0.05, sPitch: -0.01, nYaw: 0.08, Lx: 0.14, Ly: -0.34, Lz: 0.0, Le: 1, Rx: -0.13, Ry: -0.38, Rz: 0.12, Re: 0.5, bx: -0.3, by: -0.4, bz: 0.85, lx: 0.09, lz: 0.02, lt: 0.2, rx: -0.15, rz: 0.03, rt: -0.45 },
  relojero: CLOCK_IDLE, titiritero: SILK_IDLE,
  alquimista: { hy: -0.03, sPitch: 0.12, nPitch: 0.02, nYaw: -0.06, Lx: 0.08, Ly: -0.42, Lz: 0.05, Le: 0.6, Rx: -0.05, Ry: -0.15, Rz: 0.24, Re: 0.6 },
};

export class PlayerView {
  private bodies = {} as Record<CharId, Body>; private who: CharId = 'espadachin';
  get model(): HumanoidModel { return this.bodies[this.who].model; }
  get group(): THREE.Group { return this.model.group; }
  private get pose(): Pose { return this.bodies[this.who].pose; }
  private get chains(): Chain[] { return this.bodies[this.who].chains; }
  private staff = buildStaff(); private brush = buildBrush(); private flask = held('alquimista')!; private goo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 26, 18), jelly('#ff8ac0', '#ffe0f0')); private links: ChainView;
  private sword = buildSword(); private foil = rapier(); private gleam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.028, 1.1, 8).translate(0, 0.7, 0), new THREE.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); private point = halo('#9fe6ff', 0.8, 0);
  private shield = buildShield();
  readonly thrown = buildShield(); private under = { rocket: buildRocket(), hover: buildGale(), surf: buildWave(), wave: buildWave(true), mar: buildWave(false, true), broom: buildBroom(), gear: buildGear() }; /** Rayos de todo el juego (los usa también `Effects`). */ readonly bolts = new Bolts(); private liquid: MetalView; private gooMetal = false; private beast: WolfParts; private quad = 0; private proneH = 0.64;
  readonly silk: SilkFx; private weaver: WeaverParts; private clock: ClockArms; private arms: SunnyArms; private parrot = new RainbowParrot(); private trail: Trail;
  private t = 0;
  private lean = 0; private bank = 0; private lastYaw = 0;
  private flipT = 1; private flipDir = 1;
  private blinkT = 2;
  private air = 0;
  private base = new THREE.Vector3(); private tip = new THREE.Vector3();
  private shadowBlend = 0; private afloat = 0;
  opacity = 1; private skin = '';

  constructor(scene: THREE.Scene) {
    const o = { gravity: 26, drag: 2.3, back: 0.12, flutter: 1 }, so = { ...o, gravity: 16, back: 0.3, flutter: 1.5 };
    for (const id of CHAR_IDS) {
      const look: Look = LOOKS[id], model = buildHumanoid(look), rig = model.rig, chains: Chain[] = [];
      if (look.cape) chains.push(new Chain(rig, ['capeL1', 'capeL2', 'capeL3', 'capeL4'], o), new Chain(rig, ['capeR1', 'capeR2', 'capeR3', 'capeR4'], o));
      if (look.scarf) chains.push(new Chain(rig, ['scarfL1', 'scarfL2', 'scarfL3'], so), new Chain(rig, ['scarfR1', 'scarfR2', 'scarfR3'], so));
      this.bodies[id] = { model, pose: { ...REST }, chains }; model.group.visible = false; scene.add(model.group);
    }
    this.links = new ChainView(scene); this.links.hide(); this.bodies.maga.model.rig.bones.handR.add(this.staff.group); this.bodies.rosa.model.rig.bones.handR.add(this.brush.group); this.bodies.alquimista.model.rig.bones.handR.add(this.flask); { const E = this.bodies.esgrimista.model.rig.bones; E.handR.add(this.foil); E.head.add(elfEars(LOOKS.esgrimista.skin)); this.point.position.y = 1.25; this.foil.children[0].add(this.gleam, this.point); } this.beast = dressWolf(this.bodies.lobodragon.model); this.goo.visible = false; scene.add(this.goo); this.arms = new SunnyArms(this.bodies.sunny.model); this.arms.show('espada', false); this.clock = new ClockArms(this.bodies.relojero.model); this.clock.show('llave', 0, 0); this.silk = new SilkFx(scene); this.weaver = new WeaverParts(this.bodies.titiritero.model); scene.add(this.parrot.g);
    this.model.rig.bones.handR.add(this.sword.group);
    this.shield.visible = false; this.thrown.visible = false;
    this.model.rig.root.add(this.shield);
    scene.add(this.thrown); for (const u of Object.values(this.under)) { u.g.visible = false; scene.add(u.g); }
    this.stage = scene; this.trail = new Trail(scene); this.liquid = new MetalView(scene, this.bolts); scene.add(this.bolts.mesh);
  }

  flip(dir: number): void { this.flipT = 0; this.flipDir = dir; }

  // --- Para dibujar también al resto del equipo (`crew.ts`) ---
  /** Orejas y cola que salen dentro de la casa de la bruja. */ private mice: Partial<Record<CharId, MouseParts>> = {};
  /** Encogido (o no): lo llevan todos los del equipo a la vez. */
  shrink(on: boolean, t: number, run: number): void { for (const id of CHAR_IDS) { let m = this.mice[id]; if (!m) { if (!on) continue; const b = this.bodies[id].model.rig.bones, L: Look = LOOKS[id]; m = this.mice[id] = new MouseParts('#b09a90', L.hat ? 0.3 : 0.235, L.hat ? 0.13 : 0.105); b.head.add(m.ears); m.tail.position.set(0, 0.02, -0.13); b.hips.add(m.tail); } m.set(on); if (on) m.update(t, run); } }
  private rests: Partial<Record<CharId, IdleProps>> = {}; private stage!: THREE.Scene; private gaze = 0;
  body(id: CharId): Body { return this.bodies[id]; }
  private weapon(id: CharId): THREE.Object3D | null { return id === 'espadachin' ? this.sword.group : id === 'maga' ? this.staff.group : id === 'rosa' ? this.brush.group : id === 'alquimista' ? this.flask : id === 'esgrimista' ? this.foil : id === 'sunny' ? this.arms.sword : id === 'relojero' ? this.clock.key : null; }
  /** Lo que saca cada uno al descansar. */
  props(id: CharId): IdleProps { return (this.rests[id] ??= new IdleProps(this.stage, id, this.bodies[id].model, this.bolts, this.weapon(id))); }
  arm(id: CharId, on: boolean): void { const w = this.weapon(id); if (w) w.visible = on; }
  /** Cola, mandíbula y camiseta del Lobo-Dragón cuando no es el protagonista. */
  dress(id: CharId, dt: number, t: number, o: { gape: number; torn: boolean; sewn: number; hang?: number }): void { if (id === 'titiritero') this.weaver.update(dt, t, o.hang ?? 0, o.hang ?? 0, 'zurce'); if (id !== 'lobodragon') return; this.beast.update(dt, t, { glow: 0, fury: 0, wings: 0, flap: 5, speed: 0, turn: 0, up: 0, gape: o.gape, prone: 0 }); this.props(id).shirt(o.torn, o.sewn); }

  update(dt: number, g: Game, simDt: number): void {
    const p = g.player; if (p.who !== this.who) { const old = this.bodies[this.who]; old.model.group.visible = false; Object.assign(this.bodies[p.who].pose, old.pose); this.who = p.who; this.trail.clear(); this.flipT = 1; for (const c of this.chains) c.reset(); }
    const k = p.kit, me = p.who, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), t = (this.t += dt);
    const vx = p.vel.x * cos - p.vel.z * sin, vz = p.vel.x * sin + p.vel.z * cos, sp = p.speed;
    const T: Pose = { ...REST };
    let rate = 18, spin = 0, pitch = 0, roll = 0, glow = 0, trail = 0, shield = false, mood: Mood = 'normal';
    const set = (o: Partial<Pose>) => Object.assign(T, o);

    // Inclinación al acelerar y al girar
    const turn = dt > 0 ? wrap(p.yaw - this.lastYaw) / dt : 0; this.lastYaw = p.yaw;
    this.bank = damp(this.bank, clamp(-turn * sp * 0.0045, -0.4, 0.4), 8, dt);
    this.lean = damp(this.lean, p.sprinting ? 0.34 : clamp(vz / 9.5, -1, 1) * 0.14, 8, dt);

    // --- Base: suelo, carrera o aire ---
    if (p.onGround) {
      this.air = 0;
      if (sp > 0.8) {
        const run = clamp(sp / 6, 0.35, 1), dx = vx / sp, dz = vz / sp, ph = p.runPhase, S = (p.sprinting ? 0.6 : 0.47) * run * (1 - ((LOOKS[me] as Look).robe ? 0.58 : 0.32) * Math.abs(dx)) * (dz < -0.3 ? 0.74 : 1);
        stride(ph, dx, dz, S, (p.sprinting ? 0.3 : 0.23) * run, 0.065, T);
        const sw = Math.cos(ph), bob = Math.abs(Math.sin(ph + 0.5));
        T.hy = -0.075 * run + bob * 0.065 * run - (p.sprinting ? 0.05 : 0);
        T.hYaw = -sw * 0.14 * dz * run; T.sYaw = sw * 0.26 * dz * run; T.hRoll = Math.sin(ph) * 0.05; T.sPitch = 0.08 + this.lean * 0.6; T.nPitch = -this.lean * 0.7;
        T.hz = 0; pitch = this.lean * 0.55; roll = this.bank;
        // El brazo libre bombea con el codo doblado. El del arma la lleva con el pulgar hacia la hoja: la punta va siempre
        // delante, y a tope el bastón y la brocha bajan en ristre.
        const fast = p.sprinting, k1 = fast ? 1 : run, [ly, lz] = arm(-sw * (fast ? 0.95 : 0.7) * k1 - 0.12, 1.3 - sw * 0.25), free = me === 'artificiero' || me === 'alquimista' || me === 'metal' || me === 'lobodragon', pole = me === 'maga' || me === 'rosa';
        const [ry, rz] = free ? arm(sw * (fast ? 0.95 : 0.7) * k1 - 0.12, 1.3 + sw * 0.25) : pole ? (fast ? arm(-0.3 + sw * 0.14, 0.55) : arm(0.05 + sw * 0.28, 1.25)) : fast ? arm(-0.28 + sw * 0.42, 1.35) : arm(-0.2 + sw * 0.35, 1.05);
        set({ Lx: 0.1 - Math.max(0, -sw) * 0.05, Ly: ly, Lz: lz, Le: 0.3, Rx: (free ? -0.1 : pole ? -0.21 : -0.16) + (free ? Math.max(0, sw) * 0.05 : 0), Ry: ry, Rz: rz, Re: free ? 0.3 : 0.4, ...(pole ? (fast ? { bx: 0, by: 0.46, bz: 0.88 } : { bx: 0.05, by: 0.86, bz: 0.48 }) : fast ? { bx: -0.24, by: 0.76 + sw * 0.08, bz: 0.6 } : { bx: -0.28, by: 0.52 + sw * 0.1, bz: 0.8 }) });
        // La fiera corre agachada, con los brazos sueltos por delante
        if (me === 'lobodragon') { T.sPitch += fast ? 0.42 : 0.3; T.nPitch -= fast ? 0.42 : 0.3; T.hy -= 0.05; const [ay, az] = arm(-sw * 0.8 * k1 + 0.25, 0.75), [cy, cz] = arm(sw * 0.8 * k1 + 0.25, 0.75); set({ Lx: 0.15, Ly: ay, Lz: az, Le: 0.8, Rx: -0.15, Ry: cy, Rz: cz, Re: 0.8, bx: 0, by: -0.5, bz: 0.9 }); }
        rate = 26;
      } else {
        const br = Math.sin(t * 1.9);
        const w = Math.sin(t * 0.37) * 0.5 + 0.5; // el peso pasa despacio de una pierna a otra
        set({ hy: -0.012, hx: 0.022 - w * 0.02, hRoll: 0.045 - w * 0.03, sRoll: -0.04 + w * 0.025, sPitch: 0.025, nPitch: -0.01, Ly: -0.452, Ry: -0.43, Rx: -0.15, Rz: 0.07, Le: 0.55, Re: 0.6, bx: -0.42, by: -0.62, bz: 0.66, hYaw: -0.15, sYaw: 0.06, nYaw: 0.1, lx: 0.135, lz: 0.05, lt: 0.3, rx: -0.13, rz: -0.06, rt: -0.42, Lx: 0.1, Lz: 0.03 });
        set(STAND[me]); T.hy += br * 0.005 - 0.008; T.sPitch += br * 0.013; T.nPitch -= br * 0.01; T.Ly += br * 0.006; T.Ry += br * 0.006;
        if (g.lock && me === 'espadachin') set({ ...STANCE, hy: -0.1, hx: 0, hRoll: 0, sRoll: 0, hYaw: -0.45, sYaw: 0.25, nYaw: 0.2, sPitch: 0.12, Rx: -0.12, Ry: -0.22, Rz: 0.26, bx: 0.2, by: 0.45, bz: 0.85, Lx: 0.12, Ly: -0.24, Lz: 0.2, Le: 0.6 });
      }
      if (p.landT > 0) { const l = (p.landT / 0.22) * p.landPower; T.hy -= 0.26 * l; T.sPitch += 0.35 * l; T.Ly += 0.1 * l; T.Lx += 0.12 * l; rate = 30; }
    } else {
      this.air += simDt;
      const up = clamp(p.vel.y / 18, -1, 1), rise = smooth(clamp((up + 0.25) / 0.6, 0, 1));
      set({
        hy: 0.02, sPitch: lerp(0.18, 0.02, rise), nPitch: lerp(0.25, -0.15, rise), hYaw: 0,
        lx: 0.09, ly: lerp(0.16, 0.42, rise), lz: lerp(0.16, 0.24, rise), lp: lerp(0.35, 0.5, rise), rx: -0.1, ry: lerp(0.06, 0.1, rise), rz: lerp(-0.2, -0.26, rise), rp: lerp(0.6, 1.05, rise),
        Lx: lerp(0.37, 0.17, rise), Ly: lerp(-0.08, 0.0, rise), Lz: lerp(0.06, 0.27, rise), Rx: lerp(-0.37, -0.18, rise), Ry: lerp(-0.12, -0.36, rise), Rz: lerp(-0.02, -0.24, rise), Le: 0.7, Re: 0.7, bx: lerp(-0.62, -0.4, rise), by: lerp(0.3, 0.15, rise), bz: 0.75,
      });
      if (me === 'maga' || me === 'rosa') set({ bx: lerp(-0.4, -0.12, rise), by: lerp(0.75, 0.42, rise), bz: lerp(0.55, 0.9, rise) });
      if ((LOOKS[me] as Look).robe) { T.ly *= 0.66; T.lz *= 0.8; } // con túnica, la rodilla sube menos
      pitch = clamp(vz / 12, -1, 1) * 0.14; roll = this.bank * 0.7; rate = 14;
    }

    if (p.gliding) {
      const w = Math.sin(t * 3) * 0.03; set({ hy: 0.02, sPitch: 0.5, nPitch: -0.35, lx: 0.1, ly: 0.18, lz: -0.3, lp: 1, rx: -0.1, ry: 0.1, rz: -0.38, rp: 1.1, Lx: 0.44, Ly: 0.1 + w, Lz: 0.02, Le: 1, Rx: -0.44, Ry: 0.1 - w, Rz: 0.02, Re: 1, bx: -0.9, by: 0.25, bz: 0.2 }); if (me === 'maga') set({ sPitch: 0.12, nPitch: 0, lz: -0.12, rz: -0.2, Rx: -0.16, Ry: 0.24, Rz: 0.22, bx: 0, by: 1, bz: 0.1 }); pitch = 0.35; rate = 9;
    }

    if (p.swim !== null) {
      // Nadando: crol con el cuerpo tendido; parado, se sostiene de pie moviendo brazos y piernas.
      const q = p.stroke, robe = (LOOKS[me] as Look).robe ? 0.6 : 1;
      if (sp > 1.2) {
        const c = Math.cos(q), s = Math.sin(q), kick = Math.sin(q * 2.6);
        set({ hy: 0, hx: 0, hRoll: 0, hYaw: s * 0.16, sYaw: s * 0.34, sRoll: 0, sPitch: 0.05, nPitch: -0.75, nYaw: -s * 0.3, lx: 0.08, ly: 0.04, lz: -0.06 + kick * 0.17 * robe, lp: 1, rx: -0.08, ry: 0.04, rz: -0.06 - kick * 0.17 * robe, rp: 1,
          Lx: 0.19 + Math.max(0, -s) * 0.14, Ly: 0.05 + c * 0.42, Lz: 0.06 + s * 0.34, Le: 0.45, Rx: -0.19 - Math.max(0, s) * 0.14, Ry: 0.05 - c * 0.42, Rz: 0.06 - s * 0.34, Re: 0.45 });
        pitch = 1.2; roll = s * 0.12 + this.bank * 0.7; if (p.dashT > 0 || p.sprinting) mood = 'fierce';
      } else {
        const a = Math.sin(q), b = Math.cos(q);
        set({ hy: 0, hYaw: 0, sYaw: 0, sPitch: 0.1, nPitch: -0.12, lx: 0.12, ly: 0.12 + a * 0.08 * robe, lz: 0.1 + b * 0.14 * robe, lp: 0.5, rx: -0.12, ry: 0.12 - a * 0.08 * robe, rz: 0.1 - b * 0.14 * robe, rp: 0.5, Lx: 0.38, Ly: -0.1 + a * 0.04, Lz: 0.16 + b * 0.12, Le: 0.8, Rx: -0.38, Ry: -0.1 + a * 0.04, Rz: 0.16 + b * 0.12, Re: 0.8 }); pitch = 0.1; roll = 0;
      }
      rate = 13;
    }

    if (p.diving) {
      // Buceando: brazada de rana y patada de delfín; el cuerpo se tiende hacia donde va. Con las burbujas, manos al frente.
      const q = p.stroke, v = Math.hypot(sp, p.vel.y), robe = (LOOKS[me] as Look).robe ? 0.6 : 1, go = smooth(clamp((v - 0.8) / 2.6, 0, 1)); armsUp: {
        if (v > 1) { const c = (Math.sin(q) + 1) / 2, w = Math.sin(q * 2.1), pull = c * c; set({ hy: 0, hx: 0, hRoll: 0, hYaw: 0, sYaw: 0, sRoll: 0, sPitch: 0.06 - w * 0.14, hPitch: w * 0.1, nPitch: -0.62, nYaw: 0, lx: 0.07, ly: 0.05, lz: -0.05 + w * 0.2 * robe, lp: 1.1, rx: -0.07, ry: 0.05, rz: -0.07 + w * 0.18 * robe, rp: 1.1, Lx: 0.06 + pull * 0.34, Ly: lerp(0.44, -0.12, pull), Lz: 0.16 - pull * 0.02, Le: 0.8, Rx: -0.06 - pull * 0.34, Ry: lerp(0.44, -0.12, pull), Rz: 0.16 - pull * 0.02, Re: 0.8 }); pitch = lerp(0.3, 1.38, go) - p.divePitch * 0.95; roll = this.bank * 0.8; break armsUp; }
        const a = Math.sin(q * 0.8), b = Math.cos(q * 0.8); set({ hy: 0, hYaw: 0, sYaw: 0, sPitch: 0.16, nPitch: -0.14, lx: 0.11, ly: 0.14 + a * 0.08 * robe, lz: 0.08 + b * 0.16 * robe, lp: 0.7, rx: -0.11, ry: 0.14 - a * 0.08 * robe, rz: 0.08 - b * 0.16 * robe, rp: 0.7, Lx: 0.36, Ly: -0.06 + b * 0.09, Lz: 0.14 + a * 0.1, Le: 0.8, Rx: -0.36, Ry: -0.06 + b * 0.09, Rz: 0.14 - a * 0.1, Re: 0.8 }); pitch = 0.28; roll = 0;
      }
      if (p.castT > 0) { set({ Lx: 0.05, Ly: v > 1 ? 0.3 : 0.02, Lz: v > 1 ? 0.36 : 0.44, Rx: -0.05, Ry: v > 1 ? 0.3 : 0.02, Rz: v > 1 ? 0.36 : 0.44 }); mood = 'fierce'; } if (p.dashT > 0) { set({ Lx: 0.05, Ly: 0.47, Lz: 0.05, Rx: -0.05, Ry: 0.47, Rz: 0.05, nPitch: -0.3, sPitch: 0 }); roll = t * 13 % (Math.PI * 2); mood = 'fierce'; } rate = 12;
    }

    // --- Acciones comunes ---
    if (p.highT !== null) {
      const c = clamp(p.highT / 1.3, 0, 1), sh = Math.sin(t * 60) * 0.004 * c;
      set({ hy: -0.12 - 0.27 * smooth(c), hx: sh, sPitch: 0.3 + 0.3 * c, nPitch: -0.35, lx: 0.15, rx: -0.15, lz: 0.1, rz: -0.1, Lx: 0.2, Ly: -0.3, Lz: -0.26, Rx: -0.2, Ry: -0.3, Rz: -0.26, bx: -0.45, by: 0.25, bz: 0.85, Le: 0.6, Re: 0.6 }); rate = 16;
    }
    if (p.dashT > 0 && p.swim === null && !p.diving) {
      set({ hy: -0.1, sPitch: 0.35, nPitch: -0.55, lx: 0.08, ly: 0.12, lz: 0.34, lp: 0.1, rx: -0.08, ry: 0.16, rz: -0.62, rp: 1.1, ...DASH, ...(me === 'maga' || me === 'rosa' ? DASH_POLE : {}) });
      if ((LOOKS[me] as Look).robe) { T.rz *= 0.66; T.ry *= 0.7; } // con túnica, la pierna de atrás no se estira tanto
      pitch = 0.45; rate = 45;
    }
    if (p.castT > 0 && !k.atk) { set({ Lx: -0.02, Ly: -0.03, Lz: 0.46, Le: 0.7, sYaw: -0.35, hYaw: T.hYaw - 0.1, nYaw: 0.3 }); rate = 34; }
    if (p.magicT !== null && p.magicT > 0.1) { set({ Lx: 0.05, Ly: -0.12, Lz: 0.3, Le: 0.7, Rx: -0.1, Ry: -0.32, Rz: -0.1 }); }
    if (p.potionCd > 0.55) { set({ Lx: -0.13, Ly: 0.13, Lz: 0.2, Le: 0.8, nPitch: -0.4 }); rate = 22; }

    // --- Espadachín ---
    if (k.guarding) {
      shield = true;
      const b = k.blockFlash > 0 ? k.blockFlash / 0.2 : 0;
      set({ hy: -0.14, hYaw: -0.55, sYaw: 0.35, sPitch: 0.14, nYaw: 0.2, ...STANCE, lz: 0.22 - b * 0.04, Lx: -0.08, Ly: -0.13, Lz: 0.36 - b * 0.12, Le: 0.75, Rx: -0.2, Ry: -0.3, Rz: -0.14, bx: -0.3, by: 0.25, bz: 0.9 });
      if (sp > 0.8) { stride(p.runPhase, vx / sp, vz / sp, 0.24, 0.1, 0.1, T); T.hy = -0.14; }
      rate = 26;
    }
    if (k.charging && me === 'espadachin') {
      const c = k.charged ? 1 : clamp((k.charge - 0.3) / 0.9, 0, 1);
      set({ hYaw: -0.65, sYaw: -0.35, nYaw: 0.85, sPitch: 0.12, hy: T.hy - 0.08, Rx: -0.24, Ry: -0.1, Rz: -0.22, ...swing(-2.5, 0.1 + 0.1 * c), Re: 0.7, Lx: 0.02, Ly: -0.2, Lz: 0.32, Le: 0.6 });
      glow = 0.25 + 0.5 * c + (k.charged ? 0.2 + Math.sin(t * 24) * 0.15 : 0); rate = 20;
      if (p.onGround && sp < 0.8) set(STANCE);
    }
    let wolf: ReturnType<typeof wolfPose> | null = null; if (me === 'lobodragon') { wolf = wolfPose(k as WolfDragon, p, t, sp, this.bank, !!g.lock || g.aimT > 0, set); if (wolf.rate) rate = wolf.rate; if (wolf.pitch !== undefined) pitch = wolf.pitch; if (wolf.roll !== undefined) roll = wolf.roll; if (wolf.fierce) mood = 'fierce'; }
    if (p.cart) { const c = p.cart, w = Math.sin(t * 13) * 0.012, hit = c.swing > 0 ? c.side : 0; set({ hy: -0.3 + w, hYaw: hit * 0.4, sYaw: hit * 0.5, nYaw: 0, sPitch: 0.3, nPitch: -0.24, lx: 0.16, lz: 0.12, ly: 0, rx: -0.16, rz: -0.12, ry: 0, Lx: hit > 0 ? 0.42 : 0.26, Ly: hit > 0 ? 0.32 : -0.2, Lz: 0.26, Le: 0.8, Rx: hit < 0 ? -0.42 : -0.26, Ry: hit < 0 ? 0.32 : -0.2, Rz: 0.26, Re: 0.8, bx: hit < 0 ? -0.8 : -0.2, by: 0.7, bz: 0.5 }); if (c.air) set({ hy: -0.12, Ly: 0.1, Ry: 0.1 }); pitch = 0; roll = 0; rate = 24; mood = 'fierce'; }
    if (k.atk && me !== 'espadachin' && me !== 'lobodragon' && me !== 'sunny' && me !== 'relojero' && me !== 'titiritero') { this.others(k.atk, set, p.onGround, sp); if (me === 'metal') { rate = 46; if (k.atk.type === 'blades') spin = easeOut(clamp((k.atk.t / k.atk.dur - 0.06) / 0.8, 0, 1)) * Math.PI * 4; } }
    if (me === 'maga' && k.charging) { const c = clamp((k.charge - 0.3) / 0.9, 0, 1); set({ hYaw: -0.3, sYaw: -0.2, nYaw: 0.4, sPitch: -0.05, Rx: -0.08, Ry: 0.02 + 0.2 * c, Rz: 0.33, Re: 0.5, bx: 0.04, by: 1, bz: 0.12, Lx: 0.05, Ly: -0.12, Lz: 0.34, Le: 0.7 }); rate = 16; }
    if (me === 'alquimista') {
      if (k.charging) { set({ hYaw: -0.45, sYaw: -0.4, nYaw: 0.75, sPitch: 0.02, Rx: -0.22, Ry: 0.24 + Math.sin(t * 34) * 0.012, Rz: -0.14, Re: 0.8, Lx: 0, Ly: -0.05, Lz: 0.42, Le: 0.5 }); if (p.onGround && sp < 0.8) set(STANCE); rate = 18; }
      // El frasco va siempre derecho en la mano, salvo al beber
      set({ bx: 0, by: 1, bz: 0.15 });
      if (k.drink !== null) { set({ bx: 0.15, by: -0.25, bz: -0.95, sPitch: -0.14, nPitch: -0.45, Rx: -0.03, Ry: 0.16, Rz: 0.17, Re: 0.9, Lx: 0.14, Ly: -0.3, Lz: 0.05 }); rate = 22; }
      if (k.skin?.kind === 'piedra' && !k.atk && !k.charging) { T.sPitch *= 0.3; T.nPitch = 0; }
    }
    if (me === 'rosa') {
      const mix = (k as Painter).mix;
      if (k.charging) { set({ hYaw: -0.5, sYaw: -0.45, nYaw: 0.8, sPitch: -0.06, hy: T.hy - 0.08, Rx: -0.08, Ry: 0.33 + Math.sin(t * 34) * 0.012, Rz: 0.04, Re: 0.6, bx: -0.2, by: 0.2, bz: -0.95, Lx: -0.1, Ly: 0.27, Lz: 0.1, Le: 0.8 }); if (p.onGround && sp < 0.8) set(STANCE); rate = 18; }
      if (mix !== null) { const q = t * 9; set({ sPitch: 0.16, nPitch: 0.05, Rx: -0.06 + Math.sin(q) * 0.09, Ry: -0.02, Rz: 0.32 + Math.cos(q) * 0.09, Re: 0.6, bx: Math.sin(q) * 0.5, by: 0.75, bz: Math.cos(q) * 0.5, Lx: 0.16, Ly: -0.12, Lz: 0.28, Le: 0.8, hy: T.hy - 0.05 }); rate = 24; }
    }
    if (me === 'metal') {
      const M = k as Metal; if (k.charging) { const c = clamp((k.charge - 0.3) / 0.6, 0, 1), q = Math.sin(t * 38) * 0.006 * c; set({ hYaw: 0, sYaw: 0, nYaw: 0, sPitch: 0.1, hy: T.hy - 0.08, Lx: 0.1 + c * 0.05 + q, Ly: -0.13, Lz: 0.3, Le: 0.9, Rx: -0.1 - c * 0.05 - q, Ry: -0.13, Rz: 0.3, Re: 0.9 }); if (p.onGround && sp < 0.8) set(STANCE); rate = 20; }
      if (M.cling) { set({ hy: -0.04, sPitch: -0.05, nPitch: -0.35, nYaw: 0.5, Lx: 0.2, Ly: 0.24, Lz: 0.34, Le: 0.6, Rx: -0.18, Ry: 0.02, Rz: 0.36, Re: 0.7, lx: 0.12, ly: 0.36, lz: 0.32, lp: -0.5, rx: -0.12, ry: 0.06, rz: 0.3, rp: -0.2 }); pitch = 0; rate = 26; }
      if (M.wave) { const w = Math.sin(t * 7) * 0.03; set({ hy: -0.06, hYaw: -1.25, sYaw: 0.35, nYaw: 0.75, sPitch: 0.24, lx: 0.02, lz: 0.26, ly: 0.26, lt: -0.7, rx: 0.02, rz: -0.24, ry: 0.22, rt: -1.2, lp: 0, rp: 0, Lx: 0.4, Ly: 0.04 + w, Lz: 0.12, Rx: -0.4, Ry: -0.02 - w, Rz: -0.02, Le: 0.8, Re: 0.8 }); roll = this.bank * 1.6; pitch = 0; rate = 22; }
    }
    if (k.slip) { const w = Math.sin(t * 5.5); set({ hy: -0.15 + Math.abs(w) * 0.03, hYaw: w * 0.35, sYaw: -w * 0.2, nYaw: -w * 0.15, sPitch: 0.42, nPitch: -0.45, lx: 0.12, lz: w * 0.42, ly: w < 0 ? -w * 0.12 : 0, lp: w < 0 ? -w * 0.9 : 0, rx: -0.12, rz: -w * 0.42, ry: w > 0 ? w * 0.12 : 0, rp: w > 0 ? w * 0.9 : 0, Lx: 0.4, Ly: 0.02 + w * 0.08, Lz: -0.06, Le: 0.9, Rx: -0.4, Ry: 0.02 - w * 0.08, Rz: -0.1, Re: 0.9, bx: -0.6, by: 0.2, bz: -0.85 }); roll = this.bank * 1.7; pitch = 0.12; rate = 18; }
    if (me === 'esgrimista') {
      const D = k as Duelist, S = D.stance, still = p.onGround && sp < 0.8;
      if (g.lock && still && !k.atk) { set(FENCE); T.hy! += Math.sin(t * 3) * 0.012; }
      if (S !== null) { const q = S < 0 ? 1 : 0; set({ ...FENCE, hy: -0.14, ...ahead(0.95, 0.3, 0.02 + Math.sin(t * 30) * 0.004, 0), bx: q ? 0.1 : 0.05, by: 1, bz: q ? 0.05 : 0.34, Re: 0.6 }); if (!still && p.onGround && sp > 0) { stride(p.runPhase, vx / sp, vz / sp, 0.2, 0.08, 0.1, T); T.hy = -0.12; } rate = 30; }
      if (k.charging) { const c = clamp((k.charge - 0.3) / 0.6, 0, 1), s = Math.sin(t * 46) * 0.006 * c; set({ hYaw: 0.75, sYaw: 0.2, nYaw: -0.9, sPitch: 0.1, hy: T.hy - 0.1 - c * 0.06, ...ahead(0.95, 0.12 + s, 0.05, 0.03), Re: 0.9, Lx: 0.2, Ly: 0.2, Lz: -0.26, Le: 0.9 }); if (still) set({ lx: 0.1, lz: -0.4, lt: 0.9, rx: -0.02, rz: 0.2, rt: -0.7 }); rate = 20; }
      if (k.atk) rate = 60; if (D.thrust) { const el = Math.asin(clamp(D.thrust.dir.y, -1, 1)); pitch = 0.2 - el * 0.8; roll = 0; }
    }
    if (me === 'titiritero') { const U = k as Puppeteer, still = p.onGround && sp < 0.8; if (p.onGround && sp > 7 && !k.atk) set({ sPitch: 0.34, nPitch: -0.24, Rx: -0.16, Ry: -0.2, Rz: -0.2, Re: 0.5, Lx: 0.16, Ly: -0.2, Lz: -0.2, Le: 0.5 }); if (p.gliding) { silkGlide(t, set); pitch = 0.08; } if (k.charging) { silkCharge(clamp(k.charge / 0.8, 0, 1), t, set, still); rate = 24; } if (k.atk) { silkAttack(k.atk, set, p.onGround && sp < 5); rate = 46; } if (U.spec) { silkPull(clamp(U.spec.t / 0.35, 0, 1), t, set); rate = 24; } if (U.feedT > 0) { silkFeed(clamp(U.feedT * 4, 0, 1), set); rate = 18; mood = 'fierce'; } }
    let slashing = false; if (me === 'relojero') {
      const still = p.onGround && sp < 0.8; if (p.onGround && sp > 7 && !k.atk && !k.riding) set({ Rx: -0.2, Ry: -0.26, Rz: -0.06, Re: 0.8, bx: -0.2, by: 0.35, bz: -0.9 }); if (k.charging) { clockCharge(clamp(k.charge / 0.8, 0, 1), t, set, still); rate = 22; } if (k.atk) { slashing = clockAttack(k.atk, set, p.onGround, sp < 5); rate = 60; }
    }
    if (me === 'sunny') {
      const S = k as Sunny, e = Math.asin(clamp(S.elev, -1, 1)), still = p.onGround && sp < 0.8; if (S.gun && !k.atk && !k.charging && !p.gliding && p.dashT <= 0 && p.swim === null && !p.diving) set(p.onGround && sp > 7 ? { Rx: -0.02, Ry: -0.24, Rz: 0.2, Re: 0.8, bx: 0.75, by: 0.5, bz: 0.35, Lx: 0.02, Ly: -0.14, Lz: 0.3, Le: 0.7 } : { Rx: -0.04, Ry: -0.32, Rz: 0.14, Re: 0.8, bx: 0.72, by: 0.42, bz: 0.55, Lx: 0.02, Ly: -0.24, Lz: 0.28, Le: 0.7 });
      if (k.charging) { sunnyCharge(clamp(k.charge / 0.9, 0, 1), S.gun, t, e, set, still); rate = 24; } if (k.atk) { slashing = sunnyAttack(k.atk, set, p.onGround, sp < 5, e, S.kick); rate = 60; }
      if (p.gliding) { const w = Math.sin(t * 3.2); set({ hy: 0, hYaw: 0, sYaw: 0, sPitch: -0.04, sRoll: 0.12, nPitch: 0.06, Lx: -0.05, Ly: 0.47, Lz: 0.03, Le: 0.3, Rx: -0.28, Ry: -0.26, Rz: 0.06, Re: 0.7, bx: -0.6, by: -0.5, bz: 0.5, lx: 0.08, ly: 0.1 + w * 0.03, lz: -0.08 + w * 0.05, lp: 0.7, rx: -0.09, ry: 0.24 - w * 0.03, rz: -0.02 - w * 0.05, rp: 0.8 }); pitch = clamp(sp * 0.02, 0, 0.25); rate = 14; }
    }
    if (me === 'artificiero' && k.charging) { set({ hYaw: -0.5, sYaw: -0.4, nYaw: 0.8, sPitch: 0.08, hy: T.hy - 0.08, Rx: -0.2, Ry: 0.16, Rz: -0.2, Re: 0.9, Lx: -0.04, Ly: -0.05, Lz: 0.42, Le: 0.5 }); if (p.onGround && sp < 0.8) set(STANCE); rate = 18; }
    if (k.hook) {
      const h = k.hook, dy = h.pos.y - p.pos.y - 1.3, dh = Math.hypot(h.pos.x - p.pos.x, h.pos.z - p.pos.z), el = Math.atan2(dy, dh);
      if (h.phase === 'swing') { set({ hy: 0, sPitch: -0.12, nPitch: -0.2, Rx: 0.02, Ry: 0.46, Rz: 0.04, Re: 0.2, Lx: 0.03, Ly: 0.38, Lz: 0.1, Le: 0.3, lx: 0.09, ly: 0.2, lz: 0.2, lp: 0.6, rx: -0.09, ry: 0.32, rz: 0.12, rp: 0.8 }); pitch = clamp(vz * 0.028, -0.8, 0.8); roll = clamp(-vx * 0.03, -0.6, 0.6); rate = 16; }
      else if (h.phase === 'hang') { set({ hy: -0.1, Rx: -0.05, Ry: 0.36, Rz: 0.26, Lx: 0.1, Ly: 0.1, Lz: 0.36, lx: 0.12, ly: 0.42, lz: 0.26, lp: 0.2, rx: -0.12, ry: 0.2, rz: 0.24, rp: 0.3, nPitch: -0.3 }); rate = 24; }
      else { set({ hYaw: 0.35, sYaw: 0.35, nYaw: -0.4, Rx: 0.02, Ry: Math.sin(el) * 0.46, Rz: Math.cos(el) * 0.46, Re: 0.4, Lx: 0.18, Ly: -0.25, Lz: -0.2 }); rate = 40; if (h.phase === 'zip' || h.phase === 'assault') { set({ sPitch: 0.35, nPitch: -0.5, lx: 0.08, ly: 0.16, lz: -0.34, lp: 1.2, rx: -0.08, ry: 0.24, rz: -0.46, rp: 1.3 }); pitch = 0.5 - el * 0.5; } }
    }
    if (k.sighting !== null) { const e = g.sight ? Math.asin(clamp(g.sight.dir.y, -1, 1)) : 0, w = Math.sin(t * 9) * 0.03; set({ hYaw: -0.5, sYaw: -0.35, nYaw: 0.75, sPitch: 0.06 - e * 0.3, nPitch: -e * 0.4, Rx: -0.2 + w, Ry: 0.2, Rz: -0.1 - w, Re: 0.7, Lx: -0.02, Ly: Math.sin(e) * 0.44 - 0.02, Lz: Math.cos(e) * 0.46, Le: 0.3, hy: -0.08 }); if (p.onGround && sp < 0.8) set(STANCE); rate = 20; }
    if (k.atk && me === 'espadachin') {
      const a = k.atk, u = clamp(a.t / a.dur, 0, 1);
      // Preparación breve, tajo muy rápido y final sostenido.
      const s = easeOut(clamp((u - 0.1) / 0.42, 0, 1)), end = clamp((u - 0.7) / 0.3, 0, 1);
      trail = u > 0.08 && u < 0.72 ? 1 : 0; rate = 60;
      const step = p.onGround && sp < 6;
      if (a.type === 'slash1') {
        const an = lerp(-2.7, 1.75, s);
        set({ ...swing(an, lerp(0.3, -0.3, s)), ...reach(lerp(-1.5, 1.4, s), lerp(0.18, -0.22, s), lerp(0.32, 0.42, s)), hYaw: lerp(-0.55, 0.35, s), sYaw: lerp(-0.5, 0.5, s), sPitch: 0.16, sRoll: lerp(-0.08, 0.08, s), nYaw: lerp(0.6, -0.4, s), hy: -0.12, Lx: 0.24, Ly: -0.32, Lz: lerp(0.22, -0.2, s), Le: 0.6, Re: 0.7 });
        if (step) set({ ...SWITCH, rz: lerp(-0.15, 0.34, s), ry: Math.sin(s * Math.PI) * 0.06, rp: 0, lp: 0.45 * s });
      } else if (a.type === 'slash2') {
        const an = lerp(2.0, -1.85, s);
        set({ ...swing(an, lerp(-0.35, 0.35, s)), ...reach(an * 0.75, lerp(-0.28, -0.1, s), 0.45), hYaw: lerp(0.5, -0.4, s), sYaw: lerp(0.55, -0.45, s), sPitch: 0.12, sRoll: lerp(0.1, -0.12, s), nYaw: lerp(-0.55, 0.5, s), hy: -0.11, Lx: 0.24, Ly: -0.31, Lz: lerp(-0.2, 0.2, s), Le: 0.7, Re: 0.7 });
        if (step) set({ ...STANCE, lz: lerp(-0.2, 0.34, s), ly: Math.sin(s * Math.PI) * 0.06, rp: 0.45 * s });
      } else if (a.type === 'spin') {
        const w = easeOut(clamp((u - 0.08) / 0.6, 0, 1));
        spin = w * Math.PI * 2; trail = u > 0.06 && u < 0.7 ? 1 : 0;
        set({ ...swing(-0.9, 0.05), ...reach(-0.75, -0.12, 0.45), hYaw: -0.1, sYaw: 0.3, sPitch: 0.1, hy: -0.2 + 0.12 * end, lx: 0.2, lz: 0.08, rx: -0.2, rz: -0.08, Lx: 0.38, Ly: -0.1, Lz: -0.08, Le: 0.9, Re: 0.9 });
      } else if (a.type === 'up') {
        const an = lerp(-0.1, 2.0, s);
        set({ bx: -0.08, by: Math.sin(an), bz: Math.cos(an), Rx: 0.02, Ry: lerp(-0.36, 0.42, s), Rz: 0.12 + Math.cos(an * 0.8) * 0.3, hy: lerp(-0.26, 0.04, s), sPitch: lerp(0.4, -0.22, s), nPitch: lerp(-0.1, -0.35, s), hYaw: -0.2, Lx: 0.2, Ly: -0.3, Lz: -0.2, Re: 0.4, ...(step ? STANCE : {}), rp: 0.5 * s });
      } else if (a.type === 'pogo') {
        set({ bx: 0, by: -1, bz: 0.06, Rx: 0.13, Ry: -0.18, Rz: 0.3, Lx: -0.13, Ly: -0.14, Lz: 0.3, Le: 0.9, Re: 0.9, sPitch: 0.3, nPitch: 0.35, lx: 0.12, ly: 0.42, lz: 0.02, lp: 0.7, rx: -0.12, ry: 0.42, rz: -0.12, rp: 0.9 });
        glow = 0.35; trail = a.done ? 0 : 1; rate = 40;
      } else {
        const an = lerp(2.95, -0.2, s);
        set({ bx: lerp(-0.3, 0.3, s), by: Math.sin(an), bz: Math.cos(an), Rx: lerp(-0.06, 0.12, s), Ry: lerp(0.38, -0.28, s), Rz: lerp(0.06, 0.38, s), hy: lerp(0, -0.2, s), sPitch: lerp(-0.25, 0.42, s), hYaw: lerp(-0.5, 0.3, s), sYaw: lerp(-0.3, 0.35, s), nPitch: -0.2, ...STANCE, lz: 0.36, rz: -0.34, rp: 0.5, Lx: 0.16, Ly: -0.3, Lz: -0.26, Re: 0.5 });
        glow = 1 - u;
      }
    }
    if (k.hover) {
      // Levita: cuerpo tendido hacia delante, una pierna recogida y la túnica al viento.
      const w = Math.sin(t * 2.6) * 0.03; set({ hy: 0.02 + w, hYaw: -0.25, sYaw: 0.1, nYaw: 0.15, sPitch: 0.28, nPitch: -0.42, lx: 0.08, ly: 0.12, lz: -0.3, lp: 1, rx: -0.08, ry: 0.34, rz: -0.12, rp: 1.2, Lx: 0.36, Ly: 0.02 + w, Lz: 0.16, Le: 0.9, Rx: -0.2, Ry: -0.12, Rz: -0.24, Re: 0.6, bx: -0.35, by: 0.25, bz: 1 }); pitch = 0.42; roll = this.bank * 1.8; rate = 12;
    }
    if (me === 'sunny' && k.surf) { const w = Math.sin(t * 6) * 0.03; set({ hy: -0.14 + w * 0.4, hYaw: -1.2, sYaw: 0.35, nYaw: 0.75, sPitch: 0.2, sRoll: 0, lx: 0.02, lz: 0.32, ly: 0.36, lt: -0.7, rx: 0.02, rz: -0.28, ry: 0.42, rt: -1.2, lp: 0, rp: 0, Lx: 0.42, Ly: 0.1 + w, Lz: 0.1, Rx: -0.42, Ry: 0.02 - w, Rz: -0.04, Le: 0.8, Re: 0.8, bx: -0.8, by: 0.4, bz: 0.4 }); roll = this.bank * 1.8; pitch = 0; rate = 20; } else if (k.skate || k.rocket || k.surf) {
      const w = Math.sin(t * 7) * 0.03;
      set({ hy: -0.16, hYaw: -1.25, sYaw: 0.35, nYaw: 0.75, sPitch: 0.24, sRoll: 0, lx: 0.02, lz: 0.26, ly: 0.13, lt: -0.7, rx: 0.02, rz: -0.24, ry: 0.13, rt: -1.2, lp: 0, rp: 0, Lx: 0.38, Ly: 0.0 + w, Lz: 0.12, Rx: -0.38, Ry: -0.06 - w, Rz: -0.02, Le: 0.8, Re: 0.8, bx: -0.8, by: 0.3, bz: 0.5 }); if (k.rocket) set({ hy: -0.06, ly: 0.23, ry: 0.23, sPitch: 0.36, Ly: 0.12 + w }); if (k.surf) set({ ly: 0.26, ry: 0.22, hy: -0.04 });
      roll = this.bank * 1.6; pitch = 0; rate = 22;
    }
    if (me === 'relojero' && (k as Clockmaker).gear) { clockRide(t, set); roll = this.bank * 1.5; pitch = 0.05; rate = 18; }
    if (me === 'esgrimista' && (k as Duelist).broom) {
      // A horcajadas en la escoba, con la ropera en ristre
      const w = Math.sin(t * 2.6) * 0.02; set({ hy: -0.05 + w, hx: 0, hYaw: 0, hRoll: 0, sYaw: 0.15, sRoll: 0, nYaw: -0.12, sPitch: 0.42, nPitch: -0.45, lx: 0.17, ly: 0.3, lz: -0.12, lt: 0.35, lp: 0.9, rx: -0.17, ry: 0.36, rz: 0.04, rt: -0.35, rp: 0.7, Lx: 0.02, Ly: -0.3, Lz: 0.36, Le: 0.5, Rx: -0.17, Ry: -0.2, Rz: 0.32, Re: 0.6, bx: -0.12, by: 0.62, bz: 1 }); roll = this.bank * 1.8; pitch = 0.1; rate = 16;
    }
    // Descansando: su animación de reposo, o sentado a la mesa con los demás
    const rest = g.idle.of(me); let act: Act | null = null, body: { x: number; y: number; z: number } = p.pos, facing = p.yaw;
    if (rest) { act = actPose(me, rest, t, set); rate = act.rate; mood = act.mood; spin = act.spin; pitch = roll = 0; body = rest.pos; facing = rest.yaw; }
    // En una conversación gesticula si habla, y si no mira a quien lo hace
    { const K = g.story?.busy ? g.story.stage.talker : null, mine = K?.char === me, d = g.story?.dialog; if (K && mine && d && d.shown < d.text.length) { const n = Math.sin(t * 5), w = Math.sin(t * 2.3); set({ nPitch: n * 0.05, Lx: 0.06 + w * 0.05, Ly: -0.2 + n * 0.04, Lz: 0.27, Le: 0.6, sYaw: T.sYaw + w * 0.08 }); if (rate > 10) rate = 10; } this.gaze = damp(this.gaze, K && !mine ? clamp(wrap(Math.atan2(K.x - p.pos.x, K.z - p.pos.z) - p.yaw), -1, 1) : 0, 5, dt); T.nYaw += this.gaze; }
    if (p.meditating) {
      const br = Math.sin(t * 1.4) * 0.008;
      set({ hy: -0.72 + br, hYaw: 0, sYaw: 0, nYaw: 0, sPitch: 0.03, nPitch: 0.16, lx: -0.1, ly: 0.03, lz: 0.26, lt: 1.4, lp: 0.2, rx: 0.1, ry: 0.0, rz: 0.32, rt: -1.4, rp: 0.2, Lx: 0.1, Ly: -0.4, Lz: 0.25, Rx: -0.1, Ry: -0.4, Rz: 0.25, bx: 0.95, by: -0.1, bz: 0.2 });
      mood = 'calm'; rate = 5;
    }
    if (p.hurtT > 0) { set({ sPitch: -0.3, nPitch: 0.4, hy: -0.08, Lx: 0.3, Ly: -0.05, Lz: 0.18, Rx: -0.32, Ry: -0.05, Rz: 0.14, lz: 0.22, rz: -0.1, bx: -0.6, by: 0.4, bz: 0.5 }); pitch = -0.25; mood = 'pain'; rate = 40; }
    if (p.dead) {
      set({ hy: 0, sPitch: -0.1, nPitch: -0.2, nYaw: 0.5, lx: 0.16, lz: 0.05, rx: -0.12, rz: -0.02, ry: 0.12, Lx: 0.34, Ly: -0.2, Lz: -0.05, Rx: -0.36, Ry: -0.1, Rz: -0.05, bx: -0.9, by: 0.4, bz: 0.1 });
      pitch = -Math.PI / 2 * smooth(clamp(p.deadT / 0.45, 0, 1)); mood = 'pain'; rate = 12;
    }

    // Entrada heroica: el Espadachín cae del cielo, la Maga gira en el viento y el Artificiero sale del humo.
    this.riding = false; let hang = 0, drop = 0, hidden = !!act && act.goo > 0.85, gooed = 0;
    if (p.entryT > 0) {
      const e = p.entryT, k1 = clamp((e - 0.3) / 0.25, 0, 1);
      if (me === 'espadachin') { drop = 8 * k1 ** 1.4; if (k1 > 0) set({ hy: -0.16, sPitch: 0.2, lx: 0.08, lz: 0.2, ly: 0.13, lt: -0.7, rx: -0.08, rz: -0.2, ry: 0.13, rt: -1.2, lp: 0, rp: 0, Lx: 0.36, Ly: 0.1, Lz: 0, Rx: -0.36, Ry: 0.1, Rz: 0 }); else set({ hy: -0.34, sPitch: 0.5, nPitch: -0.4 }); }
      else if (me === 'maga') { spin = e * 26; set({ Lx: 0.4, Ly: 0.05, Lz: 0, Rx: -0.3, Ry: 0.2, Rz: 0.05, by: 1, bx: 0, bz: 0 }); }
      else if (me === 'rosa' || me === 'metal') { drop = 7 * k1 ** 1.5; hidden = k1 > 0; gooed = k1; set({ hy: -0.3, sPitch: 0.3, Lx: 0.4, Ly: 0.2, Lz: 0, Rx: -0.4, Ry: 0.2, Rz: 0, bx: -0.8, by: 0.6, bz: 0 }); }
      else if (me === 'lobodragon') { drop = 9 * k1 ** 1.4; if (k1 > 0) set({ hy: 0, sPitch: 0.7, nPitch: -0.5, lx: 0.14, ly: 0.4, lz: 0.05, rx: -0.14, ry: 0.4, rz: -0.05, Lx: 0.24, Ly: 0.3, Lz: 0.3, Rx: -0.24, Ry: 0.3, Rz: 0.3 }); else set({ hy: -0.36, sPitch: 0.6, nPitch: -0.75, lx: 0.24, lz: 0.16, rx: -0.24, rz: -0.18, Lx: 0.36, Ly: -0.2, Lz: 0.1, Rx: -0.36, Ry: -0.2, Rz: 0.1 }); mood = 'fierce'; }
      else if (me === 'sunny') { drop = 5 * k1; if (k1 > 0) set({ Lx: -0.05, Ly: 0.47, Lz: 0.03, Le: 0.3, Rx: -0.3, Ry: -0.1, Rz: 0.1, bx: -0.5, by: 0.4, bz: 0.6, lx: 0.1, ly: 0.2, lz: 0.1, rx: -0.1, ry: 0.34, rz: -0.12, rp: 0.8 }); else set({ hy: -0.28, sPitch: 0.35, nPitch: -0.3, Rx: -0.3, Ry: 0.2, Rz: 0.1, by: 1, bx: -0.4, bz: 0.2 }); this.riding = k1 > 0; }
      else if (me === 'titiritero') { drop = 7 * k1 ** 1.1; hang = clamp((e - 0.3) / 0.14, 0, 1); if (hang > 0) set({ hy: 0, sPitch: 0.05, nPitch: -0.2, Lx: 0.26, Ly: 0.2, Lz: 0.24, Rx: -0.26, Ry: 0.2, Rz: 0.24, lx: 0.05, ly: 0, lz: 0, rx: -0.05, ry: 0.1, rz: 0.02 }); else set({ hy: -0.28, sPitch: 0.4, nPitch: -0.3, Lx: 0.36, Ly: -0.1, Lz: 0.12, Rx: -0.36, Ry: -0.1, Rz: 0.12, lx: 0.18, lz: 0.14, rx: -0.18, rz: -0.14 }); }
      else if (me === 'relojero') { hidden = k1 > 0.4; set({ ...CLOCK_IDLE, Rx: -0.16, Ry: 0.12, Rz: 0.32, bx: 0, by: 1, bz: 0.1, Re: 0.6, sPitch: -0.06 }); }
      else if (me === 'esgrimista') { hidden = k1 > 0.5; set({ ...FENCE, hYaw: 0.3, sYaw: 0.1, nYaw: -0.3, Rx: -0.04, Ry: 0.02, Rz: 0.26, bx: 0, by: 1, bz: 0.05 }); }
      else { hidden = k1 > 0; set({ Rx: -0.08, Ry: 0.46, Rz: 0.05, Re: 0.3, sPitch: -0.08, nPitch: -0.2, hYaw: -0.3, lx: 0.18, rx: -0.18 }); }
      rate = 40;
    }

    if (mood === 'normal' && !act && (k.atk || k.riding && me === 'metal' || k.charging || k.guarding || k.sighting !== null || g.aimT > 0 || g.lock)) mood = 'fierce';
    // Suavizado hacia la postura pedida
    const f = 1 - Math.exp(-rate * dt);
    for (const key of KEYS) this.pose[key] += (T[key] - this.pose[key]) * f;

    // Pies sobre el terreno
    const ground = { l: 0, r: 0 };
    if (p.onGround && !k.riding && !p.dead && !p.cart && sp < 7) {
      const at = (x: number, z: number) => { const s0 = Math.sin(facing), c0 = Math.cos(facing), h = g.physics.ground(body.x + x * c0 + z * s0, body.y + 0.5, body.z - x * s0 + z * c0, 1); return h ? clamp(h.y - body.y, -0.35, 0.35) : 0; };
      if (!act || rest!.act !== 'show') ground.l = at(this.pose.lx, this.pose.lz); if (!act || rest!.act !== 'show') ground.r = at(this.pose.rx, this.pose.rz);
      this.pose.hy = Math.min(this.pose.hy, this.pose.hy + Math.min(0, ground.l, ground.r) * f);
    }

    const { group, tilt, rig } = this.model; if (me === 'relojero' && (k as Clockmaker).gear) drop += GEAR_R * 1.9;
    group.position.set(body.x, body.y + drop, body.z); { const q = act?.goo ?? 0; tilt.scale.set(1 + q * 0.4, 1 - q * 0.8, 1 + q * 0.4); }
    group.rotation.y = facing + spin; { const c = me === 'metal' ? (k as Metal).cling : me === 'lobodragon' ? (k as WolfDragon).climb : null; if (c) group.rotation.y = Math.atan2(-c.x, -c.z); }
    // Voltereta alrededor del centro del cuerpo
    let somersault = 0; const hung = act?.hang ?? hang;
    if (this.flipT < 1) { this.flipT = Math.min(1, this.flipT + simDt / 0.42); somersault = smooth(this.flipT) * Math.PI * 2 * this.flipDir; }
    const wet = p.swim !== null || p.diving; if (p.onGround || wet) this.flipT = 1;
    this.shadowBlend = damp(this.shadowBlend, pitch, p.dead ? 60 : 14, dt);
    // A nado gira por la cintura: el cuerpo queda tendido a flor de agua.
    this.afloat = damp(this.afloat, wet ? 1 : 0, wet ? 14 : 9, dt); this.quad = damp(this.quad, wolf?.prone && !somersault ? 1 : 0, 13, dt); if (wolf?.prone) this.proneH = wolf.prone; const lie = this.quad * 0.93, h = p.dead ? 0.1 : somersault || hung ? 0.95 : Math.max(this.afloat * 0.98, lie);
    tilt.rotation.set(this.shadowBlend + somersault + hung * Math.PI, 0, roll, 'YXZ');
    tilt.position.set(0, h + (act ? hung * 0.75 : 0) + (p.dead ? 0.08 : 0) + (this.proneH - 0.93) * this.quad * (p.dead ? 0 : 1), 0); rig.root.position.y = -h;
    if (somersault) { const c = Math.sin(this.flipT * Math.PI); this.pose.ly = Math.max(this.pose.ly, 0.45 * c); this.pose.ry = Math.max(this.pose.ry, 0.42 * c); }
    applyPose(rig, this.pose, ground);

    // Escudo en el antebrazo, o bajo los pies en la patineta
    const ride = !!k.skate || drop > 0 && me === 'espadachin'; this.shield.visible = shield || ride;
    if (ride) { this.shield.position.set(0, 0.06, 0.02); this.shield.rotation.set(-Math.PI / 2, 0, 0); this.shield.scale.setScalar(1.15); }
    // Lo que lleva bajo los pies al montar
    for (const id of ['rocket', 'hover', 'surf', 'wave', 'mar', 'broom', 'gear'] as const) { const u = this.under[id], on = id === 'gear' ? me === 'relojero' && !!(k as Clockmaker).gear : id === 'wave' ? me === 'metal' && !!(k as Metal).wave : id === 'broom' ? me === 'esgrimista' && !!(k as Duelist).broom : id === 'mar' ? me === 'sunny' && !!k.surf : id === 'surf' ? me !== 'sunny' && !!k.surf : !!k[id]; u.g.visible = on && this.opacity > 0.4; if (!on) continue; u.g.position.set(p.pos.x, p.pos.y + (id === 'broom' ? 0.74 : id === 'rocket' ? 0.14 : id === 'mar' ? -0.44 : id === 'surf' || id === 'wave' ? -0.02 : 0.02), p.pos.z); u.g.rotation.set(0, p.yaw, id === 'hover' ? 0 : roll, 'YXZ'); if ((id === 'rocket' || id === 'broom') && !p.onGround) u.g.rotation.x = clamp(-p.vel.y * 0.025, -0.4, 0.4); u.update(t, sp); }
    // Entrada de la Slime Rosa: cae hecha una bola
    this.goo.visible = gooed > 0; if (gooed > 0) { if (this.gooMetal !== (me === 'metal')) { this.gooMetal = me === 'metal'; const u = this.goo.material.uniforms; u.c.value.set(this.gooMetal ? '#7f8ca6' : '#ff8ac0'); u.l.value.set(this.gooMetal ? '#f2f8ff' : '#ffe0f0'); } this.goo.position.set(p.pos.x, p.pos.y + drop + 0.6, p.pos.z); this.goo.scale.set(1 - gooed * 0.12, 1 + gooed * 0.3, 1 - gooed * 0.12); const u = this.goo.material.uniforms; u.t.value = t; u.w.value = 1; }
    group.updateMatrixWorld(true); const whole = this.liquid.update(dt, g, rig, t, !p.dead && !hidden && this.opacity > 0.4); this.bolts.update(dt);
    if (shield) {
      const v = rig.bones.handL.getWorldPosition(this.base); rig.root.worldToLocal(v);
      this.shield.position.set(v.x * 0.6, v.y + 0.02, v.z + 0.09); this.shield.rotation.set(-0.05, 0.05, 0);
      const full = clamp(k.guardT / 0.1, 0, 1); this.shield.scale.setScalar(easeOut(full) * (k.guardT > 1 ? 1.06 + Math.sin(t * 20) * 0.015 : 1));
      this.shield.updateMatrixWorld(true);
    }
    this.thrown.visible = !!k.thrown;
    if (k.thrown) { const s = k.thrown; this.thrown.position.set(s.pos.x, s.pos.y, s.pos.z); this.thrown.rotation.set(-Math.PI / 2 + 0.25, 0, s.t * 26, 'YXZ'); }
    for (const c of this.chains) c.update(dt, t);

    // Estela de la hoja
    const hand = rig.bones.handR; hand.updateWorldMatrix(true, true);
    const watch = me === 'relojero', pirate = me === 'sunny', art = me === 'rosa', duel = me === 'esgrimista', paintC = art ? this.color(k as Painter, t) : '', blade = art ? this.brush.group.children[0] : duel ? this.foil.children[0] : pirate ? this.arms.sword.children[0] : watch ? this.clock.key.children[0] : this.sword.group.children[0], long = art ? this.brush.length : duel ? 1.26 : pirate ? CUTLASS : watch ? KEY : this.sword.length; blade.localToWorld(this.base.set(0, art ? 0.62 : 0.3, 0)); blade.localToWorld(this.tip.set(0, long, 0));
    this.trail.update(dt, this.base, this.tip, (trail > 0 && me === 'espadachin') || (art && !!k.atk?.type.startsWith('brush') && k.atk.t / k.atk.dur < 0.75) || (duel && !!k.atk && k.atk.t / k.atk.dur < 0.8) || slashing, art ? paintC : duel ? '#9fe6ff' : pirate ? (k.atk?.type === 'cross' ? '#ffd84a' : '#ffe9c8') : watch ? (k.atk?.type === 'timeStrike' ? '#9fd8ff' : '#ffe9a8') : k.atk?.type === 'charged' ? '#9fc4ff' : k.atk?.type === 'spin' ? '#ffe2a0' : '#eaf2ff');
    (this.sword.glow.material as THREE.MeshBasicMaterial).opacity = glow;

    const armed = p.swim === null && !p.diving && (act ? act.armed && act.goo < 0.1 : !p.resting); if (act) this.trail.clear();
    if (duel) { const D = k as Duelist, a = D.stance !== null ? 0.8 : D.thrust ? 1 : k.charging ? clamp((k.charge - 0.2) / 0.6, 0, 1) * (k.charged ? 0.85 + Math.sin(t * 30) * 0.15 : 0.7) : k.atk ? 0.35 : 0; this.gleam.material.opacity = a * 0.8; this.point.material.opacity = a; this.foil.visible = armed; }
    this.sword.group.visible = this.staff.group.visible = this.brush.group.visible = armed; if (art) { this.brush.paint.material.color.set(paintC); const c = (k as Painter).mix !== null || k.charging ? 1 : 0; this.brush.glow.material.color.set(paintC); this.brush.glow.material.opacity = c * (0.6 + Math.sin(t * 12) * 0.15); this.brush.glow.scale.setScalar(1.1 + c * 0.5); this.brush.paint.scale.setScalar(1 + c * 0.35); }
    this.flask.visible = armed && !k.riding && !k.hook && !p.gliding && !(k.atk && k.atk.t / k.atk.dur > 0.32 && k.atk.type !== 'flask2');
    if (pirate) { const S = k as Sunny; this.arms.show(!armed || k.surf ? null : S.cannon ? 'cañón' : S.gun ? 'carabina' : 'espada', S.gun, S.kick); }
    { const me2 = me === 'titiritero', U = p.kits.titiritero as Puppeteer, B = this.bodies.titiritero.model.rig.bones, hung = act?.hang ?? 0; if (me2) this.weaver.update(dt, t, act ? Math.max(hung, 0) : U.arms, U.feedT > 0 || hung > 0.5 ? 1 : U.glow * 3, hung ? 'zurce' : U.feedT > 0 ? 'come' : U.spec || k.atk?.type === 'silk3' ? 'tira' : p.entryT > 0 ? 'abre' : 'teje'); this.silk.update(dt, t, g, me2 && !p.dead && !p.cart && !act && this.opacity > 0.3, { L: B.handL, R: B.handR }); }
    if (watch) this.clock.show(!armed || k.riding ? null : k.atk?.type === 'needle' ? 'aguja' : 'llave', k.charging ? clamp((k.charge - 0.2) / 0.6, 0, 1) : 0, t);
    // El loro: la lleva colgada, pelea por su cuenta o acude cuando le silba
    { const S = p.kits.sunny as Sunny, b = S.parrot, whistle = act && me === 'sunny' && rest!.act === 'show' && rest!.kind === 1; if (pirate && !p.dead && this.opacity > 0.4 && (p.gliding || this.riding)) { const h = rig.bones.handL.getWorldPosition(this.base); this.parrot.update(dt, t, { x: h.x, y: h.y + 0.16, z: h.z }, p.yaw, 'cuelga', p.vel.y); } else if (b) this.parrot.update(dt, t, b.pos, Math.atan2(b.vel.x, b.vel.z), 'vuela', b.vel.y); else if (whistle) this.perch(dt, t, rest!.t, rig, facing); else this.parrot.hide(); }
    if (me === 'lobodragon') { const w = k as WolfDragon; this.beast.update(dt, t, { glow: w.glow, fury: w.furious ? 1 : 0, wings: p.gliding ? 1 : 0, flap: 5, speed: sp, turn, up: p.onGround ? 0 : p.vel.y, gape: p.hurtT > 0 || p.entryT > 0 && p.entryT < 0.3 ? 0.9 : Math.max(act?.gape ?? 0, wolf?.gape ?? 0), prone: this.quad }); this.props(me).shirt(g.idle.torn, act && rest!.act === 'show' && rest!.kind === 1 ? Math.floor((rest!.t - 0.7) * 1.4) : 0); }
    if (act || this.rests[me]) this.props(me).update(dt, t, rest, act);
    // Pieles del Alquimista
    const skin = me === 'alquimista' ? k.skin?.kind ?? '' : '', glow3 = skin === 'piedra' ? [0.3, 0.3, 0.35] : skin === 'etereo' ? [0.1, 0.5 + Math.sin(t * 7) * 0.12, 0.48 + Math.sin(t * 7) * 0.12] : [0, 0, 0];
    if (skin !== this.skin) { this.skin = skin; for (const m of this.model.materials) m.color.set(skin === 'piedra' ? '#77777f' : skin === 'etereo' ? '#a8dede' : '#ffffff'); }
    // Cadena del Artificiero
    const lash = me === 'artificiero' && k.atk && (k.atk.type.startsWith('whip') || k.atk.type === 'lasso');
    if (k.hook || lash) { rig.bones.handR.getWorldPosition(this.base); if (k.hook) this.links.hook(k.hook, this.base, t); else this.links.whip(k.atk!, this.base, p.faceYaw ?? p.yaw, C.artificer.whipRange); } else this.links.hide();
    if (me === 'maga') { const c = k.charging ? clamp((k.charge - 0.3) / 0.9, 0, 1) : k.atk ? 0.5 : 0; this.staff.gem.scale.setScalar(1 + c * 0.9 + (k.charged ? Math.sin(t * 26) * 0.15 : 0)); this.staff.glow.scale.setScalar(0.9 + c * 1.8); (this.staff.gem.material as THREE.MeshBasicMaterial).color.set(k.charged ? '#e0c8ff' : k.atk ? SPARKS[k.atk.type === 'cast2' ? 1 : k.atk.type === 'cast3' ? 2 : 0] : '#9fe8ff'); }
    // Parpadeo y destellos
    this.blinkT -= dt; if (this.blinkT < -0.13) this.blinkT = 2 + Math.random() * 3;
    this.model.blink(act?.shut || this.blinkT < 0 ? 1 : 0); this.model.expression(mood);
    const hurt = p.hurtT > 0.15 ? 0.6 : 0;
    for (const m of this.model.materials) m.emissive.setRGB(glow3[0] + hurt, glow3[1] + hurt * 0.2, glow3[2] + hurt * 0.2);
    this.group.visible = !(p.mercyT > 0 && !p.dead && p.hurtT <= 0 && k.flip <= 0 && Math.sin(t * 45) > 0.55) && this.opacity > 0.4 && !hidden && whole;
  }
  private riding = false;
  /** Le silba: llega volando, se posa en su brazo y se va. */
  private perch(dt: number, t: number, q: number, rig: HumanoidModel['rig'], yaw: number): void {
    const h = rig.bones.handL.getWorldPosition(this.base), s = Math.sin(yaw), c = Math.cos(yaw), at = { x: h.x, y: h.y + 0.21, z: h.z }, fly = (k: number, side: number) => ({ x: at.x + (c * side * 3.4 + s * 1.5) * k, y: at.y + 2.6 * k * k + Math.sin(k * 5) * 0.2, z: at.z + (-s * side * 3.4 + c * 1.5) * k }); if (q < 0.9) { this.parrot.hide(); return; }
    if (q < 1.9) this.parrot.update(dt, t, fly(1 - smooth(q - 0.9), 1), yaw - 2, 'vuela', -3); else if (q < 5.1) this.parrot.update(dt, t, at, yaw + 0.5, 'posado'); else this.parrot.update(dt, t, fly(smooth((q - 5.1) / 0.9), -1), yaw - 1.4, 'vuela', 3);
  }
  /** Color de la brocha: el de la onda que saldría, arcoíris al cargar y uno por brochazo. */
  private color(k: Painter, t: number): string { return k.mix !== null ? HUE_COLORS[k.hue] : k.charging ? RAINBOW[Math.floor(t * 10) % 6] : k.atk?.type === 'brush1' ? '#ff5a7a' : k.atk?.type === 'brush2' ? '#4ad0ff' : k.atk?.type === 'brush3' ? '#ffd23a' : k.atk?.type === 'brushUp' ? '#7aff8a' : k.atk?.type === 'brushDown' ? '#c08bff' : HUE_COLORS[k.last]; }
  /** Gestos de ataque de la Maga, el Artificiero, el Alquimista y la Slime Rosa. */
  private others(a: Attack, set: (o: Partial<Pose>) => void, ground: boolean, sp: number): void {
    const u = clamp(a.t / a.dur, 0, 1), s = easeOut(clamp(u / 0.5, 0, 1)), step = ground && sp < 4;
    if (a.type === 'brush1') { const an = lerp(-2.6, 1.7, s); set({ ...swing(an, lerp(0.3, -0.25, s)), ...reach(lerp(-1.5, 1.36, s), lerp(0.16, -0.2, s), lerp(0.34, 0.44, s)), hYaw: lerp(-0.55, 0.4, s), sYaw: lerp(-0.5, 0.55, s), nYaw: lerp(0.6, -0.4, s), sPitch: 0.18, hy: -0.12, Lx: 0.26, Ly: -0.31, Lz: lerp(0.24, -0.26, s), Le: 0.7, Re: 0.6 }); }
    else if (a.type === 'brush2') { const an = lerp(-1.2, 1.9, s); set({ bx: lerp(0.4, -0.35, s), by: Math.sin(an), bz: Math.cos(an), Rx: lerp(0.14, -0.1, s), Ry: lerp(-0.4, 0.34, s), Rz: lerp(0.1, 0.32, s), hYaw: lerp(0.35, -0.3, s), sYaw: lerp(0.4, -0.35, s), nYaw: lerp(-0.4, 0.3, s), sPitch: lerp(0.35, -0.12, s), hy: lerp(-0.2, -0.02, s), Lx: 0.26, Ly: -0.31, Lz: lerp(-0.2, 0.2, s), Le: 0.7, Re: 0.5 }); }
    else if (a.type === 'brush3') { const an = lerp(2.95, 0.12, s); set({ bx: 0, by: Math.sin(an), bz: Math.cos(an), Rx: -0.02, Ry: lerp(0.42, -0.28, s), Rz: lerp(0.06, 0.42, s), Lx: lerp(-0.1, -0.06, s), Ly: lerp(0.38, -0.22, s), Lz: lerp(0.1, 0.36, s), Le: 0.5, Re: 0.4, sPitch: lerp(-0.3, 0.5, s), nPitch: lerp(-0.2, -0.1, s), hy: lerp(0.04, -0.26, s) }); }
    else if (a.type === 'brushUp') { const an = lerp(-1.3, 2, s); set({ bx: -0.08, by: Math.sin(an), bz: Math.cos(an), Rx: 0.02, Ry: lerp(-0.42, 0.42, s), Rz: 0.12 + Math.cos(an * 0.8) * 0.3, hy: lerp(-0.26, 0.04, s), sPitch: lerp(0.4, -0.22, s), nPitch: lerp(-0.1, -0.35, s), Lx: 0.24, Ly: -0.26, Lz: -0.2, Re: 0.4 }); }
    else if (a.type === 'brushDown') { set({ bx: 0, by: -1, bz: 0.06, Rx: 0.12, Ry: -0.16, Rz: 0.3, Lx: -0.12, Ly: -0.12, Lz: 0.3, Le: 0.9, Re: 0.9, sPitch: 0.3, nPitch: 0.35, lx: 0.12, ly: 0.42, lz: 0.02, lp: 0.7, rx: -0.12, ry: 0.42, rz: -0.12, rp: 0.9 }); return; }
    else if (a.type === 'bucket') set({ hYaw: lerp(-0.5, 0.3, s), sYaw: lerp(-0.5, 0.4, s), nYaw: lerp(0.6, -0.3, s), sPitch: lerp(-0.16, 0.34, s), hy: -0.1, ...swing(lerp(-2.9, 0.5, s), lerp(0.25, 0, s)), Rx: lerp(-0.14, 0.06, s), Ry: lerp(0.32, -0.06, s), Rz: lerp(0.02, 0.46, s), Re: 0.5, Lx: 0.1, Ly: lerp(0.2, -0.1, s), Lz: lerp(-0.1, 0.4, s), Le: 0.6 });
    else if (a.type === 'cast1' || a.type === 'cast2') { const m = a.type === 'cast1' ? 1 : -1, an = lerp(-1.1 * m, 0.25 * m, s); set({ ...reach(an, lerp(0.12, -0.05, s), 0.44), bx: Math.sin(an) * 0.7, by: lerp(0.8, 0.12, s), bz: Math.cos(an), hYaw: lerp(-0.35 * m, 0.2 * m, s), sYaw: lerp(-0.3 * m, 0.25 * m, s), sPitch: 0.08, Lx: 0.25, Ly: -0.31, Lz: lerp(0.2, -0.16, s), Le: 0.6 }); }
    else if (a.type === 'cast3' || a.type === 'burst') set({ Rx: 0.02, Ry: lerp(0.32, 0, s), Rz: lerp(0.14, 0.5, s), Re: 0.4, bx: 0, by: Math.sin(lerp(2.5, 0.16, s)), bz: Math.cos(lerp(2.5, 0.16, s)), sPitch: lerp(-0.2, 0.25, s), Lx: 0.06, Ly: -0.06, Lz: 0.4, Le: 0.7, hy: -0.08 });
    else if (a.type === 'gust') set({ Rx: -0.08, Ry: lerp(0.24, ground ? -0.14 : -0.2, s), Rz: 0.34, bx: 0, ...(ground ? { by: 1, bz: lerp(-0.2, 0.12, s) } : { by: -1, bz: 0.2 }), Lx: 0.34, Ly: -0.05, Lz: 0.1, Le: 0.9, hy: lerp(0.02, -0.18, s), sPitch: 0.25, ...(ground ? {} : { ly: 0.35, ry: 0.35, lp: 0.8, rp: 0.9 }) });
    else if (a.type === 'lasso') { const q = u * Math.PI * 5; set({ Rx: -0.04 + Math.sin(q) * 0.12, Ry: 0.44, Rz: 0.05 + Math.cos(q) * 0.12, Re: 0.3, sPitch: -0.1, nPitch: -0.3, Lx: 0.27, Ly: -0.3, Lz: 0.1, hy: -0.06 }); }
    else if (a.type === 'whip2') set({ Rx: 0, Ry: lerp(0.44, -0.12, s), Rz: lerp(-0.12, 0.44, s), Re: 0.4, sPitch: lerp(-0.25, 0.35, s), hYaw: -0.15, Lx: 0.25, Ly: -0.31, Lz: -0.1, hy: lerp(0, -0.14, s) });
    else if (a.type === 'whip1' || a.type === 'whip3') { const m = a.type === 'whip1' ? 1 : -1, an = lerp(-1.5 * m, 1 * m, s); set({ ...reach(an, a.type === 'whip3' ? lerp(-0.25, 0.2, s) : -0.02, 0.45), Re: 0.6, hYaw: lerp(-0.5 * m, 0.3 * m, s), sYaw: lerp(-0.5 * m, 0.45 * m, s), nYaw: lerp(0.5 * m, -0.3 * m, s), sPitch: 0.14, hy: -0.1, Lx: 0.26, Ly: -0.31, Lz: lerp(0.2, -0.2, s), Le: 0.7 }); }
    else if (a.type === 'toss') set({ Rx: 0.04, Ry: lerp(0.3, -0.1, s), Rz: lerp(-0.2, 0.46, s), Re: 0.5, hYaw: lerp(-0.4, 0.3, s), sYaw: lerp(-0.4, 0.4, s), sPitch: lerp(-0.1, 0.3, s), Lx: 0.24, Ly: -0.31, Lz: -0.18 });
    else if (a.type === 'flask1' || a.type === 'flask2' || a.type === 'flask3' || a.type === 'flaskBig') { const L = a.type === 'flask2', big = a.type === 'flask3' || a.type === 'flaskBig', m = L ? 1 : -1, q = { x: 0.06 * m, y: lerp(big ? 0.44 : 0.32, -0.14, s), z: lerp(-0.08, 0.46, s) }; set({ hYaw: lerp(0.4 * m, -0.3 * m, s), sYaw: lerp(0.45 * m, -0.4 * m, s), nYaw: lerp(-0.6 * m, 0.3 * m, s), sPitch: lerp(-0.14, 0.32, s), hy: -0.07, ...(L ? { Lx: q.x, Ly: q.y, Lz: q.z, Le: 0.5, Rx: -0.24, Ry: -0.31, Rz: -0.18 } : { Rx: q.x, Ry: q.y, Rz: q.z, Re: 0.5, Lx: 0.24, Ly: -0.31, Lz: -0.18 }) }); }
    else if (a.type === 'cloud') set({ hy: lerp(0, -0.26, s), sPitch: lerp(-0.1, 0.5, s), Rx: -0.06, Ry: lerp(0.44, -0.4, s), Rz: 0.26, Lx: 0.34, Ly: lerp(0.2, -0.05, s), Lz: 0.05 });
    else if (a.type === 'drop') set({ Rx: 0, Ry: lerp(0, -0.42, s), Rz: 0.16, sPitch: 0.35, nPitch: 0.4, ly: 0.4, ry: 0.4, lp: 0.8, rp: 0.9, Lx: 0.3, Ly: 0.05, Lz: 0 });
    else if (a.type === 'jab') { const e = u < 0.18 ? 0 : u < 0.62 ? easeOut(clamp((u - 0.18) / 0.2, 0, 1)) : 1 - smooth(clamp((u - 0.62) / 0.3, 0, 1)); set({ hYaw: lerp(-0.5, 0.35, e), sYaw: lerp(-0.45, 0.5, e), nYaw: lerp(0.7, -0.6, e), sPitch: lerp(0, 0.2, e), hy: -0.12, Rx: lerp(-0.22, 0.04, e), Ry: lerp(-0.16, -0.02, e), Rz: lerp(-0.12, 0.46, e), Re: lerp(0.9, 0.2, e), Lx: 0.2, Ly: lerp(-0.1, -0.24, e), Lz: lerp(0.3, -0.16, e), Le: 0.8 }); }
    else if (a.type === 'smash') { const q = easeOut(clamp((u - 0.3) / 0.2, 0, 1)); set({ hYaw: 0, sYaw: 0, nYaw: 0, sPitch: lerp(-0.34, 0.6, q), nPitch: lerp(0.1, -0.4, q), hy: lerp(0.03, -0.26, q), Lx: 0.07, Rx: -0.07, Ly: lerp(0.42, -0.26, q), Ry: lerp(0.42, -0.26, q), Lz: lerp(-0.06, 0.4, q), Rz: lerp(-0.06, 0.4, q), Le: 0.3, Re: 0.3 }); }
    else if (a.type === 'blades') set({ hYaw: 0, sYaw: 0, nYaw: 0, sPitch: 0.16, hy: -0.18, lx: 0.2, rx: -0.2, lz: 0.08, rz: -0.08, Lx: 0.46, Ly: -0.08, Lz: 0.04, Rx: -0.46, Ry: -0.08, Rz: 0.04, Le: 0.2, Re: 0.2 });
    else if (a.type === 'spike') { const q = easeOut(clamp((u - 0.12) / 0.22, 0, 1)); set({ hYaw: lerp(-0.3, 0.2, q), sYaw: lerp(-0.3, 0.3, q), nYaw: 0, sPitch: lerp(0.4, -0.18, q), nPitch: lerp(-0.1, -0.5, q), hy: lerp(-0.28, 0.04, q), Rx: lerp(-0.1, 0.02, q), Ry: lerp(-0.34, 0.46, q), Rz: lerp(0.16, 0.12, q), Re: 0.2, Lx: 0.24, Ly: -0.26, Lz: -0.18 }); }
    // Esgrima: siempre de perfil, con el brazo libre equilibrando atrás
    else if (a.type === 'cut' || a.type === 'back') { const m = a.type === 'cut' ? 1 : -1, an = lerp(-1.35 * m, 1.1 * m, s); set({ hYaw: lerp(0.15, 0.5, s) + 0.15 * m, sYaw: lerp(-0.25 * m, 0.3 * m, s), nYaw: lerp(0, -0.55, s), sPitch: 0.1, hy: -0.12, ...reach(an, lerp(0.14 * m, -0.12 * m, s), 0.43), bx: Math.sin(an * 1.25), by: lerp(0.25 * m, -0.2 * m, s), bz: Math.cos(an * 1.25), Re: 0.5, Lx: 0.2, Ly: 0.08, Lz: -0.3, Le: 0.8 }); if (step) set({ lx: 0.1, lz: -0.3, lt: 0.8, lp: 0.4 * s, rx: -0.03, rz: lerp(0.12, 0.34, s), rt: -0.4, ry: Math.sin(s * Math.PI) * 0.04 }); return; }
    else if (a.type === 'poke' || a.type === 'thrust' || a.type === 'riposte') { const e = a.type === 'thrust' ? 1 : easeOut(clamp(u / 0.32, 0, 1)) * (1 - 0.7 * smooth(clamp((u - 0.62) / 0.38, 0, 1))); set({ hy: -0.12 - 0.12 * e, hz: 0.08 * e, hYaw: 0.75 + 0.2 * e, sYaw: 0.2 + 0.15 * e, nYaw: -0.9 - 0.25 * e, sPitch: 0.06 + 0.12 * e, ...ahead(0.95 + 0.35 * e, lerp(0.14, 0.48, e), 0.02, 0), Re: 0.5, Lx: 0.2, Ly: lerp(0.2, -0.1, e), Lz: lerp(-0.26, -0.42, e), Le: 0.3 }); if (ground) set({ lx: 0.08, lz: lerp(-0.26, -0.5, e), lt: 0.9, lp: 0.6 * e, rx: -0.03, rz: lerp(0.2, 0.6, e), rt: -0.5 }); else set({ lx: 0.06, ly: 0.16, lz: -0.5, lp: 1.2, lt: 0.3, rx: -0.06, ry: 0.36, rz: 0.2, rp: 0.5, rt: -0.2 }); return; }
    else if (a.type === 'rise') { const an = lerp(-0.6, 1.75, s); set({ hYaw: 0.5, sYaw: 0.15, nYaw: -0.6, bx: -0.35, by: Math.sin(an), bz: Math.cos(an), Rx: -0.14, Ry: lerp(-0.36, 0.42, s), Rz: 0.1 + Math.cos(an * 0.8) * 0.3, Re: 0.4, hy: lerp(-0.26, 0.05, s), sPitch: lerp(0.35, -0.2, s), nPitch: lerp(-0.1, -0.4, s), Lx: 0.24, Ly: -0.2, Lz: -0.24 }); }
    else if (a.type === 'plunge') { set({ hYaw: 0.2, sYaw: 0, nYaw: -0.1, bx: 0, by: -1, bz: 0.04, Rx: -0.02, Ry: -0.24, Rz: 0.26, Re: 0.8, Lx: 0.36, Ly: 0.2, Lz: -0.1, Le: 0.6, sPitch: 0.26, nPitch: 0.35, lx: 0.1, ly: 0.5, lz: 0.02, lp: 0.7, rx: -0.1, ry: 0.34, rz: -0.16, rp: 1 }); return; }
    else if (a.type === 'orb') set({ hYaw: 0, sYaw: 0, nYaw: 0, sPitch: lerp(-0.05, 0.28, s), hy: -0.12, Lx: 0.09, Ly: lerp(-0.1, -0.02, s), Lz: lerp(0.2, 0.46, s), Le: 0.3, Rx: -0.09, Ry: lerp(-0.1, -0.02, s), Rz: lerp(0.2, 0.46, s), Re: 0.3 });
    if (step && a.type !== 'gust' && a.type !== 'lasso' && a.type !== 'blades') set({ ...STANCE, rp: 0.4 * s }); else if (step) set({ lx: 0.17, rx: -0.17, lt: 0.35, rt: -0.4 });
  }
  teleported(): void { if (!this.bodies[this.who]) return; for (const c of this.chains) c.reset(); this.trail.clear(); this.flipT = 1; }
}
