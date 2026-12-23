// Objetos del mundo: cofres, cristales, campanas, setas saltarinas, corrientes
// de aire, hadas guía y monedas. Todo con estado propio y sin render.
import { CONFIG as C } from '../data/config.ts';
import { clamp, dist2, dist3, wrap, yawOf, type V3 } from '../core/math.ts';
import type { Game } from './game.ts';
import type { PropDef } from './level.ts';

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
export const GATES = new Set<PropDef['kind']>(['rubble', 'web', 'slab', 'rust', 'veil', 'portcullis', 'mist', 'mudbridge', 'crack']);
export class Props {
  list: Prop[];
  coins: Coin[] = [];
  constructor(defs: PropDef[]) { this.list = defs.map((d) => new Prop(d)); }
  of(kind: PropDef['kind']): Prop[] { return this.list.filter((p) => p.def.kind === kind); }
  get(kind: PropDef['kind'], id: string): Prop | undefined { return this.list.find((p) => p.def.kind === kind && p.def.id === id); }

  // --- Puertas de habilidad: derrumbe (bombas), telaraña (fuego) y suelo agrietado (tierra) ---
  private gates = new Map<Prop, () => void>();
  close(g: Game): void {
    for (const p of this.list) {
      const d = p.def; if (!GATES.has(d.kind)) continue;
      if (g.story?.has('gate:' + d.id)) { p.on = true; continue; }
      const w = d.r! * 2; this.gates.set(p, d.kind === 'slab' ? g.physics.gate({ ...p.pos, y: p.pos.y - 0.3 }, w, 0.6, w, 0, true) : g.physics.gate({ ...p.pos, y: p.pos.y + d.h! / 2 - 1 }, w, d.h! + 2, 1.6, d.yaw ?? 0));
    }
    g.physics.commit();
  }
  open(p: Prop, g: Game): void { this.gates.get(p)?.(); this.gates.delete(p); p.set(true); }
  /** Una explosión alcanza lo que puede romper; con lo demás, avisa. */
  blast(g: Game, at: V3, r: number, source: string): void {
    for (const p of this.list) {
      const k = p.def.kind; if (p.on || !GATES.has(k) || k === 'portcullis' || k === 'mist' || k === 'mudbridge') continue;
      const near = dist2(p.pos, at) < r + p.def.r! * (k === 'slab' ? 0.9 : 0.75) && Math.abs(at.y - p.pos.y) < r + (p.def.h ?? 1); if (!near) continue;
      if ((k === 'rubble' && source === 'bomba') || (k === 'web' && source === 'fuego') || (k === 'slab' && source === 'tierra') || (k === 'rust' && source === 'acido')) { this.open(p, g); g.emit(k === 'web' ? 'burn' : k === 'rust' ? 'puddle' : 'break', { ...p.pos, y: p.pos.y + (p.def.h ?? 0) / 3 }, { r: p.def.r, kind: k }); g.hitstop = Math.max(g.hitstop, 0.1); g.story?.gateOpened(p); }
      else p.since = 0;
    }
  }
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
      const d = o.def; o.t += dt; o.since += dt; if (d.kind === 'racer' && this.racer(o, dt, g)) continue;
      if (Math.abs(o.pos.x - p.pos.x) > 40 || Math.abs(o.pos.z - p.pos.z) > 40) continue;
      if (d.kind === 'bounce') {
        const y = p.pos.y - o.pos.y;
        if (!p.dead && p.vel.y <= 0.01 && dist2(o.pos, p.pos) < 1.35 && y > 0.45 && y < 1.35) {
          p.vel.y = d.v!; p.onGround = false; p.jumping = false; p.dashT = 0; p.refreshAir(); if (p.kit.hook) p.kit.stopRide();
          o.since = 0; g.emit('bounce', o.pos); g.story?.tip('seta');
        }
      } else if (d.kind === 'wind') {
        o.set(!d.needs || !!g.story?.has(d.needs));
        const y = p.pos.y - o.pos.y;
        if (o.on && !p.dead && dist2(o.pos, p.pos) < d.r! && y > -1 && y < d.h!) {
          p.vel.y = Math.min(15, p.vel.y + (C.physics.gravity + 55) * dt); p.onGround = false; p.jumping = false; p.refreshAir();
          if (Math.floor(o.t * 2) !== Math.floor((o.t - dt) * 2)) g.emit('wind', p.pos);
        }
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
      if ((p.def.kind !== 'crystal' && p.def.kind !== 'bell' && p.def.kind !== 'croaker') || seen.has(p)) continue;
      const d = dist2(p.pos, o); if (d > range + 0.6 || p.pos.y > y1 + 0.4 || p.pos.y + 1.4 < y0) continue;
      if (d > 0.9 && Math.abs(wrap(yawOf(p.pos.x - o.x, p.pos.z - o.z) - yaw)) > half + 0.3) continue;
      seen.add(p); this.hit(p, g);
    }
  }
  /** Proyectiles y escudo. */
  touch(g: Game, at: V3, r: number): boolean {
    for (const p of this.list) if ((p.def.kind === 'crystal' || p.def.kind === 'bell' || p.def.kind === 'croaker') && dist3({ ...p.pos, y: p.pos.y + (p.def.kind === 'bell' ? 0 : 0.8) }, at) < r + 0.85 && p.since > 0.3) { this.hit(p, g); return true; }
    return false;
  }
  private hit(p: Prop, g: Game): void {
    if (p.def.kind === 'croaker') { g.choir.touch(p, g); return; }
    if (p.def.kind === 'crystal') { if (!p.on) g.story?.wake(p); else p.since = Math.min(p.since, 0); return; }
    const key = 'bell:' + p.def.group; p.since = 0; g.emit('bell', p.pos, { a: this.of('bell').indexOf(p) });
    if (g.story?.has(key)) return;
    p.on = true; p.left = C.world.bellTime;
    if (this.of('bell').filter((b) => b.def.group === p.def.group).every((b) => b.on)) g.story?.unlock(key, 'Las tres campanas suenan a la vez');
  }
}
