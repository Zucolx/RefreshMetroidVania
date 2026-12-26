// Piezas móviles que se pisan: escalones que vuelven a su sitio, arañas que
// suben y bajan, montacargas y engranajes que giran. Están
// quietas hasta que la historia tiene su marca. Quien va encima se mueve con ellas.
import { clamp, dist2, lerp, smooth, type V3 } from '../core/math.ts';
import type { Actor } from './actor.ts';
import type { Game } from './game.ts';
import type { LiftDef } from './level.ts';

/** Más lejos que esto no se mueven: nadie las ve. */
const NEAR = 40;
/** Los decorados recogidos se apartan esto hacia abajo. */
const AWAY = 300;
export class Lift {
  readonly def: LiftDef; /** Centro de la cara que se pisa. */ pos: V3; yaw: number; /** Segundos desde que se puso en marcha; -1, quieta. */ t = -1; private set: (p: V3, yaw: number) => void; /** Decorados: 0, recogido en el telar; 1, en escena. */ down = 0;
  constructor(d: LiftDef, g: Game) { this.def = d; this.pos = { x: d.x, y: d.y, z: d.z }; this.yaw = d.yaw; this.set = g.physics.mover(d); if (d.set) this.pos.y -= AWAY; if (d.orbit) this.pos = this.at(0).p; this.set(this.pos, d.yaw); }
  /** Dónde está a los `t` segundos. */
  at(t: number): { p: V3; yaw: number } {
    const d = this.def, o = { x: d.x, y: d.y, z: d.z }; if (d.orbit) { const O = d.orbit, a = O.a + Math.max(0, t) / O.every * Math.PI * 2, s = Math.sin(a) * O.r; return { p: { x: o.x + s * O.ax, y: o.y + Math.cos(a) * O.r, z: o.z + s * O.az }, yaw: d.yaw }; } if (t < 0) return { p: o, yaw: d.yaw };
    if (d.slide) { const k = smooth(clamp(t / 1.7, 0, 1)); return { p: { x: lerp(d.x, d.slide.x, k), y: lerp(d.y, d.slide.y, k), z: lerp(d.z, d.slide.z, k) }, yaw: d.yaw }; }
    if (d.ride) { const R = d.ride, q = (t / R.every) % 1, r = R.rest, m = 0.5 - r, k = q < r * 0.5 ? 0 : q < r * 0.5 + m ? smooth((q - r * 0.5) / m) : q < r * 1.5 + m ? 1 : 1 - smooth(clamp((q - r * 1.5 - m) / m, 0, 1)), u = R.via ? clamp(k / 0.82, 0, 1) : k, a = R.via ?? R.to, w = R.via ? clamp((k - 0.82) / 0.18, 0, 1) : 0; return { p: R.via ? { x: lerp(o.x, a.x, w), y: lerp(o.y, a.y, u), z: lerp(o.z, R.to.z, w) } : { x: lerp(o.x, a.x, u), y: lerp(o.y, a.y, u), z: lerp(o.z, a.z, u) }, yaw: d.yaw }; }
    return { p: o, yaw: d.yaw + t * (d.spin ?? 0) };
  }
  /** ¿Está encima? */
  under(a: Actor): boolean {
    const d = this.def, x = a.pos.x - this.pos.x, z = a.pos.z - this.pos.z; if (d.round ? Math.hypot(x, z) > d.w / 2 + 0.2 : false) return false; const c = Math.cos(this.yaw), s = Math.sin(this.yaw), u = x * c - z * s, v = x * s + z * c; if (!d.round && (Math.abs(u) > d.w / 2 + 0.2 || Math.abs(v) > d.d / 2 + 0.2)) return false;
    const y = this.pos.y - (d.pitch ? Math.tan(d.pitch) * v : 0); return a.onGround && Math.abs(a.pos.y - y) < 0.35;
  }
  update(dt: number, g: Game): boolean {
    if (this.def.set) return this.scenery(dt, g); const d = this.def, on = !!g.story?.has(d.flag); if (!on) { if (this.t < 0) return false; this.t = -1; } else this.t = this.t < 0 ? 0 : this.t + dt; if (d.slide && this.t > 1.8 && dist2(this.pos, d.slide) < 0.001) return false;
    const { p, yaw } = this.at(this.t), dx = p.x - this.pos.x, dy = p.y - this.pos.y, dz = p.z - this.pos.z, dr = yaw - this.yaw; if (!dx && !dy && !dz && !dr) return false;
    for (const a of [g.player as Actor, ...g.enemies]) if (!a.dead && this.under(a)) { const x = a.pos.x - this.pos.x, z = a.pos.z - this.pos.z, c = Math.cos(dr), s = Math.sin(dr); a.pos.x += dx + (x * c + z * s - x); a.pos.z += dz + (-x * s + z * c - z); a.pos.y += dy; a.yaw += dr; }
    this.pos = p; this.yaw = yaw; if (d.round && !dx && !dy && !dz) return false; this.set(p, yaw); return true;
  }
  /** Un decorado: baja del telar con su acto; recogido del todo, ni se ve ni estorba. */
  private scenery(dt: number, g: Game): boolean {
    const d = this.def, want = g.story?.scenery === d.set ? 1 : 0; if (!want && !this.down) return false; this.down = clamp(this.down + (want ? dt / 2.4 : -dt / 1.7), 0, 1); this.t = this.down >= 1 ? (this.t < 0 ? 0 : this.t + dt) : this.t;
    const { p } = this.at(Math.max(0, this.t)); p.y += this.down <= 0 ? -AWAY : (1 - smooth(this.down)) * 19; if (this.down <= 0) this.t = -1; // Al recogerse no se lleva a nadie al telar: deja de ser sólido y solo sube el dibujo
    if (!want) { this.pos = p; this.set({ ...p, y: d.y - AWAY }, this.yaw); return true; } this.move(p, this.yaw, g); return true;
  }
  private move(p: V3, yaw: number, g: Game): void { const dx = p.x - this.pos.x, dy = p.y - this.pos.y, dz = p.z - this.pos.z; if (Math.abs(dy) < 5) for (const a of [g.player as Actor, ...g.enemies]) if (!a.dead && this.under(a)) { a.pos.x += dx; a.pos.y += dy; a.pos.z += dz; } this.pos = p; this.yaw = yaw; this.set(p, yaw); }
  /** Ya estaba en marcha al cargar la partida. */
  appear(): void { this.down = 1; this.t = 0; this.pos = this.at(0).p; this.set(this.pos, this.yaw); }
  skip(): void { this.t = 60; const { p, yaw } = this.at(60); this.pos = p; this.yaw = yaw; this.set(p, yaw); }
}
export class Lifts {
  readonly list: Lift[]; constructor(defs: LiftDef[], g: Game) { this.list = defs.map((d) => new Lift(d, g)); if (defs.length) g.physics.commit(); }
  /** Lo que ya funcionaba en la partida guardada. */
  load(g: Game): void { for (const l of this.list) if (l.def.set) { if (g.story?.scenery === l.def.set) l.appear(); } else if (g.story?.has(l.def.flag)) l.skip(); if (this.list.length) g.physics.commit(); }
  update(dt: number, g: Game): void { let moved = false; for (const l of this.list) if (dist2(l.def, g.player.pos) < NEAR) moved = l.update(dt, g) || moved; if (moved) g.physics.commit(); }
}
