// Pétalos que caen sin prisa por el Bosque espinoso y el Pueblo de las Rosas.
import * as THREE from 'three';
export class Petals {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor(n = 420) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2, 2, 2), s = new Float32Array(n * 4); g.setAttribute('position', q.getAttribute('position')); g.setIndex(q.getIndex()); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 }, dusk: { value: 1 } },
      // Cada pétalo se mece de lado a lado y da vueltas sobre sí mismo.
      vertexShader: `attribute vec4 seed; uniform float t; uniform vec3 c; varying vec2 q; varying float k, s; void main(){ vec3 R = vec3(34.0, 15.0, 34.0); float w = seed.w * 6.28, f = t * (0.7 + seed.w * 0.8) + w; vec3 p = seed.xyz * R + vec3(t * 0.9 + sin(f) * 0.9, -t * (0.75 + seed.w * 0.7), t * 0.35 + cos(f * 0.8) * 0.8); vec3 o = c + mod(p - c, R) - R * 0.5;
        float r = f * 1.7, e = sin(f * 1.3) * 1.2; vec3 l = vec3(position.xy * vec2(0.055, 0.08), 0.0); l.z = l.x * l.x * 5.0 + l.y * l.y * 2.0; l.yz = mat2(cos(e), sin(e), -sin(e), cos(e)) * l.yz; l.xz = mat2(cos(r), sin(r), -sin(r), cos(r)) * l.xz;
        vec4 m = viewMatrix * vec4(o + l * (0.8 + seed.y * 0.6), 1.0); q = position.xy; s = seed.w; k = smoothstep(17.0, 10.0, length(m.xyz)) * smoothstep(0.7, 1.8, -m.z); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform float a, dusk; varying vec2 q; varying float k, s; void main(){ float d = length(vec2(q.x * (1.15 - q.y * 0.35), q.y)); if (d > 1.0 || (q.y > 0.7 && abs(q.x) < (q.y - 0.7) * 0.7)) discard; vec3 c = mix(mix(vec3(0.85, 0.19, 0.35), vec3(1.0, 0.56, 0.68), s), vec3(1.0, 0.85, 0.9), step(0.8, s)); c *= 0.82 + 0.24 * q.y; gl_FragColor = vec4(c * mix(1.0, 0.82, dusk), a * k);
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  update(t: number, cam: THREE.Vector3, a: number, dusk: number): void { this.mesh.visible = a > 0.02; if (!this.mesh.visible) return; const u = this.mesh.material.uniforms; u.t.value = t; u.c.value.copy(cam); u.a.value = a; u.dusk.value = dusk; }
}
