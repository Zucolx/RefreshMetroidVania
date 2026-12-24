// Esqueleto humanoide común. Todos los huesos parten de una postura de reposo
// vertical (brazos y piernas hacia abajo, mirando a +z, izquierda = +x), así
// que una misma animación sirve para cualquier familia de cuerpo.
import * as THREE from 'three';

/** Proporciones de una familia (metros, para una altura de 1,7). */
export interface Family { name: string; height: number; leg: number; arm: number; shoulder: number; hip: number; girth: number; head: number }
export const FAMILIES = {
  media: { name: 'Media', height: 1, leg: 1, arm: 1, shoulder: 0.168, hip: 0.085, girth: 1, head: 1 },
  alta: { name: 'Alta y fina', height: 1.06, leg: 1.06, arm: 1.04, shoulder: 0.165, hip: 0.08, girth: 0.88, head: 0.96 },
  robusta: { name: 'Robusta', height: 1.04, leg: 0.98, arm: 1.02, shoulder: 0.2, hip: 0.1, girth: 1.2, head: 0.98 },
  fiera: { name: 'Fiera', height: 1.03, leg: 0.95, arm: 1.12, shoulder: 0.192, hip: 0.096, girth: 1.08, head: 1 },
  menuda: { name: 'Menuda', height: 0.9, leg: 0.9, arm: 0.95, shoulder: 0.15, hip: 0.08, girth: 0.95, head: 1.12 },
} satisfies Record<string, Family>;

export const BONES = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR',
  'capeL1', 'capeL2', 'capeL3', 'capeL4', 'capeR1', 'capeR2', 'capeR3', 'capeR4',
  'scarfL1', 'scarfL2', 'scarfL3', 'scarfR1', 'scarfR2', 'scarfR3',
] as const;
export type BoneName = (typeof BONES)[number];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>;

export interface Measures { hipY: number; thigh: number; shin: number; ankle: number; upper: number; fore: number; shoulderY: number }
export interface Rig { root: THREE.Group; skeleton: THREE.Skeleton; bones: Record<BoneName, THREE.Bone>; m: Measures; family: Family; rest: Record<BoneName, THREE.Vector3>; /** Giro actual del hombro del arma (lo lleva `applyPose`). */ roll: number }

export const CAPE_LEN = 0.235, SCARF_LEN = 0.15;

export function buildRig(f: Family): Rig {
  const thigh = 0.41 * f.leg, shin = 0.4 * f.leg, ankle = 0.085, legTop = thigh + shin + ankle, hipY = legTop + 0.02;
  const upper = 0.25 * f.arm, fore = 0.235 * f.arm, sY = hipY + 0.44;
  const pos: Record<BoneName, [number, number, number]> = {
    hips: [0, hipY, 0], spine: [0, hipY + 0.1, 0], chest: [0, hipY + 0.25, 0], neck: [0, hipY + 0.475, -0.005], head: [0, hipY + 0.545, 0.005],
    clavL: [0.04, sY, 0], armL: [f.shoulder, sY, 0], foreL: [f.shoulder, sY - upper, 0], handL: [f.shoulder, sY - upper - fore, 0],
    clavR: [-0.04, sY, 0], armR: [-f.shoulder, sY, 0], foreR: [-f.shoulder, sY - upper, 0], handR: [-f.shoulder, sY - upper - fore, 0],
    thighL: [f.hip, legTop, 0], shinL: [f.hip, shin + ankle, 0], footL: [f.hip, ankle, 0], toeL: [f.hip, 0.03, 0.11],
    thighR: [-f.hip, legTop, 0], shinR: [-f.hip, shin + ankle, 0], footR: [-f.hip, ankle, 0], toeR: [-f.hip, 0.03, 0.11],
    capeL1: [0.11, sY + 0.01, -0.105], capeL2: [0.13, sY - CAPE_LEN, -0.12], capeL3: [0.15, sY - CAPE_LEN * 2, -0.13], capeL4: [0.17, sY - CAPE_LEN * 3, -0.14],
    capeR1: [-0.11, sY + 0.01, -0.105], capeR2: [-0.13, sY - CAPE_LEN, -0.12], capeR3: [-0.15, sY - CAPE_LEN * 2, -0.13], capeR4: [-0.17, sY - CAPE_LEN * 3, -0.14],
    scarfL1: [0.03, hipY + 0.47, -0.1], scarfL2: [0.045, hipY + 0.47 - SCARF_LEN, -0.13], scarfL3: [0.055, hipY + 0.47 - SCARF_LEN * 2, -0.15],
    scarfR1: [-0.03, hipY + 0.47, -0.1], scarfR2: [-0.045, hipY + 0.47 - SCARF_LEN, -0.13], scarfR3: [-0.055, hipY + 0.47 - SCARF_LEN * 2, -0.15],
  };
  const parent: Partial<Record<BoneName, BoneName>> = {
    spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL', clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR',
    thighL: 'hips', shinL: 'thighL', footL: 'shinL', toeL: 'footL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', toeR: 'footR',
    capeL1: 'chest', capeL2: 'capeL1', capeL3: 'capeL2', capeL4: 'capeL3', capeR1: 'chest', capeR2: 'capeR1', capeR3: 'capeR2', capeR4: 'capeR3',
    scarfL1: 'chest', scarfL2: 'scarfL1', scarfL3: 'scarfL2', scarfR1: 'chest', scarfR2: 'scarfR1', scarfR3: 'scarfR2',
  };
  const root = new THREE.Group();
  const bones = {} as Record<BoneName, THREE.Bone>, rest = {} as Record<BoneName, THREE.Vector3>;
  for (const n of BONES) {
    const b = new THREE.Bone(); b.name = n; bones[n] = b; rest[n] = new THREE.Vector3(...pos[n]);
    const p = parent[n];
    if (p) { bones[p].add(b); b.position.copy(rest[n]).sub(rest[p]); } else { root.add(b); b.position.copy(rest[n]); }
  }
  root.updateMatrixWorld(true);
  return { root, skeleton: new THREE.Skeleton(BONES.map((n) => bones[n])), bones, rest, family: f, roll: 0, m: { hipY, thigh, shin, ankle, upper, fore, shoulderY: sY } };
}
