// Lo que llevan bajo los pies: cohete del Artificiero, viento de la Maga y ola del Alquimista.
import * as THREE from 'three';
import { StaticKit } from './static-kit.ts';
import { halo } from './props-view.ts';
import { besom } from './thorn-buildings.ts';
import { toon, withOutline } from './toon.ts';

export interface RideModel { g: THREE.Group; update(t: number, speed: number): void }
/** Cohete horizontal con estribos: se monta de lado, como una tabla. */
export function buildRocket(): RideModel {
  const g = new THREE.Group(), k = new StaticKit(), X: [number, number, number] = [Math.PI / 2, 0, 0];
  k.cyl(0.13, 0.15, 1.05, '#c9472f', [0, 0, 0], X, 16); k.add(new THREE.SphereGeometry(0.13, 16, 8, 0, 6.3, 0, 1.57).scale(1, 2.2, 1), '#f2e6cf', [0, 0, 0.52], X); k.cyl(0.158, 0.158, 0.07, '#c9a227', [0, 0, 0.36], X, 16); k.cyl(0.162, 0.162, 0.07, '#c9a227', [0, 0, -0.36], X, 16); k.cyl(0.15, 0.1, 0.16, '#3c3f4a', [0, 0, -0.6], X, 14);
  for (const s of [-1, 1]) { k.box(0.34, 0.03, 0.34, '#f2e6cf', [s * 0.24, -0.02, -0.4], [0, s * -0.5, 0]); k.box(0.17, 0.045, 0.24, '#4a3324', [0, 0.155, s * 0.25]); } k.box(0.03, 0.26, 0.3, '#f2e6cf', [0, 0.15, -0.46], [-0.4, 0, 0]);
  const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.5 })), 0.8); m.castShadow = true; g.add(m);
  const flames = ['#ff7a1a', '#ffd23a', '#ffffff'].map((c, i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.15 - i * 0.045, 1, 12).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.92 })); f.position.z = -0.64; g.add(f); return f; }), h = halo('#ff9a3a', 2, 0.7); h.position.z = -0.95; g.add(h);
  return { g, update(t, v) { flames.forEach((f, i) => { f.scale.set(1, 1, (0.85 - i * 0.22) * (0.8 + v * 0.016) * (0.85 + Math.sin(t * (47 + i * 13)) * 0.18)); }); } };
}
/** Remolino de viento con aros de runas bajo los pies. */
export function buildGale(): RideModel {
  const g = new THREE.Group(), rings = [[0.62, '#c9a8ff'], [0.42, '#8fe8ff'], [0.24, '#ffffff']].map(([r, c], i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r as number, 0.018, 5, 40, 5), new THREE.MeshBasicMaterial({ color: c as string, transparent: true, opacity: 0.85, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.y = -0.12 - i * 0.17; g.add(m); return m; }), star = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 3, 3), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.8, depthWrite: false })), h = halo('#b89aff', 2.2, 0.5); star.rotation.x = Math.PI / 2; star.position.y = -0.1; h.position.y = -0.3; g.add(star, h);
  return { g, update(t) { rings.forEach((r, i) => { r.rotation.z = t * (5 + i * 3) * (i % 2 ? -1 : 1); r.scale.setScalar(1 + Math.sin(t * 5 + i * 2) * 0.07); }); star.rotation.z = -t * 2.4; } };
}
/** La escoba que dejó la bruja, con el lazo rojo del Esgrimista ondeando. */
export function buildBroom(): RideModel {
  const g = new THREE.Group(), m = toon({ vertexColors: true, rim: 0.6 }), B = besom(m), k = new StaticKit(); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.11, 0.028, 5, 14).scale(1, 0.7, 0.6), '#c8304a', [s * 0.11, 0.1, -0.98], [0, 0, s * 0.5]); k.box(0.07, 0.012, 0.6, '#c8304a', [0.05, 0.1, -1.3], [0.12, 0.1, 0]); k.box(0.07, 0.012, 0.5, '#e8506a', [-0.06, 0.09, -1.25], [0.2, -0.16, 0]);
  const bow = new THREE.Mesh(k.build(), toon({ vertexColors: true })); bow.castShadow = true; g.add(B.pole, B.straw, bow); return { g, update(t, v) { B.straw.rotation.y = Math.sin(t * 11) * 0.05; bow.rotation.x = Math.sin(t * 13) * 0.03 * Math.min(1, v / 12); g.position.y += Math.sin(t * 2.6) * 0.03; } };
}
/** Cresta de poción sobre la que se desliza. */
export function buildWave(metal = false, sea = false): RideModel {
  const geo = new THREE.SphereGeometry(0.72, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.72, 0.42, 1.5), P = geo.getAttribute('position'); for (let i = 0; i < P.count; i++) { const z = P.getZ(i); P.setY(i, P.getY(i) * (z > 0 ? 1.1 - z * 0.25 : 1 + z * 0.3) + Math.max(0, z - 0.35) * 0.42); } if (sea) { /* Lengua de agua delante y, detrás, la cresta que rompe y se le echa encima */ const N = 26, M = 22, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = i / N, w = (j / M) * 2 - 1, a = Math.max(0, (u - 0.42) / 0.58), arc = Math.cos(w * 1.45), z = u < 0.42 ? 1.5 - u / 0.42 * 1.7 : -0.2 - Math.sin(a * 2.5) * 1.05, y = (u < 0.42 ? 0.12 + u * 0.55 : 0.35 + (1 - Math.cos(a * 2.35)) * 0.72) * arc; pos.push(w * (0.25 + 0.85 * Math.sin(Math.min(1, u * 1.7) * 1.57)) * (1 - a * a * 0.25), y, z - w * w * 0.5 * (0.4 + a)); } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, b, c, b, d, c); } geo.dispose(); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals(); return waveModel(g2, metal, sea); } geo.computeVertexNormals(); return waveModel(geo, metal, sea);
}
function waveModel(geo: THREE.BufferGeometry, metal: boolean, sea: boolean): RideModel {
  const g = new THREE.Group();
  const u = { t: { value: 0 }, k: { value: metal ? 1 : 0 }, s: { value: sea ? 1 : 0 } }, m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: sea ? THREE.DoubleSide : THREE.FrontSide, vertexShader: 'uniform float t; varying vec3 p, n, v; void main(){ p = position; vec3 q = position; q.y += sin(q.z * 9.0 + t * 16.0) * 0.025; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(q, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform float t, k, s; varying vec3 p, n, v; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))), b = sin(p.z * 13.0 + t * 18.0 + sin(p.x * 9.0) * 2.0); vec3 c = mix(mix(vec3(0.16, 0.62, 0.26), vec3(0.24, 0.29, 0.42), k), mix(vec3(0.62, 1.0, 0.45), vec3(0.72, 0.79, 0.92), k), smoothstep(0.2, 0.9, b * 0.5 + 0.5)); c = mix(c, mix(mix(vec3(0.13, 0.4, 0.8), vec3(0.42, 0.8, 1.0), smoothstep(0.1, 1.2, p.y)), vec3(1.0), smoothstep(1.12, 1.4, p.y + b * 0.1)), s); c = mix(c, vec3(1.0, 0.86, 0.2), k * smoothstep(0.97, 1.0, sin(p.z * 5.0 - t * 23.0 + sin(p.x * 14.0) * 3.0))); c = mix(c, vec3(0.93, 1.0, mix(0.85, 1.0, k)), smoothstep(0.55, 0.8, f) + smoothstep(0.9, 0.97, b) * 0.6); gl_FragColor = vec4(c, 0.93); }' })), h = halo(sea ? '#7fd0ff' : metal ? '#ffe23a' : '#7aff8a', 2.4, 0.35); g.add(m, h);
  return { g, update(t) { u.t.value = t; } };
}
