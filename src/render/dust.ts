// Arena que lleva el viento por el Páramo: hilos casi horizontales y motas.
import * as THREE from 'three';
export class Dust {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor(n = 420) {
    const g = new THREE.InstancedBufferGeometry(), s = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 }, col: { value: new THREE.Color('#ffe6b8') } },
      vertexShader: `attribute vec4 seed; uniform float t; uniform vec3 c; varying vec2 q; varying float k; void main(){ vec3 R = vec3(36.0, 11.0, 36.0); float gust = 0.6 + 0.4 * sin(t * 0.35 + seed.w * 2.0), f = t * (0.8 + seed.y); vec3 w = normalize(vec3(-0.55, 0.0, -0.84));
        vec3 p = seed.xyz * R + w * t * (6.0 + seed.w * 7.0) + vec3(0.0, sin(f * 1.7 + seed.x * 30.0) * 0.5, 0.0); vec3 o = c + mod(p - c, R) - R * 0.5; vec4 m = viewMatrix * vec4(o, 1.0); vec2 dir = (viewMatrix * vec4(w, 0.0)).xy; float l = max(length(dir), 0.12); dir /= l;
        q = position.xy; float th = step(0.55, seed.w), L = mix(0.035, 0.55 * l + 0.05, th), T = mix(0.03, 0.009, th); vec2 e = dir * position.x * L + vec2(-dir.y, dir.x) * position.y * T; m.xy += e; k = gust * mix(0.75, 0.55, th) * smoothstep(18.0, 9.0, length(m.xyz)) * smoothstep(0.9, 2.6, -m.z); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform float a; uniform vec3 col; varying vec2 q; varying float k; void main(){ float v = a * k * smoothstep(1.0, 0.1, abs(q.x)) * smoothstep(1.0, 0.2, abs(q.y)); if (v < 0.01) discard; gl_FragColor = vec4(col, v);
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  update(t: number, cam: THREE.Vector3, a: number): void { this.mesh.visible = a > 0.02; if (!this.mesh.visible) return; const u = this.mesh.material.uniforms; u.t.value = t; u.c.value.copy(cam); u.a.value = a; }
}
