// Cuerpo humanoide de estilo anime sobre el esqueleto común. Un aspecto (Look)
// son colores y piezas; la malla se construye por código, con pesos suaves.
import * as THREE from 'three';
import { buildHead, SKIN, type Face, type HeadModel, type Mood } from './head.ts';
import { MeshBuilder, once, type Ring, type Weight } from './geometry.ts';
import { B, buildRig, CAPE_LEN, SCARF_LEN, type Family, type Rig } from './skeleton.ts';
import { outlineMaterial, toon, withOutline } from './toon.ts';

export interface Look {
  family: Family;
  skin: string; hair: string; hairLight: string; eyes: string;
  torso: string; trim: string; belt: string; pants: string; boots: string; cuff: string; glove: string;
  cape?: string; capeIn?: string; scarf?: string; hood?: string;
  hairStyle: 'spiky' | 'hood' | 'short' | 'long' | 'bun' | 'messy' | 'tail';
  /** El Relojero: frac con faldones, chaleco, pañuelo al cuello, leontina, monóculo y bigote. */ dandy?: { vest: string; tails: string; cravat: string; /** Color de solapas. */ lapel?: string; /** Sin bigote ni monóculo. */ bare?: boolean };
  /** Sunny: top corto con franjas de este color, ombligo al aire, vaqueros, fajín y collar de concha. */ crop?: string;
  /** Lobo-Dragón: camiseta de pico, un brazo y una pierna de metal. */ beast?: boolean;
  /** Prendas opcionales. `robe`: túnica hasta los pies (0…1). */
  /** Rayas en la camisa. */ stripes?: string; /** Pata de palo en la pierna derecha. */ peg?: string; /** Parche en el ojo derecho. */ patch?: string; /** Chorrera de encaje. */ jabot?: string;
  hat?: { kind: 'witch' | 'baker' | 'guard' | 'paja' | 'tricornio' | 'gorra' | 'panuelo' | 'copa'; color: string; band: string }; robe?: number; /** Alas de hada de este color. */ wings?: string; /** Peto con tirantes y manchas de pintura, manga corta y pies de slime. */ overalls?: boolean; /** Camiseta con un rayo, vaqueros y la huella de una mano en el chaleco: también es de materia blanda. */ tee?: boolean; bald?: boolean; beard?: string; apron?: string; goggles?: string; vest?: string; strap?: string; old?: boolean; lashes?: boolean; face?: Face;
}

export interface HumanoidModel { group: THREE.Group; tilt: THREE.Group; rig: Rig; look: Look; materials: THREE.MeshToonMaterial[]; blink(v: number): void; expression(e: Mood): void }

const mix = (a: number, b: number, t: number): Weight => [[a, 1 - t], [b, t]];
const HEAD_C = 0.134;

export function buildHumanoid(look: Look, lite = false): HumanoidModel {
  const f = look.family, beast = !!look.beast, tee = !!look.tee || beast, crop = !!look.crop, dandy = look.dandy, soft = !!look.overalls || tee || crop, METAL = '#8f98a8', rig = buildRig(f), r = rig.rest, g = f.girth, m = rig.m;
  const hipY = m.hipY, sY = m.shoulderY, hc = r.head.y + HEAD_C, k = f.head, key = JSON.stringify(look);
  /** El cuerpo entero, con sus pesos: se modela una vez por aspecto. */
  const sculptBody = (): THREE.BufferGeometry => { const b = new MeshBuilder();

  // --- Tronco ---
  const chestSide = (t: number) => (x: number): Weight => {
    const a = THREE.MathUtils.smoothstep(Math.abs(x), 0.09, 0.19) * t;
    return [[B.chest, 1 - a], [x > 0 ? B.clavL : B.clavR, a * 0.5], [x > 0 ? B.armL : B.armR, a * 0.5]];
  };
  const torso: Ring[] = [
    { y: sY + 0.075, rx: 0.052 * g, rz: 0.05, z: -0.004, w: mix(B.chest, B.neck, 0.5) },
    { y: sY + 0.05, rx: 0.085 * g, rz: 0.062, z: -0.006, w: chestSide(0.2) },
    { y: sY + 0.02, rx: 0.15 * g, rz: 0.082, z: -0.004, w: chestSide(0.7) },
    { y: sY - 0.03, rx: 0.172 * g, rz: 0.1, w: chestSide(0.75) },
    { y: sY - 0.11, rx: 0.158 * g, rz: 0.112, front: 1.05, w: chestSide(0.25) },
    { y: hipY + 0.2, rx: 0.128 * g, rz: 0.096, w: mix(B.chest, B.spine, 0.6) },
    { y: hipY + 0.12, rx: 0.115 * g, rz: 0.088, w: mix(B.spine, B.hips, 0.2) },
    { y: hipY + 0.05, rx: 0.13 * g, rz: 0.098, w: mix(B.spine, B.hips, 0.7) },
  ];
  b.tube(torso, crop ? look.skin : look.torso, { capBottom: false, seg: 20 });
  if (crop) {
    // Top corto con dos franjas, y su borde suelto sobre la cintura
    const top = (y: number, rx: number, rz: number): Ring => ({ y, rx: rx * g, rz, w: y > hipY + 0.25 ? chestSide(0.4) : mix(B.chest, B.spine, 0.6) });
    b.tube([{ y: sY + 0.034, rx: 0.13 * g, rz: 0.08, z: -0.004, w: chestSide(0.5) }, top(sY - 0.03, 0.177, 0.108), top(sY - 0.09, 0.168, 0.124), top(sY - 0.13, 0.16, 0.124), top(sY - 0.17, 0.153, 0.118), top(sY - 0.176, 0.146, 0.11)], look.torso, { capTop: false, capBottom: false, seg: 22 });
    for (const [y, rx, rz] of [[sY - 0.07, 0.1735, 0.121], [sY - 0.128, 0.163, 0.1265]] as const) b.tube([{ ...top(y + 0.013, rx, rz) }, { ...top(y - 0.013, rx - 0.003, rz) }], look.crop!, { capTop: false, capBottom: false, seg: 22 });
    for (const s of [1, -1]) b.strand([s * 0.075, sY + 0.05, -0.02], [s * 0.088, sY + 0.052, 0.05], [s * 0.082, sY - 0.02, 0.102], [0.02, 0.022, 0.022], look.torso, [[B.chest, 1]], { flat: 0.4, seg: 6, steps: 7 });
    b.add(new THREE.SphereGeometry(0.006, 8, 6), '#8a5230', mix(B.spine, B.hips, 0.4), { at: [0, hipY + 0.135, 0.0885], scale: [0.7, 1.5, 0.5] });
    // Collar de cordel con una concha
    b.add(new THREE.TorusGeometry(0.074, 0.0038, 5, 26), '#6a4a2a', [[B.chest, 1]], { at: [0, sY + 0.035, 0.018], rot: [Math.PI / 2 - 0.62, 0, 0] }).add(new THREE.SphereGeometry(0.019, 12, 8), '#ffe8d8', [[B.chest, 1]], { at: [0, sY - 0.012, 0.088], scale: [1.1, 0.95, 0.5], rot: [-0.3, 0, 0] }); for (const q of [-0.5, 0, 0.5]) b.strand([q * 0.008, sY - 0.024, 0.096], [q * 0.016, sY - 0.012, 0.1], [q * 0.028, sY + 0.001, 0.094], [0.0022, 0.0026, 0.002], '#ff9a8a', [[B.chest, 1]], { seg: 5, steps: 4 });
  }
  if (look.stripes) for (const [y, rx, rz] of [[sY - 0.055, 0.1705, 0.109], [sY - 0.1, 0.163, 0.1155], [hipY + 0.225, 0.139, 0.104], [hipY + 0.175, 0.1255, 0.0965]] as const) b.tube([y + 0.011, y - 0.011].map((q): Ring => ({ y: q, rx: rx * g, rz: rz + 0.004, w: y > hipY + 0.25 ? chestSide(0.4) : mix(B.chest, B.spine, 0.6) })), look.stripes, { capTop: false, capBottom: false, seg: 20 });
  if (look.jabot) for (let i = 0; i < 4; i++) b.add(new THREE.SphereGeometry(1, 12, 8), look.jabot, [[B.chest, 1]], { at: [(i % 2 ? 1 : -1) * 0.012, sY + 0.035 - i * 0.042, 0.092 + i * 0.012], scale: [0.05 - i * 0.004, 0.03, 0.03] });
  // Ribete central y cuello
  if (!crop) b.tube([{ y: sY + 0.1, rx: 0.062, rz: 0.06, z: -0.004, w: [[B.neck, 1]] }, { y: sY + 0.055, rx: 0.078, rz: 0.072, z: -0.004, w: mix(B.chest, B.neck, 0.4) }], look.trim, { capTop: false, capBottom: false });
  if (!soft && !dandy) b.tube([sY + 0.03, sY - 0.05, sY - 0.12, hipY + 0.2, hipY + 0.12].map((y, i) => ({ y, rx: 0.022, rz: 0.012, z: [0.076, 0.1, 0.117, 0.098, 0.088][i], w: (i < 3 ? [[B.chest, 1]] : mix(B.chest, B.spine, i === 3 ? 0.6 : 1)) as Weight })), look.trim, { seg: 8 });
  // Cinturón y faldón
  if (crop) {
    // Fajín anudado a la izquierda, con dos puntas que cuelgan, y la cinturilla del vaquero
    b.tube([{ y: hipY + 0.082, rx: 0.13 * g, rz: 0.102, w: mix(B.spine, B.hips, 0.7) }, { y: hipY + 0.05, rx: 0.144 * g, rz: 0.112, w: [[B.hips, 1]] }, { y: hipY + 0.012, rx: 0.147 * g, rz: 0.114, w: [[B.hips, 1]] }], look.belt, { capTop: false, capBottom: false, seg: 20 }); for (const y of [0.066, 0.034]) b.tube([{ y: hipY + y, rx: 0.1445 * g, rz: 0.1125, w: [[B.hips, 1]] }, { y: hipY + y - 0.005, rx: 0.146 * g, rz: 0.1135, w: [[B.hips, 1]] }], '#a8302a', { capTop: false, capBottom: false, seg: 20 });
    b.tube([{ y: hipY + 0.014, rx: 0.14 * g, rz: 0.108, w: [[B.hips, 1]] }, { y: hipY - 0.03, rx: 0.151 * g, rz: 0.116, w: [[B.hips, 0.8], [B.thighL, 0.1], [B.thighR, 0.1]] }], '#2e4a90', { capTop: false, capBottom: false, seg: 20 }); b.add(new THREE.SphereGeometry(0.027, 10, 8), look.belt, [[B.hips, 1]], { at: [0.118 * g, hipY + 0.04, 0.07], scale: [1, 1, 0.8] });
    for (const [q, l] of [[0, 0.27], [1, 0.2]] as const) b.strand([0.118 * g, hipY + 0.035, 0.075], [0.15 * g + q * 0.02, hipY - 0.07, 0.09 - q * 0.035], [0.135 * g + q * 0.05, hipY - l, 0.085 - q * 0.05], [0.016, 0.03, 0.026], look.belt, (t) => [[B.hips, 1 - t * 0.6], [B.thighL, t * 0.6]], { flat: 0.3, seg: 7, steps: 8 });
  } else b.tube([{ y: hipY + 0.1, rx: 0.128 * g, rz: 0.1, w: mix(B.spine, B.hips, 0.4) }, { y: hipY + 0.05, rx: 0.138 * g, rz: 0.106, w: mix(B.spine, B.hips, 0.75) }], look.belt, { capTop: false, capBottom: false, seg: 20 });
  if (!soft && !dandy) b.add(new THREE.BoxGeometry(0.055, 0.05, 0.02), look.trim, [[B.hips, 1]], { at: [0, hipY + 0.075, 0.108] });
  const skirt = (y: number, rx: number, rz: number, leg: number): Ring => ({ y, rx: rx * g, rz, w: (x, z) => [[B.hips, 1 - leg], [x > 0 ? B.thighL : B.thighR, leg * (z > -0.02 ? 1 : 0.7)]] });
  if (crop) { /* vaqueros a la vista */ } else if (tee || dandy) b.tube([skirt(hipY + 0.12, 0.13, 0.104, 0), skirt(hipY + 0.03, 0.146, 0.116, 0.1), skirt(hipY - 0.03, 0.15, 0.12, 0.25)], look.torso, { capTop: false, capBottom: false, seg: 20 });
  else b.tube([skirt(hipY + 0.055, 0.136, 0.106, 0), skirt(hipY - 0.03, 0.168, 0.13, 0.3), skirt(hipY - 0.13, 0.192, 0.152, 0.65)], soft ? look.pants : look.torso, { capTop: false, capBottom: false, seg: 20 });
  if (!tee && !crop && !dandy) b.tube([skirt(hipY - 0.12, 0.1905, 0.151, 0.6), skirt(hipY - 0.145, 0.197, 0.156, 0.66)], soft ? '#5a8ac8' : look.trim, { capTop: false, capBottom: false, seg: 20 });
  // Pelvis
  b.tube([{ y: hipY + 0.06, rx: 0.115 * g, rz: 0.085, w: [[B.hips, 1]] }, { y: hipY - 0.04, rx: (tee || crop || dandy ? 0.138 : 0.12) * g, rz: tee || crop || dandy ? 0.11 : 0.092, w: [[B.hips, 1]] }, { y: hipY - 0.09, rx: 0.1 * g, rz: 0.08, w: [[B.hips, 1]] }], look.pants, { capTop: false });

  // --- Extremidades ---
  for (const s of [1, -1]) {
    const L = s > 0, x = s * f.shoulder, A = L ? B.armL : B.armR, F = L ? B.foreL : B.foreR, H = L ? B.handL : B.handR, CL = L ? B.clavL : B.clavR;
    const e = sY - m.upper, w = e - m.fore;
    b.tube([
      { x: x - s * 0.026, y: sY + 0.036, rx: 0.026 * g, rz: 0.032, w: mix(A, CL, 0.4) }, { x: x - s * 0.014, y: sY + 0.024, rx: 0.046 * g, rz: 0.05, w: mix(A, CL, 0.25) }, { x: x - s * 0.003, y: sY - 0.005, rx: 0.057 * g, rz: 0.06, w: mix(A, CL, 0.1) },
      { x, y: sY - 0.06, rx: 0.056 * g, rz: 0.058, w: [[A, 1]] }, { x, y: sY - 0.14, rx: 0.052 * g, rz: 0.054, w: [[A, 1]] },
      { x, y: e + 0.035, rx: 0.045 * g, rz: 0.047, w: mix(A, F, 0.2) }, { x, y: e, rx: 0.044 * g, rz: 0.045, w: mix(A, F, 0.5) },
      { x, y: e - 0.035, rx: 0.044 * g, rz: 0.044, w: mix(A, F, 0.8) }, { x, y: e - 0.09, rx: 0.045 * g, rz: 0.045, w: [[F, 1]] },
    ], beast && !L ? METAL : soft ? look.skin : look.torso, { capBottom: false });
    if (crop) { b.tube([{ x, y: w + 0.075, rx: 0.045 * g, rz: 0.046, w: [[F, 1]] }, { x, y: w + 0.045, rx: 0.044 * g, rz: 0.045, w: mix(F, H, 0.1) }], look.trim); } else if (soft) b.tube([{ x: x - s * 0.03, y: sY + 0.04, rx: 0.03 * g, rz: 0.036, w: mix(A, CL, 0.4) }, { x: x - s * 0.012, y: sY + 0.028, rx: 0.056 * g, rz: 0.06, w: mix(A, CL, 0.25) }, { x, y: sY - 0.03, rx: 0.068 * g, rz: 0.072, w: [[A, 1]] }, { x, y: sY - 0.115, rx: 0.076 * g, rz: 0.079, w: [[A, 1]] }], look.torso, { capBottom: false }); else b.tube([{ x, y: e - 0.075, rx: 0.054 * g, rz: 0.054, w: [[F, 1]] }, { x, y: e - 0.1, rx: 0.055 * g, rz: 0.055, w: [[F, 1]] }], look.trim);
    b.tube([{ x, y: e - 0.095, rx: 0.05 * g, rz: 0.05, w: [[F, 1]] }, { x, y: w + 0.02, rx: 0.038 * g, rz: 0.038, w: mix(F, H, 0.2) }], beast && !L ? METAL : look.cuff); const glove = beast && !L ? '#5c6474' : look.glove;
    // Mano: palma, dedos juntos ligeramente cerrados y pulgar
    b.add(new THREE.SphereGeometry(1, 10, 8), glove, [[H, 1]], { at: [x, w - 0.035, 0.004], scale: [0.026, 0.048, 0.036] });
    b.strand([x, w - 0.055, 0.006], [x, w - 0.1, 0.012], [x - s * 0.028, w - 0.112, 0.02], [0.026, 0.024, 0.014], glove, [[H, 1]], { flat: 1 });
    b.strand([x, w - 0.02, 0.028], [x - s * 0.01, w - 0.045, 0.05], [x - s * 0.022, w - 0.07, 0.046], [0.013, 0.012, 0.008], glove, [[H, 1]]);

    const hx = s * f.hip, T = L ? B.thighL : B.thighR, S = L ? B.shinL : B.shinR, Fo = L ? B.footL : B.footR, To = L ? B.toeL : B.toeR;
    const top = r.thighL.y, k = r.shinL.y, an = m.ankle, thin = look.robe ? 0.62 : 1; // bajo la túnica, piernas finas: no asoman
    b.tube([
      { x: hx * 0.8, y: top + 0.01, rx: 0.06 * g * thin, rz: 0.075 * thin, w: mix(T, B.hips, 0.5) }, { x: hx, y: top - 0.08, rx: 0.076 * g * thin, rz: 0.084 * thin, w: [[T, 1]] },
      { x: hx, y: top - 0.2, rx: 0.07 * g * thin, rz: 0.075 * thin, w: [[T, 1]] }, { x: hx, y: k + 0.05, rx: 0.055 * g, rz: 0.058, w: mix(T, S, 0.15) },
      { x: hx, y: k, rx: 0.052 * g, rz: 0.056, z: 0.004, w: mix(T, S, 0.5) }, { x: hx, y: k - 0.05, rx: 0.05 * g, rz: 0.053, w: mix(T, S, 0.85) }, { x: hx, y: k - 0.12, rx: 0.052 * g, rz: 0.056, z: -0.006, w: [[S, 1]] },
    ], beast && L ? METAL : look.pants, { capBottom: false }); const boot = beast && L ? '#5c6474' : look.boots;
    if (beast && L) b.tube([{ x: hx * 0.8, y: top + 0.02, rx: 0.068 * g, rz: 0.084, w: mix(T, B.hips, 0.5) }, { x: hx, y: top - 0.08, rx: 0.086 * g, rz: 0.093, w: [[T, 1]] }, { x: hx, y: top - 0.215, rx: 0.083 * g, rz: 0.087, w: [[T, 1]] }], look.pants, { capBottom: false });
    if (look.peg && !L) {
      // Pata de palo: copa bajo la rodilla y un listón torneado hasta el suelo
      b.tube([{ x: hx, y: k - 0.07, rx: 0.062 * g, rz: 0.066, w: [[S, 1]] }, { x: hx, y: k - 0.13, rx: 0.056 * g, rz: 0.06, w: [[S, 1]] }, { x: hx, y: k - 0.17, rx: 0.03, rz: 0.03, w: [[S, 1]] }, { x: hx, y: an + 0.02, rx: 0.026, rz: 0.026, w: mix(S, Fo, 0.3) }, { x: hx, y: 0.012, rx: 0.032, rz: 0.032, w: [[Fo, 1]] }], look.peg); b.tube([{ x: hx, y: k - 0.08, rx: 0.068 * g, rz: 0.072, w: [[S, 1]] }, { x: hx, y: k - 0.1, rx: 0.068 * g, rz: 0.072, w: [[S, 1]] }], '#5a4430'); continue;
    }
    b.tube([{ x: hx, y: k - 0.055, rx: 0.066 * g, rz: 0.068, w: [[S, 1]] }, { x: hx, y: k - 0.09, rx: 0.068 * g, rz: 0.07, w: [[S, 1]] }], beast ? boot : crop ? '#5a3418' : soft ? '#5a8ac8' : look.trim);
    b.tube([
      { x: hx, y: k - 0.08, rx: 0.062 * g, rz: 0.064, w: [[S, 1]] }, { x: hx, y: k - 0.17, rx: 0.058 * g, rz: 0.062, z: -0.006, w: [[S, 1]] },
      { x: hx, y: an + 0.06, rx: 0.045 * g, rz: 0.048, w: mix(S, Fo, 0.1) }, { x: hx, y: an, rx: 0.046 * g, rz: 0.054, z: 0.004, w: mix(S, Fo, 0.6) }, { x: hx, y: 0.03, rx: 0.046 * g, rz: 0.06, z: 0, w: [[Fo, 1]] },
    ], boot, { capBottom: true });
    b.add(new THREE.SphereGeometry(1, 12, 9), boot, [[Fo, 1]], { at: [hx, 0.038, 0.055], scale: [0.05 * g, 0.038, 0.1], deform: (v) => { if (v.y < -0.55) v.y = -0.95; } });
    b.add(new THREE.SphereGeometry(1, 12, 9), boot, [[To, 1]], { at: [hx, 0.034, 0.115], scale: [0.048 * g, 0.034, 0.065], deform: (v) => { if (v.y < -0.55) v.y = -0.95; } });
  }

  // --- Cuello y cabeza ---
  b.tube([{ y: r.head.y + 0.04, rx: 0.042, rz: 0.044, z: -0.004, w: mix(B.neck, B.head, 0.8) }, { y: sY + 0.05, rx: 0.046, rz: 0.047, z: -0.006, w: mix(B.neck, B.chest, 0.4) }], look.skin);
  if (look.hairStyle === 'hood') b.add(new THREE.SphereGeometry(0.13, 20, 16), look.skin, [[B.head, 1]], { at: [0, hc, 0], scale: [k, k, k] });

  // --- Pelo ---
  const H: Weight = [[B.head, 1]];
  if (look.bald) { /* sin pelo: la cabeza ya está tallada */ }
  else if (look.hairStyle !== 'hood') {
    const kh = k * 0.915; b.add(new THREE.SphereGeometry(0.147, 22, 16), look.hair, H, { at: [0, hc + 0.006, -0.008], scale: [kh, k * 0.93, kh], deform: (v) => { if (v.z > 0.0 && v.y < 0.055) { v.z *= 0.35; v.x *= 0.94; } if (v.y < -0.05) { v.x *= 0.86; } } });
    const at = (a: number, y: number, rad: number): [number, number, number] => [Math.sin(a) * rad * kh, hc + (y > 0.03 ? 0.03 + (y - 0.03) * 0.87 : y), Math.cos(a) * rad * kh - 0.005];
    // Flequillo: mechones finos que nacen en la coronilla y despejan los ojos
    for (const [a, y0, end, sway, w, c] of [[-1.16, 0.1, -0.03, -0.004, 0.02, 0], [-0.86, 0.118, 0.012, -0.03, 0.025, 0], [-0.58, 0.13, 0.028, -0.034, 0.024, 1], [-0.3, 0.136, 0.034, -0.026, 0.024, 0], [-0.06, 0.138, 0.024, -0.016, 0.022, 1], [0.14, 0.138, 0.04, 0.024, 0.024, 0], [0.4, 0.134, 0.03, 0.036, 0.026, 1], [0.7, 0.124, 0.012, 0.034, 0.026, 0], [0.95, 0.11, 0.004, 0.028, 0.025, 0], [1.18, 0.095, -0.04, 0.004, 0.02, 0]] as const) {
      if ((look.hat?.kind === 'guard' || look.hat?.kind === 'panuelo') && Math.abs(a) < 0.9) continue;
      const tip = at(a, 0, 0.142); b.strand(at(a * 0.62, y0, 0.05), at(a * 0.95, 0.09 + (y0 - 0.1) * 0.6, 0.158), [tip[0] + sway * k, hc + end * k, tip[2] * (end < -0.03 ? 0.97 : 1.02)], [0.02, w, 0.0012], c ? look.hairLight : look.hair, H, { flat: 0.42, seg: 7, steps: 9 });
    }
    // Patillas
    for (const s of [1, -1]) b.strand(at(s * 1.45, 0.06, 0.135), at(s * 1.42, -0.02, 0.158), at(s * 1.42, -0.062, 0.131), [0.02, 0.018, 0.0015], look.hair, H, { flat: 0.55 });
    if (look.hairStyle === 'spiky' || look.hairStyle === 'messy') for (const [a, y, up, out, th] of [
      [2.1, 0.02, -0.05, 0.25, 0.045], [2.6, 0.0, -0.075, 0.27, 0.05], [3.14, -0.01, -0.09, 0.27, 0.05], [3.7, 0.0, -0.075, 0.27, 0.05], [4.2, 0.02, -0.05, 0.25, 0.045],
      [2.2, 0.08, 0.05, 0.265, 0.045], [2.8, 0.08, 0.055, 0.29, 0.05], [3.5, 0.08, 0.055, 0.29, 0.05], [4.1, 0.08, 0.05, 0.265, 0.045],
      [1.8, 0.06, 0.0, 0.225, 0.04], [4.48, 0.06, 0.0, 0.225, 0.04], [2.5, 0.115, 0.185, 0.25, 0.05], [3.8, 0.115, 0.185, 0.25, 0.05], [3.14, 0.12, 0.22, 0.2, 0.05], [1.2, 0.12, 0.17, 0.17, 0.035], [-1.2, 0.12, 0.17, 0.17, 0.035],
    ] as const) b.strand(at(a, y, 0.085), at(a, y + (up - y) * 0.35 + 0.025, 0.19 * (out > 0.18 ? 1 : 0.75)), at(a, up, out), [th, th * 0.62, 0.0015], look.hair, H, { flat: 0.6, steps: 8 });
    // Nuca corta, melena o moño
    if (look.hairStyle === 'tail') { b.add(new THREE.TorusGeometry(0.034, 0.014, 6, 14), look.trim, H, { at: [0, hc + 0.075, -0.16], rot: [0.5, 0, 0] }); for (const [x, l, w, c] of [[0, -0.52, 0.05, 0], [0.028, -0.44, 0.042, 1], [-0.03, -0.46, 0.042, 0], [0.012, -0.36, 0.036, 1]] as const) b.strand([x * 0.6, hc + 0.08, -0.15], [x * 1.6, hc + 0.02, -0.33], [x * 2.4, hc + l, -0.23], [0.026, w, 0.003], c ? look.hairLight : look.hair, (t) => (t < 0.4 ? H : [[B.head, Math.max(0.2, 1.2 - t)], [B.chest, Math.min(0.8, t - 0.2)]]), { flat: 0.7, steps: 10 }); }
    if (look.hairStyle === 'short' || look.hairStyle === 'bun' || look.hairStyle === 'tail') for (let i = 0; i < 7; i++) { const a = 1.7 + i * 0.48; b.strand(at(a, 0.04, 0.12), at(a, -0.04, 0.165), at(a, -0.115, 0.135), [0.04, 0.036, 0.004], look.hair, H, { flat: 0.6 }); }
    if (look.hairStyle === 'bun') b.add(new THREE.SphereGeometry(0.075, 14, 10), look.hair, H, { at: [0, hc + 0.13, -0.11] }).add(new THREE.TorusGeometry(0.052, 0.014, 6, 14), look.trim, H, { at: [0, hc + 0.095, -0.085], rot: [0.9, 0, 0] });
    if (look.hairStyle === 'long') {
      const back = (t: number): Weight => (t < 0.35 ? H : [[B.head, Math.max(0, 0.75 - t)], [B.chest, 0.25 + t]]);
      for (let i = 0; i < 11; i++) { const a = 1.5 + i * 0.328, side = Math.abs(i - 5) / 5; b.strand(at(a, 0.06, 0.11), at(a, -0.16, 0.2 - side * 0.02), [Math.sin(a) * (0.13 + side * 0.03), hc - 0.5 + side * 0.13 + (i % 2) * 0.04, Math.cos(a) * 0.12 - 0.07], [0.046, 0.05, 0.004], i % 3 === 1 ? look.hairLight : look.hair, back, { flat: 0.55, steps: 9 }); }
      for (const s of [1, -1]) b.strand(at(s * 1.35, 0.05, 0.135), at(s * 1.2, -0.12, 0.17), [s * 0.115, hc - 0.36, 0.085], [0.026, 0.03, 0.003], look.hair, (t) => (t < 0.5 ? H : [[B.head, 0.5], [B.chest, 0.5]]), { flat: 0.5, steps: 8 });
    }
  } else {
    // Capucha con sombra dentro
    const c = look.hood ?? look.torso;
    b.add(new THREE.SphereGeometry(0.18, 22, 16), c, H, { at: [0, hc + 0.012, -0.015], scale: [k * 0.98, k * 1.05, k], deform: (v) => { if (v.z > 0.06) { const t = Math.hypot(v.x * 1.15, v.y) / 0.18; if (t < 0.86) v.z = -0.02; } if (v.y > 0.1) v.z -= (v.y - 0.1) * 0.8; } });
    b.strand([0, hc + 0.15, -0.05], [0, hc + 0.23, -0.14], [0, hc + 0.13, -0.27], [0.09, 0.06, 0.004], c, H);
    b.tube([{ y: sY + 0.12, rx: 0.13, rz: 0.13, z: -0.01, w: mix(B.neck, B.head, 0.4) }, { y: sY + 0.03, rx: 0.2 * g, rz: 0.15, w: [[B.chest, 1]] }, { y: sY - 0.06, rx: 0.23 * g, rz: 0.17, w: [[B.chest, 1]] }], c, { capTop: false, capBottom: false, seg: 18 });
  }

  // --- Prendas ---
  if (look.hat?.kind === 'witch') {
    const hy = hc + 0.085; b.add(new THREE.CylinderGeometry(0.27, 0.285, 0.018, 28), look.hat.color, H, { at: [0, hy, -0.01], rot: [-0.13, 0, 0.04], deform: (v) => { v.y -= Math.cos(Math.atan2(v.x, v.z) * 2) * 0.022 * Math.hypot(v.x, v.z) / 0.28; } });
    b.strand([0, hy - 0.01, -0.012], [0.01, hy + 0.21, -0.03], [-0.05, hy + 0.37, -0.2], [0.152, 0.085, 0.006], look.hat.color, H, { seg: 16, steps: 10 });
    b.tube([{ y: hy + 0.045, rx: 0.146, rz: 0.146, z: -0.016, w: H }, { y: hy + 0.008, rx: 0.156, rz: 0.156, z: -0.013, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 18 }); b.add(new THREE.OctahedronGeometry(0.03), look.hat.band, H, { at: [0, hy + 0.05, 0.145] });
  } else if (look.hat?.kind === 'paja') {
    // De paja: ala ancha y algo caída, copa baja y cinta
    const hy = hc + 0.092; b.add(new THREE.CylinderGeometry(0.29, 0.315, 0.016, 30, 3), look.hat.color, H, { at: [0, hy, -0.012], rot: [-0.09, 0, 0.03], deform: (v) => { const q = Math.hypot(v.x, v.z); v.y -= q * q * 0.5 + Math.cos(Math.atan2(v.x, v.z) * 5) * 0.006 * q / 0.3; } }); b.tube([{ y: hy + 0.115, rx: 0.1, rz: 0.1, z: -0.02, w: H }, { y: hy + 0.09, rx: 0.138, rz: 0.138, z: -0.018, w: H }, { y: hy - 0.012, rx: 0.152, rz: 0.152, z: -0.013, w: H }], look.hat.color, { capBottom: false, seg: 20 }); b.tube([{ y: hy + 0.04, rx: 0.151, rz: 0.151, z: -0.015, w: H }, { y: hy + 0.004, rx: 0.156, rz: 0.156, z: -0.013, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 20 });
  } else if (look.hat?.kind === 'tricornio') {
    // De tres picos: copa baja y el ala vuelta hacia arriba por tres lados, con su calavera delante
    const hy = hc + 0.082, R = 0.262, N = 60, rows = [[0.13, 0], [0.2, 0], [1, 0], [1, 1]], brim = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = []; for (const [f, up] of rows) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.max(0, Math.cos(a * 1.5)) ** 2, tip = 1 - Math.abs(Math.cos(a * 1.5)), q = f === 1 ? R * (0.72 + 0.42 * (1 - c)) : f * 1.12, fold = f === 1 ? c : 0; pos.push(Math.sin(a + Math.PI) * (q - up * 0.012 * (1 + fold * 2)), (f === 1 ? fold * 0.115 * (0.4 + up * 0.75) + 0.012 + tip * 0.012 : 0) + up * 0.014, Math.cos(a + Math.PI) * (q - up * 0.012 * (1 + fold * 2))); } for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, b0 = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b0, b0, c, d, a, b0, c, b0, d, c); } brim.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); brim.setIndex(idx); const flat = brim.toNonIndexed(); flat.computeVertexNormals(); b.add(flat, look.hat.color, H, { at: [0, hy - 0.012, -0.008], rot: [-0.06, 0, 0] });
    b.tube([{ y: hy + 0.105, rx: 0.085, rz: 0.088, z: -0.016, w: H }, { y: hy + 0.085, rx: 0.128, rz: 0.132, z: -0.014, w: H }, { y: hy - 0.02, rx: 0.15, rz: 0.153, z: -0.01, w: H }], look.hat.color, { capBottom: false, seg: 20 }); for (let i = 0; i < 66; i++) { const a = (i / 66) * Math.PI * 2, c = Math.max(0, Math.cos(a * 1.5)) ** 2, q = R * (0.7 + 0.42 * (1 - c)); b.add(new THREE.SphereGeometry(0.0095, 6, 4), look.hat.band, H, { at: [Math.sin(a + Math.PI) * q, hy + c * 0.132 + 0.004, Math.cos(a + Math.PI) * q - 0.008], scale: [1.7, 0.7, 1.7] }); }
    const S = [0, hy + 0.085, 0.176] as const; b.add(new THREE.SphereGeometry(0.036, 12, 9), '#e8e0c8', H, { at: [S[0], S[1], S[2]], scale: [1, 0.95, 0.5] }).add(new THREE.SphereGeometry(0.02, 8, 6), '#e8e0c8', H, { at: [S[0], S[1] - 0.032, S[2] + 0.002], scale: [1.1, 0.8, 0.5] }); for (const s of [1, -1]) { b.add(new THREE.SphereGeometry(0.0105, 7, 5), '#1a1c2a', H, { at: [s * 0.014, S[1] + 0.001, S[2] + 0.0165], scale: [1, 1.1, 0.5] }); b.add(new THREE.BoxGeometry(0.1, 0.012, 0.008), '#e8e0c8', H, { at: [0, S[1] - 0.05, S[2] - 0.002], rot: [0, 0, s * 0.5] }); }
  } else if (look.hat?.kind === 'copa') {
    // Sombrero de copa, algo ladeado, con un engranaje en la cinta
    const hy = hc + 0.088; b.add(new THREE.CylinderGeometry(0.236, 0.24, 0.016, 30, 1), look.hat.color, H, { at: [0, hy, -0.012], rot: [-0.08, 0, 0.05], deform: (v) => { v.y += Math.abs(v.x) ** 2 * 0.9; } }); b.tube([{ y: hy + 0.25, rx: 0.156, rz: 0.16, z: -0.032, w: H }, { y: hy + 0.246, rx: 0.164, rz: 0.168, z: -0.032, w: H }, { y: hy + 0.13, rx: 0.144, rz: 0.149, z: -0.024, w: H }, { y: hy - 0.004, rx: 0.151, rz: 0.156, z: -0.012, w: H }], look.hat.color, { capBottom: false, seg: 24 }); b.tube([{ y: hy + 0.052, rx: 0.1515, rz: 0.1565, z: -0.018, w: H }, { y: hy + 0.008, rx: 0.1545, rz: 0.1595, z: -0.013, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 24 });
    b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 16), '#e0b04a', H, { at: [-0.118, hy + 0.06, 0.092], rot: [Math.PI / 2, 0, 0.9] }).add(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 10), '#231c2a', H, { at: [-0.119, hy + 0.06, 0.093], rot: [Math.PI / 2, 0, 0.9] }); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, u = Math.cos(a) * 0.042; b.add(new THREE.BoxGeometry(0.014, 0.014, 0.014), '#e0b04a', H, { at: [-0.118 + u * 0.62, hy + 0.06 + Math.sin(a) * 0.042, 0.092 + u * 0.78], rot: [0, -0.9, a] }); }
  } else if (look.hat?.kind === 'gorra') {
    // Gorra de marinero: copa blanda, visera corta y ancla en la cinta
    const hy = hc + 0.098; b.add(new THREE.SphereGeometry(0.165, 20, 12), look.hat.color, H, { at: [0.008, hy + 0.045, -0.02], scale: [k, 0.42, k], rot: [-0.05, 0, -0.09] }); b.tube([{ y: hy + 0.035, rx: 0.143, rz: 0.147, z: -0.01, w: H }, { y: hy - 0.012, rx: 0.149, rz: 0.153, z: -0.008, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 20 }); b.add(new THREE.CylinderGeometry(0.155, 0.168, 0.014, 18, 1, false, -0.85, 1.7), look.hat.band, H, { at: [0, hy - 0.014, 0.018], rot: [0.24, 0, 0] }); b.add(new THREE.BoxGeometry(0.008, 0.034, 0.008), '#e8c860', H, { at: [0, hy + 0.012, 0.148] }).add(new THREE.TorusGeometry(0.013, 0.004, 5, 10, Math.PI), '#e8c860', H, { at: [0, hy + 0.006, 0.148], rot: [0, 0, Math.PI] });
  } else if (look.hat?.kind === 'panuelo') {
    // Pañuelo anudado en la nuca
    b.add(new THREE.SphereGeometry(0.158, 22, 14), look.hat.color, H, { at: [0, hc + 0.03, -0.01], scale: [k * 0.97, k * 0.94, k * 0.98], deform: (v) => { if (v.y < 0.02) v.y = 0.02 - (v.z < 0.02 ? -(v.y - 0.02) * 0.45 : 0); } }); b.tube([{ y: hc + 0.068, rx: 0.151, rz: 0.156, z: -0.01, w: H }, { y: hc + 0.044, rx: 0.155, rz: 0.16, z: -0.01, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 20 }); b.add(new THREE.SphereGeometry(0.026, 9, 7), look.hat.color, H, { at: [0.02, hc + 0.02, -0.17] }); for (const s of [1, -0.4]) b.strand([0.02, hc + 0.02, -0.17], [0.02 + s * 0.05, hc - 0.03, -0.21], [0.02 + s * 0.07, hc - 0.13, -0.19], [0.018, 0.03, 0.004], look.hat.color, H, { flat: 0.5, steps: 6 });
    if (crop) {
      // Lunares, flequillo de lado que asoma por debajo, aro de oro y la coleta con volumen
      for (const [q, y, z] of [[-0.09, 0.115, 0.115], [-0.03, 0.15, 0.09], [0.045, 0.13, 0.115], [0.1, 0.1, 0.1], [0.12, 0.11, 0.0], [-0.125, 0.1, 0.0], [0, 0.17, 0.0], [-0.07, 0.15, -0.05], [0.07, 0.15, -0.06]]) { const l = Math.hypot(q, y - 0.03, z + 0.01) || 1, R = 0.1475 * k; b.add(new THREE.SphereGeometry(0.0125, 9, 6), '#e8fff8', H, { at: [q / l * R, hc + 0.03 + (y - 0.03) / l * R * 0.98, -0.01 + z / l * R] }); }
      for (const [x0, x1, y1, w, c] of [[-0.02, -0.1, 0.016, 0.026, 0], [0.0, -0.062, 0.03, 0.026, 1], [0.02, 0.05, 0.036, 0.028, 0], [0.03, 0.098, 0.018, 0.027, 0], [0.015, 0.02, 0.046, 0.02, 1]] as const) b.strand([x0, hc + 0.075, 0.13], [(x0 + x1) / 2, hc + 0.078, 0.158], [x1, hc + y1, 0.138 - Math.abs(x1) * 0.25], [0.018, w, 0.0015], c ? look.hairLight : look.hair, H, { flat: 0.45, seg: 7, steps: 8 });
      b.add(new THREE.TorusGeometry(0.017, 0.0036, 6, 16), '#ffd65a', H, { at: [0.137 * k, hc - 0.062, 0.002], rot: [0, 0.5, 0] });
      for (const [x, y, l, w, c] of [[0.05, 0.0, -0.36, 0.06, 0], [-0.05, 0.0, -0.33, 0.06, 0], [0.0, 0.01, -0.45, 0.07, 0], [0.022, 0.03, -0.4, 0.03, 1], [-0.03, 0.03, -0.42, 0.028, 1]] as const) b.strand([x * 0.3, hc + 0.05 + y, -0.15], [x * 1.4, hc + 0.0 + y, -0.27 - (c ? 0.03 : 0)], [x * 1.1, hc + l, -0.17 - (c ? 0.035 : 0)], [0.03, w, 0.004], c ? look.hairLight : look.hair, (t) => (t < 0.4 ? H : [[B.head, Math.max(0.2, 1.2 - t)], [B.chest, Math.min(0.8, t - 0.2)]]), { flat: 0.75, steps: 10 });
    }
  } else if (look.hat?.kind === 'baker') {
    const hy = hc + 0.1; b.tube([{ y: hy + 0.075, rx: 0.14, rz: 0.14, z: -0.01, w: H }, { y: hy - 0.01, rx: 0.147, rz: 0.147, z: -0.01, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 18 });
    for (let i = 0; i < 6; i++) { const a = i * 1.047; b.add(new THREE.SphereGeometry(0.085, 10, 8), look.hat.color, H, { at: [Math.sin(a) * 0.085, hy + 0.12, Math.cos(a) * 0.085 - 0.012] }); } b.add(new THREE.SphereGeometry(0.11, 12, 9), look.hat.color, H, { at: [0, hy + 0.14, -0.012] });
  } else if (look.hat?.kind === 'guard') {
    b.add(new THREE.SphereGeometry(0.168, 20, 14), look.hat.color, H, { at: [0, hc + 0.048, -0.012], scale: [k * 0.97, k * 0.95, k * 0.98], deform: (v) => { if (v.y < 0.005) { v.y = 0.005 - (v.z < 0.04 ? (-v.y) * 0.62 : 0); } } }); b.add(new THREE.TorusGeometry(0.164 * k, 0.013, 6, 24), look.hat.band, H, { at: [0, hc + 0.052, -0.012], rot: [Math.PI / 2, 0, 0] });
    b.strand([0, hc + 0.18, 0.08], [0, hc + 0.3, -0.04], [0, hc + 0.12, -0.25], [0.02, 0.05, 0.01], look.hat.band, H, { flat: 0.5, steps: 8 });
  }
  if (look.goggles) { b.tube([{ y: hc + 0.122, rx: 0.138, rz: 0.142, z: -0.004, w: H }, { y: hc + 0.098, rx: 0.151, rz: 0.156, z: -0.004, w: H }], '#3a2a24', { capTop: false, capBottom: false, seg: 18 }); for (const s of [1, -1]) b.add(new THREE.CylinderGeometry(0.036, 0.041, 0.034, 18), look.goggles, H, { at: [s * 0.047, hc + 0.12, 0.137], rot: [Math.PI / 2 - 0.55, 0, 0] }).add(new THREE.CylinderGeometry(0.027, 0.027, 0.038, 16), '#9fe8ff', H, { at: [s * 0.047, hc + 0.122, 0.139], rot: [Math.PI / 2 - 0.55, 0, 0] }); }
  if (look.patch) { b.add(new THREE.SphereGeometry(0.027, 12, 9), look.patch, H, { at: [-0.047 * k, hc + 0.004, 0.117 * k], scale: [1.05, 0.95, 0.5], rot: [0, -0.35, 0] }); b.add(new THREE.TorusGeometry(0.143 * k, 0.0055, 5, 30), look.patch, H, { at: [0, hc + 0.03, -0.012], rot: [Math.PI / 2, 0.3, 0] }); }
  if (look.beard) { b.add(new THREE.SphereGeometry(0.1, 14, 10), look.beard, H, { at: [0, hc - 0.126, 0.05], scale: [1.02, 0.56, 0.96] }); for (const x of [-0.05, 0, 0.05]) b.strand([x, hc - 0.12, 0.1], [x * 1.1, hc - 0.2, 0.125], [x * 0.6, hc - 0.27, 0.1], [0.04, 0.036, 0.004], look.beard, H, { flat: 0.6 }); for (const s of [1, -1]) b.strand([0, hc - 0.058, 0.137], [s * 0.045, hc - 0.06, 0.14], [s * 0.082, hc - 0.09, 0.11], [0.013, 0.016, 0.002], look.beard, H); }
  if (look.overalls) b.tube([{ y: sY - 0.075, rx: 0.088 * g, rz: 0.012, z: 0.114, w: [[B.chest, 1]] }, { y: sY - 0.15, rx: 0.1 * g, rz: 0.013, z: 0.116, w: [[B.chest, 1]] }, { y: hipY + 0.15, rx: 0.106 * g, rz: 0.014, z: 0.098, w: mix(B.chest, B.spine, 0.7) }, { y: hipY + 0.05, rx: 0.124 * g, rz: 0.03, z: 0.088, w: mix(B.spine, B.hips, 0.7) }], look.pants, { seg: 18 });
  else if (look.apron) { b.tube([{ y: sY - 0.06, rx: 0.1, rz: 0.012, z: 0.112, w: [[B.chest, 1]] }, { y: hipY + 0.15, rx: 0.11, rz: 0.012, z: 0.105, w: mix(B.chest, B.spine, 0.7) }, { y: hipY + 0.05, rx: 0.13, rz: 0.014, z: 0.112, w: mix(B.spine, B.hips, 0.7) }, { y: hipY - 0.14, rx: 0.15, rz: 0.016, z: 0.158, w: [[B.hips, 0.6], [B.thighL, 0.2], [B.thighR, 0.2]] }, { y: hipY - 0.34, rx: 0.155, rz: 0.014, z: 0.17, w: [[B.hips, 0.4], [B.thighL, 0.3], [B.thighR, 0.3]] }], look.apron, { seg: 12 }); }
  if (dandy) {
    // Chaleco abotonado, camisa con pañuelo, solapas del frac y leontina
    b.tube([{ y: sY + 0.0, rx: 0.05 * g, rz: 0.012, z: 0.092, w: [[B.chest, 1]] }, { y: sY - 0.07, rx: 0.074 * g, rz: 0.014, z: 0.11, w: [[B.chest, 1]] }, { y: sY - 0.14, rx: 0.08 * g, rz: 0.015, z: 0.112, w: [[B.chest, 1]] }, { y: hipY + 0.17, rx: 0.084 * g, rz: 0.016, z: 0.094, w: mix(B.chest, B.spine, 0.7) }, { y: hipY + 0.08, rx: 0.092 * g, rz: 0.018, z: 0.096, w: mix(B.spine, B.hips, 0.6) }, { y: hipY + 0.02, rx: 0.06 * g, rz: 0.012, z: 0.108, w: [[B.hips, 1]] }], dandy.vest, { seg: 16 }); for (let i = 0; i < 4; i++) b.add(new THREE.SphereGeometry(0.009, 8, 6), '#f2d27a', i < 2 ? [[B.chest, 1]] : mix(B.chest, B.spine, 0.8), { at: [0, sY - 0.09 - i * 0.055, [0.1285, 0.129, 0.12, 0.114][i]], scale: [1, 1, 0.5] });
    b.tube([{ y: sY + 0.07, rx: 0.03, rz: 0.012, z: 0.07, w: [[B.chest, 1]] }, { y: sY + 0.02, rx: 0.042 * g, rz: 0.012, z: 0.091, w: [[B.chest, 1]] }, { y: sY - 0.045, rx: 0.012, rz: 0.01, z: 0.113, w: [[B.chest, 1]] }], '#f2f0ea', { seg: 12 }); b.add(new THREE.SphereGeometry(0.02, 10, 8), dandy.cravat, [[B.chest, 1]], { at: [0, sY + 0.052, 0.088], scale: [1.1, 0.9, 0.8] }); for (const s of [1, -1]) b.strand([0, sY + 0.05, 0.09], [s * 0.012, sY + 0.012, 0.108], [s * 0.02, sY - 0.035, 0.12], [0.012, 0.018, 0.016], dandy.cravat, [[B.chest, 1]], { flat: 0.35, seg: 6, steps: 6 });
    for (const s of [1, -1]) { b.strand([s * 0.056, sY + 0.082, 0.05], [s * 0.076, sY + 0.01, 0.1], [s * 0.07, sY - 0.13, 0.124], [0.018, 0.034, 0.008], dandy.lapel ?? '#5f4a70', chestSide(0.2)(s * 0.07), { flat: 0.35, seg: 6, steps: 9 }); b.strand([s * 0.05, sY + 0.1, -0.05], [s * 0.074, sY + 0.1, 0.01], [s * 0.052, sY + 0.08, 0.06], [0.014, 0.02, 0.012], dandy.lapel ?? '#5f4a70', mix(B.chest, B.neck, 0.3), { flat: 0.6, seg: 6, steps: 7 }); }
    b.strand([-0.05 * g, hipY + 0.165, 0.112], [0, hipY + 0.1, 0.128], [0.055 * g, hipY + 0.15, 0.112], [0.004, 0.004, 0.004], '#ffe9a8', mix(B.spine, B.hips, 0.4), { seg: 5, steps: 9 }); b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 14), '#f2d27a', mix(B.spine, B.hips, 0.4), { at: [-0.054 * g, hipY + 0.158, 0.113], rot: [Math.PI / 2, 0, 0] });
    // Dos faldones por detrás, hasta la corva
    for (const s of [1, -1]) { const T = s > 0 ? B.thighL : B.thighR; b.strand([s * 0.062 * g, hipY + 0.1, -0.082], [s * 0.085 * g, hipY - 0.12, -0.15], [s * 0.07 * g, hipY - 0.44, -0.135], [0.06, 0.078, 0.035], look.torso, (t) => [[B.hips, 1 - t * 0.75], [T, t * 0.75]], { flat: 0.26, seg: 8, steps: 12 }); b.strand([s * 0.06 * g, hipY + 0.09, -0.074], [s * 0.08 * g, hipY - 0.12, -0.134], [s * 0.066 * g, hipY - 0.42, -0.122], [0.054, 0.07, 0.03], dandy.tails, (t) => [[B.hips, 1 - t * 0.75], [T, t * 0.75]], { flat: 0.2, seg: 8, steps: 12 }); b.add(new THREE.SphereGeometry(0.011, 8, 6), '#f2d27a', [[B.hips, 1]], { at: [s * 0.045, hipY + 0.075, -0.106], scale: [1, 1, 0.5] }); }
    // Bigote de guías, patillas y monóculo con su cordón
    if (!dandy.bare) for (const s of [1, -1]) { b.strand([0, hc - 0.058, 0.139 * k], [s * 0.034, hc - 0.068, 0.142 * k], [s * 0.074, hc - 0.045, 0.118 * k], [0.012, 0.017, 0.003], look.hair, H, { flat: 0.7, seg: 7, steps: 9 }); b.strand([s * 0.118 * k, hc + 0.05, 0.045], [s * 0.128 * k, hc - 0.02, 0.05], [s * 0.112 * k, hc - 0.075, 0.062], [0.024, 0.026, 0.008], look.hair, H, { flat: 0.45, seg: 7, steps: 8 }); }
    if (!dandy.bare) b.add(new THREE.TorusGeometry(0.034, 0.0042, 7, 24), '#ffd86a', H, { at: [0.047 * k, hc + 0.002, 0.134 * k], rot: [0, 0.3, 0] }); if (!dandy.bare) b.strand([0.074 * k, hc - 0.018, 0.12], [0.1, hc - 0.12, 0.1], [0.07, sY - 0.03, 0.108], [0.0022, 0.0022, 0.0022], '#ffd86a', (t) => [[B.head, 1 - t], [B.chest, t]], { seg: 4, steps: 10 });
  }
  if (look.vest) for (const s of [1, -1]) b.tube([{ x: s * 0.085 * g, y: sY + 0.02, rx: 0.05 * g, rz: 0.095, w: chestSide(0.4) }, { x: s * 0.095 * g, y: sY - 0.1, rx: 0.068 * g, rz: 0.12, w: chestSide(0.25) }, { x: s * 0.078 * g, y: hipY + 0.11, rx: 0.055 * g, rz: 0.1, w: mix(B.spine, B.hips, 0.2) }], look.vest, { capTop: false, capBottom: false, seg: 12 });
  if (look.strap) for (let i = 0; i < 9; i++) { const t = i / 8, x = 0.12 - t * 0.22, y = sY + 0.03 - t * 0.36; b.add(new THREE.BoxGeometry(0.05, 0.055, 0.014), look.strap, [[t < 0.6 ? B.chest : B.spine, 1]], { at: [x * g, y, 0.096 + Math.sin(t * 3.1) * 0.026], rot: [0, 0, 0.55] }); if (i % 2 && i < 8) b.add(new THREE.CylinderGeometry(0.013, 0.015, 0.05, 7), ['#7aff8a', '#ff8ad0', '#7ad8ff', '#ffd76a'][i >> 1], [[t < 0.6 ? B.chest : B.spine, 1]], { at: [x * g, y + 0.005, 0.114 + Math.sin(t * 3.1) * 0.026] }); }
  if (look.robe) {
    const end = m.ankle * (1.6 - look.robe), top = hipY - 0.12, leg = (x: number, a: number, s: number): Weight => { const q = THREE.MathUtils.smoothstep(x, -0.055, 0.055); return [[B.hips, 1 - a], [B.thighL, a * (1 - s) * q], [B.thighR, a * (1 - s) * (1 - q)], [B.shinL, a * s * q], [B.shinR, a * s * (1 - q)]]; };
    const rows: Ring[] = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ y: top + (end - top) * t, rx: (0.188 + 0.085 * t) * g, rz: 0.15 + 0.09 * t, w: (x: number) => leg(x, 0.74 + 0.22 * Math.min(1, t * 2), THREE.MathUtils.smoothstep(t, 0.4, 0.9)) }));
    b.tube(rows, look.torso, { capTop: false, capBottom: false, seg: 24 }); const l = rows[4]; b.tube([{ ...l, y: end + 0.035, rx: l.rx * 1.005, rz: l.rz * 1.005 }, { ...l, y: end - 0.005, rx: l.rx * 1.03, rz: l.rz * 1.03 }], look.trim, { capTop: false, capBottom: false, seg: 24 });
  }

  if (beast) {
    // Cuello en pico, y una franja naranja que cruza la cintura
    const v = new THREE.Shape(); v.moveTo(-0.062, 0.05); v.quadraticCurveTo(-0.03, -0.03, 0, -0.105); v.quadraticCurveTo(0.03, -0.03, 0.062, 0.05); v.closePath(); b.add(new THREE.ShapeGeometry(v, 8), look.skin, [[B.chest, 1]], { at: [0, sY + 0.012, 0.0], deform: (q) => { q.z = 0.104 + Math.max(0, -q.y) * 0.13 - q.x * q.x * 5 - Math.max(0, q.y) * 0.62; } });
    for (const s of [1, -1]) b.strand([s * 0.062, sY + 0.06, 0.066], [s * 0.032, sY - 0.018, 0.112], [0, sY - 0.095, 0.121], [0.0075, 0.0075, 0.0075], look.trim, [[B.chest, 1]], { seg: 6, steps: 8 });
    b.tube([{ y: hipY + 0.14, rx: 0.134 * g, rz: 0.108, w: mix(B.spine, B.hips, 0.2) }, { y: hipY + 0.115, rx: 0.141 * g, rz: 0.114, w: mix(B.spine, B.hips, 0.3) }, { y: hipY + 0.085, rx: 0.144 * g, rz: 0.117, w: mix(B.spine, B.hips, 0.5) }, { y: hipY + 0.062, rx: 0.146 * g, rz: 0.118, w: mix(B.spine, B.hips, 0.7) }], look.belt, { capTop: false, capBottom: false, seg: 22 });
  }
  if (soft && !beast && !crop) {
    // Pies blandos, gota en la barbilla y gotas que cuelgan de codos y dedos
    for (const s of [1, -1]) { const hx = s * f.hip, Fo = s > 0 ? B.footL : B.footR, FA = s > 0 ? B.foreL : B.foreR, x = s * f.shoulder, e = sY - m.upper; b.add(new THREE.SphereGeometry(1, 16, 11), look.boots, [[Fo, 1]], { at: [hx, 0.042, 0.05], scale: [0.078 * g, 0.05, 0.125], deform: (v) => { if (v.y < -0.5) v.y = -0.86; } }); b.strand([x, e - 0.02, -0.03], [x, e - 0.07, -0.05], [x, e - 0.12, -0.045], [0.026, 0.02, 0.008], look.skin, [[FA, 1]], { seg: 8, steps: 5 }); }
    b.strand([0, hc - 0.108, 0.085], [0.002, hc - 0.128, 0.09], [0.002, hc - 0.15, 0.088], [0.017, 0.015, 0.011], look.skin, [[B.head, 1]], { seg: 9, steps: 5 });
    if (look.overalls) for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const t = i / 5; b.add(new THREE.BoxGeometry(0.032, 0.06, 0.014), look.pants, [[B.chest, 1]], { at: [s * (0.075 - t * 0.012) * g, sY - 0.07 + t * 0.115, 0.118 - t * t * 0.05], rot: [-0.35 * t, 0, 0] }); } b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 8), '#e8c860', [[B.chest, 1]], { at: [s * 0.075 * g, sY - 0.075, 0.128], rot: [Math.PI / 2, 0, 0] }); }
    if (look.overalls) for (const [x, y, z, c, q] of [[-0.05, -0.13, 0.128, '#ffd23a', 0.02], [0.045, -0.17, 0.13, '#4ad0ff', 0.016], [0.0, -0.22, 0.128, '#7aff8a', 0.018], [0.07, -0.25, 0.122, '#ff5a7a', 0.014], [-0.08, -0.27, 0.118, '#c08bff', 0.015]] as const) b.add(new THREE.SphereGeometry(q, 8, 6), c, [[B.chest, 1]], { at: [x * g, sY + y, z], scale: [1.2, 1, 0.35] });
    if (look.tee) {
      // Rayo en el pecho y, en el chaleco, la huella rosa de la mano de ella
      const z = new THREE.Shape(); [[0.018, 0.062], [-0.03, -0.004], [-0.004, -0.004], [-0.02, -0.066], [0.034, 0.014], [0.006, 0.014], [0.034, 0.062]].forEach(([x, y], i) => z[i ? 'lineTo' : 'moveTo'](x, y)); z.closePath(); b.add(new THREE.ExtrudeGeometry(z, { depth: 0.006, bevelEnabled: false }), '#3a3044', [[B.chest, 1]], { at: [0, sY - 0.115, 0.1125] });
      const hp = [-0.1 * g, sY - 0.12, 0.112]; b.add(new THREE.SphereGeometry(0.02, 10, 8), '#ff8ac0', [[B.chest, 1]], { at: [hp[0], hp[1], hp[2]], scale: [1, 1.05, 0.4], rot: [0, -0.5, 0] }); for (let i = 0; i < 4; i++) { const a = -0.62 + i * 0.4; b.add(new THREE.SphereGeometry(0.0085, 7, 6), '#ff8ac0', [[B.chest, 1]], { at: [hp[0] + Math.sin(a) * 0.031, hp[1] + Math.cos(a) * 0.031, hp[2] - 0.001], scale: [1, 1.4, 0.5] }); }
      // Melena hasta la nuca y el pelo de punta que nunca se deja peinar
      for (let i = 0; i < 9; i++) { const a = 1.65 + i * 0.373; b.strand([Math.sin(a) * 0.11 * k, hc + 0.03, Math.cos(a) * 0.11 * k], [Math.sin(a) * 0.175 * k, hc - 0.06, Math.cos(a) * 0.17 * k], [Math.sin(a) * 0.14 * k, hc - 0.2 - (i % 2) * 0.03, Math.cos(a) * 0.135 * k], [0.04, 0.042, 0.003], i % 3 === 1 ? look.hairLight : look.hair, [[B.head, 1]], { flat: 0.55, steps: 8 }); } b.strand([0.01, hc + 0.13, 0.01], [0, hc + 0.25, 0.01], [0.05, hc + 0.27, 0.05], [0.017, 0.013, 0.002], look.hair, [[B.head, 1]], { seg: 7, steps: 7 });
    }
  }

  // --- Bufanda ---
  if (look.scarf) {
    b.tube([{ y: sY + 0.088, rx: 0.07, rz: 0.07, z: 0, w: mix(B.neck, B.chest, 0.3) }, { y: sY + 0.07, rx: 0.094, rz: 0.092, z: 0.003, w: mix(B.neck, B.chest, 0.5) }, { y: sY + 0.036, rx: 0.106, rz: 0.102, z: 0.004, w: mix(B.neck, B.chest, 0.8) }, { y: sY + 0.01, rx: 0.09, rz: 0.09, z: 0, w: [[B.chest, 1]] }], look.scarf, { capTop: false, capBottom: false, seg: 18 });
    for (const [n0, s] of [[B.scarfL1, 1], [B.scarfR1, -1]] as const) {
      const p = s > 0 ? r.scarfL1 : r.scarfR1;
      const rings: Ring[] = Array.from({ length: 10 }, (_, i) => { const t = i / 9, bi = Math.min(2, Math.floor(t * 3)), q = THREE.MathUtils.clamp(t * 3 - bi, 0, 1);
        return { x: p.x + s * 0.02 * t, y: p.y - t * SCARF_LEN * 3, z: p.z - 0.045 * t, rx: 0.026 + 0.02 * t, rz: 0.009, w: bi < 2 ? mix(n0 + bi, n0 + bi + 1, q * q * 0.5) : [[n0 + 2, 1]] }; });
      b.tube(rings, look.scarf, { seg: 8 });
    }
  }

  return b.build(); };
  const skinned = once('cuerpo ' + key, sculptBody), mat = toon({ vertexColors: true, patch: SKIN, key: 'piel' });
  const mesh = new THREE.SkinnedMesh(skinned, mat), out = new THREE.SkinnedMesh(skinned, outlineMaterial());
  const group = new THREE.Group(), tilt = new THREE.Group();
  group.add(tilt); tilt.add(rig.root);
  rig.root.add(mesh, out);
  mesh.bind(rig.skeleton, new THREE.Matrix4()); out.bind(rig.skeleton, new THREE.Matrix4());
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.frustumCulled = out.frustumCulled = false; out.userData.line = true;
  const materials = [mat];

  // --- Capa: lámina con dos cadenas de huesos ---
  if (look.cape) {
    const cg = once(`capa ${key}`, () => {
    const cols = 13, rows = 13, H4 = CAPE_LEN * 4, p: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1), v = j / (rows - 1), x = u * 2 - 1, half = 0.165 * g + 0.15 * v, curl = Math.max(0, 1 - v * 2.2);
      // Arriba abraza los hombros; abajo cae con pliegues.
      p.push(x * half, sY + 0.045 - v * H4 - Math.abs(x) ** 3 * 0.035 * curl + (j === rows - 1 ? (i % 2 ? 0.035 : 0) : 0), -0.108 - 0.035 * v + (1 - Math.cos(x * 1.25)) * 0.13 * curl + Math.cos(x * Math.PI * 3) * 0.018 * v);
      const t = v * 4, bi = Math.min(3, Math.floor(t)), q = THREE.MathUtils.smoothstep(t - bi, 0.3, 1) * 0.5, L = THREE.MathUtils.smoothstep(x, -0.6, 0.6), nx = Math.min(3, bi + 1);
      si.push(B.capeL1 + bi, B.capeL1 + nx, B.capeR1 + bi, B.capeR1 + nx); sw.push(L * (1 - q), L * q, (1 - L) * (1 - q), (1 - L) * q);
      if (i && j) { const a = (j - 1) * cols + i - 1, c = j * cols + i - 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); cg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    cg.setIndex(idx); cg.computeVertexNormals(); return cg; });
    for (const side of [THREE.FrontSide, THREE.BackSide]) {
      const cm = toon({ color: side === THREE.BackSide ? look.cape : look.capeIn ?? look.cape, side });
      const c = new THREE.SkinnedMesh(cg, cm); rig.root.add(c); c.bind(rig.skeleton, new THREE.Matrix4()); c.castShadow = side === THREE.FrontSide; c.frustumCulled = false; materials.push(cm);
    }
  }

  // --- Cara ---
  let face: HeadModel | null = null;
  if (look.hairStyle !== 'hood') { face = buildHead({ skin: look.skin, eyes: look.eyes, hair: look.hair, lashes: look.lashes }, look.face, k, lite); face.group.position.y = HEAD_C; rig.bones.head.add(face.group); materials.push(...face.materials); }
  else {
    // Dos ojos que brillan en la sombra de la capucha
    const em = new THREE.MeshBasicMaterial({ color: look.eyes });
    for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), em); e.scale.set(1.25, 0.8, 0.5); e.rotation.z = s * 0.3; e.position.set(s * 0.05, HEAD_C - 0.01, 0.134); rig.bones.head.add(e); }
  }
  return { group, tilt, rig, look, materials, blink(v) { face?.blink(v); }, expression(e) { face?.expression(e); } };
}

// --- Accesorios ---
export function buildSword(blade = '#9aa7c7', hilt = '#6b4f33', gold = '#c5a059'): { group: THREE.Group; glow: THREE.Mesh; length: number } {
  const g = new THREE.Group(), L = 1.02;
  const s = new THREE.Shape(); s.moveTo(-0.034, 0); s.lineTo(-0.038, L * 0.82); s.lineTo(0, L); s.lineTo(0.038, L * 0.82); s.lineTo(0.034, 0); s.closePath();
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 1 }); bg.translate(0, 0.1, -0.004);
  const add = (geo: THREE.BufferGeometry, color: string, rim = 0.4) => { const m = new THREE.Mesh(geo, toon({ color, rim })); m.castShadow = true; withOutline(m, 0.55); g.add(m); return m; };
  add(bg, blade, 0.9);
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.016, L * 0.66, 0.026), toon({ color: '#e8eeff', rim: 0.6 })); fuller.position.y = 0.1 + L * 0.36; g.add(fuller);
  const guard = add(new THREE.CapsuleGeometry(0.02, 0.19, 4, 10), gold); guard.rotation.z = Math.PI / 2; guard.position.y = 0.085;
  const gem = add(new THREE.OctahedronGeometry(0.03), '#c23a4a'); gem.position.set(0, 0.085, 0.01); gem.scale.z = 1.2;
  add(new THREE.CylinderGeometry(0.017, 0.02, 0.2, 10), hilt).position.y = -0.03;
  add(new THREE.SphereGeometry(0.028, 10, 8), gold).position.y = -0.14;
  const glow = new THREE.Mesh(bg.clone().scale(1.9, 1.04, 3), new THREE.MeshBasicMaterial({ color: '#9fc4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(glow);
  // La hoja sale del puño por +z de la mano, con el filo en el plano del brazo.
  g.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ');
  g.position.set(-0.012, -0.075, 0.02);
  const wrap = new THREE.Group(); wrap.add(g);
  return { group: wrap, glow, length: L + 0.1 };
}

export function buildShield(): THREE.Group {
  const g = new THREE.Group(), R = 0.42;
  // Cúpulas encajadas: cada anillo asoma justo por encima del anterior.
  const ring = (r: number, color: string, lift: number) => { const z = 0.085 * Math.sqrt(1 - (r / R) ** 2); const m = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon({ color, rim: 0.5 })); m.rotation.x = Math.PI / 2; m.scale.set(r, 0.085 - z + lift, r); m.position.z = z; m.castShadow = true; g.add(m); return m; };
  withOutline(ring(R, '#b8203a', 0), 1.2); ring(R * 0.8, '#f2f2f2', 0.006); ring(R * 0.6, '#b8203a', 0.012); ring(R * 0.42, '#2350a8', 0.018);
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.066 : 0.155; st[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } st.closePath();
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.02, bevelEnabled: false }), toon({ color: '#ffffff', rim: 0.6 })); star.position.z = 0.09; g.add(star);
  const back = new THREE.Mesh(new THREE.CircleGeometry(R, 36), toon({ color: '#5a4636', side: THREE.BackSide })); g.add(back);
  return g;
}
