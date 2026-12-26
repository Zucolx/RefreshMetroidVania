// Piezas planas de color fundidas en una sola malla: edificios y decorado.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type V = [number, number, number];
export class StaticKit {
  private g: THREE.BufferGeometry[] = []; private M = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  /** Sistema de coordenadas de la pieza que se va a construir. */
  at(x: number, y: number, z: number, yaw = 0, s = 1): this { this.M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s)); return this; }
  sub(fn: () => void, p: V, r: V = [0, 0, 0]): this { this.stack.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), new THREE.Vector3(1, 1, 1))); fn(); this.M = this.stack.pop()!; return this; }
  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: V = [0, 0, 0], r: V = [0, 0, 0], o: { top?: THREE.ColorRepresentation; jitter?: number; grain?: (x: number, y: number, z: number) => number; /** Tinte libre por vértice, en los ejes de la pieza. */ paint?: (c: THREE.Color, x: number, y: number, z: number) => void } = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const raw = o.paint ? g.getAttribute('position').clone() : null;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    const P = g.getAttribute('position'), n = P.count, c = new Float32Array(n * 3), A = new THREE.Color(color), B = o.top ? new THREE.Color(o.top) : A, nr = g.getAttribute('normal'), C = new THREE.Color(), j = 1 + (Math.random() - 0.5) * (o.jitter ?? 0.06);
    for (let i = 0; i < n; i++) { C.copy(A); if (o.top) C.lerp(B, THREE.MathUtils.smoothstep(nr.getY(i), 0.3, 0.8)); if (o.paint && raw) o.paint(C, raw.getX(i), raw.getY(i), raw.getZ(i)); C.multiplyScalar(j * (o.grain ? o.grain(P.getX(i), P.getY(i), P.getZ(i)) : 1)); c.set([C.r, C.g, C.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.applyMatrix4(this.M); this.g.push(g); return this;
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, p: V, r?: V, o?: { top?: THREE.ColorRepresentation; jitter?: number }): this { return this.add(new THREE.BoxGeometry(w, h, d), color, p, r, o); }
  cyl(r0: number, r1: number, h: number, color: THREE.ColorRepresentation, p: V, r?: V, seg = 12, o?: { top?: THREE.ColorRepresentation }): this { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, p, r, o); }
  ball(r: number, color: THREE.ColorRepresentation, p: V, s: V = [1, 1, 1], seg = 12, o?: { top?: THREE.ColorRepresentation }): this { return this.add(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).scale(...s), color, p, undefined, o); }
  get empty(): boolean { return !this.g.length; }
  build(): THREE.BufferGeometry { const m = mergeGeometries(this.g); for (const g of this.g) g.dispose(); this.g = []; m.computeBoundingSphere(); return m; }
}
