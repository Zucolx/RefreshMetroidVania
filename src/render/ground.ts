// Terreno del mundo abierto: sectores con tres niveles de detalle, suelo
// pintado una sola vez en una textura, hierba y flores que rodean al jugador.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.ts';
import { noise } from '../data/terrain.ts';
import { BOG, BP, mudAt } from '../data/bog.ts';
import { GP, LAMPS } from '../data/glade.ts';
import { TP } from '../data/thorn.ts';
import { FP, LAIR, SHRINE, VC } from '../data/forge.ts';
import { dune, MP, NEST, riftX, seaAt } from '../data/moor.ts';
import { HP } from '../data/harbor.ts';
import { OPEN_SEA, seaU } from './sea.ts';
import { SP, slickAt, trackAt, TRACK_W } from '../data/slimes.ts';
import { PLACES } from '../data/world.ts';
import { mixAt } from '../data/borders.ts';
import { CELL } from '../data/terrain.ts';
import type { Level, Paint, Region } from '../sim/level.ts';
import { noiseGLSL, noiseTexture } from './noise-tex.ts';
import { toon } from './toon.ts';

const MAP = 640, SECTOR = 32;
type RGB = [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const PAL = { town: rgb('#92b652'), townHi: rgb('#b9cb62'), wood: rgb('#4c9460'), woodHi: rgb('#7fb05a'), woodLow: rgb('#2f7a66'), dirt: rgb('#cbab7c'), dirtWood: rgb('#9a8560'), plaza: rgb('#d3c5ab'), sand: rgb('#d9caa0'), hall: rgb('#3d716c'), ruin: rgb('#93a081'), bed: rgb('#6d8a7c') };

type Shade = (x: number, z: number, p: Paint, h: number, n: number, n2: number) => RGB;
const V = { dry: rgb('#a89a4a'), gold: rgb('#d3b65a'), shade: rgb('#7f8a4c'), dirt: rgb('#a58560'), stone: rgb('#a29a98'), wheat: rgb('#ddb04a'), gorge: rgb('#94806e'), north: rgb('#8f8a5c') };
const T3 = { grass: rgb('#a89658'), hi: rgb('#cdb068'), shade: rgb('#87764e'), dirt: rgb('#b8967a'), stone: rgb('#b9a69a') };
const B = { grass: rgb('#5d7848'), hi: rgb('#7f8c50'), wet: rgb('#3f5c42'), dirt: rgb('#8a7350'), mud: rgb('#54412e'), mudHi: rgb('#77603f'), shore: rgb('#6a5c42'), ash: rgb('#8f8a6a'), stone: rgb('#7a7058') };
const N = { grass: rgb('#3f7f86'), grassHi: rgb('#5fa58e'), violet: rgb('#5d5a9a'), dirt: rgb('#8e84a6'), stone: rgb('#b9b4d6'), glow: rgb('#7fe8d0'), sand: rgb('#7f86b0'), warm: rgb('#e8dca0'), glass: rgb('#6f86c8') };
const J = { grass: rgb('#86cfa0'), hi: rgb('#b9e2a4'), rose: rgb('#8fd8c0'), sky: rgb('#d3e88f'), dirt: rgb('#ecd3bd'), stone: rgb('#cfd0e6'), iron: rgb('#77737c'), junk: rgb('#a08f78'), slick: rgb('#ffd02e'), slickHi: rgb('#fff09a'), rim: rgb('#ef9f1e'), quartz: rgb('#f2cfe6') };
const T = { grass: rgb('#5c7a58'), hi: rgb('#8a9a66'), plum: rgb('#6f5a78'), dirt: rgb('#a88a88'), stone: rgb('#b4a6ae'), petal: rgb('#e08aa4'), moss: rgb('#3f6a55'), den: rgb('#6a5a58'), denHi: rgb('#8c7a70'), warm: rgb('#a8bc6a'), rose: rgb('#f0a8b8'), cream: rgb('#dcc8b4') };
const F = { grass: rgb('#9a9058'), hi: rgb('#b8a868'), ash: rgb('#75696c'), ashHi: rgb('#92857f'), char: rgb('#4e4246'), dirt: rgb('#ab8d78'), slab: rgb('#93867f'), core: rgb('#4d3a3c'), coreHi: rgb('#74564e'), hot: rgb('#d85a26'), black: rgb('#2c2432'), glass: rgb('#5a4c74') };
const M = { earth: rgb('#c49465'), hi: rgb('#dcb27c'), red: rgb('#b0704a'), sand: rgb('#e9bf7e'), sandHi: rgb('#fbdca0'), dry: rgb('#b3a45e'), dirt: rgb('#ecd0a0'), slab: rgb('#b09880'), salt: rgb('#f6eee0'), bed: rgb('#d6a870'), coast: rgb('#a8a070'), cave: rgb('#c89a62') };
const H = { grass: rgb('#a9b36a'), hi: rgb('#c9c67a'), sage: rgb('#7f9a68'), lav: rgb('#a99ab8'), dirt: rgb('#ead9b4'), plaza: rgb('#ddd0b6'), slab: rgb('#c8bca4'), sand: rgb('#f4e2b4'), sandHi: rgb('#fff2cf'), salt: rgb('#f8f4ea'), wet: rgb('#c9b68a'), bed: rgb('#d9cd9c'), bedLow: rgb('#8fae96'), weed: rgb('#4f7f5e'), rose: rgb('#c89aa0'), chalk: rgb('#ece2cc') };
/** Fondo del mar: arena clara con praderas de posidonia y manchas de alga rosa, más verde cuanto más hondo. */
const seabed = (x: number, z: number, h: number, n: number, n2: number): RGB => { const f = noise(x / 3.4 + 55, z / 3.4), c = mixc(mixc(H.wet, H.bed, smooth(clamp((-h - 0.2) / 1.6, 0, 1))), H.bedLow, smooth(clamp((-h - 5) / 9, 0, 1)) * 0.8); return mixc(mixc(c, H.weed, smooth(clamp((n2 - 0.56) * 6 + (f - 0.5) * 1.4, 0, 1)) * 0.8 * smooth(clamp((-h - 1.6) / 1.4, 0, 1))), H.rose, smooth(clamp((n - 0.7) * 5, 0, 1)) * 0.5 * smooth(clamp((-h - 2) / 2, 0, 1))); };
/** Roca de las paredes, si no es la gris de siempre: tono hondo y tono claro (lineales). */
const ROCKS: Record<string, [RGB, RGB]> = { fragua: [[0.092, 0.074, 0.084], [0.225, 0.172, 0.172]], paramo: [[0.33, 0.13, 0.065], [0.60, 0.31, 0.15]], puerto: [[0.52, 0.45, 0.34], [0.86, 0.80, 0.67]] };
/** Color del suelo de cada región. */
const SHADES: Record<string, Shade> = {
  brisaclara: (x, z, p, _h, n, n2) => {
    let c = mixc(mixc(PAL.town, PAL.townHi, n * 0.8), mixc(mixc(PAL.wood, PAL.woodHi, clamp(n * 1.2 - 0.15, 0, 1)), PAL.woodLow, smooth(clamp(n2 * 1.8 - 0.7, 0, 1))), p.forest);
    c = mixc(c, mixc(PAL.dirt, PAL.dirtWood, p.forest), p.path * 0.92); c = mixc(c, PAL.plaza, p.stone);
    const [hx, hz] = PLACES.hall, dh = Math.hypot(x - hx, z - hz); if (dh < 30) c = mixc(c, PAL.hall, smooth(clamp((28 - dh) / 6, 0, 1)));
    const [rx, rz] = PLACES.ruins, dr = Math.hypot(x - rx, z - rz); if (dr < 15) c = mixc(c, PAL.ruin, smooth(clamp((14 - dr) / 5, 0, 1)) * 0.8); return c;
  },
  valle: (x, z, p, h, n, n2) => {
    let c = mixc(mixc(V.dry, V.gold, clamp(n * 1.3 - 0.2, 0, 1)), V.shade, smooth(clamp(n2 * 1.9 - 0.75, 0, 1))); c = mixc(c, V.north, smooth(clamp((x - 622) / 40, 0, 1)) * 0.75);
    c = mixc(c, V.wheat, p.forest * 0.85); c = mixc(c, h < 0 ? V.gorge : V.dirt, p.path * 0.92); c = mixc(c, V.stone, p.stone * 0.9);
    return c;
  },
  // Avenida del teatro: hierba de otoño rosada, tierra pisada por carruajes y losas de la plaza.
  teatro: (x, z, p, h, n, n2) => {
    let c = mixc(mixc(T3.grass, T3.hi, clamp(n * 1.35 - 0.2, 0, 1)), T3.shade, smooth(clamp(n2 * 1.9 - 0.75, 0, 1))); c = mixc(c, T3.dirt, p.path * 0.9); c = mixc(c, T3.stone, p.stone * 0.92);
    return c;
  },
  // Pantano: verdes apagados, manchas encharcadas y barro oscuro.
  pantano: (x, z, p, h, n, n2) => {
    let c = mixc(mixc(B.grass, B.hi, clamp(n * 1.3 - 0.2, 0, 1)), B.wet, Math.max(p.forest * 0.7, smooth(clamp(n2 * 2 - 0.9, 0, 1)) * 0.8)); c = mixc(c, B.shore, smooth(clamp((BOG + 0.75 - h) / 0.6, 0, 1)));
    const dv = Math.hypot(x - BP.vents[0], z - BP.vents[1]); if (dv < 18) c = mixc(c, B.ash, smooth(clamp((18 - dv) / 8, 0, 1)) * 0.75); c = mixc(c, B.dirt, p.path * 0.86); c = mixc(c, B.stone, p.stone * 0.9); const m = mudAt(x, z); if (m > 0) c = mixc(c, mixc(B.mud, B.mudHi, smooth(clamp(n * 1.8 - 0.5, 0, 1)) * 0.6), m);
    return c;
  },
  // Asentamiento: verdes de menta recién llovidos, manchas de menta y lima, y el circuito con sus flechas.
  slimes: (x, z, p, h, n, n2) => {
    let c = mixc(mixc(J.grass, J.hi, clamp(n * 1.4 - 0.25, 0, 1)), J.rose, p.forest * 0.8); c = mixc(c, J.sky, smooth(clamp(n2 * 2.4 - 1.3, 0, 1)) * 0.6); c = mixc(c, J.dirt, p.path * 0.92);
    const near = (q: readonly number[], r: number, w: number) => smooth(clamp((r - Math.hypot(x - q[0], z - q[1])) / w, 0, 1)); c = mixc(c, J.junk, near(SP.yard, 24, 10) * (0.4 + n * 0.5)); c = mixc(c, J.quartz, near(SP.quartz, 20, 10) * 0.7);
    c = mixc(c, mixc(J.stone, J.iron, Math.max(near(SP.work, 34, 4), near(SP.crusher, 22, 4))), p.stone * 0.92);
    if (slickAt(x, z) > 0) { const { d, s } = trackAt(x, z), k = slickAt(x, z), v = (((s - d * 0.9) % 9) + 9) % 9; let q = mixc(J.slick, J.slickHi, smooth(clamp(1 - Math.abs(v - 2) / 1.3, 0, 1)) * smooth(clamp((TRACK_W - 0.9 - d) / 0.8, 0, 1)) * 0.95); q = mixc(q, J.rim, smooth(clamp((d - TRACK_W + 1.5) / 0.7, 0, 1)) * 0.75); c = mixc(c, q, k); }
    return c;
  },
  // Bosque espinoso: musgo apagado, manchas ciruela y corros de pétalos caídos. En el pueblo, césped cuidado y tierra crema.
  espinoso: (x, z, p, h, n, n2) => {
    const near = (q: readonly number[], r: number, w: number) => smooth(clamp((r - Math.hypot(x - q[0], z - q[1])) / w, 0, 1)), f = noise(x / 3.1 + 70, z / 3.1), g = noise(x / 15 + 210, z / 15), town = near(TP.pueblo, 60, 14);
    let c = mixc(mixc(T.grass, T.hi, clamp(n * 1.4 - 0.25, 0, 1)), T.plum, smooth(clamp(n2 * 2 - 0.85, 0, 1)) * 0.7); c = mixc(c, T.moss, p.forest * 0.55); c = mixc(c, mixc(T.warm, T.hi, n * 0.6), town * 0.85);
    c = mixc(c, T.petal, smooth(clamp((g - 0.56) * 5, 0, 1)) * smooth(clamp(f * 2.4 - 0.9, 0, 1)) * 0.62); const den = near(TP.cima, 34, 8); c = mixc(c, mixc(T.den, T.denHi, clamp(n * 1.5 - 0.3, 0, 1)), den * 0.9);
    c = mixc(c, mixc(T.dirt, T.cream, town), p.path * 0.88); c = mixc(c, mixc(T.stone, T.cream, town * 0.7), p.stone * 0.9 * (1 - den * 0.8)); c = mixc(c, T.rose, near([TP.rosal[0], TP.rosal[1]], 16, 9) * smooth(clamp(f * 2 - 0.5, 0, 1)) * 0.7);
    return c;
  },
  // Fragua y Volcán: hierba seca junto al pueblo, ceniza en las faldas, obsidiana al sur y roca al rojo dentro del cráter.
  fragua: (x, z, p, h, n, n2) => {
    const near = (q: readonly number[], r: number, w: number) => smooth(clamp((r - Math.hypot(x - q[0], z - q[1])) / w, 0, 1)), rv = Math.hypot(x - VC.x, z - VC.z), f = noise(x / 3 + 30, z / 3);
    let c = mixc(mixc(F.ash, F.ashHi, clamp(n * 1.4 - 0.25, 0, 1)), F.char, smooth(clamp(n2 * 2 - 0.85, 0, 1)) * 0.75); c = mixc(c, mixc(F.grass, F.hi, n), p.grass * smooth(clamp(n * 1.8 - 0.2, 0, 1)) * 0.9);
    c = mixc(c, mixc(F.black, F.glass, smooth(clamp(f * 2 - 0.7, 0, 1))), near(FP.obsidian, 24, 12) * 0.85); const core = Math.max(smooth(clamp((90 - rv) / 6, 0, 1)), near([LAIR.x, LAIR.z], LAIR.r + 6, 4)); c = mixc(c, mixc(F.core, F.coreHi, clamp(n * 1.5 - 0.3, 0, 1)), core);
    c = mixc(c, mixc(F.dirt, F.coreHi, core * 0.75), p.path * 0.85); c = mixc(c, mixc(F.slab, F.coreHi, near([SHRINE.x, SHRINE.z], 14, 6) * 0.5), p.stone * 0.9);
    // La orilla de la lava está al rojo.
    const lv = Math.hypot(x - FP.pool[0], z - FP.pool[1]) < 27 ? 8.4 : rv < 62 ? 6 : -99; if (lv > 0) c = mixc(c, F.hot, smooth(clamp((lv + 1.5 + f * 0.8 - h) / 1.3, 0, 1)) * 0.85);
    // Junto al paso aún manda Brisaclara.
    const w = smooth(clamp((-z - 242) / 38, 0, 1)); return w < 1 ? mixc(SHADES.brisaclara(x, z, { ...p, forest: 0 }, h, n, n2), c, w) : c;
  },
  // Páramo: tierra ocre con manchas rojas y costras de sal, dunas doradas y, tras la muralla, prado seco y playa.
  paramo: (x, z, p, h, n, n2) => {
    const near = (q: readonly number[], r: number, w: number) => smooth(clamp((r - Math.hypot(x - q[0], z - q[1])) / w, 0, 1)), f = noise(x / 3 + 90, z / 3), g = noise(x / 14 + 77, z / 14 + 21), south = smooth(clamp((-484 - x) / 12, 0, 1));
    let c = mixc(mixc(M.earth, M.hi, clamp(n * 1.4 - 0.25, 0, 1)), M.red, smooth(clamp(n2 * 2.1 - 0.85, 0, 1)) * 0.7); c = mixc(c, M.coast, south * 0.7); c = mixc(c, M.dry, p.grass * smooth(clamp(n * 1.8 - 0.1, 0, 1)) * 0.85);
    c = mixc(c, M.salt, smooth(clamp((g - 0.62) * 6, 0, 1)) * smooth(clamp(f * 2.2 - 0.7, 0, 1)) * 0.6 * (1 - p.forest)); c = mixc(c, mixc(M.sand, M.sandHi, clamp(dune(x, z) * 0.9 + (n - 0.5) * 0.3, 0, 1)), p.forest); if (Math.abs(x - riftX(z)) < 17 && h < 14) c = mixc(c, M.bed, 0.6);
    c = mixc(c, M.cave, near([NEST.x, NEST.z], NEST.r + 2, 3) * 0.6); c = mixc(c, M.dirt, p.path * 0.85); c = mixc(c, M.slab, p.stone * 0.85); c = mixc(c, M.salt, near(MP.stop, 9, 6) * smooth(clamp(f * 1.8 - 0.5, 0, 1)) * 0.6); if (seaAt(x, z) > -5) { c = mixc(c, M.sandHi, smooth(clamp((2.6 - h) / 1.6, 0, 1))); if (h < 0.35) c = mixc(c, seabed(x, z, h, n, n2), smooth(clamp((0.35 - h) / 0.6, 0, 1))); }
    // Junto a la grieta aún manda el volcán.
    const w = smooth(clamp((-x - 204) / 30, 0, 1)); return w < 1 ? mixc(mixc(F.ash, F.ashHi, n), c, w) : c;
  },
  // Puerto Salitre: prado seco sobre roca blanca, tierra de color crema, losas claras, sal y playas.
  puerto: (x, z, p, h, n, n2) => {
    const near = (q: readonly number[], r: number, w: number) => smooth(clamp((r - Math.hypot(x - q[0], z - q[1])) / w, 0, 1)), f = noise(x / 3 + 40, z / 3); let c = mixc(mixc(H.grass, H.hi, clamp(n * 1.4 - 0.2, 0, 1)), H.sage, smooth(clamp(n2 * 2 - 0.8, 0, 1)) * 0.75); c = mixc(c, H.lav, smooth(clamp((noise(x / 13 + 12, z / 13) - 0.62) * 6, 0, 1)) * 0.5 * smooth(clamp(f * 2.2 - 0.6, 0, 1)));
    c = mixc(c, mixc(H.sand, H.sandHi, clamp(n * 1.3 - 0.1, 0, 1)), p.forest); c = mixc(c, H.salt, near(HP.salt, 33, 10) * (0.45 + 0.5 * f)); c = mixc(c, H.dirt, p.path * 0.9);
    if (p.stone > 0.01) { const u = Math.floor(x / 1.5), v = Math.floor(z / 1.1 + (u % 2) * 0.5), q = noise(u * 7.3, v * 3.1); c = mixc(c, mixc(mixc(H.slab, H.plaza, q), H.salt, Math.abs(Math.hypot(x - HP.plaza[0], z - HP.plaza[1]) - 9.5) < 0.6 ? 0.5 : 0), p.stone * 0.95); }
    if (h < 0.35) c = mixc(c, seabed(x, z, h, n, n2), smooth(clamp((0.35 - h) / 0.6, 0, 1)));
    // Al norte aún manda el prado del Páramo.
    const w = smooth(clamp((-x - 578) / 26, 0, 1)); return w < 1 ? mixc(SHADES.paramo(x, z, { ...p, forest: 0 }, h, n, n2), c, w) : c;
  },
  // Noche del Claro: hierba azulada, manchas de musgo que brilla y charcos de luz bajo las flores de luna.
  claro: (x, z, p, h, n, n2) => {
    let c = mixc(mixc(N.grass, N.grassHi, clamp(n * 1.3 - 0.2, 0, 1)), N.violet, smooth(clamp(n2 * 2 - 0.8, 0, 1)) * 0.75); c = mixc(c, N.glow, p.forest * 0.34 * n);
    const dg = Math.hypot(x - GP.garden[0], z - GP.garden[1]); if (dg < 26) c = mixc(c, N.glass, smooth(clamp((26 - dg) / 12, 0, 1)) * 0.8); const dl = Math.hypot(x - GP.lake[0], z - GP.lake[1]); if (dl < 50 && h < 7.4) c = mixc(c, N.sand, smooth(clamp((7.4 - h) / 0.9, 0, 1)));
    c = mixc(c, N.dirt, p.path * 0.88); c = mixc(c, N.stone, p.stone * 0.92);
    let q = 0; for (const [a, b] of LAMPS) { const d = Math.hypot(x - a, z - b); if (d < 7) q = Math.max(q, smooth(1 - d / 7)); } if (q > 0) c = mixc(c, N.warm, q * 0.5);
    return c;
  },
};

/** Suelo de una región. Se construye por partes para no parar la partida. */
export class Ground {
  readonly group = new THREE.Group();
  map!: THREE.DataTexture; readonly height: THREE.DataTexture; readonly region: Region;
  private sectors: { m: THREE.Mesh; x: number; z: number; lod: number }[] = []; private index: THREE.BufferAttribute[] = [];
  private grass!: THREE.Mesh; private flowers!: THREE.Mesh; private U: Record<string, THREE.IUniform>;
  private grassGeo!: THREE.InstancedBufferGeometry; private flowerGeo!: THREE.InstancedBufferGeometry; private level = 'alta';

  constructor(l: Level, r: Region) {
    this.region = r;
    const n = r.size / CELL + 1, h = new Uint16Array(n * n); for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) h[z * n + x] = THREE.DataUtils.toHalfFloat(r.node(x, z));
    this.height = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType); this.height.magFilter = this.height.minFilter = THREE.LinearFilter; this.height.needsUpdate = true;
    this.U = { uMap: { value: null }, uO: { value: new THREE.Vector2(r.cx, r.cz) }, uH: { value: this.height }, uSize: { value: r.size }, uN: { value: n }, uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector3() }, uR: { value: 29 }, uNoise: { value: noiseTexture() }, uV: { value: r.id === 'fragua' ? 1 : r.id === 'paramo' ? 2 : r.id === 'puerto' ? 3 : 0 }, uRkA: { value: new THREE.Vector3(...(ROCKS[r.id]?.[0] ?? [0.36, 0.35, 0.40])) }, uRkB: { value: new THREE.Vector3(...(ROCKS[r.id]?.[1] ?? [0.56, 0.53, 0.52])) } };
  }
  *build(l: Level): Generator<void> {
    this.map = yield* this.bake(l); this.U.uMap.value = this.map; yield* this.terrain(l);
    [this.grass, this.grassGeo] = this.tufts(false, 15000); [this.flowers, this.flowerGeo] = this.tufts(true, 1500);
    this.group.add(this.grass, this.flowers); this.quality(this.level);
  }

  private *bake(l: Level): Generator<void, THREE.DataTexture> {
    const R = this.region, X0 = R.cx - R.size / 2, Z0 = R.cz - R.size / 2, near = (o: { x: number; z: number }) => Math.abs(o.x - R.cx) <= R.size / 2 && Math.abs(o.z - R.cz) <= R.size / 2, color = SHADES[R.id];
    const d = new Uint8Array(MAP * MAP * 4), S = R.size, px = S / MAP, big = S > 400, coast = l.hazards.filter((q) => q.sea && near(q));
    for (let j = 0; j < MAP; j++) { yield; for (let i = 0; i < MAP; i++) {
      const x = (i + 0.5) * px + X0, z = (j + 0.5) * px + Z0, p = R.paint(x, z), h = R.height(x, z), n = noise(x / 7, z / 7), n2 = noise(x / 19 + 40, z / 19);
      let c = color(x, z, p, h, n, n2);
      // Cerca de la frontera, el suelo de las tierras que se tocan se mezcla a manchas
      const mix = big ? mixAt(x, z) : null; if (mix && (mix.length > 1 || mix[0][0] !== R.id)) { let sum = 0; for (const [id, w] of mix) { const q = id === R.id ? p : l.regions.find((r) => r.id === id)!.paint(x, z), e = id === R.id ? color(x, z, p, h, n, n2) : SHADES[id](x, z, id === 'brisaclara' ? { ...q, forest: z > -2 ? 1 : 0 } : q, h, n, n2); sum += w; c = mixc(c, e, w / sum); } }
      if (big && h < 3 && coast.some((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2)) { c = mixc(c, mixc(H.sand, H.sandHi, clamp(n * 1.3 - 0.1, 0, 1)), smooth(clamp((2.5 - h) / 1.5, 0, 1)) * 0.92); if (h < 0.35) c = mixc(c, seabed(x, z, h, n, n2), smooth(clamp((0.35 - h) / 0.6, 0, 1))); const k = (j * MAP + i) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * p.grass * smooth(clamp((h - 1.7) / 0.8, 0, 1)); continue; }
      // Orillas de arena y fondos
      const wl = R.water(x, z), deep = wl < -5, sh = smooth(clamp((wl + 0.75 - h) / 0.6, 0, 1));
      if (!(R.id === 'puerto' || R.id === 'paramo' && wl > -5)) { c = mixc(c, PAL.sand, sh * (deep ? 0.4 : 0.85)); if (h < wl) c = mixc(c, PAL.bed, clamp((wl - h) / 1.2, 0, 1)); }
      const k = (j * MAP + i) * 4; d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255 * p.grass * (1 - sh) * (h > wl + 0.2 ? 1 : 0);
    } }
    yield;
    // Sombra suave al pie de árboles y edificios: asienta todo a lo lejos.
    const shade = (x: number, z: number, r: number, a: number, bare: number) => { const ci = (x - X0) / px, cj = (z - Z0) / px, R = Math.ceil(r / px); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = Math.hypot(i, j) * px / r; if (q >= 1) continue; const a1 = Math.floor(ci + i), b1 = Math.floor(cj + j); if (a1 < 0 || b1 < 0 || a1 >= MAP || b1 >= MAP) continue; const k = (b1 * MAP + a1) * 4, m = 1 - a * smooth(1 - q); d[k] *= m; d[k + 1] *= m; d[k + 2] *= m * 0.4 + 0.6 * Math.sqrt(m); if (q < bare) d[k + 3] = 0; } };
    const buildings = l.buildings.filter(near); for (const b of buildings) if (b.type === 'dwarfhouse' || b.type === 'hatchery') shade(b.x, b.z, 6.4, 0.36, 0.7); else if (b.type === 'dwarfforge' || b.type === 'clawtower') shade(b.x, b.z, 7, 0.4, 0.7); else if (b.type === 'obsidian') shade(b.x, b.z, 2.6, 0.35, 0.4); else if (b.type === 'monolith') shade(b.x, b.z, b.r! * 2.1, 0.4, 0.5); else if (b.type === 'shipwreck') shade(b.x, b.z, 13, 0.34, 0.7); else if (b.type === 'seahouse') shade(b.x, b.z, 6.6, 0.32, 0.72); else if (b.type === 'fishhall') shade(b.x, b.z, 15, 0.26, 0.8); else if (b.type === 'customs') shade(b.x, b.z, 11, 0.26, 0.8); else if (b.type === 'lighthouse') shade(b.x, b.z, 9, 0.34, 0.8); else if (b.type === 'saltshed' || b.type === 'dockforge') shade(b.x, b.z, 5.4, 0.3, 0.7); else if (b.type === 'saltheap' || b.type === 'barrels') shade(b.x, b.z, 2.6, 0.24, 0.7); else if (b.type === 'slipway') shade(b.x, b.z, 10, 0.24, 0.6); else if (b.type === 'rig') shade(b.x, b.z, 3, 0.3, 0.6); else if (b.type === 'beachbar') shade(b.x, b.z, 4.4, 0.32, 0.7); else if (b.type === 'anchorstone') shade(b.x, b.z, 3.6, 0.28, 0.8); else if (b.type === 'whale') shade(b.x, b.z, 9, 0.2, 0.5); else if (b.type === 'trollhut' || b.type === 'saltcart') shade(b.x, b.z, 4.6, 0.36, 0.7); else if (b.type === 'needle') shade(b.x, b.z, 12, 0.45, 0.7); else if (b.type === 'trollpot') shade(b.x, b.z, 3.4, 0.4, 0.8); else if (b.type === 'ruinhouse') shade(b.x, b.z, 6.5, 0.32, 0.6); else if (b.type === 'belfry' || b.type === 'elfhouse') shade(b.x, b.z, 6 * (b.s ?? 1), 0.35, 0.7); else if (b.type === 'rosebush') shade(b.x, b.z, 1.9, 0.3, 0.4); else if (b.type === 'hedge') shade(b.x, b.z, 2.6, 0.3, 0.5); else if (b.type === 'stems') shade(b.x, b.z, 15, 0.4, 0.4); else if (b.type === 'tent' || b.type === 'hay' || b.type === 'cart') shade(b.x, b.z, 2.8, 0.25, 0.6);
    for (const t of l.trees) if (near(t)) shade(t.x - 0.8, t.z + 0.9, 3.3 * t.s, 0.3, 0.12);
    for (const b of buildings) if (b.type === 'cottage' || b.type === 'tavern' || b.type === 'mill') shade(b.x, b.z, b.type === 'tavern' ? 10 : b.type === 'mill' ? 5 : 6, 0.35, b.type === 'mill' ? 0.7 : 0.72);
    for (const b of buildings) if (b.type === 'tavern') for (const q of [-4.6, -1.5, 1.5, 4.6]) shade(b.x + Math.sin(b.yaw) * 7.1 + Math.cos(b.yaw) * q, b.z + Math.cos(b.yaw) * 7.1 - Math.sin(b.yaw) * q, 3.5, 0.05, 0.95);
    for (const b of buildings) if (b.type === 'counter' || b.type === 'stall' || b.type === 'caldron') shade(b.x, b.z, 2.2, 0.15, 0.85);
    for (const t of l.tables) if (near(t)) shade(t.x, t.z, 2.4, 0.15, 0.8);
    const t = new THREE.DataTexture(d, MAP, MAP, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  private *terrain(l: Level): Generator<void> {
    const R = this.region, X0 = R.cx - R.size / 2, Z0 = R.cz - R.size / 2;
    const mat = toon({ rim: 0, key: 'suelo', patch: (s) => {
      Object.assign(s.uniforms, this.U);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uMap; uniform float uSize; uniform vec2 uO; uniform vec3 uRkA, uRkB; uniform float uV, uT; float vGlow = 0.0, gRock = 0.0;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        ${noiseGLSL('gn')}`)
        .replace('#include <color_fragment>', `
        vec2 jit = vec2(gn(vWorldP.xz * 1.5) + gn(vWorldP.xz * 4.1) * 0.5, gn(vWorldP.zx * 1.5 + 9.0) + gn(vWorldP.zx * 4.1) * 0.5) - 0.75;
        vec4 gm = texture2D(uMap, (vWorldP.xz - uO + jit * 1.1) / uSize + 0.5); float far1 = 1.0 - smoothstep(25.0, 90.0, length(vViewPosition));
        vec3 gc = gm.rgb * (1.0 + (gn(vWorldP.xz * 1.7) - 0.5) * 0.16 * far1 + (gn(vWorldP.xz * 6.0) - 0.5) * 0.14 * far1);
        // Guijarros en los caminos y la plaza
        float dirt = 1.0 - smoothstep(0.05, 0.35, gm.a); vec2 pb = vWorldP.xz * 2.6, pc = floor(pb); vec2 po = vec2(gh(pc), gh(pc + 7.0)) * 0.6 + 0.2; float pr = length((fract(pb) - po) * vec2(1.0, 1.35)); float pk = step(0.62, gh(pc + 3.0)) * dirt * far1; gc *= 1.0 + pk * (smoothstep(0.19, 0.15, pr) * 0.16 - smoothstep(0.26, 0.19, pr) * 0.10 * step(0.19, pr));
        // Paredes de roca en las pendientes, con vetas horizontales y musgo arriba
        float sl = 1.0 - vWorldN.y; float bed = gn(vec2(vWorldP.y * 1.1 + gn(vWorldP.xz * 0.35) * 2.6, (vWorldP.x + vWorldP.z) * 0.12));
        vec3 rk = mix(uRkA, uRkB, smoothstep(0.35, 0.62, bed)); rk = mix(rk, gm.rgb * 0.75, 0.22 + 0.2 * gn(vWorldP.xz * 0.5));
        float rock = smoothstep(0.26, 0.36, sl + (gn(vWorldP.xz * 0.9 + vWorldP.y) - 0.5) * 0.14); gc = mix(gc, rk, rock);
        // Volcán: coladas negras por la falda con grietas al rojo y, dentro, el resplandor que sube del lago.
        if (uV > 2.5) {
          // Puerto: caliza blanca por hiladas y, bajo el agua, la red de luz que baila sobre la arena.
          float yb = vWorldP.y + gn(vWorldP.xz * 0.07) * 2.6, s1 = gn(vec2(yb * 0.5, 3.0)), s2 = gn(vec2(yb * 2.3, 9.0)); vec3 st = mix(uRkA, uRkB, smoothstep(0.30, 0.58, s1)); st = mix(st, vec3(0.42, 0.34, 0.24), smoothstep(0.34, 0.24, s2) * 0.55); st = mix(st, vec3(0.95, 0.91, 0.80), smoothstep(0.62, 0.72, s2) * 0.6); st *= 0.86 + 0.28 * gn(vec2((vWorldP.x + vWorldP.z) * 0.24, yb * 0.35)); st = mix(st, mix(vec3(0.42, 0.44, 0.36), st, 0.22) * vec3(0.72, 0.84, 0.74), smoothstep(1.2, -0.7, vWorldP.y)); gc = mix(gc, st, rock);
          float wd = smoothstep(-0.3, -1.6, vWorldP.y); if (wd > 0.0) { vec2 cp = vWorldP.xz * 0.42; cp += vec2(gn(cp * 0.7 + uT * 0.06), gn(cp * 0.7 + 5.0 - uT * 0.05)) * 1.4; float c1 = abs(gn(cp * 1.5 + vec2(uT * 0.12, uT * 0.05)) - 0.5), c2 = abs(gn(cp * 1.7 - vec2(uT * 0.09, uT * 0.11) + 7.0) - 0.5), c3 = smoothstep(0.06, 0.0, c1) + smoothstep(0.06, 0.0, c2); gc *= 1.0 + wd * (c3 * 0.34 - 0.07) * smoothstep(-16.0, -2.0, vWorldP.y) * far1; }
        } else if (uV > 1.5) {
          // Páramo: estratos de arenisca en las paredes y ondas de viento en la arena.
          float yb = vWorldP.y + gn(vWorldP.xz * 0.06) * 3.4, s1 = gn(vec2(yb * 0.42, 1.0)), s2 = gn(vec2(yb * 1.9, 7.0)), s3 = gn(vec2((vWorldP.x + vWorldP.z) * 0.22, yb * 0.3)); vec3 st = mix(uRkA, uRkB, smoothstep(0.34, 0.6, s1)); st = mix(st, vec3(0.74, 0.50, 0.29), smoothstep(0.60, 0.70, s2) * 0.75); st = mix(st, vec3(0.20, 0.072, 0.045), smoothstep(0.34, 0.24, s2) * 0.6); st *= 0.82 + 0.34 * s3; gc = mix(gc, st, rock);
          float sand1 = smoothstep(0.66, 0.78, gm.r) * smoothstep(0.62, 0.40, gm.b) * (1.0 - rock) * far1; float rp = sin((vWorldP.x * 0.62 + vWorldP.z * 0.95 + gn(vWorldP.xz * 0.22) * 3.2) * 4.6); gc *= 1.0 + sand1 * rp * 0.075;
        } else if (uV > 0.5) { vec2 dv = vWorldP.xz - vec2(0.0, -478.0); float vr = length(dv), va = atan(dv.x, dv.y) + (gn(vec2(vr * 0.05, 7.0)) - 0.5) * 0.35; float out1 = smoothstep(84.0, 92.0, vr) * smoothstep(158.0, 132.0, vr) * smoothstep(14.0, 22.0, vWorldP.y);
          float fl = smoothstep(0.50, 0.60, gn(vec2(va * 4.2 + 3.0, vr * 0.012)) * 0.75 + gn(vec2(va * 11.0, vr * 0.05)) * 0.25) * out1; gc = mix(gc, vec3(0.030, 0.022, 0.026) * (0.7 + 0.9 * gn(vWorldP.xz * 0.9)), fl * 0.88);
          float vn = smoothstep(0.055, 0.0, abs(gn(vec2(va * 30.0 + gn(vec2(vr * 0.16, 3.0)) * 1.6, vr * 0.028)) - 0.5)) + smoothstep(0.03, 0.0, abs(gn(vec2(va * 44.0, vr * 0.07 + 9.0)) - 0.5)) * 0.5; vGlow = fl * vn * smoothstep(0.35, 0.6, gn(vWorldP.xz * 0.11 + 5.0)) * 0.9;
          float in1 = smoothstep(84.0, 76.0, vr), up = smoothstep(30.0, 0.0, vWorldP.y - 5.0); vGlow += in1 * up * up * (0.10 + 0.10 * rock); }
        gRock = rock; diffuseColor.rgb = gc;`)
        // En la roca la luz pasa de un tono a otro sin escalón: en caras tan grandes el corte dibujaba triángulos.
        .replace('#include <gradientmap_pars_fragment>', `uniform sampler2D gradientMap;
        vec3 getGradientIrradiance(vec3 n, vec3 l){ float d = dot(n, l); return vec3(mix(texture2D(gradientMap, vec2(d * 0.5 + 0.5, 0.0)).r, mix(0.549, 1.0, smoothstep(-0.35, 0.65, d)), gRock)); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * vec3(1.0, 0.23, 0.035);');
    } });
    const cells = R.size / CELL, N = cells / SECTOR, c = CELL, Q = SECTOR + 1;
    // Índices compartidos por los tres niveles; la falda tapa las juntas.
    for (const st of [1, 2, 4]) {
      const idx: number[] = []; for (let z = 0; z < SECTOR; z += st) for (let x = 0; x < SECTOR; x += st) { const a = z * Q + x, b = a + st, e = a + st * Q, f = e + st; idx.push(a, e, b, b, e, f); }
      for (let k = 0; k < SECTOR; k += st) for (let side = 0; side < 4; side++) {
        const at = (q: number) => (side === 0 ? q : side === 1 ? SECTOR * Q + q : side === 2 ? q * Q : q * Q + SECTOR), sk = (q: number) => Q * Q + side * Q + q, a = at(k), b = at(k + st), e = sk(k), f = sk(k + st);
        if (side === 0 || side === 3) idx.push(a, b, e, b, f, e); else idx.push(a, e, b, b, e, f);
      }
      this.index.push(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    }
    for (let sz = 0; sz < N; sz++) for (let sx = 0; sx < N; sx++) {
      const p = new Float32Array((Q * Q + 4 * Q) * 3), nr = new Float32Array(p.length), V = new THREE.Vector3(), ht = (x: number, z: number) => x < 0 || z < 0 || x > cells || z > cells ? l.height(x * c + X0, z * c + Z0) : R.node(x, z);
      const tall = (k: number) => (k === 0 || k === cells ? 34 : 2.5), put = (k: number, gx: number, gz: number, drop: number) => { p.set([gx * c + X0, ht(gx, gz) - drop, gz * c + Z0], k * 3); V.set(ht(gx - 1, gz) - ht(gx + 1, gz), 2 * c, ht(gx, gz - 1) - ht(gx, gz + 1)).normalize(); nr.set([V.x, V.y, V.z], k * 3); };
      for (let z = 0; z < Q; z++) for (let x = 0; x < Q; x++) put(z * Q + x, sx * SECTOR + x, sz * SECTOR + z, 0);
      for (let q = 0; q < Q; q++) { const X = sx * SECTOR, Z = sz * SECTOR, b = Q * Q; put(b + q, X + q, Z, tall(Z)); put(b + Q + q, X + q, Z + SECTOR, tall(Z + SECTOR)); put(b + 2 * Q + q, X, Z + q, tall(X)); put(b + 3 * Q + q, X + SECTOR, Z + q, tall(X + SECTOR)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setIndex(this.index[0]); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 10; this.group.add(m); const s = SECTOR * c; this.sectors.push({ m, x: (sx + 0.5) * s + X0, z: (sz + 0.5) * s + Z0, lod: 0 }); yield;
    }
  }

  /** Matas repetidas alrededor del jugador: el sombreador las coloca y las apoya en el terreno. */
  private tufts(flower: boolean, n: number): [THREE.Mesh, THREE.InstancedBufferGeometry] {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    if (!flower) for (let b = 0; b < 5; b++) { // cinco hojas por mata: x = ancho, y = altura, z = identificador
      const k = pos.length / 3; pos.push(-1, 0, b, 1, 0, b, 0, 1, b); for (let q = 0; q < 3; q++) nor.push(0, 1, 0); idx.push(k, k + 1, k + 2);
    } else { pos.push(-0.12, 0, 0, 0.12, 0, 0, 0, 1, 0); idx.push(0, 1, 2); for (let q = 0; q < 6; q++) { const k = pos.length / 3, a = q / 6 * 6.283; pos.push(0, 1, 9); for (const da of [-0.5, 0.5]) pos.push(Math.sin(a + da), 1, 10 + Math.cos(a + da)); idx.push(k, k + 1, k + 2); } for (let q = 0; q < pos.length / 3; q++) nor.push(0, 1, 0); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const o = new Float32Array(n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('io', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const mat = toon({ rim: 0, side: THREE.DoubleSide, key: flower ? 'flor' : 'hierba', patch: (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 io; varying vec3 vG; uniform sampler2D uMap, uH; uniform float uSize, uN, uT, uR; uniform vec3 uC, uP; uniform vec2 uO;
        float hgt(vec2 p){ return texture2D(uH, (((p - uO) / uSize + 0.5) * (uN - 1.0) + 0.5) / uN).r; }`)
        .replace('#include <begin_vertex>', `
        float R2 = uR * 2.0; vec2 w = uC.xz + mod(io.xy * R2 - uC.xz, R2) - uR; vec4 gm = texture2D(uMap, (w - uO) / uSize + 0.5); vec2 bd = step(abs(w - uO), vec2(uSize * 0.5));
        float ds = distance(w, uC.xz), y0 = hgt(w); float e = 0.6; vec2 sl = vec2(hgt(w + vec2(e, 0.0)) - y0, hgt(w + vec2(0.0, e)) - y0) / e;
        float keep = bd.x * bd.y * step(io.z * 0.92 + 0.06, gm.a) * (1.0 - smoothstep(uR * 0.72, uR, ds)) * (1.0 - smoothstep(0.75, 1.0, length(sl)));
        // Pegada a la cámara no crece: taparía la vista.
        keep *= smoothstep(0.9, 3.4, distance(vec3(w.x, y0 + 0.3, w.y), cameraPosition));
        float wind = sin(w.x * 0.35 + w.y * 0.22 + uT * 1.7) * 0.5 + sin(w.x * 1.3 - w.y * 0.9 + uT * 3.1) * 0.25;
        ${flower ? `keep *= step(0.55, gm.a) * step(0.45, fract(sin(dot(floor(w / 7.0), vec2(12.9, 78.2))) * 437.5)); float H = (0.34 + io.w * 0.3) * keep, hd = step(8.5, position.z); vec2 pt = hd * vec2(position.x, position.z > 9.5 ? position.z - 10.0 : 0.0) * 0.085 * keep;
        vec3 transformed = vec3(w.x + position.x * (1.0 - hd) * 0.12 + pt.x, y0 + position.y * H + hd * (0.03 - abs(pt.x) * 0.2), w.y + pt.y); transformed.xz += vec2(0.8, 0.5) * wind * 0.10 * position.y;
        float q = fract(io.w * 7.3 + floor(w.x / 9.0) * 0.37); vec3 pc = q < 0.3 ? vec3(1.0, 0.97, 0.92) : q < 0.55 ? vec3(1.0, 0.78, 0.22) : q < 0.8 ? vec3(0.93, 0.45, 0.62) : vec3(0.58, 0.5, 0.95); vG = mix(gm.rgb * 0.8, position.z > 9.5 ? pc : vec3(1.0, 0.85, 0.35), hd);`
        : `float b = position.z, a = io.w * 40.0 + b * 1.256 + io.z * 9.0, H = (0.24 + 0.38 * fract(io.w * 17.0 + b * 0.37)) * (0.75 + 0.5 * gm.a) * keep, W = 0.032 + 0.02 * fract(io.z * 31.0 + b * 0.2);
        vec2 dir = vec2(cos(a), sin(a)), root = dir * 0.13 * fract(io.z * 13.0 + b * 0.61); vec2 lean = vec2(-dir.y, dir.x) * 0.25 + vec2(0.8, 0.5) * wind * 0.42;
        vec2 away = w - uP.xz; float push = (1.0 - smoothstep(0.35, 1.15, length(away))) * step(abs(y0 - uP.y), 1.2); lean += normalize(away + 0.001) * push * 1.5;
        vec3 transformed = vec3(w.x + root.x + dir.x * position.x * W * keep, y0 - 0.03 + position.y * H * (1.0 - push * 0.55), w.y + root.y + dir.y * position.x * W * keep); transformed.xz += lean * position.y * H;
        vG = gm.rgb * mix(vec3(0.8, 0.86, 0.82), vec3(1.22, 1.2, 0.98) + 0.12 * wind, position.y);`}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'diffuseColor.rgb = vG;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    } });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; return [m, g];
  }

  /** Lo propio de esta tierra en la gráfica: relieve y pintura. */ get textures(): THREE.Texture[] { return [this.height, this.U.uMap.value as THREE.Texture | null].filter((t): t is THREE.Texture => !!t); }
  quality(q: string): void {
    this.level = q; if (!this.grassGeo) return;
    const k = q === 'alta' ? 1 : q === 'media' ? 0.55 : 0.2; this.grassGeo.instanceCount = Math.floor(9600 * k); this.flowerGeo.instanceCount = Math.floor(960 * k); this.U.uR.value = q === 'alta' ? 23 : q === 'media' ? 20 : 15;
  }
  update(t: number, cam: THREE.Vector3, player: THREE.Vector3, dir?: THREE.Vector3): void {
    const R = this.region, by = Math.max(Math.abs(player.x - R.cx), Math.abs(player.z - R.cz)); if (this.grass) this.grass.visible = this.flowers.visible = by < R.size / 2 + 32;
    this.U.uT.value = t; this.U.uP.value.copy(player); this.U.uC.value.copy(player).lerp(cam, 0.35);
    // El corro de hierba se adelanta hacia donde se mira: detrás de la cámara no hace falta.
    if (dir) { const R2 = this.U.uR.value * 0.56; this.U.uC.value.x += dir.x * R2; this.U.uC.value.z += dir.z * R2; }
    for (const s of this.sectors) { const d = Math.max(Math.abs(s.x - cam.x), Math.abs(s.z - cam.z)), lod = d < 60 ? 0 : d < 120 ? 1 : 2; if (lod !== s.lod) { s.lod = lod; s.m.geometry.setIndex(this.index[lod]); } }
  }
}

/** Láminas de agua: color por profundidad, espuma en la orilla y reflejos de dibujo. */
export function waterMesh(l: Level, r: Region, height: THREE.Texture): { group: THREE.Group; mat: THREE.ShaderMaterial } {
  const group = new THREE.Group(), mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: noiseTexture() }, t: { value: 0 }, uH: { value: height }, uSize: { value: r.size }, uN: { value: r.size / CELL + 1 }, uO: { value: new THREE.Vector2(r.cx, r.cz) }, glow: { value: 0 }, night: { value: 0 }, bog: { value: r.id === 'pantano' ? 1 : 0 }, marsh: { value: r.id === 'claro' || r.id === 'pantano' ? 1 : 0 }, sea: { value: r.id === 'paramo' || r.id === 'puerto' ? 1 : 0 }, edge: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) }, gloom: seaU.gloom, party: seaU.night },
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); w = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>
      varying vec3 w; uniform float t, uSize, uN, glow, night, marsh, bog, sea, gloom, party; uniform vec4 edge; uniform sampler2D uH; uniform vec2 uO;
      ${noiseGLSL('n')} ${OPEN_SEA}
      void main(){
        float gy = texture2D(uH, (((w.xz - uO) / uSize + 0.5) * (uN - 1.0) + 0.5) / uN).r, dp = w.y - gy; if (dp < -0.05) discard;
        vec3 v = normalize(cameraPosition - w); float fr = pow(1.0 - max(v.y, 0.0), 3.0);
        vec3 c = mix(vec3(0.42, 0.80, 0.78), vec3(0.10, 0.42, 0.56), smoothstep(0.1, 2.2, dp)); if (sea > 0.5) { c = mix(vec3(0.46, 0.88, 0.82), vec3(0.07, 0.52, 0.64), smoothstep(0.1, 3.4, dp)); c = mix(c, vec3(0.03, 0.27, 0.46), smoothstep(3.0, 12.0, dp)); c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.74, 0.96, 0.90), gloom * 0.66); } c = mix(c, mix(vec3(0.72, 0.90, 0.96), vec3(0.66, 0.76, 0.76), gloom * sea), fr * 0.55);
        vec2 p = w.xz * vec2(0.55, 0.9); float r = n(p + vec2(t * 0.35, t * 0.12)) * 0.6 + n(p * 2.3 - vec2(t * 0.5, 0.0)) * 0.4; float nr = 1.0 - sea * smoothstep(14.0, 75.0, distance(cameraPosition, w)), s = smoothstep(0.012, 0.0, abs(r - 0.52)) * (1.0 - 0.45 * sea) * nr; c += s * 0.34;
        c += vec3(1.0) * smoothstep(0.80, 0.83, n(w.xz * 3.1 + vec2(t * 0.9, -t * 0.4)) * n(w.xz * 1.3 - t * 0.3) + 0.12 - 0.05 * sea) * 0.7 * nr;
        float f = n(w.xz * 2.2 + t * 0.25) * 0.22, k = smoothstep(0.30, 0.24, dp + f * 0.6 - 0.05) + smoothstep(0.035, 0.0, abs(dp - 0.55 - f - sin(t * 0.8 + w.x * 0.2) * 0.12)) * 0.6; c = mix(c, vec3(0.97, 1.0, 1.0), clamp(k, 0.0, 1.0) * 0.85);
        // Entre el Claro y el Pantano, la noche clara se enturbia poco a poco: la misma cuenta a los dos lados
        float B = mix(bog, smoothstep(690.0, 748.0, w.z + (n(w.xz * 0.12) - 0.5) * 34.0), marsh), dusk = mix(night, 1.0 - B, marsh); vec3 c0 = c;
        if (B > 0.01) {
          // Agua de ciénaga: turbia, con lentejas y los aros de la lluvia.
          vec3 d = mix(vec3(0.42, 0.45, 0.26), vec3(0.17, 0.24, 0.16), smoothstep(0.05, 1.4, dp)); d = mix(d, vec3(0.30, 0.38, 0.33), fr * 0.6); float al = n(w.xz * 0.16 + 3.0) * 0.6 + n(w.xz * 0.5) * 0.4, pad = smoothstep(0.60, 0.64, al + n(w.xz * 4.0) * 0.1 - smoothstep(0.0, 0.5, 0.35 - dp) * 0.2); d = mix(d, mix(vec3(0.42, 0.56, 0.20), vec3(0.62, 0.72, 0.30), n(w.xz * 6.0)), pad * 0.82);
          vec2 g0 = w.xz * 0.9; for (int i = 0; i < 2; i++) { vec2 g = g0 + float(i) * 17.3, gi = floor(g); float h = fract(sin(dot(gi, vec2(127.1, 311.7))) * 43758.5), q = fract(t * (0.7 + h * 0.5) + h * 11.0), rr = length(fract(g) - 0.5 - (vec2(fract(h * 17.0), fract(h * 53.0)) - 0.5) * 0.5); d += vec3(0.34, 0.38, 0.34) * smoothstep(0.035, 0.0, abs(rr - q * 0.34)) * (1.0 - q) * (1.0 - pad * 0.7); }
          d += s * vec3(0.05, 0.06, 0.04); c = mix(d, vec3(0.50, 0.52, 0.36), clamp(k, 0.0, 1.0) * 0.22); c = mix(c0, c, B); k *= mix(1.0, 0.3, B);
        }
        if (dusk > 0.01) {
          // De noche el agua es un espejo oscuro: guarda las estrellas y la luna.
          vec3 d = mix(vec3(0.10, 0.20, 0.42), vec3(0.05, 0.09, 0.27), smoothstep(0.1, 2.2, dp)); d = mix(d, vec3(0.42, 0.50, 0.86), fr * 0.62); vec2 g = w.xz * 0.62 + vec2(n(p * 1.4 + t * 0.2), n(p * 1.4 + 9.0 - t * 0.2)) * 0.5, gi = floor(g), gf = fract(g) - 0.5; float h = fract(sin(dot(gi, vec2(127.1, 311.7))) * 43758.5); d += vec3(0.8, 0.95, 1.0) * smoothstep(0.13, 0.0, length(gf - (vec2(fract(h * 17.0), fract(h * 53.0)) - 0.5) * 0.7)) * step(0.55, h) * (0.55 + 0.45 * sin(t * 1.6 + h * 60.0));
          vec3 rv = reflect(-v, normalize(vec3((r - 0.5) * 0.22, 1.0, (n(p * 1.9 + 3.0) - 0.5) * 0.22))); d += vec3(0.85, 0.92, 1.0) * pow(max(dot(rv, normalize(vec3(0.30, 0.42, 0.86))), 0.0), 60.0) * 1.1; d += s * vec3(0.10, 0.16, 0.26) + vec3(0.45, 0.8, 0.9) * clamp(k, 0.0, 1.0) * 0.4; c = mix(c, d, dusk);
        }
        if (sea * party > 0.01) c = mix(c, c * vec3(0.15, 0.22, 0.46) + vec3(0.40, 0.48, 0.84) * fr * 0.34 + s * vec3(0.10, 0.14, 0.24), party);
        c += glow * vec3(0.12, 0.42, 0.5) * (0.6 + 0.4 * r);
        // Mar abierto: hacia el borde de la tierra le deja el sitio al mar de fuera (moor-buildings).
        float open = sea * openSea(w.xz); vec2 e2 = min(edge.xy - w.xz, w.xz + edge.zw); open = max(open, sea * smoothstep(34.0, 6.0, min(e2.x, e2.y)));
        gl_FragColor = vec4(c, (1.0 - open) * clamp(0.30 + B * 0.22 + smoothstep(0.0, mix(4.5, 9.0, sea), dp) * mix(0.34, 0.30, sea) + s * 0.16 + k * 0.45 + fr * 0.34, 0.0, 0.92));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  // Las playas del este llevan agua de mar, que se funde con el océano al llegar al borde de la tierra
  const salt = l.hazards.some((z) => z.sea && l.region(z.x, z.z) === r) ? mat.clone() : null; if (salt) { salt.uniforms.uNoise = mat.uniforms.uNoise; salt.uniforms.uH = mat.uniforms.uH; salt.uniforms.t = mat.uniforms.t; salt.uniforms.sea.value = 1; salt.uniforms.bog.value = 0; salt.uniforms.marsh.value = 0; salt.uniforms.gloom = { value: 0 }; salt.uniforms.party = { value: 0 }; const H = r.size / 2, on = (x: number, z: number) => l.hazards.some((q) => q.sea && Math.abs(q.x - (r.cx + x * (H - 30))) < 1 && Math.abs(q.z - (r.cz + z * (H - 30))) < 1); salt.uniforms.edge.value.set(on(1, 0) ? r.cx + H : 1e6, on(0, 1) ? r.cz + H : 1e6, on(-1, 0) ? H - r.cx : 1e6, on(0, -1) ? H - r.cz : 1e6); }
  for (const z of l.hazards) if (z.kind === 'water' && l.region(z.x, z.z) === r) { const m = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.d).rotateX(-Math.PI / 2), z.sea ? salt! : mat); m.position.set(z.x, z.y, z.z); m.renderOrder = 1; group.add(m); }
  return { group, mat };
}
