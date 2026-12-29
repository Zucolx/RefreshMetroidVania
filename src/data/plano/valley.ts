// Valle del castillo: pueblo abandonado, catacumbas, acueducto roto, barranco,
// fortaleza orca y, al fondo, el castillo del vampiro. Al norte de Brisaclara.
import { clamp, lerp, smooth } from '../../core/math.ts';
import { disc, rect, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../../sim/level.ts';
import { APPROACH, castle, hill, KEEP } from './castle.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, roomy, segDist, shore, SIZE, SMALL, SMALL_HALF, type P2, type Parts, type Shore } from '../terrain.ts';

const CX = 384;
/** Al oeste, acantilado; por los otros tres lados sigue el campo. */
export const COAST: Shore = { sides: 'o', cliff: 0.8, dx: 96, dz: 0, cx: CX, cz: 0 };
/** Verja de los carruajes, a la espalda del castillo. */
export const COACH: P2 = [566, 82];
export const VP = {
  pass: [200, -108], village: [318, -42], crypt: [334, -118], field: [290, 84], tower: [236, 126], fort: [500, -34], castle: [KEEP.x, KEEP.z], pond: [352, 146], pit: [352, 98], hill: [252, 2], stones: [498, -124], grove: [474, 126], shrine: [240, -14],
} satisfies Record<string, P2>;
const [AX, AZ] = VP.village, [KX, KZ] = VP.crypt, [FX, FZ] = VP.field, [TX, TZ] = VP.tower, [OX, OZ] = VP.fort, [DX, DZ] = VP.castle, [PX, PZ] = VP.pond, [SX, SZ] = VP.pit, [HX, HZ] = VP.hill, [MX, MZ] = VP.stones, [GX, GZ] = VP.grove, [EX, EZ] = VP.shrine;
/** Eje del barranco (corre de este a oeste) y sus niveles. */
export const gorge = (z: number) => 422 + 9 * Math.sin(z * 0.028) + 4 * Math.sin(z * 0.07);
const FLOOR = -6.65, STREAM = -7.15, POND = 4.6, DECK = 25;
const RAMPS: [P2, P2, number, number][] = [[[394, 34], [420, 84], 9, FLOOR], [[428, 130], [468, 92], FLOOR, 17.5], [[499, 39.5], [531, 78], 18, KEEP.y - 0.35]];
export const ROADS: P2[][] = [
  [[142, -108], [180, -108], [206, -107], [232, -102], [262, -84], [290, -62], [AX, AZ], [346, -34], [376, -28], [400, -26]], [[424, -26], [446, -28], [470, -33], [490, -34]],
  [[AX, AZ], [327, -66], [334, -84]], [[376, -28], [384, 0], [392, 26], [394, 34]], [[420, 84], [428, 106], [428, 130]], [[468, 92], [476, 56], [476, 16], [468, -14], [470, -33]],
  [[AX, AZ], [306, -14], [298, 30], [FX, 66]], [[FX, 66], [268, 100], [246, 118]], APPROACH, [[550, 82], COACH, [626, 82]], [[298, 30], [322, 60], [340, 84]],
];
const pathDist = distTo(ROADS);

/** Relieve del valle, también un poco más allá de su borde (para la región vecina). */
export const valleyTerrain = (x: number, z: number): number => own(x, z);
function own(x: number, z: number): number {
  const base = 9 + 9 * smooth(clamp((x - 434) / 40, 0, 1));
  let h = base + (fbm(x / 50 + 3, z / 50) - 0.5) * 13 + (noise(x / 9, z / 9) - 0.5) * 0.9;
  h = lerp(h, base, smooth(clamp(1.3 - pathDist(x, z) / 13, 0, 1)) * 0.88);
  h = hill(x, z, h, (a, b, w, d, q) => rect(x, z, a, b, w, d, q));
  h = lerp(h, 9, disc(x, z, AX, AZ, 34, 14)); h = lerp(h, 10.5, disc(x, z, KX, KZ, 24, 12)); h = lerp(h, 8, disc(x, z, FX, FZ, 27, 16));
  h = lerp(h, DECK, disc(x, z, HX, HZ, 8, 27)); h = lerp(h, 17, disc(x, z, TX, TZ, 9, 22));
  h = lerp(h, 21, disc(x, z, OX, OZ, 34, 14));
  h = lerp(h, 22, disc(x, z, MX, MZ, 14, 14)); h = lerp(h, 17, disc(x, z, GX, GZ, 9, 10));
  h = lerp(h, 5.6, disc(x, z, PX, PZ, 18, 9)); h = lerp(h, 0.6, disc(x, z, PX, PZ, 11, 4)); h = lerp(h, 5.8, disc(x, z, PX, PZ, 2.4, 2));
  for (const [a, b, y] of [[456, -18, 15.6]]) h = lerp(h, y, disc(x, z, a, b, 3, 5));
  // Barranco con un arroyo de un palmo
  const off = Math.abs(x - gorge(z)), deep = clamp((172 - Math.abs(z)) / 6, 0, 1);
  h = lerp(h, FLOOR + (noise(x / 5, z / 5) - 0.5) * 0.5 - 1.1 * smooth(clamp((3.2 - off) / 1.6, 0, 1)), smooth(clamp((12.5 - off) / 3.2, 0, 1)) * deep);
  // Paso de carruajes hacia el teatro, tajado en la roca al norte del castillo
  if (x > 552) h = lerp(h, KEEP.y - 0.35, smooth(clamp((6.4 - Math.abs(z - 82)) / 1.8, 0, 1)) * clamp((x - 552) / 6, 0, 1));
  for (const [a, b, y0, y1] of RAMPS) { const s = segDist(x, z, a, b); if (s.d < 6) h = lerp(h, lerp(y0, y1, s.t), smooth(clamp((4.9 - s.d) / 1.9, 0, 1))); }
  // Catacumbas: sala hundida bajo el cementerio y su escalera
  h = lerp(h, 1.5, rect(x, z, KX, KZ - 0.5, 31, 23, 1.5)); const st = segDist(x, z, [KX, KZ + 34], [KX, KZ + 9]); if (st.d < 5) h = lerp(h, lerp(10.4, 1.5, st.t), smooth(clamp((3.6 - st.d) / 1.4, 0, 1)));
  // Sima bajo suelo agrietado
  h = lerp(h, 9, disc(x, z, SX, SZ, 11, 5)); h = lerp(h, 0, disc(x, z, SX, SZ, 5.8, 0.9));
  return shore(COAST, x, z, h);
}
const water = (x: number, z: number) => Math.hypot(x - PX, z - PZ) < 19 ? POND : Math.abs(x - gorge(z)) < 14 ? STREAM : -99;

export const VALLEY = {
  water: [{ kind: 'water', x: PX, z: PZ, w: 36, d: 36, y: POND }, { kind: 'water', x: 422, z: 0, w: 60, d: 350, y: STREAM }] as Hazard[],
  zones: [
    { name: 'Catacumbas', x: KX, z: KZ, r: 19, below: 8 }, { name: 'Acueducto roto', x: 330, z: 2, r: 80, y: 20 }, { name: 'Fondo del barranco', x: 422, z: 90, r: 60, below: 2 }, { name: 'Barranco del eco', x: 422, z: -40, r: 60, below: 2 },
    { name: 'Camino del valle', x: 224, z: -104, r: 28 }, { name: 'Cementerio viejo', x: KX, z: KZ, r: 26 }, { name: 'Valdecuervo', x: AX, z: AZ, r: 40 }, { name: 'Trigal de los lobos', x: FX, z: FZ, r: 34 }, { name: 'Torre del vigía', x: TX, z: TZ, r: 24 },
    { name: 'Fortaleza orca', x: OX, z: OZ, r: 40 }, { name: 'Castillo del vampiro', x: DX, z: DZ, r: 40 }, { name: 'Charca de los juncos', x: PX, z: PZ, r: 24 },
    { name: 'Menhires del eco', x: MX, z: MZ, r: 24 }, { name: 'Pinar de la luz', x: GX, z: GZ, r: 20 }, { name: 'Ermita del cerro', x: EX, z: EZ, r: 14 },
  ] as Zone[],
};

export function valleyRegion(o: Parts): Region {
  const { node, height, grid } = bakeHeights(CX, 0, own);
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), path = smooth(clamp((2.6 + (n - 0.5) * 1.8 - pathDist(x, z)) / 1.1, 0, 1)), stone = Math.max(disc(x, z, AX, AZ, 9 + n * 2, 1.5), rect(x, z, KX, KZ - 0.5, 31, 23, 1.5), rect(x, z, DX, DZ - 6, 56, 50, 3));
    const bare = Math.max(disc(x, z, OX, OZ, 30, 4) * (0.72 + n * 0.3), smooth(clamp((13 - Math.abs(x - gorge(z))) / 2, 0, 1)) * 0.8 * smooth(clamp((176 - Math.abs(z)) / 8, 0, 1)), disc(x, z, SX, SZ, 7.5, 1.2), disc(x, z, KX, KZ, 18, 6) * 0.5), wheat = disc(x, z, FX, FZ, 25 + (noise(x / 11, z / 11) - 0.5) * 12, 4) * (1 - path);
    return { path: Math.max(path, bare * 0.8 * (1 - stone)), stone, forest: wheat, grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (1 - wheat * 0.75) * (0.62 + n * 0.55), 0, 1) };
  };
  const { local, wall, build, prop, post, pillar, chest, ring, bounce, table, npc, foe, vault, tower } = placer(height, o), { solids, props, trees, arenas } = o;

  // ================= Valdecuervo, el pueblo vacío =================
  /** Casa en ruinas: medio tejado hundido y un altillo de madera al que se puede subir. */
  const ruin = (x: number, z: number, yaw: number, color: string) => {
    const b = build('ruinhouse', x, z, yaw, { color }); wall(b, 0, -1, -3.1, 8, 5.2, 0.4); wall(b, -3.8, -1, 0, 0.4, 5.2, 6.2); wall(b, 3.8, -1, -1.2, 0.4, 3.6, 3.8); wall(b, -2.6, -1, 3.1, 2.8, 5.2, 0.4); wall(b, 2.7, -1, 3.1, 2.6, 2.6, 0.4); wall(b, -1.9, 3, 0, 4, 0.25, 6.4); return b;
  };
  ruin(294, -48, 1.9, '#cdb79a'); const loft = ruin(338, -62, -0.7, '#bfae9c'); ruin(300, -22, 2.6, '#c8a98a'); ruin(342, -20, -2.2, '#b9a690'); ruin(326, -14, 3.0, '#c9b8a4'); ruin(272, -52, 1.1, '#c2ab8c');
  { const p = local(loft, -1.9, 3.25, -1); props.push({ kind: 'chest', id: 'altillo', ...p, yaw: -0.7, coins: 40 }); post(p.x, p.y, p.z, 0.55, 0.8); }
  build('well', AX, AZ); post(AX, height(AX, AZ), AZ, 1.3, 1, false); build('cart', 330, -36, 0.6); wall(o.buildings[o.buildings.length - 1], 0, 0, 0, 2.6, 1.2, 1.4); build('cart', 268, -88, 2.2); wall(o.buildings[o.buildings.length - 1], 0, 0, 0, 2.6, 1.2, 1.4);
  const bell = build('belfry', 304, -78, 0.5); wall(bell, 0, -1, 0, 5.2, 13.4, 5.2); wall(bell, 0, 12.2, 0, 5.8, 0.4, 5.8); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) wall(bell, a * 2.3, 12.6, c * 2.3, 0.7, 3.6, 0.7); wall(bell, 0, 16.2, 0, 6, 0.4, 6); wall(bell, 0, -1, -8, 5.2, 4.4, 0.5); for (const s of [-1, 1]) wall(bell, s * 2.5, -1, -5.4, 0.5, 4.4, 5);
  props.push({ kind: 'townbell', id: 'valdecuervo', ...local(bell, 0, 15.6, 0), yaw: 0.5 });
  for (const [x, z] of [[310, -50], [327, -34], [322, -74], [284, -78], [352, -34]] as P2[]) { build('lamp', x, z); post(x, height(x, z) - 0.1, z, 0.14, 3.4); }
  for (const [x, z, y, len] of [[282, -56, 1.2, 8], [350, -46, 0.2, 9], [306, 12, 1.5, 8], [274, 66, 0.3, 10], [312, 70, 1.7, 10], [274, 104, 2.3, 9]] as const) wall(build('fence', x, z, y, { len }), 0, -0.4, 0, len, 1.5, 0.2);
  npc('elvira', 'Elvira, la campanera', 'elvira', 312, -66, -2.5);

  // ================= Cementerio y catacumbas =================
  const crypt = build('crypt', KX, KZ, 0, { y: 1.5 }); { const Y = crypt.y, S = (x: number, y: number, z: number, w: number, h: number, d: number) => solids.push({ x: KX + x, y: Y + y + h / 2, z: KZ + z, w, h, d, kind: 'stone' });
    S(0, 7.9, -0.6, 32, 1.1, 24.6); S(0, -0.5, -12, 32, 8.5, 0.8); for (const s of [-1, 1]) { S(s * 15.4, -0.5, -0.5, 0.8, 8.5, 24); S(s * 9.6, -0.5, 11, 12.6, 8.5, 0.8); } S(0, 5, 11, 7, 3, 0.8);
    for (const x of [-8, 0]) for (const z of [-6, 4]) S(x, -0.5, z, 1.4, 8.5, 1.4);
    // Cámara del fondo, tras un velo de ánimas
    S(7, -0.5, -7.6, 0.8, 8.5, 9.4); S(7, -0.5, 5.4, 0.8, 8.5, 11.4); S(7, 3.4, -1.6, 0.8, 4.6, 2.8); props.push({ kind: 'veil', id: 'cripta', x: KX + 7, y: Y, z: KZ - 1.6, yaw: Math.PI / 2, r: 1.4, h: 3.4 });
    props.push({ kind: 'chest', id: 'cripta', x: KX + 12, y: Y, z: KZ - 6, yaw: -1.57, gives: 'heart', coins: 60 }); post(KX + 12, Y, KZ - 6, 0.55, 0.8); props.push({ kind: 'score', id: 'valle', x: KX + 11.5, y: Y, z: KZ + 5 }); props.push({ kind: 'ingredient', id: 'raiz', x: KX - 11, y: Y, z: KZ - 8 }); }
  for (const [x, z, y] of [[-10, -5, 0.1], [-5, -8, -0.1], [2, -6, 0.2], [8, -8, 0], [-9, 3, 0.1], [6, 1, -0.2], [11, 5, 0.1], [-13, 18, 0.3], [12, 19, -0.2], [17, 10, 0], [-20, 6, 0.2]] as const) { const Y = Math.abs(x) < 15 && z < 11 && z > -12 ? 10.5 : height(KX + x, KZ + z); build('grave', KX + x, KZ + z, y, { y: Y }); solids.push({ x: KX + x, y: Y + 0.6, z: KZ + z, w: 1.1, h: 1.2, d: 0.3, yaw: y, kind: 'stone' }); }

  // ================= Acueducto roto =================
  for (const [x0, x1, y] of [[254, 297, DECK], [303, 349, DECK], [356, 381, DECK - 1.4], [391, 408, DECK - 0.6]] as const) {
    build('aqueduct', (x0 + x1) / 2, HZ, 0, { y, w: x1 - x0 }); solids.push({ x: (x0 + x1) / 2, y: y - 0.7, z: HZ, w: x1 - x0, h: 1.4, d: 3.6, kind: 'stone' });
    for (let x = x0 + 3; x < x1; x += 13) { const g = height(x, HZ); if (y - g > 3) solids.push({ x, y: (g - 2 + y - 1.4) / 2, z: HZ, w: 2.6, h: y - 1.4 - g + 2, d: 3, kind: 'stone' }); }
  }
  { const g = height(386, HZ); pillar(386, DECK - 1.2, HZ, 1.7, DECK - g + 3, 'rock'); }
  props.push({ kind: 'ingredient', id: 'musgo', x: 403, y: DECK - 0.6, z: HZ }); props.push({ kind: 'chest', id: 'acueducto', x: 376, y: DECK - 1.4, z: HZ - 0.7, yaw: 0, coins: 50 }); post(376, DECK - 1.4, HZ - 0.7, 0.55, 0.8);

  // ================= Barranco =================
  const br = build('brokenbridge', 411, -26, Math.PI / 2, { y: height(398, -26), len: 26 }); for (const s of [-1, 1]) wall(br, 0, -0.45, s * 11.2, 4, 0.5, 6.4);
  props.push({ kind: 'wind', id: 'barranco', x: gorge(HZ) - 5, y: FLOOR, z: HZ + 3, r: 2.7, h: 34 }); props.push({ kind: 'wind', id: 'eco', x: gorge(-60) + 6, y: FLOOR, z: -60, r: 2.6, h: 27 });
  ring('puente', 412, 18, -26); ring('barranco1', 420, 31, -4); ring('barranco2', 434, 31, -12);
  chest('eco', gorge(-128), -128, 0, { gives: 'mana', coins: 30 }); pillar(gorge(-96), 1, -96, 3, 9, 'rock'); pillar(gorge(-108) + 4, -3, -108, 2.4, 5, 'rock'); props.push({ kind: 'heart', id: 'aguja', x: gorge(-96), y: 1, z: -96 }); bounce('barranco', gorge(-86) - 3, -86, 34);

  // ================= Fortaleza orca =================
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * Math.PI * 2, x = OX + Math.sin(a) * 31, z = OZ + Math.cos(a) * 31; if (x < OX - 27 && Math.abs(z - OZ) < 6) continue; wall(build('palisade', x, z, a, { len: 8.4 }), 0, -1.5, 0, 8.4, 7.4, 0.7); }
  for (const [x, z] of [[474, -47], [474, -21], [522, -58]] as P2[]) { const b = build('watchtower', x, z, 0.4); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = local(b, a * 1.4, 0, c * 1.4); post(p.x, p.y, p.z, 0.2, 5.4); } wall(b, 0, 5.3, 0, 3.8, 0.4, 3.8); }
  for (const [x, z, y] of [[494, -12, 2.8], [516, -14, 3.6], [488, -56, 0.4], [506, -58, -0.1]] as const) { const b = build('tent', x, z, y); wall(b, 0, 0, 0, 3.4, 2.4, 3.8); }
  build('bonfire', 488, -34); post(488, height(488, -34), -34, 0.9, 0.7); for (const z of [-41, -26]) { build('totem', 465, z, -1.57); post(465, height(465, z), z, 0.5, 4.5); }
  arenas.push({ id: 'cuartel', name: 'El Cuartel orco', x: 510, y: 21, z: -36, r: 13.5, waves: [
    [{ type: 'orc', x: 7, z: 4 }, { type: 'wolf', x: 8, z: -4 }, { type: 'wolf', x: 4, z: -8 }],
    [{ type: 'orc', x: 8, z: 3 }, { type: 'orc', x: 7, z: -5 }, { type: 'blackFairy', x: 0, z: 8 }, { type: 'wolf', x: 0, z: -9 }],
    [{ type: 'orc', x: 8, z: 0, elite: true }, { type: 'wolf', x: 3, z: 8 }, { type: 'wolf', x: 3, z: -8 }],
  ] });
  props.push({ kind: 'relic', id: 'campana', x: 510, y: 21, z: -36, needs: 'arena:cuartel' }); chest('cuartel', 519, -36, -1.57, { gives: 'heart', coins: 80, lock: 'arena:cuartel' });
  tower('valle', 376, 28, 3.0, 15, { gives: 'heart', coins: 60 }); vault('duelista', 382, -130, 0.6, 'thornlock', { gives: 'mana', coins: 50 }); vault('celda', 526, -24, -2.2, 'rust', { coins: 90 }); vault('grieta', 268, 84, 0.4, 'crack', { gives: 'mana', coins: 40 }); vault('relojero', 304, 46, -0.6, 'volt', { gives: 'heart', coins: 40 });

  // ================= Castillo =================
  castle(o, height);
  // Verja de los carruajes: de aquí sale la avenida del teatro
  { const [x, z] = COACH, y = KEEP.y - 0.35, b = build('coachgate', x, z, Math.PI / 2, { y }); for (const s of [-1, 1]) wall(b, s * 6.6, -1, 0, 3, 11, 3); wall(b, 0, 8, 0, 14, 2, 3); props.push({ kind: 'stagedoor', id: 'cochera', x, y, z, yaw: Math.PI / 2, r: 5.2, h: 8 }); }

  // ================= Trigal, torre, charca y sima =================
  build('scarecrow', 284, 80, 0.4); post(284, height(284, 80), 80, 0.2, 2.4); for (const [x, z] of [[302, 92], [276, 92], [300, 72], [288, 100]] as P2[]) { build('hay', x, z, x); post(x, height(x, z), z, 1.1, 1.5, false); }
  chest('trigal', 292, 88, 2.4, { gives: 'heart', lock: 'camp:v1' });
  const ty = height(TX, TZ), tw = build('watchruin', TX, TZ, 0.6, { h: 22 }); void tw; post(TX, ty - 2, TZ, 4.2, 24, false); ring('vigia1', TX + 8.5, ty + 8, TZ - 5); ring('vigia2', TX + 2, ty + 16, TZ - 9.5); ring('vigia3', TX - 7, ty + 25, TZ - 4); props.push({ kind: 'gem', id: 'vigia', x: TX, y: ty + 22, z: TZ });
  props.push({ kind: 'mana', id: 'juncos', x: PX, y: height(PX, PZ), z: PZ }); pillar(PX - 7.4, POND + 0.15, PZ - 5.4, 1.3, 0.35, 'lily'); pillar(PX - 4, POND + 0.15, PZ - 2.6, 1.25, 0.35, 'lily');
  props.push({ kind: 'slab', id: 'sima', x: SX, y: 9.08, z: SZ, r: 7.6, h: 1 }); bounce('sima', SX + 3.4, SZ - 2.6, 42); chest('sima', SX - 3, SZ + 1.5, 1.2, { gives: 'heart', coins: 60 }); prop('gem', 'sima', SX + 0.5, SZ + 3);

  // Menhires del eco (tres campanas), pinar de la luz perdida y ermita del cerro
  build('ruins', MX, MZ, 1.2); for (let i = 0; i < 7; i++) { const a = 1.2 + (i / 7) * Math.PI * 2; post(MX + Math.sin(a) * 11, height(MX + Math.sin(a) * 11, MZ + Math.cos(a) * 11), MZ + Math.cos(a) * 11, 0.75, 3 + (i % 3) * 1.6); }
  for (const [i, a, h] of [[0, 0.4, 2], [1, 2.4, 4.4], [2, 4.6, 3.2]] as const) props.push({ kind: 'bell', id: 'menhir' + i, group: 'menhires', x: MX + Math.sin(a) * 8.6, y: height(MX, MZ) + h, z: MZ + Math.cos(a) * 8.6 }); chest('menhires', MX, MZ, 0.8, { gives: 'heart', lock: 'bell:menhires' });
  { const path = ([[478, 48], [472, 66], [478, 86], [484, 104], [GX - 2, GZ - 3]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w3', ...path[0], path }); chest('pinar', GX, GZ, 2.8, { gives: 'heart', lock: 'wisp:w3' }); }
  { const y = height(EX, EZ); build('vault', EX, EZ, 1.7); const b = o.buildings[o.buildings.length - 1], D = 2.5; wall(b, 0, -1, -D, 5.6, 4.6, 0.6); for (const s of [-1, 1]) { wall(b, s * D, -1, 0, 0.6, 4.6, 5); wall(b, s * 1.9, -1, D, 1.8, 4.6, 0.6); } wall(b, 0, 2.6, D, 2.2, 1, 0.6); wall(b, 0, 3.6, 0, 6.2, 0.5, 6.2); const c = local(b, 0, 0, -0.9); props.push({ kind: 'chest', id: 'ermita', x: c.x, y: height(c.x, c.z) + 0.02, z: c.z, yaw: 1.7, gives: 'heart' }); post(c.x, y, c.z, 0.55, 0.8); }
  build('tent', 243, 56, 0.9); wall(o.buildings[o.buildings.length - 1], 0, 0, 0, 3.4, 2.4, 3.8); chest('desertor', 247, 53, 1.4, { coins: 45 });
  chest('manada', 466, -92, 0.6, { coins: 70, lock: 'camp:v2' });

  // --- Mesas ---
  table('Camino del valle', 238, -106, 0.4); table('Valdecuervo', 321, -52, 2.4); table('Acueducto', 326, HZ, 1.6, DECK); table('Fondo del barranco', 433, 104, 4.4); table('Ante la fortaleza', 456, -18, 1.2); table('Puertas del castillo', 519, 81, 2.6);

  // --- Enemigos ---
  foe('wolf', 252, -96); foe('wolf', 262, -74); foe('blackFairy', 306, -36, { unless: 'campana_puesta' }); foe('blackFairy', 336, -48, { unless: 'campana_puesta' }); foe('wolf', 344, -40); foe('orc', 356, -26);
  foe('wolf', FX - 8, FZ + 4, { camp: 'v1' }); foe('wolf', FX + 8, FZ + 8, { camp: 'v1' }); foe('wolf', FX + 2, FZ - 8, { camp: 'v1' }); foe('wolf', FX - 4, FZ + 14, { camp: 'v1' });
  foe('blackFairy', KX - 6, KZ - 1, { y: 3.4 }); foe('blackFairy', KX + 3, KZ - 8, { y: 3.4 }); foe('wolf', KX - 11, KZ + 5, { y: 1.6 }); foe('patroller', KX - 18, KZ + 16); foe('patroller', KX + 16, KZ + 18);
  foe('wolf', 460, -96, { camp: 'v2' }); foe('wolf', 472, -98, { camp: 'v2' }); foe('orc', 464, -86, { camp: 'v2' }); foe('blackFairy', MX + 4, MZ + 3); foe('patroller', 486, -112); foe('patroller', 252, -28);
  foe('orc', 446, -40); foe('wolf', 450, -30); foe('orc', 478, -40); foe('orc', 480, -28); foe('wolf', 496, -22); foe('orc', 492, -48);
  foe('orc', gorge(50) + 2, 50); foe('wolf', gorge(20), 20); foe('blackFairy', gorge(-80), -80); foe('patroller', gorge(140), 140); foe('shooter', 392, 60); foe('shooter', 370, 40); foe('patroller', 340, 60); foe('patroller', 324, 120); foe('orc', 508, 50); foe('blackFairy', 498, 70); foe('wolf', 484, 60); foe('orc', 250, 60); foe('patroller', 246, 100); foe('wolf', 226, -40); foe('patroller', 240, -30);

  // --- Árboles ---
  const clear: [number, number, number][] = [[AX, AZ, 36], [KX, KZ, 30], [FX, FZ, 32], [TX, TZ, 13], [OX, OZ, 38], [DX, DZ, 46], [PX, PZ, 16], [SX, SZ, 12], [304, -78, 12], [MX, MZ, 17], [GX, GZ, 7], [EX, EZ, 8]];
  for (const p of o.props) if (p.x > CX - HALF) clear.push([p.x, p.z, 5]); for (const s of o.spawns) if (s.x > CX - HALF) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (t.x > CX - HALF) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (b.x > CX - HALF) clear.push([b.x, b.z, b.type === 'aqueduct' ? 3 : 6]);
  const step = 5.8; for (let i = -9; i < SMALL / step + 9; i++) for (let j = -9; j < SMALL / step + 9; j++) {
    const x = CX - SMALL_HALF + (i + 0.15 + 0.7 * hash(i + 11, j + 503)) * step, z = -SMALL_HALF + (j + 0.15 + 0.7 * hash(i + 317, j + 9)) * step, e = Math.max(Math.abs(x - CX), Math.abs(z)); if (e > HALF - 3) continue;
    const r = hash(i + 940, j + 71), grove = smooth(clamp((noise(x / 24 + 31, z / 24) - 0.42) * 2.6, 0, 1)); if (r > 0.05 + 0.42 * grove) continue;
    if (pathDist(x, z) < 7 || !roomy(trees, x, z) || Math.abs(x - gorge(z)) < 16 || Math.abs(z - HZ) < 6 && x > 250 && x < 412 || RAMPS.some(([a, b]) => segDist(x, z, a, b).d < 7) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (y < 1.4 || sl > 0.75) continue;
    const q = hash(i + 37, j + 47), kind: TreeKind = x > 440 ? (q < 0.5 ? 'bare' : q < 0.8 ? 'pine' : 'autumn') : q < 0.62 ? 'autumn' : q < 0.82 ? 'cypress' : 'bare';
    trees.push({ x, y: y - 0.1, z, s: 0.92 + hash(i + 5, j + 88) * 0.62, yaw: q * 40, kind });
  }
  for (const [x, z] of [[KX - 8, KZ + 20], [KX + 9, KZ + 21], [KX - 22, KZ - 8], [KX + 24, KZ - 4], [KX - 19, KZ - 17], [308, -58], [334, -28]] as P2[]) trees.push({ x, y: height(x, z) - 0.1, z, s: 1.1, yaw: x, kind: x < 312 || x === 334 ? 'bare' : 'cypress' });
  trees.push({ x: PX + 11, y: height(PX + 11, PZ + 4) - 0.1, z: PZ + 4, s: 1.7, yaw: 1, kind: 'autumn' });
  for (const t of trees) if (t.x > CX - HALF) post(t.x, t.y - 0.5, t.z, 0.38 * t.s, 7, true, 'bark');
  return { id: 'valle', name: 'Valle del castillo', cx: CX, cz: 0, size: SIZE, grid, node, height, paint, water };
}
