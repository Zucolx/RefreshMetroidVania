// Une la simulación con la pantalla: crea la escena y la pone al día.
import type { Puppet } from '../sim/enemies/theater.ts';
import * as THREE from 'three';
import { FollowCamera } from '../core/camera.ts';
import { damp, wrap, yawOf, type V3 } from '../core/math.ts';
import { IntroStage } from './intro-stage.ts';
import { CONFIG as C } from '../data/config.ts';
import type { GameEvent } from '../sim/events.ts';
import type { Game } from '../sim/game.ts';
import type { Artificer } from '../sim/kits/artificer.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import { createEnemy } from '../sim/enemies/types.ts';
import type { EnemyType } from '../sim/level.ts';
import { Effects } from './effects.ts';
import { halos } from './glade-buildings.ts';
import { enemyView, type EnemyView } from './enemy-view.ts';
import { Crew } from './crew.ts';
import { seated } from './tables.ts';
import { PlayerView } from './player-view.ts';
import { NpcsView } from './npc-view.ts';
import { OpenWorld } from './open-world.ts';
import { PalsView } from './pals.ts';
import { ArenaView } from './arena-view.ts';
import { FearView } from './fear.ts';
import { Aura } from './aura.ts';
import { CompassView } from './compass-view.ts';
import type { CharId } from '../data/characters.ts';
import { LandAmuletView } from './land-amulet-view.ts';
import { PropsView } from './props-view.ts';
import { detail } from './detail.ts';
import { gelSamples } from './gel.ts';
import { MechaView } from './scrap-view.ts';
import { spark } from './slime-props.ts';
import { PaintView } from './paint-view.ts';
import { ThornFx } from './thorn-view.ts';
import { ForgeFx } from './forge-props.ts';
import { MoorFx } from './moor-props.ts';
import { HarborFx } from './harbor-props.ts';
import { LiftsView } from './castle-props.ts';
import { ClockFx } from './clock-view.ts';
import { TheaterFx } from './theater-props.ts';
import { SIGHT } from './theater-sight.ts';
import { DEN } from './lair-sight.ts';
import { shrunk } from '../data/lair.ts';
import type { Cat } from '../sim/enemies/lair.ts';
import { moorSamples } from './moor-buildings.ts';
import { lavaSamples } from './forge-buildings.ts';
import { foliage, leafDepth, leafMaterial } from './trees.ts';
import { FOG, WorldView, type WorldLike } from './world.ts';
import { surface } from '../sim/level.ts';

const SHAKE: Partial<Record<GameEvent['type'], number>> = { blast: 0.14, quake: 0.2, break: 0.24, rocket: 0.12, arena: 0.16, crystal: 0.12, bounce: 0.05, slam: 0.07, parry: 0.1, hurt: 0.16, crash: 0.24, explosion: 0.24, shockwave: 0.22, hazard: 0.14, charged: 0.07, kill: 0.06 };

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(C.camera.fov, 1, 0.12, 900);
  readonly cam = new FollowCamera();
  readonly fx: Effects;
  readonly world: WorldLike;
  private tokens: LandAmuletView; readonly player: PlayerView; private crew: Crew; private props: PropsView; private npcs: NpcsView; private pals: PalsView; private arena: ArenaView; private fear: FearView; private aura = new Aura(); private paint: PaintView; private thorn: ThornFx; private forge: ForgeFx; private moor: MoorFx; private harbor: HarborFx; private lifts: LiftsView; private clock: ClockFx; private theater: TheaterFx; private compass: CompassView;
  /** Ángulo de la toma de portada (null durante la partida). */
  titleShot: number | null = null;
  private enemies = new Map<Enemy, EnemyView>();
  /** Modelos libres por tipo. Construir uno cuesta varios milisegundos: se reciclan y se preparan de antemano. */
  private reserve = new Map<string, EnemyView[]>(); private stockT = 0;
  private static kind = (e: Enemy): string => e.type + (e.spawn.elite ? '*' : '');
  private take(e: Enemy): EnemyView { const k = GameView.kind(e); let v = this.reserve.get(k)?.pop(); if (v) v.adopt(e); else v = enemyView(e); this.enemies.set(e, v); this.scene.add(v.group); return v; }
  private store(v: EnemyView, k = GameView.kind(v.e)): void { this.scene.remove(v.group); const l = this.reserve.get(k); if (l) l.push(v); else this.reserve.set(k, [v]); }
  private drop(e: Enemy, v: EnemyView): void { this.enemies.delete(e); this.store(v); }
  /** Un modelo nuevo para la reserva, sin que exista el enemigo. */
  private spare(g: Game, k: string): EnemyView { const p = g.player.pos, e = createEnemy(g, { type: k.replace('*', '') as EnemyType, x: p.x, z: p.z, elite: k.endsWith('*') }); g.physics.remove(e.capsule); return enemyView(e); }
  /** Rellena la reserva de uno en uno, sin prisa, para que una oleada no dé un tirón. */
  private stock(g: Game, all = false): void {
    if (g.level.style !== 'mundo' || !all && ++this.stockT % 20) return;
    for (const [k, n] of STOCK) while ((this.reserve.get(k)?.length ?? 0) < n) { this.store(this.spare(g, k), k); if (!all) return; }
  }
  private reticle: THREE.Group;
  private boxes: THREE.LineSegments[] = []; private marks: THREE.Material[] = []; private soft = 0;
  private t = 0; private w = 0; private h = 0; private quality = '';

  constructor(canvas: HTMLCanvasElement, g: Game) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(FOG);
    this.world = g.level.style === 'mundo' ? new OpenWorld(this.scene, g.level, g.player.pos) : new WorldView(this.scene, g.level);
    this.player = new PlayerView(this.scene); this.crew = new Crew(this.player); this.props = new PropsView(this.scene, g); this.npcs = new NpcsView(this.scene, g); this.pals = new PalsView(this.scene); this.arena = new ArenaView(this.scene); this.fear = new FearView(this.scene); this.compass = new CompassView(this.scene); this.tokens = new LandAmuletView(this.scene); this.paint = new PaintView(this.scene); this.thorn = new ThornFx(this.scene); this.forge = new ForgeFx(this.scene, g.level); this.moor = new MoorFx(this.scene); this.harbor = new HarborFx(this.scene); this.lifts = new LiftsView(this.scene, g); this.clock = new ClockFx(this.scene); this.theater = new TheaterFx(this.scene);
    this.fx = new Effects(this.scene, this.player.bolts);
    spark.bolts = this.player.bolts; MechaView.spark = (a, b) => this.player.bolts.add(a, b, { life: 0.12, w: 0.05 }); MechaView.puff = (x, y, z) => this.fx.puff(x, y, z); this.reticle = this.makeReticle(); this.scene.add(this.reticle);
    this.snap(g);
  }

  private makeReticle(): THREE.Group {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Shape(); s.moveTo(0, 0.52); s.lineTo(0.11, 0.7); s.lineTo(-0.11, 0.7); s.closePath();
      const a = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#1e1e1e', depthTest: false, transparent: true, side: THREE.DoubleSide })), b = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#c5a059', depthTest: false, transparent: true, side: THREE.DoubleSide }));
      this.marks.push(a.material, b.material); a.scale.setScalar(1.05); a.position.y = -0.035; a.renderOrder = 8; b.renderOrder = 9; const q = new THREE.Group(); q.rotation.z = (i * Math.PI) / 2; q.add(a, b); g.add(q);
    }
    g.visible = false; return g;
  }

  /** El jugador mueve la cámara con el ratón. */
  mouse = false; /** Anilla que encuadra la cámara (la interfaz también la usa). */ interest: V3 | null = null;
  /** Qué debe encuadrar la cámara: la pelea o, si se explora, la anilla del gancho. */
  private attention(g: Game) {
    const main = g.lock ?? g.focus, foes: V3[] = []; let focus: V3 | null = null;
    for (const e of g.threats) if (!e.dead) { const c = e.center; if (e === main) focus = c; foes.push(c); }
    if (main && !focus) foes.push(focus = main.center);
    this.interest = g.player.who === 'artificiero' ? (g.player.kits.artificiero as Artificer).interest(g) : null;
    const cat = g.enemies.find((e) => e.type === 'gato' && !e.dead && !!e.spawn.arena) as Cat | undefined, t = g.enemies.find((e) => e.type === 'titere' && !e.dead) as Puppet | undefined, giant = t ? { ...t.pos, h: 6.5, up: t.flying || t.state === 'drop', wide: Math.min(1, Math.max(0, this.camera.aspect - 0.45)) } : cat ? { ...cat.pos, y: cat.pos.y - (cat.flying ? 2 : 0), h: 4.2, up: cat.state === 'drop', wide: Math.min(1, Math.max(0, this.camera.aspect - 0.45)) } : null; return { giant, combat: g.aimT > 0 && g.combatT > 0, size: main ? main.radius : 0, tall: main && !main.dead ? main.height * main.scale : 0, focus, foes, interest: this.interest, aim: g.player.kit.sighting !== null };
  }
  private subject(g: Game) { const p = g.player; return { pos: p.pos, vel: p.vel, yaw: p.yaw, grounded: p.onGround || p.swim !== null, target: g.lock ? g.lock.center : null, ...this.attention(g), rail: !!p.cart, free: this.mouse, busy: !!p.kit.atk || p.hurtT > 0 || p.kit.hook?.phase === 'swing' }; }
  /** La cámara no se mete bajo el agua: la superficie la frena como si fuera suelo. */
  private overWater(g: Game, o: { x: number; y: number; z: number }, x: number, y: number, z: number): number { if (y > -0.01 || g.player.diving) return 99; const w = g.level.water(o.x, o.z) + 0.3; if (w < -90) return 99; const d = Math.max(0.6, (o.y - w) / -y); return o.y < w - 1.2 || g.level.height(o.x + x * d, o.z + z * d) > w ? 99 : d; }
  snap(g: Game): void { this.cam.snap(this.subject(g)); this.player.teleported(); g.snapCamera = false; }

  applyQuality(): void {
    const q = C.render.quality; if (q === this.quality) return; this.quality = q;
    this.ratio = q === 'baja' ? Math.min(devicePixelRatio, 1) * 0.8 : q === 'media' ? Math.min(devicePixelRatio, 1.25) : Math.min(devicePixelRatio, 2); this.renderer.setPixelRatio(this.ratio * this.scale);
    this.renderer.shadowMap.enabled = q !== 'baja'; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.world.sun.castShadow = q !== 'baja'; this.world.sun.shadow.mapSize.setScalar(q === 'alta' ? 2048 : 1024); this.world.sun.shadow.map?.dispose(); this.world.sun.shadow.map = null;
    this.world.quality?.(q);
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const k of Array.isArray(m) ? m : [m]) k.needsUpdate = true; });
    this.w = 0;
  }

  events(list: GameEvent[], g?: Game): void {
    for (const e of list) {
      this.fx.on(e); this.harbor.on(e); this.theater.on(e); this.player.silk.on(e); if (e.type === 'timebubble') this.clock.pop(e.x, e.y, e.z, e.r ?? 3, e.kind === 'entrada' ? 1.2 : 0.7, e.kind !== 'entrada', e.kind === 'entrada'); else if (e.type === 'rewind') this.clock.pop(e.x, e.y, e.z, 1.6, 0.6, false, true); else if (e.type === 'tick' && e.kind !== 'cuerda') this.clock.pop(e.x, e.y, e.z, e.kind === 'eco' ? 0.8 : e.kind === 'aguja' ? 0.9 : 1.4, e.kind === 'eco' ? 0.35 : 0.7, e.kind === 'aguja', e.kind === 'marca', '#f2d27a');
      if (e.type === 'swing' && g) this.forge.on(e, g);
      if (e.type === 'spikes') this.thorn.spike(e.x, e.y, e.z, e.r ?? 1.6, e.kind === 'seca');
      const s = SHAKE[e.type]; if (s) this.cam.shake(s);
      if (e.type === 'land' && (e.a ?? 0) > 0.75) this.cam.shake(0.08);
      if (e.type === 'omen') { (this.world as Partial<OpenWorld>).omen?.(); this.cam.shake(0.1); }
      if (e.type === 'doubleJump') this.player.flip(1);
      if (e.type === 'crash') this.player.flip(-1);
      if (e.type === 'sight' && e.a !== undefined) this.cam.recenter(e.a);
      if (e.type === 'recenter') this.cam.recenter(this.interest && g ? yawOf(this.interest.x - g.player.pos.x, this.interest.z - g.player.pos.z) : null);
    }
  }

  /** dt real; simDt avanza solo cuando la partida corre (pausa y pausas de impacto). */
  update(dt: number, simDt: number, g: Game, look: { x: number; y: number }, zoom: number): void {
    this.applyQuality();
    const w = innerWidth, h = innerHeight; if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.renderer.setSize(w, h, false); }
    this.t += dt; this.frame++; this.lastDt = dt;
    if (g.snapCamera && this.titleShot === null) this.snap(g);
    seated.x = g.player.resting?.x ?? 1e9; seated.z = g.player.resting?.z ?? 0; this.touched = !!(look.x || look.y || zoom); const cine = this.titleShot === null ? this.cine(g) : null;
    if (cine) {
      const P = this.cam.pos, L = this.cam.look;
      if (cine.soft && !cine.cut) {
        // Da la vuelta alrededor de lo que mira: nunca lo atraviesa
        const k = 1 - Math.exp(-cine.soft * dt), O = (p: V3, l: V3) => [Math.atan2(p.x - l.x, p.z - l.z), Math.hypot(p.x - l.x, p.z - l.z), p.y - l.y] as const, [a0, d0, h0] = O(P, L), [a1, d1, h1] = O(cine.pos, cine.look), a = a0 + wrap(a1 - a0) * k, d = d0 + (d1 - d0) * k; for (const c of ['x', 'y', 'z'] as const) L[c] += (cine.look[c] - L[c]) * k; P.x = L.x + Math.sin(a) * d; P.z = L.z + Math.cos(a) * d; P.y = L.y + h0 + (h1 - h0) * k;
      } else { const k = cine.cut || !this.wasCine ? 1 : 1 - Math.exp(-3.2 * dt); for (const a of ['x', 'y', 'z'] as const) { P[a] += (cine.pos[a] - P[a]) * k; L[a] += (cine.look[a] - L[a]) * k; } }
    } else if (this.wasCine && !this.wasSoft) this.cam.snap(this.subject(g));
    this.wasCine = !!cine; this.wasSoft = !!cine?.soft && !g.player.resting;
    if (cine) { /* la escena manda */ } else if (this.titleShot !== null) {
      const a = this.titleShot, p = g.player.pos, D = 3.5, sx = -Math.cos(a) * -0.95, sz = Math.sin(a) * -0.95;
      this.cam.look = { x: p.x + sx, y: p.y + 1.12, z: p.z + sz };
      this.cam.pos = { x: this.cam.look.x - Math.sin(a) * D, y: p.y + 1.0, z: this.cam.look.z - Math.cos(a) * D };
      if (this.t > 0.1) g.snapCamera = true;
    } else if (simDt > 0) {
      this.cam.update(dt, this.subject(g), look, zoom, (o, x, y, z, m) => { const l = Math.hypot(x, y, z) || 1, r = g.physics.cast(o, x / l, y / l, z / l, m, true), w = this.overWater(g, o, x / l, y / l, z / l); return r && r.dist < w ? { dist: r.dist } : w < m ? { dist: w } : r && { dist: r.dist }; });
    }
    this.player.opacity = this.cam.closeness < 0.9 ? 0 : 1;
    if (cine) this.player.opacity = 1;
    const frozen = g.hitstop > 0 ? 0 : simDt;
    if (simDt > 0) {
      this.player.update(frozen, g, frozen * C.general.speed); this.player.shrink(shrunk(g.player.pos), this.t, Math.min(1, g.player.speed / 9)); this.crew.update(frozen, this.t, g);
      const alive = new Set(g.enemies), open = g.level.style === 'mundo'; for (const [e, v] of this.enemies) if (!alive.has(e)) this.drop(e, v);
      this.stock(g);
      for (const e of g.enemies) {
        // Solo tiene modelo lo que está cerca: el mapa puede crecer sin que esto cueste más.
        const d = Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z); let v = this.enemies.get(e); if (open && d > 72) { if (v) { if (d > 88) this.drop(e, v); else v.group.visible = false; } continue; } v ??= this.take(e); v.group.visible = true; detail(v.group, d); v.group.visible = v.group.visible && this.inSight(e.pos, 3 * e.scale, d);
        // Lejos o fuera de la imagen se anima a saltos: no se nota y cuesta la mitad o menos.
        const every = !v.group.visible ? 4 : d > 45 ? 3 : d > 26 ? 2 : 1; v.owed += simDt; v.owedSim += frozen * C.general.speed; if ((this.frame + e.id) % every === 0) { const vis = v.group.visible; v.update(v.owed, v.owedSim, g); v.group.visible = v.group.visible && vis; v.owed = v.owedSim = 0; } }
      this.fx.update(simDt, g); this.props.update(simDt, this.t, g); this.npcs.update(simDt, g, (p, r, d) => this.inSight(p, r, d)); this.pals.update(this.t, g); this.arena.update(simDt, this.t, g); this.fear.update(dt, this.t, g, this.camera); this.compass.update(simDt, this.t, g); this.tokens.update(this.t, g, this.camera.position, this.player.model.rig.bones.hips, WAIST[g.player.who] ?? 0.165); this.paint.update(simDt, g); this.thorn.update(simDt, g); this.forge.update(simDt, g); this.moor.update(simDt, g); this.lifts.update(this.t, this.camera.position); this.clock.update(simDt, this.t, g, this.camera); this.theater.update(simDt, this.t, g, this.camera.position); this.harbor.update(simDt, g, (this.world as Partial<OpenWorld>).dive != null);
    }
    // Más campo de visión a gran velocidad
    const fov = C.camera.fov + (g.player.sprinting ? 5 : 0) + (g.player.kit.riding ? 11 : 0) - (g.player.kit.sighting !== null ? 8 : 0) + (g.player.gliding ? 4 : 0) + (g.player.dashT > 0 ? 5 : 0) + (w < h ? 14 : 0) - (this.wasCine && g.story?.stage.frame ? 14 : 0);
    this.camera.fov = cine?.cut && g.story?.stage.frame ? fov : damp(this.camera.fov, fov, 7, dt); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // Quien bucea se lleva la cámara debajo: la superficie hace de techo. Al salir, vuelve a hacer de suelo.
    { const p = g.player, w = surface(g.level, this.cam.pos.x, this.cam.pos.z), under = p.diving && !cine; this.dip = damp(this.dip, under ? 1 : 0, under ? 7 : 11, dt); if (w > -90 && this.dip > 0.01 && this.cam.pos.y > w - 0.5) { const k = this.dip > 0.98 ? 1 : this.dip; this.cam.pos.y += (w - 0.5 - this.cam.pos.y) * k; } const W = this.world as Partial<OpenWorld>; if ('dive' in W) W.dive = w > -90 && this.cam.pos.y < w - 0.02 ? w : null; }
    this.camera.position.set(this.cam.pos.x, this.cam.pos.y, this.cam.pos.z); this.camera.lookAt(this.cam.look.x, this.cam.look.y, this.cam.look.z); SIGHT.update(this.camera, g.player.pos); DEN.update(this.camera, g.player.pos);

    // Fijado: marca grande que gira. Enfoque automático: la misma, pequeña y discreta.
    // El apuntado se ve en su propia silueta: un aura del color que contrasta con el lugar.
    const target = g.lock ?? g.focus, own = target && !cine ? this.enemies.get(target) : null, accent = this.world.accent ?? ACCENT; this.aura.update(dt, this.t, own?.group.visible ? own.group : null, !!g.lock, accent); for (let i = 1; i < this.marks.length; i += 2) (this.marks[i] as THREE.MeshBasicMaterial).color.copy(this.aura.tone);
    const aim = g.lock; this.soft = damp(this.soft, g.lock ? 1 : 0, 12, dt);
    this.reticle.visible = !!aim && !cine;
    if (aim) { const c = aim.center; this.reticle.position.set(c.x, c.y, c.z); this.reticle.quaternion.copy(this.camera.quaternion); this.reticle.rotateZ(this.t * 1.2); for (const m of this.marks) m.opacity = 0.5 + 0.5 * this.soft; this.reticle.scale.setScalar((0.55 + 0.45 * this.soft) * (0.9 + Math.sin(this.t * 6) * 0.05) * Math.max(0.8, this.camera.position.distanceTo(this.reticle.position) / 9)); }
    this.hitboxes(g);
    this.world.update(this.t, this.intro ? this.camera.position : this.player.group.position, this.camera.position, this.camera.getWorldDirection(this.tmp)); this.fit(); if ((this.world as Partial<OpenWorld>).dive != null) this.renderer.setClearColor((this.scene.fog as THREE.Fog).color); this.world.before?.(this.renderer, this.quality); this.shadows();
    this.renderer.render(this.scene, this.camera);
  }

  /** Cuadro del editor: cámara libre y el mundo quieto. */
  still(dt: number, g: Game, focus: V3): void {
    this.applyQuality(); const w = innerWidth, h = innerHeight; if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.renderer.setSize(w, h, false); }
    this.t += dt; g.player.pos = { ...focus }; this.player.group.visible = false; this.player.group.position.set(focus.x, focus.y, focus.z);
    for (const e of g.enemies) { const v = this.enemies.get(e) ?? this.take(e); v.group.visible = Math.hypot(e.pos.x - focus.x, e.pos.z - focus.z) < 80; if (v.group.visible) v.update(dt, dt, g); }
    this.props.update(dt, this.t, g); this.npcs.update(dt, g);
    this.camera.aspect = w / h; this.camera.fov = 50; this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(); SIGHT.update(this.camera, focus); DEN.update(this.camera, focus);
    this.world.update(this.t, this.player.group.position, this.camera.position, this.camera.getWorldDirection(this.tmp)); this.fit(); this.renderer.shadowMap.autoUpdate = true; this.renderer.render(this.scene, this.camera);
  }

  private wasCine = false; private wasSoft = false; private still0 = true; private seatCam = -1; private nextCam = -1; private touched = false; private intro: IntroStage | null = null; private lastDt = 0;
  /** Encuadre de diálogos, mesas y escenas; null: cámara normal. */
  private cine(g: Game): { pos: V3; look: V3; cut: boolean; soft?: number } | null {
    const s = g.story, p = g.player; if (!s) return null;
    if (s.intro) { this.intro ??= new IntroStage(g, this.scene); return this.intro.show(s.intro, g, this.world as OpenWorld, this.lastDt); }
    if (this.intro) { this.intro.end(this.scene, this.world as OpenWorld); this.intro = null; }
    if (s.shot && !s.stage.frame) return s.shot; s.stage.camYaw = this.cam.yaw; s.stage.narrow = innerWidth < innerHeight; if (s.stage.frame) return s.stage.frame;
    if (p.resting) {
      // A la mesa: vueltas lentas; cuando alguien se levanta a actuar, se le mira por encima de la mesa
      const t = p.resting, w = g.idle.show, e = w && g.idle.seats[w.i]; if (!e) return { ...this.clear(g, { x: t.x, y: t.y + 0.9, z: t.z }, t.yaw + 1.65 + Math.sin(this.t * 0.12) * 0.45, 4.3, 0.5, !this.wasCine), soft: 1.8 };
      const duo = g.idle.mate, x = duo ? (e.spot.x + duo.pos.x) / 2 : e.spot.x, z = duo ? (e.spot.z + duo.pos.z) / 2 : e.spot.z; const L = { x: x + (t.x - x) * 0.12, y: e.spot.y + 1.02, z: z + (t.z - z) * 0.12 };
      // De los lados posibles, el que deja más sitio
      let best = -9, a = e.face; for (const q of [0.42, -0.42, 0.8, -0.8, 0.1]) { const y = e.face + q, dx = Math.sin(y), dz = Math.cos(y), h = g.physics.cast(L, dx * 0.95, 0.32, dz * 0.95, 4.8, true), v = Math.min(4.5, h?.dist ?? 4.5) / 4.5 - Math.abs(q) * 0.25 + (this.seatCam === w.i * 10 + q ? 0.2 : 0); if (v > best) { best = v; a = y; this.nextCam = w.i * 10 + q; } } this.seatCam = this.nextCam;
      return { ...this.clear(g, L, a, innerWidth < innerHeight ? 6 : 4.5, 0.34, !this.wasCine), soft: 2.2 };
    }
    // De pie: si nadie toca la cámara, da la vuelta despacio para verle la cara
    const s0 = g.idle.solo; if (!s0) this.still0 = true; else if (this.touched) this.still0 = false; if (s0 && this.still0 && C.camera.idle && s0.t > 0.15) { const m = g.idle.mate, x = m ? (p.pos.x + m.pos.x) / 2 : p.pos.x, z = m ? (p.pos.z + m.pos.z) / 2 : p.pos.z; return { ...this.clear(g, { x, y: p.pos.y + 1.0, z }, p.yaw + 0.5, m ? 4.1 : 2.95, 0.2, false), soft: 1.9 }; }
    return null;
  }
  private clear(g: Game, look: V3, yaw: number, d: number, up: number, cut: boolean): { pos: V3; look: V3; cut: boolean } {
    const x = Math.sin(yaw), z = Math.cos(yaw), l = Math.hypot(1, up), h = g.physics.cast(look, x / l, up / l, z / l, d + 0.3, true), r = h ? Math.max(0.9, h.dist - 0.3) : d;
    return { pos: { x: look.x + x / l * r, y: look.y + up / l * r, z: look.z + z / l * r }, look, cut };
  }

  readonly tmp = new THREE.Vector3();
  /**
   * Prepara todo durante la carga: compila los sombreadores y sube a la gráfica
   * lo que aún no se ha visto. Sin esto, el primer enemigo o la primera magia dan un tirón.
   */
  async warm(g: Game): Promise<void> {
    this.applyQuality(); const extra = new THREE.Group(), p = g.player.pos, models = STOCK.map(([k]) => [k, this.spare(g, k)] as const);
    for (const [, v] of models) extra.add(v.group); extra.add(this.fx.samples(), this.paint.samples(), this.thorn.samples(), this.forge.samples(), this.moor.samples(), this.harbor.samples(), moorSamples(), (this.world as Partial<OpenWorld>).sea?.samples() ?? new THREE.Group(), lavaSamples(g.level), gelSamples(), halos([{ x: 0, y: 1, z: 0, r: 1, c: '#ffffff' }]));
    // La sombra de una copa suelta (los árboles gigantes) usa su propio sombreador.
    { const m = new THREE.Mesh(foliage([{ x: 0, y: 1, z: 0, r: 1 }], 3, 1, '#ffffff', '#ffffff'), leafMaterial()); m.customDepthMaterial = leafDepth(); m.castShadow = true; extra.add(m); } for (const [, v] of models.slice(0, 3)) this.aura.warm(v.group); extra.position.set(p.x, p.y, p.z + 4); this.scene.add(extra);
    const was: [THREE.Object3D, boolean, boolean][] = []; this.scene.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    this.camera.position.set(p.x, p.y + 2, p.z - 5); this.camera.lookAt(p.x, p.y + 1, p.z); this.camera.updateMatrixWorld();
    try { await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((r) => setTimeout(r, 8000))]); this.renderer.setSize(16, 16, false); this.renderer.shadowMap.needsUpdate = true; this.world.before?.(this.renderer, this.quality, true); this.renderer.render(this.scene, this.camera); } catch (e) { console.warn('Preparación incompleta', e); }
    for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } this.scene.remove(extra); for (const [, v] of models.slice(0, 3)) this.aura.cool(v.group); for (const [k, v] of models) this.store(v, k); this.stock(g, true); this.w = 0;
  }
  // --- Rendimiento ---
  /** Escala de resolución (0,6…1): baja sola si el equipo va justo y se recupera después. */
  scale = 1; private mean = 16; private before = 0; private vain = 0; private stuck = false; private ratio = 1; private slow = 0; private quick = 0; private tick = 0; private litBy = new THREE.Vector3(1e9, 0, 0);
  /** Ajusta la resolución al tiempo real de cada cuadro. Devuelve true si ya no puede bajar más. */
  adapt(ms: number): boolean {
    if (ms > 200) return false; this.mean += (ms - this.mean) * 0.06; this.slow = ms > 19.5 ? this.slow + 1 : Math.max(0, this.slow - 1.5); this.quick = ms < 17.6 ? this.quick + 1 : 0;
    // 33,3 ms clavados son una pantalla o un ahorro de batería a 30 Hz: bajar la calidad no serviría.
    if (this.stuck) return this.mean > 26 && Math.abs(this.mean - 33.3) > 1.2;
    if (this.slow > 40) {
      this.slow = 0; if (this.scale <= 0.62) return this.mean > 26;
      // Si dos bajadas seguidas no han servido, el límite no es la resolución (pantalla a 30 Hz, procesador…): se devuelve.
      this.vain = this.scale < 1 && this.mean > this.before * 0.95 ? this.vain + 1 : 0; this.before = this.mean;
      if (this.vain >= 2) { this.stuck = true; this.scale = 1; this.resize(); return false; }
      this.scale = Math.max(0.6, this.scale - (this.mean > 30 ? 0.15 : 0.08)); this.resize();
    }
    else if (this.quick > 300 && this.scale < 1) { this.quick = 0; this.scale = Math.min(1, this.scale + 0.06); this.resize(); }
    return false;
  }
  private resize(): void { this.renderer.setPixelRatio(this.ratio * this.scale); this.renderer.setSize(this.w || innerWidth, this.h || innerHeight, false); }
  /** Lo que tapa la niebla no se dibuja. */
  private fit(): void { const f = this.scene.fog as THREE.Fog | null; this.camera.far = f?.isFog ? Math.min(900, f.far * 1.06 + 12) : 900; this.camera.updateProjectionMatrix(); }
  /** Las sombras no necesitan rehacerse en cada cuadro: en calidad media, uno de cada dos. */
  private shadows(): void {
    const s = this.renderer.shadowMap; if (!s.enabled) return; this.tick++; if ((this.world as Partial<OpenWorld>).still) { s.autoUpdate = s.needsUpdate = false; this.litBy.set(1e6, 0, 0); return; } const moved = this.litBy.distanceToSquared(this.world.sun.target.position) > 0.01;
    s.autoUpdate = false; if (this.quality === 'alta' || moved || this.tick % 2 === 0) { s.needsUpdate = true; this.litBy.copy(this.world.sun.target.position); }
  }
  private hitboxes(g: Game): void {
    const list = C.debug.showHitboxes ? [g.player, ...g.enemies] : [];
    while (this.boxes.length < list.length) { const b = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 1, 12)), new THREE.LineBasicMaterial({ color: '#c5a059', depthTest: false })); this.scene.add(b); this.boxes.push(b); }
    this.boxes.forEach((b, i) => { const a = list[i]; b.visible = !!a; if (a) { b.position.set(a.pos.x, a.pos.y + a.height / 2, a.pos.z); b.scale.set(a.radius, a.height, a.radius); } });
  }

  private frame = 0; /** Cuánto manda ya el agua sobre la cámara (0…1). */ private dip = 0;
  /** ¿Puede verse una bola de radio r? (con margen para las sombras cercanas) */
  private inSight(p: V3, r: number, d: number): boolean {
    if (!SIGHT.sees(p) || !DEN.sees(p)) return false; if (d < 9) return true; const c = this.camera.position, e = this.camera.matrixWorld.elements, x = p.x - c.x, y = p.y + 1 - c.y, z = p.z - c.z, f = -(x * e[8] + y * e[9] + z * e[10]); if (f < -r) return false;
    const k = Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect, side = Math.abs(x * e[0] + y * e[1] + z * e[2]); return side < f * k + (r + 1.5) * Math.sqrt(1 + k * k);
  }
  /** Punto del mundo → píxeles; null si queda detrás. */
  project(x: number, y: number, z: number): { x: number; y: number } | null {
    const v = P.set(x, y, z).project(this.camera);
    return v.z > 1 || v.z < -1 ? null : { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h };
  }
}
/** Modelos listos de cada tipo ('*': versión enorme). */
/** Medio ancho de cintura de quien lleva el amuleto colgado, si no es el normal. */
const WAIST: Partial<Record<CharId, number>> = { espadachin: 0.19, maga: 0.185, artificiero: 0.195, alquimista: 0.19, rosa: 0.175, lobodragon: 0.2 };
const STOCK: [string, number][] = [['gato', 1], ['gato*', 1], ['frasco', 4], ['cepillo', 3], ['marioneta', 5], ['marioneta*', 1], ['sombra', 3], ['mascara', 3], ['payaso', 4], ['titere*', 1], ['bat', 4], ['ghost', 3], ['armor', 3], ['conde*', 1], ['pirata', 5], ['pirata*', 1], ['canonero', 3], ['pirana', 6], ['tiburon*', 1], ['armadillo', 4], ['troll', 3], ['eagle', 3], ['scorpion*', 1], ['lizard', 3], ['golem', 3], ['hyena', 3], ['fatlizard*', 1], ['patroller', 3], ['wolf', 3], ['shooter', 2], ['treant', 1], ['spider', 2], ['fairy', 2], ['blackFairy', 1], ['orc', 3], ['spiderling', 4], ['frog', 1], ['orc*', 1], ['spider*', 1], ['moth', 3], ['moth*', 1], ['fencer*', 1], ['goblin', 4], ['greenSlime', 4], ['greenSlime*', 1], ['bug', 3], ['scrapbot', 3], ['scrapbot*', 1], ['sparkgob', 2], ['mecha*', 1], ['bramble', 6], ['vinetreant', 3], ['palegob', 4], ['witch', 1], ['cage', 1], ['fencer', 1]];
const P = new THREE.Vector3(), ACCENT = new THREE.Color('#ff2f78');
