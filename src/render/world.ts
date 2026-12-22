// Escenario gris: terreno, bloques, peligros, mesas, carteles, cielo y luz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth } from '../core/math.ts';
import type { Kind, Level } from '../sim/level.ts';
import { toon, withOutline } from './toon.ts';

const COLORS: Record<Kind, string> = { stone: '#aeb2ba', dark: '#4a4b52', gold: '#c5a059', red: '#8d2c45', light: '#dfe2e8', shelf: '#c5a059', moss: '#7d9a5a', wood: '#8a6a48', bark: '#6a5240', rock: '#8a8d96', lily: '#5a9a5a' };
export const FOG = '#e3e6ec';

export class WorldView {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight('#fff3dc', 2.35);
  private lava: THREE.ShaderMaterial[] = [];
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private flames: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene, level: Level) {
    scene.add(this.group);
    scene.fog = new THREE.Fog(FOG, 55, 170);
    scene.add(new THREE.HemisphereLight('#eef3ff', '#c9b8a6', 1.05));
    this.sun.position.set(30, 46, -24); scene.add(this.sun, this.sun.target);
    const c = this.sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 120; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.09;

    this.terrain(level); this.solids(level); this.hazards(level); this.tables(level); this.signs(level);

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3(-0.12, 0.33, 1).normalize() }, open: { value: 1 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform float t, open; uniform vec3 eye; varying vec3 d;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ return n(p)*.5 + n(p*2.1)*.27 + n(p*4.3)*.15 + n(p*8.7)*.08; }
        void main(){
          vec3 v = normalize(d); float y = max(v.y, 0.0);
          vec3 col = mix(vec3(0.890,0.902,0.925), vec3(0.60,0.70,0.84), smoothstep(0.02, 0.75, y));
          vec2 q = v.xz / (y + 0.16);
          float cl = smoothstep(0.52, 0.62, fbm(q * 1.1 + t * 0.006)) * smoothstep(0.03, 0.2, y);
          float sh = smoothstep(0.52, 0.62, fbm(q * 1.1 + t * 0.006 + vec2(0.07, -0.09)));
          col = mix(col, mix(vec3(1.0), vec3(0.82,0.85,0.91), sh * 0.8), cl * 0.75);
          // El Ojo de la Calamidad, tenue, siempre en el mismo sitio.
          vec3 r = normalize(cross(vec3(0,1,0), eye)), u = cross(eye, r);
          float f = dot(v, eye);
          if (f > 0.5) {
            vec2 e = vec2(dot(v, r), dot(v, u)) / f / 0.34; float lid = open * 0.46 * (1.0 - e.x * e.x);
            float a = abs(e.y), inside = smoothstep(0.015, -0.015, a - lid) * step(abs(e.x), 1.0);
            float line = smoothstep(0.04, 0.012, abs(a - lid)) * step(abs(e.x), 1.02);
            vec2 g = vec2(sin(t * 0.21) * 0.16, sin(t * 0.13) * 0.04); float rr = length(e - g);
            float iris = smoothstep(0.34, 0.33, rr), rays = 0.75 + 0.25 * sin(atan(e.y - g.y, e.x - g.x) * 28.0);
            vec3 ec = mix(vec3(0.97,0.95,0.93), mix(vec3(0.48,0.11,0.2), vec3(0.77,0.63,0.35), smoothstep(0.12, 0.33, rr)) * rays, iris);
            ec = mix(ec, vec3(0.1,0.05,0.08), smoothstep(0.15, 0.14, length((e - g) * vec2(2.4, 1.0))));
            col = mix(col, ec, inside * 0.62); col = mix(col, vec3(0.48,0.11,0.2), line * 0.7);
            float ray = pow(max(0.0, sin(atan(e.y, e.x) * 12.0)), 8.0) * smoothstep(1.7, 1.05, length(e * vec2(1.0, 1.7))) * smoothstep(0.92, 1.1, length(e * vec2(1.0, 1.7)));
            col = mix(col, vec3(0.48,0.11,0.2), ray * 0.28);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), this.skyMat); this.sky.renderOrder = -1; this.sky.frustumCulled = false; scene.add(this.sky);
  }

  private terrain(l: Level): void {
    const n = l.cells + 1, c = l.size / l.cells, p = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx: number[] = [], A = new THREE.Color();
    const low = new THREE.Color('#b4b9c4'), high = new THREE.Color('#d6d9e0'), rock = new THREE.Color('#7d808a'), pit = new THREE.Color('#5d4550');
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const i = z * n + x, h = l.node(x, z), s = Math.hypot(l.node(Math.min(n - 1, x + 1), z) - l.node(Math.max(0, x - 1), z), l.node(x, Math.min(n - 1, z + 1)) - l.node(x, Math.max(0, z - 1))) / (2 * c);
      p.set([x * c - l.size / 2, h, z * c - l.size / 2], i * 3);
      A.copy(low).lerp(high, clamp(h / 5, 0, 1)).lerp(rock, smooth(clamp((s - 0.5) / 0.7, 0, 1))).lerp(pit, clamp(-h / 1.5, 0, 1) * 0.7); A.toArray(col, i * 3);
      if (x && z) idx.push(i - n - 1, i - 1, i - n, i - n, i - 1, i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, toon({ vertexColors: true, grid: true, rim: 0 })); m.receiveShadow = true; this.group.add(m);
  }

  private solids(l: Level): void {
    const by = new Map<Kind, THREE.BufferGeometry[]>(), edges: THREE.BufferGeometry[] = [], M = new THREE.Matrix4();
    const put = (k: Kind, g: THREE.BufferGeometry, angle: number) => { (by.get(k) ?? by.set(k, []).get(k)!).push(g); edges.push(new THREE.EdgesGeometry(g, angle)); };
    for (const b of l.blocks) { const g = new THREE.BoxGeometry(b.w, b.h, b.d); g.applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(b.pitch ?? 0, b.yaw ?? 0, 0, 'YXZ')).setPosition(b.x, b.y, b.z)); put(b.kind, g, 30); }
    for (const p of l.pillars) { const g = new THREE.CylinderGeometry(p.r, p.r, p.h, 20); g.translate(p.x, p.y, p.z); put(p.kind, g, 40); }
    for (const [k, gs] of by) { const m = new THREE.Mesh(mergeGeometries(gs), toon({ color: COLORS[k], grid: true, rim: 0 })); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    this.group.add(new THREE.LineSegments(mergeGeometries(edges), new THREE.LineBasicMaterial({ color: '#2a2a30', transparent: true, opacity: 0.55 })));
  }

  private hazards(l: Level): void {
    for (const h of l.hazards) {
      if (h.kind === 'spike') {
        const nx = Math.floor(h.w / 0.62), nz = Math.floor(h.d / 0.62), inst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 1, 5), toon({ color: '#d5d8df', rim: 0.6 }), nx * nz), M = new THREE.Matrix4(); let i = 0;
        for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) {
          const px = h.x - h.w / 2 + (x + 0.5) * (h.w / nx) + Math.sin(x * 7 + z * 3) * 0.1, pz = h.z - h.d / 2 + (z + 0.5) * (h.d / nz) + Math.cos(x * 5 + z * 11) * 0.1, H = 1 + Math.abs(Math.sin(x * 3.1 + z * 1.7)) * 0.55;
          inst.setMatrixAt(i++, M.makeRotationFromEuler(new THREE.Euler(Math.sin(z * 9 + x) * 0.13, x, Math.cos(x * 4 + z) * 0.13)).scale(new THREE.Vector3(1, H, 1)).setPosition(px, l.height(px, pz) + H * 0.42, pz));
        }
        inst.castShadow = inst.receiveShadow = true; this.group.add(inst);
      } else {
        const m = new THREE.ShaderMaterial({
          uniforms: { t: { value: 0 }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, fog: true,
          vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; uniform float t; void main(){ vec3 p = position; vec4 wp = modelMatrix * vec4(p, 1.0); wp.y += sin(wp.x * 1.3 + t) * 0.05 + cos(wp.z * 1.7 + t * 1.3) * 0.05; w = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
          fragmentShader: `#include <fog_pars_fragment>
            varying vec3 w; uniform float t;
            vec2 h(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3)))) * 43758.5453); }
            void main(){ vec2 p = w.xz * 0.55, i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
              for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = 0.5 + 0.38 * sin(t * 0.5 + 6.28 * h(i + g)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
              float e = b - a; vec3 c = mix(vec3(1.0, 0.86, 0.36), vec3(0.95, 0.38, 0.10), smoothstep(0.03, 0.12, e)); c = mix(c, vec3(0.62, 0.12, 0.10), smoothstep(0.12, 0.34, e));
              gl_FragColor = vec4(c, 1.0);
              #include <colorspace_fragment>
              #include <fog_fragment>
            }`,
        });
        const s = new THREE.Mesh(new THREE.PlaneGeometry(h.w + 5, h.d + 5, 30, 26).rotateX(-Math.PI / 2), m); s.position.set(h.x, h.y, h.z); this.lava.push(m); this.group.add(s);
      }
    }
  }

  private tables(l: Level): void {
    for (const t of l.tables) {
      const g = new THREE.Group(); g.position.set(t.x, l.height(t.x, t.z) > t.y - 3 && t.y < 1 ? l.height(t.x, t.z) : t.y, t.z); g.rotation.y = t.yaw;
      const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => { const m = withOutline(new THREE.Mesh(geo, toon({ color, rim: 0.2 })), 0.8); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      add(new THREE.CylinderGeometry(0.75, 0.72, 0.08, 28), '#7d5a3c', 0, 0.62, 0); add(new THREE.CylinderGeometry(0.11, 0.17, 0.6, 12), '#5a3f2a', 0, 0.3, 0); add(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 20), '#5a3f2a', 0, 0.03, 0);
      const cloth = add(new THREE.CylinderGeometry(0.5, 0.5, 0.012, 24), '#7a1c33', 0, 0.668, 0); cloth.children[0].visible = false;
      for (const a of [0.6, 2.7]) { add(new THREE.CylinderGeometry(0.27, 0.25, 0.07, 18), '#c5a059', Math.sin(a) * 1.15, 0.38, Math.cos(a) * 1.15); add(new THREE.CylinderGeometry(0.06, 0.08, 0.36, 8), '#5a3f2a', Math.sin(a) * 1.15, 0.18, Math.cos(a) * 1.15); }
      add(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10), '#f4f0e6', 0.08, 0.77, 0.05);
      add(new THREE.LatheGeometry([[0, 0], [0.11, 0.01], [0.13, 0.08], [0.09, 0.16], [0.05, 0.19], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 16), '#e8eaf0', -0.22, 0.675, 0.1);
      add(new THREE.CylinderGeometry(0.05, 0.036, 0.075, 12), '#e8eaf0', -0.02, 0.71, 0.3);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffb02e' })); fl.position.set(0.08, 0.93, 0.05); g.add(fl); this.flames.push(fl);
      // Estandarte para verla de lejos
      add(new THREE.CylinderGeometry(0.035, 0.04, 3.2, 8), '#5a3f2a', -0.9, 1.6, -0.9);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.25, 4, 6), toon({ color: '#7a1c33', side: THREE.DoubleSide, rim: 0 })); f.position.set(-0.53, 2.48, -0.9); f.castShadow = true; g.add(f);
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.17, 4), toon({ color: '#c5a059', side: THREE.DoubleSide, rim: 0 })); d.position.set(-0.53, 2.55, -0.89); g.add(d); const d2 = d.clone(); d2.position.z = -0.91; g.add(d2);
      this.group.add(g);
    }
  }

  private signs(l: Level): void {
    for (const s of l.signs) {
      const g = new THREE.Group(); g.position.set(s.x, s.y, s.z); g.rotation.y = Math.PI + Math.sin(s.x) * 0.2;
      const add = (geo: THREE.BufferGeometry, color: string, y: number, z = 0) => { const m = withOutline(new THREE.Mesh(geo, toon({ color, rim: 0.2 })), 0.8); m.position.set(0, y, z); m.castShadow = true; g.add(m); };
      add(new THREE.BoxGeometry(0.1, 1.5, 0.1), '#5a3f2a', 0.75); add(new THREE.BoxGeometry(1.15, 0.6, 0.08), '#e9dfc8', 1.3, 0.07);
      const c = document.createElement('canvas'); c.width = 384; c.height = 200; const x = c.getContext('2d')!; x.fillStyle = '#e9dfc8'; x.fillRect(0, 0, 384, 200); x.strokeStyle = '#7a1c33'; x.lineWidth = 8; x.strokeRect(12, 12, 360, 176);
      x.fillStyle = '#1e1e1e'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 62; do { x.font = `700 ${fs--}px "Segoe UI", system-ui, sans-serif`; } while (x.measureText(s.title).width > 330); x.fillText(s.title, 192, 104);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.56), new THREE.MeshBasicMaterial({ map: t })); f.position.set(0, 1.3, 0.118); g.add(f); this.group.add(g);
    }
  }

  update(t: number, focus: THREE.Vector3, cam: THREE.Vector3): void {
    for (const m of this.lava) m.uniforms.t.value = t;
    for (const [i, f] of this.flames.entries()) f.scale.set(1, 1.5 + Math.sin(t * 13 + i) * 0.35, 1);
    this.skyMat.uniforms.t.value = t;
    // Parpadeo del Ojo, muy de vez en cuando
    const b = (t % 19) / 0.35; this.skyMat.uniforms.open.value = b < 2 ? Math.abs(1 - b) : 1;
    this.sky.position.copy(cam);
    // La sombra sigue al jugador a saltos de texel, para que no tiemble.
    const s = 52 / this.sun.shadow.mapSize.x * 4, x = Math.round(focus.x / s) * s, z = Math.round(focus.z / s) * s, y = Math.round(focus.y / s) * s;
    this.sun.target.position.set(x, y, z); this.sun.position.set(x + 22, y + 46, z - 26);
  }
}
