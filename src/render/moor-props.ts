// Objetos del Páramo: pared cuarteada, portón de huesos, peñascos, dunas que
// tapan un paso, caracolas, bolos y Canto. Y, en movimiento: el remolino de
// arena y la sombra del aguijón. También Grum, que es un troll pero saluda.
import * as THREE from 'three';
import { clamp, damp, dampAngle, easeOut, smooth, wrap, yawOf } from '../core/math.ts';
import { CONFIG as C } from '../data/config.ts';
import { hash } from '../data/terrain.ts';
import type { Scorpion } from '../sim/enemies/wasteland.ts';
import type { Game } from '../sim/game.ts';
import type { NpcDef } from '../sim/level.ts';
import type { Prop } from '../sim/props.ts';
import { once } from './geometry.ts';
import { wheelModel } from './moor-buildings.ts';
import { buildArmadillo, buildTroll, poseArmadillo, type TrollParts } from './moor-view.ts';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';
import { column, halo, type View } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

const PI = Math.PI, BONE = '#efe4cc', BONE2 = '#d2c09c', WOOD = '#6b4a34', SAND = '#e6b878', SANDHI = '#fbe0ac';
const solid = () => toon({ vertexColors: true, rim: 0.4 });
const mesh = (k: StaticKit, outline = 0): THREE.Mesh => { const o = new THREE.Mesh(k.build(), solid()); o.castShadow = o.receiveShadow = true; return outline ? withOutline(o, outline) : o; };

/** Trozos que salen despedidos y caen al abrir un paso. */
function shatter(parts: THREE.Object3D[], since: number, r: number): void { const t = since; parts.forEach((m, i) => { const a = hash(i, 71) * 6.28, v = 3 + hash(i, 72) * 5, u = m.userData as { x: number; y: number; z: number }; m.position.set(u.x + Math.sin(a) * v * t * r * 0.3, u.y + (5 + hash(i, 73) * 5) * t - 13 * t * t, u.z + Math.cos(a) * v * t * r * 0.3); m.rotation.set(t * v, t * v * 0.7, i); m.scale.setScalar(Math.max(0.01, 1 - t / 1.1)); }); }
export const moorProps = (): Partial<Record<Prop['def']['kind'], (p: Prop) => View>> => ({
  /** Pared cuarteada: bloques de basalto con luz de día por las grietas. */
  breach(p) {
    const g = new THREE.Group(), W = p.def.r! * 2, H = p.def.h! + 2, parts: THREE.Mesh[] = [], light = new THREE.Group(); g.rotation.y = p.def.yaw ?? 0; for (let i = 0; i < 26; i++) { const k = new StaticKit(), x = (hash(i, 1) - 0.5) * W, y = hash(i, 2) * H - 0.4; k.add(new THREE.DodecahedronGeometry(1.25 + hash(i, 3) * 0.7).scale(1.1, 0.95, 0.8), i % 3 ? '#54454a' : '#6a5856', [0, 0, 0], [i, i * 2, i], { top: '#87756f', jitter: 0.1 }); const m = mesh(k); m.position.set(x, y, (hash(i, 4) - 0.5) * 0.9); m.userData = { x, y, z: m.position.z }; parts.push(m); g.add(m); }
    for (let i = 0; i < 4; i++) { const h = halo('#ffe2b0', 1.8 + i * 0.4, 0.4); h.position.set((hash(i, 9) - 0.5) * W * 0.6, 1.4 + i * 1.9, 0.9); light.add(h); } g.add(light); return { g, update(_d, t, o) { g.visible = !o.on || o.since < 1.1; if (o.on) { light.visible = false; shatter(parts, o.since, 5); } else light.children.forEach((h, i) => { (h as THREE.Sprite).material.opacity = 0.3 + 0.12 * Math.sin(t * 1.7 + i); }); } };
  },
  /** Portón de costillas y colmillos: se levanta por el lado sur. */
  bonegate(p) {
    const g = new THREE.Group(), R = p.def.r!, k = new StaticKit(), side = new StaticKit(), leaf = new THREE.Group(); g.rotation.y = p.def.yaw ?? 0; const n = 13; for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * R * 1.7, h = 5.6 + Math.sin((i / (n - 1)) * PI) * 2.2; k.cyl(0.1, 0.3, h, i % 2 ? BONE : BONE2, [x, h / 2 - 0.4, 0], [0.04 * (i % 2 ? 1 : -1), i, 0], 8, { top: '#fffaf0' }); k.add(new THREE.ConeGeometry(0.16, 0.8, 7), BONE, [x, h - 0.1, 0]); } for (const y of [1.5, 3.8]) { k.cyl(0.2, 0.2, R * 1.85, WOOD, [0, y, 0.24], [0, 0, PI / 2], 8); for (let i = 0; i < 7; i++) k.add(new THREE.TorusGeometry(0.28, 0.07, 6, 10), '#cdb07a', [(i - 3) * R * 0.28, y, 0.16], [0, PI / 2, 0]); }
    k.ball(0.95, BONE, [0, 5.1, 0.45], [1, 0.95, 0.9], 14, { top: '#fffaf0' }); k.box(0.95, 0.6, 0.7, BONE, [0, 4.35, 0.75]); for (const s of [-1, 1]) { k.ball(0.27, '#3a2a22', [s * 0.36, 5.1, 1.16], [1, 1.1, 0.6], 9); k.add(new THREE.ConeGeometry(0.2, 1.5, 8), BONE2, [s * 1.2, 5.7, 0.4], [0, 0, -s * 0.9]); k.add(new THREE.ConeGeometry(0.1, 0.5, 6), '#fffaf0', [s * 0.3, 3.95, 1.05], [PI, 0, 0]); } k.box(2.1, 0.8, 0.1, '#9a7552', [-2.6, 2.7, 0.55], [0, 0, 0.09]); for (let i = 0; i < 9; i++) k.box(0.09, 0.3, 0.03, '#3a2a1c', [-3.4 + i * 0.2 + (i > 4 ? 0.12 : 0), 2.63 + i * 0.018, 0.62], [0, 0, (i % 3) * 0.35]); leaf.add(mesh(k, 0.8));
    for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) side.add(new THREE.DodecahedronGeometry(1.15 + hash(i, s + 5) * 0.6), i % 2 ? '#8a6248' : '#6a4a3c', [s * (R * 0.92 + hash(i, 6) * 0.8), i * 1.05, (hash(i, 7) - 0.5)], [i, i * 2, 0], { top: '#c89c74' }); side.add(new THREE.ConeGeometry(0.5, 3, 8), BONE, [s * R * 0.92, 8.4, 0], [0, 0, -s * 0.3]); } g.add(leaf, mesh(side)); return { g, update(_d, _t, o) { const f = o.on ? smooth(clamp(o.since / 1.8, 0, 1)) : 0; leaf.position.y = -f * 8.6; } };
  },
  /** Peñasco redondo encajado; al golpearlo de verdad, salta en pedazos. */
  boulder(p) {
    const g = new THREE.Group(), R = p.def.r!, H = p.def.h!, k = new StaticKit(), r = Math.max(R * 1.02, H * 0.56), geo = new THREE.IcosahedronGeometry(r, 3), P = geo.getAttribute('position'); g.rotation.y = p.def.yaw ?? 0; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1 + (hash(Math.round(x * 2.2), Math.round(y * 2.2) + Math.round(z * 2.2) * 31) - 0.5) * 0.1; P.setXYZ(i, x * f, y * f, z * f * 0.72); } geo.computeVertexNormals(); k.add(geo, '#b97a4c', [0, r * 0.86, 0], undefined, { top: '#e6bc86' }); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(r * (0.99 - i * 0.03), 0.06, 5, 40).scale(1, 1, 0.74), i % 2 ? '#8a4a30' : '#dca670', [0, r * 0.86, 0], [PI / 2 + 0.2, 0.3 * i, 0]);
    // Grietas en forma de armadillo rodando: la pista
    for (let i = 0; i < 9; i++) { const a = i * 0.7; k.sub(() => k.box(0.09, r * (0.3 + hash(i, 4) * 0.35), 0.1, '#5e3422', [0, r * 0.34, 0], [0, 0, 0.2 * (i % 2 ? 1 : -1)]), [0, r * 0.86, r * 0.73], [0, 0, a]); } for (let i = 0; i < 13; i++) { const x = (i / 12 - 0.5) * R * 2; k.add(new THREE.DodecahedronGeometry(0.42 + hash(i, 8) * 0.34), i % 2 ? '#c08450' : '#9a5e3c', [x, 0.12, (hash(i, 9) - 0.5) * 1.6 + 0.4], [i, i, 0], { top: '#e6bc86' }); } const m = mesh(k, 1.2), parts = Array.from({ length: 12 }, (_, i) => { const q = new StaticKit(); q.add(new THREE.DodecahedronGeometry(r * 0.3), i % 2 ? '#b97a4c' : '#8f5636', [0, 0, 0], [i, i, 0], { top: '#e6bc86' }); const o = mesh(q), a = i * 0.52; o.userData = { x: Math.sin(a) * r * 0.5, y: r * (0.4 + (i % 3) * 0.4), z: Math.cos(a) * r * 0.3 }; o.visible = false; g.add(o); return o; }); g.add(m); return { g, update(_d, t, o) { m.visible = !o.on; m.position.x = !o.on && o.since < 0.4 ? Math.sin(t * 70) * 0.05 * (1 - o.since / 0.4) : 0; g.visible = !o.on || o.since < 1.1; if (o.on) for (const q of parts) q.visible = true; if (o.on) shatter(parts, o.since, r); } };
  },
  /** Duna que tapa un paso: la arena sube y se recoloca sola. */
  drift(p) {
    const g = new THREE.Group(), R = p.def.r!, H = p.def.h!, k = new StaticKit(); g.rotation.y = p.def.yaw ?? 0;
    // Una duna de verdad: barlovento largo, cresta ondulada y sotavento a plomo
    { const N = 40, W = R * 1.25, L = R * 1.35, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = (i / N - 0.5) * 2, v = (j / N - 0.5) * 2, x = u * W, crest = 0.12 + Math.sin(u * 3.1 + 0.6) * 0.16, q = v < crest ? smooth(clamp((v + 1) / (1 + crest), 0, 1)) : smooth(clamp((1 - v) / (1 - crest) * 1.15, 0, 1)) ** 1.5, e = smooth(clamp((1 - Math.abs(u)) * 5, 0, 1)); pos.push(x, H * q * e * (0.86 + 0.16 * Math.cos(u * 2.4 + 0.4)) - 0.35 + Math.sin((x * 0.5 + v * L * 2.6)) * 0.035 * q, v * L); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); k.add(q, '#d9a765', [0, 0, 0], undefined, { top: SANDHI, jitter: 0 }); } for (let i = 0; i < 16; i++) { const a = i * 2.4; k.ball(0.14 + hash(i, 5) * 0.16, i % 3 ? '#d09a5e' : '#fff2d6', [Math.sin(a) * R * 0.95, 0.06, Math.cos(a) * R * 1.25], [1.3, 0.6, 1], 7); }
    const m = mesh(k), w = whirl(R * 0.8, H * 1.3); w.visible = true; g.add(m, w); w.material.uniforms.a.value = 0.35; return { g, update(_d, t, o) { const f = o.on ? 1 - easeOut(clamp(o.since / 1.5, 0, 1)) : 1; m.scale.set(1 + (1 - f) * 0.5, Math.max(0.01, f), 1 + (1 - f) * 0.5); m.visible = f > 0.02; w.material.uniforms.t.value = t; w.material.uniforms.a.value = o.on ? (o.since < 1.9 ? 1 - o.since / 1.9 : 0) : 0.22 + 0.08 * Math.sin(t * 0.8); w.visible = w.material.uniforms.a.value > 0.01; w.scale.set(1, o.on ? 1.6 : 1, 1); } };
  },
  /** Caracola fósil: una espiral grande, medio enterrada, que brilla por dentro. */
  shell() {
    const g = new THREE.Group(), k = new StaticKit(), n = 34; for (let i = 0; i < n; i++) { const u = i / n, a = u * PI * 5.2, r = 0.46 * (1 - u) ** 1.1 + 0.03, d = 0.42 * (1 - u) ** 1.05; k.add(new THREE.SphereGeometry(r * 0.62, 11, 8).scale(1, 1, 0.9), i % 4 < 2 ? '#f0d9c0' : '#d8a884', [Math.cos(a) * d, 0.52 + Math.sin(a) * d, (u - 0.2) * 0.66], undefined, { top: '#fff4e6' }); if (i < 16 && i % 2 === 0) k.add(new THREE.ConeGeometry(0.06, 0.2, 6), '#fff0dc', [Math.cos(a) * (d + r * 0.6), 0.52 + Math.sin(a) * (d + r * 0.6), (u - 0.2) * 0.66], [0, 0, a - PI / 2]); } k.add(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.2, 0.5), '#ffb8a8', [0.46, 0.46, -0.18]); for (let i = 0; i < 6; i++) k.ball(0.2, SAND, [Math.sin(i) * 0.55, 0, Math.cos(i) * 0.5], [1.4, 0.5, 1.2], 8, { top: SANDHI });
    const m = mesh(k, 0.7), h = halo('#9fe8f0', 2.6, 0.35), r = [0, 1, 2].map(() => { const q = new THREE.Mesh(once('onda caracola', () => new THREE.RingGeometry(0.9, 1, 34)), new THREE.MeshBasicMaterial({ color: '#bff4ff', transparent: true, depthWrite: false, side: THREE.DoubleSide })); q.position.set(0.3, 0.6, 0); g.add(q); return q; }); h.position.y = 0.6; g.rotation.y = Math.random() * 6; g.add(m, h); return { g, update(_d, t, o) { m.visible = !o.on || o.since < 0.4; h.material.opacity = o.on ? 0 : 0.28 + 0.1 * Math.sin(t * 1.8); r.forEach((q, i) => { const u = (t * 0.35 + i / 3) % 1; q.visible = !o.on; q.scale.setScalar(0.3 + u * 1.5); q.material.opacity = (1 - u) * u * 1.4; q.rotation.y = 0.6; }); } };
  },
  /** Los diez huesos de la bolera. */
  pins(p) {
    const g = new THREE.Group(), geo = once('bolo', () => { const k = new StaticKit(); k.cyl(0.1, 0.13, 0.86, BONE, [0, 0.55, 0], undefined, 9, { top: '#fffaf0' }); for (const s of [-1, 1]) { k.ball(0.15, '#fffaf0', [s * 0.09, 1.02, 0], [1, 1, 1], 9); k.ball(0.17, BONE, [s * 0.1, 0.12, 0], [1, 0.9, 1], 9); } k.cyl(0.14, 0.14, 0.08, '#b8404a', [0, 0.78, 0], undefined, 9); return k.build(); }), all = Array.from({ length: 10 }, () => { const w = new THREE.Group(), m = withOutline(new THREE.Mesh(geo, solid()), 0.7); m.castShadow = true; w.add(m); g.add(w); return w; });
    return { g, update(_d, _t, _o, game) { const B = game.bowling; all.forEach((w, i) => { const q = B.pins[i]; w.position.set(q.x - p.pos.x, (1 - easeOut(B.rack)) * 2.6 + (q.down > 0 ? Math.sin(q.down * PI) * 0.35 + q.down * 0.1 : 0), q.z - p.pos.z); w.rotation.set(0, q.dir, 0); w.children[0].rotation.set(q.down * PI * 0.5, 0, 0); w.children[0].rotation.y = q.down * (i % 2 ? 2 : -2); }); } };
  },
  /** Canto, el armadillo que hace de bola porque quiere. */
  ball(p) {
    const g = new THREE.Group(), A = buildArmadillo(true), h = halo('#ffe9a0', 1.8, 0.25); h.position.y = 0.5; g.add(A.root, h); let curl = 0, yaw = 0; return { g, update(dt, t, _o, game) { const B = game.bowling, near = Math.hypot(game.player.pos.x - B.pos.x, game.player.pos.z - B.pos.z) < 4.5, roll = B.state === 'roll' || B.state === 'settle'; g.position.set(B.pos.x, B.pos.y, B.pos.z); curl = damp(curl, roll || B.state === 'ready' && near ? 1 : 0, roll ? 14 : 5, dt); const to = roll ? B.yaw : B.state === 'back' ? B.yaw : near ? 0 : yawOf(game.player.pos.x - B.pos.x, game.player.pos.z - B.pos.z) * 0.4; yaw = dampAngle(yaw, to, 9, dt); g.rotation.y = yaw; poseArmadillo(A, t, B.spin * 2, B.state === 'back' ? 1 : 0, curl, roll ? B.spin : Math.sin(t * 2) * 0.1, 0); h.material.opacity = B.state === 'ready' ? 0.22 + 0.1 * Math.sin(t * 3) : 0; void p; } };
  },
});
/** La rueda de la caravana, sobre la tarima de los trolls. */
export function wheelProp(): View { const g = new THREE.Group(), w = wheelModel(), b = new THREE.Group(), ray = column(0.8, 10, '#ffe2a0', 5), h = halo('#ffd98a', 3.4, 0.35); b.add(w); g.add(b, ray, h); h.position.y = 1; return { g, update(_d, t, o, game) { const ok = !o.def.needs || !!game.story?.has(o.def.needs); b.visible = !o.on; b.position.y = ok ? 1.15 + Math.sin(t * 1.4) * 0.08 : 0.14; w.rotation.z = ok ? 0 : PI / 2; b.rotation.y = ok ? t * 0.6 : 0; ray.visible = h.visible = ok && !o.on; ray.material.uniforms.t.value = t; } }; }

/** Cilindro de arena que gira: el del amuleto y el de las dunas. */
function whirl(r: number, h: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 0.8, h, 34, 1, true).translate(0, h / 2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 }, uNoise: { value: noiseTexture() } }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: `varying vec2 u; varying vec3 n, v; uniform float t, a; ${noiseGLSL('N')}
    void main(){ float x = u.x * 6.2832, s = N(vec2(cos(x + t * 3.4 + u.y * 2.4), sin(x + t * 3.4 + u.y * 2.4)) * 2.6 + vec2(0.0, u.y * 5.0 - t * 0.7)), s2 = N(vec2(cos(x + t * 5.2), sin(x + t * 5.2)) * 6.0 + u.y * 9.0); float e = 0.35 + 0.65 * (1.0 - abs(dot(normalize(n), normalize(v)))), k = smoothstep(0.42, 0.72, s * 0.7 + s2 * 0.3) * e * smoothstep(0.0, 0.1, u.y) * smoothstep(1.0, 0.45, u.y) * a; if (k < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.74, 0.46, 0.22), vec3(1.0, 0.86, 0.58), s2), k * 0.92);
    #include <colorspace_fragment>
    }` })); m.renderOrder = 6; m.visible = false; return m;
}
export class MoorFx {
  private spin = [whirl(C.amulets.whirlRadius, 2.7), whirl(C.amulets.whirlRadius * 0.62, 2.1)]; private mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private t = 0; private k = 0;
  constructor(scene: THREE.Scene) { const M = () => new THREE.MeshBasicMaterial({ color: '#ff4a2e', transparent: true, depthWrite: false }); this.mark = new THREE.Mesh(new THREE.CircleGeometry(1, 34).rotateX(-PI / 2), M()); this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-PI / 2), M()); this.mark.renderOrder = this.ring.renderOrder = 3; this.mark.visible = this.ring.visible = false; scene.add(...this.spin, this.mark, this.ring); }
  samples(): THREE.Object3D { const g = new THREE.Group(), w = whirl(1, 1); w.visible = true; g.add(w); return g; }
  update(dt: number, g: Game): void {
    this.t += dt; const z = g.zones.find((q) => q.kind === 'arena' && !q.dead), b = g.enemies.find((e) => e.type === 'scorpion' && !e.dead) as Scorpion | undefined; this.k = damp(this.k, z ? Math.min(1, z.life / 0.5) : 0, 9, dt); this.spin.forEach((m, i) => { m.visible = this.k > 0.02; if (!m.visible) return; if (z) m.position.set(z.pos.x, z.pos.y - 0.05, z.pos.z); m.material.uniforms.t.value = this.t * (i ? 1.5 : 1); m.material.uniforms.a.value = this.k * (i ? 0.55 : 0.8); });
    const on = !!b && (b.state === 'mark' || b.state === 'sting'); this.mark.visible = this.ring.visible = on; if (on && b) { const R = C.scorpion.stingRadius, q = clamp(b.timer / C.scorpion.markTime, 0, 1), late = b.timer < C.scorpion.markLock; this.mark.position.set(b.sting.x, b.home.y + 0.07, b.sting.z); this.ring.position.copy(this.mark.position); this.mark.scale.setScalar(R); this.ring.scale.setScalar(R * (1 + q * 1.5)); this.mark.material.opacity = late ? 0.75 : 0.3 + 0.12 * Math.sin(this.t * 20); this.ring.material.opacity = 0.85; }
  }
}

/** Grum: un troll que juega a los bolos. Se comporta como un vecino más. */
export class GrumView {
  readonly m: { group: THREE.Group }; readonly d: NpcDef; private P: TrollParts; private t = 0; private yaw: number; private look = 0; private wave = 0;
  constructor(d: NpcDef) { this.d = d; this.P = buildTroll(true); this.m = { group: this.P.root }; this.yaw = d.yaw; this.P.root.position.set(d.x, d.y, d.z); this.P.root.scale.setScalar(0.92); }
  update(dt: number, g: Game): void {
    const t = (this.t += dt), P = this.P, p = g.player.pos, s = g.story, D = s?.dialog, dx = p.x - this.d.x, dz = p.z - this.d.z, d = Math.hypot(dx, dz), talk = !!D && D.npc === this.d.id && D.shown < D.text.length, inTalk = s?.partner?.id === this.d.id, B = g.bowling, cheer = B.state === 'back' && B.throws.length === 0 || B.state === 'settle' && B.fallen >= 10; this.yaw = dampAngle(this.yaw, inTalk || d < 5 ? yawOf(dx, dz) : B.state === 'roll' ? 0.4 : this.d.yaw, 4, dt); this.look += ((d < 9 ? clamp(wrap(yawOf(dx, dz) - this.yaw), -0.9, 0.9) : 0) - this.look) * Math.min(1, dt * 5); this.wave = damp(this.wave, cheer ? 1 : d < 9 && d > 4.5 && !inTalk && t % 7 < 2 ? 0.6 : 0, 6, dt); const w = this.wave, br = Math.sin(t * 1.9) * 0.02;
    P.root.rotation.y = this.yaw; P.root.position.y = this.d.y + (cheer ? Math.abs(Math.sin(t * 7)) * 0.16 : 0); P.torso.rotation.set(0.16 - w * 0.12, Math.sin(t * 0.7) * 0.05, talk ? Math.sin(t * 3) * 0.04 : 0); P.torso.scale.set(1 - br, 1 + br, 1 - br); P.head.rotation.set(-0.1 + (talk ? Math.sin(t * 5) * 0.06 : 0), this.look, Math.sin(t * 0.9) * 0.08 + (inTalk ? 0.1 : 0)); P.jaw.rotation.x = talk ? 0.08 + Math.max(0, Math.sin(t * 13)) * 0.32 : cheer ? 0.4 : 0.05;
    P.arms[0].rotation.set(-0.12 - w * 2.6, 0, 0.12 + w * 0.5 + (w > 0.1 ? Math.sin(t * 9) * 0.25 * w : 0)); P.fore[0].rotation.x = -0.4 - w * 0.3; P.arms[1].rotation.set(talk ? -0.5 + Math.sin(t * 2.6) * 0.2 : cheer ? -2.6 : -0.1, 0, -0.14); P.fore[1].rotation.x = talk ? -1.1 : -0.5; for (const [i, l] of P.legs.entries()) l.rotation.x = Math.sin(t * 0.7) * 0.02 * (i ? 1 : -1); for (const e of P.eyes) e.scale.y = Math.sin(t * 1.2) > 0.986 ? 0.12 : 1;
  }
}
