// Objetos del Bosque espinoso: rosas de brasa, corazones de zarza, cerraduras de
// espino, los muros que cierran los pasos, los recuerdos de Lino y el sombrero.
import * as THREE from 'three';
import { hash } from '../data/terrain.ts';
import type { Prop } from '../sim/props.ts';
import { Glow, halo, type View } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { briar, DEAD, rose, tangle, THORN } from './thorn-buildings.ts';
import { toon, withOutline } from './toon.ts';

const PI = Math.PI, GOLD = '#c5a059';
type V = [number, number, number];
const solid = () => toon({ vertexColors: true, rim: 0.4 });
const mesh = (k: StaticKit, outline = 0) => { const o = new THREE.Mesh(k.build(), solid()); o.castShadow = o.receiveShadow = true; return outline ? withOutline(o, outline) : o; };
const ember = () => new THREE.MeshBasicMaterial({ color: '#ff8a3a' });

/** Los recuerdos, para el bosque y para la lápida. */
export function keepsake(id: string): THREE.Mesh {
  const k = new StaticKit(); if (id === 'caballito') { k.add(new THREE.CapsuleGeometry(0.12, 0.26, 4, 10).rotateX(PI / 2), '#b5854a', [0, 0.3, 0]); k.box(0.12, 0.3, 0.12, '#b5854a', [0, 0.46, 0.2], [0.35, 0, 0]); k.box(0.12, 0.13, 0.26, '#c89a5c', [0, 0.6, 0.3], [0.25, 0, 0]); for (const s of [-1, 1]) { k.box(0.035, 0.08, 0.03, '#b5854a', [s * 0.04, 0.69, 0.2]); k.ball(0.016, '#2a1a1a', [s * 0.062, 0.62, 0.3], [1, 1, 1], 6); } k.box(0.05, 0.26, 0.07, '#7a1c33', [0, 0.52, 0.1], [0.35, 0, 0]); k.box(0.05, 0.05, 0.2, '#7a1c33', [0, 0.32, -0.28], [-0.5, 0, 0]); for (const [x, z] of [[-1, 1], [1, 1], [-1, -1]] as const) { k.box(0.045, 0.2, 0.05, '#a4753e', [x * 0.08, 0.16, z * 0.15]); k.cyl(0.075, 0.075, 0.035, '#8a3a2a', [x * 0.12, 0.075, z * 0.15], [0, 0, PI / 2], 14); } k.box(0.045, 0.14, 0.05, '#a4753e', [0.08, 0.18, -0.15]); }
  else if (id === 'cinta') { k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.32, 0.12, 0], [-0.2, 0.36, 0.06], [0, 0.3, 0], [0.2, 0.36, 0.06], [0.32, 0.1, 0]].map((p) => new THREE.Vector3(...(p as V)))), 26, 0.045, 6).scale(1, 1, 0.5), '#4a8ae0'); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.13, 0.042, 6, 16).scale(1, 0.8, 0.6), '#5a9af0', [s * 0.13, 0.35, 0.03], [0, 0, s * 0.5]); k.ball(0.06, '#3a7ad0', [0, 0.32, 0.05], [1, 1, 0.8], 10); }
  else if (id === 'carta') { k.box(0.52, 0.36, 0.03, '#f3e6c8', [0, 0.32, 0]); k.box(0.36, 0.02, 0.035, '#c8b48a', [-0.13, 0.38, 0.002], [0, 0, -0.58]); k.box(0.36, 0.02, 0.035, '#c8b48a', [0.13, 0.38, 0.002], [0, 0, 0.58]); k.cyl(0.06, 0.06, 0.03, '#9a2238', [0, 0.29, 0.02], [PI / 2, 0, 0], 14); }
  else { k.add(new THREE.LatheGeometry([[0, 0], [0.04, 0.05], [0.2, 0.26], [0.2, 0.33], [0.1, 0.41], [0.035, 0.43], [0.035, 0.56], [0, 0.57]].map(([x, y]) => new THREE.Vector2(x, y)), 18), '#c85a3a', [0, 0, 0], undefined, { top: '#e8a04a' }); k.add(new THREE.TorusGeometry(0.2, 0.016, 5, 20), '#f3e6c8', [0, 0.3, 0], [PI / 2, 0, 0]); }
  return mesh(k, 0.6);
}
/** Muro de zarzas de `w` metros a cada lado. Al abrirse se seca y se hunde. */
function wallOf(p: Prop): View {
  const g = new THREE.Group(), k = new StaticKit(), w = p.def.r!, H = p.def.h!, n = Math.round(w * 2.6); g.rotation.y = p.def.yaw ?? 0;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5, x = u * w * 2.1, y = i % 3 ? 0.6 + hash(i, 92) * H * 0.42 : H * 0.42 + hash(i, 92) * H * 0.42, f = i % 2 ? 1 : -1, L = w * 0.62; briar(k, [[x - L * f, -1 + hash(i, 98) * 2.2, (hash(i, 90) - 0.5) * 1.6], [x - L * 0.4 * f, y, (hash(i, 93) - 0.5) * 2], [x + L * 0.35 * f, y * 0.7 + 1.6, (hash(i, 95) - 0.5) * 2], [x + L * f, -0.8 + hash(i, 94) * H * 0.7, (hash(i, 91) - 0.5) * 1.6]], 0.24 + hash(i, 97) * 0.2, i, 13); }
  for (let i = 0; i < n * 1.2; i++) { const s = i % 2 ? 1 : -1; rose(k, [(hash(i, 96) - 0.5) * w * 1.7, 0.9 + hash(i, 99) * H * 0.55, s * (0.9 + hash(i, 89) * 0.4)], 0.34 + hash(i, 88) * 0.2, [1.35, s > 0 ? 0 : PI, 0], ...(p.def.id === 'cima' ? ['#5a1030', '#8f2048', '#2a0818'] : []) as []); } const m = mesh(k), mat = m.material as THREE.MeshToonMaterial; g.add(m);
  return { g, update(_d, t, o) { const f = o.on ? Math.max(0, 1 - o.since / 2) : 1; g.visible = f > 0.01; mat.color.set('#ffffff').lerp(new THREE.Color(DEAD), Math.min(1, (1 - f) * 2.4)); m.scale.set(1 + (1 - f) * 0.12, Math.max(0.02, f), 1); m.position.y = -(1 - f) * 1.2 + (o.on ? 0 : Math.sin(t * 0.9) * 0.03); } };
}

export const thornProps = (): Partial<Record<Prop['def']['kind'], (p: Prop) => View>> => ({
  /** Rosa de brasa: humea y, al golpearla, se cierra un rato. */
  ember(p) {
    const g = new THREE.Group(), k = new StaticKit(), head = new THREE.Group(), y = hash(Math.round(p.pos.x), Math.round(p.pos.z)) * 6; g.rotation.y = y; briar(k, [[0, -0.2, 0], [0.16, 0.45, 0.05], [0, 0.95, 0.06]], 0.09, 2, 6, '#4a2a24', '#7a4a3a'); for (let i = 0; i < 4; i++) k.sub(() => k.add(new THREE.SphereGeometry(0.4, 9, 5).scale(0.55, 0.1, 1.2), '#4a3a2a', [0, 0.14, 0.42], [-0.3, 0, 0], { top: '#7a5a3a' }), [0, 0, 0], [0, i * 1.57 + 0.4, 0]); g.add(mesh(k, 0.7));
    const r = new StaticKit(); rose(r, [0, 0, 0], 0.46, [0, 0, 0], '#e8401e', '#ff8a3a', '#5a140a'); const m = mesh(r, 0.7), core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 9), ember()), h = halo('#ff7a2a', 2.6, 0.5), pl = new Glow('#ff7a2a', 7, 9, 1.5); head.position.set(0, 1, 0.06); core.position.y = 0.26; h.position.y = 0.3; head.add(m, core, h); pl.position.y = 1.3; g.add(head, pl); let e = 1;
    return { g, update(dt, t, o) { e += ((o.on ? 0 : 1) - e) * Math.min(1, dt * (o.on ? 9 : 1.6)); head.scale.set(0.55 + e * 0.45, 0.8 + e * 0.2, 0.55 + e * 0.45); (m.material as THREE.MeshToonMaterial).color.setScalar(0.28 + e * 0.72); core.visible = e > 0.3; h.material.opacity = e * (0.42 + Math.sin(t * 3.1 + y) * 0.12); pl.intensity = e * (6 + Math.sin(t * 7 + y) * 1.4); head.rotation.z = Math.sin(t * 1.3 + y) * 0.05; } };
  },
  /** Corazón de zarza: late hasta que arde. */
  root(p) {
    const g = new THREE.Group(), k = new StaticKit(); tangle(k, 1.42, 1.45, 11, 0.15, 11, false, '#3f2029', '#7a4450'); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2; briar(k, [[Math.sin(a) * 0.9, 0.7, Math.cos(a) * 0.9], [Math.sin(a + 0.15) * 1.8, 0.28, Math.cos(a + 0.15) * 1.8], [Math.sin(a + 0.4) * 2.7, 0.1, Math.cos(a + 0.4) * 2.7], [Math.sin(a + 0.5) * 3.4, -0.3, Math.cos(a + 0.5) * 3.4]], 0.2, i, 7, '#3f2029', '#7a4450'); } for (let i = 0; i < 6; i++) { const a = i * 1.05; rose(k, [Math.sin(a) * 1.4, 1.5 + (i % 3) * 0.5, Math.cos(a) * 1.4], 0.3, [1.2, a, 0], '#5a1030', '#a02a54', '#2a0818'); } const shell = mesh(k, 0.8), mat = shell.material as THREE.MeshToonMaterial;
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), new THREE.MeshBasicMaterial({ color: '#c8204a' })), h = halo('#ff4a7a', 5, 0.4), pl = new Glow('#ff4a7a', 9, 12, 1.4); heart.position.y = h.position.y = pl.position.y = 1.5; const ash = new StaticKit(); for (let i = 0; i < 9; i++) { const a = i * 0.7; ash.add(new THREE.DodecahedronGeometry(0.42), i % 2 ? '#4a4048' : '#2e282e', [Math.sin(a) * 0.95, 0.1, Math.cos(a) * 0.95], [i, i, i]); ash.add(new THREE.ConeGeometry(0.12, 0.9, 5), '#2e282e', [Math.sin(a + 0.3) * 0.7, 0.5, Math.cos(a + 0.3) * 0.7], [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]); } const rest = mesh(ash); g.add(shell, heart, h, pl, rest);
    return { g, update(_d, t, o) { const f = o.on ? Math.max(0, 1 - o.since / 1.8) : 1, b = Math.max(0, Math.sin(t * 2.4)) ** 6 + 0.6 * Math.max(0, Math.sin(t * 2.4 - 0.55)) ** 6; rest.visible = f < 0.6; for (const m of [shell, heart, h]) m.visible = f > 0.01; mat.color.set('#ffffff').lerp(new THREE.Color('#1a1014'), 1 - f); shell.scale.set(1 + b * 0.03, f * (1 + b * 0.05), 1 + b * 0.03); heart.scale.setScalar(f * (0.84 + b * 0.14)); heart.material.color.set(o.on ? '#ff9a3a' : '#c8204a').lerp(new THREE.Color('#ff8aa0'), b * 0.5); h.material.opacity = f * (0.25 + b * 0.35); pl.intensity = f * (5 + b * 8); } };
  },
  /** Puerta trenzada con un ojo de cerradura muy estrecho. */
  thornlock(p) {
    const g = new THREE.Group(), L = new THREE.Group(), R = new THREE.Group(); g.rotation.y = p.def.yaw ?? 0; for (const [G, s] of [[L, -1], [R, 1]] as const) { const k = new StaticKit(); k.box(1.05, 2.6, 0.12, '#3a2028', [s * 0.52, 1.3, 0]); for (let i = 0; i < 7; i++) briar(k, [[s * 1.05, 0.15 + i * 0.36, 0.1], [s * 0.7, 0.42 + i * 0.34, 0.24], [s * 0.32, 0.1 + i * 0.4, 0.16], [s * 0.03, 0.35 + i * 0.36, 0.14]], 0.075, i + (s > 0 ? 9 : 0), 8); for (let i = 0; i < 3; i++) rose(k, [s * (0.75 - (i % 2) * 0.3), 0.5 + i * 0.8, 0.26], 0.17, [1.35, 0, 0]); k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 20, 1, false, s > 0 ? 0 : PI, PI).rotateX(PI / 2), GOLD, [0, 1.35, 0.26]); k.add(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 20, 1, false, s > 0 ? 0 : PI, PI).rotateX(PI / 2), '#8a6a2e', [0, 1.35, 0.27]); G.add(mesh(k, 0.6)); g.add(G); }
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.03), new THREE.MeshBasicMaterial({ color: '#8fe8ff' })), h = halo('#8fe8ff', 1.5, 0.5); slot.position.set(0, 1.35, 0.335); h.position.set(0, 1.35, 0.4); g.add(slot, h);
    return { g, update(_d, t, o) { const f = o.on ? Math.min(1, o.since / 0.8) : 0; L.position.x = -f * 1.05; R.position.x = f * 1.05; L.scale.x = R.scale.x = 1 - f * 0.85; slot.visible = h.visible = !o.on; h.material.opacity = 0.35 + Math.sin(t * 2.2) * 0.15; } };
  },
  thorndoor: wallOf,
  memory(p) { const g = new THREE.Group(), m = keepsake(p.def.id), s = new THREE.Group(), h = halo('#ffd6a0', 2.2, 0.45); s.add(m); m.position.y = -0.3; m.scale.setScalar(1.25); h.position.y = 0.9; g.add(s, h); return { g, update(_d, t, o) { g.visible = !o.on; s.position.y = 0.9 + Math.sin(t * 1.8) * 0.08; s.rotation.y = t * 0.8; h.material.opacity = 0.36 + Math.sin(t * 2.6) * 0.1; } }; },
  /** Los cuatro recuerdos, delante de la lápida. */
  tomb() { const g = new THREE.Group(), in_ = new THREE.Group(); ['caballito', 'cinta', 'peonza', 'carta'].forEach((id, i) => { const m = keepsake(id); m.position.set(-0.72 + i * 0.48, 0.02, 0.1 + (i % 2) * 0.18); m.rotation.y = 0.5 - i * 0.35; m.scale.setScalar(0.9); in_.add(m); }); in_.position.set(0.9, 0, 0.9); in_.rotation.y = -2.2; const h = halo('#ffe0c0', 3, 0.3); h.position.set(0.9, 0.5, 0.9); g.add(in_, h); return { g, update(_d, t, o) { in_.visible = h.visible = o.on; h.material.opacity = 0.24 + Math.sin(t * 1.4) * 0.08; } }; },
  hat() {
    const g = new THREE.Group(), k = new StaticKit(); k.add(new THREE.LatheGeometry([[0.62, 0], [0.6, 0.05], [0.3, 0.08], [0.25, 0.3], [0.16, 0.55], [0.07, 0.74]].map(([x, y]) => new THREE.Vector2(x, y)), 22), '#2a1a3a', [0, 0, 0], undefined, { top: '#4a2f62' }); k.add(new THREE.ConeGeometry(0.075, 0.42, 9), '#2a1a3a', [0.1, 0.86, 0.06], [0.5, 0, -0.9]); briar(k, [[0.29, 0.14, 0], [0, 0.15, 0.29], [-0.29, 0.14, 0], [0, 0.15, -0.29], [0.28, 0.14, -0.05]], 0.03, 2, 12, '#3f7a4a', '#5f9a58'); rose(k, [0.2, 0.2, 0.2], 0.13, [1.2, 0.8, 0]); const m = mesh(k, 0.7); m.rotation.set(0.12, 0.6, -0.16); g.add(m); void THORN; return { g, update(_d, _t, o) { g.visible = o.on; } };
  },
});
