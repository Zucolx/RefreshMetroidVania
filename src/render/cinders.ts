// Ascuas que suben y ceniza que cae: el aire del Volcán y de la Fragua.
import * as THREE from 'three';
export class Cinders {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  constructor(n = 360) {
    const g = new THREE.InstancedBufferGeometry(), s = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 }, hot: { value: 0 } },
      // Las primeras son brasas que suben a tirones; el resto, copos de ceniza.
      vertexShader: `attribute vec4 seed; uniform float t, hot; uniform vec3 c; varying vec2 q; varying float k, e, w; void main(){ e = step(seed.w, 0.25 + hot * 0.5); vec3 R = vec3(32.0, 16.0, 32.0); float f = t * (0.6 + seed.y) + seed.w * 40.0; vec3 p = seed.xyz * R + mix(vec3(t * 0.7 + sin(f) * 0.8, -t * (0.5 + seed.w * 0.5), cos(f * 0.8) * 0.7), vec3(sin(f * 1.3) * 1.2 + t * 0.4, t * (1.3 + seed.y * 1.8), cos(f) * 1.1), e);
        vec3 o = c + mod(p - c, R) - R * 0.5; vec4 m = viewMatrix * vec4(o, 1.0); q = position.xy; float s = mix(0.035 + seed.y * 0.035, 0.03 + seed.x * 0.03, e); w = 0.55 + 0.45 * sin(f * 5.0); m.xy += position.xy * vec2(s, s * mix(1.0, 1.7, e)); k = smoothstep(16.0, 9.0, length(m.xyz)) * smoothstep(0.7, 1.8, -m.z); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform float a; varying vec2 q; varying float k, e, w; void main(){ float d = length(q); if (d > 1.0) discard; float v = a * k * smoothstep(1.0, 0.3, d); vec3 c = mix(vec3(0.30, 0.27, 0.27), mix(vec3(1.0, 0.26, 0.04), vec3(1.0, 0.78, 0.36), smoothstep(0.6, 0.0, d)) * (0.7 + w), e); gl_FragColor = vec4(c * v, v * mix(0.75, 0.25, e));
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  update(t: number, cam: THREE.Vector3, a: number, hot: number): void { this.mesh.visible = a > 0.02; if (!this.mesh.visible) return; const u = this.mesh.material.uniforms; u.t.value = t; u.c.value.copy(cam); u.a.value = a; u.hot.value = hot; }
}
