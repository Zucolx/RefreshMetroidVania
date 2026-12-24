// Fuego dibujado: chorros en cono, muros que corren por el suelo y hogueras sueltas.
import * as THREE from 'three';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';
import { once } from './geometry.ts';

const jetMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uNoise: { value: noiseTexture() }, t: { value: 0 }, a: { value: 1 }, reach: { value: 1 }, wide: { value: 0.4 }, core: { value: 0 } },
  vertexShader: `uniform float reach, wide, t; varying vec2 q; varying float f; void main(){ float u = position.z, a = atan(position.x, position.y); q = vec2(a, u); float r = (0.016 + u * (1.2 - 0.42 * u) * wide * (1.0 + 0.10 * sin(a * 3.0 + u * 9.0 - t * 24.0) + 0.07 * sin(a * 5.0 - t * 31.0))) * reach; vec3 p = vec3(normalize(position.xy) * r * vec2(1.0, 0.74), u * reach); p.y += u * u * reach * 0.06; vec4 m = modelViewMatrix * vec4(p, 1.0); f = abs(dot(normalize(normalMatrix * vec3(normalize(position.xy), -wide)), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `uniform float t, a, core; varying vec2 q; varying float f; ${noiseGLSL('n')} void main(){ float u = q.y, s = q.x * 0.9549, k = n(vec2(s * 1.3, u * 2.6 - t * 3.4)) * 0.52 + n(vec2(s * 2.9 + 5.0, u * 6.4 - t * 7.0)) * 0.32 + n(vec2(s * 6.0 + 9.0, u * 13.0 - t * 12.0)) * 0.16, thr = mix(0.10, 0.66, pow(u, 0.75)) + core * 0.06, h = (k - thr) * 3.4;
    float e = smoothstep(0.0, 0.32, h) * smoothstep(0.0, 0.04, u) * (1.0 - smoothstep(0.72, 0.98, u + (k - 0.5) * 0.3)) * (0.22 + 0.78 * smoothstep(0.05, 0.6, f)); vec3 c = mix(vec3(0.86, 0.075, 0.008), vec3(1.0, 0.27, 0.02), smoothstep(0.1, 0.6, h)); c = mix(c, vec3(1.0, 0.60, 0.10), smoothstep(0.55, 1.25, h + core * 0.45)); c = mix(c, vec3(1.0, 0.88, 0.46), smoothstep(1.15, 1.9, h + core * 0.5)); gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * e * a * 0.62, e * a * 0.56); // el color se convierte antes de mezclar: si no, varias capas se queman en amarillo
  }` });
const jetGeo = () => once('chorro', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 26, 12, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); return g; });
/** Llamarada en cono hacia +z. */
export class Jet {
  readonly g = new THREE.Group(); private m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]; private k = 0;
  constructor() { this.m = [1, 0.55].map((s, i) => { const o = new THREE.Mesh(jetGeo(), jetMat()); o.material.uniforms.core.value = i; o.userData.s = s; o.frustumCulled = false; o.renderOrder = 7; this.g.add(o); return o; }); this.g.visible = false; }
  /** `on` 0…1; `reach` en metros y `half` el medio ángulo. */
  update(dt: number, t: number, on: number, reach: number, half: number): void { this.k += (on - this.k) * Math.min(1, dt * (on > this.k ? 14 : 9)); this.g.visible = this.k > 0.03; if (this.g.visible) for (const o of this.m) { const u = o.material.uniforms; u.t.value = t; u.a.value = Math.min(1, this.k * 1.4); u.reach.value = reach * (0.35 + 0.65 * this.k) * (o.userData.s < 1 ? 0.82 : 1); u.wide.value = Math.tan(half) * o.userData.s; } }
}
const wallMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uNoise: { value: noiseTexture() }, t: { value: 0 }, a: { value: 1 }, r: { value: 1 } },
  vertexShader: 'uniform float r, t; varying vec2 q; void main(){ float a = atan(position.x, position.z); q = vec2(a * r * 0.45, uv.y); vec3 p = vec3(normalize(position.xz).x * (r + uv.y * 0.35 * sin(a * 7.0 + t * 6.0)), uv.y * 1.35, normalize(position.xz).y * (r + uv.y * 0.35 * cos(a * 6.0 - t * 5.0))); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
  fragmentShader: `uniform float t, a; varying vec2 q; ${noiseGLSL('n')} void main(){ float k = n(vec2(q.x * 1.6, q.y * 0.9 - t * 1.9)) * 0.6 + n(vec2(q.x * 3.7 + 3.0, q.y * 2.0 - t * 3.6)) * 0.4, e = smoothstep(q.y * 0.95, q.y * 0.95 + 0.22, k); vec3 c = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.56, 0.08), smoothstep(0.7, 0.2, q.y)); c = mix(c, vec3(1.0, 0.93, 0.6), smoothstep(0.35, 0.0, q.y) * e); gl_FragColor = vec4(c * e * a, e * a * 0.72);
    #include <colorspace_fragment>
  }` });
/** Ola de fuego circular. */
export function fireRing(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> { const m = new THREE.Mesh(once('ola de fuego', () => new THREE.CylinderGeometry(1, 1, 1, 72, 5, true)), wallMat()); m.frustumCulled = false; m.renderOrder = 7; return m; }

const tongue = () => once('lengua', () => { const g = new THREE.SphereGeometry(0.3, 9, 8), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.3; if (y > 0) { const s = 1 - y * 0.75; p.setXYZ(i, p.getX(i) * s, y * 0.95, p.getZ(i) * s); } } g.computeVertexNormals(); return g; });
const fireMat = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.86, depthWrite: false });
/** Lenguas de fuego que suben y bajan, cada una por su cuenta. `at`: dónde nacen y su tamaño. */
export class Tongues {
  readonly g = new THREE.Group(); private l: { m: THREE.Mesh; s: number; i: number }[] = [];
  constructor(at: [number, number, number, number][]) { for (const [i, [x, y, z, s]] of at.entries()) for (const [c, q] of [['#ff6a1e', 1], ['#ffc24a', 0.6]] as const) { const m = new THREE.Mesh(tongue(), fireMat(c)); m.position.set(x, y, z); m.renderOrder = q < 1 ? 7 : 6; m.userData.fine = true; this.l.push({ m, s: s * q, i }); this.g.add(m); } }
  update(t: number, k: number): void { this.g.visible = k > 0.02; if (this.g.visible) for (const { m, s, i } of this.l) { const h = 0.78 + 0.3 * Math.sin(t * 11 + i * 2.3) + 0.14 * Math.sin(t * 23 + i * 5); m.scale.set(s * k * (1.1 - h * 0.12), s * k * h, s * k * (1.1 - h * 0.12)); m.rotation.z = Math.sin(t * 7 + i * 1.9) * 0.16; m.rotation.x = Math.cos(t * 6 + i * 2.7) * 0.12; } }
}
export const corral = (r: number, n: number, s: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => { const a = i * 2.4, d = r * Math.sqrt((i + 0.4) / n); return [Math.sin(a) * d, 0, Math.cos(a) * d, s * (1.15 - (d / r) * 0.45)]; });
