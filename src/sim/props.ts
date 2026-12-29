// Objetos del mundo: cofres, cristales, campanas, setas saltarinas, corrientes
// de aire, hadas guía y monedas. Todo con estado propio y sin render.
import { CONFIG as C } from '../data/config.ts';
import { LAP } from '../data/slimes.ts';
import { RACE } from '../data/harbor.ts';
import { clamp, dist2, dist3, wrap, yawOf, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { PropDef } from './level.ts';
import { surface } from './level.ts';

export class Prop {
  readonly def: PropDef;
  pos: V3;
  t = 0;
  /** Encendido, abierto o recogido, según el tipo. */
  on = false;
  /** Tiempo desde el último cambio (animaciones) y cuenta atrás de las campanas. */
  since = 99; left = 0; wait = 0; back = false;
  leg = 0;
  constructor(d: PropDef) { this.def = d; this.pos = { x: d.x, y: d.y, z: d.z }; }
  set(on: boolean): void { if (this.on !== on) { this.on = on; this.since = 0; } }
}
export class Coin {
  pos: V3; vel: V3; value: number; t = 0; dead = false; private floor = -99; private magnet = false;
  constructor(p: V3, value: number, g: Game) { this.pos = { ...p }; this.value = value; const a = g.rng.range(0, 6.28), s = g.rng.range(1.5, 5); this.vel = { x: Math.sin(a) * s, y: g.rng.range(9, 15), z: Math.cos(a) * s }; }
  update(dt: number, g: Game): void {
    this.t += dt;
    const p = g.player, c = p.center, d = dist3(c, this.pos) || 1;
    if (!p.dead && this.t > 0.4) {
      if (d < 0.9) { this.dead = true; g.story?.addCoins(this.value); g.emit('coin', this.pos, { a: this.value }); return; }
      if (d < C.coins.magnet) this.magnet = true;
    }
    if (this.magnet && !p.dead) { const s = 12 + this.t * 8, k = clamp(dt * 9, 0, 1); for (const a of ['x', 'y', 'z'] as const) { this.vel[a] += ((c[a] - this.pos[a]) / d * s - this.vel[a]) * k; this.pos[a] += this.vel[a] * dt; } return; }
    if (this.t > C.coins.life) { this.dead = true; return; }
    this.vel.y -= 42 * dt;
    if (this.floor < -90 || this.vel.y > 0) this.floor = (g.physics.ground(this.pos.x, this.pos.y + 1.5, this.pos.z, 80)?.y ?? this.pos.y - 5) + 0.28;
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt;
    if (this.pos.y < this.floor) { this.pos.y = this.floor; this.vel.y = this.vel.y < -3 ? -this.vel.y * 0.4 : 0; this.vel.x *= 0.5; this.vel.z *= 0.5; }
  }
}

/** Lo que cierra un paso hasta que se usa la habilidad adecuada (o la historia lo abre). */
export const GATES = new Set<PropDef['kind']>(['rubble', 'web', 'slab', 'rust', 'veil', 'portcullis', 'mist', 'mudbridge', 'crack', 'volt', 'workdoor', 'arc', 'thornlock', 'thorndoor', 'minedoor', 'plug', 'breach', 'bonegate', 'boulder', 'drift', 'customs', 'shipdoor', 'keepdoor', 'tictac', 'stagedoor', 'cerrojo', 'zocalo']);
/** Lo que solo abre la historia. */
const STORY = new Set<PropDef['kind']>(['portcullis', 'mist', 'mudbridge', 'workdoor', 'arc', 'thorndoor', 'minedoor', 'breach', 'bonegate', 'boulder', 'customs', 'shipdoor', 'keepdoor', 'stagedoor', 'zocalo']);
/** ¿Chisporrotea ahora la bobina? Mientras lo hace, tocarla quema. */
export const coilLive = (o: Prop): boolean => !o.on && o.t % C.coil.cycle < C.coil.live;
/** Altura de cada burbuja de una columna, sobre su base. */
export function bubblesOf(d: PropDef, t: number): number[] { const H = d.h!, n = Math.max(1, Math.round(H / C.bubble.gap)); return Array.from({ length: n }, (_, i) => (t * C.bubble.speed + (i * H) / n) % H); }
export class Props {
  list: Prop[];
  coins: Coin[] = [];
  /** Vuelta al circuito en marcha: segundos que quedan y aros pasados. */
  lap: { left: number; i: number; n: number } | null = null;
  constructor(defs: PropDef[]) { this.list = defs.map((d) => new Prop(d)); }
  of(kind: PropDef['kind']): Prop[] { return this.list.filter((p) => p.def.kind === kind); }
  get(kind: PropDef['kind'], id: string): Prop | undefined { return this.list.find((p) => p.def.kind === kind && p.def.id === id); }

  // --- Puertas de habilidad: derrumbe (bombas), telaraña (fuego) y suelo agrietado (tierra) ---
  private gates = new Map<Prop, () => void>();
  close(g: Game): void {
    for (const p of this.list) {
      const d = p.def; if (!GATES.has(d.kind)) continue;
      if (g.story?.has('gate:' + (d.group ?? d.id))) { p.on = true; continue; }
      this.seal(p, g);
    }
    for (const p of this.list) if (p.def.kind === 'trapdoor') this.gates.set(p, this.lid(p, g));
    g.physics.commit();
  }
  private lid(p: Prop, g: Game): () => void { const w = p.def.r! * 2; return g.physics.gate({ ...p.pos, y: p.pos.y - 0.3 }, w, 0.6, w, p.def.yaw ?? 0); }
  private seal(p: Prop, g: Game): void { const d = p.def, w = d.r! * 2; this.gates.set(p, d.id === 'escotillon' ? this.lid(p, g) : d.kind === 'slab' ? g.physics.gate({ ...p.pos, y: p.pos.y - 0.3 }, w, 0.6, w, 0, true) : g.physics.gate({ ...p.pos, y: p.pos.y + d.h! / 2 - 1 }, w, d.h! + 2, 1.6, d.yaw ?? 0)); }
  /** Vuelve a cerrar un paso (el escotillón, cuando sube el decorado siguiente). */
  shut(p: Prop, g: Game): void { if (!this.gates.has(p)) { this.seal(p, g); g.physics.commit(); } p.set(false); }
  open(p: Prop, g: Game): void { this.gates.get(p)?.(); this.gates.delete(p); p.set(true); }
  /** Una explosión alcanza lo que puede romper; con lo demás, avisa. */
  blast(g: Game, at: V3, r: number, source: string): void {
    for (const p of this.list) {
      const k = p.def.kind; if (k === 'coil' && !p.on && dist2(p.pos, at) < r + 1.4 && Math.abs(at.y - p.pos.y - 1.6) < r + 1.6) { this.coil(p, g, false); continue; } if (p.on || !GATES.has(k) || STORY.has(k)) continue;
      const near = dist2(p.pos, at) < r + p.def.r! * (k === 'slab' ? 0.9 : 0.75) && Math.abs(at.y - p.pos.y) < r + (p.def.h ?? 1); if (!near) continue;
      if ((k === 'rubble' && source === 'bomba') || (k === 'web' && (source === 'fuego' || source === 'brasa')) || (k === 'slab' && source === 'tierra') || (k === 'rust' && source === 'acido') || (k === 'drift' && source === 'arena')) { this.open(p, g); g.emit(k === 'web' ? 'burn' : k === 'rust' ? 'puddle' : 'break', { ...p.pos, y: p.pos.y + (p.def.h ?? 0) / 3 }, { r: p.def.r, kind: k }); g.hitstop = Math.max(g.hitstop, 0.1); g.story?.gateOpened(p); }
      else p.since = 0;
    }
  }
  /** La burbuja de tiempo detiene un mecanismo, y ya no vuelve a arrancar. */
  halt(o: Prop, g: Game): void { this.open(o, g); g.emit('tick', { ...o.pos, y: o.pos.y + 1.5 }, { kind: 'para', r: 2 }); g.story?.gateOpened(o); }
  /** Un armadillo lanzado parte los peñascos. */
  smash(g: Game, at: V3, r: number): boolean { const p = this.list.find((k) => k.def.kind === 'boulder' && !k.on && dist2(k.pos, at) < r + k.def.r! * 0.8 && Math.abs(at.y - k.pos.y) < k.def.h!); if (!p) return false; this.open(p, g); g.emit('break', { ...p.pos, y: p.pos.y + 1.4 }, { r: p.def.r, kind: 'boulder' }); g.emit('quake', p.pos, { r: 4 }); g.hitstop = Math.max(g.hitstop, 0.12); g.story?.gateOpened(p); return true; }
  /** ¿Hay un derrumbe sin abrir pegado a este punto? */
  fragile(at: V3, m: number): boolean { return this.list.some((p) => p.def.kind === 'rubble' && !p.on && dist2(p.pos, at) < p.def.r! + m && Math.abs(at.y - p.pos.y) < p.def.h!); }
  burnable(c: V3, range: number): V3 | null { const p = this.list.find((k) => k.def.kind === 'web' && !k.on && dist2(k.pos, c) < range); return p ? { ...p.pos, y: p.pos.y + 1.6 } : null; }

  drop(g: Game, at: V3, value: number): void {
    const parts: number[] = [];
    while (value >= 5 && parts.length < 8) { parts.push(5); value -= 5; }
    while (value > 0) { parts.push(1); value--; }
    for (const v of parts) this.coins.push(new Coin(at, v, g));
  }

  update(dt: number, g: Game): void {
    const p = g.player;
    for (const c of this.coins) c.update(dt, g);
    if (this.coins.some((c) => c.dead)) this.coins = this.coins.filter((c) => !c.dead);
    for (const o of this.list) {
      const d = o.def; o.t += dt; o.since += dt;
      // Un cofre hundido suelta burbujas de vez en cuando: así se le adivina desde arriba.
      if (d.kind === 'chest' && !o.on && d.id.startsWith('hundido') && Math.floor(o.t / 1.3) !== Math.floor((o.t - dt) / 1.3) && dist2(o.pos, g.player.pos) < 45) for (const y of g.player.diving ? [0.8, 1.6] : [surface(g.level, o.pos.x, o.pos.z) - o.pos.y + 0.1]) g.emit('bubble', { ...o.pos, y: o.pos.y + y }, { kind: 'suelta' }); if (d.kind === 'racer' && this.racer(o, dt, g)) continue; if (d.kind === 'hoops') { this.hoops(o, dt, g); continue; }
      if (Math.abs(o.pos.x - p.pos.x) > 40 || Math.abs(o.pos.z - p.pos.z) > 40) continue;
      if (d.kind === 'bounce') {
        const y = p.pos.y - o.pos.y;
        if (!p.dead && p.vel.y <= 0.01 && dist2(o.pos, p.pos) < (d.r ?? 1.05) + 0.3 && y > 0.45 && y < 1.35) {
          p.vel.y = d.v!; p.onGround = false; p.jumping = false; p.dashT = 0; p.refreshAir(); if (p.kit.hook) p.kit.stopRide();
          o.since = 0; g.emit('bounce', o.pos, { kind: d.color ? 'flan' : undefined, color: d.color }); g.story?.tip(d.color ? 'flan' : 'seta');
        }
      } else if (d.kind === 'wind') {
        o.set(!d.needs || !!g.story?.has(d.needs));
        const y = p.pos.y - o.pos.y;
        if (o.on && !p.dead && dist2(o.pos, p.pos) < d.r! && y > -1 && y < d.h!) {
          p.vel.y = Math.min(15, p.vel.y + (C.physics.gravity + 55) * dt); p.onGround = false; p.jumping = false; p.refreshAir();
          if (Math.floor(o.t * 2) !== Math.floor((o.t - dt) * 2)) g.emit('wind', p.pos);
        }
      } else if (d.kind === 'fogbank') {
        // Niebla que empuja: no deja llegar a lo que esconde.
        o.set(!!g.story?.has(d.needs!)); const k = dist2(o.pos, p.pos); if (!o.on && !p.dead && k < d.r!) { const x = (p.pos.x - o.pos.x) / (k || 1), z = (p.pos.z - o.pos.z) / (k || 1), v = p.vel.x * x + p.vel.z * z, w = 7 + (d.r! - k) * 0.6; if (v < w) { p.vel.x += x * (w - v); p.vel.z += z * (w - v); } if (p.kit.riding) p.kit.stopRide(); if (Math.floor(o.t * 1.4) !== Math.floor((o.t - dt) * 1.4)) g.emit('denied', p.center, { text: 'La niebla empuja hacia fuera' }); }
      } else if (d.kind === 'bubble') this.bubble(o, dt, g);
      else if (d.kind === 'geyser') this.geyser(o, dt, g);
      else if (d.kind === 'plug') {
        // El tapón se enfría al acercarse con el amuleto, se agrieta y cae.
        if (!o.on && !p.dead && !g.story?.busy) { const near = !!g.story?.has('amulet_magma') && dist2(o.pos, p.pos) < d.r! + 3 && Math.abs(p.pos.y - o.pos.y) < 4; if (near && o.left === 0) g.emit('fizzle', { ...o.pos, y: o.pos.y + 3 }, { kind: 'vapor', color: '#e8f0f4', r: 4 }); o.left = near ? o.left + dt : Math.max(0, o.left - dt); if (o.left > 1.5) { this.open(o, g); g.emit('break', { ...o.pos, y: o.pos.y + 2.5 }, { r: d.r, kind: 'rubble' }); g.hitstop = Math.max(g.hitstop, 0.1); g.story?.gateOpened(o); } }
      } else if (d.kind === 'volt') {
        // Dos bornes pelados: basta con que alguien con corriente se arrime.
        if (!o.on && p.kit.live && dist2(o.pos, p.pos) < d.r! + 1.3 && Math.abs(p.pos.y - o.pos.y) < 2.5) { this.open(o, g); g.emit('zap', { ...o.pos, y: o.pos.y + 1.3 }, { to: p.center }); g.emit('spark', { ...o.pos, y: o.pos.y + 1.4 }, { a: 2 }); g.story?.gateOpened(o); }
      } else if (d.kind === 'trapdoor') this.trapdoor(o, dt, g);
      else if (d.kind === 'spot') this.spot(o, dt, g);
      else if (d.kind === 'rope') {
        // Cuerda suelta de la tramoya: quien la roza se enreda un momento
        o.wait = Math.max(0, o.wait - dt); if (o.wait <= 0 && !p.dead && !p.kit.riding && !p.kit.webproof && dist2(o.pos, p.pos) < 0.75 && p.center.y < o.pos.y && p.center.y > o.pos.y - d.h!) { o.wait = C.theater.ropeRest; o.since = 0; p.webT = Math.max(p.webT, C.theater.ropeTime); g.emit('web', p.center); g.story?.tip('cuerdas'); }
      } else if (d.kind === 'thornlock') {
        // Un ojo de cerradura entre espinas: solo cede a una punta fina que llegue con fuerza.
        if (!o.on && p.kit.piercing && dist2(o.pos, p.pos) < d.r! + 1.9 && Math.abs(p.pos.y - o.pos.y) < 2.5) { this.open(o, g); g.emit('phantom', { ...o.pos, y: o.pos.y + 1.3 }, { r: 1.6 }); g.emit('spikes', o.pos, { r: 1.2, kind: 'seca' }); g.story?.gateOpened(o); }
      } else if (d.kind === 'ember') { if (o.on && o.since > C.ember.rest) o.set(false);
      } else if (d.kind === 'croaker') {
        // Caer sobre una rana también cuenta: canta y te devuelve al aire.
        const y = p.pos.y - o.pos.y; if (!p.dead && p.vel.y <= 0.01 && dist2(o.pos, p.pos) < 1.15 && y > 0.5 && y < 1.5 && !p.kit.riding) { p.vel.y = 19; p.onGround = false; p.jumping = false; p.dashT = 0; p.refreshAir(); g.choir.touch(o, g); }
      } else if (d.kind === 'crack') {
        // Solo cabe un cuerpo blando; una vez dentro, ensancha el hueco para los demás.
        if (!o.on && p.kit.soft && dist2(o.pos, p.pos) < d.r! + 1.3 && Math.abs(p.pos.y - o.pos.y) < 2.5) { this.open(o, g); g.emit('pop', { ...o.pos, y: o.pos.y + 1 }, { r: 1.2, kind: 'slime' }); g.story?.gateOpened(o); }
      } else if (d.kind === 'veil') {
        // Solo cede ante quien no es del todo sólido.
        if (!o.on && p.kit.ethereal && dist2(o.pos, p.pos) < d.r! + 1.3 && Math.abs(p.pos.y - o.pos.y) < 2.5) { this.open(o, g); g.emit('fizzle', { ...o.pos, y: o.pos.y + 1.4 }, { kind: 'velo', color: '#bfe4ff' }); g.story?.gateOpened(o); }
      } else if (d.kind === 'bell') {
        if (o.left > 0 && !g.story?.has('bell:' + d.group)) { o.left -= dt; if (o.left <= 0) o.set(false); }
      } else if (d.kind === 'wisp') this.wisp(o, dt, g);
    }
  }
  /** Trampilla de los camerinos: cruje, tiembla y se abre un rato. `left`: 0 cerrada, 0…1 aviso, 2 abierta. */
  private trapdoor(o: Prop, dt: number, g: Game): void {
    const T = C.theater, d = o.def, c = T.trapClosed + T.trapWarn + T.trapOpen, t = (o.t + (d.v ?? 0)) % c, was = o.left, near = (q: V3) => Math.abs(q.x - o.pos.x) < d.r! + 0.3 && Math.abs(q.z - o.pos.z) < d.r! + 0.3; o.left = t < T.trapClosed ? 0 : t < T.trapClosed + T.trapWarn ? 0.01 + (t - T.trapClosed) / T.trapWarn * 0.98 : 2;
    if (was < 2 && o.left === 2) { this.gates.get(o)?.(); this.gates.delete(o); o.set(true); g.emit('trap', o.pos, { kind: 'abre' }); } else if (was === 0 && o.left > 0 && dist2(o.pos, g.player.pos) < 14) g.emit('trap', o.pos, { kind: 'aviso' });
    if (o.on && o.left < 2 && !(near(g.player.pos) && Math.abs(g.player.pos.y - o.pos.y) < 1.6)) { this.gates.set(o, this.lid(o, g)); g.physics.commit(); o.set(false); g.emit('trap', o.pos, { kind: 'cierra' }); }
  }
  /** Foco mal colgado: si pasas por debajo tiembla y cae. `leg`: 0 cuelga, 1 tiembla, 2 cae, 3 roto. */
  private spot(o: Prop, dt: number, g: Game): void {
    const T = C.theater, d = o.def, p = g.player; if (o.leg === 0) { if (!p.dead && dist2(o.pos, p.pos) < T.spotRange && p.pos.y < o.pos.y - 1 && o.pos.y - p.pos.y < 14 && g.physics.sees({ ...o.pos, y: o.pos.y - 0.6 }, p.center)) { o.leg = 1; o.wait = T.spotShake; o.since = 0; g.emit('trap', o.pos, { kind: 'aviso' }); g.story?.tip('focos'); } return; }
    o.wait -= dt; if (o.leg === 1) { if (o.wait <= 0) { o.leg = 2; o.left = 0; o.back = false; } return; }
    if (o.leg === 2) {
      o.left += 46 * dt; o.pos.y -= o.left * dt; if (!o.back && !p.dead && dist2(o.pos, p.pos) < T.spotRadius && Math.abs(o.pos.y - p.center.y) < 1.2) { o.back = true; p.hurt(T.spotDamage, o.pos, g, {}); }
      const h = g.physics.ground(o.pos.x, o.pos.y + 0.6, o.pos.z, 1.4); if (h && o.pos.y < d.y - 1.2 || o.pos.y < d.y - 30) { for (const e of g.enemies) if (!e.dead && dist2(e.pos, o.pos) < T.spotRadius + e.radius && Math.abs(e.pos.y - o.pos.y) < 2.4) e.takeDamage(T.spotDamage * 2, { x: 0, z: 0 }, 6, g, { source: 'bomba' }); g.emit('break', o.pos, { r: 1, kind: 'foco' }); o.leg = 3; o.wait = T.spotRespawn; o.set(true); } return;
    }
    if (o.wait <= 0) { o.leg = 0; o.pos.y = d.y; o.set(false); }
  }
  /** Un hilo de seda se cuela por la rendija y descorre el cerrojo desde dentro. */
  unbolt(g: Game, at: V3, r: number): boolean { const o = this.list.find((k) => k.def.kind === 'cerrojo' && !k.on && dist2(k.pos, at) < k.def.r! + r && Math.abs(at.y - k.pos.y) < 2.6); if (!o) return false; this.open(o, g); g.emit('trap', { ...o.pos, y: o.pos.y + 1.2 }, { kind: 'cierra' }); g.story?.gateOpened(o); return true; }
  /** Respiradero: borbotea, sopla y lanza por los aires a quien esté encima. */
  private geyser(o: Prop, dt: number, g: Game): void {
    const G = C.geyser, d = o.def, p = g.player, t = (o.t + 500 + o.def.x * 0.37) % G.every, was = t - dt, up = G.every - G.blow, hot = up - G.warn; o.wait = Math.max(0, o.wait - dt); o.left = t < hot ? 0 : t < up ? (t - hot) / G.warn : 2;
    if (was < hot && t >= hot) g.emit('geyser', o.pos, { kind: 'aviso', r: d.r }); if (was < up && t >= up) { o.since = 0; g.emit('geyser', o.pos, { kind: 'sopla', r: d.r }); for (const e of g.enemies) if (!e.dead && dist2(e.pos, o.pos) < d.r! + e.radius && Math.abs(e.pos.y - o.pos.y) < 3) e.takeDamage(G.damage, { x: 0, z: 0 }, 0, g, { source: 'vapor', lift: 16 }); }
    if (t >= up && o.wait <= 0 && !p.dead && dist2(o.pos, p.pos) < d.r! + 0.2 && p.pos.y > o.pos.y - 0.6 && p.pos.y < o.pos.y + 3) { o.wait = 1.4; p.vel.y = d.v!; p.onGround = false; p.jumping = false; p.dashT = 0; p.refreshAir(); g.emit('bounce', o.pos, { kind: 'vapor' }); g.story?.tip('respiradero'); }
  }
  /** Hada que juega al corro: huye por su vuelta y se rinde si la alcanzas. Devuelve true si ya está en casa. */
  private racer(o: Prop, dt: number, g: Game): boolean {
    const s = g.story, p = g.player, path = o.def.path!;
    if (s?.has('racer:' + o.def.id)) { const f = this.get('fount', 'claro'), a = o.t * 0.8 + this.of('racer').indexOf(o) * 2.09; if (f) o.pos = { x: f.pos.x + Math.sin(a) * 3.6, y: f.pos.y + 2.6 + Math.sin(o.t * 2) * 0.4, z: f.pos.z + Math.cos(a) * 3.6 }; o.on = true; return true; }
    const n = path.length, next = (back: boolean) => path[(o.leg + (back ? n - 1 : 1)) % n], d = dist2(o.pos, p.pos); if (d > 60 || !s || s.busy) return true;
    if (!o.left) { if (!p.dead && d < 8 && Math.abs(o.pos.y - p.pos.y) < 6) { o.back = dist2(next(false), p.pos) < dist2(next(true), p.pos); o.left = 2.1; o.wait = 4; o.since = 0; g.emit('racer', o.pos, { text: '¡A que no me pillas!', kind: 'sale' }); s.tip('corro'); } return true; }
    if (d > 40 || p.dead) { o.left = 0; return true; }
    if (o.left <= 1 && d < 1.9 && Math.abs(o.pos.y - p.center.y) < 2.6) { o.left = 0; s.caught(o); return true; }
    // A pie cuesta y montado se alcanza. Cuando la rozas pega un acelerón, y al rato se cansa.
    const tired = o.since > 26; o.wait -= dt; o.left = Math.max(1, o.left - dt); if (d < 3.4 && o.wait <= 0 && !tired) { o.wait = 5; o.left = 1.75; g.emit('racer', o.pos, { kind: 'quiebro' }); }
    const v = o.left > 1 ? 27 : (d < 5 ? 17.5 : d < 11 ? 15 : d < 20 ? 11 : 6) * (tired ? 0.62 : 1), to = next(o.back), l = dist3(to, o.pos) || 1, k = Math.min(1, v * dt / l);
    o.pos = { x: o.pos.x + (to.x - o.pos.x) * k, y: o.pos.y + (to.y - o.pos.y) * k, z: o.pos.z + (to.z - o.pos.z) * k }; if (k >= 1) o.leg = (o.leg + (o.back ? n - 1 : 1)) % n; return true;
  }
  /** Te metes en la burbuja y te sube; saltar o alejarte la rompe. */
  private bubble(o: Prop, dt: number, g: Game): void {
    const p = g.player, d = o.def, was = bubblesOf(d, o.t - dt), now = bubblesOf(d, o.t); o.wait = Math.max(0, o.wait - dt);
    const pop = (up: number): void => { o.back = false; o.wait = 0.55; p.vel.y = Math.max(p.vel.y, up); p.refreshAir(); g.emit('bubble', { x: o.pos.x, y: p.pos.y + 0.9, z: o.pos.z }, { kind: 'pop' }); };
    if (o.back) {
      const u = now[o.leg]; if (p.airJumps < C.player.maxAirJumps) { const left = p.airJumps; pop(18); p.airJumps = left; p.jumping = false; return; } if (p.dead || p.vel.y > 14 || p.dashT > 0 || p.kit.drives() || dist2(o.pos, p.pos) > 2.1 || Math.abs(o.pos.y + u - p.pos.y) > 2.5 && u >= was[o.leg]) { pop(0); return; } if (u < was[o.leg]) { pop(13); return; }
      p.vel.y = C.bubble.speed + (o.pos.y + u + 0.15 - p.pos.y) * 7 + C.physics.gravity * dt; p.onGround = false; p.jumping = false; p.refreshAir(); const free = Math.hypot(p.move.x, p.move.z) > 0.3; p.vel.x = free ? p.move.x * 4.2 : (o.pos.x - p.pos.x) * 5; p.vel.z = free ? p.move.z * 4.2 : (o.pos.z - p.pos.z) * 5; return;
    }
    if (o.wait > 0 || p.dead || p.kit.riding || p.vel.y > 15) return;
    for (const [i, u] of now.entries()) if (u < d.h! - 1.5 && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z, o.pos.y + u + 1.05 - p.center.y) < d.r! + 0.25) { o.back = true; o.leg = i; if (p.kit.hook) p.kit.stopRide(); g.emit('bubble', { x: o.pos.x, y: o.pos.y + u + 1, z: o.pos.z }, { kind: 'entra' }); g.story?.tip('burbuja'); return; }
  }
  /** Circuito: el primer aro pone el reloj en marcha; hay que volver a él pasando por todos. */
  private hoops(o: Prop, dt: number, g: Game): void {
    const p = g.player, path = o.def.path!, n = path.length, s = g.story, at = (i: number) => { const q = path[i % n]; return dist2(q, p.pos) < 4.9 && p.pos.y - q.y > -2 && p.pos.y - q.y < 7; }; if (!s || p.dead) { o.left = 0; this.lap = null; return; }
    const time = o.def.id === 'bahia' ? RACE.time : LAP.time; if (o.def.id === 'bahia' && !s.has('q_regata')) return;
    if (o.left <= 0) { if (dist2(o.pos, p.pos) > 90) return; this.lap = null; if (o.since > 1.5 && at(0) && p.kit.riding && !s.busy) { o.left = time; o.leg = 1; o.since = 0; g.emit('hoop', p.center, { kind: 'sale', text: '¡Tiempo!' }); s.tip('circuito'); } return; }
    o.left -= dt; this.lap = { left: Math.max(0, o.left), i: o.leg - 1, n }; if (o.left <= 0) { o.since = 0; this.lap = null; g.emit('hoop', p.center, { kind: 'falla', text: 'Fuera de tiempo' }); return; }
    if (!at(o.leg)) return; o.since = 0; if (++o.leg > n) { const t = time - o.left; o.left = 0; this.lap = null; g.emit('hoop', p.center, { kind: 'meta' }); s.lapDone(t, o.def.id); } else g.emit('hoop', p.center, { kind: 'pasa', a: o.leg - 1 });
  }
  /** Golpe a una bobina: solo cuenta cuando está callada. */
  private coil(o: Prop, g: Game, melee: boolean): void {
    if (o.on || o.since < 0.12) return; const at = { ...o.pos, y: o.pos.y + 2.2 }; if (o.def.needs && !g.story?.has(o.def.needs)) { g.emit('denied', at, { text: 'Primero, los que la guardan' }); return; }
    if (coilLive(o)) { if (melee) { g.emit('zap', at, { to: g.player.center }); g.player.hurt(C.coil.shock, o.pos, g); } g.emit('denied', at, { text: melee ? '¡Calambre!' : 'Cargada' }); g.story?.tip('bobina'); return; }
    o.since = 0; o.leg++; g.hitstop = Math.max(g.hitstop, 0.06); g.emit('hit', at, { a: 20, color: '#ffe23a' }); if (o.leg < C.coil.hits) return; o.set(true); g.emit('blast', at, { r: 3.4, kind: 'bomba' }); g.story?.coilBroken(o);
  }
  private wisp(o: Prop, dt: number, g: Game): void {
    const path = o.def.path!, last = path.length - 1;
    if (g.story?.has('wisp:' + o.def.id)) { o.leg = last; o.pos = { ...path[last] }; o.on = true; return; }
    const near = dist2(o.pos, g.player.pos) < 7.5;
    if (near && o.leg === 0) g.story?.tip('luz');
    if (o.leg >= last) return;
    const to = path[o.leg + 1], d = dist3(to, o.pos);
    // Avanza mientras la siguen; entre punto y punto no se detiene.
    if (o.left > 0 || near) {
      if (o.left <= 0) { o.left = 1; g.emit('wisp', o.pos); }
      const s = Math.min(1, (10.5 * dt) / (d || 1)); o.pos = { x: o.pos.x + (to.x - o.pos.x) * s, y: o.pos.y + (to.y - o.pos.y) * s, z: o.pos.z + (to.z - o.pos.z) * s };
      if (d < 0.25) { o.leg++; o.left = 0; if (o.leg >= last) g.story?.unlock('wisp:' + o.def.id, 'La luz ha llegado a su sitio'); }
    }
  }

  /** Golpe de espada (sector) sobre cristales y campanas. */
  strike(g: Game, o: V3, yaw: number, range: number, half: number, y0: number, y1: number, seen: Set<Prop>): void {
    for (const p of this.list) {
      if ((p.def.kind !== 'crystal' && p.def.kind !== 'bell' && p.def.kind !== 'croaker' && p.def.kind !== 'coil' && p.def.kind !== 'ember' && p.def.kind !== 'ball') || seen.has(p)) continue;
      if (p.def.kind === 'ball') p.pos = { ...g.bowling.pos }; const d = dist2(p.pos, o); if (d > range + (p.def.r ?? 0.6) || p.pos.y > y1 + 0.4 || p.pos.y + 1.4 < y0) continue;
      if (d > 0.9 && Math.abs(wrap(yawOf(p.pos.x - o.x, p.pos.z - o.z) - yaw)) > half + 0.3) continue;
      seen.add(p); if (p.def.kind === 'ball') { g.bowling.hit(yawOf(p.pos.x - o.x, p.pos.z - o.z), g); continue; } if (p.def.kind === 'coil') this.coil(p, g, true); else this.hit(p, g);
    }
  }
  /** Proyectiles y escudo. */
  touch(g: Game, at: V3, r: number): boolean {
    { const b = g.bowling; if (b.state === 'ready' && dist3({ ...b.pos, y: b.pos.y + 0.5 }, at) < r + 0.6 && this.list.some((p) => p.def.kind === 'ball')) { b.hit(yawOf(b.pos.x - g.player.pos.x, b.pos.z - g.player.pos.z), g); return true; } }
    for (const p of this.list) if (p.def.kind === 'coil' && !p.on && dist2(p.pos, at) < r + 1.2 && at.y > p.pos.y - 0.3 && at.y < p.pos.y + 4.2) { this.coil(p, g, false); return true; }
    for (const p of this.list) if ((p.def.kind === 'crystal' || p.def.kind === 'bell' || p.def.kind === 'croaker' || p.def.kind === 'ember' && !p.on) && dist3({ ...p.pos, y: p.pos.y + (p.def.kind === 'bell' ? 0 : 0.8) }, at) < r + 0.85 && p.since > 0.3) { this.hit(p, g); return true; }
    return false;
  }
  /** El fuego llega aquí: si toca un corazón de zarza sin nadie que lo guarde, arde. */
  scorch(g: Game, at: V3, r: number): void { for (const p of this.list) if (p.def.kind === 'root' && !p.on && dist2(p.pos, at) < r + 0.6 && Math.abs(p.pos.y - at.y) < 4) { if (p.def.needs && !g.story?.has(p.def.needs)) { g.emit('denied', { ...p.pos, y: p.pos.y + 2 }, { text: 'Primero, los que lo guardan' }); continue; } p.set(true); g.emit('blast', { ...p.pos, y: p.pos.y + 1.4 }, { r: 4, kind: 'fuego' }); g.story?.rootBurnt(p); } }
  private hit(p: Prop, g: Game): void {
    if (p.def.kind === 'ember') { if (p.on) return; const E = C.ember, at = { ...p.pos, y: p.pos.y + 0.9 }; p.set(true); g.blast(at, { r: E.radius, damage: E.damage, knock: 9, source: 'brasa' }); this.scorch(g, p.pos, E.radius); g.story?.tip('brasa'); return; }
    if (p.def.kind === 'croaker') { g.choir.touch(p, g); return; }
    if (p.def.kind === 'crystal') { if (!p.on) g.story?.wake(p); else p.since = Math.min(p.since, 0); return; }
    const key = 'bell:' + p.def.group; p.since = 0; g.emit('bell', p.pos, { a: this.of('bell').indexOf(p) });
    if (g.story?.has(key)) return;
    p.on = true; p.left = C.world.bellTime;
    if (this.of('bell').filter((b) => b.def.group === p.def.group).every((b) => b.on)) g.story?.unlock(key, 'Las tres campanas suenan a la vez');
  }
}
