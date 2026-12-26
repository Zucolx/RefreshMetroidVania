// Cabezas modeladas: cráneo, cuencas, puente de la nariz, pómulos, labios y
// mandíbula son relieve de la malla; ojos, párpados, cejas y boca, piezas con
// volumen. No hay ninguna cara pintada encima.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { once } from './geometry.ts';
import { toon, withOutline } from './toon.ts';
import { windU } from './trees.ts';

export type Mood = 'normal' | 'pain' | 'calm' | 'fierce';
/** Rasgos de cada cual. 1 es la medida normal. */
export interface Face {
  jaw?: number; chin?: number; long?: number; ear?: number; nose?: number; noseW?: number; lips?: number;
  eye?: { w?: number; h?: number; tilt?: number; gap?: number; /** Pupila rasgada de fiera. */ slit?: boolean };
  brow?: { thick?: number; tilt?: number; arch?: number; color?: string };
  mouth?: { w?: number; curve?: number; smirk?: number };
  marks?: ('pecas' | 'cicatriz' | 'barba' | 'arrugas' | 'colorete' | 'ojeras')[];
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
  const j = f.jaw ?? 1, chin = f.chin ?? 1, N = f.nose ?? 1, nw = f.noseW ?? 1, lips = f.lips ?? 0.3, eg = 0.0475 * (f.eye?.gap ?? 1), J = (k: number) => 1 + (j - 1) * k;
  // Cráneo contenido y lados casi rectos: la quijada es ancha, hace ángulo y acaba en un mentón romo.
  const W = curve([[0.124, 0], [0.118, 0.038], [0.097, 0.077], [0.065, 0.0985], [0.03, 0.1055], [0, 0.1075], [-0.03, 0.1065], [-0.055, 0.1035 * J(0.6)], [-0.075, 0.0995 * J(1)], [-0.09, 0.0945 * J(1)], [-0.1, 0.0885 * J(1)], [-0.115, 0.0745 * J(1)], [-0.13, 0.0585 * J(1)], [-0.142, 0.043 * J(0.9)], [-0.149, 0.026 * J(0.8)], [-0.152, 0]]);
  const F = curve([[0.124, 0], [0.118, 0.042], [0.097, 0.08], [0.065, 0.1005], [0.03, 0.1085], [0, 0.11], [-0.03, 0.1115], [-0.055, 0.112], [-0.078, 0.1115], [-0.098, 0.111], [-0.115, 0.111], [-0.13, 0.109], [-0.142, 0.1], [-0.149, 0.08], [-0.152, 0.05]]);
  const K = curve([[0.124, 0], [0.118, -0.048], [0.097, -0.09], [0.065, -0.115], [0.03, -0.122], [0, -0.12], [-0.03, -0.111], [-0.055, -0.095], [-0.078, -0.07], [-0.098, -0.044], [-0.115, -0.012], [-0.13, 0.016], [-0.142, 0.036], [-0.149, 0.045], [-0.152, 0.05]]);
  const E = curve([[0.124, 2], [0.06, 2.2], [0, 2.4], [-0.05, 2.45], [-0.1, 2.35], [-0.152, 2.2]]);
  /** Lo que sobresale o se hunde en (x, y): lo justo para que se lea a la distancia de juego. */
  const relief = (x: number, y: number): number => {
    const a = Math.abs(x); let z = 0;
    z -= 0.0075 * G(a, y, eg, -0.006, 0.033, 0.023); z += 0.0035 * G(a, y, eg - 0.004, 0.03, 0.036, 0.011);          // cuencas y cejas
    // Nariz: una cuña sencilla y pequeña
    const t = THREE.MathUtils.clamp((0.012 - y) / 0.057, 0, 1), under = y < -0.045 ? THREE.MathUtils.smoothstep(y, -0.056, -0.045) : 1, top = 1 - THREE.MathUtils.smoothstep(y, 0, 0.022); if (y > -0.056 && y < 0.022) z += N * (0.004 + 0.0205 * t ** 1.25) * under * top * Math.exp(-((a / ((0.0065 + 0.0062 * t) * nw)) ** 2.2));
    z += 0.0028 * (0.6 + lips) * G(x, y, 0, -0.0745, 0.02, 0.005) + 0.0034 * (0.6 + lips) * G(x, y, 0, -0.088, 0.017, 0.006); z += 0.004 * chin * G(x, y, 0, -0.13, 0.028 * j, 0.012);      // labios y mentón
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
  const ys: number[] = [], [A, M, Z] = lite ? [6, 22, 5] : [7, 32, 7]; for (let i = 0; i < A; i++) ys.push(0.124 - 0.079 * (i / A) ** 1.5); for (let i = 0; i < M; i++) ys.push(0.045 - 0.15 * (i / M)); for (let i = 0; i <= Z; i++) ys.push(-0.105 - 0.047 * (1 - (1 - i / Z) ** 1.7));
  const cols = lite ? 36 : 52, pos: number[] = [], c: number[] = [], idx: number[] = [], skin = new THREE.Color(col.skin), warm = new THREE.Color(tint(col.skin, '#d8583c', 0.42)), lip = new THREE.Color(tint(col.skin, '#b03a3a', 0.3 + 0.32 * (f.lips ?? 0.5))), beard = new THREE.Color(tint(col.skin, col.hair, 0.42)), Q = new THREE.Color();
  const has = (m: string) => f.marks?.includes(m as never);
  for (const y of ys) for (let i = 0; i <= cols; i++) {
    const q = (i / cols) * 2 - 1, a = Math.PI * (0.3 * q + 0.7 * q ** 3), s = Math.sin(a), k = Math.cos(a), n = k > 0 ? S.E(y) : 2.1, x = S.W(y) * Math.sign(s) * Math.abs(s) ** (2 / n), front = THREE.MathUtils.smoothstep(k, 0.05, 0.4);
    pos.push(x, y, k > 0 ? S.F(y) * k ** (2 / n) + S.relief(x, y) * front : S.K(y) * Math.abs(k) ** (2 / n)); const e = Math.abs(x);
    // Piel lisa: solo un poco de calor en nariz y mejillas, y los labios
    Q.copy(skin).lerp(warm, front * ((has('colorete') ? 0.42 : 0.12) * G(e, y, 0.072, -0.042, 0.024, 0.017) + 0.2 * G(x, y, 0, -0.046, 0.011, 0.008)));
    Q.lerp(lip, front * Math.min(1, 1.5 * (f.lips ?? 0.3)) * Math.min(1, G(x, y, 0, -0.076, 0.019, 0.0042) + G(x, y, 0, -0.087, 0.0165, 0.0052)));
    if (has('barba')) Q.lerp(beard, front * 0.62 * Math.min(1, THREE.MathUtils.smoothstep(-y, 0.075, 0.1) * (1 - 0.8 * G(x, y, 0, -0.085, 0.022, 0.01)) + 0.8 * G(e, y, 0.012, -0.064, 0.02, 0.005) + THREE.MathUtils.smoothstep(e, 0.06, 0.08) * THREE.MathUtils.smoothstep(-y, 0.03, 0.06)));
    c.push(Q.r, Q.g, Q.b);
  }
  const R = cols + 1; for (let r = 0; r < ys.length - 1; r++) for (let i = 0; i < cols; i++) { const a = r * R + i, b = a + R; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Un solo plano de sombra, suave: el lado y la base de la nariz
  { const P = g.getAttribute('position'), K = g.getAttribute('color'), sh = new THREE.Color(tint(col.skin, '#c0604a', 0.34)), nw = f.noseW ?? 1; for (let i = 0; i < P.count; i++) { if (P.getZ(i) < 0.05) continue; const x = P.getX(i), y = P.getY(i), t = THREE.MathUtils.clamp((0.004 - y) / 0.05, 0, 1), side = y < 0.004 && y > -0.05 && x < -0.001 ? (1 - THREE.MathUtils.smoothstep(-x, (0.005 + 0.007 * t) * nw, (0.0075 + 0.009 * t) * nw)) * t : 0, base = 0.8 * G(x, y, -0.001, -0.0565, 0.012 * nw, 0.0036); Q.setRGB(K.getX(i), K.getY(i), K.getZ(i)).lerp(sh, Math.max(side * 0.7, base, 0.3 * THREE.MathUtils.smoothstep(Math.abs(x), 0.07, 0.092) * THREE.MathUtils.smoothstep(-y, 0.05, 0.085))); K.setXYZ(i, Q.r, Q.g, Q.b); } }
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
  s.uniforms.uT = windU; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <opaque_fragment>', `{ vec3 dc = diffuseColor.rgb; float sk = smoothstep(0.02, 0.12, dc.r - dc.g) * smoothstep(0.0, 0.06, dc.g - dc.b) * smoothstep(0.3, 0.5, dc.r);
    float lum = dot(outgoingLight, vec3(0.3, 0.55, 0.15)) / (dot(dc, vec3(0.3, 0.55, 0.15)) + 0.001); outgoingLight *= mix(vec3(1.0), mix(vec3(1.98, 1.72, 1.66), vec3(1.0), smoothstep(0.35, 1.05, lum)), sk);
    // Gelatina (solo los rosas de slime): luz que atraviesa, borde claro y un brillo duro.
    float gel = smoothstep(0.05, 0.2, dc.b - dc.g) * smoothstep(0.25, 0.5, dc.r - dc.g) * smoothstep(0.55, 0.85, dc.r); if (gel > 0.01) { vec3 vd = normalize(vViewPosition); float fz = 1.0 - max(dot(vd, normal), 0.0), sp = smoothstep(0.952, 0.968, dot(normal, normalize(vd + vec3(0.35, 0.95, 0.35)))); outgoingLight = mix(outgoingLight, outgoingLight * 0.92 + dc * 0.26 + vec3(1.0, 0.74, 0.88) * pow(fz, 2.4) * 0.6 + vec3(1.0, 0.95, 0.98) * sp * 0.8, gel); }
    // Metal líquido (solo el plateado del Slime Metálico): refleja un horizonte y le corren venas de corriente.
    float me = 1.0 - smoothstep(0.06, 0.15, distance(dc, vec3(0.456, 0.527, 0.644))); if (me > 0.01) { vec3 vd = normalize(vViewPosition), rf = reflect(-vd, normal); float ry = rf.y + 0.05 * sin(rf.x * 7.0 + uT * 1.6), li = 0.68 + 0.4 * smoothstep(0.35, 1.05, lum); vec3 mc = mix(vec3(0.25, 0.30, 0.42), vec3(0.47, 0.54, 0.68), smoothstep(-0.75, -0.12, ry)); mc = mix(mc, vec3(0.33, 0.38, 0.52), smoothstep(-0.1, 0.02, ry) * smoothstep(0.24, 0.12, ry)); mc = mix(mc, vec3(0.74, 0.81, 0.94), smoothstep(0.16, 0.26, ry)); mc = mix(mc, vec3(1.0), smoothstep(0.72, 0.80, ry)); mc += vec3(0.30, 0.36, 0.5) * pow(1.0 - max(dot(vd, normal), 0.0), 3.0);
      vec3 q = vWorldP * 9.0; float ve = abs(sin(q.x * 1.3 + sin(q.y * 2.1 + uT * 0.9) * 1.6 + q.z * 1.1)), on = smoothstep(0.45, 0.9, sin(uT * 5.0 + floor(q.y * 0.7) * 2.3) * 0.5 + 0.5); mc = mix(mc, vec3(1.0, 0.80, 0.08), smoothstep(0.07, 0.02, ve) * on * 0.85); outgoingLight = mix(outgoingLight, mc * li * 1.05, me); } }
    #include <opaque_fragment>`);
};

interface HeadParts { head: THREE.BufferGeometry; eyes: THREE.BufferGeometry; lids: THREE.BufferGeometry; brows: [THREE.BufferGeometry, THREE.BufferGeometry]; mouths: Record<Mood, THREE.BufferGeometry>; eh: number; bx: number }
const EYE_Y = -0.008, BROW_Y = 0.0265;
/** Talla todas las piezas de una cabeza (una vez por aspecto). */
function carve(col: Colors, f: Face, lite: boolean): HeadParts {
  const S = sculpt(f), e = f.eye ?? {}, ew = 0.0285 * (e.w ?? 1), eh = 0.0205 * (e.h ?? 1), tilt = e.tilt ?? 0.12, lash = '#1a1526', parts: THREE.BufferGeometry[] = [skull(f, col, S, lite)], bx = S.eg - 0.002;
  // Orejas: hoja con hueco, algo apuntada
  for (const s of [1, -1]) { const put = (g: THREE.BufferGeometry, c: string, o: number) => paint(g.rotateZ(-s * 0.34).rotateY(s * 0.62).translate(s * (S.W(-0.01) + 0.004 + o), -0.012, -0.014), c), leaf = (k: number, d: number) => { const g = new THREE.SphereGeometry(1, 10, 8), P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setXYZ(i, P.getX(i) * d, (y > 0 ? y * 1.35 : y) * 0.032 * k * (f.ear ?? 1), P.getZ(i) * 0.02 * k * (y > 0 ? 1 - 0.45 * y : 1)); } return g; }; parts.push(put(leaf(1, 0.008), col.skin, 0), put(leaf(0.62, 0.005), tint(col.skin, '#b04a34', 0.34), 0.0052)); }
  const marks = f.marks ?? [], on = (x: number, y: number) => S.depth(x, y);
  if (marks.includes('pecas')) for (const [x, y] of [[0.03, -0.028], [0.041, -0.034], [0.053, -0.027], [0.036, -0.041], [0.049, -0.043], [0.062, -0.036], [0.008, -0.022]] as XY[]) for (const s of [1, -1]) parts.push(patch(line(7, (t) => [s * x + Math.sin(t * 5.4) * 0.0016, y + Math.cos(t * 5.4) * 0.0016]), on, 0.0005, tint(col.skin, '#9a4a2a', 0.5)));
  if (marks.includes('ojeras')) for (const s of [1, -1]) parts.push(stroke(line(9, (t) => [s * (0.022 + t * 0.036), -0.0245 - Math.sin(t * Math.PI) * 0.0055]), (t) => 0.0062 * Math.sin(Math.PI * (0.06 + t * 0.88)), on, -0.0002, 0.0005, tint(col.skin, '#7a5a80', 0.42)));
  if (marks.includes('cicatriz')) parts.push(stroke(line(9, (t) => [-0.036 - t * 0.026, -0.022 - t * 0.034 + Math.sin(t * 6) * 0.0008]), (t) => 0.0034 * Math.sin(Math.PI * (0.08 + t * 0.84)), on, 0.0002, 0.0008, tint(col.skin, '#c8604a', 0.55)));
  if (marks.includes('arrugas')) for (const s of [1, -1]) for (const [a, b, c, d, w] of [[0.021, -0.05, 0.036, -0.083, 0.0024], [0.03, -0.0235, 0.056, -0.022, 0.0018], [0.074, 0.004, 0.09, 0.01, 0.0016], [0.074, -0.004, 0.09, -0.007, 0.0016]]) parts.push(stroke(line(8, (t) => [s * (a + (c - a) * t), b + (d - b) * t - Math.sin(t * Math.PI) * 0.003]), (t) => w * Math.sin(Math.PI * (0.1 + t * 0.8)), on, -0.0002, 0.0006, tint(col.skin, '#8a4a36', 0.5)));

  // --- Ojos: globo hundido en la cuenca, con el párpado proyectando sombra sobre él ---
  const A: THREE.BufferGeometry[] = [], L: THREE.BufferGeometry[] = [], low2: THREE.BufferGeometry[] = [], brows: THREE.BufferGeometry[] = [];
  const hi = (x: number) => { const t = THREE.MathUtils.clamp((x + ew) / (2 * ew), 0, 1); return eh * (Math.sin(Math.PI * t ** 0.8) ** 0.8) * (1.08 - 0.1 * t); }, lo = (x: number) => { const t = THREE.MathUtils.clamp((x + ew) / (2 * ew), 0, 1); return -eh * 0.66 * Math.sin(Math.PI * t ** 1.25) ** 0.95; };
  for (const s of [1, -1]) {
    // Coordenadas del ojo: x hacia fuera, y hacia arriba, giradas para afilar la mirada.
    const cx = S.eg, cy = EYE_Y, ct = Math.cos(tilt), st = Math.sin(tilt), out = (x: number, y: number): XY => [s * (cx + x * ct - y * st), cy + x * st + y * ct], ball = (x: number, y: number) => S.depth(s * cx, cy) + 0.0052 - 26 * 0.12 * ((Math.abs(x) - cx) ** 2 * 1.6 + (y - cy) ** 2);
    const almond = [...line(15, (t) => { const x = -ew + 2 * ew * t; return out(x, hi(x)); }), ...line(13, (t) => { const x = ew - 2 * ew * t; return out(x, lo(x)); }).slice(1, -1)], inside = (q: XY[], m = 0.0004): XY[] => q.map(([x, y]) => out(x, Math.min(hi(x) - m, Math.max(lo(x) + m, y)))), oval = (x: number, y: number, a: number, b: number, n = 22): XY[] => line(n + 1, (t) => [x + Math.cos(t * 6.2832) * a, y + Math.sin(t * 6.2832) * b] as XY).slice(0, -1);
    // Iris grande que llena el ojo: borde oscuro, color, pupila y un brillo
    const ix = -0.002, iy = 0.0005, ir = 0.0158 * (0.45 + 0.55 * (e.w ?? 1)), iv = Math.max(0.0165, eh * 0.98); A.push(patch(almond, ball, 0, '#fbf9f4'));
    A.push(patch(inside(oval(ix, iy, ir, iv)), ball, 0.0006, tint(col.eyes, '#14142c', 0.66)), patch(inside(oval(ix, iy - 0.0012, ir * 0.83, iv * 0.84)), ball, 0.0011, col.eyes), patch(inside(oval(ix, iy - iv * 0.4, ir * 0.6, iv * 0.38)), ball, 0.0015, tint(col.eyes, '#ffffff', 0.36)), patch(inside(oval(ix, iy + 0.0008, ir * (e.slit ? 0.2 : 0.43), iv * (e.slit ? 0.78 : 0.47))), ball, 0.0019, '#10101f'));
    A.push(patch(inside(oval(ix - s * 0.0056, iy + iv * 0.4, 0.0046, 0.0055, 14), 0.0016), ball, 0.0027, '#ffffff'));
    // Párpado de arriba: borde grueso y oscuro que acaba en punta, y pliegue de piel
    const up = line(17, (t) => { const x = -ew * 1.04 + 2.2 * ew * t; return out(x, x > ew ? hi(ew) + (x - ew) * 0.42 : hi(x) + 0.0006); }), low = line(9, (t) => { const x = -ew * 0.1 + 1.08 * ew * t; return out(x, lo(x) - 0.0005); });
    L.push(stroke(up, (t) => 0.002 + 0.0062 * Math.sin(Math.PI * Math.min(1, t * 0.7 + 0.18)) * (t > 0.86 ? (1 - t) / 0.14 : 1), ball, 0.0026, 0.0024, lash)); if (col.lashes) for (const [t, q] of [[0.72, 0.0068], [0.86, 0.0088]]) { const a = up[Math.round(t * 16)]; L.push(stroke(line(5, (k) => [a[0] + s * q * k, a[1] + q * 0.62 * k + 0.0012 * k * k]), (k) => 0.0026 * (1 - k * 0.9), ball, 0.0028, 0.001, lash)); }
    low2.push(stroke(low, (t) => 0.0016 * Math.sin(Math.PI * (0.08 + t * 0.84)), ball, 0.0014, 0.0008, tint(col.skin, '#3a1f26', 0.75)));
    // Ceja: cuña con volumen, gruesa junto a la nariz y afilada fuera
    const b = f.brow ?? {}, bt = b.tilt ?? 0.2, bw = 0.0325; brows.push(stroke(line(13, (t) => { const x = -bw + 2 * bw * t, y = x * bt + (b.arch ?? 0.0045) * Math.sin(Math.PI * Math.min(1, t * 1.12)) - Math.max(0, t - 0.72) * 0.016; return [s * (bx + x), BROW_Y + y]; }), (t) => 0.0105 * (b.thick ?? 1) * Math.min(1, 0.5 + t * 3) * (1 - 0.86 * t ** 1.8), on, 0.0014, 0.0034, b.color ?? tint(col.hair, '#0e0a14', 0.25)).translate(-s * bx, -BROW_Y, 0));
  }

  // --- Boca: una comisura para cada ánimo ---
  const mo = f.mouth ?? {}, mw = 0.0195 * (mo.w ?? 1), my = -0.0815, cv = mo.curve ?? 0.0016, sm = mo.smirk ?? 0, ink = tint(col.skin, '#4a1218', 0.82);
  const lipsLine = (c: number, k: number, w: number) => stroke(line(15, (t) => { const u = t * 2 - 1; return [u * w, my + c * (u * u - 0.35) * 1.4 + k * u * 0.0022]; }), (t) => 0.0034 * Math.sin(Math.PI * (0.09 + t * 0.82)), on, 0.0004, 0.0009, ink), mouths = {} as Record<Mood, THREE.BufferGeometry>;
  const add = (m: Mood, g: THREE.BufferGeometry[]) => { mouths[m] = mergeGeometries([...g, ...low2]); }; add('normal', [lipsLine(cv, sm, mw)]); add('calm', [lipsLine(0.0034, 0, mw * 0.95)]); add('fierce', [lipsLine(-0.0022, sm, mw * 0.95)]);
  const gape: XY[] = line(19, (t) => { const a = t * 6.2832; return [Math.cos(a) * mw * 0.92, my - 0.003 + Math.sin(a) * (Math.sin(a) > 0 ? 0.0052 : 0.0098) + 0.0016 * Math.cos(2 * a)] as XY; }).slice(0, -1); add('pain', [patch(gape, on, 0.0014, '#4a1420'), patch(gape.map(([x, y]) => [x * 0.84, Math.max(y, my - 0.0012)] as XY), on, 0.002, '#fbf6ee'), patch(gape.map(([x, y]) => [x * 0.6, Math.min(y + 0.001, my - 0.0072)] as XY), on, 0.002, '#c8505a')]);

  return { head: mergeGeometries(parts), eyes: mergeGeometries(A).translate(0, -EYE_Y, 0), lids: mergeGeometries(L), brows: [brows[0], brows[1]], mouths, eh, bx };
}

/** Cejas (giro, altura) y apertura del ojo de cada ánimo. */
const MOODS: Record<Mood, [number, number, number]> = { normal: [0, 0, 1], fierce: [0.2, -0.0046, 0.8], pain: [-0.3, 0.0005, 0.36], calm: [-0.1, 0.0015, 0.07] };
export function buildHead(col: Colors, f: Face = {}, scale = 1, lite = false): HeadModel {
  const G = once(`cabeza ${lite} ${JSON.stringify([col, f])}`, () => carve(col, f, lite)), group = new THREE.Group(), body = toon({ vertexColors: true, rim: 0.22, patch: SKIN, key: 'piel' }), hairM = toon({ vertexColors: true, rim: 0.2 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.scale.set(scale, scale * (f.long ?? 1), scale); const add = (g: THREE.BufferGeometry, m: THREE.Material, fine = false) => { const o = new THREE.Mesh(g, m); o.userData.fine = fine; group.add(o); return o; };
  const head = withOutline(new THREE.Mesh(G.head, body), 0.62); head.castShadow = head.receiveShadow = true; group.add(head);
  // Ojos, párpados y boca van en una malla cada uno; las cejas, por separado porque giran al revés.
  const eyes = add(G.eyes, lit), lids = add(G.lids, hairM), brows = G.brows.map((g, i) => { const b = add(g, hairM, true); b.position.x = (i ? -1 : 1) * G.bx; return b; }), mouth = add(G.mouths.normal, lit, true); let shut = 0, mood: Mood = 'normal';
  const pose = () => { const [turn, dy, op] = MOODS[mood], open = Math.max(0.05, op * (1 - shut)); eyes.scale.y = open; eyes.position.y = EYE_Y - (1 - open) * G.eh * 0.28; lids.position.y = -(1 - open) * G.eh * 1.12; brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * -turn; b.position.y = BROW_Y + dy - shut * 0.0012; }); mouth.geometry = G.mouths[mood]; };
  pose(); return { group, materials: [body], blink(v) { if (v !== shut) { shut = v; pose(); } }, expression(m) { if (m !== mood) { mood = m; pose(); } } };
}
