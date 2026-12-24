// Postura = lista de números suavizados. Las extremidades se piden por el
// lugar donde deben estar la mano o el pie, y la cinemática inversa (IK) dobla
// codos y rodillas. Así las transiciones entre animaciones salen solas.
import * as THREE from 'three';
import { clamp, smooth } from '../core/math.ts';
import type { Rig } from './skeleton.ts';

export const REST = {
  // Cadera: desplazamiento y giro
  hx: 0, hy: -0.02, hz: 0, hYaw: 0, hPitch: 0, hRoll: 0,
  // Columna (repartida entre abdomen y pecho) y cabeza
  sPitch: 0.03, sYaw: 0, sRoll: 0, nPitch: 0, nYaw: 0, nRoll: 0,
  // Pies en el espacio del cuerpo (altura del tobillo sobre el suelo) y su inclinación
  lx: 0.1, ly: 0, lz: 0.04, lp: 0, lt: 0.2, rx: -0.1, ry: 0, rz: -0.05, rp: 0, rt: -0.25,
  // Manos respecto a su hombro, en el espacio del pecho
  Lx: 0.09, Ly: -0.45, Lz: 0.04, Rx: -0.09, Ry: -0.45, Rz: 0.04,
  // Codos: hacia fuera (1) o hacia atrás (0)
  Le: 0.35, Re: 0.35,
  // Dirección de la hoja en el espacio del pecho
  bx: -0.25, by: -0.6, bz: 0.75,
  // A cuatro patas, las rodillas miran hacia la cabeza (1) y no hacia el pecho (0)
  kn: 0,
};
export type Pose = typeof REST;
export type PoseKey = keyof Pose;
export const KEYS = Object.keys(REST) as PoseKey[];

/** Hasta dónde va un brazo hacia atrás desde la vertical. */
const BACK = 0.9;
/** Brazo por ángulos: hombro (+ hacia delante) y flexión del codo. Da la altura y el fondo de la mano. */
export const arm = (a: number, bend: number): [number, number] => [-0.25 * Math.cos(a) - 0.235 * Math.cos(a + bend), 0.25 * Math.sin(a) + 0.235 * Math.sin(a + bend)];

const E = new THREE.Euler(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const q = () => new THREE.Quaternion(), v = () => new THREE.Vector3();
const qHips = q(), qSpine = q(), qChest = q(), qA = q(), qB = q(), qT = q(), hips = v(), chest = v(), joint = v(), target = v(), mid = v(), dir = v(), pole = v(), tmp = v(), want = v(), goal = v(), up = v();

/** Orientación con -y a lo largo de `d` y z lo más parecido a `z`. */
function orient(d: THREE.Vector3, z: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  Y.copy(d).normalize().negate();
  Z.copy(z).addScaledVector(Y, -z.dot(Y));
  if (Z.lengthSq() < 1e-5) Z.set(0, 0, 1).addScaledVector(Y, -Y.z);
  Z.normalize(); X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

/** IK de dos huesos: gira `a` y `b` para llevar el extremo a `target`. sign: hacia dónde mira z respecto a la articulación. */
function limb(a: THREE.Bone, b: THREE.Bone, parent: THREE.Quaternion, l1: number, l2: number, sign: number): void {
  dir.copy(target).sub(joint);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.002);
  dir.normalize();
  pole.addScaledVector(dir, -pole.dot(dir));
  if (pole.lengthSq() < 1e-5) pole.set(0, 0, sign).addScaledVector(dir, -dir.z * sign);
  pole.normalize();
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
  mid.copy(joint).addScaledVector(dir, cos * l1).addScaledVector(pole, sin * l1);
  target.copy(joint).addScaledVector(dir, d);
  pole.multiplyScalar(sign);
  orient(tmp.copy(mid).sub(joint), pole, qA);
  orient(tmp.copy(target).sub(mid), pole, qB);
  a.quaternion.copy(qT.copy(parent).invert().multiply(qA));
  b.quaternion.copy(qT.copy(qA).invert().multiply(qB));
}

const eZ = v(), th = v(), el = v(), side = v(), qI = q(), p0 = v(), pr = v();
/** Hasta dónde gira la muñeca respecto al codo sin forzarla. */
const WRIST = 1.2;
/**
 * Gira el hombro para que la mano pueda empuñar el arma por el lado del pulgar. El codo da vueltas alrededor de la línea
 * hombro-mano hasta que el antebrazo no tenga que torcerse; no se mete en el
 * tronco, y solo sube por encima del hombro si la mano también está alta.
 * Parte de `pole` y deja en él la dirección nueva del codo. `Z` es la dirección del arma.
 */
function shoulder(r: Rig, l1: number, l2: number, hand: number): void {
  dir.copy(target).sub(joint); const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.002); dir.normalize();
  p0.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (p0.lengthSq() < 1e-5) return; p0.normalize(); side.crossVectors(dir, p0); goal.copy(joint).addScaledVector(dir, d);
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sin = Math.sqrt(Math.max(0, 1 - cos * cos)), W = r.family.shoulder; qI.copy(qChest).invert(); const down = clamp((-0.12 - hand) / 0.12, 0, 1); let top = 0.03 - 0.115 * down + 0.17 * smooth(clamp((hand - 0.02) / 0.22, 0, 1)), best = 1e9, roll = 0;
  const cost = (a: number): number => {
    pr.copy(p0).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); el.copy(dir).multiplyScalar(cos * l1).addScaledVector(pr, sin * l1);
    tmp.copy(goal).sub(joint).sub(el).normalize(); eZ.copy(pr).negate().addScaledVector(tmp, pr.dot(tmp)).normalize(); th.copy(Z).addScaledVector(tmp, -Z.dot(tmp)); const side0 = th.length(); th.multiplyScalar(1 / Math.max(side0, 1e-4));
    const twist = Math.acos(clamp(eZ.dot(th), -1, 1)), over = Math.max(0, twist - WRIST) * clamp((side0 - 0.12) / 0.25, 0, 1); el.applyQuaternion(qI); if (a === 0) top = Math.max(top, el.y);
    const high = Math.max(0, el.y - top) / (0.05 - 0.015 * down), x = (el.x - W) / (W * 0.95), z = el.z / 0.15, inside = Math.max(0, 1 - x * x - z * z);
    return over * over * 6 + a * a * 0.12 + high * high + inside * 5 + (a - r.roll) ** 2 * 0.35;
  };
  for (let i = 0; i <= 24; i++) { const a = ((i & 1 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 14, c = cost(a); if (c < best) { best = c; roll = a; } }
  for (const h of [0.11, 0.055, 0.028]) for (const s of [-h, h]) { const c = cost(roll + s); if (c < best) { best = c; roll += s; } }
  r.roll += clamp((roll - r.roll) * 0.6, -0.42, 0.42); pole.copy(p0).multiplyScalar(Math.cos(r.roll)).addScaledVector(side, Math.sin(r.roll));
}

/** Aplica la postura a los huesos. `ground`: altura del suelo bajo cada pie respecto al personaje. */
export function applyPose(r: Rig, p: Pose, ground: { l: number; r: number } = { l: 0, r: 0 }): void {
  const b = r.bones, m = r.m, f = r.family;
  hips.set(p.hx, m.hipY + p.hy, p.hz);
  b.hips.position.copy(hips);
  qHips.setFromEuler(E.set(p.hPitch, p.hYaw, p.hRoll, 'YXZ')); b.hips.quaternion.copy(qHips);
  b.spine.quaternion.setFromEuler(E.set(p.sPitch * 0.45, p.sYaw * 0.4, p.sRoll * 0.5, 'YXZ'));
  b.chest.quaternion.setFromEuler(E.set(p.sPitch * 0.55, p.sYaw * 0.6, p.sRoll * 0.5, 'YXZ'));
  qSpine.copy(qHips).multiply(b.spine.quaternion); qChest.copy(qSpine).multiply(b.chest.quaternion);
  b.neck.quaternion.setFromEuler(E.set(p.nPitch * 0.4, p.nYaw * 0.4, 0, 'YXZ'));
  b.head.quaternion.setFromEuler(E.set(p.nPitch * 0.6, p.nYaw * 0.6, p.nRoll, 'YXZ'));
  chest.copy(b.spine.position).applyQuaternion(qHips).add(hips).add(tmp.copy(b.chest.position).applyQuaternion(qSpine));

  // Piernas: rodillas hacia delante y un poco hacia fuera
  for (const s of [1, -1]) {
    const L = s > 0, thigh = L ? b.thighL : b.thighR, shin = L ? b.shinL : b.shinR, foot = L ? b.footL : b.footR;
    const pitch = L ? p.lp : p.rp, turn = L ? p.lt : p.rt;
    joint.copy(thigh.position).applyQuaternion(qHips).add(hips);
    target.set(L ? p.lx : p.rx, m.ankle + (L ? p.ly + ground.l : p.ry + ground.r), L ? p.lz : p.rz);
    pole.set(Math.sin(turn) * 0.7, 0.1 + p.kn * 3, 1 - p.kn).applyQuaternion(qT.setFromAxisAngle(tmp.set(0, 1, 0), p.hYaw));
    limb(thigh, shin, qHips, m.thigh, m.shin, 1);
    qA.setFromEuler(E.set(pitch, turn + p.hYaw * 0.6, 0, 'YXZ'));
    foot.quaternion.copy(qT.copy(qB).invert().multiply(qA));
  }
  // Brazos. Detrás del cuerpo un brazo solo llega estirado y hacia abajo: si no, el
  // codo sube hasta el hombro. Con la mano alta, el codo cae y se abre.
  for (const s of [1, -1]) {
    const L = s > 0, arm = L ? b.armL : b.armR, fore = L ? b.foreL : b.foreR, hand = L ? b.handL : b.handR, out = L ? p.Le : p.Re;
    joint.set(s * f.shoulder, m.shoulderY, 0).sub(r.rest.chest).applyQuaternion(qChest).add(chest);
    target.set(L ? p.Lx : p.Rx, L ? p.Ly : p.Ry, L ? p.Lz : p.Rz);
    const behind = clamp((-target.z - 0.03) / 0.15, 0, 1) * clamp((0.1 - target.y) / 0.22, 0, 1), high = smooth(clamp((target.y + 0.16) / 0.42, 0, 1));
    if (behind > 0) { const a = Math.atan2(-target.z, -target.y), h = Math.hypot(target.y, target.z), q = a > BACK ? BACK + (a - BACK) * 0.3 : a, b = a + (q - a) * behind; target.y = -Math.cos(b) * h; target.z = -Math.sin(b) * h; const d = target.length(), far = (m.upper + m.fore) * 0.955 * behind; if (d < far) target.multiplyScalar(far / d); }
    target.applyQuaternion(qChest).add(joint);
    pole.set(s * (out + high * 0.25), -0.35 - high * 0.6, -(1 - Math.abs(out) * 0.6) * (1 - high * 0.75));
    // Si aun así el codo queda a la altura del hombro con la mano baja, gira hacia el suelo.
    want.copy(pole); goal.copy(target); const low = (L ? p.Ly : p.Ry) < -0.1; up.set(0, 1, 0).applyQuaternion(qChest);
    for (let i = 0; i < (low ? 5 : 1); i++) { pole.copy(want); pole.y -= i * 0.45; pole.applyQuaternion(qChest); target.copy(goal); limb(arm, fore, qChest, m.upper, m.fore, -1); if (tmp.copy(mid).sub(joint).dot(up) < -0.085) break; }
    if (L) { hand.quaternion.identity(); continue; }
    Z.set(p.bx, p.by, p.bz).applyQuaternion(qChest).normalize(); want.copy(Z); pole.copy(mid).sub(joint);
    shoulder(r, m.upper, m.fore, p.Ry); limb(arm, fore, qChest, m.upper, m.fore, -1);
    // La mano de la espada se orienta para que la hoja (+z de la mano) apunte donde se pide.
    dir.copy(target).sub(mid).normalize(); // antebrazo
    Z.copy(want);
    Y.copy(dir).addScaledVector(Z, -dir.dot(Z));
    if (Y.lengthSq() < 0.02) Y.set(0, -1, 0).applyQuaternion(qChest).addScaledVector(Z, Z.y);
    Y.normalize().negate(); X.crossVectors(Y, Z);
    qA.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    hand.quaternion.copy(qT.copy(qB).invert().multiply(qA));
  }
}
