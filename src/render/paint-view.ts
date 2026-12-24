// Lo que pinta la Slime Rosa: ondas de color, placas de hielo sobre el agua y
// los cubos en los que quedan los enemigos helados.
import * as THREE from 'three';
import { CONFIG as C } from '../data/config.ts';
import type { Game } from '../sim/game.ts';
import { HUE_COLORS, type Hue } from '../sim/paint.ts';
import { toon } from './toon.ts';

const ice = () => toon({ color: '#b8e8ff', transparent: true, rim: 1.4, key: 'hielo' });
export class PaintView {
  private waves: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = []; private floes: THREE.Mesh[] = []; private cubes: THREE.Mesh[] = []; private t = 0; private scene: THREE.Scene; private im = ice(); private crest: THREE.BufferGeometry; private slab: THREE.BufferGeometry; private cube: THREE.BufferGeometry;
  constructor(scene: THREE.Scene) {
    this.scene = scene; this.im.opacity = 0.72;
    this.crest = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.85, 0.7); const p = this.crest.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + y * y * 0.75); } this.crest.computeVertexNormals();
    this.slab = new THREE.CylinderGeometry(1, 0.88, 0.26, 8, 1).toNonIndexed(); this.slab.computeVertexNormals(); this.cube = new THREE.CylinderGeometry(1, 1.08, 1, 7, 3).toNonIndexed(); const q = this.cube.getAttribute('position'); for (let i = 0; i < q.count; i++) { const n = Math.sin(q.getX(i) * 9 + q.getY(i) * 5) * 0.05; q.setX(i, q.getX(i) * (1 + n)); q.setZ(i, q.getZ(i) * (1 - n)); } this.cube.computeVertexNormals(); for (let i = 0; i < 2; i++) this.wave();
  }
  private wave() {
    const m = new THREE.Mesh(this.crest, new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'uniform float t; varying vec3 p, n, v; void main(){ p = position; vec3 q = position; q.y *= 1.0 + 0.14 * sin(q.x * 7.0 + t * 15.0); q.z += 0.08 * sin(q.x * 5.0 - t * 18.0); n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(q, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float t; uniform vec3 c; varying vec3 p, n, v; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))), b = sin(p.x * 8.0 + sin(p.y * 9.0 - t * 14.0) * 1.6); vec3 q = mix(c * 0.75, c, smoothstep(-0.2, 0.6, b)); q = mix(q, vec3(1.0), smoothstep(0.55, 0.82, f) * 0.7 + smoothstep(0.92, 0.98, b) * 0.6); gl_FragColor = vec4(q, 0.95);\n#include <colorspace_fragment>\n}' })); m.visible = false; m.frustumCulled = false; this.scene.add(m); this.waves.push(m); return m;
  }
  /** Muestras para preparar sus sombreadores al cargar. */
  samples(): THREE.Group { const g = new THREE.Group(); g.add(new THREE.Mesh(this.slab, this.im)); return g; }
  update(dt: number, g: Game): void {
    this.t += dt; g.paints.forEach((w, i) => { const m = this.waves[i] ?? this.wave(); m.visible = true; m.position.set(w.pos.x, w.pos.y - 0.05, w.pos.z); m.rotation.y = w.yaw; m.scale.setScalar(Math.min(1, 0.35 + w.t * 5)); m.material.uniforms.t.value = this.t; m.material.uniforms.c.value.set(HUE_COLORS[w.hue as Hue]); }); for (let i = g.paints.length; i < this.waves.length; i++) this.waves[i].visible = false;
    g.floes.filter((f) => !f.hot).forEach((f, i) => { let m = this.floes[i]; if (!m) { m = new THREE.Mesh(this.slab, this.im); m.receiveShadow = true; this.scene.add(m); this.floes.push(m); } const k = Math.min(1, f.t * 7, f.life * C.painter.floeTime * 1.5), s = C.painter.floe * 1.04 * k; m.visible = true; m.scale.set(s, 1, s); m.position.set(f.pos.x, f.pos.y - 0.12 + (f.life < 0.25 ? Math.sin(this.t * 30) * 0.02 : 0), f.pos.z); m.rotation.y = f.pos.x * 3; }); for (let i = g.floes.length; i < this.floes.length; i++) this.floes[i].visible = false;
    let n = 0; for (const e of g.enemies) { if (e.iceT <= 0 || e.dead) continue; let m = this.cubes[n]; if (!m) { m = new THREE.Mesh(this.cube, this.im); this.scene.add(m); this.cubes.push(m); } n++; const r = e.radius + 0.34, h = e.height * e.scale + 0.28, sh = e.iceT < 1 ? Math.sin(this.t * 60) * 0.03 : 0; m.visible = true; m.scale.set(r, h, r); m.position.set(e.pos.x + sh, e.pos.y + h / 2 - 0.05, e.pos.z); m.rotation.y = e.id; } for (; n < this.cubes.length; n++) this.cubes[n].visible = false;
  }
}

/** Lluvia: trazos finos que caen en una caja alrededor de la cámara. */
export class Rain {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor(n = 900) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 } },
      vertexShader: 'attribute vec4 seed; uniform float t; uniform vec3 c; varying float k, y; void main(){ vec3 R = vec3(36.0, 16.0, 36.0); vec3 q = seed.xyz * R + vec3(t * 2.2, -t * (21.0 + seed.w * 9.0), t * 0.8); vec3 w = c + mod(q - c, R) - R * 0.5; vec3 d = normalize(vec3(-0.08, 1.0, -0.03)); float l = 0.55 + seed.w * 0.6; vec4 a = viewMatrix * vec4(w, 1.0), b = viewMatrix * vec4(w + d * l, 1.0); vec2 s = normalize(vec2(-(b.y - a.y), b.x - a.x) + 1e-5); vec4 m = mix(a, b, position.y); m.xy += s * position.x * 0.011; y = position.y; k = smoothstep(18.0, 9.0, length(a.xyz)) * smoothstep(0.8, 3.0, -a.z); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float a; varying float k, y; void main(){ gl_FragColor = vec4(0.86, 0.93, 0.95, a * k * 0.42 * (1.0 - abs(y * 2.0 - 1.0) * 0.6)); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
  update(t: number, cam: THREE.Vector3, a: number): void { this.mesh.visible = a > 0.02; if (!this.mesh.visible) return; const u = this.mesh.material.uniforms; u.t.value = t; u.c.value.copy(cam); u.a.value = a; }
}
