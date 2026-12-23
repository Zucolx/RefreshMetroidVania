// Cielo del mundo abierto: degradado, cúmulos de estilo pintado y el Ojo.
import * as THREE from 'three';

export class Sky {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3(0.37, 0.27, 1).normalize() }, open: { value: 1 }, strength: { value: 0 }, top: { value: new THREE.Color('#4f93d6') }, low: { value: new THREE.Color('#cfe6f2') }, sun: { value: new THREE.Vector3(0.43, 0.8, -0.5).normalize() } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform float t, open, strength; uniform vec3 eye, top, low, sun; varying vec3 d;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.0);
          vec3 col = mix(low, top, pow(smoothstep(0.0, 0.7, y), 0.7));
          col += vec3(1.0, 0.86, 0.6) * pow(max(dot(v, sun), 0.0), 90.0) * 0.9;
          // El Ojo de la Calamidad: un velo en el cielo, sin contornos, que se adivina entre las nubes
          vec3 r = normalize(cross(vec3(0,1,0), eye)), u = cross(eye, r); float f = dot(v, eye);
          if (f > 0.5) {
            vec2 e = vec2(dot(v, r), dot(v, u)) / f / 0.235; float lid = min(open, 1.3) * 0.46 * (1.0 - e.x * e.x);
            float b = abs(e.y), inX = smoothstep(1.02, 0.8, abs(e.x)), inside = smoothstep(0.07, -0.05, b - lid) * inX, line = smoothstep(0.1, 0.0, abs(b - lid)) * inX;
            vec2 g = vec2(sin(t * 0.21) * 0.16, sin(t * 0.13) * 0.04 - 0.03); float rr = length(e - g), iris = smoothstep(0.36, 0.28, rr) * inside, haze = 0.55 + 0.45 * fbm(e * 3.0 + vec2(t * 0.012, 0.0)), pupil = smoothstep(0.17, 0.1, length((e - g) * vec2(2.4, 1.0))) * inside;
            float ring = smoothstep(0.1, 0.0, abs(rr - 0.3)) * inside, k = 0.62 + 0.38 * strength;
            vec3 warm = mix(top, vec3(0.62, 0.22, 0.36), 0.55); col = mix(col, mix(col, vec3(1.0, 0.97, 0.94), 0.5), inside * 0.26 * haze * k); col = mix(col, warm, (iris * 0.2 + ring * 0.16 + line * 0.2) * haze * k); col = mix(col, top * 0.45, pupil * 0.4 * haze * k);
          }
          // Cúmulos bajos en el horizonte, con base plana y cima redonda
          float a = atan(v.x, v.z) * 3.0;
          float band = fbm(vec2(a * 1.5 + t * 0.003, 3.0)) * 0.30 + fbm(vec2(a * 5.0 + t * 0.004, y * 12.0)) * 0.16;
          float cu = smoothstep(0.0, 0.016, band - 0.135 - y * 0.62) * smoothstep(0.01, 0.04, y);
          float lit = smoothstep(-0.02, 0.09, band - 0.19 - y * 0.62 + 0.05 * n(vec2(a * 9.0, y * 26.0)));
          col = mix(col, mix(vec3(1.0), mix(low, vec3(0.72, 0.80, 0.92), 0.6), lit), cu * 0.92);
          // Nubes altas
          vec2 q = v.xz / (y + 0.2);
          float c2 = smoothstep(0.54, 0.7, fbm(q * vec2(0.8, 1.7) + t * 0.005)) * smoothstep(0.18, 0.4, y); col = mix(col, vec3(1.0), c2 * 0.55);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(450, 40, 24), this.mat); this.mesh.renderOrder = 50; // el último de los opacos: solo se calcula donde de verdad se ve
     this.mesh.frustumCulled = false;
  }
}
