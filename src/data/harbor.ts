// Puerto Salitre: una península blanca al sur del Páramo, casi rodeada de mar.
// Un istmo lleva del Arco de Salitre al pueblo; dos brazos de tierra (el faro
// al oeste, la batería al este) abrazan la bahía, y en ella esperan el viejo
// muelle y un galeón que no se mueve. Aquí +x es el norte y -x, el mar abierto.
import { clamp, lerp, smooth } from '../core/math.ts';
import { disc, rect, type Building, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, roomy, segDist, SIZE, type P2, type Parts } from './terrain.ts';

const CX = -768, CZ = -384, PI = Math.PI;
type P3 = [number, number, number];
export const HP = { arch: [-565, -384], gate: [-642, -384], refuge: [-647, -410], plaza: [-686, -384], tavern: [-686, -408], customs: [-706, -344], market: [-706, -434], yard: [-712, -298], quay: [-719, -384], pier: [-776, -384], old: [-842, -372], salt: [-664, -500], light: [-826, -510], mole: [-873, -440], fort: [-748, -250], beach: [-790, -286], point: [-820, -258], cenote: [-848, -238], isle: [-920, -292], ship: [-902, -404], reef: [-800, -442], wreck: [-866, -306] } satisfies Record<string, P2>;
const [PX, PZ] = HP.plaza, [AX, AZ] = HP.customs, [MX, MZ] = HP.market, [YX, YZ] = HP.yard, [OX, OZ] = HP.old, [SX, SZ] = HP.salt, [LX, LZ] = HP.light, [JX, JZ] = HP.mole, [FX, FZ] = HP.fort, [BX, BZ] = HP.beach, [TX, TZ] = HP.point, [EX, EZ] = HP.cenote, [IX, IZ] = HP.isle, [GX, GZ] = HP.ship, [RX, RZ] = HP.reef, [WX, WZ] = HP.wreck;
/** Altura del mar. */
export const TIDE = 0;
/** Tablas de los muelles. */
export const DECK = 2.6;
/** Viejo muelle: ancho (x), largo (z) y sus norayes. */
export const OLD = { x: OX, z: OZ, w: 18, d: 34, y: DECK, ring: 27, posts: [[-6, -12], [6, -12], [-6, 12], [6, 12]] as P2[] };
/** Faro: radio de la torre, altura de la galería y rampa que la rodea. */
export const LIGHT = { x: LX, z: LZ, r: 3.6, h: 22, path: 5.5, turns: 2.4 };
/** Mástiles del astillero, altura de las cofas y tamaño de cada verga. */
export const RIGS: { x: number; z: number; id: string }[] = [{ x: -693, z: -313, id: 'norte' }, { x: -693, z: -283, id: 'sur' }];
export const COFA = 19;
/** Vergas de cada mástil: altura y hacia qué lado salen. */
export const YARDS: [number, number][] = [[4.1, 1], [8, -1], [11.9, 1], [15.6, -1]];
/** Pontones sueltos entre el muelle nuevo y el viejo. */
export const RAFTS: P3[] = [[-782.4, -384.6, 2.3], [-789.6, -382.2, 2.7], [-797, -384, 2.2], [-804.2, -380.6, 2.8], [-811.6, -378.4, 2.4], [-819.4, -376, 2.6], [-827, -374, 2.5]];
/** Galería bajo el agua que lleva al cenote. */
export const SIPHON: { path: P3[]; half: number; roof: number } = { path: [[-858, -286, -11], [-854, -268, -9], [-850, -252, -8], [EX, EZ, -7]], half: 3.3, roof: -1.6 };
/** Regata: boyas de la bahía. */
export const BUOYS: P2[] = [[-746, -414], [-776, -446], [-822, -462], [-862, -414], [-872, -350], [-838, -320], [-796, -326], [-752, -348]];
/** Tiempo para la vuelta y premio. */
export const RACE = { time: 27 };
/** Tejado, color y sitio de las casas: x, z, rumbo de la puerta, pared, tejado. */
export const HOUSES: [number, number, number, string, string][] = [
  [-662, -366, PI, '#f4ead4', '#3a7aa8'], [-669, -402, 0, '#efe2c8', '#c8553f'], [-673, -361, PI, '#f7f0e2', '#4a8a8a'], [-688, -360, PI, '#efe0c0', '#c8553f'], [-702, -405, 0, '#f4ead4', '#4a8a8a'],
  [-676, -431, PI / 2, '#f7f0e2', '#3a7aa8'], [-675, -446, PI / 2, '#ecdcc0', '#8a5a3a'], [-692, -328, -PI / 2, '#f4ead4', '#3a7aa8'], [-672, -338, PI, '#efe2c8', '#c8553f'],
];

/** Caminos (x, z, altura). */
const GRADED: P3[][] = [
  [[-566, -384, 9], [-580, -384, 8], [-606, -384, 7.2], [-632, -384, 6.4], [-650, -384, 6], [-672, -384, 5], [-686, -388.8, 4.4], [-702, -384, 3.4], [-718, -384, 2.6]],
  [[-718, -454, 2.6], [-718, -384, 2.6], [-718, -322, 2.6], [-704, -309, 2.8], [-701, -298, 3]],
  [[-658, -384, 5.7], [-659, -418, 4.8], [-660, -444, 3.4], [-662, -470, 1.8], [-664, -500, 1.5]],
  [[-664, -500, 1.5], [-688, -508, 3.6], [-716, -516, 7], [-748, -522, 11.6], [-782, -522, 16.4], [-804, -515, 19.2], [-815, -512, 20]],
  [[-815, -503, 19.8], [-803, -493, 15.5], [-799, -481, 11], [-808, -471, 7], [-826, -469, 4], [-844, -469, 2.8], [-861, -461, 2.4], [-873, -440, 2.4]],
  [[-701, -298, 3], [-705, -285, 3.6], [-712, -274, 5.4], [-724, -262, 10], [-731, -253, 14], [-738, -252, 15.6], [-748, -250, 16]],
  [[-724, -262, 10], [-752, -276, 7], [-776, -280, 3.4], [-796, -276, 2.6], [-820, -258, 4.6]],
];
const flat = (r: P3[]): P2[] => r.map(([x, z]) => [x, z]);
export const ROADS: P2[][] = GRADED.map(flat);
const pathDist = distTo(ROADS);
function along(r: P3[], x: number, z: number): { d: number; y: number } { let d = 99, y = 0; for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], s = segDist(x, z, [a[0], a[1]], [b[0], b[1]]); if (s.d < d) { d = s.d; y = lerp(a[2], b[2], s.t); } } return { d, y }; }
function grade(x: number, z: number): { d: number; y: number } { let best = { d: 99, y: 0 }; for (const r of GRADED) { const s = along(r, x, z); if (s.d < best.d) best = s; } return best; }
/** Brazos de tierra: eje, altura y anchura. */
const WEST: P3[] = [[-668, -494, 3], [-700, -508, 6], [-736, -517, 11], [-780, -522, 17], [-812, -514, 20.5], [-830, -508, 20.5]], EAST: P3[] = [[-694, -300, 4], [-714, -278, 7], [-738, -258, 15], [-758, -254, 14], [-780, -268, 6], [-806, -262, 5], [-826, -254, 6]];
/** ¿Qué parte del techo del sifón hay aquí? */
export const siphonAt = (x: number, z: number): { d: number; y: number } => along(SIPHON.path, x, z);
export const tideAt = (x: number, z: number): number => Math.abs(x - CX) <= HALF + 0.01 && Math.abs(z - CZ) <= HALF + 0.01 ? TIDE : -99;
/** Mar abierto (0…1): hacia el borde del mundo, donde el agua de la bahía deja paso al mar de fuera. */
export const openSea = (x: number, z: number): number => smooth(clamp((Math.max(-934 - x, Math.abs(z - CZ) - 164) + 16) / 40, 0, 1));

function own(x: number, z: number): number {
  const n = noise(x / 8, z / 8) - 0.5, m = noise(x / 3.6 + 7, z / 3.6) - 0.5, dz = z - CZ;
  // Fondo del mar: más hondo cuanto más lejos, con lomas de arena
  let h = lerp(-8, -13, smooth(clamp((-744 - x) / 70, 0, 1))) + (fbm(x / 26 + 3, z / 26 + 9) - 0.5) * 5; h = lerp(h, -17.5, disc(x, z, GX, GZ, 24, 26)); h = lerp(h, -5.6 + n * 5, disc(x, z, RX, RZ, 12, 16) * 0.9); h = lerp(h, -9.4, disc(x, z, OX, OZ, 20, 14));
  // Los brazos: roca blanca que cae al mar
  { const w = along(WEST, x, z), k = smooth(clamp((lerp(24, 19, smooth(clamp((-700 - x) / 80, 0, 1))) + n * 7 - w.d) / 5.5, 0, 1)); h = lerp(h, w.y + (fbm(x / 16, z / 16) - 0.5) * 3, k); }
  { const w = along(EAST, x, z), k = smooth(clamp(((x < -770 ? 13 : 18) + n * 6 - w.d) / 6, 0, 1)); h = lerp(h, w.y + (fbm(x / 16 + 30, z / 16) - 0.5) * 2.6, k); }
  // El pueblo: baja en cuesta hasta el muelle, con el borde a plomo sobre el agua
  { const slope = lerp(2.6, 6, smooth(clamp((x + 716) / 58, 0, 1))), soft = Math.max(rect(x, z, -668, CZ, 52, 210, 16), 0); h = lerp(h, slope + n * 0.5, soft); h = lerp(h, slope, rect(x, z, -682, CZ, 85, 142, 1.6)); }
  // Istmo del arco, salinas, playa e islote
  { const s = along(GRADED[0], x, z); if (x > -650) h = lerp(h, s.y + n * 0.8, smooth(clamp((7.4 + n * 3 - s.d) / 7, 0, 1))); }
  h = lerp(h, 1.45, disc(x, z, SX, SZ, 31, 13)); h = lerp(h, 1.5 - clamp((BX + 6 - x + (BZ - z)) * 0.02, -0.4, 1.4), disc(x, z, BX, BZ, 11, 17)); h = lerp(h, 1.9, disc(x, z, IX, IZ, 7, 15));
  const g = grade(x, z); if (g.d < 14) h = lerp(h, g.y, smooth(clamp((x < -830 && z < -430 && z > -492 ? 6.4 + m * 2 - g.d : 9 - g.d) / (x < -830 && z < -430 && z > -492 ? 3 : 6), 0, 1)) * 0.985);
  // Llanos
  h = lerp(h, 4.4, disc(x, z, PX, PZ, 14, 6)); h = lerp(h, 2.7, disc(x, z, YX, YZ, 15, 5)); h = lerp(h, 20, disc(x, z, LX, LZ, 12, 6)); h = lerp(h, 16, disc(x, z, FX, FZ, 17, 6)); h = lerp(h, 4.8, disc(x, z, TX, TZ, 9, 6)); h = lerp(h, 2.4, disc(x, z, JX, JZ, 5.5, 3));
  h = lerp(h, 2.6, rect(x, z, -718, CZ - 2, 13, 142, 1.4)); if (x < -724.6 && x > -742 && Math.abs(dz) < 62) h = lerp(h, -5 + n, smooth(clamp((-724.6 - x) / 1.6, 0, 1)));
  // Cenote: un peñasco hueco con una poza dentro, y la galería inundada que llega hasta él
  { const d = Math.hypot(x - EX, z - EZ) + n * 2; h = Math.max(h, lerp(h, 15 + n * 3, smooth(clamp((17 - d) / 4, 0, 1)))); h = lerp(h, -7, smooth(clamp((8.6 - d) / 2, 0, 1))); h = lerp(h, 1.1, disc(x, z, EX + 4.4, EZ + 3.4, 1.9, 1.8)); const s = siphonAt(x, z); h = lerp(h, s.y, smooth(clamp((SIPHON.half + 0.6 - s.d) / 1.3, 0, 1)) * (Math.hypot(x - EX, z - EZ) > 6 ? 1 : 0)); }
  return h;
}

export const HARBORLAND = {
  water: [{ kind: 'water', x: CX, z: CZ, w: SIZE, d: SIZE, y: TIDE }] as Hazard[],
  zones: [
    { name: 'Lo alto del faro', x: LX, z: LZ, r: 9, y: 36 }, { name: 'Las jarcias', x: -693, z: -298, r: 20, y: 15 }, { name: 'Bajo el galeón', x: GX, z: GZ, r: 34, below: -1.4 }, { name: 'Arrecife de los nombres', x: RX, z: RZ, r: 26, below: -1.4 }, { name: 'El pecio', x: WX, z: WZ, r: 20, below: -1.4 }, { name: 'Cenote de la sal', x: EX, z: EZ, r: 11, below: 8 }, { name: 'Fondo de la bahía', x: -820, z: CZ, r: 150, below: -1.4 },
    { name: 'Viejo muelle', x: OX, z: OZ, r: 25 }, { name: 'Galeón sin nombre', x: GX, z: GZ, r: 30 }, { name: 'Aduana del capitán', x: AX, z: AZ, r: 11 }, { name: 'Lonja', x: MX, z: MZ, r: 13 }, { name: 'Plaza del puerto', x: PX, z: PZ, r: 16 }, { name: 'Astillero', x: YX, z: YZ, r: 20 }, { name: 'Muelle nuevo', x: -752, z: CZ, r: 28 },
    { name: 'Salinas', x: SX, z: SZ, r: 36 }, { name: 'Cabo del faro', x: LX, z: LZ, r: 27 }, { name: 'Rompeolas', x: -856, z: -460, r: 27 }, { name: 'Batería de las Gaviotas', x: FX, z: FZ, r: 20 }, { name: 'Playa de las Palmas', x: BX, z: BZ, r: 25 }, { name: 'Punta del contrabandista', x: TX, z: TZ, r: 20 }, { name: 'Isla del Sol', x: IX, z: IZ, r: 18 },
    { name: 'Istmo del arco', x: -604, z: CZ, r: 30 }, { name: 'Camino del faro', x: -745, z: -518, r: 48 }, { name: 'Puerto Salitre', x: -682, z: CZ, r: 78 }, { name: 'Bahía de Salitre', x: -810, z: CZ, r: 150 },
  ] as Zone[],
};
/** Lo que siempre llevaba encima el capitán. */
export const CLUES: Record<string, { name: string; where: string }> = { catalejo: { name: 'el catalejo', where: 'en la cofa más alta del astillero' }, sombrero: { name: 'el sombrero', where: 'en la lonja, donde no paran de bailar' }, garfio: { name: 'el garfio', where: 'al final del rompeolas' } };
/** Botellas con recados de alguien que firma con un sol. */
export const BOTTLES: Record<string, { name: string; where: string }> = { salinas: { name: 'la de las salinas', where: 'entre los montones de sal' }, playa: { name: 'la de la playa', where: 'en la Playa de las Palmas' }, isla: { name: 'la del islote', where: 'en la Isla del Sol: se llega nadando' }, faro: { name: 'la del faro', where: 'al pie de la gran linterna' }, arrecife: { name: 'la del arrecife', where: 'en el fondo, entre corales' } };

export function harborRegion(o: Parts, moor: { height: (x: number, z: number) => number }): Region {
  // Al norte (+x) manda el borde del Páramo.
  const { node, height } = bakeHeights(CX, CZ, (x, z) => { const k = smooth(clamp((CX + HALF - x) / 20, 0, 1)); return k >= 1 ? own(x, z) : lerp(moor.height(CX + HALF, z), own(x, z), k); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), y = height(x, z), path = smooth(clamp((2.5 + (n - 0.5) * 1.8 - pathDist(x, z)) / 1.2, 0, 1)), town = Math.max(rect(x, z, -719, CZ, 9, 140, 1.5), disc(x, z, PX, PZ, 13 + n, 1.6), rect(x, z, MX, MZ, 16.5, 25, 1.5), rect(x, z, AX, AZ - 1, 17, 17, 1.6), disc(x, z, FX, FZ, 13.4, 1.4), disc(x, z, LX, LZ, 7.4, 1.4) * 0.8, rect(x, z, -664, CZ, 44, 5, 1.6));
    const sand = clamp(Math.max(smooth(clamp((1.9 + n * 1.2 - y) / 1.1, 0, 1)), disc(x, z, SX, SZ, 33, 8), disc(x, z, BX, BZ, 18, 8), disc(x, z, IX, IZ, 9, 6)), 0, 1);
    return { path: path * (1 - town) * (1 - sand * 0.7), stone: town, forest: sand * (1 - town), grass: clamp((1 - path * 1.2) * (1 - town) * (1 - sand) * (0.45 + smooth(clamp((noise(x / 13 + 71, z / 13) - 0.36) * 3, 0, 1)) * 0.55), 0, 1) };
  };
  const { wall, build, prop, post, chest, ring: hook, table, npc, foe, vault, local, tower } = placer(height, o), { props, trees, arenas, solids, spawns } = o;
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z), free = 'arena:tiburon';
  /** Tablas que se pisan. */
  const plank = (x: number, y: number, z: number, w: number, d: number, yaw = 0) => { solids.push({ x, y: y - 0.2, z, w, h: 0.4, d, yaw, kind: 'wood' }); }, pile = (x: number, z: number, top = DECK - 0.4, r = 0.34) => { const y = height(x, z) - 1; post(x, y, z, r, top - y, true, 'wood'); };
  const gable = (b: Building, w: number, d: number, y: number, rise: number) => { const a = Math.atan2(rise, d / 2), len = Math.hypot(rise, d / 2); for (const s of [1, -1]) { const p = local(b, 0, y + rise / 2, (s * d) / 4); solids.push({ ...p, w, h: 0.3, d: len, yaw: b.yaw + (s < 0 ? PI : 0), pitch: a, kind: 'stone' }); } };

  // --- Istmo y Puerta de tierra ---
  prop('mist', 'puerto', -569.4, CZ, { yaw: PI / 2, r: 4.6, h: 40, name: 'Arco de Salitre' }); for (const s of [-1, 1]) props.push({ kind: 'mist', id: s > 0 ? 'puerto-este' : 'puerto-oeste', group: 'puerto', x: -569.4, y: TIDE - 6, z: CZ + s * 53, yaw: PI / 2, r: 48.6, h: 50 });
  { const b = build('seagate', ...(HP.gate as P2), PI / 2); for (const s of [-1, 1]) { wall(b, s * 6.6, -3, 0, 6.8, 9.6, 2.6); wall(b, s * 15.4, -3, 0, 11, 7.4, 1.8); } wall(b, 0, 5.2, 0, 7, 1.6, 2.6); }
  npc('vigia', 'Vigía Ancla', 'vigia', -634.6, -379.4, face(-634.6, -379.4, -620, -384), 'villager');
  prop('inspect', 'cartel-puerto', -636, -390, { name: 'Bando clavado', r: 2.4, text: '«Por orden de la Alcaldía: esta noche hay fiesta en la bahía. Entrada libre». Debajo, con otra letra y tinta corrida: «Entrada, sí. Salida, no».' });

  // --- Refugio: los vecinos, detrás de una barricada ---
  { const [x, z] = HP.refuge as P2; const b = build('barricade', x - 5.6, z + 4.4, 1.05); wall(b, 0, 0, 0, 7.4, 1.6, 1); build('tent', x + 5.4, z - 4.6, 0.4, { color: '#3a7aa8' }); build('tent', x - 4, z - 8.6, 1, { color: '#e8dcc0' }); build('bonfire', x + 0.4, z - 2); post(x + 0.4, height(x + 0.4, z - 2), z - 2, 0.9, 0.7); npc('marea', 'Alcaldesa Marea', 'marea', x + 2.4, z + 1.6, 0.4); npc('bruno', 'Pescador Bruno', 'bruno', x - 3.4, z - 3.4, 1.1); }

  // --- El pueblo ---
  for (const [x, z, yaw, color, roof] of HOUSES) { const b = build('seahouse', x, z, yaw, { color, roof }); wall(b, 0, -2, 0, 7.6, 6.6, 6.4); gable(b, 8.6, 7.6, 4.4, 2.8); }
  { const b = build('tavern', ...(HP.tavern as P2), 0, { s: 0.72, sign: 'TABERNA DEL ANCLA', color: '#f0e2c6', roof: '#3a7aa8' }); wall(b, 0, -2, 0, 12.4, 10, 7.4); const d = local(b, -1.9, 0, 4.1); prop('magicDoor', 'puerta-puerto', d.x, d.z, { yaw: 0, needs: free }); }
  { const b = build('anchorstone', PX, PZ, -0.5); post(PX, b.y - 0.5, PZ, 1.7, 1.6, false); post(PX, b.y + 1, PZ, 0.5, 4, true); }
  for (const [x, z, yaw, c] of [[-697, -374.5, -2.4, '#3fb8d8'], [-697, -394, -0.75, '#e8a83a']] as const) { const b = build('stall', x, z, yaw, { color: c }); wall(b, 0, 0, 0.2, 3, 1, 1.1); for (const s of [-1, 1]) wall(b, s * 1.55, 0, -0.6, 0.2, 2.6, 1.8); if (c === '#3fb8d8') prop('shop', 'tienda-puerto', local(b, 0, 0, 1.5).x, local(b, 0, 0, 1.5).z, { name: 'Tienda del puerto', r: 2.6, needs: free }); }
  npc('marea2', 'Alcaldesa Marea', 'marea', PX - 3.6, PZ + 3.2, face(PX - 3.6, PZ + 3.2, PX + 8, PZ), 'villager');
  // Aduana: patio cerrado que se quedó el capitán; el loro guarda la puerta
  { const b = build('customs', AX, AZ, PI); for (const s of [-1, 1]) { wall(b, s * 6.6, -2, 0, 0.8, 9.4, 12.4); wall(b, s * 4.1, -2, 6, 5.4, 9.4, 0.8); } wall(b, 0, -2, -6, 13.6, 10.4, 0.8); wall(b, 0, 4.2, 6, 3, 3.2, 0.8); const d = local(b, 0, 0, 6), k = local(b, 0, 0, -3), c = local(b, -4.4, 0, -3.8), l = local(b, 2.7, 0, 8), t = local(b, 0, 0, -3.2); props.push({ kind: 'customs', id: 'aduana', x: d.x, y: height(d.x, d.z), z: d.z, yaw: b.yaw, r: 1.4, h: 4.2 }); prop('diary', 'capitan', k.x, k.z, { needs: 'gate:aduana', yaw: b.yaw }); solids.push({ x: t.x, y: height(t.x, t.z) + 0.4, z: t.z, w: 3.2, h: 0.9, d: 1.4, yaw: b.yaw, kind: 'wood' }); chest('aduana', c.x, c.z, b.yaw + 0.5, { gives: 'heart', coins: 70, lock: 'gate:aduana' }); npc('loro', 'Loro del capitán', 'loro', l.x, l.z, face(l.x, l.z, PX - 6, PZ), 'parrot'); }
  // Lonja: el baile de los ahogados
  { const b = build('fishhall', MX, MZ, PI / 2); for (const s of [-1, 1]) for (const z of [-6, -2, 2, 6]) post(local(b, s * 10, 0, z).x, b.y - 1, local(b, s * 10, 0, z).z, 0.42, 6.6, true); for (const x of [-5, 0, 5]) post(local(b, x, 0, -6.4).x, b.y - 1, local(b, x, 0, -6.4).z, 0.42, 6.6, true); wall(b, 0, 5.6, 0, 22, 0.5, 14); wall(b, -7.4, 0, -4.4, 3.4, 1.2, 2.6); wall(b, -7.6, 1.2, -4.6, 2, 1.1, 2); wall(b, 7.2, 0, -4.6, 3.6, 1, 2.2); const q = local(b, -7.6, 2.3, -4.6); props.push({ kind: 'relic', id: 'sombrero', x: q.x, y: q.y, z: q.z, needs: 'camp:h2' }); const c = local(b, 7.2, 1, -4.6); props.push({ kind: 'chest', id: 'lonja', x: c.x, y: c.y, z: c.z, yaw: b.yaw, coins: 70, gives: 'mana', lock: 'camp:h2' }); post(c.x, c.y, c.z, 0.55, 0.8); }
  foe('pirata', MX - 3, MZ - 2, { camp: 'h2', unless: free }); foe('pirata', MX + 2, MZ + 3, { camp: 'h2', unless: free }); foe('pirata', MX - 1, MZ + 6, { camp: 'h2', unless: free }); foe('canonero', MX - 10, MZ + 1, { camp: 'h2', unless: free });
  // La fiesta de la plaza
  foe('pirata', PX + 4, PZ - 5, { camp: 'h1', unless: free }); foe('pirata', PX - 6, PZ - 2, { camp: 'h1', unless: free }); foe('pirata', PX - 3, PZ + 7, { camp: 'h1', unless: free }); foe('canonero', PX - 12, PZ + 1, { camp: 'h1', unless: free }); chest('plaza', PX + 8, PZ + 8.6, -2.4, { coins: 80, gives: 'heart', lock: 'camp:h1' });
  for (const [x, z] of [[-719, -352], [-719, -414], [-671, -386], [-660, -432]] as P2[]) foe('pirata', x, z, { unless: free });
  // Muelle de piedra, muelle nuevo y barcas
  build('quay', -724.4, CZ, 0, { len: 144 }); for (const z of [-446, -424, -402, -366, -344, -322]) { build('bollard', -722.6, z, 0); post(-722.6, 2.6, z, 0.34, 0.8, true); }
  build('pier', -735, CZ, PI / 2, { y: DECK, w: 5, len: 22 }); plank(-735, DECK, CZ, 22, 5); build('pier', -763.4, CZ, PI / 2, { y: DECK, w: 5, len: 25.2 }); plank(-763.4, DECK, CZ, 25.2, 5); build('pier', -764, -384, 0, { y: DECK - 0.02, w: 4, len: 26 }); plank(-764, DECK - 0.02, CZ, 4, 26); for (const x of [-728, -735, -744, -753, -760, -768, -775]) for (const s of [-2.2, 2.2]) pile(x, CZ + s); for (const s of [-12, 12]) for (const x of [-762.4, -765.6]) pile(x, CZ + s);
  for (const [x, z, y] of [[-742, -392, 0.4], [-757, -374, 2.7], [-771, -396, 1.3], [-733, -426, 0.2], [-734, -336, 2.9]] as const) { build('skiff', x, z, y, { y: TIDE }); solids.push({ x, y: 0.05, z, w: 2, h: 0.7, d: 4.6, yaw: y, kind: 'wood' }); }
  npc('bruno2', 'Pescador Bruno', 'bruno', -764, -373.6, 0.2, 'villager'); o.npcs[o.npcs.length - 1].y = DECK; npc('lia2', 'Grumete Lía', 'lia', -773.4, -382.6, face(-773.4, -382.6, -760, -384), 'villager'); o.npcs[o.npcs.length - 1].y = DECK; foe('canonero', -768, CZ, { y: DECK + 0.05, unless: free }); foe('pirata', -758, CZ + 1, { y: DECK + 0.05, unless: free });
  props.push({ kind: 'hoops', id: 'bahia', x: BUOYS[0][0], y: TIDE, z: BUOYS[0][1], path: BUOYS.map(([x, z]) => ({ x, y: TIDE, z })) });

  // --- Astillero: un casco a medio hacer y dos mástiles con sus vergas ---
  { const b = build('slipway', YX - 6, YZ, PI / 2); for (const s of [-1, 1]) wall(b, s * 3.4, -1, -1, 0.7, 5.6, 20); wall(b, 0, -1, -10.6, 6.4, 6.4, 1); wall(b, 0, 1.1, 0, 6, 0.3, 19); { const c = local(b, 0, 1.25, -7.4); props.push({ kind: 'chest', id: 'astillero', ...c, yaw: b.yaw, coins: 60, gives: 'mana' }); post(c.x, c.y, c.z, 0.55, 0.8); } }
  for (const [i, r] of RIGS.entries()) { const b = build('rig', r.x, r.z, 0, { h: COFA }); post(r.x, b.y - 1, r.z, 0.55, COFA + 6, true, 'wood'); for (const [y, s] of YARDS) plank(r.x + s * (i ? -2.2 : 2.2), b.y + y, r.z, 3.6, 2.4); solids.push({ x: r.x, y: b.y + COFA - 0.2, z: r.z, w: 4.6, h: 0.4, d: 4.6, kind: 'wood' }); }
  { const a = RIGS[0], b = RIGS[1], y0 = height(a.x, a.z) + COFA, y1 = height(b.x, b.z) + COFA, L = b.z - a.z - 4.6, n = 9; build('rigbridge', a.x, (a.z + b.z) / 2, 0, { y: (y0 + y1) / 2, len: L }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; solids.push({ x: a.x, y: lerp(y0, y1, t) - Math.sin(t * PI) * 0.7 - 0.14, z: a.z + 2.3 + L * t, w: 2.2, h: 0.24, d: L / n + 0.15, pitch: Math.cos(t * PI) * 0.7 * PI / L, kind: 'wood' }); } props.push({ kind: 'score', id: 'puerto', x: a.x, y: (y0 + y1) / 2 - 0.55, z: (a.z + b.z) / 2 }); props.push({ kind: 'relic', id: 'catalejo', x: b.x, y: y1, z: b.z + 0.7 }); }
  foe('pirata', YX + 4, YZ - 10, { camp: 'h4', unless: free }); foe('pirata', YX + 2, YZ + 9, { camp: 'h4', unless: free }); foe('canonero', YX + 8, YZ + 1, { camp: 'h4', unless: free }); chest('jarcias', YX + 11, YZ - 12, 2.2, { gives: 'heart', coins: 60, lock: 'camp:h4' });
  { const b = build('dockforge', -680, -298, -PI / 2); wall(b, 0, -1, -1.4, 6.4, 5.4, 3.2); const p = local(b, 1.6, 0, 1.8); prop('anvil', 'puerto', p.x, p.z, { needs: free, yaw: b.yaw }); post(p.x, height(p.x, p.z), p.z, 0.6, 1, true); const q = local(b, -0.6, 0, 2.6); npc('ancla', 'Vieja Ancla', 'ancla', q.x, q.z, b.yaw, 'villager'); }

  // --- Salinas: espejos de agua y montones blancos ---
  for (const [i, [x, z]] of ([[-650, -486], [-650, -500], [-650, -514], [-678, -486], [-678, -500], [-678, -514]] as P2[]).entries()) build('saltpan', x, z, 0, { w: 15, d: 11, s: i });
  for (const [x, z, s] of [[-664, -480, 1], [-661.6, -489.4, 0.8], [-666.6, -507, 1.1], [-662, -517, 0.9], [-692, -492, 0.9], [-640, -506, 1]] as P3[]) { build('saltheap', x, z, x, { s }); post(x, height(x, z), z, 1.2 * s, 1.5 * s, false); }
  { const b = build('saltshed', -646, -470, -0.5); wall(b, 0, -1, 0, 6.4, 4.6, 5); gable(b, 7.2, 6, 3.2, 1.8); const w = build('saltmill', -690, -478, 0.8); post(w.x, w.y - 1, w.z, 1.1, 8, true, 'wood'); } npc('lia', 'Grumete Lía', 'lia', -650.4, -474.6, -2.4, 'villager');
  prop('bottle', 'salinas', -686.4, -520); foe('pirata', -668, -512, { unless: free, camp: 'h5' }); foe('pirata', -680, -493, { unless: free, camp: 'h5' }); chest('salinas', -642, -520, 0.7, { gives: 'mana', coins: 60, lock: 'camp:h5' });
  prop('inspect', 'salina', -671, -492.6, { name: 'Montón de sal', r: 2.2, text: 'Alguien ha clavado una cucharilla de palo en lo alto, con una banderita: «El mar cabe aquí. Solo hay que tener paciencia y quitarle el agua». Es la letra de Salmuera.' });

  // --- Cabo del faro y rompeolas ---
  { const b = build('lighthouse', LX, LZ, 0.5); post(LX, b.y - 2, LZ, LIGHT.r, LIGHT.h + 1.8, false); const n = 34, da = LIGHT.turns * 2 * PI / n, seg = LIGHT.path * da + 0.25, rise = LIGHT.h / n; for (let i = 0; i < n; i++) { const a = b.yaw + (i + 0.5) * da; solids.push({ x: LX + Math.sin(a) * LIGHT.path, y: b.y + (i + 0.5) * rise - 0.2, z: LZ + Math.cos(a) * LIGHT.path, w: 2.7, h: 0.4, d: seg, yaw: a + PI / 2, pitch: -Math.atan2(rise, LIGHT.path * da), kind: 'stone' }); } { const a = b.yaw + LIGHT.turns * 2 * PI + 0.16, q = { x: LX + Math.sin(a) * 5, z: LZ + Math.cos(a) * 5 }; solids.push({ x: q.x, y: b.y + LIGHT.h - 0.2, z: q.z, w: 2.6, h: 0.4, d: 3.8, yaw: a, kind: 'stone' }); } o.pillars.push({ x: LX, y: b.y + LIGHT.h - 0.2, z: LZ, r: 4.2, h: 0.5, kind: 'stone' }); post(LX, b.y + LIGHT.h, LZ, 1.5, 4.6, true); props.push({ kind: 'beacon', id: 'faro', x: LX, y: b.y + LIGHT.h + 0.05, z: LZ, r: 1.5 }); props.push({ kind: 'bottle', id: 'faro', x: LX + 2.6, y: b.y + LIGHT.h + 0.05, z: LZ - 1.6 }); const h = build('seahouse', LX + 10, LZ - 8, 0.8, { color: '#f7f0e2', roof: '#c8553f' }); wall(h, 0, -2, 0, 7.6, 6.6, 6.4); gable(h, 8.6, 7.6, 4.4, 2.8); }
  foe('pirata', -806, -510, { unless: free }); foe('pirata', -770, -520, { unless: free }); foe('canonero', -790, -522, { unless: free }); foe('pirata', -730, -516, { unless: free }); chest('faro', LX - 5, LZ + 8.4, 2.6, { gives: 'heart', coins: 60 });
  build('breakwater', -856, -462, 0); foe('canonero', -844, -470, { camp: 'h3', unless: free }); foe('pirata', -860, -461, { camp: 'h3', unless: free }); foe('canonero', -870, -448, { camp: 'h3', unless: free }); { const y = height(JX, JZ); props.push({ kind: 'relic', id: 'garfio', x: JX - 0.6, y: y + 0.05, z: JZ + 1.6, needs: 'camp:h3' }); build('fishrod', JX - 0.6, JZ + 1.6, 0.2); }
  prop('inspect', 'baliza', JX + 2.4, JZ - 3, { name: 'Baliza apagada', r: 2.2, text: 'Una baliza con el cristal soplado desde dentro. En el óxido, siete rayitas y una cruz: alguien contó siete noches de fiesta. A la octava dejó de contar.' });

  // --- Batería de las Gaviotas ---
  { const b = build('battery', FX, FZ, 1.74); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; if (i === 0) continue; const x = FX + Math.sin(a + b.yaw) * 14.4, z = FZ + Math.cos(a + b.yaw) * 14.4; solids.push({ x, y: b.y + 0.9, z, w: 5.8, h: 3.6, d: 1.6, yaw: a + b.yaw, kind: 'stone' }); } }
  arenas.push({ id: 'bateria', name: 'Batería de las Gaviotas', x: FX, y: 16, z: FZ, r: 12.4, waves: [
    [{ type: 'pirata', x: -5, z: 5 }, { type: 'pirata', x: 5, z: 5 }, { type: 'pirata', x: 0, z: -7 }], [{ type: 'canonero', x: -8, z: 4 }, { type: 'canonero', x: 8, z: 4 }, { type: 'pirata', x: 0, z: 7 }], [{ type: 'pirata', x: 0, z: 6, elite: true }, { type: 'pirata', x: -7, z: -3 }, { type: 'pirata', x: 7, z: -3 }, { type: 'canonero', x: 0, z: -9 }],
  ] }); chest('bateria', FX - 9.6, FZ - 5, 1.1, { gives: 'heart', coins: 70, lock: 'arena:bateria' });

  // --- Playa, punta del contrabandista e islote ---
  prop('bottle', 'playa', BX - 3, BZ - 5); build('skiff', BX + 5, BZ - 7, 2.2, { y: height(BX + 5, BZ - 7) - 0.1 }); build('beachbar', BX + 7, BZ + 6, -2.4); foe('pirata', BX + 3, BZ + 2, { unless: free }); foe('pirata', -768, -279, { unless: free });
  build('tent', TX + 3, TZ + 5, -2.4, { color: '#7a3a4a' }); build('barrels', TX - 4.6, TZ + 3, 0.6); post(TX - 4.6, height(TX - 4.6, TZ + 3), TZ + 3, 1.1, 1.4); foe('pirata', TX - 2, TZ - 2, { camp: 'h6' }); foe('pirata', TX + 4, TZ - 3, { camp: 'h6' }); foe('canonero', TX - 6, TZ + 1, { camp: 'h6' }); chest('contrabando', TX + 5, TZ + 1, -1.8, { gives: 'mana', coins: 90, lock: 'camp:h6' });
  prop('inspect', 'contrabando', TX - 5.4, TZ + 5.4, { name: 'Barriles sin marca', r: 2.4, text: 'Ron, brújulas y tres docenas de sombreros de fiesta. En la tapa, a tiza: «Para el baile. Que no falte. Pagado con plata del pueblo, ¡ja!».' });
  prop('bottle', 'isla', IX + 1.4, IZ - 1); chest('isla', IX - 2.4, IZ + 2.4, 0.4, { gives: 'heart', coins: 80 });

  // --- Viejo muelle: la arena del Pirata domatiburones ---
  for (const [x, z, y] of RAFTS) { build('raft', x, z, x, { y }); plank(x, y, z, 3.7, 3.7, 0); pile(x - 1.2, z - 1.2, y - 0.4); pile(x + 1.2, z + 1.2, y - 0.4); }
  build('oldpier', OX, OZ, 0, { y: DECK }); plank(OX, DECK, OZ, OLD.w, OLD.d); for (const x of [-8, -2.7, 2.7, 8]) for (const z of [-16, -8, 0, 8, 16]) pile(OX + x, OZ + z, DECK - 0.4, 0.42); for (const [x, z] of OLD.posts) post(OX + x, DECK, OZ + z, 0.62, 1.4, false);
  props.push({ kind: 'fogbank', id: 'viejo', x: OX, y: DECK, z: OZ, r: OLD.ring + 5, needs: 'faro' }); arenas.push({ id: 'tiburon', enter: 13, name: 'Pirata domatiburones', x: OX, y: DECK, z: OZ, r: OLD.ring, needs: 'tiburon_listo', boss: 'Y Muerdemuelles, que no lo soporta', waves: [[{ type: 'tiburon', x: 0, z: 0, y: -8, elite: true }]] });
  { const y = DECK; props.push({ kind: 'chest', id: 'tiburon', x: OX + 6.6, y, z: OZ + 14.6, yaw: -2.6, gives: 'mana', coins: 120, lock: 'arena:tiburon' }); post(OX + 6.6, y, OZ + 14.6, 0.55, 0.8); }

  // --- Bajo el agua ---
  { const b = build('galleon', GX, GZ, 0.12, { y: TIDE }); wall(b, 0, -5, 0, 10.6, 14.6, 40); wall(b, 0, 9.6, -15, 9.4, 4.4, 9); for (const z of [-14, 0, 14]) { const p = local(b, 0, 0, z); post(p.x, -4, p.z, 6.6, 56, true); } prop('inspect', 'galeon', local(b, 8.4, 0, 2).x, local(b, 8.4, 0, 2).z, { name: 'Escala recogida', r: 4.6, text: 'La escala cuelga a cuatro metros, bien enrollada. Arriba suena un acordeón, y alguien canta por encima, desafinando con mucho cariño. No parece un muerto.' }); props[props.length - 1].y = TIDE; }
  props.push({ kind: 'relic', id: 'arca', x: GX + 1, y: height(GX + 1, GZ + 6), z: GZ + 6, needs: 'amulet_mareas' });
  { const b = build('sunkship', WX, WZ, -0.7, { s: 1 }); wall(b, -3.2, -1, 0, 0.6, 4.6, 13); wall(b, 3.4, -1, 1.6, 0.6, 3.4, 9); wall(b, 0, -1, -6.6, 6.8, 5, 0.6); const c = local(b, -1, 0, -4.4); prop('chest', 'pecio', c.x, c.z, { yaw: b.yaw, gives: 'heart', coins: 90 }); prop('gem', 'pecio', local(b, 1.4, 0, -4).x, local(b, 1.4, 0, -4).z); }
  build('reefarch', RX - 6, RZ + 4, 0.7); { const b = o.buildings[o.buildings.length - 1]; for (const s of [-1, 1]) post(local(b, s * 4, 0, 0).x, b.y - 2, local(b, s * 4, 0, 0).z, 1.5, 6, false); wall(b, 0, 4.4, 0, 9.4, 1.6, 2.6); } prop('bottle', 'arrecife', RX + 5, RZ - 4); prop('chest', 'arrecife', RX - 6, RZ + 4.6, { yaw: 0.7, gives: 'mana', coins: 70 }); prop('chest', 'pilotes', OX + 5, OZ - 6, { yaw: 1, gives: 'mana', coins: 80 });
  { let last = 0; void last; const P = SIPHON.path; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let s = 1; s < L; s += 2.4) { const t = s / L, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), d = Math.hypot(x - EX, z - EZ); if (d < 9.4 || d > 19) continue; solids.push({ x, y: SIPHON.roof + 8, z, w: SIPHON.half * 2 + 2.6, h: 16, d: 3, yaw, kind: 'stone' }); last = s; } } build('siphon', EX, EZ, 0); }
  props.push({ kind: 'chest', id: 'cenote', x: EX + 4.6, y: height(EX + 4.6, EZ + 3.6), z: EZ + 3.6, yaw: -2, gives: 'heart', coins: 100 }); prop('inspect', 'cenote', EX + 3.2, EZ + 2.2, { name: 'Nombres en la pared', r: 2.6, text: 'Docenas de nombres rayados en la roca, cada uno con su barco. El último es reciente, y está muy alto: «SUNNY. (Aún sin barco.)».' });
  for (const [x, z] of [[-786, -420], [-812, -444], [-856, -402], [-884, -420], [-908, -384], [-872, -318], [-838, -340]] as P2[]) foe('pirata', x, z, { y: height(x, z) + 0.05 });
  for (const [x, z] of [[-744, -372], [-752, -398], [-790, -368], [-822, -424], [-880, -372], [-900, -440], [-860, -300], [-770, -330], [-806, -470], [-600, -404], [-612, -362]] as P2[]) foe('pirana', x, z, { y: -1.4 });

  // --- Casetas, pared arañada, luz guía y mesas ---
  vault('salmuera', -702, -492, 1.1, 'rust', { gives: 'mana', coins: 60 }); vault('camposanto', -640, -352, -1.9, 'veil', { gives: 'heart', coins: 60 }); vault('dinamo', -664, -306, -2.4, 'volt', { gives: 'mana', coins: 60 }); vault('acantilado', -760, -508, 0.6, 'thornlock', { gives: 'heart', coins: 60 }); vault('cangrejo', -804, -272, 2.8, 'crack', { gives: 'mana', coins: 60 }); tower('puerto', -790, -531.5, 0.1, 14, { gives: 'heart', coins: 90 });
  { const path = ([[-636, -430], [-632, -446], [-634, -462], [-640, -478], [-634, -490]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w10', ...path[0], path }); chest('luz-puerto', -633, -494, 0.6, { gives: 'mana', lock: 'wisp:w10' }); }
  hook('faro-puerto', -816, 27, -497);
  table('Puerta de tierra', -647, -376, 1.4); table('Plaza del puerto', PX + 9.4, PZ - 7.4, 0.8); table('Salinas', -656, -474, 2.2); table('Cabo del faro', LX + 9, LZ + 4, 1.7); table('Playa de las Palmas', BX + 8, BZ - 3, 2.4); table('Muelle nuevo', -764, -394.6, 0.2, DECK);

  // Los que nacen en el suelo, por la altura del suelo (hay techos encima)
  const own_ = (q: { x: number; z: number }) => Math.abs(q.x - CX) < HALF && Math.abs(q.z - CZ) < HALF; for (const s of spawns) if (own_(s) && s.y === undefined) s.y = height(s.x, s.z) + 0.1;

  // --- Palmeras, olivos y pinos de costa ---
  const clear: [number, number, number][] = [[PX, PZ, 18], [AX, AZ, 12], [MX, MZ, 16], [YX, YZ, 21], [LX, LZ, 13], [FX, FZ, 18], [SX, SZ, 30], [TX, TZ, 9], [JX, JZ, 12], [EX, EZ, 18]];
  for (const p of props) if (own_(p) && p.kind !== 'wisp' && p.kind !== 'fogbank') clear.push([p.x, p.z, 4.5]); for (const s of spawns) if (own_(s)) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (own_(t)) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (own_(b)) clear.push([b.x, b.z, b.type === 'seahouse' ? 7 : b.type === 'tavern' ? 10 : 5]); for (const n of o.npcs) if (own_(n)) clear.push([n.x, n.z, 3.5]);
  const step = 6;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = CX - HALF + (i + 0.15 + 0.7 * hash(i + 2931, j + 6103)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 4217, j + 2759)) * step, y = height(x, z); if (y < 1.1 || x > CX + HALF - 8) continue;
    const beach = y < 2.4 && x < -730, grove = smooth(clamp((noise(x / 22 + 91, z / 22 + 39) - 0.36) * 2.6, 0, 1)), q0 = hash(i + 7340, j + 3971); if (q0 > (beach ? 0.85 : x > -640 ? 0.1 : 0.3 + 0.6 * grove)) continue;
    if (pathDist(x, z) < 5.6 || x < -712 && x > -728 && Math.abs(z - CZ) < 74 || !roomy(trees, x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > 0.5) continue;
    const q = hash(i + 5357, j + 1767), kind: TreeKind = beach || y < 3.4 && q < 0.7 ? 'palmera' : q < 0.3 ? 'palmera' : q < 0.74 ? 'olivo' : 'pine'; trees.push({ x, y: y - 0.1, z, s: (kind === 'pine' ? 0.8 : 0.92) + hash(i + 2915, j + 4898) * 0.4, yaw: q * 40, kind });
  }
  for (const [x, z] of [[IX + 3.4, IZ + 2.6], [IX - 4, IZ - 3.4]] as P2[]) trees.push({ x, y: height(x, z) - 0.1, z, s: 1.05, yaw: x, kind: 'palmera' });
  for (const t of trees) if (own_(t)) post(t.x, t.y - 0.5, t.z, (t.kind === 'olivo' ? 0.5 : 0.36) * t.s, t.kind === 'olivo' ? 4 : 7, true, 'bark');
  return { id: 'puerto', name: 'Puerto Salitre', cx: CX, cz: CZ, node, height, paint, water: tideAt };
}
