// Pantano: ciénaga lluviosa al este del Claro. Un mangle gigante en mitad del
// agua, pasarelas de tablas, barro que frena, un coro de ranas y los goblins.
import { clamp, lerp, smooth, type V3 } from '../core/math.ts';
import { disc, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { gladeTerrain } from './glade.ts';
import { TEXTS } from './story.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, SIZE, type P2, type Parts } from './terrain.ts';

const CZ = 768;
/** Altura del agua en toda la ciénaga: lo que baja de ahí es charca. */
export const BOG = 4.8;
export const BP = {
  pass: [-44, 590], pier: [-34, 642], mangrove: [14, 738], logs: [100, 662], vents: [-122, 706], choir: [-112, 806], caves: [-66, 886], camp: [112, 784], tower: [150, 812], pot: [88, 864], work: [30, 946], islet: [66, 716],
} satisfies Record<string, P2>;
const [EX] = BP.pass, [PX, PZ] = BP.pier, [TX, TZ] = BP.mangrove, [LX, LZ] = BP.logs, [VX, VZ] = BP.vents, [CX, CZ2] = BP.choir, [MX, MZ] = BP.caves, [GX, GZ] = BP.camp, [AX, AZ] = BP.tower, [OX, OZ] = BP.pot, [WX, WZ] = BP.work, [IX, IZ] = BP.islet;

export const ROADS: P2[][] = [
  [[-44, 578], [-44, 606], [-38, 628], [-30, 652], [-26, 672]], [[-38, 646], [-70, 662], [-100, 688], [-118, 716], [-120, 748], [-112, 776], [-104, 790]],
  [[-30, 640], [8, 634], [54, 644], [90, 662], [116, 692], [124, 730], [116, 760], [112, 776]], [[110, 796], [104, 826], [96, 846]], [[104, 826], [68, 850], [46, 892], [32, 926]], [[-98, 818], [-82, 844], [-72, 864]], [[-82, 844], [-34, 862], [8, 892], [28, 926]], [[118, 790], [136, 802]],
];
/** Pasarelas de tablas sobre el agua, de orilla a orilla. */
export const WALKS: P2[][] = [[[-26, 672], [-16, 694], [-4, 714]], [[32, 754], [54, 772], [80, 784]], [[-2, 756], [-26, 778], [-58, 798], [-78, 804]], [[34, 726], [50, 720], [60, 717]]];
export const DECK = 6.05;
const pathDist = distTo(ROADS), walkDist = distTo(WALKS);
/** Barro hondo: frena a quien va a pie. */
export const MUD: [number, number, number][] = [[-70, 690, 11], [-94, 734, 10], [44, 660, 9], [98, 716, 9], [132, 752, 11], [66, 822, 12], [-44, 836, 12], [-112, 848, 10], [6, 866, 11], [70, 900, 10], [-20, 912, 9], [140, 866, 12], [-128, 660, 9], [20, 616, 8]];
export const mudAt = (x: number, z: number): number => { let m = 0; for (const [a, b, r] of MUD) { const d = Math.hypot(x - a, z - b); if (d < r) m = Math.max(m, smooth(clamp((r - d) / 2.4, 0, 1))); } return m; };

/** Terreno propio del Pantano; el Asentamiento lo usa para coincidir en el borde. */
export function bogTerrain(x: number, z: number): number {
  let h = 6.5 + (fbm(x / 44 + 31, z / 44 + 17) - 0.5) * 8 + (noise(x / 8, z / 8) - 0.5) * 0.6; h = Math.max(h, 4.15 + noise(x / 11 + 5, z / 11) * 0.3);
  h = lerp(h, 6, smooth(clamp(1.35 - pathDist(x, z) / 12, 0, 1)) * 0.94);
  const e = Math.max(Math.abs(x), Math.abs(z - CZ)) + (noise(x / 18, z / 18) - 0.5) * 12, pass = Math.max(z < 634 ? clamp((13 - Math.abs(x - EX)) / 7, 0, 1) : 0, z > 912 ? clamp((13 - Math.abs(x - WX)) / 7, 0, 1) : 0);
  h += ridge(x, z - CZ, e) * (1 - smooth(pass));
  // Lago del mangle, con su isla, un islote y las orillas de las pasarelas
  h = lerp(h, 2.2, disc(x, z, TX, TZ, 47, 13)); h = lerp(h, 6, disc(x, z, TX, TZ, 25, 8)); h = lerp(h, 6, disc(x, z, IX, IZ, 7, 5));
  for (const w of WALKS) for (const p of [w[0], w[w.length - 1]]) h = lerp(h, 6, disc(x, z, p[0], p[1], 4, 7) * (h < 6 ? 1 : 0.8));
  h = lerp(h, 6, disc(x, z, PX, PZ, 15, 9)); h = lerp(h, 6.6, disc(x, z, LX, LZ, 13, 9)); h = lerp(h, 6, disc(x, z, VX, VZ, 14, 9)); h = lerp(h, 6.4, disc(x, z, GX, GZ, 21, 10)); h = lerp(h, 7, disc(x, z, AX, AZ, 10, 9)); h = lerp(h, 6, disc(x, z, OX, OZ, 19, 9)); h = lerp(h, 6.2, disc(x, z, MX, MZ, 21, 9)); h = lerp(h, 6, disc(x, z, WX, 950, 9, 9));
  // Charca del coro: agua que no cubre, con un estrado en medio
  h = lerp(h, 4.3, disc(x, z, CX, CZ2, 12, 5)); h = lerp(h, 5.5, disc(x, z, CX, CZ2, 3.4, 1.4));
  // Barrizales: hundidos un poco, sin llegar al agua
  const m = mudAt(x, z); return m > 0 ? lerp(h, Math.max(5.25, Math.min(h, 5.7)), m) : h;
}
const water = (x: number, z: number) => (z > 596 && z < 936 && Math.abs(x) < 176 ? BOG : -99);

export const BOGLAND = {
  water: [{ kind: 'water', x: 0, z: 766, w: 352, d: 340, y: BOG }] as Hazard[],
  zones: [
    { name: 'Estanque del Mangle', x: TX, z: TZ, r: 15, below: 12 }, { name: 'Orilla del pantano', x: EX, z: 604, r: 22 }, { name: 'Embarcadero de Juncia', x: PX, z: PZ, r: 20 }, { name: 'Abuelo Mangle', x: TX, z: TZ, r: 34 }, { name: 'Troncos de la ciénaga', x: LX, z: LZ, r: 26 },
    { name: 'Las Fumarolas', x: VX, z: VZ, r: 24 }, { name: 'Charca del coro', x: CX, z: CZ2, r: 22 }, { name: 'Cuevas de barro', x: MX, z: MZ, r: 24 }, { name: 'La Olla', x: OX, z: OZ, r: 21 }, { name: 'Atalaya goblin', x: AX, z: AZ, r: 14 }, { name: 'Campamento goblin', x: GX, z: GZ, r: 28 }, { name: 'Portón del taller', x: WX, z: 936, r: 24 },
  ] as Zone[],
};

/** Puestos del coro: ranas en corro alrededor del estrado. */
export const FROGS: P2[] = [0, 1, 2, 3].map((i) => { const a = 0.4 + i * 1.571; return [CX + Math.sin(a) * 7.6, CZ2 + Math.cos(a) * 7.6]; });
/** Tablas de la atalaya, en espiral: [x, y, z, giro]. */
export const RUNGS: [number, number, number, number][] = Array.from({ length: 7 }, (_, i) => { const a = 0.4 + i * 0.95; return [Math.sin(a) * 4.3, 2.5 + i * 2.5, Math.cos(a) * 4.3, a]; });
export const TOWER_TOP = 20.4;
/** Troncos caídos: [x0, y0, z0, x1, y1, z1, radio]. */
export const LOGS: [number, number, number, number, number, number, number][] = [[84, 7.4, 650, 104, 10.6, 656, 1.5], [106, 13.4, 660, 92, 15.6, 676, 1.35], [88, 18.4, 672, 110, 19.6, 662, 1.3]];

export function bogRegion(o: Parts): Region {
  // En el borde manda el terreno del Claro: las dos mallas coinciden.
  const edge = (z: number) => smooth(clamp((z - (CZ - HALF)) / 22, 0, 1));
  const { node, height } = bakeHeights(0, CZ, (x, z) => { const w = edge(z); return w < 1 ? lerp(gladeTerrain(x, z), bogTerrain(x, z), w) : bogTerrain(x, z); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), path = smooth(clamp((2.6 + (n - 0.5) * 1.8 - pathDist(x, z)) / 1.1, 0, 1)), mud = mudAt(x, z), stone = disc(x, z, OX, OZ, 14.5 + n, 1.6);
    const bare = Math.max(disc(x, z, GX, GZ, 13, 7) * 0.8, disc(x, z, AX, AZ, 7, 4) * 0.7, disc(x, z, MX, MZ, 16, 3), disc(x, z, VX, VZ, 9, 6) * 0.7, disc(x, z, TX, TZ, 13, 5) * 0.75, disc(x, z, TX, TZ, 4.3, 0.5), mud), wet = smooth(clamp((noise(x / 19 + 12, z / 19 + 4) - 0.45) * 4, 0, 1));
    return { path: Math.max(path, bare * 0.8 * (1 - stone)), stone, forest: wet * (1 - path), grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (0.72 + n * 0.5) * clamp((walkDist(x, z) - 2.4) / 0.5, 0, 1), 0, 1) };
  };
  const { wall, build, prop, post, pillar, chest, ring, bounce, table, npc, foe, vault, tower } = placer(height, o), { props, trees, arenas, solids } = o;
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

  // --- Entrada y embarcadero ---
  const hut = build('stilthouse', PX - 6, PZ - 2, 1.2); wall(hut, 0, -1, 0, 7.4, 6.2, 6.4); wall(hut, 0, 5.2, 0, 8.6, 1.6, 7.6); const counter = build('counter', PX - 11, PZ + 10, 1.1); wall(counter, 0, 0, 0, 2.6, 1.05, 0.8); prop('shop', 'tienda-pantano', PX - 9.6, PZ + 10.7, { name: 'Tienda', r: 2.4 });
  build('dock', -4, 688, 0.6, { y: BOG }); npc('juncia', 'Juncia, la barquera', 'juncia', PX + 3, PZ + 1.5, 0.7, 'villager'); npc('rosa', 'Slime Rosa', 'rosa', TX - 1.6, TZ - 1.2, -2.2, 'pinkslime');
  for (const [i, w] of WALKS.entries()) for (let j = 1; j < w.length; j++) {
    const [ax, az] = w[j - 1], [bx, bz] = w[j], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), x = (ax + bx) / 2, z = (az + bz) / 2; build('boardwalk', x, z, yaw, { y: DECK, len: len + 1.4, s: i + j }); solids.push({ x, y: DECK - 0.2, z, w: 4.4, h: 0.4, d: len + 1.4, yaw, kind: 'wood' });
  }

  // --- Abuelo Mangle: raíces en cúpula y el estanque dentro ---
  build('mangrove', TX, TZ, 0, { y: 6 }); for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.698; if (i === 6 || i === 2) continue; post(TX + Math.sin(a) * 12.6, 5, TZ + Math.cos(a) * 12.6, 1.5, 9, false); } post(TX, 19, TZ, 5.4, 26, false); solids.push({ x: TX, y: 19.6, z: TZ, w: 17, h: 1.6, d: 17, yaw: 0.4, kind: 'wood' });
  prop('pond', 'mangle', TX, TZ, { r: 4 }); { const p: V3[] = [[-9.5, 9.4, 13], [-13.5, 12.6, 6], [-14, 15.8, -2.5], [-10.5, 18.4, -9.5]].map(([x, y, z]) => ({ x: TX + x, y, z: TZ + z })); for (const q of p) pillar(q.x, q.y, q.z, 2.1, 0.6, 'moss'); }
  chest('mangle', TX + 6, TZ - 3, 0, { gives: 'heart' }); { const c = props[props.length - 1]; c.y = 20.4; o.posts[o.posts.length - 1].y = 20.8; } props.push({ kind: 'score', id: 'pantano', x: TX - 5, y: 20.4, z: TZ + 5 });

  // --- Troncos, islote y fumarolas ---
  for (const [ax, ay, az, bx, by, bz, r] of LOGS) { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), d = Math.hypot(L, by - ay), yaw = Math.atan2(dx, dz), pitch = -Math.atan2(by - ay, L); build('biglog', (ax + bx) / 2, (az + bz) / 2, yaw, { y: (ay + by) / 2, len: d, s: r, h: pitch }); solids.push({ x: (ax + bx) / 2, y: (ay + by) / 2 - 0.5 + 0.12, z: (az + bz) / 2, w: r * 1.5, h: 1, d, yaw, pitch, kind: 'wood' }); }
  for (const [x, z, h] of [[104, 657, 12.4], [90, 675, 17.2], [111, 661.5, 21.6]] as const) { build('stump', x, z, x, { h: h - height(x, z), s: 2.1 }); post(x, height(x, z) - 1, z, 2.1, h - height(x, z) + 1, false, 'bark'); } pillar(83, 7.6, 646, 1.9, 1.6, 'moss');
  props.push({ kind: 'piece', id: 'troncos', x: 111, y: 21.6, z: 661.5 }); chest('troncos', LX - 4, LZ - 10, 0.4, { coins: 50 });
  chest('islote', IX + 1.5, IZ - 2, -1.9, { gives: 'mana' }); prop('piece', 'islote', IX - 1, IZ + 2.4);
  for (const [i, x, z, s] of [[0, VX, VZ, 1.25], [1, VX + 9, VZ + 6, 0.8], [2, VX - 8, VZ + 8, 0.9], [3, VX + 4, VZ - 10, 0.7]] as const) { build('vent', x, z, x, { s }); if (!i) prop('wind', 'fumarola', x, z, { r: 2.2, h: 21 }); }
  const top = height(VX, VZ) + 21.5; build('umbrella', VX - 7.5, VZ, 0, { h: top - height(VX - 7.5, VZ) }); post(VX - 7.5, height(VX - 7.5, VZ) - 1, VZ, 0.9, top - height(VX - 7.5, VZ), true, 'bark'); pillar(VX - 7.5, top, VZ, 4.4, 0.9, 'shelf'); props.push({ kind: 'gem', id: 'fumarola', x: VX - 9.4, y: top, z: VZ - 1.4 }, { kind: 'heart', id: 'fumarola', x: VX - 7, y: top, z: VZ + 2 });

  // --- Coro de ranas ---
  for (const [i, [x, z]] of FROGS.entries()) { pillar(x, BOG + 0.16, z, 1.9, 0.4, 'lily'); props.push({ kind: 'croaker', id: 'r' + i, group: 'coro', x, y: BOG + 0.16, z, yaw: face(x, z, CX, CZ2), v: i }); }
  build('lectern', CX, CZ2, face(CX, CZ2, -100, 792)); prop('inspect', 'atril', CX, CZ2 + 0.9, { text: 'Un atril de junco con una partitura en blanco. Alguien ha escrito: «Primero se escucha. Después se canta. Los aplausos, al final».', name: 'Atril', r: 2.4 }); prop('piece', 'coro', CX + 1.4, CZ2 + 1.6, { needs: 'coro:pantano' }); chest('coro', CX - 11, CZ2 + 13, 2.4, { gives: 'mana', coins: 40, lock: 'coro:pantano' });

  // --- Cuevas de barro: un montículo hueco con una rendija al fondo ---
  const cave = build('mudcave', MX, MZ, 0); for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, x = Math.sin(a) * 13.4, z = Math.cos(a) * 13.4; if (i === 9 || i === 10) continue; wall(cave, x, -1, z, 5, 11, 2.4, a); } solids.push({ x: MX, y: height(MX, MZ) + 10.4, z: MZ, w: 24, h: 1.4, d: 24, yaw: 0.4, kind: 'stone' });
  for (const [x, z] of [[5, 5], [-4, 6.5], [3, -6]] as const) { build('mudpillar', MX + x, MZ + z, x); post(MX + x, height(MX + x, MZ + z) - 1, MZ + z, 0.95, 11); } prop('piece', 'cuevas', MX + 1.5, MZ + 9.2); chest('cuevas', MX - 6.5, MZ + 8, 2.5, { coins: 60, lock: 'camp:p3' }); vault('desague', MX + 7.2, MZ - 1.5, -1.3, 'crack', { gives: 'heart', coins: 40 });

  // --- Campamento, atalaya y La Olla ---
  for (const [x, z, y] of [[-11, -8, 0.8], [-13, 5, 1.7], [2, -14, 0.1], [13, -7, -0.9]] as const) { const b = build('gobhut', GX + x, GZ + z, y); post(b.x, b.y - 1, b.z, 2.6, 5, false); } build('bonfire', GX, GZ); post(GX, height(GX, GZ), GZ, 0.9, 0.8); build('totem', GX + 5, GZ + 12, 3); post(GX + 5, height(GX + 5, GZ + 12), GZ + 12, 0.5, 4);
  const tw = build('gobtower', AX, AZ, 0); for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const) post(AX + x, tw.y - 1, AZ + z, 0.32, TOWER_TOP - 0.4); solids.push({ x: AX, y: tw.y + TOWER_TOP - 0.2, z: AZ, w: 6.4, h: 0.4, d: 6.4, yaw: 0, kind: 'wood' }); for (const [x, y, z, a] of RUNGS) solids.push({ x: AX + x, y: tw.y + y - 0.12, z: AZ + z, w: 2.6, h: 0.24, d: 2.6, yaw: a, kind: 'wood' });
  props.push({ kind: 'amulet', id: 'lodo', x: AX, y: tw.y + TOWER_TOP, z: AZ }); prop('relic', 'pertiga', GX - 4, GZ + 9, { needs: 'camp:p2' }); chest('campamento', GX + 9, GZ + 3, -1.2, { gives: 'heart', coins: 50, lock: 'camp:p2' }); ring('atalaya', AX - 12, 22, AZ - 10);
  build('cauldron', OX + 11, OZ + 5, face(OX + 11, OZ + 5, OX, OZ)); post(OX + 11, height(OX, OZ) - 0.5, OZ + 5, 3.1, 4.2, false); arenas.push({ id: 'olla', name: 'La Olla', x: OX, y: height(OX, OZ), z: OZ, r: 15.4, waves: [
    [{ type: 'goblin', x: -7, z: 3 }, { type: 'goblin', x: 6, z: 6 }, { type: 'goblin', x: 0, z: 9 }], [{ type: 'goblin', x: -8, z: 0 }, { type: 'greenSlime', x: 5, z: 7 }, { type: 'greenSlime', x: -4, z: 8 }, { type: 'bug', x: 6, z: -4 }, { type: 'bug', x: -6, z: -5 }], [{ type: 'greenSlime', x: 5, z: 3, elite: true }],
  ] }); prop('piece', 'olla', OX, OZ, { needs: 'arena:olla' }); chest('olla', OX - 9, OZ + 9, 2.4, { gives: 'heart', coins: 60, lock: 'arena:olla' });

  // --- Lo demás ---
  tower('marisma', -40, 676, 0.6, 15, { gives: 'mana', coins: 60 }); vault('aguijon', 134, 630, -1.5, 'thornlock', { gives: 'mana', coins: 50 }); prop('piece', 'orilla', -20, 624); chest('orilla-cienaga', -66, 640, 1.4, { coins: 45 }); chest('raices', 146, 706, -1.6, { gives: 'heart' }); chest('barro', -18, 832, -2.6, { coins: 55, lock: 'camp:p1' }); prop('gem', 'lodazal', 142, 868); vault('cienaga', -150, 760, 1.4, 'rust', { gives: 'mana', coins: 40 }); vault('hondon', 128, 906, -2.5, 'veil', { coins: 90 }); vault('turbina', -128, 900, 1.1, 'volt', { gives: 'heart', coins: 40 });
  { const path = ([[-58, 720], [-70, 742], [-82, 764], [-70, 782], [-52, 812]] as P2[]).map(([x, z]) => ({ x, y: Math.max(height(x, z), BOG) + 1.3, z })); props.push({ kind: 'wisp', id: 'w5', ...path[0], path }); chest('fuegofatuo', -50, 815, 2.8, { gives: 'heart', lock: 'wisp:w5' }); }
  bounce('troncos', 78, 642, 30); props.push({ kind: 'mana', id: 'junco', x: -148, y: height(-148, 880), z: 880 });
  for (const [x, z, s] of [[-14, 600, 1.1], [62, 676, 1.2], [-92, 716, 1], [150, 740, 1.2], [-20, 890, 1.1]] as const) { build('roots', x, z, x, { s }); }

  chest('rincon', -142, 626, 1.1, { coins: 55 }); foe('goblin', -134, 632); foe('goblin', -146, 636);

  // --- Mesas ---
  table('Embarcadero de Juncia', PX + 7, PZ + 6, 0.4); table('Orilla del pantano', -36, 612, 2); table('Troncos de la ciénaga', LX - 14, LZ - 6, 1.2); table('Las Fumarolas', VX + 13, VZ - 5, 0.4); table('Charca del coro', -106, 783, 1); table('Linde del campamento', 120, 748, 2.2); table('Cuevas de barro', -80, 858, 1.8); table('Portón del taller', 24, 912, 2.4);

  // --- Portón del taller: cerrado, y alguien cuenta chistes detrás ---
  const gate = build('workgate', WX, WZ, Math.PI); for (const s of [-1, 1]) wall(gate, s * 9.4, -2, -1.5, 8.4, 18, 2.5); wall(gate, 0, 11, -1.5, 12, 5, 2.5); props.push({ kind: 'workdoor', id: 'taller-puerta', x: WX, y: gate.y, z: WZ + 1.4, yaw: Math.PI, r: 5.3, h: 11 }); prop('inspect', 'taller', WX, WZ - 4, { text: TEXTS.passages.work, name: TEXTS.passageNames.work, r: 5 });

  // --- Criaturas ---
  foe('goblin', 54, 640, { camp: 'p0' }); foe('goblin', 60, 648, { camp: 'p0' }); chest('emboscada', 66, 650, -2, { coins: 40, lock: 'camp:p0' });
  foe('greenSlime', -14, 838, { camp: 'p1' }); foe('greenSlime', -26, 842, { camp: 'p1' }); foe('goblin', -20, 846, { camp: 'p1' }); foe('goblin', GX - 6, GZ - 2, { camp: 'p2' }); foe('goblin', GX + 5, GZ + 5, { camp: 'p2' }); foe('goblin', GX + 3, GZ - 8, { camp: 'p2' }); foe('goblin', GX - 9, GZ + 12, { camp: 'p2' }); foe('greenSlime', MX - 3, MZ, { camp: 'p3' }); foe('greenSlime', MX + 2, MZ + 3, { camp: 'p3' }); foe('greenSlime', MX, MZ - 6, { camp: 'p3' });
  for (const [x, z] of [[-60, 676], [-88, 690], [100, 700], [128, 736], [44, 880], [-8, 878], [-100, 836], [86, 822], [140, 850], [-136, 728]] as P2[]) foe('greenSlime', x, z); for (const [x, z] of [[-6, 696], [46, 762], [-40, 790], [84, 726], [-130, 690], [-128, 822], [70, 700], [18, 900], [-60, 760], [150, 780]] as P2[]) foe('bug', x, z, { y: Math.max(height(x, z), BOG) + 2.6 });
  for (const [x, z] of [[8, 640], [-104, 700], [120, 706], [-116, 762], [62, 858], [24, 894], [-44, 858], [138, 806]] as P2[]) foe('goblin', x, z); foe('treant', -84, 646); foe('treant', 34, 666); foe('treant', 146, 720); foe('treant', -132, 860); foe('spider', 150, 690, { y: 17 }); foe('spider', -58, 838, { y: 17 }); foe('blackFairy', -140, 790); foe('treant', 100, 908);

  // --- Árboles ---
  const clear: [number, number, number][] = [[PX, PZ, 21], [TX, TZ, 47], [LX, LZ, 21], [VX, VZ, 19], [CX, CZ2, 19], [GX, GZ, 24], [AX, AZ, 11], [OX, OZ, 21], [MX, MZ, 21], [IX, IZ, 9], [WX, WZ - 10, 17]];
  for (const p of o.props) if (p.z > CZ - HALF && p.kind !== 'wisp') clear.push([p.x, p.z, 5]); for (const s of o.spawns) if (s.z > CZ - HALF) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (t.z > CZ - HALF) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (b.z > CZ - HALF) clear.push([b.x, b.z, b.type === 'cauldron' ? 12 : b.type === 'roots' ? 7 : 5]);
  for (const [x, z, s] of [[153, 694, 1.4], [-61, 834, 1.35]] as const) trees.push({ x, y: height(x, z) - 0.1, z, s, yaw: x, kind: 'tall' });
  const step = 6;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = -HALF + (i + 0.15 + 0.7 * hash(i + 61, j + 1203)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 817, j + 59)) * step, e = Math.max(Math.abs(x), Math.abs(z - CZ)); if (e > 187 || z < CZ - HALF + 6) continue;
    const far = e > 150, r = hash(i + 1340, j + 371), grove = smooth(clamp((noise(x / 27 + 11, z / 27 + 49) - 0.38) * 2.6, 0, 1)); if (r > (far ? 0.5 : 0.07 + 0.36 * grove)) continue;
    if (pathDist(x, z) < 7 || walkDist(x, z) < 6 || !far && !roomy(trees, x, z, 7.5) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (far ? 1.1 : 0.75) || y < BOG - 0.8) continue;
    const q = hash(i + 157, j + 267), kind: TreeKind = far && y > 14 ? 'pine' : y < BOG + 0.7 ? 'mangle' : q < 0.44 ? 'sauce' : q < 0.72 ? 'mangle' : q < 0.88 ? 'tall' : 'bare';
    trees.push({ x, y: y - 0.1, z, s: (far ? 0.8 : 0.95) + hash(i + 115, j + 198) * 0.55, yaw: q * 40, kind });
  }
  for (const t of trees) if (t.z > CZ - HALF && Math.max(Math.abs(t.x), Math.abs(t.z - CZ)) < 180) post(t.x, t.y - 0.5, t.z, (t.kind === 'mangle' ? 0.55 : 0.4) * t.s, 7, true, 'bark');
  return { id: 'pantano', name: 'Pantano', cx: 0, cz: CZ, node, height, paint, water, mud: mudAt };
}
