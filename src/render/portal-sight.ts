// Visibilidad por huecos: desde la sala de la cámara se mira por cada puerta y
// se recorta el campo de visión a lo que asoma por ella, sala tras sala.
import * as THREE from 'three';
import type { V3 } from '../core/math.ts';

type Rect = readonly [number, number, number, number]; type Q = readonly number[];
export interface Portal<C> { a: C; b: C; p: V3[]; lo: V3; hi: V3 }
/** Cómo hacer huecos en los ejes de un edificio: `inZ` en un muro de z fija, `inX` en uno de x fija, `inY` en un suelo. */
export function portals<C>(at: (x: number, y: number, z: number) => V3) {
  const make = (a: C, b: C, c: [number, number, number][]): Portal<C> => { const p = c.map(([x, y, z]) => at(x, y, z)), m = (f: (...n: number[]) => number): V3 => ({ x: f(...p.map((q) => q.x)), y: f(...p.map((q) => q.y)), z: f(...p.map((q) => q.z)) }); return { a, b, p, lo: m(Math.min), hi: m(Math.max) }; };
  return { inZ: (a: C, b: C, z: number, [u0, u1, v0, v1]: Q) => make(a, b, [[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]]), inX: (a: C, b: C, x: number, [u0, u1, v0, v1]: Q) => make(a, b, [[x, v0, u0], [x, v0, u1], [x, v1, u1], [x, v1, u0]]), inY: (a: C, b: C, y: number, [x0, x1, z0, z1]: Q) => make(a, b, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]) };
}
const FULL: Rect = [-1, -1, 1, 1], SLACK = 0.05, V = new THREE.Vector4(), MVP = new THREE.Matrix4(), INV = new THREE.Matrix4();

export class PortalSight<C> {
  /** Salas a la vista. */ readonly seen = new Set<C>(); private path: C[] = []; private readonly list: Portal<C>[];
  constructor(list: Portal<C>[]) { this.list = list; }
  /** Llena `seen` mirando desde la sala `from`. */
  protected sweep(cam: THREE.PerspectiveCamera, from: C): void { cam.updateMatrixWorld(); MVP.multiplyMatrices(cam.projectionMatrix, INV.copy(cam.matrixWorld).invert()); this.path.length = 0; this.look(from, FULL, cam.position); }
  protected all(): void { for (const p of this.list) this.seen.add(p.a).add(p.b); }
  private look(cell: C, r: Rect, c: V3): void {
    this.seen.add(cell); this.path.push(cell); for (const p of this.list) { const to = p.a === cell ? p.b : p.b === cell ? p.a : null; if (to === null || this.path.includes(to)) continue; const q = this.clip(p, r, c); if (q) this.look(to, q, c); } this.path.pop();
  }
  /** Lo que queda del campo de visión a través de un hueco; null si no se ve. */
  private clip(p: Portal<C>, r: Rect, c: V3): Rect | null {
    const near = Math.hypot(Math.max(p.lo.x - c.x, 0, c.x - p.hi.x), Math.max(p.lo.y - c.y, 0, c.y - p.hi.y), Math.max(p.lo.z - c.z, 0, c.z - p.hi.z)); if (near < 1.4) return r;
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, back = 0; for (const q of p.p) { V.set(q.x, q.y, q.z, 1).applyMatrix4(MVP); if (V.w < 0.1) { back++; continue; } const x = V.x / V.w, y = V.y / V.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (back === p.p.length) return null; if (back) return r;
    const s: Rect = [Math.max(r[0], x0 - SLACK), Math.max(r[1], y0 - SLACK), Math.min(r[2], x1 + SLACK), Math.min(r[3], y1 + SLACK)]; return s[0] < s[2] && s[1] < s[3] ? s : null;
  }
}
