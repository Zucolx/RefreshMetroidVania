// Amuletos de las tierras: el objeto de cada uno, enseñado de cerca al recibirlo
// y colgado del cinturón de quien va delante.
import * as THREE from 'three';
import { easeOut } from '../core/math.ts';
import type { Land } from '../data/atlas.ts';
import { LAND_AMULETS, type AmuletShape } from '../data/land-amulets.ts';
import type { Game } from '../sim/game.ts';
import { halo } from './props-view.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';

const PI = Math.PI, GOLD = '#d9ad52', SILVER = '#cfd6e2', CORD = '#7a1c33';
/** Cordón y anilla de los que cuelga; el objeto queda por debajo de y = 0 y mide medio metro largo (se escala al ponerlo). */
function cord(k: StaticKit, metal: string): void { for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 6), CORD, [s * 0.034, 0.1, 0], [0, 0, s * 0.34]); k.add(new THREE.TorusGeometry(0.045, 0.014, 6, 16), metal, [0, -0.01, 0]); }
/** Lámina plana con contorno, algo abombada. */
function leaf(pts: [number, number][], depth: number): THREE.BufferGeometry { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const q of pts.slice(1)) s.lineTo(...q); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -depth / 2); }

const MAKE: Record<AmuletShape, (k: StaticKit) => void> = {
  // Pluma negra: raquis claro, barbas con sus cortes y vuelta de hilo rojo
  pluma: (k) => {
    cord(k, SILVER); const side = (s: number): [number, number][] => { const o: [number, number][] = [[0, -0.12]], n = 9; for (let i = 0; i <= n; i++) { const u = i / n, w = 0.135 * Math.sin(Math.min(1, u * 1.35 + 0.12) * PI * 0.62) * (1 - u ** 4 * 0.75), y = -0.14 - u * 0.5; o.push([s * w, y - 0.02]); if (i === 3 || i === 6) o.push([s * w * 0.45, y - 0.012], [s * w * 0.97, y - 0.045]); } o.push([0, -0.7]); return s > 0 ? o : o.reverse(); };
    for (const s of [-1, 1]) k.add(leaf(side(s), 0.012), s > 0 ? '#23263a' : '#2f3450', [0, 0, 0], [0, s * 0.24, 0], { top: '#4a5a8a' }); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.box(0.1, 0.007, 0.006, '#5a6aa0', [s * 0.05, -0.2 - i * 0.052, 0.018], [0, s * 0.24, s * -0.72]);
    k.cyl(0.011, 0.016, 0.72, '#e8dcc0', [0, -0.36, 0.008], undefined, 6); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(0.03, 0.011, 6, 12), '#c8323f', [0, -0.07 - i * 0.02, 0.004], [PI / 2, 0, 0]);
  },
  // Espina curva saliendo de una rosa pequeña de plata
  espina: (k) => {
    cord(k, SILVER); k.add(new THREE.SphereGeometry(0.075, 12, 8).scale(1, 0.72, 1), SILVER, [0, -0.1, 0]); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const a = i * 1.2566 + j * 0.63, r = 0.052 + j * 0.034; k.add(new THREE.SphereGeometry(0.052 + j * 0.014, 8, 6).scale(1, 0.32, 0.9), j ? '#e8ecf4' : '#b9c2d2', [Math.sin(a) * r, -0.115 - j * 0.012, Math.cos(a) * r], [Math.cos(a) * (0.9 - j * 0.4), 0, -Math.sin(a) * (0.9 - j * 0.4)]); }
    // De una pieza: ancha arriba, curva y afilada, como las de los rosales
    const g = new THREE.CylinderGeometry(1, 1, 1, 14, 16), q = g.getAttribute('position'); for (let i = 0; i < q.count; i++) { const u = 0.5 - q.getY(i), r = 0.088 * (1 - u) ** 0.8 + 0.001; q.setXYZ(i, q.getX(i) * r * 1.15 + 0.2 * u * u, -0.15 - u * 0.46, q.getZ(i) * r * 0.72); } g.computeVertexNormals();
    k.add(g, '#a8234c', [-0.03, 0, 0], undefined, { paint: (c, _x, y) => { const u = (-0.15 - y) / 0.46; c.set('#7a1c33').lerp(ROSE, Math.min(1, u * 1.7)); if (u > 0.72) c.lerp(TIP, (u - 0.72) / 0.28); } });
  },
  // Frasco con tapón: dentro, la gota
  rocio: (k) => {
    k.add(new THREE.LatheGeometry([[0.001, -0.5], [0.07, -0.49], [0.125, -0.43], [0.14, -0.35], [0.12, -0.27], [0.062, -0.2], [0.052, -0.15], [0.066, -0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 18), '#bfeee6', [0, 0, 0], undefined, { top: '#eafffb' }); cord(k, GOLD);
    k.cyl(0.058, 0.05, 0.09, '#a9764a', [0, -0.1, 0], undefined, 12); k.add(new THREE.TorusGeometry(0.062, 0.014, 6, 16), GOLD, [0, -0.165, 0], [PI / 2, 0, 0]); // La gota, igual por delante y por detrás
    for (const z of [-1, 1]) { k.add(new THREE.LatheGeometry([[0.001, -0.455], [0.05, -0.44], [0.07, -0.4], [0.06, -0.355], [0.03, -0.3], [0.001, -0.235]].map(([x, y]) => new THREE.Vector2(x, y)), 16).scale(1, 1, 0.34), '#1f8fa6', [0, 0, z * 0.121], [z * -0.06, 0, 0], { top: '#5fd0d8' }); k.ball(0.012, '#ffffff', [-0.028, -0.4, z * 0.148], [1, 2.1, 0.5], 6); }
    for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.05, 8, 5).scale(0.55, 0.14, 1), '#5fae5a', [s * 0.05, -0.13, 0.03], [0.5, s * 0.9, 0]);
  },
  // Trocito de la Slime Rosa: gota con sus dos ojos y un moño de hilo
  gelatina: (k) => {
    cord(k, GOLD); k.add(new THREE.LatheGeometry([[0.001, -0.06], [0.03, -0.09], [0.07, -0.16], [0.13, -0.25], [0.17, -0.34], [0.165, -0.42], [0.11, -0.475], [0.001, -0.49]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 20), '#ef7fb4', [0, 0, 0], undefined, { top: '#ffc2dd' });
    for (const s of [-1, 1]) { k.ball(0.03, '#3a1a2c', [s * 0.062, -0.33, 0.152], [0.8, 1.25, 0.5], 10); k.ball(0.011, '#ffffff', [s * 0.062 + 0.01, -0.317, 0.17], [1, 1, 0.6], 6); k.ball(0.024, '#ff5a96', [s * 0.112, -0.375, 0.127], [1.1, 0.6, 0.5], 8); k.add(new THREE.SphereGeometry(0.045, 8, 6).scale(1, 0.62, 0.4), CORD, [s * 0.045, -0.095, 0.035], [0, 0, s * 0.4]); }
    k.add(new THREE.TorusGeometry(0.02, 0.006, 5, 10, PI), '#3a1a2c', [0, -0.362, 0.168], [0, 0, PI]); k.ball(0.028, '#ffe6f2', [-0.075, -0.225, 0.095], [0.8, 1.4, 0.5], 8);
  },
  // Sello de lacre con la corona del Conde y dos cintas
  sello: (k) => {
    cord(k, GOLD); for (const s of [-1, 1]) k.add(leaf([[-0.04, 0], [0.04, 0], [0.045, -0.3], [0, -0.255], [-0.045, -0.3]], 0.01), s > 0 ? '#e8bf62' : '#c5973e', [s * 0.055, -0.33, -0.025], [0, 0, s * 0.24]);
    for (let i = 0; i < 11; i++) { const a = i * 0.571, r = 0.125 + (i * 7 % 5) * 0.004; k.ball(0.055, '#9c1f33', [Math.sin(a) * r, -0.22 + Math.cos(a) * r, 0], [1, 1, 0.55], 8); } k.cyl(0.16, 0.16, 0.05, '#a8233a', [0, -0.22, 0], [PI / 2, 0, 0], 24); k.add(new THREE.TorusGeometry(0.118, 0.012, 6, 24), '#d8455a', [0, -0.22, 0.027]);
    k.box(0.12, 0.03, 0.02, GOLD, [0, -0.26, 0.036]); for (const [x, h] of [[-0.05, 0.062], [0, 0.085], [0.05, 0.062]] as const) { k.add(new THREE.ConeGeometry(0.024, h, 4), GOLD, [x, -0.245 + h / 2, 0.036]); k.ball(0.013, '#ffe9a8', [x, -0.24 + h, 0.038], [1, 1, 1], 6); }
  },
};
const ROSE = new THREE.Color('#e0567e'), TIP = new THREE.Color('#ffe0ea');
const LANDS = Object.keys(LAND_AMULETS) as Land[];

export class LandAmuletView {
  private shown = new THREE.Group(); private worn = new THREE.Group(); private big = new Map<Land, THREE.Object3D>(); private small = new Map<Land, THREE.Object3D>(); private glow = halo('#ffe2a0', 1.5, 0.5);
  constructor(scene: THREE.Scene) {
    const mat = toon({ vertexColors: true, rim: 0.7 });
    for (const l of LANDS) { const k = new StaticKit(); MAKE[LAND_AMULETS[l]!.shape](k); const geo = k.build(), a = withOutline(new THREE.Mesh(geo, mat), 0.5), b = new THREE.Mesh(geo, mat); a.position.y = 0.3; b.castShadow = true; this.big.set(l, a); this.small.set(l, b); this.shown.add(a); this.worn.add(b); }
    this.glow.position.z = -0.12; this.shown.add(this.glow); this.shown.visible = false; scene.add(this.shown);
  }
  /** `hips`: hueso del cinturón del que va delante; `w`: medio ancho de su cintura. */
  update(t: number, g: Game, cam: THREE.Vector3, hips: THREE.Object3D, w: number): void {
    const s = g.story, k = s?.token ?? null, p = g.player; this.shown.visible = !!k;
    if (k) { const u = Math.min(1, (g.time - k.t) / 0.55), e = easeOut(u); for (const [l, o] of this.big) o.visible = l === k.land; this.shown.position.set(k.at.x, k.at.y + (1 - e) * -0.3 + Math.sin(t * 2.2) * 0.012, k.at.z); this.shown.rotation.y = Math.atan2(cam.x - k.at.x, cam.z - k.at.z) + (1 - e) * 5 + Math.sin(t * 1.5) * 0.4; this.shown.scale.setScalar(0.8 * (0.2 + 0.8 * e)); this.glow.material.opacity = 0.55 * e; this.glow.material.color.set(LAND_AMULETS[k.land]!.color).lerp(WARM, 0.5); }
    const at = s ? s.worn(g.level.region(p.pos.x, p.pos.z)?.id ?? '') : null; this.worn.visible = !!at && !k; if (this.worn.parent !== hips) hips.add(this.worn); if (!at) return; for (const [l, o] of this.small) o.visible = l === at;
    // Cuelga y se balancea con el paso
    const v = Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 8); this.worn.position.set(w, 0.055, 0.045); this.worn.rotation.set(-0.5 * v + Math.sin(t * 11) * 0.22 * v + Math.sin(t * 1.7) * 0.03, 1.15, 0.1 + 0.25 * v); this.worn.scale.setScalar(0.36);
  }
}
const WARM = new THREE.Color('#ffe2a0');
