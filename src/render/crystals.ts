// Los cristales de protección: un rombo con el canto azul y el corazón que, al
// despertar, pasa de azul a amarillo con un destello. Cada uno va en lo suyo:
// torre con tienda, arco, aguja, muro, tocón, altar o clavado en un gran árbol.
import * as THREE from 'three';
import { clamp, smooth } from '../core/math.ts';
import { hash } from '../data/terrain.ts';
import type { Crystal, Table } from '../sim/level.ts';
import { column, halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon } from './toon.ts';

const PI = Math.PI, BLUE = '#2f86c4', BLUE_HI = '#8fd0f4', BLUE_LOW = '#1c4f86', WINE = '#7a1c33', GOLD = '#c5a059';
/** Piedra de cada tierra: cara, junta y canto de arriba. */
const ROCK: Record<string, [string, string, string]> = { brisaclara: ['#a29ca6', '#837e8a', '#8fa27a'], valle: ['#a89a8c', '#857868', '#c0a868'], claro: ['#8e92b8', '#6e7198', '#7fd0c0'], pantano: ['#7a8070', '#5c6254', '#6f8a4c'], slimes: ['#cdc8dc', '#a8a2c0', '#b9e2a4'], espinoso: ['#94828e', '#74626e', '#6f8a5c'], teatro: ['#b09aa0', '#8a747c', '#cdb068'], fragua: ['#7a6c6e', '#5a4e52', '#92857f'], paramo: ['#c49a74', '#a07a56', '#dcb27c'], puerto: ['#ddd2b8', '#bdb094', '#f4ead0'] };

/** Medio rombo: seis caras no, cuatro, como en el dibujo; más alto que ancho. */
const W = 0.66;
const coreGeo = new THREE.OctahedronGeometry(1).scale(W * 0.86, 0.86, W * 0.86), rim = (() => { const k = new StaticKit(), up = new THREE.Vector3(0, 1, 0), P = [[0, 1, 0], [0, -1, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))), R = [0, 1, 2, 3].map((i) => new THREE.Vector3(Math.sin(i * PI / 2) * W, 0, Math.cos(i * PI / 2) * W)), bar = (a: THREE.Vector3, b: THREE.Vector3, r: number) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length() + r, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); k.add(g, BLUE, a.clone().add(b).multiplyScalar(0.5).toArray() as [number, number, number], undefined, { top: BLUE_HI, jitter: 0 }); };
  for (const [i, q] of R.entries()) { for (const p of P) bar(p, q, 0.115); bar(q, R[(i + 1) % 4], 0.085); } for (const p of P) k.add(new THREE.OctahedronGeometry(0.17), BLUE_LOW, p.toArray() as [number, number, number], undefined, { jitter: 0 }); return k.build(); })();
/** El corazón: luz propia, más clara en el eje, como el trazo blanco del dibujo. */
function heart(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), on: { value: 0 }, t: { value: 0 }, kick: { value: 0 } },
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 q, n; void main(){ q = position; n = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>
      varying vec3 q, n; uniform float on, t, kick; void main(){ float f = 0.62 + 0.38 * n.z, ax = smoothstep(0.20, 0.03, length(q.xz)), b = 0.5 + 0.5 * sin(t * 1.6 + q.y * 5.0);
      vec3 cold = mix(vec3(0.05, 0.16, 0.38), vec3(0.14, 0.42, 0.72), f) + vec3(0.16, 0.26, 0.32) * ax * 0.6; vec3 warm = mix(vec3(0.95, 0.66, 0.10), vec3(1.0, 0.88, 0.34), f) + vec3(0.14, 0.12, 0.10) * b + vec3(0.1, 0.12, 0.5) * ax;
      gl_FragColor = vec4(mix(cold, warm, on) + vec3(1.0, 0.95, 0.75) * kick, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` });
}

/** Lo que sostiene al cristal, en sus propios ejes (+z mira a la mesa). */
function stand(k: StaticKit, c: Crystal, i: number): void {
  const [A, B, T] = ROCK[c.land] ?? ROCK.brisaclara, course = (w: number, d: number, y: number, h: number, n: number, j: number, z = 0) => { for (let q = 0; q < n; q++) { const u = (q + 0.5 + (j % 2 ? 0.25 : -0.25)) / n - 0.5; k.box(w / n - 0.05, h - 0.05, d - (j % 2) * 0.05, (q + j) % 2 ? A : B, [clamp(u, -0.5 + 0.5 / n, 0.5 - 0.5 / n) * w, y, z], undefined, { jitter: 0.12, top: T }); } };
  if (c.kind === 'torre') {
    k.box(4.3, 0.7, 4.3, B, [0, -0.1, 0], undefined, { top: T }); for (let j = 0; j < 10; j++) { const w = 3.7 - j * 0.035, y = 0.65 + j * 0.78; k.box(w - 0.12, 0.8, w - 0.12, B, [0, y, 0]); for (const [ry, s] of [[0, 1], [0, -1], [PI / 2, 1], [PI / 2, -1]] as const) k.sub(() => course(w, 0.16, y, 0.78, 3, j, s * (w / 2 - 0.05)), [0, 0, 0], [0, ry, 0]); }
    k.box(4.4, 0.5, 4.4, B, [0, 8.65, 0]); k.box(4.7, 0.9, 4.7, A, [0, 9.3, 0], undefined, { top: T }); k.box(3.7, 0.2, 3.7, B, [0, 9.8, 0]); for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if ((x || z) && !(x === 0 || z === 0)) k.box(1.15, 1.15, 1.15, A, [x * 1.78, 10.3, z * 1.78], undefined, { top: T, jitter: 0.1 }); for (const s of [-1, 1]) for (const e of [-0.36, 0.36]) { k.box(0.7, 0.75, 0.55, A, [e * 1.5, 10.1, s * 2.08], undefined, { top: T }); k.box(0.55, 0.75, 0.7, A, [s * 2.08, 10.1, e * 1.5], undefined, { top: T }); }
    k.box(1.1, 1.9, 0.14, '#3a3038', [0, 1.35, 1.86]); k.box(0.26, 1.1, 0.12, '#2a2430', [0, 5.6, 1.78]); for (let q = 0; q < 7; q++) k.ball(0.32 + hash(i, q) * 0.3, T, [Math.sin(q * 2.2) * 2, 0.1 + hash(i, q + 9) * 0.3, Math.cos(q * 2.2) * 2], [1.3, 0.6, 1], 7); k.add(new THREE.TorusGeometry(0.62, 0.09, 6, 18), GOLD, [0, 9.95, 0], [PI / 2, 0, 0]);
  } else if (c.kind === 'arco') {
    for (const s of [-1, 1]) { k.box(1.35, 0.6, 1.35, B, [s * 2.1, 0.1, 0], undefined, { top: T }); for (let j = 0; j < 6; j++) k.box(0.98 - (j % 2) * 0.06, 0.66, 0.98 - (j % 2) * 0.06, j % 2 ? A : B, [s * 2.1, 0.7 + j * 0.66, 0], [0, (hash(i, j) - 0.5) * 0.08, 0], { jitter: 0.12, top: T }); }
    for (let j = 0; j < 11; j++) { const a = PI * (j + 0.5) / 11; k.box(0.72, 0.86, 0.94, j % 2 ? A : B, [Math.cos(a) * 2.1, 4.35 + Math.sin(a) * 1.9, 0], [0, 0, a - PI / 2], { jitter: 0.1, top: T }); } k.add(new THREE.OctahedronGeometry(0.3).scale(0.8, 1.1, 0.5), GOLD, [0, 6.35, 0.52]); k.cyl(1.05, 1.25, 0.34, B, [0, 0.12, 0], undefined, 12, { top: A }); k.add(new THREE.TorusGeometry(0.78, 0.07, 6, 20), GOLD, [0, 0.32, 0], [PI / 2, 0, 0]);
  } else if (c.kind === 'aguja') {
    // Una lasca de roca partida en dos por el cristal
    for (let j = 0; j < 9; j++) { const a = j * 2.4 + i, h = 1.6 + hash(i, j) * 1.6, r = 0.95; k.add(new THREE.CylinderGeometry(0.12, 0.62, h, 5), j % 2 ? A : B, [Math.sin(a) * r, h / 2 - 0.3, Math.cos(a) * r], [Math.cos(a) * 0.24, a, -Math.sin(a) * 0.24], { top: T, jitter: 0.14 }); }
    k.add(new THREE.CylinderGeometry(0.62, 1.35, 2.7, 7), A, [0, 1, 0], [0, i, 0], { top: T, jitter: 0.1 }); for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.1, 0.52, 3.6, 5), B, [s * 0.78, 3, -0.12], [0, s, s * 0.13], { jitter: 0.12 });
  } else if (c.kind === 'muro') {
    // Lienzo de muralla caída: el cristal cierra el hueco
    for (let j = 0; j < 6; j++) for (let q = 0; q < 5; q++) { const x = (q - 2 + (j % 2 ? 0.25 : -0.2)) * 0.92, y = 0.3 + j * 0.72; if (Math.abs(x) < 0.95 && Math.abs(y - c.cy) < 1.15 || j > 3 && Math.abs(x) > 1.6 - (j - 4) * 0.7 || j === 5 && q !== 2) continue; k.box(0.88, 0.68, 1.15 - hash(j, q) * 0.12, (j + q) % 2 ? A : B, [x, y, 0], [0, (hash(j, q + 5) - 0.5) * 0.06, 0], { jitter: 0.14, top: T }); }
    for (let q = 0; q < 6; q++) k.add(new THREE.DodecahedronGeometry(0.28 + hash(i, q) * 0.3), q % 2 ? A : B, [-2.3 + q * 0.95, 0.05, 0.85 + hash(i, q + 4) * 0.5], [q, q, q], { top: T, jitter: 0.12 });
  } else if (c.kind === 'tocon') {
    const W1 = '#7a6252', W2 = '#5f4a40'; k.add(new THREE.CylinderGeometry(0.95, 1.25, 2.5, 9), W1, [0, 1, 0], undefined, { top: '#b89a78', grain: (x, y, z) => 0.8 + 0.3 * Math.abs(Math.sin(Math.atan2(x, z) * 6 + y * 0.6)) }); for (let j = 0; j < 7; j++) { const a = j * 0.9 + 0.3, h = 0.9 + hash(i, j) * 1.5; k.add(new THREE.ConeGeometry(0.42, h, 5), j % 2 ? W1 : W2, [Math.sin(a) * 0.72, 2.1 + h * 0.4, Math.cos(a) * 0.72 - 0.05], [Math.cos(a) * 0.16, a, -Math.sin(a) * 0.16]); k.add(new THREE.CylinderGeometry(0.16, 0.42, 1.9, 6), W2, [Math.sin(a) * 1.5, 0.1, Math.cos(a) * 1.5], [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15], { top: T }); } for (const [a, y] of [[1, 1.3], [2.6, 0.9], [4.4, 1.6]] as const) k.cyl(0.34, 0.12, 0.13, '#e0a04a', [Math.sin(a) * 1.12, y, Math.cos(a) * 1.12], undefined, 9, { top: '#ffd68a' });
  } else if (c.kind === 'altar') {
    k.cyl(0.42, 0.5, 0.16, B, [0, 0.06, 0], undefined, 8, { top: A }); k.cyl(0.2, 0.3, 0.72, A, [0, 0.48, 0], undefined, 8); k.cyl(0.42, 0.26, 0.16, B, [0, 0.9, 0], undefined, 8, { top: A }); k.add(new THREE.TorusGeometry(0.34, 0.035, 6, 18), GOLD, [0, 0.99, 0], [PI / 2, 0, 0]); for (let j = 0; j < 4; j++) { const a = j * PI / 2 + PI / 4; k.add(new THREE.ConeGeometry(0.05, 0.3, 4), GOLD, [Math.sin(a) * 0.36, 1.1, Math.cos(a) * 0.36], [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]); }
  } else {
    // Clavado en el tronco: la corteza se ha cerrado alrededor
    for (let j = 0; j < 14; j++) { const a = j / 14 * PI * 2, x = Math.sin(a) * W * c.s * 1.12, y = Math.cos(a) * c.s * 1.08; k.add(new THREE.SphereGeometry(0.62 + hash(i, j) * 0.22, 8, 6).scale(1, 1.25, 0.9), j % 2 ? '#7d6272' : '#66505f', [x, y, -0.35], [0, 0, -a * 0.3], { top: '#6f9a63', jitter: 0.1 }); }
  }
}
/** Tienda junto a la torre: lona a dos aguas, abierta por delante, con su banderín. */
export function awning(): { cloth: THREE.BufferGeometry; poles: THREE.BufferGeometry } {
  const p = new StaticKit(), c = new StaticKit(), TIM = '#5a3f2a'; for (const x of [-2.35, 2.35]) for (const z of [-1.9, 1.9]) p.cyl(0.06, 0.08, 2.5, TIM, [x, 1.2, z], undefined, 6); for (const z of [-1.9, 1.9]) p.cyl(0.07, 0.09, 3.9, TIM, [0, 1.9, z], undefined, 6); p.cyl(0.05, 0.05, 4.1, TIM, [0, 3.75, 0], [PI / 2, 0, 0], 6);
  const L = Math.hypot(2.5, 1.45), a = Math.atan2(1.45, 2.5); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) c.box(L, 0.05, 0.71, i % 2 ? '#f1e6d2' : WINE, [s * 1.24, 3.06, -1.78 + i * 0.71], [0, 0, -s * a], { jitter: 0.03 }); for (let i = 0; i < 7; i++) c.add(new THREE.ConeGeometry(0.29, 0.4, 3), i % 2 ? '#f1e6d2' : WINE, [s * 2.46, 2.12, -1.78 + i * 0.59], [PI, s > 0 ? PI / 2 : -PI / 2, 0]); }
  // Faldones recogidos a los lados de la entrada, y la trasera
  for (const s of [-1, 1]) { c.add(new THREE.CylinderGeometry(0.1, 0.34, 2.2, 7).scale(1, 1, 0.45), WINE, [s * 1.98, 1.15, 1.86], [0, 0, s * 0.13]); c.box(0.4, 0.09, 0.2, GOLD, [s * 2.06, 1.25, 1.9]); } c.box(4.6, 1.5, 0.05, WINE, [0, 1.55, -1.9]); c.add(new THREE.ConeGeometry(2.36, 1.42, 4, 1, true).scale(1, 1, 0.02).rotateY(0), '#8e2a42', [0, 3.02, -1.9]);
  p.cyl(0.03, 0.04, 1.5, TIM, [0, 4.5, 1.9], undefined, 6); { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.15, -0.28); s.lineTo(0, -0.62); s.closePath(); for (const r of [0, PI]) c.add(new THREE.ShapeGeometry(s), GOLD, [0, 5.2, 1.9], [0, r, 0]); } return { cloth: c.build(), poles: p.build() };
}

export interface CrystalView { group: THREE.Group; update(t: number, cam: THREE.Vector3 | undefined, awake: boolean): void }
let gem: THREE.Material | null = null, rock: THREE.Material | null = null;
export function crystalView(t: Table, i: number): CrystalView {
  const c = t.crystal!, g = new THREE.Group(), k = new StaticKit(); g.position.set(c.x, c.y, c.z); g.rotation.y = c.yaw; stand(k, c, i); gem ??= toon({ vertexColors: true, rim: 0.9 }); rock ??= toon({ vertexColors: true, rim: 0.15 });
  const base = new THREE.Mesh(k.build(), rock); base.castShadow = base.receiveShadow = true; const mat = heart(), body = new THREE.Group(), core = new THREE.Mesh(coreGeo, mat), edge = new THREE.Mesh(rim, gem); edge.castShadow = true; body.add(core, edge); body.scale.setScalar(c.s); body.position.set(0, c.cy, c.kind === 'arbol' ? 0.15 : c.kind === 'muro' ? 0.1 : 0);
  const glow = halo('#ffe08a', c.s * 5.2, 0.5); glow.position.copy(body.position); const burst = halo('#ffcf3a', 1, 0), ray = column(c.s * 0.8, 26, '#ffc02a', 7); burst.position.copy(body.position); ray.position.y = c.kind === 'arbol' ? 0 : 0.1; ray.visible = false; g.add(base, body, glow, burst, ray);
  const floats = c.kind === 'torre' || c.kind === 'arco' || c.kind === 'altar', set = !floats; let was: boolean | null = null, kick = 9;
  return { group: g, update(time, cam, awake) {
    if (cam) { g.visible = Math.max(Math.abs(c.x - cam.x), Math.abs(c.z - cam.z)) < (c.kind === 'torre' || c.kind === 'arbol' ? 260 : 150); if (!g.visible) { was = awake; return; } } if (was === false && awake) kick = 0; const dt = Math.min(0.1, Math.max(0, time - (g.userData.t ?? time))); g.userData.t = time; was = awake; kick += dt;
    const u = mat.uniforms; u.t.value = time + i; const on = u.on.value += ((awake ? 1 : 0) - u.on.value) * Math.min(1, dt * 5 + (kick > 8 ? 1 : 0)), f = kick < 2.2 ? 1 - kick / 2.2 : 0; u.kick.value = f * f * 0.9;
    if (floats) { body.position.y = c.cy + Math.sin(time * 1.3 + i) * 0.14 * c.s; body.rotation.y = time * (awake ? 0.7 : 0.18) + i; } if (set && c.kind !== 'arbol' && c.kind !== 'muro') body.rotation.y = i; glow.position.y = body.position.y; body.scale.setScalar(c.s * (1 + 0.22 * Math.sin(Math.min(1, kick / 0.5) * PI) * (kick < 0.5 ? 1 : 0)));
    glow.material.color.set('#4a9ad8').lerp(Y, on); glow.material.opacity = (0.16 + 0.34 * on) * (0.86 + 0.14 * Math.sin(time * 2 + i)); burst.visible = ray.visible = f > 0; if (f > 0) { const q = smooth(clamp(kick / 0.9, 0, 1)); burst.scale.setScalar(c.s * (3 + q * 22)); burst.material.opacity = f * f * 0.95; ray.material.uniforms.t.value = time; if (ray.material.uniforms.a) ray.material.uniforms.a.value = f; ray.scale.set(1 + q, 1, 1 + q); }
  } };
}
const Y = new THREE.Color('#ffe08a');
