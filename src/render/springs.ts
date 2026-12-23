// Movimiento secundario: capa y bufanda. Cada tramo de la cadena busca la
// dirección que le dan el peso y el viento de la marcha, con un muelle
// amortiguado y más retraso hacia la punta. Es estable a cualquier velocidad.
import * as THREE from 'three';
import type { BoneName, Rig } from './skeleton.ts';

export interface ChainOptions { gravity: number; drag: number; back: number; flutter: number }
/** Cuánto puede subir la tela respecto a la horizontal. */
const LIFT = 0.42;
const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), I = new THREE.Quaternion(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), A = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), T = new THREE.Vector3(), L = new THREE.Vector3();

export class Chain {
  private d: THREE.Vector3[] = []; private v: THREE.Vector3[] = [];
  private last = new THREE.Vector3(); private wind = new THREE.Vector3();
  private rig: Rig; private names: BoneName[]; private o: ChainOptions; private phase: number;
  constructor(rig: Rig, names: BoneName[], o: ChainOptions) { this.rig = rig; this.names = names; this.o = o; this.phase = names[0].charCodeAt(4) * 1.7 + names[0].charCodeAt(5); }
  reset(): void { this.d = []; }

  update(dt: number, t: number): void {
    const { rig, names, o } = this, chest = rig.bones.chest, n = names.length;
    rig.bones[names[0]].getWorldPosition(A); chest.getWorldQuaternion(P); F.set(0, 0, 1).applyQuaternion(P); R.set(1, 0, 0).applyQuaternion(P);
    if (this.d.length !== n || this.last.distanceTo(A) > 3) { this.d = names.map(() => new THREE.Vector3(0, -1, 0).addScaledVector(F, -0.15).normalize()); this.v = names.map(() => new THREE.Vector3()); this.last.copy(A); this.wind.set(0, 0, 0); }
    if (dt > 0) {
      L.copy(this.last).sub(A).divideScalar(dt).clampLength(0, 34);
      this.wind.lerp(L, 1 - Math.exp(-14 * dt)); this.last.copy(A);
      const speed = this.wind.length(), sub = Math.max(1, Math.min(6, Math.ceil(dt / 0.008))), h = dt / sub;
      for (let s = 0; s < sub; s++) for (let i = 0; i < n; i++) {
        // Peso + viento de la marcha + ondulación que crece con la velocidad
        const w = Math.sin(t * (3 + speed * 0.9) - i * 1.1 + this.phase) * (0.05 + Math.min(0.2, speed * 0.016)) * (0.5 + i * 0.35) * o.flutter;
        T.set(0, -o.gravity, 0).addScaledVector(this.wind, o.drag * (0.8 + i * 0.12)).addScaledVector(F, -o.gravity * o.back).normalize();
        // Al caer se abre hacia atrás; no se queda tiesa por encima de la cabeza.
        if (T.y > LIFT) { const h = Math.hypot(T.x, T.z), k = Math.sqrt(1 - LIFT * LIFT); if (h > 0.25) { T.x *= k / h; T.z *= k / h; } else { T.x = -F.x; T.z = -F.z; const q = Math.hypot(T.x, T.z) || 1; T.x *= k / q; T.z *= k / q; } T.y = LIFT; }
        Y.crossVectors(T, R); T.addScaledVector(Y, w).normalize();
        const k = 150 / (1 + i * 0.55), c = 2 * Math.sqrt(k) * 0.55, d = this.d[i], v = this.v[i];
        v.addScaledVector(T.sub(d), k * h).multiplyScalar(Math.exp(-c * h)); d.addScaledVector(v, h).normalize();
        // Nunca hacia dentro del cuerpo.
        const into = d.dot(F) + 0.1; if (into > 0) { d.addScaledVector(F, -into).normalize(); const vf = v.dot(F); if (vf > 0) v.addScaledVector(F, -vf); }
      }
    }
    // Direcciones → huesos. La derecha del pecho es la referencia: no se retuerce aunque vuele en horizontal.
    I.copy(P).invert();
    for (let i = 0; i < n; i++) {
      Y.copy(this.d[i]).negate(); X.copy(R).addScaledVector(Y, -R.dot(Y)); if (X.lengthSq() < 1e-3) X.copy(F); X.normalize(); Z.crossVectors(X, Y);
      Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      rig.bones[names[i]].quaternion.copy(I).multiply(Q); I.copy(Q).invert();
    }
  }
}
