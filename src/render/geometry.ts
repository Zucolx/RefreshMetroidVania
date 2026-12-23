// Constructor de mallas con pesos de esqueleto: tubos por anillos y mechones
// curvos. Con esto se modela todo el reparto, sin archivos externos.
import * as THREE from 'three';

export type Weight = [bone: number, w: number][];
export interface Ring { x?: number; y: number; z?: number; rx: number; rz: number; w: Weight | ((x: number, z: number) => Weight); front?: number }
type P3 = [number, number, number];

const kept = new Map<string, unknown>();
/** Construye algo una sola vez por clave: dos personajes con el mismo aspecto comparten malla. */
export function once<T>(key: string, make: () => T): T { let v = kept.get(key) as T | undefined; if (v === undefined) kept.set(key, (v = make())); return v; }

export class MeshBuilder {
  private p: number[] = []; private c: number[] = []; private i: number[] = []; private si: number[] = []; private sw: number[] = [];

  private vert(x: number, y: number, z: number, col: THREE.Color, w: Weight): number {
    const top = [...w].filter((k) => k[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, k) => s + k[1], 0) || 1;
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b);
    for (let k = 0; k < 4; k++) { this.si.push(top[k]?.[0] ?? 0); this.sw.push((top[k]?.[1] ?? 0) / sum); }
    return this.p.length / 3 - 1;
  }

  /** Tubo de anillos horizontales, de arriba abajo. */
  tube(rings: Ring[], color: THREE.ColorRepresentation, o: { seg?: number; capTop?: boolean; capBottom?: boolean; square?: number } = {}): this {
    const seg = o.seg ?? 14, col = new THREE.Color(color), sq = o.square ?? 1;
    const at = (r: Ring, x: number, z: number) => (typeof r.w === 'function' ? r.w(x, z) : r.w);
    const rows = rings.map((r) => Array.from({ length: seg }, (_, k) => {
      const a = (k / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      const x = (r.x ?? 0) + Math.sign(s) * Math.abs(s) ** sq * r.rx, z = (r.z ?? 0) + Math.sign(c) * Math.abs(c) ** sq * r.rz * (c > 0 ? r.front ?? 1 : 1);
      return this.vert(x, r.y, z, col, at(r, x, z));
    }));
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < seg; k++) {
      const a = rows[j][k], b = rows[j][(k + 1) % seg], c = rows[j + 1][k], d = rows[j + 1][(k + 1) % seg];
      this.i.push(a, c, b, b, c, d);
    }
    const cap = (r: Ring, row: number[], up: boolean) => {
      const m = this.vert(r.x ?? 0, r.y + (up ? 1 : -1) * Math.min(r.rx, r.rz) * 0.35, r.z ?? 0, col, at(r, r.x ?? 0, r.z ?? 0));
      for (let k = 0; k < seg; k++) up ? this.i.push(row[k], row[(k + 1) % seg], m) : this.i.push(row[(k + 1) % seg], row[k], m);
    };
    if (o.capTop !== false) cap(rings[0], rows[0], true);
    if (o.capBottom !== false) cap(rings[rings.length - 1], rows[rows.length - 1], false);
    return this;
  }

  /** Mechón o rama: tubo a lo largo de una curva, con grosor variable. `flat` aplana la sección. */
  strand(a: P3, b: P3, c: P3, radius: [number, number, number], color: THREE.ColorRepresentation, w: Weight | ((t: number) => Weight), o: { seg?: number; steps?: number; flat?: number; side?: P3 } = {}): this {
    const seg = o.seg ?? 7, steps = o.steps ?? 6, col = new THREE.Color(color), flat = o.flat ?? 1;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c));
    const ref = new THREE.Vector3(...(o.side ?? [1, 0, 0])), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
    const rows: number[][] = [];
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, r = t < 0.5 ? THREE.MathUtils.lerp(radius[0], radius[1], t * 2) : THREE.MathUtils.lerp(radius[1], radius[2], t * 2 - 1);
      curve.getPoint(t, P); curve.getTangent(t, T);
      N.crossVectors(T, ref); if (N.lengthSq() < 1e-4) N.set(0, 0, 1); N.normalize(); B.crossVectors(N, T).normalize();
      rows.push(Array.from({ length: seg }, (_, k) => {
        const an = (k / seg) * Math.PI * 2, x = Math.cos(an) * r, y = Math.sin(an) * r * flat;
        return this.vert(P.x + B.x * x + N.x * y, P.y + B.y * x + N.y * y, P.z + B.z * x + N.z * y, col, typeof w === 'function' ? w(t) : w);
      }));
    }
    for (let j = 0; j < steps; j++) for (let k = 0; k < seg; k++) {
      const p = rows[j][k], q = rows[j][(k + 1) % seg], s = rows[j + 1][k], u = rows[j + 1][(k + 1) % seg];
      this.i.push(p, q, s, q, u, s);
    }
    const start = this.vert(...a, col, typeof w === 'function' ? w(0) : w), end = this.vert(...c, col, typeof w === 'function' ? w(1) : w);
    for (let k = 0; k < seg; k++) { this.i.push(rows[0][(k + 1) % seg], rows[0][k], start); this.i.push(rows[steps][k], rows[steps][(k + 1) % seg], end); }
    return this;
  }

  /** Pega una geometría de three.js, opcionalmente deformada. */
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, w: Weight, o: { at?: P3; rot?: P3; scale?: P3; deform?: (v: THREE.Vector3) => void } = {}): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))), new THREE.Vector3(...(o.scale ?? [1, 1, 1])));
    // Vértices soldados: las normales salen suaves y el contorno no se abre.
    const pos = g.getAttribute('position'), idx = g.getIndex(), col = new THREE.Color(color), v = new THREE.Vector3(), map = new Map<string, number>(), ids: number[] = [];
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k); o.deform?.(v); v.applyMatrix4(m);
      const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
      let id = map.get(key);
      if (id === undefined) { id = this.vert(v.x, v.y, v.z, col, w); map.set(key, id); }
      ids.push(id);
    }
    const n = idx ? idx.count : pos.count;
    for (let k = 0; k < n; k += 3) {
      const t = [0, 1, 2].map((q) => ids[idx ? idx.getX(k + q) : k + q]);
      if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) this.i.push(t[0], t[1], t[2]);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}
