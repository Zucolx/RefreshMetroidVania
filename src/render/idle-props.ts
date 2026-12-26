// Lo que saca cada uno cuando descansa: pan y zumo, piedra de afilar, ocarina,
// grimorio, bomba, frascos, caballete, aguja e hilo… Cada cuerpo lleva los
// suyos y no se construyen hasta la primera vez que hacen falta.
import * as THREE from 'three';
import { clamp, smooth, type V3 } from '../core/math.ts';
import type { CharId } from '../data/characters.ts';
import type { Extra } from '../sim/stage.ts';
import { once } from './geometry.ts';
import type { HumanoidModel } from './humanoid.ts';
import { bite, edge, fuse, hone, type Act } from './idle-pose.ts';
import type { Bolts } from './metal-view.ts';
import { Butterfly } from './pals.ts';
import { halo } from './props-view.ts';
import { blob } from './slime-props.ts';
import { StaticKit } from './static-kit.ts';
import { Threads } from './silk-view.ts';
import { toon, withOutline } from './toon.ts';
import { ChainView } from './weapons.ts';

type V = [number, number, number];
const solid = (key: string, f: (k: StaticKit) => void, line = 0.5): THREE.Mesh => { const m = withOutline(new THREE.Mesh(once('descanso ' + key, () => { const k = new StaticKit(); f(k); return k.build(); }), toon({ vertexColors: true, rim: 0.4 })), line); m.castShadow = true; return m; };
const flat = (g: THREE.BufferGeometry, c: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c }));
/** Algo que se empuña: su eje largo sigue la dirección de la hoja, como las armas. */
const grip = (m: THREE.Object3D, y = 0): THREE.Group => { const g = new THREE.Group(), w = new THREE.Group(); m.position.y = y; g.add(m); g.rotation.x = Math.PI / 2; g.position.set(0, -0.07, 0.02); w.add(g); return w; };
const FLASKS = ['#7aff8a', '#c08bff', '#ffd27a'], bottle = (c: string) => solid('frasco ' + c, (k) => { k.cyl(0.021, 0.021, 0.09, '#e8f6ff', [0, 0.1, 0], undefined, 8); k.ball(0.062, c, [0, 0.02, 0], [1, 1, 1], 14, { top: '#ffffff' }); k.cyl(0.026, 0.026, 0.028, '#8a5a34', [0, 0.155, 0], undefined, 8); }, 0.45);
const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
interface Ctx { a: Extra; o: Act; q: number; t: number; dt: number; L: THREE.Vector3; R: THREE.Vector3 }
type Item = { on(c: Ctx): boolean; g: THREE.Object3D[]; update?(c: Ctx): void };

export class IdleProps {
  private items: Item[] = []; /** Lo que no se esconde con el cuerpo (la gota en la que se derriten). */ readonly outer = new THREE.Group(); private chain: ChainView | null = null; private torn: { flesh: THREE.Group; stitches: THREE.Mesh[] } | null = null; private inner = new THREE.Group();
  private m: HumanoidModel; private who: CharId; private bolts: Bolts; private weapon: THREE.Object3D | null; private made = false; private scene: THREE.Scene; private spark = 0;
  constructor(scene: THREE.Scene, who: CharId, m: HumanoidModel, bolts: Bolts, weapon: THREE.Object3D | null) { this.scene = scene; this.who = who; this.m = m; this.bolts = bolts; this.weapon = weapon; m.rig.root.add(this.inner); scene.add(this.outer); }
  hide(): void { if (!this.made) return; for (const i of this.items) for (const g of i.g) g.visible = false; this.outer.visible = false; this.chain?.hide(); }
  /** La camiseta rota se ve siempre, no solo descansando. */
  shirt(torn: boolean, sewn: number): void { if (!torn && !this.torn) return; this.torn ??= this.rip(); this.torn.flesh.visible = torn; this.torn.stitches.forEach((s, i) => { s.visible = i < sewn; }); }

  update(dt: number, t: number, a: Extra | null, o: Act | null): void {
    if (!a || !o || a.act === 'stand' || a.act === 'talk' || a.act === 'walk') { this.hide(); if (this.who === 'lobodragon') this.torn?.stitches.forEach((s) => { s.visible = false; }); return; }
    if (!this.made) { this.made = true; this.make(); } const r = this.m.rig, root = r.root, c: Ctx = { a, o, q: a.t, t, dt, L: root.worldToLocal(r.bones.handL.getWorldPosition(new THREE.Vector3())), R: root.worldToLocal(r.bones.handR.getWorldPosition(new THREE.Vector3())) };
    this.outer.visible = true; this.outer.position.copy(this.m.group.position); this.outer.rotation.y = this.m.group.rotation.y; let lasso = false;
    for (const i of this.items) { const on = i.on(c); for (const g of i.g) g.visible = on; if (on) { i.update?.(c); if (i.g[0] === this.lasso) lasso = true; } } if (!lasso) this.chain?.hide();
  }
  private lasso = new THREE.Object3D();
  private put(o: THREE.Object3D, p: V = [0, 0, 0]): THREE.Object3D { o.position.set(...p); this.inner.add(o); return o; }
  private world(v: THREE.Vector3): V3 { const w = this.m.rig.root.localToWorld(A.copy(v)); return { x: w.x, y: w.y, z: w.z }; }

  private make(): void {
    const H = this.m.rig.bones, I = this.items, show = (kind: number) => (c: Ctx) => c.a.act === 'show' && c.a.kind === kind;
    // A la mesa, todos: un pan mordido y un vaso de zumo de naranja
    const bread = this.put(solid('pan', (k) => { k.add(new THREE.SphereGeometry(0.075, 14, 10).scale(1.25, 0.72, 0.85), '#d9974a', [0, 0, 0], undefined, { top: '#eebb74' }); for (const x of [-0.035, 0.005, 0.045]) k.box(0.01, 0.006, 0.07, '#f4d9a6', [x, 0.052, 0], [0, 0.4, 0]); k.add(new THREE.SphereGeometry(0.04, 10, 8), '#f8e6c0', [0.075, 0.012, 0.03]); })), cup = grip(solid('zumo', (k) => { k.cyl(0.042, 0.032, 0.1, '#e8eaf0', [0, 0, 0], undefined, 14); k.cyl(0.037, 0.037, 0.008, '#ff9d2e', [0, 0.048, 0], undefined, 14); })); H.handR.add(cup);
    I.push({ on: (c) => c.a.act === 'sit', g: [bread, cup], update: (c) => { const [eat] = bite(c.q); bread.position.set(c.L.x - 0.01, c.L.y - 0.035 + eat * 0.02, c.L.z + 0.055); } });
    switch (this.who) {
      case 'espadachin': {
        const stone = this.put(solid('piedra', (k) => { k.box(0.13, 0.035, 0.055, '#8a8f9a', [0, 0, 0], undefined, { top: '#b4bac4' }); })), oc = solid('ocarina', (k) => { k.add(new THREE.SphereGeometry(0.062, 18, 12).scale(1.35, 0.78, 0.74), '#7fa6c9', [0, 0, 0], undefined, { top: '#a8cbe6' }); k.add(new THREE.CylinderGeometry(0.014, 0.02, 0.05, 8), '#7fa6c9', [0.012, 0.022, -0.05], [-1.1, 0, 0]); for (const [x, y] of [[-0.04, 0.034], [-0.012, 0.044], [0.02, 0.044], [0.048, 0.032]]) k.add(new THREE.SphereGeometry(0.0085, 8, 6), '#3f5f80', [x, y, 0.024]); k.add(new THREE.TorusGeometry(0.047, 0.005, 6, 20), '#c5a059', [-0.028, 0, 0], [0, Math.PI / 2, 0]); }); oc.position.set(0, 0.052, 0.205); H.head.add(oc);
        I.push({ on: show(0), g: [stone], update: (c) => { const s = 0.2 + hone(c.q) * 0.34, w = this.weapon; if (!w) return; w.updateWorldMatrix(true, false); const b = this.m.rig.root.worldToLocal(w.children[0].localToWorld(B.set(0, s + 0.1, 0))), e = this.m.rig.root.worldToLocal(w.children[0].localToWorld(D.set(0, s + 0.3, 0))).sub(b); stone.position.set(b.x, b.y + 0.028, b.z + 0.004); stone.rotation.set(0, -Math.atan2(e.z, e.x), 0.05); } }, { on: show(1), g: [oc] });
        break;
      }
      case 'maga': {
        const book = new THREE.Group(), half = (s: number, k: StaticKit) => k.sub(() => { k.box(0.2, 0.014, 0.29, '#5a2a6a', [s * 0.1, 0, 0]); k.box(0.184, 0.026, 0.265, '#f4ecd8', [s * 0.095, 0.02, 0]); for (let i = 0; i < 6; i++) k.box(0.13 - (i % 3) * 0.02, 0.003, 0.009, '#8a74b8', [s * 0.095, 0.034, -0.095 + i * 0.037]); k.box(0.03, 0.017, 0.03, '#c5a059', [s * 0.186, 0, 0.13]); }, [0, 0, 0], [0, 0, s * 0.2]), page = new THREE.Group(), leaf = flat(new THREE.BoxGeometry(0.18, 0.003, 0.255).translate(0.092, 0, 0), '#fffaf0'), g1 = halo('#c08bff', 0.85, 0.3); book.add(solid('grimorio', (k) => { half(1, k); half(-1, k); }), page, g1); page.position.y = 0.034; page.add(leaf); g1.position.y = 0.05; this.put(book);
        const fly = ['#7fd8ff', '#c08bff', '#ffffff'].map((c) => { const b = new Butterfly(c, 0.42); this.put(b.g); return b; });
        I.push({ on: show(0), g: [book], update: (c) => { const k = clamp(((c.q + 0.7) % 1.5) / 0.55, 0, 1); book.position.set(c.L.x * 0.62, c.L.y + 0.1 + Math.sin(c.t * 2) * 0.018, c.L.z + 0.09); book.rotation.set(0.62, 0, Math.sin(c.t * 1.4) * 0.04); page.visible = k < 1; page.rotation.z = 0.2 + smooth(k) * 2.75; g1.material.opacity = 0.24 + Math.sin(c.t * 3) * 0.08; } });
        I.push({ on: show(1), g: fly.map((b) => b.g), update: (c) => fly.forEach((b, i) => { const n = c.q * 2.4 + i * 2.094, e = smooth(clamp(c.q / 0.6, 0, 1)) * (1 - smooth(clamp((c.q - 5.5) / 0.5, 0, 1))); b.g.position.set(c.L.x + Math.sin(n) * (0.13 + e * 0.17), c.L.y + 0.16 + Math.sin(n * 2) * 0.08 + (1 - e) * 0.1, c.L.z + Math.cos(n) * (0.1 + e * 0.12)); b.g.rotation.y = n + Math.PI / 2; b.g.scale.setScalar(0.42 * Math.max(0.01, e)); b.flap(c.t + i); }) });
        break;
      }
      case 'artificiero': {
        const bomb = this.put(solid('bomba', (k) => { k.ball(0.092, '#1d1d23', [0, 0, 0], [1, 1, 1], 20, { top: '#4a4a56' }); k.cyl(0.03, 0.036, 0.034, '#3a3a44', [0, 0.095, 0], undefined, 12); k.cyl(0.007, 0.007, 0.06, '#c8a070', [0.006, 0.135, 0], [0, 0, -0.25], 6); k.cyl(0.007, 0.006, 0.05, '#c8a070', [0.024, 0.178, 0], [0, 0, -0.6], 6); for (let i = 0; i < 4; i++) k.ball(0.011, '#c9a227', [Math.sin(i * 1.57 + 0.6) * 0.088, 0.018, Math.cos(i * 1.57 + 0.6) * 0.088], [1, 1, 1], 6); })), flame = halo('#ffb02e', 0.3, 0.9), tool = grip(solid('destornillador', (k) => { k.cyl(0.016, 0.014, 0.075, '#b8203a', [0, 0, 0], undefined, 8); k.cyl(0.005, 0.005, 0.1, '#c3cad6', [0, 0.085, 0], undefined, 6); })); this.put(flame); H.handR.add(tool);
        I.push({ on: show(0), g: [bomb, tool, flame], update: (c) => { bomb.position.set(c.L.x - 0.055, c.L.y + 0.045, c.L.z + 0.075); tool.visible = c.q < 3.35 || c.q > 4.8; flame.visible = fuse(c.q); flame.position.set(bomb.position.x + 0.04, bomb.position.y + 0.2, bomb.position.z); flame.scale.setScalar(0.24 + Math.random() * 0.12); } });
        I.push({ on: show(1), g: [this.lasso], update: (c) => { this.chain ??= new ChainView(this.scene); const h = this.world(c.R), e = smooth(clamp(c.q / 0.7, 0, 1)) * (1 - 0.8 * smooth(clamp((c.q - 5.4) / 0.6, 0, 1))), sp = c.q * 10; this.chain.draw((s, v) => { const n = sp - s * 4.6, r = 0.06 + Math.min(1, s * 3.2) * 0.82 * e; v.set(h.x + Math.sin(n) * r, h.y + 0.1 + Math.min(1, s * 3) * 0.34 * e + Math.sin(n * 2) * 0.025, h.z + Math.cos(n) * r); }, 0.5 + 3.4 * e); } });
        break;
      }
      case 'alquimista': {
        const cup2 = this.put(solid('matraz', (k) => { k.add(new THREE.ConeGeometry(0.075, 0.12, 16, 1, true), '#dff0ff', [0, 0, 0]); k.cyl(0.024, 0.024, 0.06, '#dff0ff', [0, 0.075, 0], undefined, 10); k.cyl(0.03, 0.03, 0.012, '#ffffff', [0, 0.106, 0], undefined, 12); k.cyl(0.075, 0.075, 0.006, '#dff0ff', [0, -0.06, 0], undefined, 16); }, 0.4)), liquid = flat(new THREE.CylinderGeometry(0.045, 0.07, 0.055, 14), FLASKS[0]), stream = flat(new THREE.CylinderGeometry(0.007, 0.009, 1, 6).translate(0, -0.5, 0), FLASKS[1]), jug = FLASKS.map((c) => this.put(bottle(c))); cup2.add(liquid); liquid.position.y = -0.03; liquid.scale.setScalar(1.03); this.put(stream);
        I.push({ on: show(0), g: [cup2, stream], update: (c) => { const n = Math.floor(c.q / 2) % 3, w = this.weapon, on = c.q > 0.5 && c.q < 5.1; cup2.position.set(c.L.x - 0.04, c.L.y + 0.05, c.L.z + 0.06); liquid.material.color.set(FLASKS[n]).lerp(new THREE.Color(FLASKS[(n + 1) % 3]), (c.q % 2) / 2); stream.material.color.set(FLASKS[(n + 1) % 3]); stream.visible = on; if (w && on) { w.updateWorldMatrix(true, false); const top = this.m.rig.root.worldToLocal(w.children[0].localToWorld(B.set(0, 0.2, 0))); D.set(cup2.position.x, cup2.position.y + 0.1, cup2.position.z); stream.position.copy(top); D.sub(top); stream.scale.set(1 + Math.sin(c.t * 20) * 0.2, Math.max(0.02, D.length()), 1); stream.quaternion.setFromUnitVectors(A.set(0, -1, 0), D.normalize()); } } });
        I.push({ on: show(1), g: jug, update: (c) => jug.forEach((b, i) => { const p = (c.q * 1.6 + i / 3) % 2, k = p % 1, s = p < 1 ? 1 : -1, x = 0.15 * s * (1 - k * 2); b.position.set(x + (c.L.x + c.R.x) / 2, (c.L.y + c.R.y) / 2 + 0.05 + Math.sin(k * Math.PI) * (0.62 + (i % 2) * 0.05), c.L.z + 0.08 + s * 0.025); b.rotation.set(0, 0, c.q * 8 + i * 2); }) });
        break;
      }
      case 'rosa': {
        // Caballete con su cuadro: cielo, sol, colina y un corazón
        const e = new THREE.Group(), Q = 0.62, W2 = 0.54, layer = (g: THREE.BufferGeometry, c: string, p: V): THREE.Mesh => { const m = flat(g, c); m.position.set(...p); e.add(m); return m; }, heart = new THREE.Shape(); heart.moveTo(0, -0.075); heart.bezierCurveTo(-0.13, 0.01, -0.075, 0.1, 0, 0.045); heart.bezierCurveTo(0.075, 0.1, 0.13, 0.01, 0, -0.075);
        e.add(solid('caballete', (k) => { const w = '#8a5a34'; for (const s of [-1, 1]) k.cyl(0.016, 0.02, 1.72, w, [s * 0.24, 0.84, -0.05], [-0.09, 0, -s * 0.09], 7); k.cyl(0.015, 0.018, 1.6, w, [0, 0.8, -0.32], [0.3, 0, 0], 7); k.box(0.7, 0.04, 0.09, w, [0, 0.93, 0.02]); k.box(0.2, 0.05, 0.05, w, [0, 1.56, -0.02]); k.box(Q + 0.05, W2 + 0.05, 0.022, '#c9b48c', [0, 1.235, -0.002]); k.box(Q, W2, 0.026, '#fbf8f0', [0, 1.235, 0.001]); }));
        const sky = layer(new THREE.PlaneGeometry(Q - 0.02, W2 - 0.02).translate(0, -(W2 - 0.02) / 2, 0), '#a8dcff', [0, 1.235 + W2 / 2 - 0.01, 0.0155]), sun = layer(new THREE.CircleGeometry(0.062, 24), '#ffd23a', [0.17, 1.39, 0.0165]), hill = layer(new THREE.CircleGeometry(0.29, 30, 0, Math.PI).scale(1, 0.62, 1), '#5ae86a', [-0.0, 0.976, 0.0165]), love = layer(new THREE.ShapeGeometry(heart, 10).scale(1.15, 1.15, 1), '#ff5a8a', [-0.12, 1.32, 0.0175]); e.rotation.y = -0.3; this.put(e, [0.8, 0, 0.0]);
        I.push({ on: show(0), g: [e], update: (c) => { const k = clamp((c.q - 0.4) / 4.8, 0, 1), up = smooth(clamp(c.q / 0.3, 0, 1)) * (1 - smooth(clamp((c.q - 5.8) / 0.2, 0, 1))), n = (a: number, f: number) => Math.max(0.001, Math.min(1, (k - a) * f)); e.scale.setScalar(Math.max(0.01, up)); sky.scale.y = n(0, 3); sun.scale.setScalar(n(0.3, 6)); hill.scale.set(n(0.45, 5), n(0.45, 5), 1); love.scale.setScalar(n(0.7, 5) * (k >= 1 ? 1 + Math.sin(c.t * 9) * 0.06 : 1)); } });
        this.melted(I, '#ff8ac0', '#7a4a30'); break;
      }
      case 'metal': {
        const core = new THREE.Group(), ball = flat(new THREE.SphereGeometry(0.045, 14, 10), '#fffbe0'), glow = halo('#ffe23a', 0.55, 0.8); core.add(ball, glow); this.put(core);
        I.push({ on: (c) => show(0)(c) && c.q > 0.4 && c.q < 5.7, g: [core], update: (c) => { const k = 0.5 + 0.5 * Math.sin(c.q * 2.4); core.position.lerpVectors(c.R, c.L, 0.12 + k * 0.76); core.position.y += 0.05 + Math.sin(k * Math.PI) * 0.13; core.position.z += 0.05; core.scale.setScalar(0.85 + Math.random() * 0.3); if ((this.spark -= c.dt) <= 0) { this.spark = 0.055; const p = this.world(core.position); this.bolts.add(this.world(c.L), p, { life: 0.08, w: 0.022, jag: 0.06 }); this.bolts.add(this.world(c.R), p, { life: 0.08, w: 0.022, jag: 0.06 }); } } });
        this.melted(I, '#7f8ca6', '#1c1c24'); break;
      }
      case 'esgrimista': {
        const glint = halo('#dff4ff', 0.34, 0.9); this.put(glint);
        I.push({ on: show(1), g: [glint], update: (c) => { const k = edge(c.q), w = this.weapon; if (!w) return; w.updateWorldMatrix(true, false); glint.position.copy(this.m.rig.root.worldToLocal(w.children[0].localToWorld(B.set(0, 0.28 + k * 0.92, 0)))); glint.material.opacity = Math.sin(k * Math.PI) * 0.95; glint.scale.setScalar(0.16 + Math.sin(k * Math.PI) * 0.26); } });
        break;
      }
      case 'titiritero': {
        // El hilo del que cuelga y su aguja; o la silueta del títere tejida entre los dedos
        const W = new Threads(60), needle = solid('aguja de zurcir', (k) => { k.cyl(0.004, 0.0015, 0.13, '#dfe6f5', [0, 0, 0], [0, 0, 1.1], 5); }, 0); this.put(W.mesh); this.put(needle);
        I.push({ on: (c) => show(0)(c) && c.q > 0.1 && c.q < 5.85, g: [W.mesh, needle], update: (c) => { const l = clamp(c.q / 0.5, 0, 1); W.begin(); W.line({ x: 0, y: 0.06, z: 0 }, { x: 0, y: c.q < 0.5 ? 9 * l : -9, z: 0 }, 0, 0.008, undefined, 1); W.line(c.L, c.R, 0.03, 0.004, undefined, 4); W.end(); needle.position.copy(c.R); needle.position.z += 0.05; needle.rotation.z = Math.sin(c.q * 6) * 0.6; } });
        I.push({ on: (c) => show(1)(c) && c.q > 0.3 && c.q < 4.95, g: [W.mesh], update: (c) => { const s = clamp((c.q - 0.3) / 1.5, 0, 1) * (1 - clamp((c.q - 4.6) / 0.3, 0, 1)) * 0.05, x = (c.L.x + c.R.x) / 2, y = Math.max(c.L.y, c.R.y) + 0.24, z = (c.L.z + c.R.z) / 2 + 0.05, d = Math.sin(c.q * 5) * 0.4, w = 0.005, P = (a: number, b: number) => ({ x: x + a * s, y: y + b * s, z }); W.begin(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, b = a + 0.698; W.line(P(Math.sin(a) * 0.8, 2.4 + Math.cos(a) * 0.8), P(Math.sin(b) * 0.8, 2.4 + Math.cos(b) * 0.8), 0, w, undefined, 1); } for (const [a, b, e, f] of [[0, 1.6, 0, -0.8], [0, 1.1, 1.6, 0.6 + d], [0, 1.1, -1.6, 0.6 - d], [0, -0.8, 0.9, -2.7 + d * 0.5], [0, -0.8, -0.9, -2.7 - d * 0.5]] as const) W.line(P(a, b), P(e, f), 0, w, undefined, 1); for (const [h, e, f] of [[c.L, 1.6, 0.6 + d], [c.R, -1.6, 0.6 - d], [c.L, 0.9, -2.7 + d * 0.5], [c.R, -0.9, -2.7 - d * 0.5]] as const) W.line(h, P(e, f), 0, 0.0035, undefined, 1); W.end(); } });
        break;
      }
      case 'relojero': {
        // Reloj de bolsillo con su tapa y su cadena; y un engranaje que gira entre los dedos
        const watch = new THREE.Group(), lid = new THREE.Group(), body = solid('reloj de bolsillo', (k) => { k.cyl(0.05, 0.05, 0.018, '#c8962e', [0, 0, 0], [Math.PI / 2, 0, 0], 22); k.cyl(0.042, 0.042, 0.02, '#fbf6e8', [0, 0, 0.002], [Math.PI / 2, 0, 0], 20); for (let i = 0; i < 12; i++) k.box(0.004, i % 3 ? 0.007 : 0.012, 0.002, '#3a2a44', [Math.sin(i * Math.PI / 6) * 0.034, Math.cos(i * Math.PI / 6) * 0.034, 0.013], [0, 0, -i * Math.PI / 6]); k.box(0.004, 0.022, 0.002, '#3a2a44', [0.006, 0.008, 0.013], [0, 0, -0.7]); k.add(new THREE.TorusGeometry(0.014, 0.004, 5, 12), '#f2d27a', [0, 0.062, 0]); }), hand = solid('segundero', (k) => { k.box(0.003, 0.034, 0.002, '#a81c3c', [0, 0.013, 0.015]); }); lid.add(solid('tapa del reloj', (k) => { k.cyl(0.05, 0.05, 0.008, '#e0b04a', [0, -0.05, 0], [Math.PI / 2, 0, 0], 22); })); lid.position.set(0, 0.05, 0.01); watch.add(body, hand, lid); this.put(watch);
        const cogw = solid('engranaje de mano', (k) => { k.add(new THREE.TorusGeometry(0.062, 0.014, 6, 20), '#e0b04a'); k.cyl(0.02, 0.02, 0.022, '#c8962e', [0, 0, 0], [Math.PI / 2, 0, 0], 10); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; k.box(0.018, 0.018, 0.02, '#e0b04a', [Math.sin(a) * 0.08, Math.cos(a) * 0.08, 0], [0, 0, -a]); if (i % 2) k.box(0.009, 0.05, 0.012, '#c8962e', [Math.sin(a) * 0.036, Math.cos(a) * 0.036, 0], [0, 0, -a]); } }); this.put(cogw);
        I.push({ on: (c) => show(0)(c) && c.q > 0.3 && c.q < 5.7, g: [watch], update: (c) => { const e = Math.min(1, Math.max(0, (c.q - 0.5) * 2)) * (1 - Math.min(1, Math.max(0, (c.q - 5.1) * 2.4))); watch.position.copy(c.L); watch.position.y += 0.05; watch.position.z += 0.03; watch.rotation.set(-0.75, Math.PI, 0); lid.rotation.x = -e * 2; hand.rotation.z = -Math.floor(c.q) * Math.PI / 6; } });
        I.push({ on: (c) => show(1)(c) && c.q > 0.3 && c.q < 5.7, g: [cogw], update: (c) => { cogw.position.lerpVectors(c.L, c.R, 0.42); cogw.position.y += 0.07; cogw.position.z += 0.03; cogw.rotation.set(-0.35, 0, Math.floor(c.q * 2) * 0.32); } });
        break;
      }
      case 'sunny': {
        // Catalejo de latón que se despliega al llevárselo al ojo
        const tube = new THREE.Group(), segs = ([[0.034, '#8a5a2a'], [0.028, '#c9a227'], [0.022, '#d8b84a']] as const).map(([r, c], i) => { const s = solid('catalejo ' + i, (k) => { k.cyl(r, r, 0.17, c, [0, 0, 0.085], [Math.PI / 2, 0, 0], 14); k.cyl(r + 0.004, r + 0.004, 0.018, '#6a4420', [0, 0, 0.165], [Math.PI / 2, 0, 0], 14); if (i === 2) k.cyl(0.018, 0.018, 0.004, '#bfe8ff', [0, 0, 0.176], [Math.PI / 2, 0, 0], 12); }); tube.add(s); return s; }); this.put(tube);
        I.push({ on: (c) => show(0)(c) && c.q > 0.25 && c.q < 5.75, g: [tube], update: (c) => { const e = Math.min(1, Math.max(0, (c.q - 0.5) * 1.6)) * (1 - Math.min(1, Math.max(0, (c.q - 5.2) * 2))); D.copy(c.L).sub(c.R).normalize(); tube.position.copy(c.R).addScaledVector(D, -0.05); tube.position.y += 0.02; tube.quaternion.setFromUnitVectors(B.set(0, 0, 1), D); segs.forEach((s, i) => { s.position.z = i * 0.15 * e; }); } });
        break;
      }
      case 'lobodragon': {
        const needle = grip(solid('aguja', (k) => { k.cyl(0.0035, 0.001, 0.1, '#f0f2f8', [0, 0.05, 0], undefined, 5); }, 0.25)), thread = flat(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5).translate(0, 0.5, 0), '#ffb35a'); H.handR.add(needle); this.put(thread);
        I.push({ on: (c) => show(1)(c) && c.q > 0.6 && c.q < 5, g: [needle, thread], update: (c) => { const to = B.set(0.02, c.L.y + 0.02, c.L.z - 0.05); thread.position.copy(to); D.set(c.R.x, c.R.y - 0.05, c.R.z + 0.04).sub(to); thread.scale.set(1, Math.max(0.01, D.length()), 1); thread.quaternion.setFromUnitVectors(UP, D.normalize()); } });
        break;
      }
    }
  }
  /** Se vuelve una gota con cara y con su mechón: la Rosa canta; el Metálico piensa, con la mano en la barbilla, hasta que se le enciende la bombilla. */
  private melted(I: Item[], c: string, hair: string): void {
    const b = blob(c), rosa = this.who === 'rosa', tuft = solid('mechón ' + this.who, (k) => { for (const [x, z, r, h] of [[0, 0.02, 0.1, 0.3], [-0.1, 0, 0.42, 0.24], [0.11, -0.02, -0.4, 0.25], [0.02, -0.1, 0.05, 0.24]]) k.add(new THREE.ConeGeometry(0.075, h, 9).translate(0, h / 2, 0), hair, [x, 0, z], [z * 3 + 0.12, 0, r]); }), hand = solid('mano de gota', (k) => { k.ball(0.1, '#b4c0d2', [0, 0, 0], [1.2, 0.8, 0.9], 14, { top: '#f2f8ff' }); }), bulb = new THREE.Group(), lamp = flat(new THREE.SphereGeometry(0.095, 16, 12), '#fff7b0'), g = halo('#ffe23a', 1.1, 0.85); bulb.add(lamp, solid('casquillo', (k) => { k.cyl(0.04, 0.034, 0.07, '#8f98a8', [0, -0.115, 0], undefined, 10); }), g);
    tuft.position.set(0, 1.18, 0); b.body.add(tuft); if (!rosa) { hand.position.set(0.24, 0.34, 0.56); b.body.add(hand, bulb); bulb.position.set(0, 1.85, 0); } this.outer.add(b.body);
    I.push({ on: (k) => k.a.act === 'show' && k.a.kind === 1 && k.o.goo > 0.12, g: [b.body], update: (k) => { const s = 0.78 * smooth(clamp((k.o.goo - 0.1) / 0.8, 0, 1)), j = Math.sin(k.t * 4) * 0.03, m = k.o.mouth; b.body.scale.set(s * 1.12 * (1 + m * 0.12 + j), s * 0.84 * (1 - m * 0.1 - j), s * 1.12 * (1 + m * 0.12 + j)); b.body.position.y = Math.sin(clamp(m, 0, 1) * Math.PI) * 0.09; b.mat.uniforms.t.value = k.t; b.mat.uniforms.w.value = 0.3 + m * 0.6; b.mouth.scale.y = 1 + m * 5; const wink = k.t % 3.1 < 0.12; for (const e of b.lids) e.scale.y = wink ? 0.1 : 1; if (!rosa) { b.face.position.y = 0.07; hand.position.y = 0.34 + Math.sin(k.t * 2.2) * 0.02; bulb.visible = k.q > 5.1; lamp.scale.setScalar(1 + Math.sin(k.t * 22) * 0.05); } } });
  }
  /** Camiseta desgarrada: el pecho al aire entre jirones, y las puntadas naranjas que lo van cerrando. */
  private rip(): { flesh: THREE.Group; stitches: THREE.Mesh[] } {
    const g = new THREE.Group(), L = this.m.look, N = 16, M = 10, z = (x: number, y: number) => 0.104 + Math.max(0, -y) * 0.13 - x * x * 5 - Math.max(0, y) * 0.62, jag = (y: number, s: number) => 0.066 + 0.03 * Math.sin(y * 24 + s) + 0.018 * Math.sin(y * 71 + s * 3) - Math.max(0, y) * 0.3, P: number[] = [], X: number[] = []; for (let i = 0; i <= N; i++) { const y = 0.045 - (i / N) * 0.29, l = -jag(y, 0.6), r = jag(y, 2.1); for (let j = 0; j <= M; j++) { const x = l + (r - l) * (j / M); P.push(x, y, z(x, y) + 0.006); } } for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; X.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(X); geo.computeVertexNormals(); const k = new StaticKit(); k.add(geo, L.skin); for (const [y, w] of [[-0.075, 0.1], [-0.135, 0.075], [-0.185, 0.065]] as const) for (const s of [-1, 1]) k.box(w * 0.5, 0.0045, 0.004, '#c8907a', [s * w * 0.32, y, z(s * w * 0.32, y) + 0.0075], [0, s * 0.35, s * 0.18]); k.box(0.0045, 0.17, 0.004, '#c8907a', [0, -0.12, z(0, -0.12) + 0.0075], [-0.13, 0, 0]);
    // Jirones que cuelgan
    for (const [y, s, q] of [[-0.02, 1, 0.5], [-0.09, 1, 0.9], [-0.17, 1, 0.4], [-0.05, -1, 0.7], [-0.13, -1, 0.5], [-0.21, -1, 0.9]] as const) { const x = s * jag(y, s > 0 ? 2.1 : 0.6); k.add(new THREE.ConeGeometry(0.024, 0.08, 3).scale(1, 1, 0.25), L.torso, [x, y - 0.02, z(x, y) + 0.018], [q * 0.6, s * 0.7, s * (2.4 + q * 0.5)]); }
    const flesh = new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.4 })); g.add(flesh); g.position.y = 0.202; this.m.rig.bones.chest.add(g); const stitches = Array.from({ length: 6 }, (_, i) => { const y = -0.215 + i * 0.043, m = flat(new THREE.BoxGeometry(0.11, 0.011, 0.007), '#ffb35a'); m.position.set(0, y, z(0, y) + 0.012); m.rotation.z = i % 2 ? 0.28 : -0.28; g.add(m); return m; }); return { flesh: g, stitches };
  }
}
