// Modelos de los objetos del mundo: cofres, cristales, campanas, tesoros,
// setas saltarinas, corrientes, luces guía, monedas y la puerta mágica.
import * as THREE from 'three';
import type { Game } from '../sim/game.ts';
import type { Coin, Prop } from '../sim/props.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

const PI = Math.PI, GOLD = '#c5a059', WINE = '#7a1c33';
const solid = () => toon({ vertexColors: true, rim: 0.4 });
const mesh = (k: StaticKit, m: THREE.Material = solid(), outline = false) => { const o = new THREE.Mesh(k.build(), m); o.castShadow = o.receiveShadow = true; return outline ? withOutline(o, 0.8) : o; };
const glowMat = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1, blending: o < 1 ? THREE.AdditiveBlending : THREE.NormalBlending });
let haloTex: THREE.CanvasTexture | null = null;
export function halo(color: string, size: number, a = 0.6): THREE.Sprite {
  if (!haloTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); haloTex = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); return s;
}
/** Columna de luz suave (cofres listos, corriente de aire). */
function column(r: number, h: number, color: string, flow: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true).translate(0, h / 2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(color) }, a: { value: 1 }, f: { value: flow } },
    vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform float t, a, f; uniform vec3 c; void main(){ float e = abs(dot(normalize(n), normalize(v))); float s = smoothstep(0.55, 1.0, sin(u.x * 50.0 + sin(u.y * 7.0) * 2.0 + u.y * 9.0) * 0.5 + sin(u.y * 26.0 - t * f + u.x * 19.0) * 0.5 + 0.35); gl_FragColor = vec4(mix(c, vec3(1.0), s * 0.5), (0.10 + s * 0.4) * e * (1.0 - u.y) * smoothstep(0.0, 0.06, u.y) * a); }' }));
}

interface View { g: THREE.Group; update(dt: number, t: number, p: Prop, game: Game): void }
const make: Partial<Record<Prop['def']['kind'], (p: Prop) => View>> = {
  chest(p) {
    const g = new THREE.Group(), rare = !!p.def.gives, wood = rare ? WINE : '#8a5c3a', b = new StaticKit(), l = new StaticKit(); g.rotation.y = p.def.yaw ?? 0;
    b.box(1.05, 0.5, 0.68, wood, [0, 0.27, 0]); for (const x of [-0.42, 0, 0.42]) b.box(0.1, 0.54, 0.72, GOLD, [x, 0.27, 0]); b.box(1.09, 0.08, 0.72, GOLD, [0, 0.05, 0]); b.box(0.95, 0.03, 0.58, '#2a1a1a', [0, 0.51, 0]);
    const lid = new THREE.CylinderGeometry(0.34, 0.34, 1.05, 14, 1, false, PI / 2, PI).rotateZ(PI / 2).rotateX(PI); lid.scale(1, 0.9, 1); l.add(lid, wood, [0, 0, 0.34], [PI, 0, 0]); for (const x of [-0.42, 0, 0.42]) l.add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14, 1, false, PI / 2, PI).rotateZ(PI / 2).rotateX(PI), GOLD, [x, 0, 0.34], [PI, 0, 0]);
    l.box(0.24, 0.26, 0.08, '#e8c878', [0, 0.02, 0.7]); l.box(0.06, 0.1, 0.04, '#2a1a1a', [0, 0, 0.75]);
    const body = mesh(b, solid(), true), top = new THREE.Group(); top.position.set(0, 0.52, -0.34); top.add(mesh(l, solid(), true)); g.add(body, top);
    const ch = new StaticKit(); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) ch.add(new THREE.TorusGeometry(0.075, 0.024, 5, 8), '#5a5a68', [-0.5 + i * 0.125, 0.42 + s * (i - 4) * 0.09, 0.4], [i % 2 ? PI / 2 : 0, 0, s * 0.6]); ch.cyl(0.13, 0.13, 0.08, '#6a6a78', [0, 0.42, 0.44], [PI / 2, 0, 0]); const chain = mesh(ch); g.add(chain);
    const ray = column(0.55, 2.6, rare ? '#ffb0c8' : '#ffe2a0', 6); g.add(ray); let open = p.on ? 1 : 0;
    return { g, update(dt, t, o, game) { const locked = !!o.def.lock && !game.story?.has(o.def.lock); chain.visible = locked && !o.on; open += ((o.on ? 1 : 0) - open) * Math.min(1, dt * 7); top.rotation.x = -open * 1.9; ray.visible = !locked && !o.on; ray.material.uniforms.t.value = t; body.rotation.z = !o.on && !locked && o.t % 4 < 0.3 ? Math.sin(o.t * 50) * 0.02 : 0; } };
  },
  heart() {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, -0.42); s.bezierCurveTo(-0.5, -0.08, -0.44, 0.36, -0.16, 0.36); s.bezierCurveTo(-0.04, 0.36, 0, 0.26, 0, 0.2); s.bezierCurveTo(0, 0.26, 0.04, 0.36, 0.16, 0.36); s.bezierCurveTo(0.44, 0.36, 0.5, -0.08, 0, -0.42);
    const m = withOutline(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 3 }).translate(0, 0, -0.05), toon({ color: '#ff4f74', rim: 1 })), 0.9); m.castShadow = true; g.add(m, halo('#ff7a9a', 2.4)); return spin(g, 1);
  },
  mana() { const g = new THREE.Group(), m = withOutline(new THREE.Mesh(new THREE.OctahedronGeometry(0.34).scale(0.8, 1.35, 0.8), toon({ color: '#5aa8ff', rim: 1 })), 0.9); g.add(m, halo('#7ac0ff', 2.4)); return spin(g, 1); },
  score() { const g = new THREE.Group(), k = new StaticKit(); k.box(0.62, 0.82, 0.03, '#f6ecd0', [0, 0, 0]); for (let i = 0; i < 4; i++) k.box(0.48, 0.015, 0.04, '#5a4636', [0, 0.26 - i * 0.17, 0]); for (let i = 0; i < 5; i++) k.ball(0.04, '#2a1a1a', [-0.2 + i * 0.1, 0.2 - (i % 3) * 0.17, 0], [1.2, 0.9, 1], 6); g.add(mesh(k, solid(), true), halo('#ffe9b0', 2.2)); return spin(g, 1); },
  ingredient(p) {
    const g = new THREE.Group(), k = new StaticKit(), id = p.def.id, c = id === 'seta' ? '#7fffd4' : id === 'flor' ? '#ff9ad0' : '#ffd23a';
    if (id === 'seta') { k.cyl(0.08, 0.13, 0.6, '#e8fff6', [0, 0.3, 0]); k.add(new THREE.SphereGeometry(0.38, 16, 8, 0, 6.3, 0, 1.6), '#4fd8b8', [0, 0.5, 0], undefined, { top: '#a8ffe6' }); for (let i = 0; i < 6; i++) k.ball(0.05, '#ffffff', [Math.sin(i) * 0.24, 0.76 - (i % 2) * 0.05, Math.cos(i) * 0.24]); }
    else if (id === 'flor') { k.cyl(0.03, 0.04, 0.7, '#5aa05a', [0, 0.35, 0]); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.add(new THREE.SphereGeometry(0.2, 8, 6).scale(0.6, 0.22, 1.1), '#ff9ad0', [Math.sin(a) * 0.24, 0.78, Math.cos(a) * 0.24], [-0.5, a, 0], { top: '#ffd3ea' }); } k.ball(0.11, '#fff3a8', [0, 0.82, 0]); }
    else { k.cyl(0.03, 0.05, 0.5, '#6a4a34', [0, 0.25, 0]); for (let i = 0; i < 6; i++) k.ball(0.12, '#f0b020', [Math.sin(i * 1.1) * 0.16, 0.55 + (i % 3) * 0.12, Math.cos(i * 1.1) * 0.16], [1, 1, 1], 9, { top: '#ffe27a' }); for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.2, 7, 5).scale(1, 0.2, 0.5), '#4f9a4a', [s * 0.2, 0.42, 0], [0, 0, s * 0.4]); }
    const h = halo(c, 2.6, 0.7), r = column(0.42, 3.2, c, 5); h.position.y = 0.6; g.add(mesh(k, solid(), true), h, r); return { g, update(_d, t, o) { g.visible = !o.on; h.material.opacity = 0.5 + Math.sin(t * 3) * 0.2; r.material.uniforms.t.value = t; } };
  },
  crystal() {
    const g = new THREE.Group(), k = new StaticKit(); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.15, -0.2], [0.75, 0.25], [0.45, 0.75], [0.28 + (i % 2) * 0.1, 1.35]].map(([r, y]) => new THREE.Vector3(Math.sin(a + y * 0.5) * r, y, Math.cos(a + y * 0.5) * r))), 9, 0.1, 6), '#6d5361', [0, 0, 0], undefined, { top: '#7fa06a' }); }
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.46).scale(0.8, 1.7, 0.8), toon({ color: '#5a5670', rim: 0.8 })); m.position.y = 1.15; m.castShadow = true; const h = halo('#7ffff0', 5, 0), ray = column(0.8, 13, '#7ffff0', 7); h.position.y = 1.2; const pl = new THREE.PointLight('#7ffff0', 0, 14, 1.4); pl.position.y = 1.6; g.add(mesh(k), withOutline(m, 1), h, ray, pl); let e = 0;
    return { g, update(dt, t, o) { e += ((o.on ? 1 : 0) - e) * Math.min(1, dt * 4); const hit = o.since < 0.4 ? 1 - o.since / 0.4 : 0; (m.material as THREE.MeshToonMaterial).color.set('#5a5670').lerp(C.set('#6ff5e6'), e); (m.material as THREE.MeshToonMaterial).emissive.setRGB(0.1 * e + hit, 0.5 * e + hit, 0.48 * e + hit); m.rotation.y = t * (0.2 + e); m.position.y = 1.15 + Math.sin(t * 1.5) * 0.07 * e; m.scale.setScalar(1 + hit * 0.3); h.material.opacity = e * (0.55 + Math.sin(t * 2.4) * 0.12); ray.visible = e > 0.02; ray.material.uniforms.t.value = t; ray.material.uniforms.a.value = e * 0.8; pl.intensity = e * 14; } };
  },
  bell() {
    const g = new THREE.Group(), k = new StaticKit(), hang = new THREE.Group(); k.add(new THREE.LatheGeometry([[0, 0.42], [0.12, 0.41], [0.2, 0.3], [0.24, 0.05], [0.31, -0.12], [0.38, -0.2], [0.33, -0.2], [0, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 18), '#c99a45', [0, 0, 0], undefined, { top: '#f2d288' }); k.ball(0.09, '#7a5a2a', [0, -0.24, 0]); const m = mesh(k, solid(), true); m.position.y = -0.3; hang.position.y = 0.3; hang.add(m); const h = halo('#ffe08a', 2.2, 0); g.add(hang, h); const rope = new StaticKit(); rope.cyl(0.03, 0.03, 0.5, '#6a4a34', [0, 0.65, 0]); rope.box(0.9, 0.12, 0.12, '#6b4a35', [0, 0.92, 0]); g.add(mesh(rope));
    return { g, update(_d, t, o, game) { const s = Math.max(0, 1 - o.since / 1.6), done = game.story?.has('bell:' + o.def.group); hang.rotation.z = Math.sin(o.since * 11) * 0.7 * s + Math.sin(t * 1.3) * 0.03; h.material.opacity = done ? 0.35 : o.on ? 0.35 + 0.35 * Math.sin(t * (o.left < 4 ? 18 : 6)) ** 2 : 0; } };
  },
  bounce() {
    const g = new THREE.Group(), k = new StaticKit(), cap = new THREE.Group(); k.cyl(0.34, 0.5, 0.7, '#f3e6cc', [0, 0.35, 0], undefined, 12); const c = new THREE.SphereGeometry(1.15, 22, 9, 0, 6.3, 0, 1.6); c.scale(1, 0.42, 1); const q = new StaticKit(); q.add(c, '#e0963a', [0, 0, 0], undefined, { top: '#ffd06a', jitter: 0 }); q.cyl(1.13, 0.5, 0.16, '#f8e8c4', [0, -0.07, 0], undefined, 20); for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.68 : 0; q.cyl(0.17, 0.17, 0.05, '#fff6de', [Math.sin(a) * r, 0.47 - r * r * 0.23, Math.cos(a) * r], [Math.cos(a) * r * 0.5, 0, -Math.sin(a) * r * 0.5], 10); } cap.add(mesh(q, solid(), true)); cap.position.y = 0.62; g.add(mesh(k), cap);
    return { g, update(_d, t, o) { const u = o.since, s = u < 0.9 ? Math.exp(-u * 5) * Math.cos(u * 26) : 0; cap.scale.set(1 + s * 0.22, 1 - s * 0.55 + Math.sin(t * 2) * 0.015, 1 + s * 0.22); } };
  },
  wind(p) { const g = new THREE.Group(), c = column(p.def.r!, p.def.h!, '#d8fff6', 14), d = column(p.def.r! * 0.55, p.def.h!, '#ffffff', 20); g.add(c, d); return { g, update(_d, t, o) { g.visible = o.on; c.material.uniforms.t.value = d.material.uniforms.t.value = t; c.rotation.y = t * 0.6; d.rotation.y = -t; } }; },
  wisp() { const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 9), glowMat('#ffffff')), h = halo('#9fd8ff', 1.7, 0.9), wings: THREE.Mesh[] = []; for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.24, 10).scale(0.6, 1, 1).translate(s * 0.17, 0.05, 0), glowMat('#cfeeff', 0.6)); w.material.side = THREE.DoubleSide; wings.push(w); g.add(w); } g.add(core, h);
    return { g, update(_d, t, o, game) { g.position.y = o.pos.y + Math.sin(t * 2.6) * 0.22; g.rotation.y = Math.atan2(game.player.pos.x - o.pos.x, game.player.pos.z - o.pos.z); wings.forEach((w, i) => { w.rotation.y = Math.sin(t * 24) * 0.9 * (i ? 1 : -1); }); h.material.opacity = 0.7 + Math.sin(t * 5) * 0.2; } }; },
  amulet() {
    const g = new THREE.Group(), k = new StaticKit(), cage = new THREE.Group(); k.cyl(1, 1.3, 0.35, '#8b8793', [0, 0.15, 0], undefined, 10, { top: '#9fb39a' }); k.cyl(0.55, 0.75, 0.75, '#9a96a2', [0, 0.65, 0], undefined, 10); k.cyl(0.75, 0.62, 0.16, '#b3afb8', [0, 1.06, 0], undefined, 10);
    for (let i = 0; i < 9; i++) { const a = i * 0.698, q = new StaticKit(); q.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[1.6, -0.3], [1.75, 1], [1.25, 2.3], [0.15, 2.9]].map(([r, y]) => new THREE.Vector3(Math.sin(y * 0.4) * 0.3, y, r))), 12, 0.13, 6), '#6d5361', [0, 0, 0], undefined, { top: '#7fa06a' }); const m = mesh(q), h = new THREE.Group(); h.rotation.y = a; h.add(m); cage.add(h); }
    const gem = new THREE.Group(), drop = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), toon({ color: '#3aa8ff', rim: 1.2 })), 0.9); const dp = drop.geometry.getAttribute('position'); for (let i = 0; i < dp.count; i++) { const y = dp.getY(i); if (y > 0) { const s = 1 - (y / 0.24) ** 1.4 * 0.95; dp.setX(i, dp.getX(i) * s); dp.setZ(i, dp.getZ(i) * s); dp.setY(i, y * 1.8); } } drop.geometry.computeVertexNormals(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 28), toon({ color: GOLD, rim: 0.8 })); gem.add(drop, ring, halo('#6fd0ff', 3.4, 0.8)); gem.position.y = 1.75; const ray = column(0.7, 16, '#8fdcff', 6), pl = new THREE.PointLight('#6fd0ff', 12, 18, 1.4); pl.position.y = 2.2; g.add(mesh(k), cage, gem, ray, pl); let open = -1;
    return { g, update(dt, t, o, game) { const want = game.story?.has('sala') ? 1 : 0; if (open < 0) open = want; open += Math.sign(want - open) * Math.min(Math.abs(want - open), dt * 0.7); cage.children.forEach((c) => { c.children[0].rotation.x = open * 1.25; c.children[0].position.y = -open * 0.6; }); gem.visible = ray.visible = !o.on; gem.position.y = 1.75 + Math.sin(t * 1.6) * 0.1; gem.rotation.y = t * 0.8; ray.material.uniforms.t.value = t; ray.material.uniforms.a.value = open; pl.intensity = o.on ? 4 : 12; } };
  },
  magicDoor(p) {
    const g = new THREE.Group(), k = new StaticKit(); g.rotation.y = p.def.yaw ?? 0; for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) k.box(0.42, 0.5, 0.5, i % 2 ? '#5b4a6e' : '#4c3d5e', [s * 1.0, 0.25 + i * 0.5, 0]); k.box(0.62, 0.2, 0.7, GOLD, [s * 1.0, 0.08, 0]); } for (let i = 0; i < 9; i++) { const a = PI * (i + 0.5) / 9; k.box(0.42, 0.44, 0.5, i % 2 ? '#5b4a6e' : '#4c3d5e', [Math.cos(a), 2.5 + Math.sin(a), 0], [0, 0, a - PI / 2]); } k.add(new THREE.OctahedronGeometry(0.2), '#ffd76a', [0, 3.55, 0.2]);
    const s = new THREE.Shape(); s.moveTo(-0.8, 0); s.lineTo(-0.8, 2.5); s.absarc(0, 2.5, 0.8, PI, 0, true); s.lineTo(0.8, 0); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 16), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 p; uniform float t; void main(){ vec2 q = p - vec2(0.0, 1.6); float r = length(q * vec2(1.4, 0.8)), a = atan(q.y, q.x); float s = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - t * 2.4); vec3 c = mix(vec3(0.42, 0.26, 0.85), vec3(0.37, 0.85, 1.0), s * 0.7 + r * 0.2); c += smoothstep(0.35, 0.0, r) * 0.6; gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}' })); g.add(mesh(k), m, halo('#a98bff', 4.6, 0.35)); g.children[2].position.y = 1.7;
    return { g, update(_d, t) { m.material.uniforms.t.value = t; } };
  },
};
const C = new THREE.Color();
function spin(g: THREE.Group, y: number): View { const w = new THREE.Group(); g.position.y = y; w.add(g); return { g: w, update(_d, t, o) { w.visible = !o.on; g.rotation.y = t * 1.6; g.position.y = y + Math.sin(t * 2.2 + o.pos.x) * 0.12; for (const c of g.children) if (c instanceof THREE.Sprite) c.material.opacity = 0.45 + Math.sin(t * 3) * 0.12; } }; }

export class PropsView {
  private views = new Map<Prop, View>(); private coins = new Map<Coin, THREE.Mesh>(); private scene: THREE.Scene;
  private coinGeo = [0.17, 0.25].map((r) => { const k = new StaticKit(); k.cyl(r, r, 0.05, '#dfe5ee', [0, 0, 0], [PI / 2, 0, 0], 16); k.cyl(r * 0.72, r * 0.72, 0.07, '#b9c2d0', [0, 0, 0], [PI / 2, 0, 0], 14); return k.build(); }); private coinMat = toon({ vertexColors: true, rim: 1 });
  constructor(scene: THREE.Scene, g: Game) { this.scene = scene; for (const p of g.props.list) { const f = make[p.def.kind]; if (!f) continue; const v = f(p); v.g.position.set(p.pos.x, p.pos.y, p.pos.z); scene.add(v.g); this.views.set(p, v); } }
  update(dt: number, t: number, g: Game): void {
    const c = g.player.pos;
    for (const [p, v] of this.views) { const d = Math.max(Math.abs(p.pos.x - c.x), Math.abs(p.pos.z - c.z)), big = p.def.kind === 'crystal' || p.def.kind === 'wind' || p.def.kind === 'ingredient' || p.def.kind === 'amulet'; if (d > (big ? 130 : 70)) { v.g.visible = false; continue; } v.g.visible = true; v.g.position.set(p.pos.x, p.pos.y, p.pos.z); v.update(dt, t, p, g); }
    for (const [k, m] of this.coins) if (k.dead) { this.scene.remove(m); this.coins.delete(k); }
    for (const k of g.props.coins) { let m = this.coins.get(k); if (!m) { m = new THREE.Mesh(this.coinGeo[k.value >= 5 ? 1 : 0], this.coinMat); m.castShadow = true; this.scene.add(m); this.coins.set(k, m); } m.position.set(k.pos.x, k.pos.y, k.pos.z); m.rotation.y = k.t * 7; m.visible = k.t < 16 || Math.sin(k.t * 20) > 0; }
  }
}
