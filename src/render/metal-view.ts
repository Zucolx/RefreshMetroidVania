// Slime Metálico en pantalla: brazos de metal líquido que se estiran y cambian
// de forma, la bola, el chorro del impulso, la esfera Tesla y los rayos.
import * as THREE from 'three';
import { clamp, easeOut, smooth, type V3 } from '../core/math.ts';
import { CONFIG as C } from '../data/config.ts';
import type { Game } from '../sim/game.ts';
import type { Metal } from '../sim/kits/metal.ts';
import type { Orb } from '../sim/tesla.ts';
import { SKIN } from './head.ts';
import { halo } from './props-view.ts';
import type { Rig } from './skeleton.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

export const SILVER = '#b4c0d2', VOLT = '#ffe23a', VOLT_HI = '#fff7b0';
const MAXB = 56, SEG = 7;
/** Rayos en zigzag: todos en una sola malla que se rehace en cada cuadro. */
export class Bolts {
  readonly mesh: THREE.Mesh; private list: { a: V3; b: V3; t: number; life: number; w: number; j: number; s: number; c: THREE.Color }[] = []; private pos: THREE.BufferAttribute; private col: THREE.BufferAttribute;
  constructor() {
    const g = new THREE.BufferGeometry(), n = MAXB * SEG * 12; g.setAttribute('position', (this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3))); g.setAttribute('color', (this.col = new THREE.BufferAttribute(new Float32Array(n * 3), 3))); this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  add(a: V3, b: V3, o: { life?: number; w?: number; jag?: number; color?: string } = {}): void { if (this.list.length >= MAXB) this.list.shift(); const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); this.list.push({ a: { ...a }, b: { ...b }, t: 0, life: o.life ?? 0.16, w: o.w ?? 0.055, j: o.jag ?? Math.min(0.5, d * 0.12), s: Math.random() * 99, c: new THREE.Color(o.color ?? VOLT) }); }
  update(dt: number): void {
    this.list = this.list.filter((q) => (q.t += dt) < q.life); let n = 0; const P = this.pos.array as Float32Array, K = this.col.array as Float32Array;
    const quad = (p: THREE.Vector3, q: THREE.Vector3, s: THREE.Vector3, w0: number, w1: number, c: THREE.Color) => { for (const [v, k, w] of [[p, -1, w0], [p, 1, w0], [q, 1, w1], [p, -1, w0], [q, 1, w1], [q, -1, w1]] as const) { P[n * 3] = v.x + s.x * k * w; P[n * 3 + 1] = v.y + s.y * k * w; P[n * 3 + 2] = v.z + s.z * k * w; K[n * 3] = c.r; K[n * 3 + 1] = c.g; K[n * 3 + 2] = c.b; n++; } };
    for (const q of this.list) {
      D.set(q.b.x - q.a.x, q.b.y - q.a.y, q.b.z - q.a.z); if (D.lengthSq() < 0.0004) continue; S1.crossVectors(D, UP); if (S1.lengthSq() < 0.001) S1.set(1, 0, 0); S1.normalize(); S2.crossVectors(D, S1).normalize(); const step = Math.floor(q.t * 26), f = 1 - q.t / q.life; A.set(q.a.x, q.a.y, q.a.z);
      for (let i = 1; i <= SEG; i++) { const u = i / SEG, h = i < SEG ? q.j : 0, r1 = Math.sin((q.s + i * 12.7 + step * 7.3) * 43.7), r2 = Math.sin((q.s + i * 31.1 + step * 3.9) * 91.3); B.set(q.a.x, q.a.y, q.a.z).addScaledVector(D, u).addScaledVector(S1, r1 * h).addScaledVector(S2, r2 * h); const w = q.w * (0.35 + 0.65 * f); quad(A, B, S1, w, w * 0.9, q.c); quad(A, B, S2, w * 0.45, w * 0.45, WHITE); A.copy(B); }
    }
    this.mesh.geometry.setDrawRange(0, n); this.mesh.visible = n > 0; if (n) { this.pos.clearUpdateRanges(); this.col.clearUpdateRanges(); this.pos.addUpdateRange(0, n * 3); this.col.addUpdateRange(0, n * 3); this.pos.needsUpdate = this.col.needsUpdate = true; }
  }
}
const UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color('#ffffff'), D = new THREE.Vector3(), S1 = new THREE.Vector3(), S2 = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);

const chrome = () => toon({ vertexColors: true, patch: SKIN, key: 'piel' });
const solid = (k: StaticKit, line = 0.8): THREE.Mesh => { const m = withOutline(new THREE.Mesh(k.build(), chrome()), line); m.castShadow = true; m.receiveShadow = true; return m; };
const NOJ = { jitter: 0 };
/** Cuchilla curva como un ala. */
function blade(): THREE.BufferGeometry { const s = new THREE.Shape(); s.moveTo(-0.02, -0.12); s.quadraticCurveTo(-0.24, 0.3, 0.16, 1.28); s.quadraticCurveTo(0.12, 0.5, 0.03, -0.12); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -0.01); }

export class MetalView {
  readonly group = new THREE.Group(); private arm: THREE.Mesh; private fist: THREE.Mesh; private hammer: THREE.Mesh; private blades: THREE.Mesh[]; private spike: THREE.Mesh; private ball = new THREE.Group(); private drop: THREE.Mesh; private orbs: { g: THREE.Group; shell: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; h: THREE.Sprite }[] = []; private glow = halo(VOLT, 1.2, 0); private aura = halo(VOLT, 3.4, 0);
  private bolts: Bolts; private tick = 0; private from = new THREE.Vector3(); private to = new THREE.Vector3(); private l = new THREE.Vector3();
  constructor(scene: THREE.Scene, bolts: Bolts) {
    this.bolts = bolts; const k = new StaticKit();
    k.add(new THREE.CylinderGeometry(0.05, 0.078, 1, 14, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), SILVER, [0, 0, 0], undefined, NOJ); this.arm = solid(k, 0.7); k.add(new THREE.SphereGeometry(0.27, 22, 16).scale(1, 0.94, 1.08), SILVER, [0, 0, 0], undefined, NOJ); for (let i = 0; i < 4; i++) k.add(new THREE.SphereGeometry(0.098, 12, 9).scale(0.9, 1.5, 1.05), SILVER, [-0.165 + i * 0.11, 0.035, 0.25], undefined, NOJ); k.add(new THREE.SphereGeometry(0.095, 12, 9).scale(1.9, 0.85, 1), SILVER, [0.06, -0.15, 0.24], [0, 0.35, 0.2], NOJ); this.fist = solid(k);
    k.add(new THREE.CapsuleGeometry(0.33, 0.62, 8, 20).rotateZ(Math.PI / 2), SILVER, [0, 0, 0], undefined, NOJ); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.335, 0.035, 8, 26), SILVER, [s * 0.3, 0, 0], [0, Math.PI / 2, 0], NOJ); this.hammer = solid(k); this.blades = [1, -1].map(() => { k.add(blade(), SILVER, [0, 0, 0], undefined, NOJ); return solid(k); });
    k.add(new THREE.ConeGeometry(0.13, 1.9, 14, 6).translate(0, 0.95, 0), SILVER, [0, 0, 0], undefined, NOJ); k.add(new THREE.SphereGeometry(0.14, 14, 10), SILVER, [0, 0, 0], undefined, NOJ); this.spike = solid(k);
    k.add(new THREE.SphereGeometry(0.62, 28, 20), SILVER, [0, 0, 0], undefined, NOJ); for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.13, 0.42, 8), '#1c1c24', [Math.sin(i * 1.3) * 0.2, 0.62, Math.cos(i * 1.3) * 0.2], [Math.cos(i * 1.3) * 0.5, 0, -Math.sin(i * 1.3) * 0.5], NOJ); this.ball.add(solid(k)); k.add(new THREE.SphereGeometry(0.42, 22, 16).scale(1, 1, 2.6), SILVER, [0, 0, 0], undefined, NOJ); for (let i = 0; i < 4; i++) k.add(new THREE.SphereGeometry(0.2 - i * 0.035, 12, 9), SILVER, [Math.sin(i * 2.2) * 0.2, Math.cos(i * 2.2) * 0.2, -1.2 - i * 0.42], undefined, NOJ); this.drop = solid(k);
    this.group.add(this.arm, this.fist, this.hammer, ...this.blades, this.spike, this.ball, this.drop, this.glow, this.aura); scene.add(this.group); for (let i = 0; i < 2; i++) this.orbs.push(this.orb(scene)); this.hide();
  }
  hide(): void { for (const o of this.group.children) o.visible = false; }
  private orb(scene: THREE.Scene) {
    const g = new THREE.Group(), shell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 p, n, v; void main(){ p = position; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float t; varying vec3 p, n, v; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))); float a = atan(p.x, p.z), w = abs(sin(a * 3.0 + sin(p.y * 14.0 + t * 9.0) * 1.7 + t * 5.0)), z = smoothstep(0.16, 0.0, w) + smoothstep(0.12, 0.0, abs(sin(p.y * 9.0 - t * 7.0 + sin(a * 4.0) * 1.4))); vec3 c = mix(vec3(1.0, 0.78, 0.1), vec3(1.0, 1.0, 0.85), clamp(z + f * 0.4, 0.0, 1.0)); gl_FragColor = vec4(c, 0.22 + 0.55 * f + z * 0.7);\n#include <colorspace_fragment>\n}' })), core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: '#fffbe0' })), h = halo(VOLT, 3, 0.7); g.add(core, shell, h); g.visible = false; scene.add(g); return { g, shell, h };
  }
  /** Muestras para compilar al cargar. */
  warm(): void { for (const o of this.orbs) o.g.visible = true; }
  /** `body`: si se ve el cuerpo. Devuelve false cuando lo sustituye la bola o el chorro. */
  update(dt: number, g: Game, rig: Rig, t: number, shown: boolean): boolean {
    this.hide(); this.tick -= dt; const beat = this.tick <= 0; if (beat) this.tick = 0.055;
    this.orbs.forEach((o, i) => { const q: Orb | undefined = g.orbs[i]; o.g.visible = !!q && !q.dead; if (!q) return; o.g.position.set(q.pos.x, q.pos.y, q.pos.z); const s = 1 + Math.sin(t * 22) * 0.06; o.g.scale.setScalar(s * Math.min(1, q.life * 3, q.t * 6 + 0.3)); o.shell.material.uniforms.t.value = t; o.h.material.opacity = 0.55 + Math.sin(t * 17) * 0.15; if (beat) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = 0.55 + Math.random() * 0.6; this.bolts.add(q.pos, { x: q.pos.x + Math.sin(a) * r, y: q.pos.y + u * r, z: q.pos.z + Math.cos(a) * r }, { life: 0.09, w: 0.03 }); } });
    const p = g.player; if (p.who !== 'metal' || !shown) return true; const k = p.kit as Metal, y = p.faceYaw ?? p.yaw, sin = Math.sin(y), cos = Math.cos(y), c = p.center, R = rig.bones.handR.getWorldPosition(this.from), L = rig.bones.handL.getWorldPosition(this.l), wrist = (b: 'foreR' | 'foreL', h: THREE.Vector3) => rig.bones[b].getWorldPosition(new THREE.Vector3()).lerp(h, 0.45);
    if (k.zip) { const d = k.zip.dir; this.drop.visible = true; this.drop.position.set(c.x, c.y, c.z); this.drop.quaternion.setFromUnitVectors(Z, D.set(d.x, d.y, d.z).normalize()); const w = Math.sin(t * 40) * 0.08; this.drop.scale.set(1 + w, 1 - w, 1.1); if (beat) for (let i = 0; i < 2; i++) this.bolts.add({ x: c.x - d.x * 2.6, y: c.y - d.y * 2.6 + (Math.random() - 0.5), z: c.z - d.z * 2.6 }, { x: c.x + d.x, y: c.y + (Math.random() - 0.5), z: c.z + d.z }, { life: 0.12, w: 0.045 }); return false; }
    if (k.ball) { const s = clamp(-p.vel.y / 90, 0, 0.35); this.ball.visible = true; this.ball.position.set(c.x, c.y - 0.1, c.z); this.ball.scale.set(1 - s * 0.6, 1 + s, 1 - s * 0.6); this.ball.children[0].rotation.set(t * 16, y, 0, 'YXZ'); if (beat) this.bolts.add(c, { x: c.x + (Math.random() - 0.5) * 2, y: c.y + 1.6, z: c.z + (Math.random() - 0.5) * 2 }, { life: 0.1, w: 0.035 }); return false; }
    // Electricidad entre las manos, en reposo; más fuerte al cargar
    const quiet = p.onGround && p.speed < 0.8 && !k.atk && !p.resting && !g.idle.solo && !p.meditating && !p.dead && !k.riding, ch = k.charging ? clamp((k.charge - C.metal.chargeDelay) / (C.metal.chargeTime - C.metal.chargeDelay), 0, 1) : 0;
    if (beat && (quiet && Math.sin(t * 0.8) > -0.2 || ch > 0)) this.bolts.add(R, L, { life: 0.07, w: 0.018 + ch * 0.02, jag: 0.07 + ch * 0.06 });
    if (ch > 0) { this.glow.visible = true; this.glow.position.addVectors(R, L).multiplyScalar(0.5); this.glow.scale.setScalar(0.35 + ch * 0.75 + (k.charged ? Math.sin(t * 26) * 0.14 : 0)); this.glow.material.opacity = 0.45 + ch * 0.4; }
    if (k.coil) { this.aura.visible = true; this.aura.position.set(c.x, c.y, c.z); this.aura.material.opacity = 0.35 + Math.sin(t * 19) * 0.12; if (beat) { const a = Math.random() * 6.28; this.bolts.add({ x: c.x + Math.sin(a) * 0.4, y: p.pos.y + 0.1, z: c.z + Math.cos(a) * 0.4 }, { x: c.x + Math.sin(a + 2) * 0.55, y: p.pos.y + 1.9, z: c.z + Math.cos(a + 2) * 0.55 }, { life: 0.1, w: 0.035, jag: 0.22 }); } }
    if (k.wave && beat) this.bolts.add({ x: p.pos.x - sin * 1.2 + (Math.random() - 0.5), y: p.pos.y + 0.1, z: p.pos.z - cos * 1.2 + (Math.random() - 0.5) }, { x: p.pos.x + sin * 1.4, y: p.pos.y + 0.2 + Math.random() * 0.5, z: p.pos.z + cos * 1.4 }, { life: 0.1, w: 0.04 });
    const a = k.atk; if (!a) return true; const u = clamp(a.t / a.dur, 0, 1);
    if (a.type === 'jab') {
      // El brazo sale disparado como un muelle y vuelve
      const e = u < 0.18 ? -0.12 * (u / 0.18) : u < 0.62 ? easeOut(clamp((u - 0.18) / 0.2, 0, 1)) : 1 - smooth(clamp((u - 0.62) / 0.3, 0, 1)), n = Math.max(0, e) * (C.metal.jabRange - 0.75); this.to.set(p.pos.x + sin * (0.55 + n) - cos * 0.06, p.pos.y + 1.16 + Math.sin(u * 9) * 0.05 * e, p.pos.z + cos * (0.55 + n) + sin * 0.06); this.stretch(wrist('foreR', R), this.to, 1 - 0.3 * Math.max(0, e)); this.fist.visible = true; this.fist.position.copy(this.to); this.fist.rotation.set(0, y, 0); this.fist.scale.setScalar(0.62 + 0.62 * Math.max(0, e));
    } else if (a.type === 'smash') {
      const s = easeOut(clamp((u - 0.3) / 0.2, 0, 1)), an = 2.35 - 2.55 * s, r = 1.5 + 0.55 * s; this.to.set(p.pos.x + sin * Math.cos(an) * r, p.pos.y + Math.max(0.36, 1.15 + Math.sin(an) * r), p.pos.z + cos * Math.cos(an) * r); this.stretch(wrist('foreR', R), this.to, 1.05); this.stretch(wrist('foreL', L), this.to, 1.05, true); this.hammer.visible = true; this.hammer.position.copy(this.to); this.hammer.rotation.set(-an + Math.PI / 2, y, 0, 'YXZ'); this.hammer.scale.setScalar(smooth(clamp(u / 0.2, 0, 1)) * (1 - 0.75 * smooth(clamp((u - 0.8) / 0.2, 0, 1))));
    } else if (a.type === 'blades') {
      const s = smooth(clamp(u / 0.12, 0, 1)) * (1 - smooth(clamp((u - 0.82) / 0.18, 0, 1))); [R, L].forEach((h, i) => { const b = this.blades[i]; b.visible = s > 0.02; b.position.copy(h); D.set(h.x - c.x, 0, h.z - c.z).normalize(); Q.setFromUnitVectors(UP, D); b.quaternion.copy(Q); b.rotateY(i ? 0 : Math.PI); b.scale.set(1, (C.metal.spinRange - 0.75) / 1.3 * s, 1); });
    } else if (a.type === 'spike') { const s = easeOut(clamp((u - 0.12) / 0.22, 0, 1)) * (1 - smooth(clamp((u - 0.72) / 0.28, 0, 1))); this.spike.visible = s > 0.02; this.spike.position.copy(R); D.set(sin * 0.28, 1, cos * 0.28).normalize(); this.spike.quaternion.setFromUnitVectors(UP, D); this.spike.scale.set(1, Math.max(0.05, s), 1); }
    return true;
  }
  private second: THREE.Mesh | null = null;
  /** Tramo de brazo elástico entre dos puntos. */
  private stretch(a: THREE.Vector3, b: THREE.Vector3, w: number, other = false): void { let m = this.arm; if (other) { m = this.second ??= (() => { const q = withOutline(new THREE.Mesh(this.arm.geometry, this.arm.material), 0.7); q.castShadow = true; this.group.add(q); return q; })(); } D.subVectors(b, a); const l = D.length(); m.visible = l > 0.05; if (!m.visible) return; m.position.copy(a); m.quaternion.setFromUnitVectors(Z, D.normalize()); m.scale.set(w, w, l); }
}
