// Cabezas modeladas: cráneo, cuencas, puente de la nariz, pómulos, labios y
// mandíbula son relieve de la malla; ojos, párpados, cejas y boca, piezas con
// volumen. No hay ninguna cara pintada encima.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, withOutline } from './toon.ts';

export type Mood = 'normal' | 'pain' | 'calm' | 'fierce';
/** Rasgos de cada cual. 1 es la medida normal. */
export interface Face {
  jaw?: number; chin?: number; long?: number; cheek?: number; nose?: number; noseW?: number; lips?: number;
  eye?: { w?: number; h?: number; tilt?: number; gap?: number };
  brow?: { thick?: number; tilt?: number; arch?: number; color?: string };
  mouth?: { w?: number; curve?: number; smirk?: number };
  marks?: ('pecas' | 'cicatriz' | 'barba' | 'arrugas' | 'colorete')[];
}
interface Colors { skin: string; eyes: string; hair: string; lashes?: boolean }
type XY = [number, number];

const G = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
/** Curva suave que pasa por los puntos dados [y, valor] (de arriba abajo). */
const curve = (keys: XY[]) => (y: number): number => {
  if (y >= keys[0][0]) return keys[0][1]; const n = keys.length; if (y <= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (keys[i + 1][0] > y) i++; const [y0, a] = keys[i], [y1, b] = keys[i + 1], h = y1 - y0, t = (y - y0) / h, m = (k: number) => k <= 0 || k >= n - 1 ? (keys[Math.min(n - 1, k + 1)][1] - keys[Math.max(0, k - 1)][1]) / (keys[Math.min(n - 1, k + 1)][0] - keys[Math.max(0, k - 1)][0]) : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]);
  const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * m(i + 1);
};

/** Relieve de una cabeza: medias anchuras, frente y nuca por altura, y los detalles de la cara. */
function sculpt(f: Face) {
  const j = f.jaw ?? 1, chin = f.chin ?? 1, ch = f.cheek ?? 1, N = f.nose ?? 1, nw = f.noseW ?? 1, lips = f.lips ?? 0.5, eg = 0.0465 * (f.eye?.gap ?? 1);
  const W = curve([[0.137, 0], [0.13, 0.04], [0.105, 0.083], [0.065, 0.111], [0.03, 0.118], [0, 0.1165], [-0.03, 0.112 * (0.5 + 0.5 * j)], [-0.06, 0.1 * j], [-0.088, 0.085 * j], [-0.112, 0.063 * j], [-0.13, 0.04 * j], [-0.143, 0.016 * j], [-0.147, 0]]);
  const F = curve([[0.137, 0], [0.13, 0.042], [0.105, 0.083], [0.065, 0.107], [0.03, 0.115], [0, 0.1125], [-0.03, 0.112], [-0.06, 0.111], [-0.088, 0.108], [-0.112, 0.103], [-0.13, 0.095], [-0.143, 0.074], [-0.147, 0.05]]);
  const K = curve([[0.137, 0], [0.13, -0.05], [0.105, -0.097], [0.065, -0.126], [0.03, -0.133], [0, -0.13], [-0.03, -0.117], [-0.06, -0.094], [-0.088, -0.06], [-0.112, -0.022], [-0.13, 0.012], [-0.143, 0.04], [-0.147, 0.05]]);
  // Frente plana arriba, óvalo en los pómulos y cuña en la mandíbula.
  const E = curve([[0.137, 2], [0.06, 2.25], [0, 2.35], [-0.04, 2.2], [-0.08, 1.95], [-0.12, 1.8], [-0.147, 1.8]]);
  /** Lo que sobresale o se hunde en (x, y) de la cara. */
  const relief = (x: number, y: number): number => {
    const a = Math.abs(x); let z = 0;
    z -= 0.0125 * G(a, y, eg, -0.001, 0.03, 0.0165); z -= 0.005 * G(a, y, 0.02, 0.006, 0.01, 0.013);            // cuencas y lagrimal
    z += 0.0062 * G(a, y, eg - 0.004, 0.0275, 0.032, 0.0085); z += 0.003 * G(x, y, 0, 0.03, 0.02, 0.011);          // arco de las cejas
    // Nariz: puente recto que gana altura hasta una punta afilada
    const t = THREE.MathUtils.clamp((0.022 - y) / (0.022 + 0.0425), 0, 1), under = y < -0.0425 ? THREE.MathUtils.smoothstep(y, -0.0545, -0.0425) : 1, top = THREE.MathUtils.smoothstep(y, 0.036, 0.012); if (y > -0.0545 && y < 0.036) z += N * (0.0065 + 0.0275 * t ** 1.3) * under * top * Math.exp(-((a / ((0.0068 + 0.0058 * t) * nw)) ** 2.4));
    z += 0.0058 * N * G(a, y, 0.0115 * nw, -0.0455, 0.0058 * nw, 0.0065);                                               // aletas
    z += 0.0058 * ch * G(a, y, 0.077, -0.026, 0.024, 0.0165); z -= 0.0058 * ch * G(a, y, 0.066, -0.064, 0.021, 0.02);   // pómulo y hueco
    z -= 0.0022 * G(x, y, 0, -0.064, 0.0055, 0.006); z += (0.0026 + 0.003 * lips) * G(x, y, 0, -0.0745, 0.02, 0.0048); z -= 0.0035 * G(x, y, 0, -0.0805, 0.024, 0.0024); z += (0.0034 + 0.0034 * lips) * G(x, y, 0, -0.0865, 0.0165, 0.0055); z -= 0.0042 * G(x, y, 0, -0.0985, 0.022, 0.0055);
    z += 0.0085 * chin * G(x, y, 0, -0.121, 0.02 * j, 0.012); z += 0.003 * G(a, y, 0.062 * j, -0.098, 0.018, 0.013);    // mentón y ángulo de la mandíbula
    return z;
  };
  /** Profundidad de la cara en (x, y). */
  const depth = (x: number, y: number): number => { const w = W(y), n = E(y), q = Math.min(1, Math.abs(x) / (w || 1)); return F(y) * (1 - q ** n) ** (1 / n) + relief(x, y); };
  return { W, F, K, E, relief, depth, eg };
}

const C1 = new THREE.Color(), C2 = new THREE.Color();
const tint = (c: string, o: string, k: number) => '#' + C1.set(c).lerp(C2.set(o), k).getHexString();
const paint = (g: THREE.BufferGeometry, c: string): THREE.BufferGeometry => { const n = g.getAttribute('position').count, a = new Float32Array(n * 3); C1.set(c); for (let i = 0; i < n; i++) a.set([C1.r, C1.g, C1.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };

/** Superficie de la cabeza, más densa por delante. */
function skull(f: Face, col: Colors, S: ReturnType<typeof sculpt>, lite: boolean): THREE.BufferGeometry {
  const ys: number[] = [], [A, M, Z] = lite ? [7, 26, 6] : [9, 42, 9]; for (let i = 0; i < A; i++) ys.push(0.137 - 0.092 * (i / A) ** 1.5); for (let i = 0; i < M; i++) ys.push(0.045 - 0.15 * (i / M)); for (let i = 0; i <= Z; i++) ys.push(-0.105 - 0.042 * (1 - (1 - i / Z) ** 1.6));
  const cols = lite ? 48 : 76, pos: number[] = [], c: number[] = [], idx: number[] = [], skin = new THREE.Color(col.skin), warm = new THREE.Color(tint(col.skin, '#d8583c', 0.42)), lip = new THREE.Color(tint(col.skin, '#b03a3a', 0.3 + 0.32 * (f.lips ?? 0.5))), dark = new THREE.Color(tint(col.skin, '#7a3a2a', 0.5)), beard = new THREE.Color(tint(col.skin, col.hair, 0.42)), Q = new THREE.Color();
  const has = (m: string) => f.marks?.includes(m as never);
  for (const y of ys) for (let i = 0; i <= cols; i++) {
    const q = (i / cols) * 2 - 1, a = Math.PI * (0.4 * q + 0.6 * q ** 3), s = Math.sin(a), k = Math.cos(a), n = k > 0 ? S.E(y) : 2.1, x = S.W(y) * Math.sign(s) * Math.abs(s) ** (2 / n), front = THREE.MathUtils.smoothstep(k, 0.05, 0.4);
    pos.push(x, y, k > 0 ? S.F(y) * k ** (2 / n) + S.relief(x, y) * front : S.K(y) * Math.abs(k) ** (2 / n)); const e = Math.abs(x);
    // Color de la piel: labios, calor en nariz y mejillas y sombra en las cuencas
    Q.copy(skin).lerp(dark, 0.34 * front * G(e, y, S.eg, 0.0125, 0.026, 0.008) + 0.2 * front * G(e, y, 0.017, 0.004, 0.008, 0.012)); Q.lerp(warm, front * (0.16 * G(e, y, 0.07, -0.034, 0.024, 0.015) * (has('colorete') ? 2.6 : 1) + 0.24 * G(x, y, 0, -0.043, 0.011, 0.008)));
    Q.lerp(dark, 0.5 * front * G(e, y, 0.0085, -0.0515, 0.004, 0.0026)); Q.lerp(lip, front * Math.min(1, (0.55 + 0.45 * (f.lips ?? 0.5)) * (G(x, y, 0, -0.0755, 0.021, 0.0042) + G(x, y, 0, -0.0865, 0.0175, 0.0052))));
    if (has('barba')) Q.lerp(beard, front * 0.62 * Math.min(1, THREE.MathUtils.smoothstep(-y, 0.075, 0.1) * (1 - 0.8 * G(x, y, 0, -0.085, 0.022, 0.01)) + 0.8 * G(e, y, 0.012, -0.064, 0.02, 0.005) + THREE.MathUtils.smoothstep(e, 0.06, 0.08) * THREE.MathUtils.smoothstep(-y, 0.03, 0.06)));
    c.push(Q.r, Q.g, Q.b);
  }
  const R = cols + 1; for (let r = 0; r < ys.length - 1; r++) for (let i = 0; i < cols; i++) { const a = r * R + i, b = a + R; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Sombra de volumen: planos de la nariz, las cuencas y la mandíbula, con corte nítido
  { const N = g.getAttribute('normal'), P = g.getAttribute('position'), K = g.getAttribute('color'), sh = new THREE.Color(tint(col.skin, '#c8604a', 0.3)), li = new THREE.Color(tint(col.skin, '#fff6e4', 0.4)); for (let i = 0; i < N.count; i++) { if (P.getZ(i) < 0.02) continue; const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), v = nx * 0.34 + ny * 0.42 + nz * 0.84, y = P.getY(i), x = P.getX(i), low = THREE.MathUtils.smoothstep(y, -0.15, -0.115), t = THREE.MathUtils.clamp((0.02 - y) / 0.0625, 0, 1), nose = y < 0.02 && y > -0.047 && x < -0.0012 ? 1 - THREE.MathUtils.smoothstep(-x, (0.0062 + 0.0088 * t) * (f.noseW ?? 1), (0.0084 + 0.0112 * t) * (f.noseW ?? 1)) : 0, base = 0.85 * G(x, y, -0.002, -0.0555, 0.0125 * (f.noseW ?? 1), 0.0042), plane = (1 - THREE.MathUtils.smoothstep(v, 0.36, 0.5)) * (x > 0.02 && y > -0.1 ? 0.35 : 1), dark = Math.max(Math.abs(x) < 0.024 && y < 0.02 && y > -0.05 ? 0 : plane, nose * (0.45 + 0.55 * t), base), hiL = THREE.MathUtils.smoothstep(v, 0.93, 0.985) * G(Math.abs(x), y, 0, -0.012, 0.016, 0.04); Q.setRGB(K.getX(i), K.getY(i), K.getZ(i)).lerp(sh, dark * (0.62 + 0.3 * low)).lerp(li, hiL * 0.8); K.setXYZ(i, Q.r, Q.g, Q.b); } }
  // La costura queda en la nuca: se igualan sus normales.
  const nr = g.getAttribute('normal'); for (let r = 0; r < ys.length; r++) { const a = r * R, b = a + cols, x = 0, y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z) || 1; for (const i of [a, b]) nr.setXYZ(i, x, y / l, z / l); }
  return g.toNonIndexed();
}

/** Lámina plana (en x, y) apoyada sobre la cara a una altura `up`. */
function patch(pts: XY[], at: (x: number, y: number) => number, up: number, color: string): THREE.BufferGeometry {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, P: number[] = [], v = (x: number, y: number) => P.push(x, y, at(x, y) + up);
  // Dos anillos: así se curva con el ojo.
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], m = (p: XY): XY => [(p[0] + cx) / 2, (p[1] + cy) / 2], c = m(a), d = m(b); v(...c); v(...a); v(...b); v(...c); v(...b); v(...d); v(cx, cy); v(...c); v(...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const n = g.getAttribute('normal'); if (n.getZ(0) < 0) { for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); }
  return paint(g, color);
}
/** Trazo con grosor a lo largo de una línea: pestañas, cejas y boca. */
function stroke(pts: XY[], width: (t: number) => number, at: (x: number, y: number) => number, up: number, thick: number, color: string): THREE.BufferGeometry {
  const P: number[] = [], idx: number[] = [], n = pts.length; for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = width(i / (n - 1)) / 2, [x, y] = pts[i], z = at(x, y) + up, h = thick * Math.min(1, w / 0.0012);
    P.push(x + nx * w, y + ny * w, z - 0.002, x + nx * w * 0.55, y + ny * w * 0.55, z + h, x - nx * w * 0.55, y - ny * w * 0.55, z + h, x - nx * w, y - ny * w, z - 0.002); if (i) for (let k = 0; k < 3; k++) { const q = (i - 1) * 4 + k, r = q + 4; idx.push(q, q + 1, r, r, q + 1, r + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.getAttribute('normal').getZ(1) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return paint(g, color);
}
const line = (n: number, f: (t: number) => XY): XY[] => Array.from({ length: n }, (_, i) => f(i / (n - 1)));

export interface HeadModel { group: THREE.Group; materials: THREE.MeshToonMaterial[]; blink(v: number): void; expression(e: Mood): void }

/** Las sombras de la piel tiran a cálido en vez de a gris. */
export const SKIN = (s: THREE.WebGLProgramParametersWithUniforms): void => {
  s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 dc = diffuseColor.rgb; float sk = smoothstep(0.02, 0.12, dc.r - dc.g) * smoothstep(0.0, 0.06, dc.g - dc.b) * smoothstep(0.3, 0.5, dc.r);
    float lum = dot(outgoingLight, vec3(0.3, 0.55, 0.15)) / (dot(dc, vec3(0.3, 0.55, 0.15)) + 0.001); outgoingLight *= mix(vec3(1.0), mix(vec3(1.98, 1.72, 1.66), vec3(1.0), smoothstep(0.35, 1.05, lum)), sk); }
    #include <opaque_fragment>`);
};

export function buildHead(col: Colors, f: Face = {}, scale = 1, lite = false): HeadModel {
  const S = sculpt(f), group = new THREE.Group(), body = toon({ vertexColors: true, rim: 0.22, patch: SKIN, key: 'piel' }), hairM = toon({ vertexColors: true, rim: 0.2 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.scale.set(scale, scale * (f.long ?? 1), scale);
  const e = f.eye ?? {}, ew = 0.0262 * (e.w ?? 1), eh = 0.0136 * (e.h ?? 1), tilt = e.tilt ?? 0.17, lash = '#1a1526', parts: THREE.BufferGeometry[] = [skull(f, col, S, lite)];
  // Orejas: pabellón, borde y hueco
  for (const s of [1, -1]) { const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => paint(g.rotateZ(-s * 0.2).rotateY(s * 0.5).translate(s * (S.W(0) + x), y, z), col.skin); parts.push(at(new THREE.SphereGeometry(1, 14, 10).scale(0.0075, 0.031, 0.02), 0.004, -0.006, -0.012), at(new THREE.TorusGeometry(0.02, 0.0042, 6, 18, 4.6).rotateZ(0.6).rotateY(Math.PI / 2).scale(1, 1.42, 1), 0.0085, -0.004, -0.012), paint(new THREE.SphereGeometry(1, 10, 8).scale(0.004, 0.016, 0.0095).rotateY(s * 0.5).translate(s * (S.W(0) + 0.0092), -0.004, -0.009), tint(col.skin, '#8a3a2a', 0.4))); }
  const marks = f.marks ?? [], on = (x: number, y: number) => S.depth(x, y);
  if (marks.includes('pecas')) for (const [x, y] of [[0.03, -0.028], [0.041, -0.034], [0.053, -0.027], [0.036, -0.041], [0.049, -0.043], [0.062, -0.036], [0.008, -0.022]] as XY[]) for (const s of [1, -1]) parts.push(patch(line(7, (t) => [s * x + Math.sin(t * 5.4) * 0.0016, y + Math.cos(t * 5.4) * 0.0016]), on, 0.0005, tint(col.skin, '#9a4a2a', 0.5)));
  if (marks.includes('cicatriz')) parts.push(stroke(line(9, (t) => [-0.036 - t * 0.026, -0.022 - t * 0.034 + Math.sin(t * 6) * 0.0008]), (t) => 0.0034 * Math.sin(Math.PI * (0.08 + t * 0.84)), on, 0.0002, 0.0008, tint(col.skin, '#c8604a', 0.55)));
  if (marks.includes('arrugas')) for (const s of [1, -1]) for (const [a, b, c, d, w] of [[0.021, -0.05, 0.036, -0.083, 0.0024], [0.03, -0.0235, 0.056, -0.022, 0.0018], [0.074, 0.004, 0.09, 0.01, 0.0016], [0.074, -0.004, 0.09, -0.007, 0.0016]]) parts.push(stroke(line(8, (t) => [s * (a + (c - a) * t), b + (d - b) * t - Math.sin(t * Math.PI) * 0.003]), (t) => w * Math.sin(Math.PI * (0.1 + t * 0.8)), on, -0.0002, 0.0006, tint(col.skin, '#8a4a36', 0.5)));
  const head = withOutline(new THREE.Mesh(mergeGeometries(parts), body), 0.62); head.castShadow = head.receiveShadow = true; group.add(head);

  // --- Ojos: globo hundido en la cuenca, con el párpado proyectando sombra sobre él ---
  const eyes: THREE.Group[] = [], lids: THREE.Mesh[] = [], brows: THREE.Group[] = [];
  const hi = (x: number) => { const t = THREE.MathUtils.clamp((x + ew) / (2 * ew), 0, 1); return eh * (Math.sin(Math.PI * t ** 0.8) ** 0.8) * (1.08 - 0.1 * t); }, lo = (x: number) => { const t = THREE.MathUtils.clamp((x + ew) / (2 * ew), 0, 1); return -eh * 0.66 * Math.sin(Math.PI * t ** 1.25) ** 0.95; };
  for (const s of [1, -1]) {
    // Coordenadas del ojo: x hacia fuera, y hacia arriba, giradas para afilar la mirada.
    const cx = S.eg, cy = -0.001, ct = Math.cos(tilt), st = Math.sin(tilt), out = (x: number, y: number): XY => [s * (cx + x * ct - y * st), cy + x * st + y * ct], ball = (x: number, y: number) => S.depth(s * cx, cy) + 0.0052 - 26 * 0.12 * ((Math.abs(x) - cx) ** 2 * 1.6 + (y - cy) ** 2), g = new THREE.Group();
    const almond = [...line(15, (t) => { const x = -ew + 2 * ew * t; return out(x, hi(x)); }), ...line(13, (t) => { const x = ew - 2 * ew * t; return out(x, lo(x)); }).slice(1, -1)], inside = (q: XY[], m = 0.0004): XY[] => q.map(([x, y]) => out(x, Math.min(hi(x) - m, Math.max(lo(x) + m, y)))), oval = (x: number, y: number, a: number, b: number, n = 22): XY[] => line(n + 1, (t) => [x + Math.cos(t * 6.2832) * a, y + Math.sin(t * 6.2832) * b] as XY).slice(0, -1);
    const ix = -0.0012, iy = 0.0006, ir = 0.0112 * (0.5 + 0.5 * (e.w ?? 1)), iv = Math.max(0.0126, eh * 1.06), A: THREE.BufferGeometry[] = [patch(almond, ball, 0, '#f6f3ee')];
    A.push(patch(inside(oval(ix, iy, ir, iv)), ball, 0.0005, tint(col.eyes, '#10122a', 0.72)), patch(inside(oval(ix, iy - 0.0008, ir * 0.84, iv * 0.86)), ball, 0.0009, col.eyes), patch(inside(oval(ix, iy - iv * 0.42, ir * 0.62, iv * 0.36)), ball, 0.0013, tint(col.eyes, '#ffffff', 0.45)), patch(inside(oval(ix, iy + 0.0006, ir * 0.42, iv * 0.46)), ball, 0.0017, '#0d0e20'));
    // Sombra del párpado sobre el globo y brillo
    A.push(patch([...line(13, (t) => { const x = -ew * 0.97 + 1.94 * ew * t; return out(x, hi(x)); }), ...line(13, (t) => { const x = ew * 0.97 - 1.94 * ew * t; return out(x, Math.max(lo(x), hi(x) - eh * 0.34)); })], ball, 0.0021, tint('#5a5270', col.eyes, 0.2)));
    A.push(patch(inside(oval(ix - s * 0.0042, iy + iv * 0.34, 0.0034, 0.0042, 12), 0.0012), ball, 0.0027, '#ffffff'), patch(inside(oval(ix + s * 0.0038, iy - iv * 0.44, 0.0016, 0.002, 10), 0.0012), ball, 0.0027, '#ffffff')); const m = new THREE.Mesh(mergeGeometries(A), lit); g.add(m);
    const lx = s * cx, lz = 0; g.position.set(lx, cy, lz); m.position.set(-lx, -cy, 0); group.add(g); eyes.push(g);
    // Párpado de arriba: borde grueso y oscuro que acaba en punta, y pliegue de piel
    const up = line(17, (t) => { const x = -ew * 1.04 + 2.2 * ew * t; return out(x, x > ew ? hi(ew) + (x - ew) * 0.42 : hi(x) + 0.0006); }), fold = line(13, (t) => { const x = -ew * 0.8 + 1.85 * ew * t; return out(x, Math.max(0.35 * eh, hi(Math.min(x, ew * 0.9))) + 0.0052); }), low = line(9, (t) => { const x = -ew * 0.1 + 1.08 * ew * t; return out(x, lo(x) - 0.0005); });
    const L: THREE.BufferGeometry[] = [stroke(up, (t) => 0.0016 + 0.0056 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.16)) * (t > 0.86 ? (1 - t) / 0.14 : 1), ball, 0.0024, 0.0022, lash), stroke(fold, (t) => 0.0017 * Math.sin(Math.PI * (0.06 + t * 0.88)), on, 0.0004, 0.0008, tint(col.skin, '#6a2f26', 0.62))]; if (col.lashes) for (const [t, q] of [[0.72, 0.0068], [0.86, 0.0088]]) { const a = up[Math.round(t * 16)]; L.push(stroke(line(5, (k) => [a[0] + s * q * k, a[1] + q * 0.62 * k + 0.0012 * k * k]), (k) => 0.0026 * (1 - k * 0.9), ball, 0.0028, 0.001, lash)); }
    const lid = new THREE.Mesh(mergeGeometries(L), hairM); group.add(lid); lids.push(lid); const lw = new THREE.Mesh(stroke(low, (t) => 0.0016 * Math.sin(Math.PI * (0.08 + t * 0.84)), ball, 0.0014, 0.0008, tint(col.skin, '#3a1f26', 0.75)), hairM); group.add(lw);
    // Ceja: cuña con volumen, gruesa junto a la nariz y afilada fuera
    const b = f.brow ?? {}, bt = b.tilt ?? 0.2, bg = new THREE.Group(), by = 0.0275, bx = S.eg - 0.004, bw = 0.0315, br = new THREE.Mesh(stroke(line(13, (t) => { const x = -bw + 2 * bw * t, y = x * bt + (b.arch ?? 0.0045) * Math.sin(Math.PI * Math.min(1, t * 1.12)) - Math.max(0, t - 0.72) * 0.016; return [s * (bx + x), by + y]; }), (t) => 0.0088 * (b.thick ?? 1) * Math.min(1, 0.5 + t * 3) * (1 - 0.86 * t ** 1.8), on, 0.0014, 0.0034, b.color ?? tint(col.hair, '#0e0a14', 0.25)), hairM);
    bg.position.set(s * bx, by, 0); br.position.set(-s * bx, -by, 0); bg.add(br); group.add(bg); brows.push(bg);
  }

  // --- Boca: una comisura para cada ánimo ---
  const mo = f.mouth ?? {}, mw = 0.0185 * (mo.w ?? 1), my = -0.0805, cv = mo.curve ?? 0.0016, sm = mo.smirk ?? 0, ink = tint(col.skin, '#4a1218', 0.82);
  const lipsLine = (c: number, k: number, w: number) => stroke(line(15, (t) => { const u = t * 2 - 1; return [u * w, my + c * (u * u - 0.35) * 1.4 + k * u * 0.0022]; }), (t) => 0.0034 * Math.sin(Math.PI * (0.09 + t * 0.82)), on, 0.0004, 0.0009, ink), mouths: Partial<Record<Mood, THREE.Mesh>> = {};
  const add = (m: Mood, g: THREE.BufferGeometry[]) => { const o = new THREE.Mesh(mergeGeometries(g), lit); o.visible = false; group.add(o); mouths[m] = o; }; add('normal', [lipsLine(cv, sm, mw)]); add('calm', [lipsLine(0.0034, 0, mw * 0.95)]); add('fierce', [lipsLine(-0.0022, sm, mw * 0.95)]);
  const gape: XY[] = line(19, (t) => { const a = t * 6.2832; return [Math.cos(a) * mw * 0.92, my - 0.003 + Math.sin(a) * (Math.sin(a) > 0 ? 0.0052 : 0.0098) + 0.0016 * Math.cos(2 * a)] as XY; }).slice(0, -1); add('pain', [patch(gape, on, 0.0014, '#4a1420'), patch(gape.map(([x, y]) => [x * 0.84, Math.max(y, my - 0.0012)] as XY), on, 0.002, '#fbf6ee'), patch(gape.map(([x, y]) => [x * 0.6, Math.min(y + 0.001, my - 0.0072)] as XY), on, 0.002, '#c8505a')]);

  let shut = 0, mood: Mood = 'normal';
  // Cejas (giro, altura) y apertura del ojo de cada ánimo.
  const M: Record<Mood, [number, number, number]> = { normal: [0, 0, 1], fierce: [0.2, -0.0046, 0.8], pain: [-0.3, 0.0005, 0.36], calm: [-0.1, 0.0015, 0.07] };
  const pose = () => { const [turn, dy, op] = M[mood], open = Math.max(0.05, op * (1 - shut)); eyes.forEach((g) => { g.scale.y = open; g.position.y = -0.001 - (1 - open) * eh * 0.28; }); lids.forEach((l) => { l.position.y = -(1 - open) * eh * 1.12; }); brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * -turn; b.position.y = 0.0275 + dy - shut * 0.0012; }); for (const k of Object.keys(mouths) as Mood[]) mouths[k]!.visible = k === mood; };
  pose(); return { group, materials: [body], blink(v) { if (v !== shut) { shut = v; pose(); } }, expression(m) { if (m !== mood) { mood = m; pose(); } } };
}
