// La Calamidad: el «ángel» de RE·IMAGE en tres dimensiones. Un ojo colosal en
// un círculo perfecto de carne, dos ruedas negras y blancas llenas de ojos, dos
// alas de fuego rotas, corona de púas, tentáculos en espejo, líquido negro que
// gotea y, detrás, círculos mágicos con runas. Medidas en radios del cuerpo;
// mira hacia +z. Los colores se escriben tal cual se ven (sin convertir): se
// dibuja en una textura aparte que el cielo compone (`CalamitySky`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Mien {
  /** 0 rojiza … 1 morada. */ tone: number;
  /** Rombo, estrella de tres puntas o de cuatro. */ pupil: 1 | 2 | 3;
  /** Párpados: 0 cerrada, 1 abierta. No parpadea nunca. */ open: number;
  /** Pupila abierta de par en par. */ dilate: number;
  /** Tamaño de las alas. */ wings: number;
  cracked: boolean; look: { x: number; y: number };
}
export const CALM: Mien = { tone: 0, pupil: 1, open: 1, dilate: 0, wings: 1, cracked: false, look: { x: 0, y: 0 } };

type RGB = [number, number, number];
const RED = { light: [255, 150, 128], skin: [206, 62, 44], dark: [112, 20, 34], vein: [84, 8, 24], glow: [255, 72, 48], lid: [150, 34, 40], iris: [255, 92, 26], bone: [242, 222, 206] } as Record<string, RGB>;
const PURPLE = { light: [214, 168, 255], skin: [122, 58, 196], dark: [44, 14, 84], vein: [26, 6, 56], glow: [176, 72, 255], lid: [86, 36, 150], iris: [214, 46, 255], bone: [226, 214, 240] } as Record<string, RGB>;
const v3 = (c: RGB) => `vec3(${c.map((v) => (v / 255).toFixed(4)).join(', ')})`;
/** Paleta en el sombreador: cada color va del rojo al morado con `tone`. */
const PAL = Object.keys(RED).map((k) => `#define P_${k} mix(${v3(RED[k])}, ${v3(PURPLE[k])}, tone)`).join('\n') + '\n';
const PI = Math.PI;

/** Pieza pintada con dos nombres de la paleta (de la base a la punta) y, si es de un tentáculo, su ondulación. */
type Shade = keyof typeof RED | 'black' | 'coal' | 'splinter';
const SHADES: Record<string, RGB> = { black: [8, 3, 12], coal: [44, 20, 22], splinter: [232, 216, 200] };
interface Sway { ox: number; oy: number; dx: number; dy: number; len: number; amp: number; seed: number }
class Kit {
  private list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, f: (p: THREE.Vector3) => [Shade, Shade, number], sway?: Sway): void {
    const q = g.index ? g.toNonIndexed() : g, P = q.getAttribute('position'), n = P.count, a = new Float32Array(n * 3), b = new Float32Array(n * 3), w = new Float32Array(n * 4), V = new THREE.Vector3(); q.computeVertexNormals();
    const pick = (s: Shade, purple: boolean) => SHADES[s] ?? (purple ? PURPLE : RED)[s];
    for (let i = 0; i < n; i++) {
      V.fromBufferAttribute(P, i); const [s0, s1, k] = f(V), t = Math.max(0, Math.min(1, k)); for (let c = 0; c < 3; c++) { a[i * 3 + c] = (pick(s0, false)[c] * (1 - t) + pick(s1, false)[c] * t) / 255; b[i * 3 + c] = (pick(s0, true)[c] * (1 - t) + pick(s1, true)[c] * t) / 255; }
      if (sway) { const s = ((V.x - sway.ox) * sway.dx + (V.y - sway.oy) * sway.dy) / sway.len; w.set([Math.max(0, s), sway.seed, -sway.dy * sway.amp, sway.dx * sway.amp], i * 4); }
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', P); o.setAttribute('normal', q.getAttribute('normal')); o.setAttribute('ca', new THREE.BufferAttribute(a, 3)); o.setAttribute('cb', new THREE.BufferAttribute(b, 3)); o.setAttribute('sway', new THREE.BufferAttribute(w, 4)); this.list.push(o);
  }
  build(): THREE.BufferGeometry { return mergeGeometries(this.list)!; }
}
/** Púa de hueso: base en p, hacia d. */
function thorn(k: Kit, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, half: number, sway?: Sway): void {
  const D = new THREE.Vector3(dx, dy, dz).normalize(), g = new THREE.ConeGeometry(half, len, 7, 5).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D)).translate(x, y, z), O = new THREE.Vector3(x, y, z);
  k.add(g, (p) => { const s = p.clone().sub(O).dot(D) / len; return s < 0.35 ? ['dark', 'bone', s / 0.35] : ['bone', 'black', (s - 0.35) / 0.65 * 0.85]; }, sway);
}
function tentacle(k: Kit, a: number, len: number, width: number, seed: number, amp: number, side: number): void {
  const dx = Math.cos(a) * side, dy = -Math.sin(a), ox = dx * 0.8, oy = dy * 0.8, S: Sway = { ox, oy, dx, dy, len, amp: amp * len, seed }, N = 26, R = 9, z = -0.18, rad = (s: number) => (width * Math.pow(1 - s, 0.85) + 0.024) * 0.5;
  const g = new THREE.CylinderGeometry(1, 1, 1, R, N, true).translate(0, 0.5, 0), P = g.getAttribute('position'); for (let i = 0; i < P.count; i++) { const s = P.getY(i), r = rad(s); P.setXYZ(i, P.getX(i) * r, s * len, P.getZ(i) * r); }
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, 0))).translate(ox, oy, z); k.add(g, (p) => { const s = ((p.x - ox) * dx + (p.y - oy) * dy) / len; return s < 0.7 ? ['skin', 'dark', s / 0.7] : ['dark', 'vein', (s - 0.7) / 0.3]; }, S);
  const at = (s: number, off: number, front: number) => [ox + dx * len * s - dy * off * side, oy + dy * len * s + dx * off * side, z + front] as const;
  for (let i = 1; i < 9; i++) { const s = 0.1 + i * 0.085, r = rad(s), [x, y, q] = at(s, r * 0.5, r * 0.78); k.add(new THREE.SphereGeometry(Math.max(0.012, r * 0.32), 7, 5).translate(x, y, q), () => ['light', 'skin', 0.35], S); }
  for (const [s, o] of [[0.36, 1], [0.66, -1]]) { const [x, y, q] = at(s, rad(s) * o, 0); thorn(k, x, y, q, -dy * o * side * 0.8 + dx * 0.6, dx * o * side * 0.8 + dy * 0.6, 0.1, width * 0.46, rad(s) * 0.55, S); }
  const [x, y, q] = at(0.985, 0, 0); thorn(k, x, y, q, dx, dy, 0, width * 1.25 + len * 0.08, width * 0.42, S);
}

/** Círculo mágico dibujado en un lienzo: anillos, estrella de n puntas y banda de runas. */
function circle(points: number, dark: boolean, size = 1024): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d')!, R = size * 0.47; c.translate(size / 2, size / 2);
  const line = dark ? 'rgba(8,4,12,1)' : 'rgba(255,250,240,1)', halo = dark ? 'rgba(255,255,255,0.28)' : 'rgba(255,240,220,0.22)', turn = Math.floor(points / 2) - (points % 2 ? 0 : 1) || 2;
  const ring = (r: number) => { c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.stroke(); }, poly = (r: number, step: number, a0: number) => { c.beginPath(); for (let i = 0; i <= points; i++) { const a = a0 + ((i * step) % points) / points * PI * 2; if (i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); };
  for (const [col, w] of [[halo, 0.03], [line, 0.012]] as const) { c.strokeStyle = col; c.lineWidth = R * w; ring(R); ring(R * 0.86); ring(R * 0.4); poly(R * 0.86, turn, -PI / 2); poly(R * 0.4, 1, PI / 2); }
  c.strokeStyle = line; c.lineWidth = R * 0.01; for (let i = 0; i < 24; i++) { const k = (i * 7 + 3) % 5, s = R * 0.034; c.save(); c.rotate(i / 24 * PI * 2); c.translate(0, -R * 0.93); c.beginPath(); c.moveTo(-s, -s); c.lineTo(s * (k % 2 ? 1 : 0), s); if (k > 1) { c.moveTo(-s * 0.6, 0); c.lineTo(s * 0.8, -s * (k > 3 ? 1 : 0.2)); } if (k === 4 || k === 0) { c.moveTo(s * 0.2, -s); c.lineTo(s * 0.2, s); } c.stroke(); c.restore(); }
  c.fillStyle = line; for (let i = 0; i < points; i++) { const a = -PI / 2 + i / points * PI * 2; c.beginPath(); c.arc(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, R * 0.025, 0, PI * 2); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}

const LIGHT = 'vec3 L = normalize(vec3(-0.35, 0.62, 0.70));';
/** Alas: dónde se parte cada una y cuánto cae el resto. */
const BREAK = { 1: { at: 0.6, droop: 0.42 }, [-1]: { at: 0.52, droop: 0.32 } } as Record<number, { at: number; droop: number }>, LEN = 2.1, ROOT = [0.82, 0.2], ANG = 0.42;

export class Calamity {
  readonly group = new THREE.Group();
  private U = { t: { value: 0 }, tone: { value: 0 }, open: { value: 1 }, dil: { value: 0 }, phase: { value: 1 }, crack: { value: 0 }, look: { value: new THREE.Vector2() }, wing: { value: 1 }, uRune: { value: null as THREE.Texture | null } };
  private rings: THREE.Group[] = []; private wings: { g: THREE.Group; side: number }[] = []; private discs: THREE.Mesh[] = []; private lids: THREE.Group;

  constructor() {
    const g = this.group, U = this.U, solid = new THREE.ShaderMaterial({
      uniforms: U, vertexShader: 'attribute vec3 ca, cb; attribute vec4 sway; uniform float t, tone; varying vec3 c, n; void main(){ c = mix(ca, cb, tone); n = normalize(normalMatrix * normal); vec3 p = position; float o = sin(t * 1.7 + sway.y + sway.x * 3.4) * sway.x; p.xy += sway.zw * o; p.z += length(sway.zw) * cos(t * 1.3 + sway.y * 2.0 + sway.x * 2.6) * sway.x * 0.8; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: `varying vec3 c, n; void main(){ ${LIGHT} vec3 N = normalize(n); float d = dot(N, L), k = mix(0.62, 1.0, smoothstep(-0.1, 0.25, d)) + 0.16 * smoothstep(0.72, 0.8, d); k *= mix(0.42, 1.0, smoothstep(0.12, 0.34, N.z)); gl_FragColor = vec4(min(c * k, 1.0), 1.0); }`,
    });
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = g, order = 5) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; parent.add(o); return o; };

    // --- Resplandor y círculos mágicos ---
    const card = (tex: THREE.Texture | null, a: number, r: number, z: number, order: number) => mesh(new THREE.PlaneGeometry(r * 2, r * 2).translate(0, 0, z), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, m: { value: tex }, a: { value: a } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: tex ? 'varying vec2 u; uniform sampler2D m; uniform float a; void main(){ vec4 k = texture2D(m, u); gl_FragColor = vec4(k.rgb, 1.0) * k.a * a; }' : `${PAL} varying vec2 u; uniform float a, tone; void main(){ float r = length(u - 0.5) * 2.0, k = a * smoothstep(1.0, 0.18, r); gl_FragColor = vec4(P_glow * k, k); }`,
    }), g, order);
    card(null, 0.42, 2.9, -1.1, 0); this.discs = [card(circle(7, false), 0.5, 2.2 / 0.94, -1, 1), card(circle(6, true), 0.62, 1.65 / 0.94, -0.95, 2), card(circle(9, true), 0.3, 2.6 / 0.94, -1.02, 1)];

    // --- Corona, tentáculos y aros del cuerpo ---
    const k = new Kit(); for (let i = -2; i <= 2; i++) { const a = PI / 2 - i * 0.26, len = 0.55 - Math.abs(i) * 0.09; thorn(k, Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0.05, Math.cos(a), Math.sin(a), 0, len, 0.088); }
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) tentacle(k, PI / 2 - 0.25 - i * 0.32, 1.75 - i * 0.25, 0.24 - i * 0.03, i * 1.3, 0.13, s); tentacle(k, PI / 2, 1.95, 0.28, 0, 0.05, 1);
    k.add(new THREE.TorusGeometry(1.0, 0.038, 8, 96), () => ['black', 'black', 0]); k.add(new THREE.TorusGeometry(1.065, 0.012, 6, 96), () => ['splinter', 'bone', 0.5]); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; k.add(new THREE.SphereGeometry(0.03, 8, 6).translate(Math.cos(a) * 1.065, Math.sin(a) * 1.065, 0.02), () => ['splinter', 'bone', 0.2]); }
    mesh(k.build(), solid);

    // --- Cuerpo y ojo: todo en el sombreador, sobre una esfera ---
    U.uRune.value = circle(5, true, 512);
    mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({
      uniforms: U, vertexShader: 'varying vec3 p, n; void main(){ p = position; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${PAL} uniform float t, tone, open, dil, phase, crack; uniform vec2 look; uniform sampler2D uRune; varying vec3 p, n;
        float seg(vec2 a, vec2 b, vec2 q){ vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0)); }
        float star(vec2 q, float k, float R0, float R1){ float s = 3.14159 / k, a = mod(atan(q.x, q.y) + s, 2.0 * s) - s; vec2 u = length(q) * vec2(cos(a), abs(sin(a))), A = vec2(R0, 0.0), B = R1 * vec2(cos(s), sin(s)), e = B - A; return ((u.x - A.x) * e.y - (u.y - A.y) * e.x) / length(e); }
        void main(){
          ${LIGHT} vec3 N = normalize(n); vec2 q = p.xy; float d = length(q - vec2(-0.25, 0.35));
          vec3 c = mix(P_light, P_skin, smoothstep(0.05, 0.62, d)); c = mix(c, P_dark, smoothstep(0.55, 1.18, d)); c *= mix(0.8, 1.0, smoothstep(0.0, 0.35, dot(N, L)));
          // Venas en espejo, que laten
          vec2 m = vec2(abs(q.x), q.y); float beat = 0.45 + 0.3 * sin(t * 3.2);
          for (int i = 0; i < 4; i++) { float a = 1.5708 - (float(i) + 0.5) * 0.75; vec2 A = vec2(cos(a), sin(a)), B = vec2(cos(a - 0.2), sin(a - 0.2)) * 0.84, C = vec2(cos(a) * 0.72, sin(a) * 0.62); c = mix(c, P_vein, smoothstep(0.022, 0.008, min(seg(A, B, m), seg(B, C, m))) * beat); }
          if (crack > 0.5) for (int i = 0; i < 3; i++) { float a = 1.5708 - (float(i) + 0.6) * 0.95, f = float(i); vec2 A = vec2(cos(a), sin(a)), B = A * 0.88 + vec2(sin(f * 5.0 + 2.0), cos(f * 3.0 + 1.0)) * 0.06, C = A * 0.76 - vec2(sin(f * 4.0), cos(f * 2.0)) * 0.07; c = mix(c, mix(P_glow, vec3(1.0), 0.35), smoothstep(0.034, 0.01, min(seg(A, B, m), seg(B, C, m))) * (0.7 + 0.3 * sin(t * 9.0))); }
          float up = step(0.0, p.z), o = max(0.045, open); vec2 E = vec2(0.72, 0.5 * o); float e = length(q / E), px = fwidth(e) * 0.8, in1 = smoothstep(1.0 + px, 1.0 - px, e) * up;
          // Cuenca en sombra alrededor de los párpados
          c = mix(c, P_vein, smoothstep(1.55, 1.0, e) * 0.55 * up);
          vec3 s = mix(vec3(1.0, 0.965, 0.90), vec3(0.965, 0.862, 0.784), smoothstep(0.3, 0.85, e)); s = mix(s, P_skin, smoothstep(0.86, 1.04, e));
          for (int i = 0; i < 4; i++) { float a = -0.9 + float(i) * 0.6; vec2 A = vec2(cos(a), sin(a)) * E; s = mix(s, P_glow, smoothstep(0.012, 0.004, seg(A, A * 0.62, m)) * 0.5); }
          s *= mix(0.62, 1.0, smoothstep(0.0, 0.34, (E.y * sqrt(max(0.0, 1.0 - q.x * q.x / (E.x * E.x))) - q.y))); // sombra del párpado
          vec2 g = q - look * vec2(0.2, 0.1); float r = length(g), IR = 0.42 + 0.05 * dil, w = fwidth(r);
          vec3 ir = mix(phase > 1.5 ? vec3(1.0, 0.97, 0.63) : vec3(1.0, 0.886, 0.227), P_iris, smoothstep(0.05, IR * 0.55, r)); ir = mix(ir, P_vein, smoothstep(IR * 0.55, IR, r)); ir *= 0.93 + 0.12 * sin(atan(g.y, g.x) * 34.0 + sin(r * 40.0));
          float ro = -t * 0.5; vec2 rq = mat2(cos(ro), -sin(ro), sin(ro), cos(ro)) * g / (IR * 0.82 / 0.94); ir = mix(ir, vec3(0.04, 0.02, 0.05), texture2D(uRune, rq * 0.5 + 0.5).a * step(max(abs(rq.x), abs(rq.y)), 1.0) * 0.4);
          float D; if (phase < 1.5) { float pw = 0.075 + 0.02 * sin(t * 2.0) + 0.18 * dil, ph = 0.38 + 0.04 * dil; D = (abs(g.x) / pw + abs(g.y) / ph - 1.0) * pw * ph / length(vec2(pw, ph)); } else if (phase < 2.5) { float R0 = 0.36 + 0.015 * sin(t * 3.0) + 0.07 * dil; D = star(g, 3.0, R0, R0 * (0.3 + 0.12 * dil)); } else { float R0 = 0.37 + 0.02 * sin(t * 2.5) + 0.06 * dil; D = star(g, 4.0, R0, R0 * (0.2 + 0.15 * dil)); }
          ir = mix(ir, vec3(0.07, 0.016, 0.055), smoothstep(w, -w, D)); s = mix(s, ir, smoothstep(IR + w, IR - w, r)); s = mix(s, vec3(0.07, 0.016, 0.055), smoothstep(0.022 + w, 0.012, abs(r - IR)) * 0.8);
          s = mix(s, vec3(1.0), smoothstep(0.055, 0.045, length(g - vec2(-0.14, 0.16))) * 0.85 + smoothstep(0.028, 0.02, length(g - vec2(0.13, -0.13))) * 0.45);
          c = mix(c, s, in1);
          // Lágrimas negras: una por lado, del párpado al borde
          vec2 T0 = vec2(0.396, -E.y * 0.83), T1 = vec2(0.46, T0.y - 0.24), T2 = vec2(0.5, -0.88); float td = min(seg(T0, T1, m), seg(T1, T2, m)); c = mix(c, vec3(0.02, 0.004, 0.04), smoothstep(0.03, 0.018, td) * up * (1.0 - in1)); c = mix(c, vec3(0.62, 0.52, 0.82), smoothstep(0.010, 0.002, min(seg(T0 + vec2(0.012, 0.0), T1 + vec2(0.012, 0.0), m), seg(T1 + vec2(0.012, 0.0), T2 + vec2(0.012, 0.0), m))) * 0.35 * up * (1.0 - in1));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    // Párpados con grosor, apoyados en la esfera
    this.lids = new THREE.Group(); g.add(this.lids); const lid = new Kit(); for (const [R, col] of [[0.056, 'lid'], [0.026, 'black']] as const) { const o = col === 'lid' ? 1.075 : 1.0, pts = Array.from({ length: 72 }, (_, i) => { const a = i / 72 * PI * 2, x = Math.cos(a) * 0.72 * o, y = Math.sin(a) * 0.5 * o; return new THREE.Vector3(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y)) + (col === 'lid' ? 0.0 : 0.035)); }); lid.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 144, R, 8, true), () => [col, col === 'lid' ? 'dark' : 'black', 0.15]); } mesh(lid.build(), solid, this.lids, 6);

    // --- Ruedas con ojos ---
    const band = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u = uv; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; varying vec3 n; void main(){ float y = abs(u.y - 0.5) * 2.0, w = fwidth(y), l = smoothstep(0.10 + w, 0.10, abs(y - 0.72)), a = u.x * 16.0, k = abs(fract(a) - 0.5); float dot0 = smoothstep(0.06, 0.045, length(vec2(k * 0.52, (u.y - 0.5) * 0.17))); vec3 c = mix(vec3(0.05, 0.02, 0.065), vec3(1.0, 0.98, 0.94), max(l, dot0)); gl_FragColor = vec4(c * (0.62 + 0.38 * abs(normalize(n).z)), 1.0); }' });
    const eyes = new THREE.ShaderMaterial({ uniforms: { ...U, id: { value: 0 } }, vertexShader: 'attribute float id; varying float vi; varying vec3 n; varying vec2 q; void main(){ vi = id; n = normalize(normalMatrix * normal); q = n.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `${PAL} uniform float t, tone; varying float vi; varying vec3 n; varying vec2 q; void main(){ float b = clamp(sin(t * 1.1 + vi * 2.3) * 5.0 + 4.0, 0.08, 1.0), e = length(q / vec2(0.98, 0.62 * b)); vec2 g = q - vec2(sin(t * 0.7 + vi) * 0.22, 0.0); vec3 c = vec3(1.0, 0.965, 0.92); c = mix(c, P_iris, smoothstep(0.46, 0.42, length(g))); c = mix(c, vec3(0.07, 0.016, 0.055), smoothstep(0.03, -0.03, abs(g.x) / 0.16 + abs(g.y) / 0.42 - 1.0)); c = mix(c, vec3(0.05, 0.01, 0.05), smoothstep(0.9, 1.0, e)); gl_FragColor = vec4(c, 1.0); }` });
    for (const s of [1, -1]) {
      const h = new THREE.Group(), spin = new THREE.Group(), A = 1.32, W = 0.075; h.rotation.z = s * PI / 4; h.add(spin); g.add(h); this.rings.push(spin); const G = new THREE.CylinderGeometry(A, A, W * 2, 128, 1, true).rotateX(PI / 2), G2 = new THREE.RingGeometry(A - 0.055, A + 0.055, 128, 1); { const U2 = G2.getAttribute('uv'), P2 = G2.getAttribute('position'); for (let i = 0; i < U2.count; i++) U2.setXY(i, (Math.atan2(P2.getY(i), P2.getX(i)) / PI / 2 + 1) % 1, (Math.hypot(P2.getX(i), P2.getY(i)) - A + 0.055) / 0.11); } mesh(G, band, spin); mesh(G2, band, spin);
      const E = 6, list = Array.from({ length: E }, (_, i) => { const a = i / E * PI * 2, o = new THREE.SphereGeometry(0.086, 14, 10).translate(Math.cos(a) * A, Math.sin(a) * A, 0); o.setAttribute('id', new THREE.BufferAttribute(new Float32Array(o.getAttribute('position').count).fill(i + (s > 0 ? 0 : 7)), 1)); return o; }), roll = new THREE.Group(); spin.add(roll); roll.name = 'roll'; mesh(mergeGeometries(list)!, eyes, roll);
    }

    // --- Alas de fuego, rotas cada una por su sitio ---
    const fire = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: 'attribute vec4 fe; attribute vec2 nd; uniform float t; varying vec2 u; varying float row; void main(){ u = uv; row = fe.x; float f = uv.y; vec3 p = position; float wob = sin(t * 11.0 + fe.y * 2.3 + fe.x) * 0.09 * f * f, grow = 0.06 * sin(t * 9.0 + fe.y * 1.3 + fe.x * 2.0) + 0.03 * sin(t * 23.0 + fe.y * 3.1); p.xy += nd * wob + fe.zw * grow * f; p.z += sin(t * 2.2 + fe.y * 0.7) * 0.05 * f; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: `uniform float tone; varying vec2 u; varying float row; void main(){ vec3 core = vec3(1.0, 0.965, 0.784), mid = mix(vec3(1.0, 0.667, 0.157), vec3(0.863, 0.431, 1.0), tone), outer = mix(vec3(1.0, 0.235, 0.078), vec3(0.51, 0.118, 1.0), tone), dark = mix(outer, vec3(0.078, 0.016, 0.04), 0.5); float k = row / 3.0, f = u.y, e = abs(u.x * 2.0 - 1.0); vec3 a = mix(core, mid, 0.35 + 0.4 * (1.0 - k)), b = mix(mid, outer, 0.3 + 0.3 * (1.0 - k)); if (row < 0.5) a = dark; vec3 c = f < 0.4 ? mix(a, b, f / 0.4) : mix(b, outer, (f - 0.4) / 0.6); c = mix(c, core, smoothstep(0.16, 0.05, e) * 0.55 * smoothstep(0.78, 0.3, f)); c = mix(c, dark, smoothstep(0.72, 0.92, e) * 0.62); gl_FragColor = vec4(c, 1.0); }` });
    for (const side of [1, -1]) {
      const br = BREAK[side], h = new THREE.Group(), B = [LEN * br.at, 0], D = [Math.cos(br.droop), -Math.sin(br.droop)], at = (s: number) => (s <= br.at ? [LEN * s, 0] : [B[0] + D[0] * LEN * (s - br.at), B[1] + D[1] * LEN * (s - br.at)]), pos: number[] = [], uv: number[] = [], fe: number[] = [], nd: number[] = [], back = (s: number) => -0.16 - s * s * 0.34;
      [[1, 0.62], [0.82, 0.48], [0.62, 0.36], [0.42, 0.24]].forEach(([lk, fw], row) => {
        const n = 13 - row * 2; for (let i = n - 1; i >= 0; i--) {
          if (((i * 5 + row * 3 + (side > 0 ? 1 : 4)) % 11) === 0) continue; // plumas arrancadas
          const s = 0.12 + i / (n - 1) * 0.88, sb = s * lk + (1 - lk) * 0.06, [bx, by] = at(sb), fl = LEN * (0.45 + 0.55 * s) * fw * 1.7, fa = -(1.45 - s * 0.95 + (sb > br.at ? br.droop * 0.8 : 0)), dx = Math.cos(fa), dy = Math.sin(fa), w = 0.15 * (1.2 - row * 0.15) * 1.1, z = back(sb) + row * 0.075 + i * 0.004, S = 7;
          const P = (f: number, e: number) => { const q = ((1 - f) ** 2 * 0.4 + 2.1 * f * (1 - f)) * 1.25, x = bx + dx * fl * f - dy * w * q * e, y = by + dy * fl * f + dx * w * q * e; return [x, y, z - f * f * 0.12 + (1 - Math.abs(e)) * 0.03]; };
          for (let j = 0; j < S; j++) for (const [e0, e1] of [[-1, 0], [0, 1]]) { const f0 = j / S, f1 = (j + 1) / S, q = [[f0, e0], [f0, e1], [f1, e1], [f0, e0], [f1, e1], [f1, e0]]; for (const [f, e] of q) { pos.push(...P(f, e)); uv.push(e * 0.5 + 0.5, f); fe.push(row, i, dx * fl, dy * fl); nd.push(-dy, dx); } }
        }
      });
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('fe', new THREE.Float32BufferAttribute(fe, 4)); G.setAttribute('nd', new THREE.Float32BufferAttribute(nd, 2)); mesh(G, fire, h, 3);
      // Hueso carbonizado, partido en dos, con astillas y brea en la rotura
      const b = new Kit(), bone = (s0: number, s1: number) => { const [x0, y0] = at(s0), [x1, y1] = at(s1), l = Math.hypot(x1 - x0, y1 - y0); b.add(new THREE.CylinderGeometry(0.026 + 0.018 * (1 - s1), 0.03 + 0.024 * (1 - s0), l, 8, 3).rotateZ(Math.atan2(y1 - y0, x1 - x0) - PI / 2).translate((x0 + x1) / 2, (y0 + y1) / 2, 0.14 + (back(s0) + back(s1)) / 2), () => ['coal', 'black', 0.3]); for (let q = 0; q < 9; q++) { const s = s0 + (s1 - s0) * (q + 0.5) / 9, [x, y] = at(s); thorn(b, x, y + 0.02, 0.14 + back(s), 0.35, 1, 0, 0.075 + 0.03 * Math.sin(q * 7), 0.024); } }; bone(0, br.at - 0.015); bone(br.at + 0.025, 1);
      for (let q = 0; q < 4; q++) { const a = -0.9 + q * 0.6; b.add(new THREE.ConeGeometry(0.02, 0.14, 5).translate(0, 0.07, 0).rotateZ(a - PI / 2).translate(B[0] - 0.02, B[1], 0.16 + back(br.at)), () => ['splinter', 'bone', 0.3]); } b.add(new THREE.SphereGeometry(0.06, 10, 8).scale(1.1, 0.8, 0.8).translate(B[0], B[1] - 0.02, 0.15 + back(br.at)), () => ['black', 'black', 0]); mesh(b.build(), solid, h, 4);
      const drop = [[B[0], B[1] - 0.05, 3], [at(1)[0], at(1)[1] - 0.02, 8]]; h.userData.drops = drop; h.scale.x = side; h.position.set(side * ROOT[0], ROOT[1], -0.1); g.add(h); this.wings.push({ g: h, side });
    }

    // --- Líquido negro: hilo que cuelga y gota que cae ---
    const ink: THREE.BufferGeometry[] = [], drip = (x: number, y: number, z: number, seed: number) => { const s = new THREE.SphereGeometry(1, 9, 7), c = new THREE.CylinderGeometry(0.018, 0.03, 1, 6, 1, true).translate(0, -0.5, 0); for (const [o, kind] of [[s, 1], [c, 0]] as const) { const n = o.getAttribute('position').count, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) d.set([x, y, z, seed + kind * 1000], i * 4); o.setAttribute('dr', new THREE.BufferAttribute(d, 4)); ink.push(o); } };
    for (const { g: h, side } of this.wings) for (const [x, y, s] of h.userData.drops as number[][]) { const c = Math.cos(ANG), q = Math.sin(ANG); drip(side * (ROOT[0] + x * c - y * q), ROOT[1] + x * q + y * c, 0, s + (side > 0 ? 0 : 11)); } for (const s of [1, -1]) drip(s * 0.5, -0.87, 0.32, 31 + s);
    mesh(mergeGeometries(ink)!, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'attribute vec4 dr; uniform float t, open; varying vec3 n; void main(){ n = normalize(normalMatrix * normal); float kind = step(500.0, dr.w), seed = dr.w - kind * 1000.0, P = 1.4 + mod(seed, 7.0) * 0.13, ph = fract((t + seed * 0.37) / P), hang = 0.1 + 0.07 * sin(t * 2.0 + seed); vec3 p = position; if (kind < 0.5) p.y *= hang; else if (ph < 0.5) { float r = 0.05 * (0.4 + ph * 2.0); p *= vec3(r, r * (1.0 + ph), r); p.y -= hang + r; } else { float k = (ph - 0.5) * P; p *= vec3(0.036, 0.085, 0.036) * (1.0 - (ph - 0.5) * 1.6); p.y -= hang + 0.1 + 10.4 * k * k; } gl_Position = projectionMatrix * modelViewMatrix * vec4(p + dr.xyz, 1.0); }', fragmentShader: 'varying vec3 n; void main(){ float s = smoothstep(0.86, 0.93, dot(normalize(n), normalize(vec3(-0.5, 0.6, 0.62)))); gl_FragColor = vec4(mix(vec3(0.02, 0.004, 0.04), vec3(0.78, 0.67, 1.0), s * 0.55), 1.0); }' }), g, 7);
  }

  update(t: number, m: Mien): void {
    const U = this.U; U.t.value = t; U.tone.value = m.tone; U.open.value = m.open; U.dil.value = m.dilate; U.phase.value = m.pupil; U.crack.value = m.cracked ? 1 : 0; U.look.value.set(m.look.x, m.look.y);
    this.group.position.y = Math.sin(t * 0.8) * 0.04; this.lids.scale.y = Math.max(0.06, m.open); this.discs[0].rotation.z = -t * 0.12; this.discs[1].rotation.z = t * 0.22; this.discs[2].rotation.z = -t * 0.3; this.discs[2].visible = m.cracked;
    this.rings.forEach((r, i) => { r.rotation.x = t * 0.8 * (i ? 1 : 1) + (i ? 0.55 : 0); (r.getObjectByName('roll') as THREE.Group).rotation.z = t * 0.45 * (i ? -1 : 1); });
    // Baten a destiempo, con algún espasmo
    for (const { g, side } of this.wings) { const jerk = 0.14 * Math.pow(Math.max(0, Math.sin(t * 0.63 + side * 0.8)), 14), a = ANG + Math.sin(t * 1.35 * (side > 0 ? 1 : 0.83) + (side > 0 ? 0 : 1.7)) * 0.08 + jerk; g.rotation.z = side * a; g.rotation.y = side * (0.12 + Math.sin(t * 1.35 * (side > 0 ? 1 : 0.83) + (side > 0 ? 0.6 : 2.3)) * 0.16); g.scale.set(side * m.wings, m.wings, m.wings); }
  }
}

/** Medio lado de la textura, en radios, y centro: caben alas, runas y tentáculos. */
export const SPAN = 4.3, DROP = 0.45;
/** La dibuja aparte, con fondo transparente, para que el cielo la componga entre las nubes. */
export class CalamitySky {
  readonly model = new Calamity(); readonly mien: Mien = { ...CALM, look: { x: 0, y: 0 } };
  readonly target = new THREE.WebGLRenderTarget(512, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(2 * Math.atan(SPAN / 16) * 180 / PI, 1, 1, 40); private at = -1; private old = new THREE.Color();
  constructor() { this.scene.add(this.model.group); this.cam.position.set(0, -DROP, 16); }
  /** `every`: segundos entre dibujos (a diario basta con pocos por segundo). */
  draw(r: THREE.WebGLRenderer, t: number, size: number, every: number): void {
    if (this.target.width !== size) this.target.setSize(size, size); else if (Math.abs(t - this.at) < every) return; this.at = t; this.model.update(t, this.mien);
    const was = r.getRenderTarget(), auto = r.autoClear, a = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.getClearColor(this.old); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.target); r.setClearColor(0x000000, 0); r.autoClear = true; r.render(this.scene, this.cam); r.setRenderTarget(was); r.setClearColor(this.old, a); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}
