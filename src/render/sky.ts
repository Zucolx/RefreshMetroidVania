// Cielo del mundo abierto: degradado, cúmulos de estilo pintado y el Ojo.
import * as THREE from 'three';
import { EYE } from '../data/story.ts';
import { DROP, SPAN } from './calamity.ts';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';

export class Sky {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uNoise: { value: noiseTexture() }, t: { value: 0 }, eye: { value: new THREE.Vector3(...EYE).normalize() }, uCal: { value: null }, veil: { value: 0 }, reveal: { value: 0 }, size: { value: 0.1 }, doom: { value: 0 }, night: { value: 0 }, dawn: { value: 1 }, cover: { value: 0 }, rosy: { value: 0 }, bow: { value: 0 }, top: { value: new THREE.Color('#4f93d6') }, low: { value: new THREE.Color('#cfe6f2') }, sun: { value: new THREE.Vector3(0.43, 0.8, -0.5).normalize() } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform sampler2D uCal; uniform float t, veil, reveal, size, doom, night, dawn, cover, rosy, bow; uniform vec3 eye, top, low, sun; varying vec3 d;
        ${noiseGLSL('n')}
        float fbm(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }
        float puff(float a, float y){ return fbm(vec2(a * 1.5 + t * 0.003, 3.0)) * 0.30 + fbm(vec2(a * 5.0 + t * 0.004, y * 12.0)) * 0.16; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.0);
          vec3 col = mix(low, top, pow(smoothstep(0.0, 0.7, y), 0.7));
          col += vec3(1.0, 0.86, 0.6) * pow(max(dot(v, sun), 0.0), 90.0) * 0.9 * (1.0 - night) * (1.0 - doom);
          if (night > 0.01) {
            // Noche del Claro: estrellas, aurora y una luna grande. El Ojo no llega hasta aquí.
            vec3 av = abs(v); vec2 sp = (av.y > max(av.x, av.z) ? v.xz / av.y : av.x > av.z ? v.zy / av.x + 7.0 : v.xy / av.z + 19.0) * 34.0; vec2 sc = floor(sp), sf = fract(sp) - 0.5; float sh = fract(sin(dot(sc, vec2(127.1, 311.7))) * 43758.5), s2 = fract(sh * 91.7);
            float star = smoothstep(0.10 + s2 * 0.07, 0.0, length(sf - (vec2(s2, fract(sh * 37.0)) - 0.5) * 0.6)) * step(0.62, sh) * (0.55 + 0.45 * sin(t * (1.0 + s2 * 2.0) + sh * 40.0)); col += vec3(0.85, 0.92, 1.0) * star * smoothstep(0.02, 0.35, y) * night;
            float az = atan(v.x, v.z), au = fbm(vec2(az * 2.6 + t * 0.012, 2.0 + t * 0.01)), h0 = 0.26 + au * 0.34, cur = smoothstep(h0 - 0.03, h0 + 0.03, y) * smoothstep(h0 + 0.42, h0, y), ray = 0.5 + 0.5 * n(vec2(az * 26.0 + t * 0.05, 1.5)); col += mix(vec3(0.2, 0.95, 0.75), vec3(0.75, 0.45, 1.0), smoothstep(h0, h0 + 0.3, y)) * cur * ray * 0.42 * night * dawn;
            vec3 md = normalize(vec3(0.30, 0.42, 0.86)); float mc = dot(v, md), mr = acos(clamp(mc, -1.0, 1.0)); vec3 mx = normalize(cross(vec3(0, 1, 0), md)); vec2 mp = vec2(dot(v, mx), dot(v, cross(md, mx))) * 11.0; float disc = smoothstep(0.094, 0.089, mr), sea = smoothstep(0.42, 0.66, fbm(mp * 1.7 + 4.0));
            col += vec3(0.62, 0.74, 1.0) * (exp(-mr * 7.5) * 0.55 + exp(-mr * 26.0) * 0.4) * night * (0.6 + 0.4 * dawn); col = mix(col, mix(vec3(1.0, 0.985, 0.93), vec3(0.80, 0.84, 0.98), sea * 0.75), disc * night);
          }
          // La Calamidad: a diario, un velo detrás de las nubes; cuando se muestra, se abre paso entre ellas.
          vec3 r = normalize(cross(vec3(0,1,0), eye)), u = cross(eye, r); float f = dot(v, eye); vec4 cal = vec4(0.0); vec2 ce = vec2(9.0);
          if (f > 0.3 && veil + reveal > 0.003) { ce = vec2(dot(v, -r), dot(v, u)) / f / size; vec2 tc = (ce + vec2(0.0, ${DROP.toFixed(2)})) / ${(SPAN * 2).toFixed(2)} + 0.5; vec2 in01 = step(vec2(0.0), tc) * step(tc, vec2(1.0)); cal = texture2D(uCal, tc) * in01.x * in01.y; }
          vec3 own = pow(cal.rgb / max(cal.a, 0.004), vec3(2.2));
          { float hz = 0.62 + 0.38 * fbm(ce * 0.7 + vec2(t * 0.012, 0.0)), core = smoothstep(1.15, 0.75, length(ce)); col = mix(col, mix(mix(low, top, 0.75) * 0.8, own, 0.42 + 0.3 * core), min(1.0, cal.a * veil * hz * (1.0 + 0.7 * core)) * (1.0 - night)); }
          // Cúmulos bajos en el horizonte, con base plana y cima redonda
          float a = atan(v.x, v.z) * 3.0;
          float band = puff(a, y);
          // Al oeste el ángulo da la vuelta: se funden los dos lados para que no haya corte.
          { float s = smoothstep(8.4, 9.425, abs(a)) * 0.5; if (s > 0.0) band = mix(band, puff(a - sign(a) * 18.8496, y), s); }
          float cu = smoothstep(0.0, 0.016, band - 0.135 - y * 0.62) * smoothstep(0.01, 0.04, y);
          float lit = smoothstep(-0.02, 0.09, band - 0.19 - y * 0.62 + 0.05 * n(vec2(a * 9.0, y * 26.0)));
          col = mix(col, mix(mix(mix(mix(vec3(1.0), low * 1.22, rosy), vec3(0.62, 0.17, 0.13), doom), low * 1.5, night), mix(low, mix(mix(vec3(0.72, 0.80, 0.92), top, max(doom, rosy * 0.8)), top, night), 0.6), lit), cu * mix(0.92, 0.55, night));
          // Nubes altas
          vec2 q = v.xz / (y + 0.2);
          float c2 = smoothstep(0.54, 0.7, fbm(q * vec2(0.8, 1.7) + t * 0.005)) * smoothstep(0.18, 0.4, y); col = mix(col, mix(vec3(1.0), low * mix(1.0, 1.15, rosy), max(max(night, doom), rosy)), c2 * mix(0.55, 0.25, night));
          // Cielo encapotado del Pantano: capas de nubes que corren despacio.
          if (cover > 0.01) { vec2 cq = v.xz / (y + 0.16); float l1 = fbm(cq * 0.55 + t * 0.012), l2 = fbm(cq * 1.25 + vec2(t * 0.02, 3.0)); vec3 cl = mix(low * 1.06, top * 0.86, smoothstep(0.3, 0.75, l1)); cl = mix(cl, low * 1.16, smoothstep(0.52, 0.8, l2) * 0.6); cl = mix(low, cl, smoothstep(0.0, 0.22, y)); col = mix(col, cl, cover * 0.94); }
          // Arcoíris del Asentamiento: arco doble hacia el este, por delante de las nubes
          if (bow > 0.004) { float ra = acos(clamp(dot(v, normalize(vec3(0.16, -0.16, 1.0))), -1.0, 1.0)), q1 = (ra - 0.60) / 0.085, q2 = (0.86 - ra) / 0.10; vec3 r1 = clamp(vec3(1.5 - abs(q1 * 4.0 - 3.6), 1.5 - abs(q1 * 4.0 - 2.1), 1.5 - abs(q1 * 4.0 - 0.8)), 0.0, 1.0), r2 = clamp(vec3(1.5 - abs(q2 * 4.0 - 3.6), 1.5 - abs(q2 * 4.0 - 2.1), 1.5 - abs(q2 * 4.0 - 0.8)), 0.0, 1.0); float w1 = smoothstep(0.0, 0.2, q1) * smoothstep(1.0, 0.8, q1), w2 = smoothstep(0.0, 0.25, q2) * smoothstep(1.0, 0.75, q2), hz = smoothstep(-0.01, 0.10, y) * bow * (1.0 - night) * (1.0 - doom); col = mix(col, min(vec3(1.0), col * 0.62 + r1 * 0.62), w1 * 0.62 * hz); col = mix(col, min(vec3(1.0), col * 0.75 + r2 * 0.45), w2 * 0.26 * hz); col += vec3(0.05) * smoothstep(0.60, 0.30, ra) * hz; }
          if (reveal > 0.003) { float wisp = smoothstep(0.42, 0.75, fbm(ce * 0.55 + vec2(t * 0.02, -t * 0.008))) * smoothstep(0.7, 2.4, length(ce)); col = mix(col, own, cal.a * reveal * (1.0 - 0.6 * wisp)); }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(450, 40, 24), this.mat); this.mesh.renderOrder = 50; // el último de los opacos: solo se calcula donde de verdad se ve
     this.mesh.frustumCulled = false;
  }
}
