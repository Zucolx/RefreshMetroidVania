// Cuerpo humanoide de estilo anime sobre el esqueleto común. Un aspecto (Look)
// son colores y piezas; la malla se construye por código, con pesos suaves.
import * as THREE from 'three';
import { MeshBuilder, type Ring, type Weight } from './geometry.ts';
import { B, buildRig, CAPE_LEN, SCARF_LEN, type Family, type Rig } from './skeleton.ts';
import { outlineMaterial, toon, withOutline } from './toon.ts';

export interface Look {
  family: Family;
  skin: string; hair: string; hairLight: string; eyes: string;
  torso: string; trim: string; belt: string; pants: string; boots: string; cuff: string; glove: string;
  cape?: string; capeIn?: string; scarf?: string; hood?: string;
  hairStyle: 'spiky' | 'hood' | 'short' | 'long' | 'bun' | 'messy';
  /** Prendas opcionales. `robe`: túnica hasta los pies (0…1). */
  hat?: { kind: 'witch' | 'baker' | 'guard'; color: string; band: string }; robe?: number; beard?: string; apron?: string; goggles?: string; vest?: string; strap?: string; old?: boolean; lashes?: boolean;
}

export interface HumanoidModel { group: THREE.Group; tilt: THREE.Group; rig: Rig; look: Look; materials: THREE.MeshToonMaterial[]; blink(v: number): void; expression(e: 'normal' | 'pain' | 'calm'): void }

const mix = (a: number, b: number, t: number): Weight => [[a, 1 - t], [b, t]];
const HEAD_C = 0.118;

function headDeform(v: THREE.Vector3): void {
  // Cráneo redondo, mejillas suaves y barbilla estrecha.
  const t = THREE.MathUtils.clamp(-v.y / 0.135, 0, 1);
  v.x *= 1 - 0.38 * t ** 2.1; v.z *= 1 - 0.18 * t * t;
  if (v.z > 0) v.z = v.z * 0.93 + 0.012 * t;
  v.y *= v.y < 0 ? 1.06 : 1;
}

function drawFace(c: CanvasRenderingContext2D, L: Look, blink: number, mood: 'normal' | 'pain' | 'calm'): void {
  const W = 512; c.clearRect(0, 0, W, W);
  const open = mood === 'pain' ? 0.12 : mood === 'calm' ? 0.05 : 1 - blink;
  for (const s of [-1, 1]) {
    c.save(); c.translate(256 + s * 92, 268); c.scale(s * 1.22, 1.22);
    if (open > 0.15) {
      c.save(); c.beginPath(); c.ellipse(0, 8, 46, 56 * open, 0.06, 0, 7); c.fillStyle = '#fffdf8'; c.fill(); c.clip();
      const g = c.createLinearGradient(0, -50, 0, 60); g.addColorStop(0, '#141a38'); g.addColorStop(0.5, L.eyes); g.addColorStop(1, '#bfe3ff');
      c.fillStyle = g; c.beginPath(); c.ellipse(-4, 8, 33, 50, 0, 0, 7); c.fill();
      c.fillStyle = '#0e1230'; c.beginPath(); c.ellipse(-4, 4, 14, 24, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(20,20,50,.25)'; c.fillRect(-60, -60, 120, 30);
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s > 0 ? -14 : 8, -18, 11, 14, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(s > 0 ? 10 : -14, 32, 6, 7, 0, 0, 7); c.fill();
      c.restore();
    }
    // Pestaña superior y ceja
    const y = 8 - 56 * open;
    c.strokeStyle = '#1b1830'; c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.moveTo(-44, y + 26 * open + 2); c.quadraticCurveTo(-4, y - 14 * open + (open < 0.2 ? 12 : 0), 48, y + 24 * open); c.lineTo(58, y + 16 * open - 2); c.stroke();
    c.strokeStyle = L.hair; c.lineWidth = 10; c.beginPath();
    if (mood === 'pain') { c.moveTo(-42, -54); c.lineTo(40, -76); } else { c.moveTo(-40, -70); c.quadraticCurveTo(4, -86, 48, -70); }
    c.stroke();
    if (L.lashes && open > 0.15) { c.strokeStyle = '#1b1830'; c.lineWidth = 7; c.beginPath(); c.moveTo(46, y + 22 * open); c.lineTo(66, y + 6); c.moveTo(38, y + 14 * open); c.lineTo(54, y - 8); c.stroke(); }
    if (L.old) { c.strokeStyle = 'rgba(140,80,60,.45)'; c.lineWidth = 5; c.beginPath(); c.moveTo(-30, 74); c.quadraticCurveTo(4, 86, 40, 70); c.moveTo(56, 20); c.lineTo(72, 12); c.moveTo(56, 32); c.lineTo(74, 34); c.stroke(); }
    c.restore();
  }
  c.strokeStyle = 'rgba(150,80,60,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(254, 338); c.lineTo(260, 346); c.stroke();
  c.strokeStyle = '#8a3b35'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath();
  if (mood === 'pain') { c.moveTo(234, 398); c.quadraticCurveTo(256, 380, 278, 398); } else { c.moveTo(234, 388); c.quadraticCurveTo(256, 400, 280, 386); }
  c.stroke();
  c.fillStyle = 'rgba(240,120,100,.22)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(256 + s * 116, 346, 30, 14, 0, 0, 7); c.fill(); }
}

export function buildHumanoid(look: Look): HumanoidModel {
  const f = look.family, rig = buildRig(f), r = rig.rest, g = f.girth, m = rig.m;
  const b = new MeshBuilder();
  const hipY = m.hipY, sY = m.shoulderY;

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
  b.tube(torso, look.torso, { capBottom: false, seg: 20 });
  // Ribete central y cuello
  b.tube([{ y: sY + 0.1, rx: 0.062, rz: 0.06, z: -0.004, w: [[B.neck, 1]] }, { y: sY + 0.055, rx: 0.078, rz: 0.072, z: -0.004, w: mix(B.chest, B.neck, 0.4) }], look.trim, { capTop: false, capBottom: false });
  b.tube([sY + 0.03, sY - 0.05, sY - 0.12, hipY + 0.2, hipY + 0.12].map((y, i) => ({ y, rx: 0.022, rz: 0.012, z: [0.076, 0.1, 0.117, 0.098, 0.088][i], w: (i < 3 ? [[B.chest, 1]] : mix(B.chest, B.spine, i === 3 ? 0.6 : 1)) as Weight })), look.trim, { seg: 8 });
  // Cinturón y faldón
  b.tube([{ y: hipY + 0.1, rx: 0.128 * g, rz: 0.1, w: mix(B.spine, B.hips, 0.4) }, { y: hipY + 0.05, rx: 0.138 * g, rz: 0.106, w: mix(B.spine, B.hips, 0.75) }], look.belt, { capTop: false, capBottom: false, seg: 20 });
  b.add(new THREE.BoxGeometry(0.055, 0.05, 0.02), look.trim, [[B.hips, 1]], { at: [0, hipY + 0.075, 0.108] });
  const skirt = (y: number, rx: number, rz: number, leg: number): Ring => ({ y, rx: rx * g, rz, w: (x, z) => [[B.hips, 1 - leg], [x > 0 ? B.thighL : B.thighR, leg * (z > -0.02 ? 1 : 0.7)]] });
  b.tube([skirt(hipY + 0.055, 0.136, 0.106, 0), skirt(hipY - 0.03, 0.168, 0.13, 0.3), skirt(hipY - 0.13, 0.192, 0.152, 0.65)], look.torso, { capTop: false, capBottom: false, seg: 20 });
  b.tube([skirt(hipY - 0.12, 0.1905, 0.151, 0.6), skirt(hipY - 0.145, 0.197, 0.156, 0.66)], look.trim, { capTop: false, capBottom: false, seg: 20 });
  // Pelvis
  b.tube([{ y: hipY + 0.06, rx: 0.115 * g, rz: 0.085, w: [[B.hips, 1]] }, { y: hipY - 0.04, rx: 0.12 * g, rz: 0.092, w: [[B.hips, 1]] }, { y: hipY - 0.09, rx: 0.1 * g, rz: 0.08, w: [[B.hips, 1]] }], look.pants, { capTop: false });

  // --- Extremidades ---
  for (const s of [1, -1]) {
    const L = s > 0, x = s * f.shoulder, A = L ? B.armL : B.armR, F = L ? B.foreL : B.foreR, H = L ? B.handL : B.handR, CL = L ? B.clavL : B.clavR;
    const e = sY - m.upper, w = e - m.fore;
    b.tube([
      { x: x - s * 0.026, y: sY + 0.036, rx: 0.026 * g, rz: 0.032, w: mix(A, CL, 0.4) }, { x: x - s * 0.014, y: sY + 0.024, rx: 0.046 * g, rz: 0.05, w: mix(A, CL, 0.25) }, { x: x - s * 0.003, y: sY - 0.005, rx: 0.057 * g, rz: 0.06, w: mix(A, CL, 0.1) },
      { x, y: sY - 0.06, rx: 0.056 * g, rz: 0.058, w: [[A, 1]] }, { x, y: sY - 0.14, rx: 0.052 * g, rz: 0.054, w: [[A, 1]] },
      { x, y: e + 0.035, rx: 0.045 * g, rz: 0.047, w: mix(A, F, 0.2) }, { x, y: e, rx: 0.044 * g, rz: 0.045, w: mix(A, F, 0.5) },
      { x, y: e - 0.035, rx: 0.044 * g, rz: 0.044, w: mix(A, F, 0.8) }, { x, y: e - 0.09, rx: 0.045 * g, rz: 0.045, w: [[F, 1]] },
    ], look.torso, { capBottom: false });
    b.tube([{ x, y: e - 0.075, rx: 0.054 * g, rz: 0.054, w: [[F, 1]] }, { x, y: e - 0.1, rx: 0.055 * g, rz: 0.055, w: [[F, 1]] }], look.trim);
    b.tube([{ x, y: e - 0.095, rx: 0.05 * g, rz: 0.05, w: [[F, 1]] }, { x, y: w + 0.02, rx: 0.038 * g, rz: 0.038, w: mix(F, H, 0.2) }], look.cuff);
    // Mano: palma, dedos juntos ligeramente cerrados y pulgar
    b.add(new THREE.SphereGeometry(1, 10, 8), look.glove, [[H, 1]], { at: [x, w - 0.035, 0.004], scale: [0.026, 0.048, 0.036] });
    b.strand([x, w - 0.055, 0.006], [x, w - 0.1, 0.012], [x - s * 0.028, w - 0.112, 0.02], [0.026, 0.024, 0.014], look.glove, [[H, 1]], { flat: 1 });
    b.strand([x, w - 0.02, 0.028], [x - s * 0.01, w - 0.045, 0.05], [x - s * 0.022, w - 0.07, 0.046], [0.013, 0.012, 0.008], look.glove, [[H, 1]]);

    const hx = s * f.hip, T = L ? B.thighL : B.thighR, S = L ? B.shinL : B.shinR, Fo = L ? B.footL : B.footR, To = L ? B.toeL : B.toeR;
    const top = r.thighL.y, k = r.shinL.y, an = m.ankle;
    b.tube([
      { x: hx * 0.8, y: top + 0.01, rx: 0.06 * g, rz: 0.075, w: mix(T, B.hips, 0.5) }, { x: hx, y: top - 0.08, rx: 0.076 * g, rz: 0.084, w: [[T, 1]] },
      { x: hx, y: top - 0.2, rx: 0.07 * g, rz: 0.075, w: [[T, 1]] }, { x: hx, y: k + 0.05, rx: 0.055 * g, rz: 0.058, w: mix(T, S, 0.15) },
      { x: hx, y: k, rx: 0.052 * g, rz: 0.056, z: 0.004, w: mix(T, S, 0.5) }, { x: hx, y: k - 0.05, rx: 0.05 * g, rz: 0.053, w: mix(T, S, 0.85) }, { x: hx, y: k - 0.12, rx: 0.052 * g, rz: 0.056, z: -0.006, w: [[S, 1]] },
    ], look.pants, { capBottom: false });
    b.tube([{ x: hx, y: k - 0.055, rx: 0.066 * g, rz: 0.068, w: [[S, 1]] }, { x: hx, y: k - 0.09, rx: 0.068 * g, rz: 0.07, w: [[S, 1]] }], look.trim);
    b.tube([
      { x: hx, y: k - 0.08, rx: 0.062 * g, rz: 0.064, w: [[S, 1]] }, { x: hx, y: k - 0.17, rx: 0.058 * g, rz: 0.062, z: -0.006, w: [[S, 1]] },
      { x: hx, y: an + 0.06, rx: 0.045 * g, rz: 0.048, w: mix(S, Fo, 0.1) }, { x: hx, y: an, rx: 0.046 * g, rz: 0.054, z: 0.004, w: mix(S, Fo, 0.6) }, { x: hx, y: 0.03, rx: 0.046 * g, rz: 0.06, z: 0, w: [[Fo, 1]] },
    ], look.boots, { capBottom: true });
    b.add(new THREE.SphereGeometry(1, 12, 9), look.boots, [[Fo, 1]], { at: [hx, 0.038, 0.055], scale: [0.05 * g, 0.038, 0.1], deform: (v) => { if (v.y < -0.55) v.y = -0.95; } });
    b.add(new THREE.SphereGeometry(1, 12, 9), look.boots, [[To, 1]], { at: [hx, 0.034, 0.115], scale: [0.048 * g, 0.034, 0.065], deform: (v) => { if (v.y < -0.55) v.y = -0.95; } });
  }

  // --- Cuello y cabeza ---
  const hc = r.head.y + HEAD_C, k = f.head;
  b.tube([{ y: r.head.y + 0.04, rx: 0.042, rz: 0.044, z: -0.004, w: mix(B.neck, B.head, 0.8) }, { y: sY + 0.05, rx: 0.046, rz: 0.047, z: -0.006, w: mix(B.neck, B.chest, 0.4) }], look.skin);
  b.add(new THREE.SphereGeometry(0.135, 28, 22), look.skin, [[B.head, 1]], { at: [0, hc, 0.006], scale: [k * 0.96, k, k], deform: headDeform });
  for (const s of [1, -1]) b.add(new THREE.SphereGeometry(1, 8, 6), look.skin, [[B.head, 1]], { at: [s * 0.124 * k, hc - 0.015, -0.005], scale: [0.014, 0.032, 0.022] });

  // --- Pelo ---
  const H: Weight = [[B.head, 1]];
  if (look.hairStyle !== 'hood') {
    b.add(new THREE.SphereGeometry(0.147, 22, 16), look.hair, H, { at: [0, hc + 0.012, -0.01], scale: [k, k * 1.02, k], deform: (v) => { if (v.z > 0.0 && v.y < 0.055) { v.z *= 0.35; v.x *= 0.94; } if (v.y < -0.05) { v.x *= 0.86; } } });
    const at = (a: number, y: number, rad: number): [number, number, number] => [Math.sin(a) * rad * k, hc + y, Math.cos(a) * rad * k - 0.006];
    // Flequillo: mechones que caen hacia los lados desde la raya
    for (const [a, len, sway] of [[-0.95, 0.12, -0.03], [-0.6, 0.105, -0.03], [-0.28, 0.095, -0.028], [0.02, 0.085, 0.024], [0.3, 0.1, 0.034], [0.62, 0.11, 0.03], [0.97, 0.125, 0.03]] as const) {
      b.strand(at(a * 0.75, 0.118, 0.105), at(a * 0.95, 0.098, 0.165), [at(a, 0, 0.146)[0] + sway, hc + 0.095 - len, at(a, 0, 0.146)[2]], [0.02, 0.03, 0.002], a > -0.2 && a < 0.4 ? look.hairLight : look.hair, H, { flat: 0.5, seg: 6 });
    }
    // Patillas
    for (const s of [1, -1]) b.strand(at(s * 1.45, 0.06, 0.135), at(s * 1.42, -0.02, 0.158), at(s * 1.25, -0.125, 0.132), [0.024, 0.026, 0.002], look.hair, H, { flat: 0.55 });
    if (look.hairStyle === 'spiky' || look.hairStyle === 'messy') for (const [a, y, up, out, th] of [
      [2.1, 0.02, -0.05, 0.25, 0.045], [2.6, 0.0, -0.075, 0.27, 0.05], [3.14, -0.01, -0.09, 0.27, 0.05], [3.7, 0.0, -0.075, 0.27, 0.05], [4.2, 0.02, -0.05, 0.25, 0.045],
      [2.2, 0.08, 0.05, 0.265, 0.045], [2.8, 0.08, 0.055, 0.29, 0.05], [3.5, 0.08, 0.055, 0.29, 0.05], [4.1, 0.08, 0.05, 0.265, 0.045],
      [1.6, 0.1, 0.1, 0.215, 0.04], [4.7, 0.1, 0.1, 0.215, 0.04], [2.5, 0.115, 0.185, 0.25, 0.05], [3.8, 0.115, 0.185, 0.25, 0.05], [3.14, 0.12, 0.22, 0.2, 0.05], [1.2, 0.12, 0.17, 0.17, 0.035], [-1.2, 0.12, 0.17, 0.17, 0.035],
    ] as const) b.strand(at(a, y, 0.085), at(a, y + (up - y) * 0.35 + 0.025, 0.19 * (out > 0.18 ? 1 : 0.75)), at(a, up, out), [th, th * 0.62, 0.0015], look.hair, H, { flat: 0.6, steps: 8 });
    // Nuca corta, melena o moño
    if (look.hairStyle === 'short' || look.hairStyle === 'bun') for (let i = 0; i < 7; i++) { const a = 1.7 + i * 0.48; b.strand(at(a, 0.04, 0.12), at(a, -0.04, 0.165), at(a, -0.115, 0.135), [0.04, 0.036, 0.004], look.hair, H, { flat: 0.6 }); }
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
  } else if (look.hat?.kind === 'baker') {
    const hy = hc + 0.1; b.tube([{ y: hy + 0.075, rx: 0.14, rz: 0.14, z: -0.01, w: H }, { y: hy - 0.01, rx: 0.147, rz: 0.147, z: -0.01, w: H }], look.hat.band, { capTop: false, capBottom: false, seg: 18 });
    for (let i = 0; i < 6; i++) { const a = i * 1.047; b.add(new THREE.SphereGeometry(0.085, 10, 8), look.hat.color, H, { at: [Math.sin(a) * 0.085, hy + 0.12, Math.cos(a) * 0.085 - 0.012] }); } b.add(new THREE.SphereGeometry(0.11, 12, 9), look.hat.color, H, { at: [0, hy + 0.14, -0.012] });
  } else if (look.hat?.kind === 'guard') {
    b.add(new THREE.SphereGeometry(0.168, 20, 14), look.hat.color, H, { at: [0, hc + 0.03, -0.012], scale: [k, k, k], deform: (v) => { if (v.y < -0.01) { v.y = -0.01 - (v.z < 0.04 ? (-v.y) * 0.6 : 0); } } }); b.add(new THREE.TorusGeometry(0.168, 0.016, 6, 24), look.hat.band, H, { at: [0, hc + 0.025, -0.012], rot: [Math.PI / 2, 0, 0] });
    b.strand([0, hc + 0.18, 0.08], [0, hc + 0.3, -0.04], [0, hc + 0.12, -0.25], [0.02, 0.05, 0.01], look.hat.band, H, { flat: 0.5, steps: 8 });
  }
  if (look.goggles) { b.tube([{ y: hc + 0.098, rx: 0.151, rz: 0.15, z: -0.004, w: H }, { y: hc + 0.07, rx: 0.156, rz: 0.156, z: -0.004, w: H }], '#3a2a24', { capTop: false, capBottom: false, seg: 18 }); for (const s of [1, -1]) b.add(new THREE.CylinderGeometry(0.044, 0.047, 0.032, 14), look.goggles, H, { at: [s * 0.055, hc + 0.092, 0.15], rot: [Math.PI / 2 - 0.35, 0, 0] }).add(new THREE.CylinderGeometry(0.033, 0.033, 0.036, 12), '#9fe8ff', H, { at: [s * 0.055, hc + 0.094, 0.153], rot: [Math.PI / 2 - 0.35, 0, 0] }); }
  if (look.beard) { b.add(new THREE.SphereGeometry(0.1, 14, 10), look.beard, H, { at: [0, hc - 0.115, 0.055], scale: [0.95, 0.75, 0.7] }); for (const x of [-0.05, 0, 0.05]) b.strand([x, hc - 0.12, 0.1], [x * 1.1, hc - 0.2, 0.125], [x * 0.6, hc - 0.27, 0.1], [0.04, 0.036, 0.004], look.beard, H, { flat: 0.6 }); for (const s of [1, -1]) b.strand([0, hc - 0.058, 0.137], [s * 0.045, hc - 0.06, 0.14], [s * 0.082, hc - 0.09, 0.11], [0.013, 0.016, 0.002], look.beard, H); }
  if (look.apron) { b.tube([{ y: sY - 0.06, rx: 0.1, rz: 0.012, z: 0.112, w: [[B.chest, 1]] }, { y: hipY + 0.15, rx: 0.11, rz: 0.012, z: 0.105, w: mix(B.chest, B.spine, 0.7) }, { y: hipY + 0.05, rx: 0.13, rz: 0.014, z: 0.112, w: mix(B.spine, B.hips, 0.7) }, { y: hipY - 0.14, rx: 0.15, rz: 0.016, z: 0.158, w: [[B.hips, 0.6], [B.thighL, 0.2], [B.thighR, 0.2]] }, { y: hipY - 0.34, rx: 0.155, rz: 0.014, z: 0.17, w: [[B.hips, 0.4], [B.thighL, 0.3], [B.thighR, 0.3]] }], look.apron, { seg: 12 }); }
  if (look.vest) for (const s of [1, -1]) b.tube([{ x: s * 0.085 * g, y: sY + 0.02, rx: 0.05 * g, rz: 0.095, w: chestSide(0.4) }, { x: s * 0.095 * g, y: sY - 0.1, rx: 0.068 * g, rz: 0.12, w: chestSide(0.25) }, { x: s * 0.078 * g, y: hipY + 0.11, rx: 0.055 * g, rz: 0.1, w: mix(B.spine, B.hips, 0.2) }], look.vest, { capTop: false, capBottom: false, seg: 12 });
  if (look.strap) for (let i = 0; i < 9; i++) { const t = i / 8, x = 0.12 - t * 0.22, y = sY + 0.03 - t * 0.36; b.add(new THREE.BoxGeometry(0.05, 0.055, 0.014), look.strap, [[t < 0.6 ? B.chest : B.spine, 1]], { at: [x * g, y, 0.096 + Math.sin(t * 3.1) * 0.026], rot: [0, 0, 0.55] }); if (i % 2 && i < 8) b.add(new THREE.CylinderGeometry(0.013, 0.015, 0.05, 7), ['#7aff8a', '#ff8ad0', '#7ad8ff', '#ffd76a'][i >> 1], [[t < 0.6 ? B.chest : B.spine, 1]], { at: [x * g, y + 0.005, 0.114 + Math.sin(t * 3.1) * 0.026] }); }
  if (look.robe) {
    const end = m.ankle * (1.6 - look.robe), top = hipY - 0.12, leg = (x: number, a: number, s: number): Weight => { const q = THREE.MathUtils.smoothstep(x, -0.09, 0.09); return [[B.hips, 1 - a], [B.thighL, a * (1 - s) * q], [B.thighR, a * (1 - s) * (1 - q)], [B.shinL, a * s * q], [B.shinR, a * s * (1 - q)]]; };
    const rows: Ring[] = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ y: top + (end - top) * t, rx: (0.188 + 0.085 * t) * g, rz: 0.15 + 0.09 * t, w: (x: number) => leg(x, 0.45 + 0.35 * t, THREE.MathUtils.smoothstep(t, 0.4, 0.9)) }));
    b.tube(rows, look.torso, { capTop: false, capBottom: false, seg: 24 }); const l = rows[4]; b.tube([{ ...l, y: end + 0.035, rx: l.rx * 1.005, rz: l.rz * 1.005 }, { ...l, y: end - 0.005, rx: l.rx * 1.03, rz: l.rz * 1.03 }], look.trim, { capTop: false, capBottom: false, seg: 24 });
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

  const skinned = b.build(), mat = toon({ vertexColors: true });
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
    cg.setIndex(idx); cg.computeVertexNormals();
    for (const side of [THREE.FrontSide, THREE.BackSide]) {
      const cm = toon({ color: side === THREE.BackSide ? look.cape : look.capeIn ?? look.cape, side });
      const c = new THREE.SkinnedMesh(cg, cm); rig.root.add(c); c.bind(rig.skeleton, new THREE.Matrix4()); c.castShadow = side === THREE.FrontSide; c.frustumCulled = false; materials.push(cm);
    }
  }

  // --- Cara ---
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!, tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  let blink = 0, mood: 'normal' | 'pain' | 'calm' = 'normal';
  const redraw = () => { drawFace(ctx, look, blink, mood); tex.needsUpdate = true; };
  if (look.hairStyle !== 'hood') {
    redraw();
    const fg = new THREE.SphereGeometry(0.1362, 24, 20, Math.PI * 0.17, Math.PI * 0.66, Math.PI * 0.26, Math.PI * 0.56), fp = fg.getAttribute('position'), uv = fg.getAttribute('uv'), v = new THREE.Vector3();
    for (let i = 0; i < fp.count; i++) { v.fromBufferAttribute(fp, i); uv.setXY(i, 0.5 + v.x / 0.235, 0.5 + (v.y + 0.022) / 0.235); headDeform(v); v.x *= k * 0.96; v.y *= k; v.z *= k; fp.setXYZ(i, v.x, v.y, v.z); }
    const face = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    face.position.set(0, HEAD_C, 0.0075); rig.bones.head.add(face);
  } else {
    // Dos ojos que brillan en la sombra de la capucha
    const em = new THREE.MeshBasicMaterial({ color: look.eyes });
    for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), em); e.scale.set(1, 1.5, 0.5); e.position.set(s * 0.05, HEAD_C - 0.01, 0.134); rig.bones.head.add(e); }
  }
  return { group, tilt, rig, look, materials, blink(v) { if (v !== blink) { blink = v; redraw(); } }, expression(e) { if (e !== mood) { mood = e; redraw(); } } };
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
