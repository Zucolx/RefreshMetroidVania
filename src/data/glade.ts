// Claro de las hadas: un claro nocturno donde no llega la mirada del Ojo. Al este
// del Bosque mágico. Pueblo de setas al pie del Árbol del Rocío, lago, setas
// gigantes, jardín de cristal y tres faroles que se quedaron sin luz.
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import { disc, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { TEXTS } from './story.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, SIZE, type P2, type Parts } from './terrain.ts';

const CZ = 384;
export const GP = {
  pass: [-20, 204], village: [2, 318], tree: [34, 384], lake: [-104, 332], shroom: [114, 266], moth: [98, 480], mirador: [-6, 530], garden: [-114, 474], meadow: [-36, 452], thorn: [176, 404], duel: [138, 404], pit: [-68, 532], swamp: [-44, 564], web: [128, 334],
} satisfies Record<string, P2>;
const [VX, VZ] = GP.village, [TX, TZ] = GP.tree, [LX, LZ] = GP.lake, [SX, SZ] = GP.shroom, [MX, MZ] = GP.moth, [WX, WZ] = GP.mirador, [GX, GZ] = GP.garden, [EX, EZ] = GP.meadow, [NX, NZ] = GP.thorn, [DX, DZ] = GP.duel, [PX, PZ] = GP.pit, [QX, QZ] = GP.swamp, [BX, BZ] = GP.web;
export const LAKE = 6.2;
/** Los tres faroles: dónde están, y cuánto se oscurece su alrededor mientras duermen. */
export const LANTERNS: Record<string, { name: string; at: P2; r: number }> = { lago: { name: 'el lago', at: GP.lake, r: 62 }, setario: { name: 'el Setario', at: GP.shroom, r: 54 }, luna: { name: 'el Mirador de la luna', at: GP.mirador, r: 58 } };

/** Flores de luna: alumbran el camino y alimentan las semillas. */
export const LAMPS: P2[] = [[-7, 300], [11, 300], [-9, 334], [9, 338], [-16, 246], [-25, 227], [-6, 270], [-34, 331], [-62, 333], [40, 292], [72, 277], [58, 353], [-10, 372], [-27, 410], [107, 404], [95, 437], [-128, 290], [-94, 281], [-62, 300], [92, 246], [84, 497], [56, 508], [30, 521], [-26, 503], [-66, 470], [130, 392]];
export const ROADS: P2[][] = [
  [[-20, 182], [-20, 208], [-12, 240], [0, 274], [VX, 304]], [[VX, 332], [-4, 356], [-16, 392], [-32, 428], [EX, EZ], [-32, 492], [-42, 530], [-44, 562]],
  [[-8, 322], [-34, 326], [-60, 336]], [[10, 304], [46, 284], [84, 268], [100, 262]], [[8, 336], [32, 350], [62, 348], [94, 366], [118, 396], [DX, DZ], [NX, NZ]],
  [[94, 366], [102, 410], [100, 456]], [[EX, EZ], [-72, 464], [-94, 470]], [[-32, 492], [-20, 508], [-9, 522]], [[-42, 530], [-56, 532]], [[88, 490], [58, 504], [27, 518], [3, 527]], [[118, 396], [126, 362], [BX, BZ]],
];
const pathDist = distTo(ROADS);
/** Carreras: vueltas cerradas que recorren las hadas perdidas. */
const loop = (cx: number, cz: number, rx: number, rz: number, n = 14, a0 = 0): P2[] => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [cx + Math.sin(a) * rx, cz + Math.cos(a) * rz]; });
export const RACES: { id: string; name: string; color: string; path: P2[] }[] = [
  { id: 'brisa', name: 'Brisa', color: '#8fe8ff', path: loop(LX, LZ, 49, 49, 16, 1.5) }, { id: 'petalo', name: 'Pétalo', color: '#ff9ad8', path: loop(EX - 2, EZ, 33, 35, 14, 0.2) },
  { id: 'chispa', name: 'Chispa', color: '#ffd76a', path: [[62, 350], [84, 358], [104, 378], [116, 400], [110, 424], [94, 440], [74, 440], [60, 426], [56, 404], [56, 376]] },
];

/** Terreno del Claro; el Pantano lo usa para coincidir en el borde. */
export const gladeTerrain = (x: number, z: number): number => own(x, z);
function own(x: number, z: number): number {
  const base = 9 + 1.5 * smooth(clamp((x - 60) / 60, 0, 1));
  let h = base + (fbm(x / 52 + 11, z / 52 + 5) - 0.5) * 10 + (noise(x / 9, z / 9) - 0.5) * 0.7;
  h = lerp(h, base, smooth(clamp(1.3 - pathDist(x, z) / 13, 0, 1)) * 0.9);
  const e = Math.max(Math.abs(x), Math.abs(z - CZ)) + (noise(x / 18, z / 18) - 0.5) * 12, pass = Math.max(z < 250 ? clamp((13 - Math.abs(x + 20)) / 7, 0, 1) : 0, x > 130 ? clamp((13 - Math.abs(z - NZ)) / 7, 0, 1) : 0, z > 520 ? clamp((13 - Math.abs(x - QX)) / 7, 0, 1) : 0);
  h += ridge(x, z - CZ, e) * (1 - smooth(pass));
  h = lerp(h, 9, disc(x, z, VX, VZ, 33, 14)); h = lerp(h, 9.6, disc(x, z, TX, TZ, 15, 14)); h = lerp(h, 9, disc(x, z, EX, EZ, 38, 12));
  // Lago con dos islotes
  h = lerp(h, 7.6, disc(x, z, LX, LZ, 47, 10)); h = lerp(h, 2.2, disc(x, z, LX, LZ, 33, 7)); h = lerp(h, 7.3, disc(x, z, LX, LZ, 6, 4));
  h = lerp(h, 10, disc(x, z, SX, SZ, 24, 12)); h = lerp(h, 11, disc(x, z, DX, DZ, 15, 9)); h = lerp(h, 10.5, disc(x, z, BX, BZ, 14, 9));
  // Hondonada de la Crisálida, jardín de cristal y mirador
  h = lerp(h, 10, disc(x, z, MX, MZ, 26, 8)); h = lerp(h, 4.5, disc(x, z, MX, MZ, 18.5, 8)); h = lerp(h, 6, disc(x, z, GX, GZ, 18, 12));
  h = lerp(h, 20, disc(x, z, WX, WZ, 9, 26));
  // Poza bajo suelo agrietado
  h = lerp(h, 9, disc(x, z, PX, PZ, 12, 6)); h = lerp(h, 0, disc(x, z, PX, PZ, 5.8, 0.9));
  return h;
}
const water = (x: number, z: number) => (Math.hypot(x - LX, z - LZ) < 44 ? LAKE : -99);

export const GLADE = {
  water: [{ kind: 'water', x: LX, z: LZ, w: 84, d: 84, y: LAKE }] as Hazard[],
  zones: [
    { name: 'Corona del Rocío', x: TX, z: TZ, r: 16, y: 30 }, { name: 'La Crisálida', x: MX, z: MZ, r: 22 }, { name: 'Senda del claro', x: -20, z: 208, r: 24 }, { name: 'Claro de las hadas', x: VX, z: VZ, r: 36 }, { name: 'Árbol del Rocío', x: TX, z: TZ, r: 22 },
    { name: 'Lago de las estrellas', x: LX, z: LZ, r: 50 }, { name: 'El Setario', x: SX, z: SZ, r: 30 }, { name: 'Mirador de la luna', x: WX, z: WZ, r: 22 }, { name: 'Jardín de cristal', x: GX, z: GZ, r: 28 }, { name: 'Pradera de las luces', x: EX, z: EZ, r: 38 },
    { name: 'Sendero de las zarzas', x: 152, z: NZ, r: 32 }, { name: 'Poza de la luna', x: PX, z: PZ, r: 18 }, { name: 'Bosquecillo de seda', x: BX, z: BZ, r: 22 }, { name: 'Linde del pantano', x: QX, z: 556, r: 20 },
  ] as Zone[],
};

export function gladeRegion(o: Parts, home: { terrain(x: number, z: number): number; paint(x: number, z: number): Paint }): Region {
  // En el borde manda el terreno del bosque: las dos mallas coinciden.
  const edge = (z: number) => smooth(clamp((z - (CZ - HALF)) / 22, 0, 1));
  const { node, height } = bakeHeights(0, CZ, (x, z) => { const w = edge(z); return w < 1 ? lerp(home.terrain(x, z), own(x, z), w) : own(x, z); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), path = smooth(clamp((2.6 + (n - 0.5) * 1.8 - pathDist(x, z)) / 1.1, 0, 1)), stone = Math.max(disc(x, z, VX, VZ, 11.5 + n * 1.5, 1.4), disc(x, z, DX, DZ, 11, 1.5), disc(x, z, WX, WZ, 6.5 + n, 1.5));
    const bare = Math.max(disc(x, z, MX, MZ, 19, 4), disc(x, z, PX, PZ, 7.5, 1.2), disc(x, z, GX, GZ, 15, 6) * 0.55, disc(x, z, SX, SZ, 14, 8) * 0.4, disc(x, z, -44, 564, 7.6, 1.4)), glow = smooth(clamp((noise(x / 17 + 40, z / 17) - 0.5) * 4, 0, 1));
    return { path: Math.max(path, bare * 0.75 * (1 - stone)), stone, forest: glow * (1 - path), grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (0.66 + n * 0.5), 0, 1) };
  };
  const { local, wall, build, prop, post, pillar, chest, ring, bounce, table, npc, foe, vault, tower } = placer(height, o), { props, trees, arenas } = o;
  const isl = height(LX, LZ), face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

  // --- Pueblo ---
  const house = (x: number, z: number, s: number, color: string) => { const b = build('mushhouse', x, z, face(x, z, VX, VZ), { s, color }); post(x, b.y - 1, z, 2.75 * s, 5.4 * s, false); post(x, b.y + 4.1 * s, z, 4.5 * s, 1.7 * s, false); };
  house(-20, 301, 1.05, '#d65a7a'); house(-25, 330, 0.9, '#6f7ce0'); house(-14, 349, 0.82, '#e0a04a'); house(24, 297, 0.95, '#a86ad0'); house(46, 318, 0.85, '#4fb0a0');
  const inn = build('tavern', 23, 322, -Math.PI / 2, { sign: 'EL ROCÍO', color: '#cbb8dc', roof: '#3f7f72' }); wall(inn, 0, -1, 0, 13, 7.6, 8.4); wall(inn, 0, 6.4, 0, 14.4, 1.6, 7); wall(inn, 0, 8, 0, 14.4, 1.6, 3.4); for (const s of [-1, 1]) o.posts.push({ ...local(inn, s * 6, 1.6, 9.6), r: 0.18, h: 3.4, kind: 'wood', thin: true });
  build('lightfount', VX, VZ); post(VX, 9, VZ, 2.7, 0.9, false); post(VX, 9, VZ, 0.6, 4); prop('fount', 'claro', VX, VZ);
  prop('magicDoor', 'puerta-claro', 17.6, 313.6, { yaw: -Math.PI / 2 }); const counter = build('counter', 15, 331, -Math.PI / 2 - 0.25); wall(counter, 0, 0, 0, 2.6, 1.05, 0.8); prop('shop', 'tienda-claro', 13.7, 330.7, { name: 'Tienda', r: 2.4 });
  for (const [x, z] of LAMPS) { build('bloomlamp', x, z, x); post(x, height(x, z), z, 0.14, 3); }
  // Árbol del Rocío: setas de repisa en espiral y corona
  build('dewtree', TX, TZ, 0, { y: 9.6 }); post(TX, 7, TZ, 4.7, 44, false); const top = 43;
  for (let i = 0; i < 11; i++) { const a = 2.5 + i * 0.83; pillar(TX + Math.sin(a) * 7.4, 9.6 + 2.85 * (i + 1), TZ + Math.cos(a) * 7.4, 2.4, 0.6, 'shelf'); }
  for (let i = 0; i < 4; i++) { const a = 2.5 + 11 * 0.83 + i * 1.05; pillar(TX + Math.sin(a) * 8, top - (i % 2) * 0.1, TZ + Math.cos(a) * 8, 4.5, 1.1, 'moss'); }
  const crown = (k: number, r = 8) => { const a = 2.5 + (11 * 0.83) + k * 1.05; return { x: TX + Math.sin(a) * r, z: TZ + Math.cos(a) * r }; }, c1 = crown(2.9, 9), c2 = crown(1.6, 8.4);
  props.push({ kind: 'chest', id: 'corona', x: c1.x, y: top, z: c1.z, yaw: face(c1.x, c1.z, TX, TZ), gives: 'heart' }); post(c1.x, top, c1.z, 0.55, 0.8); table('Corona del Rocío', c2.x, c2.z, 1, top);

  // --- Lago de las estrellas ---
  prop('lantern', 'lago', LX, LZ); post(LX, isl, LZ, 0.5, 2.2); { const p: P2 = [-146, 276]; prop('seed', 'lago', ...p, { v: 14 }); }
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, a = 1.36 + Math.sin(i * 1.4) * 0.09, d = 33.5 - t * 25; pillar(LX + Math.sin(a) * d, LAKE + 0.14, LZ + Math.cos(a) * d, 1.45, 0.35, 'lily'); }
  pillar(-125, LAKE + 2.4, 310, 2.6, 8, 'rock'); props.push({ kind: 'heart', id: 'penasco', x: -125, y: LAKE + 2.4, z: 310 }); ring('lago1', -112, 16, 300); chest('barca', -139, 356, 1.9, { gives: 'mana' }); build('boat', -146, 350, 0.9); post(-146, height(-146, 350), 350, 1.2, 0.8);

  // --- El Setario: setas gigantes que se suben a saltos ---
  const cap = (x: number, z: number, h: number, r: number, color: string) => { const y = height(x, z); build('bigshroom', x, z, x, { h, s: r, color }); post(x, y - 1, z, r * 0.24 + 0.2, h + 0.4, true, 'shelf'); post(x, y + h - 0.8, z, r, 0.8, false, 'shelf'); return y + h; };
  const a1 = cap(111, 262, 9, 4.2, '#d65a7a'), b1 = cap(121, 271, 18.5, 3.8, '#6f7ce0'), c3 = cap(111, 278, 28, 4.8, '#e0a04a'), d1 = cap(120, 256, 14, 3.3, '#a86ad0'); cap(94, 272, 4.6, 3, '#4fb0a0'); cap(98, 283, 8, 2.6, '#d65a7a'); cap(131, 285, 6.5, 3.2, '#e0a04a'); cap(134, 264, 10.5, 2.8, '#4fb0a0'); cap(88, 254, 7, 2.4, '#6f7ce0');
  bounce('setario1', 104.5, 257.5, 36); bounce('setario2', 113.6, 264.4, 37, a1); bounce('setario3', 119.6, 273.2, 37, b1);
  props.push({ kind: 'lantern', id: 'setario', x: 111, y: c3, z: 278 }); post(111, c3, 278, 0.5, 2.2); prop('seed', 'setario', 78, 236, { v: 18 }); props.push({ kind: 'chest', id: 'setario', x: 120, y: d1, z: 256, yaw: -2.4, gives: 'mana' }); post(120, d1, 256, 0.55, 0.8);

  // --- La Crisálida y el Mirador ---
  build('chrysalis', MX, MZ); arenas.push({ id: 'crisalida', name: 'La Crisálida', x: MX, y: 4.5, z: MZ, r: 16, waves: [
    [{ type: 'moth', x: -6, z: 4 }, { type: 'moth', x: 6, z: 4 }, { type: 'moth', x: 0, z: 8 }], [{ type: 'moth', x: -7, z: 0 }, { type: 'moth', x: 7, z: 0 }, { type: 'blackFairy', x: 0, z: 7 }, { type: 'spiderling', x: -4, z: 6 }, { type: 'spiderling', x: 4, z: 6 }], [{ type: 'moth', x: 0, z: 6, elite: true }],
  ] });
  prop('seed', 'luna', MX, MZ, { v: 13, needs: 'arena:crisalida' }); chest('crisalida', MX + 9, MZ + 8, -2.4, { gives: 'heart', coins: 60, lock: 'arena:crisalida' });
  build('moonarch', WX, WZ, 0.3); for (const s of [-1, 1]) post(WX + Math.cos(0.3) * s * 3.3, 19, WZ - Math.sin(0.3) * s * 3.3, 0.7, 6); prop('lantern', 'luna', WX, WZ); post(WX, height(WX, WZ), WZ, 0.5, 2.2); prop('score', 'claro', WX - 6, WZ + 4);

  // --- Jardín de cristal: tres campanas de vidrio y una caseta con velo ---
  for (const [x, z, s] of [[-126, 484, 1.5], [-101, 487, 1.15], [-128, 466, 1.2], [-104, 460, 0.9], [-117, 494, 1.05]] as const) { build('crystals', x, z, x, { s }); post(x, height(x, z), z, 1.5 * s, 3.4 * s, false); }
  for (const [i, a, h] of [[0, 0.6, 2.2], [1, 2.7, 3.6], [2, 4.9, 4.8]] as const) props.push({ kind: 'bell', id: 'vidrio' + i, group: 'vidrio', x: GX + Math.sin(a) * 9, y: 6 + h, z: GZ + Math.cos(a) * 9 }); chest('vidrio', GX, GZ, 1.2, { gives: 'heart', lock: 'bell:vidrio' });
  tower('claro', -20, 446, 2.4, 14, { gives: 'heart', coins: 60 }); vault('aguja', -136, 406, 1.7, 'thornlock', { gives: 'heart', coins: 50 }); vault('jardin', -142, 494, 1.9, 'veil', { gives: 'mana', coins: 50 }); vault('raicilla', 146, 470, -2.2, 'crack', { gives: 'heart', coins: 40 }); vault('rocio', -148, 300, 1.2, 'volt', { gives: 'mana', coins: 40 });

  // --- Poza de la luna, bosquecillo de seda, pradera ---
  props.push({ kind: 'slab', id: 'poza', x: PX, y: 9.08, z: PZ, r: 7.6, h: 1 }); bounce('poza', PX + 3.4, PZ - 2.6, 42); chest('poza', PX - 3, PZ + 1.5, 1.2, { gives: 'heart', coins: 60 }); prop('gem', 'poza', PX + 0.5, PZ + 3); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; post(PX + Math.sin(a) * 11.5, 8.4, PZ + Math.cos(a) * 11.5, 0.6, 2.4 + (i % 3) * 1.2); } build('moonstones', PX, PZ);
  chest('seda', BX + 3, BZ - 4, -1.2, { coins: 70, lock: 'camp:g2' }); vault('capullo', 150, 312, -2.3, 'rust', { gives: 'heart', coins: 50 }); chest('pradera', EX - 24, EZ - 26, 0.8, { coins: 50, lock: 'camp:g1' });
  { const path = ([[36, 412], [22, 428], [8, 446], [6, 470], [18, 488]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w4', ...path[0], path }); chest('luciernaga', 20, 491, -2.6, { gives: 'heart', lock: 'wisp:w4' }); }
  chest('tejado', 60, 236, 2.2, { coins: 45 }); prop('gem', 'arbol', TX - 11, TZ + 10); chest('orilla', -58, 384, -2, { coins: 40 });
  for (const R of RACES) { const path: V3[] = R.path.map(([x, z]) => ({ x, y: Math.max(height(x, z), water(x, z)) + 1.1, z })); props.push({ kind: 'racer', id: R.id, ...path[0], path, color: R.color, name: R.name }); }

  // --- Mesas ---
  table('Posada El Rocío', 11.5, 314.5, -1.2); table('Senda del claro', -27, 238, 0.6); table('Orilla de las estrellas', -58, 344, 0.4); table('El Setario', 92, 260, 1); table('Sendero de las zarzas', 124, 388, 2.2); table('Ante la Crisálida', 92, 450, 0.7); table('Jardín de cristal', -82, 459, 1.4); table('Mirador de la luna', WX + 6, WZ - 3, 2);

  // --- Salidas que aún no se abren ---
  prop('thorndoor', 'bosque', NX, NZ, { yaw: -Math.PI / 2, r: 12, h: 12 }); prop('inspect', 'paso-zarzas', NX - 4, NZ, { text: TEXTS.passages.thorn, name: TEXTS.passageNames.thorn, r: 4.5 });
  // El puente hundido: lo saca el Artificiero con su cadena (ver story.ts)
  const mud = build('mudgate', QX, QZ, Math.PI); for (const s of [-1, 1]) wall(mud, s * 9.8, -2, -1.5, 11, 16, 2.5); props.push({ kind: 'mudbridge', id: 'pantano', x: QX, y: height(QX, QZ), z: QZ + 1.5, yaw: 0, r: 4.4, h: 9 });
  // El duelo solo empieza si lo aceptas
  build('duelring', DX, DZ); arenas.push({ id: 'duelo', name: 'Un asalto amistoso', x: DX, y: 11, z: DZ, r: 12, needs: 'duelo_si', text: 'Primero que ceda, pierde', waves: [[{ type: 'fencer', x: 5, z: 0, elite: true }]] });

  // --- Vecinos ---
  npc('reina', 'Reina de las hadas', 'reina', VX + 1, 326, Math.PI, 'fairy'); npc('lila', 'Hada Lila', 'lila', -8, 296, -2.6, 'fairy'); npc('menta', 'Hada Menta', 'menta', -14, 318, 1.6, 'fairy'); npc('esgrimista', 'Esgrimista', 'esgrimista', 150, 399, -2.2, 'fencer');

  // --- Criaturas: las polillas acuden a la luz ---
  for (const [x, z] of [[-120, 268], [-86, 288], [-70, 316], [-66, 356], [-104, 372]] as P2[]) foe('moth', x, z, { unless: 'farol:lago' }); for (const [x, z] of [[84, 246], [98, 250], [126, 262], [106, 288]] as P2[]) foe('moth', x, z, { unless: 'farol:setario' }); for (const [x, z] of [[62, 502], [34, 516], [16, 526], [-20, 534]] as P2[]) foe('moth', x, z, { unless: 'farol:luna' });
  foe('moth', EX - 26, EZ - 20, { camp: 'g1' }); foe('moth', EX - 20, EZ - 30, { camp: 'g1' }); foe('fairy', EX - 28, EZ - 28, { camp: 'g1' }); foe('spider', BX, BZ + 2, { y: 20, camp: 'g2' }); foe('spider', BX + 6, BZ - 5, { y: 20, camp: 'g2' }); foe('treant', BX - 6, BZ + 6, { camp: 'g2' });
  foe('treant', 46, 262); foe('treant', -56, 254); foe('fairy', 70, 306); foe('blackFairy', 140, 368); foe('blackFairy', 74, 470); foe('treant', 70, 402); foe('fairy', -72, 414); foe('blackFairy', -122, 446); foe('spiderling', -96, 498); foe('treant', -30, 512); foe('fairy', -58, 548); foe('patroller', -44, 284); foe('patroller', 26, 262); foe('patroller', 30, 446); foe('treant', 150, 440); foe('wolf', 128, 446); foe('wolf', 136, 452);

  // --- Árboles ---
  for (const [x, z] of [[BX - 3, BZ + 8], [BX + 9, BZ + 2], [BX - 9, BZ - 3]] as P2[]) trees.push({ x, y: height(x, z) - 0.1, z, s: 1.35, yaw: x, kind: 'tall' });
  const clear: [number, number, number][] = [[VX, VZ, 36], [TX, TZ, 26], [LX, LZ, 52], [SX, SZ, 27], [MX, MZ, 28], [WX, WZ, 15], [GX, GZ, 21], [EX, EZ, 34], [DX, DZ, 17], [PX, PZ, 15], [BX, BZ, 9]];
  for (const p of o.props) if (p.z > CZ - HALF && p.kind !== 'wisp' && p.kind !== 'racer') clear.push([p.x, p.z, 5]); for (const s of o.spawns) if (s.z > CZ - HALF) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (t.z > CZ - HALF) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (b.z > CZ - HALF) clear.push([b.x, b.z, 5]);
  const race = distTo(RACES.map((r) => [...r.path, r.path[0]])), step = 5.8;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = -HALF + (i + 0.15 + 0.7 * hash(i + 21, j + 603)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 417, j + 19)) * step, e = Math.max(Math.abs(x), Math.abs(z - CZ)); if (e > 187 || z < CZ - HALF + 6) continue;
    const edge = e > 150, r = hash(i + 740, j + 171), grove = smooth(clamp((noise(x / 25 + 71, z / 25 + 9) - 0.4) * 2.6, 0, 1)); if (r > (edge ? 0.5 : 0.06 + 0.4 * grove)) continue;
    if (pathDist(x, z) < 7 || race(x, z) < 6 || !edge && !roomy(trees, x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (edge ? 1.1 : 0.75)) continue;
    const q = hash(i + 57, j + 67), kind: TreeKind = edge && y > 14 ? 'pine' : z < 232 ? (q < 0.6 ? 'tall' : 'luna') : q < 0.5 ? 'luna' : q < 0.86 ? 'lila' : 'tall';
    trees.push({ x, y: y - 0.1, z, s: (edge ? 0.8 : 0.95) + hash(i + 15, j + 98) * 0.6, yaw: q * 40, kind });
  }
  for (const t of trees) if (t.z > CZ - HALF && Math.max(Math.abs(t.x), Math.abs(t.z - CZ)) < 180) post(t.x, t.y - 0.5, t.z, 0.4 * t.s, 7, true, 'bark');
  return { id: 'claro', name: 'Claro de las hadas', cx: 0, cz: CZ, node, height, paint, water };
}
