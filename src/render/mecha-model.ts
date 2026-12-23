// Piezas del Mecha Goblin: las usan el jefe y la máquina parada del taller.
import * as THREE from 'three';
import { clamp } from '../core/math.ts';
import { glass } from './gel.ts';
import { halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';

const PI = Math.PI;
export const STEEL = '#8a96a8', PLATE = '#6a7484', DARK = '#3e4656', RUST = '#a8643a', BRASS = '#c9a24a', YEL = '#f2c230', BLK = '#26242c', BONE = '#f2ead0', FLAT = { jitter: 0.05 };
const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
/** Casco de la máquina, sin patas: también es el mecha aparcado y el que queda tras el combate. */
export function mechaHull(piece: (k: StaticKit, p?: THREE.Object3D) => THREE.Group, root: THREE.Object3D) {
  const k = new StaticKit();
  // Caldera achatada con placas, parche oxidado y remaches en el borde
  k.ball(1.62, STEEL, [0, 0, 0], [1.08, 0.5, 1.12], 30); k.ball(1.56, PLATE, [0, -0.2, 0], [1.05, 0.44, 1.08], 26); k.add(new THREE.TorusGeometry(1.74, 0.11, 8, 40), DARK, [0, -0.06, 0], [PI / 2, 0, 0], FLAT); for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; k.ball(0.055, '#c8d0d8', [Math.sin(a) * 1.77, 0.02, Math.cos(a) * 1.82], [1, 1, 1], 7); } for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2 + 0.2; k.ball(0.045, '#c8d0d8', [Math.sin(a) * 1.18, 0.6, Math.cos(a) * 1.22], [1, 1, 1], 6); } k.box(0.95, 0.06, 0.7, RUST, [-0.92, 0.5, 0.5], [0.36, 0.3, 0.46]); k.box(0.7, 0.06, 0.55, '#7e4a30', [1.0, 0.46, 0.2], [0.14, -0.3, -0.5]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0.2, 0.17, 0.06, i % 2 ? BLK : YEL, [s * 1.62, -0.26, -0.5 + i * 0.25], [0, s * PI / 2, 0]);
  // Escape con gorro, lanzamisiles en el lomo y ojo-escáner en el morro
  k.cyl(0.17, 0.2, 1.0, DARK, [-0.95, 0.85, -1.1], [-0.2, 0, 0.2], 12); k.add(new THREE.ConeGeometry(0.24, 0.22, 12), RUST, [-1.09, 1.5, -1.22], [-0.2, 0, 0.2]); k.box(0.86, 0.4, 0.72, DARK, [0.98, 0.78, -0.62], [-0.12, 0, -0.1]); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { k.cyl(0.095, 0.095, 0.2, BLK, [0.72 + i * 0.26, 0.98 + j * 0.0, -0.78 + j * 0.3], [-0.12, 0, -0.1], 10); k.add(new THREE.ConeGeometry(0.075, 0.2, 9), '#ff8a3a', [0.72 + i * 0.26, 1.1, -0.79 + j * 0.3], [-0.12, 0, -0.1]); } k.cyl(0.52, 0.6, 0.34, DARK, [0, 0.08, 1.74], [PI / 2, 0, 0], 22); k.add(new THREE.TorusGeometry(0.5, 0.09, 8, 26), BRASS, [0, 0.08, 1.92]); for (let i = 0; i < 6; i++) k.add(new THREE.ConeGeometry(0.1, 0.3, 5), BONE, [-0.62 + i * 0.25, -0.5 + Math.abs(i - 2.5) * 0.05, 1.5 - Math.abs(i - 2.5) * 0.06], [PI - 0.3, 0, 0]);
  // Asiento, salpicadero y aro de la cabina
  k.cyl(0.92, 1.02, 0.24, DARK, [0, 0.74, 0.42], undefined, 26); k.cyl(0.8, 0.8, 0.06, '#5a3a2a', [0, 0.88, 0.42], undefined, 22); k.box(0.66, 0.6, 0.12, '#7a3a2a', [0, 1.18, -0.12], [-0.15, 0, 0]); k.box(1.0, 0.22, 0.2, PLATE, [0, 1.0, 0.98], [-0.5, 0, 0]);
  // Base del frasco-batería
  k.cyl(0.5, 0.56, 0.26, BRASS, [0, 0.66, -1.12], undefined, 20); for (const s of [-1, 1]) k.box(0.07, 1.2, 0.07, BRASS, [s * 0.47, 1.25, -1.12]); const hull = piece(k, root);
  // Cristales y luces
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 1.12, 24, 1, true), glass('#bfe8ff', 1.15, THREE.DoubleSide)); jar.position.set(0, 1.34, -1.12); hull.add(jar); const lid = new THREE.Group(); k.cyl(0.5, 0.5, 0.14, DARK, [0, 0, 0.47], undefined, 20); k.cyl(0.07, 0.07, 0.3, BRASS, [0, 0.2, 0.47], undefined, 8); lid.add(piece(k, lid)); lid.position.set(0, 1.95, -1.59); hull.add(lid);
  // Dentro, el Slime Metálico hecho una gota con su mechón negro
  k.add(new THREE.SphereGeometry(0.3, 20, 14).scale(1, 1.15, 1), '#b4c0d2', [0, 0, 0], undefined, { jitter: 0 }); k.add(new THREE.ConeGeometry(0.12, 0.34, 8), '#1c1c24', [0.02, 0.38, 0], [0, 0, -0.5]); for (const s of [-1, 1]) k.ball(0.045, '#20242e', [s * 0.1, 0.08, -0.29], [0.8, 1.3, 0.6], 8); const slime = piece(k, hull); slime.position.set(0, 1.16, -1.12);
  const dome = new THREE.Group(), cap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 28, 14, 0, PI * 2, 0, PI / 2).scale(1, 1.12, 1), glass('#a8dcff', 1, THREE.DoubleSide)); cap.position.z = 0.9; dome.position.set(0, 0.86, -0.48); dome.add(cap); for (const a of [0, PI / 2]) { const rib = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.03, 6, 26, PI).scale(1, 1.12, 1), new THREE.MeshBasicMaterial({ color: '#dff0fa' })); rib.rotation.y = a; rib.position.z = 0.9; dome.add(rib); } hull.add(dome);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14).scale(1, 1, 0.5), new THREE.MeshBasicMaterial({ color: '#ff9a4a' })); eye.position.set(0, 0.08, 1.92); const shine = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); shine.position.set(-0.14, 0.24, 2.1); const eh = halo('#ff9a4a', 2, 0.35); eh.position.set(0, 0.08, 2.25); hull.add(eye, shine, eh);
  return { hull, jar, lid, slime, dome, eye, eh };
}
const L1 = 1.95, L2 = 2.45;
/** Las seis patas: ángulo de cada una alrededor de la caldera. */
export const FEET = [0.62, 1.57, 2.45, -0.62, -1.57, -2.45];
export function mechaLeg(piece: (k: StaticKit, p?: THREE.Object3D) => THREE.Group, root: THREE.Object3D, near: boolean) {
  const k = new StaticKit(), up = new THREE.Group(), lo = new THREE.Group(); k.cyl(0.15, 0.2, L1, PLATE, [0, L1 / 2, 0], undefined, 10); k.cyl(0.24, 0.24, 0.3, BRASS, [0, L1 * 0.45, 0], undefined, 10); k.ball(0.3, near ? RUST : '#7e4a30', [0, L1, 0], [1, 1, 1], 12); up.add(piece(k, up)); k.cyl(0.13, 0.17, L2 * 0.8, STEEL, [0, L2 * 0.4, 0], undefined, 10); k.add(new THREE.ConeGeometry(0.24, 0.78, 8), DARK, [0, L2 - 0.36, 0]); for (let i = 0; i < 3; i++) k.cyl(0.175, 0.175, 0.12, i % 2 ? BLK : YEL, [0, 0.9 + i * 0.14, 0], undefined, 10); lo.add(piece(k, lo)); root.add(up, lo); return { up, lo };
}
/** Coloca una pata entre la cadera y el pie; la rodilla queda siempre por encima. */
export function poseLeg(l: { up: THREE.Group; lo: THREE.Group }, hx: number, hy: number, hz: number, fx: number, fy: number, fz: number): THREE.Vector3 { A.set(hx, hy, hz); B.set(fx, fy, fz); D.subVectors(B, A); const d = clamp(D.length(), 0.6, L1 + L2 - 0.05), dir = D.clone().normalize(), c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), pole = UP.clone().addScaledVector(dir, -dir.y).normalize(), knee = A.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)); l.up.position.copy(A); l.up.quaternion.setFromUnitVectors(UP, D.subVectors(knee, A).normalize()); l.lo.position.copy(knee); l.lo.quaternion.setFromUnitVectors(UP, D.subVectors(B, knee).normalize()); return knee; }

