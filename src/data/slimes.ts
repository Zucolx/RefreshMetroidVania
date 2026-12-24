// Asentamiento slime: al salir del portón escampa. Un pueblo de slimes que
// piensan, un matraz gigante, burbujas que suben, un circuito de gelatina
// amarilla y, al fondo, el taller donde los goblins han enchufado al Slime Metálico.
import { clamp, lerp, smooth } from '../core/math.ts';
import { disc, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { bogTerrain } from './bog.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, segDist, SIZE, type P2, type Parts } from './terrain.ts';

const CZ = 1152;
/** Agua con gas del foso de la isla. */
export const SODA = 4.6;
export const CELESTE = '#8fd8ff', AMARILLO = '#ffe26a', ROJO = '#f2a8a0';
export const SP = {
  pass: [30, 960], yard: [34, 1006], balcony: [6, 1042], plaza: [-10, 1106], lab: [8, 1172], book: [88, 1088], cliff: [-140, 1116], meadow: [-100, 1080], isle: [128, 1212], crusher: [-108, 1232], work: [14, 1292], quartz: [142, 1038],
} satisfies Record<string, P2>;
const [EX] = SP.pass, [YX, YZ] = SP.yard, [BX, BZ] = SP.balcony, [PX, PZ] = SP.plaza, [LX, LZ] = SP.lab, [KX, KZ] = SP.book, [CX, CZ2] = SP.cliff, [MX, MZ] = SP.meadow, [IX, IZ] = SP.isle, [TX, TZ] = SP.crusher, [WX, WZ] = SP.work, [QX, QZ] = SP.quartz;

/** Caminos con su altura: [x, z, y]. */
type P3 = [number, number, number];
const GRADED: P3[][] = [
  [[30, 956, 6], [30, 978, 6.4], [34, 992, 7]], [[34, 1020, 7], [28, 1032, 10.5], [8, 1044, 15], [-8, 1060, 11.5], [-15, 1076, 8.6], [-12, 1086, 8]], [[-7, 1128, 8], [0, 1146, 10], [6, 1158, 13]],
  [[-32, 1104, 8], [-62, 1096, 8.4], [-88, 1084, 8]], [[12, 1101, 8], [44, 1093, 9], [76, 1088, 10]], [[9, 1188, 13], [12, 1212, 10.6], [14, 1240, 9.4], [14, 1264, 9]],
  [[24, 1173, 13], [56, 1180, 10.4], [84, 1196, 10.6], [101, 1206, 14]], [[-104, 1100, 8], [-98, 1140, 9.4], [-102, 1180, 9.4], [-106, 1214, 9]], [[-90, 1238, 9], [-52, 1254, 9.4], [-18, 1262, 9], [4, 1262, 9]], [[98, 1078, 10], [116, 1060, 8.4], [130, 1048, 6.4]],
];
export const ROADS: P2[][] = GRADED.map((r) => r.map(([x, z]) => [x, z]));
/** Circuito cerrado de gelatina amarilla: corre quien lo pisa y vuela quien va montado. */
export const TRACK: P2[] = [[44, 1078], [58, 1106], [68, 1138], [72, 1172], [62, 1206], [38, 1230], [4, 1238], [-32, 1230], [-58, 1208], [-70, 1176], [-70, 1142], [-58, 1112], [-44, 1084], [-16, 1066], [18, 1064]];
/** La misma vuelta con las curvas redondeadas (cada esquina se corta dos veces). */
const round = (p: P2[]): P2[] => p.flatMap(([x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return [[x * 0.75 + a * 0.25, z * 0.75 + b * 0.25], [x * 0.25 + a * 0.75, z * 0.25 + b * 0.75]] as P2[]; });
const SMOOTH = round(round(TRACK));
/** Línea central del circuito, cerrada. */
export const LOOP: P2[] = [...SMOOTH, SMOOTH[0]];
export const TRACK_W = 4.2;
const pathDist = distTo(ROADS), trackDist = distTo([LOOP]);
const trackY = (x: number, z: number): number => 9.2 + 1.8 * Math.sin(Math.atan2(x - 2, z - 1152) * 2 + 0.6);
/** Gelatina amarilla bajo los pies (0…1). */
export const slickAt = (x: number, z: number): number => smooth(clamp((TRACK_W - trackDist(x, z)) / 0.8, 0, 1));
/** Dónde cae un punto del circuito: distancia al centro, metros recorridos y a qué lado queda. */
export function trackAt(x: number, z: number): { d: number; s: number; side: number } { let d = 99, s = 0, side = 0, run = 0; for (let i = 1; i < LOOP.length; i++) { const a = LOOP[i - 1], b = LOOP[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), q = segDist(x, z, a, b); if (q.d < d) { d = q.d; s = run + q.t * L; side = Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])); } run += L; } return { d, s, side }; }
/** Altura del camino más cercano y a qué distancia queda. */
function grade(x: number, z: number): { d: number; y: number } { let d = 99, y = 0; for (const r of GRADED) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], s = segDist(x, z, [a[0], a[1]], [b[0], b[1]]); if (s.d < d) { d = s.d; y = lerp(a[2], b[2], s.t); } } return { d, y }; }

function own(x: number, z: number): number {
  let h = 9 + (fbm(x / 46 + 71, z / 46 + 23) - 0.5) * 9;
  // Lomas redondas, como flanes
  for (const [a, b, r, H] of HILLS) { const d = Math.hypot(x - a, z - b) / r; if (d < 1) h += H * Math.sqrt(1 - d * d) * smooth(clamp((1 - d) * 5, 0, 1)); }
  const g = grade(x, z); h = lerp(h, g.y, smooth(clamp(1.35 - g.d / 11, 0, 1)) * 0.98);
  const e = Math.max(Math.abs(x), Math.abs(z - CZ)) + (noise(x / 18, z / 18) - 0.5) * 12, pass = z < 1000 ? clamp((13 - Math.abs(x - EX)) / 7, 0, 1) : 0;
  h += ridge(x, z - CZ, e) * (1 - smooth(pass));
  h = lerp(h, 7, disc(x, z, YX, YZ, 17, 9)); h = lerp(h, 15, disc(x, z, BX, BZ, 6, 9)); h = lerp(h, 8, disc(x, z, PX, PZ, 23, 10)); h = lerp(h, 13, disc(x, z, LX, LZ, 15, 11)); h = lerp(h, 10, disc(x, z, KX, KZ, 13, 9)); h = lerp(h, 8, disc(x, z, MX, MZ, 19, 10));
  h = lerp(h, 9, disc(x, z, TX, TZ, 19, 9)); h = lerp(h, 9, disc(x, z, WX, WZ, 28, 8)); h = lerp(h, 5.6, disc(x, z, QX, QZ, 12, 10));
  h = lerp(h, 10.4, disc(x, z, 80, 1186, 3, 5)); const t = trackDist(x, z); h = lerp(h, trackY(x, z), smooth(clamp((TRACK_W + 7 - t) / 6, 0, 1)));
  // Farallón de las burbujas y la isla en su foso
  h = lerp(h, 31, disc(x, z, CX, CZ2, 16, 4.5)); if (Math.hypot(x - IX, z - IZ) < 34) { const lip = smooth(clamp(1.3 - g.d / 7, 0, 1)); h = lerp(h, 1, disc(x, z, IX, IZ, 22.5, 4) * (1 - lip * (Math.hypot(x - IX, z - IZ) > 24.5 ? 1 : 0))); h = lerp(h, 13, disc(x, z, IX, IZ, 7, 3)); }
  // Tres playas para salir a pie del foso: por lo demás, las orillas son altas
  { const q = Math.hypot(x - IX, z - IZ); if (q > 17 && q < 44) for (const a of BEACHES) { const s = Math.sin(a), c = Math.cos(a), along = (x - IX) * s + (z - IZ) * c, side = Math.abs((x - IX) * c - (z - IZ) * s), k = smooth(clamp((7.5 - side) / 3.5, 0, 1)) * smooth(clamp((along - 17) / 3, 0, 1)) * smooth(clamp((44 - along) / 8, 0, 1)); if (k > 0) h = lerp(h, SODA - 1.5 + (along - 20) * 0.3, k); } }
  return h;
}
/** Rumbos de las playas del foso, desde la isla. */
const BEACHES = [0.15, 2.45, -2.75];
const HILLS: [number, number, number, number][] = [[-52, 1040, 22, 7], [74, 1034, 20, 6], [-150, 1040, 24, 8], [110, 1140, 22, 7], [146, 1168, 20, 8], [-24, 1152, 14, 4], [-150, 1180, 22, 8], [-60, 1290, 22, 8], [88, 1262, 24, 8], [140, 1290, 22, 7], [-140, 1290, 20, 7], [96, 998, 18, 5], [-20, 1004, 16, 6], [44, 1140, 12, 3]];
const water = (x: number, z: number) => (Math.hypot(x - IX, z - IZ) < 29 ? SODA : -99);

export const SLIMELAND = {
  water: [{ kind: 'water', x: IX, z: IZ, w: 58, d: 58, y: SODA }] as Hazard[],
  zones: [
    { name: 'Boca del matraz', x: LX, z: LZ, r: 9, y: 40 }, { name: 'Farallón de las burbujas', x: CX, z: CZ2, r: 24 }, { name: 'Chatarral goblin', x: YX, z: YZ, r: 26 }, { name: 'Balcón del arcoíris', x: BX, z: BZ, r: 13 }, { name: 'Asentamiento slime', x: PX, z: PZ, r: 32 }, { name: 'Laboratorio gelatinoso', x: LX, z: LZ, r: 24 },
    { name: 'La biblioteca bebida', x: KX, z: KZ, r: 20 }, { name: 'Prado de flanes', x: MX, z: MZ, r: 28 }, { name: 'Isla de la gaseosa', x: IX, z: IZ, r: 34 }, { name: 'La Trituradora', x: TX, z: TZ, r: 23 }, { name: 'Taller del Mecha Goblin', x: WX, z: WZ, r: 32 }, { name: 'Cuarzo dulce', x: QX, z: QZ, r: 22 },
  ] as Zone[],
};

/** Bobinas goblin que alimentan la valla del taller. */
export const COILS: Record<string, { name: string; at: P2 }> = { farallon: { name: 'la del farallón', at: [CX - 2, CZ2 + 2] }, isla: { name: 'la de la isla', at: [IX + 1, IZ + 1] }, trituradora: { name: 'la de la Trituradora', at: [TX - 9, TZ + 9] } };
/** Páginas arrancadas del libro que se bebieron. */
export const PAGES = 4;
/** Aros del circuito, en orden. El primero es la salida. */
export const HOOPS: P2[] = TRACK.filter((_, i) => i % 2 === 0);
export const LAP = { time: 22, start: HOOPS[0] };
/** Tendidos de cable: de cada bobina al taller. */
export const CABLES: P2[][] = [[COILS.farallon.at, [-118, 1138], [-84, 1160], [-46, 1186], [-30, 1220], [-8, 1258]], [COILS.isla.at, [104, 1232], [76, 1244], [46, 1258], [36, 1268]], [COILS.trituradora.at, [-84, 1254], [-46, 1268], [-14, 1276]]];
/** Altura de la boca del matraz sobre el suelo del laboratorio. */
export const FLASK_TOP = 35;

/** Bancos (ángulo desde la puerta y ancho) y bidones del taller, pegados al muro para no estorbar en la pelea. */
export const BENCHES: [number, number][] = [[1.72, 4.4], [-1.95, 4.4], [2.62, 4.4]];
export const BARRELS = [0.72, 0.79, -0.86, -2.5, 3.0];

export function slimeRegion(o: Parts): Region {
  // En el borde manda el terreno del Pantano: las dos mallas coinciden.
  const edge = (z: number) => smooth(clamp((z - (CZ - HALF)) / 22, 0, 1));
  const { node, height } = bakeHeights(0, CZ, (x, z) => { const w = edge(z); return w < 1 ? lerp(bogTerrain(x, z), own(x, z), w) : own(x, z); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), path = smooth(clamp((2.5 + (n - 0.5) * 1.6 - pathDist(x, z)) / 1.1, 0, 1)), slick = slickAt(x, z), stone = Math.max(disc(x, z, PX, PZ, 12 + n, 1.4), disc(x, z, WX, WZ, 25 + n, 2), disc(x, z, TX, TZ, 14.5 + n, 1.6), disc(x, z, LX, LZ, 12.6, 0.8));
    const bare = Math.max(disc(x, z, YX, YZ, 14, 6) * 0.9, disc(x, z, QX, QZ, 9, 6) * 0.7, disc(x, z, KX, KZ, 8, 4) * 0.6, disc(x, z, IX, IZ, 5, 2) * 0.5), tint = smooth(clamp((noise(x / 21 + 12, z / 21 + 54) - 0.45) * 4, 0, 1));
    return { path: Math.max(path, bare * 0.8 * (1 - stone)), stone: Math.max(stone, 0), forest: tint * (1 - path), grass: clamp((1 - path * 1.2) * (1 - stone) * (1 - bare) * (1 - slick * 1.4) * (0.6 + n * 0.5), 0, 1) };
  };
  const { wall, build, prop, post, pillar, chest, ring, table, npc, foe, vault, tower, local } = placer(height, o), { props, trees, arenas, solids } = o;
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  /** Flan: plataforma blanda que rebota en toda su cara. */
  const flan = (id: string, x: number, z: number, v: number, color: string, r = 2.2, y = height(x, z)) => { props.push({ kind: 'bounce', id: 'flan-' + id, x, y, z, v, r, color }); post(x, y - 0.6, z, r, 1.5, true, 'jelly'); };
  /** Columna de burbujas que suben sin parar: te metes en una y te lleva. */
  const bubbles = (id: string, x: number, z: number, h: number, y = height(x, z)) => { build('bubblevent', x, z, x, { y }); props.push({ kind: 'bubble', id, x, y, z, h, r: 1.5 }); };

  // --- Chatarral, al otro lado del portón ---
  for (const [x, z, s] of [[YX - 13, YZ - 4, 1.2], [YX + 12, YZ - 7, 1], [YX + 14, YZ + 8, 1.35], [YX - 14, YZ + 3, 0.9]] as const) { build('scrapheap', x, z, x * 3, { s }); post(x, height(x, z) - 1, z, 2.7 * s, 3.4 * s, false); }
  wall(build('conveyor', YX - 4, YZ - 10, 1.5), 0, -0.2, 0, 7, 1.15, 1.6); build('goblincrane', YX + 19, YZ, -1.2); post(YX + 19, height(YX + 19, YZ), YZ, 1.2, 9, false); chest('chatarral', YX - 9, YZ + 1, 1.2, { coins: 45, lock: 'camp:s0' });
  foe('goblin', YX - 5, YZ + 4, { camp: 's0' }); foe('sparkgob', YX + 6, YZ + 7, { camp: 's0' }); foe('scrapbot', YX, YZ + 9, { camp: 's0' }); foe('goblin', YX + 5, YZ - 2, { camp: 's0' });
  build('rainbench', BX + 4, BZ + 3, face(BX, BZ, LX, LZ)); prop('inspect', 'balcon', BX + 1.6, BZ + 3.4, { name: 'Balcón del arcoíris', r: 2.4, text: 'Aquí se acaba la lluvia. Abajo, un pueblo de cúpulas blandas rodea un matraz tan grande como una torre. Alguien ha grabado en la barandilla: «El primero que salió del pantano se quedó mirando esto tres días. Luego inventó los bancos».' });

  // --- El pueblo ---
  for (const [i, [x, z, c, s]] of ([[-31, 1092, CELESTE, 1], [-34, 1114, AMARILLO, 0.86], [-26, 1128, ROJO, 0.92], [17, 1116, CELESTE, 0.82], [15, 1088, ROJO, 0.8]] as [number, number, string, number][]).entries()) { const b = build('slimedome', x, z, face(x, z, PX, PZ), { color: c, s, len: i }); post(x, b.y - 1, z, 3.6 * s, 1 + 1.6 * s, false); post(x, b.y, z, 2.8 * s, 3 * s, false); post(x, b.y, z, 1.4 * s, 4.1 * s, false); }
  const inn = build('slimeinn', PX - 3, PZ + 25, Math.PI, { sign: 'CANTINA GELATINOSA' }); wall(inn, 0, -1, 0, 9.6, 6.6, 7); { const d = local(inn, -1.7, 0, 3.75); prop('magicDoor', 'cantina', d.x, d.z, { yaw: Math.PI }); const s = local(inn, 6.8, 0, 3.4), c = build('counter', s.x, s.z, Math.PI, { color: '#e8a0c0' }); wall(c, 0, 0, 0, 2.6, 1.05, 0.8); const q = local(c, 0, 0, 1.1); prop('shop', 'tienda-slime', q.x, q.z, { name: 'Tienda', r: 2.4 }); }
  build('jellyfount', PX, PZ); post(PX, height(PX, PZ), PZ, 2.5, 1.5, false);
  for (const [i, [x, z, c]] of ([[-20, 1096, CELESTE], [-3, 1094, AMARILLO], [-22, 1112, ROJO], [4, 1109, CELESTE], [-13, 1119, AMARILLO], [-28, 1103, ROJO], [2, 1098, ROJO], [18, 1160, CELESTE], [-8, 1166, AMARILLO], [80, 1096, ROJO], [-92, 1090, CELESTE]] as [number, number, string][]).entries()) props.push({ kind: 'hopper', id: 'h' + i, x, y: height(x, z), z, color: c, v: 0.62 + (i % 3) * 0.16 });
  npc('guardiana', 'Gelatina guardiana', 'gel:guardiana', -9, 1080, Math.PI, 'slimeFolk'); npc('profesor', 'Profesor Gelatino', 'gel:profesor', KX - 9, KZ - 1, -Math.PI / 2, 'slimeFolk'); npc('membrillo', 'Doctora Membrillo', 'gel:membrillo', LX - 12, LZ - 7, face(LX - 12, LZ - 7, PX, PZ), 'slimeFolk'); npc('sabia', 'Gelatina Sabia', 'gel:sabia', LX + 2.5, LZ - 12.6, Math.PI, 'slimeFolk'); npc('gelatinito', 'Gelatinito', 'gel:gelatinito', TRACK[0][0] - 6.4, TRACK[0][1] - 1, -1.2, 'slimeFolk');

  // --- Laboratorio: el matraz gigante ---
  const lab = build('flask', LX, LZ, Math.PI, { h: FLASK_TOP }); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; solids.push({ x: LX + Math.sin(a) * 6.5, y: lab.y + 10, z: LZ + Math.cos(a) * 6.5, w: 1.6, h: 20.6, d: 4.3, yaw: a - Math.PI / 2, roll: 0.333, kind: 'stone' }); } post(LX, lab.y - 1, LZ, 10.4, 2.4, false); post(LX, lab.y + 19, LZ, 3.7, FLASK_TOP - 19.4, false); pillar(LX, lab.y + FLASK_TOP, LZ, 5.6, 0.7, 'jelly');
  prop('flask', 'laboratorio', LX, LZ - 11.6, { r: 4 }); bubbles('matraz', LX + 12.4, LZ + 1, FLASK_TOP + 4); props.push({ kind: 'score', id: 'slimes', x: LX + 2.4, y: lab.y + FLASK_TOP, z: LZ - 2.6 }, { kind: 'page', id: 'matraz', x: LX - 2.6, y: lab.y + FLASK_TOP, z: LZ + 2 }); chest('matraz', LX - 2.4, LZ - 2.4, 0.6, { gives: 'heart' }); { const c = props[props.length - 1], y = lab.y + FLASK_TOP; c.y = y; o.posts[o.posts.length - 1].y = y + 0.4; }

  // --- La biblioteca bebida: un libro del tamaño de una casa ---
  const book = build('bigbook', KX, KZ, -Math.PI / 2); for (const s of [-1, 1]) solids.push({ ...local(book, s * 4.1, 1.15, 0), w: 8.2, h: 1.3, d: 10.4, yaw: book.yaw, roll: s * 0.16, kind: 'wood' }); flan('libro', KX + 2, KZ + 12, 31, CELESTE, 2.1); pillar(KX + 5, book.y + 8.6, KZ + 7, 2.3, 0.7, 'jelly'); props.push({ kind: 'page', id: 'libro', x: KX + 5, y: book.y + 8.6, z: KZ + 7 }); chest('libro', KX + 12, KZ - 8, -0.8, { coins: 50 });

  // --- Prado de flanes y farallón ---
  flan('a', MX - 4, MZ - 9, 27, AMARILLO, 2.6); flan('b', MX - 13, MZ - 3, 30, ROJO, 2.3); flan('c', MX + 7, MZ - 6, 24, CELESTE, 2.9); flan('d', MX - 6, MZ + 11, 26, CELESTE, 2.4); pillar(MX - 18, 18.5, MZ - 12, 2.6, 0.9, 'jelly'); props.push({ kind: 'mana', id: 'flanes', x: MX - 18, y: 18.5, z: MZ - 12 });
  bubbles('falda', -118.5, 1092.5, 13); pillar(-124.5, 21, 1096.2, 3, 0.9, 'jelly'); props.push({ kind: 'page', id: 'repisa', x: -123.4, y: 21, z: 1095 }); bubbles('cumbre', -126.2, 1098, 14, 21); chest('farallon', CX + 7, CZ2 - 6, 0.8, { coins: 60 });
  prop('coil', 'farallon', ...COILS.farallon.at, { r: 1.6 }); foe('scrapbot', CX + 5, CZ2 + 6); foe('sparkgob', CX - 7, CZ2 - 4); flan('caida', -112, 1118, 22, AMARILLO, 3);

  // --- Isla de la gaseosa: a nado no; por las gelatinas o volando ---
  for (const [x, y, z, r] of [[109, 9.6, 1207.6, 1.9], [114.6, 11.6, 1210.8, 1.8], [146, 7.6, 1224, 2.1], [139, 9.8, 1219, 1.8]] as const) pillar(x, y, z, r, 1.4, 'jelly'); prop('coil', 'isla', ...COILS.isla.at, { r: 1.6 }); foe('sparkgob', IX - 3, IZ + 3); foe('bug', IX + 4, IZ - 3, { y: 15.6 }); chest('gaseosa', 152.4, 1231, -2.4, { gives: 'heart' }); ring('gaseosa', 116, 22, 1222);

  // --- La Trituradora ---
  build('crusher', TX + 12, TZ + 15, face(TX + 12, TZ + 15, TX, TZ)); post(TX + 12, height(TX, TZ) - 0.5, TZ + 15, 3.4, 7, false); arenas.push({ id: 'trituradora', name: 'La Trituradora', x: TX, y: height(TX, TZ), z: TZ, r: 15.4, waves: [
    [{ type: 'scrapbot', x: -6, z: 4 }, { type: 'scrapbot', x: 6, z: 5 }, { type: 'goblin', x: 0, z: 8 }], [{ type: 'sparkgob', x: -8, z: 5 }, { type: 'sparkgob', x: 8, z: 4 }, { type: 'goblin', x: -3, z: 8 }, { type: 'goblin', x: 4, z: 8 }], [{ type: 'scrapbot', x: 0, z: 7, elite: true }],
  ] }); prop('coil', 'trituradora', ...COILS.trituradora.at, { r: 1.6, needs: 'arena:trituradora' }); chest('trituradora', TX + 9, TZ - 9, 0.8, { gives: 'mana', coins: 50, lock: 'arena:trituradora' });

  // --- Taller del Mecha Goblin ---
  const hall = build('workshop', WX, WZ, Math.PI); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.3) continue; o.solids.push({ x: WX + Math.sin(a) * 26.6, y: hall.y + 5, z: WZ + Math.cos(a) * 26.6, w: 7, h: 13, d: 1.6, yaw: a, kind: 'stone' }); }
  for (const [a, w] of BENCHES) wall(hall, Math.sin(a) * 24.6, 0, Math.cos(a) * 24.6, w, 1.15, 1.5, a); for (const a of BARRELS) { const q = local(hall, Math.sin(a) * 24.7, 0, Math.cos(a) * 24.7); post(q.x, hall.y, q.z, 0.62, 1.55, false); }
  prop('arc', 'taller', WX, WZ - 25.6, { yaw: Math.PI, r: 9.8, h: 12 }); arenas.push({ id: 'mecha', name: 'Mecha Goblin', x: WX, y: height(WX, WZ), z: WZ, r: 22, boss: 'Aprende de cómo peleas: no hagas siempre lo mismo', needs: 'mecha_listo', waves: [[{ type: 'mecha', x: 0, z: 5, elite: true }]] });
  props.push({ kind: 'mecha', id: 'taller', x: WX, y: height(WX, WZ), z: WZ + 5, yaw: Math.PI }); npc('metal', 'Slime Metálico', 'metal', WX - 2.6, WZ - 2.4, Math.PI + 0.3, 'metalslime'); chest('taller', WX + 16, WZ + 11, -2.2, { gives: 'heart', coins: 80, lock: 'arena:mecha' }); prop('gem', 'taller', WX - 17, WZ + 13, { needs: 'arena:mecha' });
  for (const [i, c] of CABLES.entries()) for (let j = 0; j < c.length; j++) { const [x, z] = c[j]; if (j) build('cable', x, z, 0, { w: c[j - 1][0] - x, d: c[j - 1][1] - z, h: height(...c[j - 1]) - height(x, z), len: i }); if (j && j < c.length) post(x, height(x, z) - 0.5, z, 0.22, 7); }

  // --- Circuito de gelatina amarilla ---
  build('starthoop', TRACK[0][0] - 7.6, TRACK[0][1] + 2.6, -1.2); { const path = HOOPS.map(([x, z]) => ({ x, y: height(x, z), z })); props.push({ kind: 'hoops', id: 'circuito', ...path[0], path }); } chest('circuito', TRACK[0][0] - 10, TRACK[0][1] + 5, -1.9, { gives: 'heart', coins: 40, lock: 'vuelta:circuito' });

  // --- Cuarzo dulce y lo demás ---
  for (const [x, z, s] of [[-6, 2, 1.5], [6, -4, 1.2], [2, 8, 1.8], [-3, -8, 1], [9, 5, 0.9]] as const) build('crystals', QX + x, QZ + z, x, { s, color: '#ffd0ec' }); prop('page', 'cuarzo', QX, QZ + 1, { needs: 'camp:s1' }); foe('scrapbot', QX - 4, QZ - 2, { camp: 's1' }); foe('scrapbot', QX + 4, QZ + 3, { camp: 's1' }); foe('sparkgob', QX + 1, QZ - 6, { camp: 's1' }); chest('cuarzo', QX + 9, QZ - 5, -1.4, { coins: 60, lock: 'camp:s1' });
  tower('slimes', -88, 1184, 2.2, 16, { gives: 'mana', coins: 60 }); vault('alfiler', -100, 1020, 1.1, 'thornlock', { gives: 'heart', coins: 60 }); vault('sumidero', -152, 1004, 0.9, 'crack', { gives: 'heart', coins: 40 }); vault('alambique', 152, 1262, -1.9, 'rust', { gives: 'mana', coins: 50 }); vault('condensador', 96, 1304, -2.4, 'volt', { gives: 'heart', coins: 60 }); vault('acumulador', -148, 1306, 2.2, 'volt', { gives: 'mana', coins: 60 });
  prop('gem', 'loma', 146, 1168); chest('loma', -150, 1182, 1.6, { coins: 55 }); chest('trastienda', 66, 1282, -2.6, { coins: 50, lock: 'camp:s2' }); foe('goblin', 62, 1276, { camp: 's2' }); foe('sparkgob', 67, 1278, { camp: 's2' }); foe('goblin', 74, 1284, { camp: 's2' });
  { const path = ([[-46, 1140], [-30, 1160], [-40, 1186], [-62, 1240], [-74, 1282]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w6', ...path[0], path }); chest('burbuja', -78, 1285, 2, { gives: 'mana', lock: 'wisp:w6' }); }

  // --- Mesas ---
  table('Chatarral goblin', YX - 9, YZ + 10.5, 0.4); table('Asentamiento slime', PX + 9, PZ + 12, 1.2); table('Laboratorio gelatinoso', LX - 13, LZ + 5, 2); table('Prado de flanes', -84, 1096, 0.6); table('La biblioteca bebida', KX - 14, KZ + 10, 1.4); table('Isla de la gaseosa', 80, 1186, 0.8); table('La Trituradora', -92.4, 1221, 2.4); table('Puertas del taller', 24, 1252, 0.3);

  // --- Criaturas sueltas ---
  for (const [x, z] of [[-60, 1040], [104, 1112], [-128, 1170], [40, 1212], [-34, 1254], [112, 1246], [-86, 1150]] as P2[]) foe('scrapbot', x, z); for (const [x, z] of [[62, 1040], [-46, 1206], [94, 1226], [-120, 1266], [44, 1276]] as P2[]) foe('sparkgob', x, z); for (const [x, z] of [[70, 1046], [-72, 1128], [104, 1180], [-128, 1262], [-30, 1246], [-134, 1062], [38, 1008]] as P2[]) foe('goblin', x, z); for (const [x, z] of [[-150, 1090], [120, 1090], [150, 1140], [-60, 1300]] as P2[]) foe('bug', x, z);

  // --- Árboles ---
  const clear: [number, number, number][] = [[YX, YZ, 22], [BX, BZ, 11], [PX, PZ, 40], [LX, LZ, 25], [KX, KZ, 17], [CX, CZ2, 25], [MX, MZ, 24], [IX, IZ, 33], [TX, TZ, 23], [WX, WZ, 37], [QX, QZ, 17], [-120, 1096, 12]];
  for (const p of props) if (p.z > CZ - HALF && p.kind !== 'wisp') clear.push([p.x, p.z, 5]); for (const s of o.spawns) if (s.z > CZ - HALF) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (t.z > CZ - HALF) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (b.z > CZ - HALF) clear.push([b.x, b.z, b.type === 'cable' ? 3 : 6]);
  const step = 6;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = -HALF + (i + 0.15 + 0.7 * hash(i + 161, j + 2203)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 917, j + 159)) * step, e = Math.max(Math.abs(x), Math.abs(z - CZ)); if (e > 187 || z < CZ - HALF + 6) continue;
    const far = e > 150, r = hash(i + 2340, j + 971), grove = smooth(clamp((noise(x / 27 + 31, z / 27 + 89) - 0.4) * 2.6, 0, 1)); if (r > (far ? 0.5 : 0.05 + 0.34 * grove)) continue;
    if (pathDist(x, z) < 7 || trackDist(x, z) < 11 || !far && !roomy(trees, x, z, 7.5) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (far ? 1.1 : 0.75)) continue;
    const q = hash(i + 257, j + 767), kind: TreeKind = far && y > 18 ? 'menta' : q < 0.5 ? 'chicle' : q < 0.86 ? 'menta' : 'blossom'; trees.push({ x, y: y - 0.1, z, s: (far ? 0.85 : 0.95) + hash(i + 215, j + 298) * 0.5, yaw: q * 40, kind });
  }
  for (const t of trees) if (t.z > CZ - HALF && Math.max(Math.abs(t.x), Math.abs(t.z - CZ)) < 180) post(t.x, t.y - 0.5, t.z, 0.4 * t.s, 7, true, 'bark');
  return { id: 'slimes', name: 'Asentamiento slime', cx: 0, cz: CZ, node, height, paint, water, slick: slickAt };
}
