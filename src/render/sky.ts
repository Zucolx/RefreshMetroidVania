// Cielo del mundo abierto: degradado, cúmulos de estilo pintado y el Ojo.
import * as THREE from 'three';

export class Sky {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3(0.37, 0.27, 1).normalize() }, open: { value: 1 }, top: { value: new THREE.Color('#4f93d6') }, low: { value: new THREE.Color('#cfe6f2') }, sun: { value: new THREE.Vector3(0.43, 0.8, -0.5).normalize() } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform float t, open; uniform vec3 eye, top, low, sun; varying vec3 d;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.0);
          vec3 col = mix(low, top, pow(smoothstep(0.0, 0.7, y), 0.7));
          col += vec3(1.0, 0.86, 0.6) * pow(max(dot(v, sun), 0.0), 90.0) * 0.9;
          // Cúmulos bajos en el horizonte, con base plana y cima redonda
          float a = atan(v.x, v.z) * 3.0;
          float band = fbm(vec2(a * 1.5 + t * 0.003, 3.0)) * 0.30 + fbm(vec2(a * 5.0 + t * 0.004, y * 12.0)) * 0.16;
          float cu = smoothstep(0.0, 0.016, band - 0.135 - y * 0.62) * smoothstep(0.01, 0.04, y);
          float lit = smoothstep(-0.02, 0.09, band - 0.19 - y * 0.62 + 0.05 * n(vec2(a * 9.0, y * 26.0)));
          col = mix(col, mix(vec3(1.0), mix(low, vec3(0.72, 0.80, 0.92), 0.6), lit), cu * 0.92);
          // Nubes altas
          vec2 q = v.xz / (y + 0.2);
          float c2 = smoothstep(0.54, 0.7, fbm(q * vec2(0.8, 1.7) + t * 0.005)) * smoothstep(0.18, 0.4, y); col = mix(col, vec3(1.0), c2 * 0.55);
          // El Ojo de la Calamidad
          vec3 r = normalize(cross(vec3(0,1,0), eye)), u = cross(eye, r); float f = dot(v, eye);
          if (f > 0.5) {
            vec2 e = vec2(dot(v, r), dot(v, u)) / f / 0.235; float lid = min(open, 1.3) * 0.46 * (1.0 - e.x * e.x);
            float b = abs(e.y), inside = smoothstep(0.015, -0.015, b - lid) * step(abs(e.x), 1.0), line = smoothstep(0.045, 0.012, abs(b - lid)) * step(abs(e.x), 1.02);
            vec2 g = vec2(sin(t * 0.21) * 0.16, sin(t * 0.13) * 0.04 - 0.03); float rr = length(e - g), iris = smoothstep(0.34, 0.33, rr), rays = 0.75 + 0.25 * sin(atan(e.y - g.y, e.x - g.x) * 28.0);
            vec3 ec = mix(vec3(0.97,0.95,0.93), mix(vec3(0.48,0.11,0.2), vec3(0.77,0.63,0.35), smoothstep(0.12, 0.33, rr)) * rays, iris);
            ec = mix(ec, vec3(0.1,0.05,0.08), smoothstep(0.15, 0.14, length((e - g) * vec2(2.4, 1.0))));
            col = mix(col, ec, inside * 0.7); col = mix(col, vec3(0.48,0.11,0.2), line * 0.75);
            float ray = pow(max(0.0, sin(atan(e.y, e.x) * 12.0)), 8.0) * smoothstep(1.7, 1.05, length(e * vec2(1.0, 1.7))) * smoothstep(0.92, 1.1, length(e * vec2(1.0, 1.7))); col = mix(col, vec3(0.48,0.11,0.2), ray * 0.3);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(450, 40, 24), this.mat); this.mesh.renderOrder = 50; // el último de los opacos: solo se calcula donde de verdad se ve
     this.mesh.frustumCulled = false;
  }
}
