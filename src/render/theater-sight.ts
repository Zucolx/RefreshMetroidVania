// Qué salas del Gran Teatro se ven ahora mismo. Desde la sala de la cámara se
// mira por cada hueco (puerta, escalera, escotillón, embocadura) y solo se dibuja
// lo que asoma por él. Con las puertas cerradas al exterior, fuera no se pinta nada.
import * as THREE from 'three';
import type { V3 } from '../core/math.ts';
import { fromTheater, HOLES, roomAt, STAGEHOUSE, TDOORS, TL, TP, type Room } from '../data/theater.ts';
import type { Hall } from './theater-view.ts';

export type Cell = Hall | 'fuera';
const HALL_OF: Record<Room, Hall> = { vestibulo: 'frente', patio: 'patio', escenario: 'escena', telares: 'escena', bastidores: 'oeste', ensayo: 'este', sotano: 'sotano' };
export const cellAt = (p: V3): Cell => { const r = roomAt(p); return !r ? 'fuera' : r === 'escenario' && p.y < STAGEHOUSE.y + 0.9 ? 'sotano' /* el hueco bajo las tablas es ya sótano */ : HALL_OF[r]; };
type Rect = readonly [number, number, number, number]; type Q = readonly number[];
interface Portal { a: Cell; b: Cell; p: V3[]; lo: V3; hi: V3 }
const portal = (a: Cell, b: Cell, c: [number, number, number][]): Portal => { const p = c.map(([x, y, z]) => fromTheater(x, y, z)), m = (f: (...n: number[]) => number): V3 => ({ x: f(...p.map((q) => q.x)), y: f(...p.map((q) => q.y)), z: f(...p.map((q) => q.z)) }); return { a, b, p, lo: m(Math.min), hi: m(Math.max) }; };
const inZ = (a: Cell, b: Cell, z: number, [u0, u1, v0, v1]: Q) => portal(a, b, [[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]]), inX = (a: Cell, b: Cell, x: number, [u0, u1, v0, v1]: Q) => portal(a, b, [[x, v0, u0], [x, v0, u1], [x, v1, u1], [x, v1, u0]]), inY = (a: Cell, b: Cell, y: number, [x0, x1, z0, z1]: Q) => portal(a, b, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]);
const D = TDOORS;
/** Los huecos entre salas: los mismos que abren los muros en data/theater.ts. */
export const PORTALS: Portal[] = [
  inZ('fuera', 'frente', TP.front, D.front), inZ('frente', 'patio', TP.mid, D.hall), inZ('frente', 'patio', TP.mid, D.gallery), inZ('patio', 'escena', TP.mouth, D.mouth),
  inX('patio', 'oeste', -TP.x, D.west), inX('patio', 'oeste', -TP.x, D.sewing), inX('patio', 'este', TP.x, D.east), inX('escena', 'oeste', -TP.x, D.stage), inX('escena', 'oeste', -TP.x, D.loft),
  inY('escena', 'sotano', TL.stage, HOLES.hatch), inY('oeste', 'sotano', TL.hall, HOLES.down),
];
const FULL: Rect = [-1, -1, 1, 1], SLACK = 0.05, V = new THREE.Vector4(), MVP = new THREE.Matrix4();

export class TheaterSight {
  /** Salas a la vista. */ readonly seen = new Set<Cell>(['fuera']); /** ¿Está la cámara lo bastante cerca para que importe? */ on = false; /** Sala de la cámara. */ here: Cell = 'fuera'; private path: Cell[] = [];
  update(cam: THREE.PerspectiveCamera, who: V3): void {
    const c = cam.position; this.on = Math.hypot(c.x - STAGEHOUSE.x, c.z - STAGEHOUSE.z) < 120; this.seen.clear(); this.here = this.on ? cellAt(c) : 'fuera'; if (!this.on) { this.seen.add('fuera'); return; }
    // La cámara se ha metido en un muro mientras tú sigues dentro: mejor dibujar de más
    if (this.here === 'fuera' && cellAt(who) !== 'fuera') { for (const p of PORTALS) this.seen.add(p.a).add(p.b); return; }
    cam.updateMatrixWorld(); MVP.multiplyMatrices(cam.projectionMatrix, V4.copy(cam.matrixWorld).invert()); this.path.length = 0; this.look(this.here, FULL, c); this.seen.add(cellAt(who));
  }
  private look(cell: Cell, r: Rect, c: V3): void {
    this.seen.add(cell); this.path.push(cell); for (const p of PORTALS) { const to = p.a === cell ? p.b : p.b === cell ? p.a : null; if (!to || this.path.includes(to)) continue; const q = this.clip(p, r, c); if (q) this.look(to, q, c); } this.path.pop();
  }
  /** Lo que queda del campo de visión a través de un hueco; null si no se ve. */
  private clip(p: Portal, r: Rect, c: V3): Rect | null {
    const near = Math.hypot(Math.max(p.lo.x - c.x, 0, c.x - p.hi.x), Math.max(p.lo.y - c.y, 0, c.y - p.hi.y), Math.max(p.lo.z - c.z, 0, c.z - p.hi.z)); if (near < 1.4) return r;
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, back = 0; for (const q of p.p) { V.set(q.x, q.y, q.z, 1).applyMatrix4(MVP); if (V.w < 0.1) { back++; continue; } const x = V.x / V.w, y = V.y / V.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (back === p.p.length) return null; if (back) return r;
    const s: Rect = [Math.max(r[0], x0 - SLACK), Math.max(r[1], y0 - SLACK), Math.min(r[2], x1 + SLACK), Math.min(r[3], y1 + SLACK)]; return s[0] < s[2] && s[1] < s[3] ? s : null;
  }
  /** ¿Puede verse lo que hay en ese punto? Lejos del teatro, siempre. */
  sees(p: V3): boolean { return !this.on || this.seen.has(cellAt(p)); }
  /** ¿Se ve algo del exterior? */ get outdoors(): boolean { return !this.on || this.seen.has('fuera'); }
}
const V4 = new THREE.Matrix4();
/** Uno para todo el dibujo: lo actualiza view.ts con la cámara de cada cuadro. */
export const SIGHT = new TheaterSight();
