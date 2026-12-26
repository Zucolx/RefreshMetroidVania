// Barrera de luz que cierra las salas de desafío. Con el Títere Gigante son hilos que cuelgan del telar.
import * as THREE from 'three';
import type { Game } from '../sim/game.ts';

export class ArenaView {
  private m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private k = 0;
  constructor(scene: THREE.Scene) {
    this.m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 }, s: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 u; uniform float t, a, s; float h(float n){ return fract(sin(n * 91.7) * 4375.5); } void main(){ if (s > 0.5) { float l = 0.0; for (int i = 0; i < 2; i++) { float n = i == 0 ? 90.0 : 57.0, x = u.x * n + sin(u.y * 3.0 + t * 0.7 + float(i)) * 0.12, k = h(floor(x) + float(i) * 13.0); l += smoothstep(0.035, 0.0, abs(fract(x) - 0.5 - (k - 0.5) * 0.7)) * (0.35 + 0.65 * k) * step(1.0 - u.y, 0.35 + k); } gl_FragColor = vec4(mix(vec3(0.8, 0.12, 0.1), vec3(0.9, 0.78, 0.74), smoothstep(0.0, 0.5, u.y)), (l * 0.5 + 0.1 * pow(1.0 - u.y, 5.0)) * a * (gl_FrontFacing ? 0.22 : 1.0)); return; } vec2 q = vec2(u.x * 40.0, u.y * 7.0 - t * 0.25); vec2 f = abs(fract(q + vec2(0.5 * mod(floor(q.y), 2.0), 0.0)) - 0.5); float d = smoothstep(0.42, 0.5, max(f.x, f.y)); float b = smoothstep(0.92, 1.0, sin(u.x * 62.8 + t) * 0.5 + sin(u.y * 30.0 - t * 5.0) * 0.5 + 0.2); vec3 c = mix(vec3(0.55, 0.25, 0.95), vec3(0.95, 0.75, 1.0), d + b); gl_FragColor = vec4(c, (0.14 + d * 0.4 + b * 0.35) * pow(1.0 - u.y, 1.4) * a); }' }));
    this.m.visible = false; this.m.renderOrder = 3; scene.add(this.m);
  }
  update(dt: number, t: number, g: Game): void { const a = g.arenas.active; this.k += ((a ? 1 : 0) - this.k) * Math.min(1, dt * 5); if (a) { this.m.position.set(a.def.x, a.def.y - 0.5, a.def.z); this.m.scale.set(a.def.r, a.def.id === 'titere' ? 20 : 9, a.def.r); this.m.material.uniforms.s.value = a.def.id === 'titere' ? 1 : 0; } this.m.visible = this.k > 0.02; this.m.material.uniforms.t.value = t; this.m.material.uniforms.a.value = this.k; }
}
