// Páramo rocoso: al sur del volcán. Fue un mar. Un cañón lo parte en dos: al
// norte, la ladera; al sur, la meseta de los trolls y el mar de dunas, con un
// barco varado. Bajo las dunas está el nido del Escorpión y, tras una muralla
// de roca, la costa. Aquí +x es el norte (el volcán) y -x, el sur (la costa).
import { clamp, lerp, smooth } from '../core/math.ts';
import { disc, type Hazard, type Paint, type Region, type TreeKind, type Zone } from '../sim/level.ts';
import { PASS, RIFT } from './forge.ts';
import { bakeHeights, distTo, fbm, HALF, hash, noise, placer, ridge, roomy, segDist, SIZE, type P2, type Parts } from './terrain.ts';

const CX = -384, CZ = -384, PI = Math.PI;
type P3 = [number, number, number];
export const MP = { mouth: [-222, -404], stop: [-248, -372], bridge: [-322, -400], needle: [-329, -476], camp: [-400, -446], tomb: [-364, -500], pit: [-448, -504], wreck: [-392, -246], whale: [-364, -272], lane: [-440, -243], gap: [-482, -398], look: [-520, -452], cove: [-553, -332], arch: [-565, -384] } satisfies Record<string, P2>;
const [SX, SZ] = MP.stop, [NDX, NDZ] = MP.needle, [KX, KZ] = MP.camp, [TX, TZ] = MP.tomb, [FX, FZ] = MP.pit, [WX, WZ] = MP.wreck, [HX, HZ] = MP.whale, [LX, LZ] = MP.lane, [MX, MZ] = MP.look, [VX, VZ] = MP.cove, [AX, AZ] = MP.arch;
/** Nido del Escorpión: una caverna de arena con el techo roto. */
export const NEST = { x: -446, z: -292, r: 22, y: 6, roof: 28.6, eye: 15 };
/** Bolera de huesos de Grum: desde dónde se lanza y dónde están los bolos. */
export const LANE = { x: LX, z0: -252, z1: -235, half: 2.6, y: 27.5 };
/** Altura del mar. */
export const SEA = 0;
/** Suelo del cañón y su eje. */
const FLOOR = 3.2; export const riftX = (z: number): number => -318 + 13 * Math.sin((z + 384) / 38) + 5 * Math.sin((z + 384) / 17 + 1);
/** Agujas del cañón por las que pasa el puente de cuerda: x, z, altura, radio. */
export const PIERS: [number, number, number, number][] = [[-314, -401, 24.4, 3.2], [-329, -399, 27, 3.2]];
/** Tramos del puente: de un punto a otro; el del medio tiene un hueco. */
export const SPANS: { a: P3; b: P3; gap?: [number, number] }[] = [{ a: [-300.6, -400.6, 22.9], b: [-311.2, -401, 24.4] }, { a: [-316.8, -400.8, 24.4], b: [-326.2, -399.3, 27], gap: [0.4, 0.68] }, { a: [-331.8, -399, 27], b: [-342.6, -399.6, 29.6] }];
/** Aguja del risco: arriba anidan las águilas. */
export const CLIFF = { x: NDX, z: NDZ, y: 58, r: 7.6 };

/** Caminos (x, z, altura). */
const GRADED: P3[][] = [
  [[-218, -405, 18.4], [-246, -390, 20], [-268, -394, 21], [-299, -400, 22.8]],
  [...PASS.slice(-2), [-222, -318, 19.5], [-242, -340, 20], [-248, -372, 20], [-246, -390, 20]],
  [[-242, -340, 20], [-246, -300, 20.5], [-246, -262, 20.5], [-270, -236, 15], [-300, -228, 8], [-314, -246, FLOOR]],
  [[-342.6, -399.6, 29.6], [-368, -406, 30], [-392, -412, 30], [-418, -408, 30], [-446, -404, 29.5], [-468, -400, 28], [-482, -398, 26.5], [-512, -392, 19], [-544, -386, 11], [-580, -384, 8]],
  [[-368, -406, 30], [-382, -428, 30], [-390, -446, 30], [-398, -468, 30], [-400, -480, 30], [-396, -514, 29], [-384, -538, 23], [-360, -550, 16], [-334, -544, 8.5], [-315, -522, FLOOR]],
  [[-368, -406, 30], [-364, -372, 30], [-360, -340, 28.6], [-368, -309, 28], [-373, -284, 27], [-382, -267, 27], [-402, -265, 27], [-420, -257, 27.5], [-434, -254, 27.5]],
  [[-512, -392, 19], [-505, -420, 24.5], [-514, -440, 30], [-520, -452, 31]],
  [[-544, -386, 11], [-541, -360, 6.4], [-549, -340, 1.8]],
];
/** Fondo del cañón, de rampa a rampa. */
const BED: P2[] = Array.from({ length: 29 }, (_, i) => { const z = -246 - i * 9.85; return [riftX(z) + 7.5 * smooth(clamp(1.5 - Math.abs(z - NDZ) / 22, 0, 1)), z]; });
/** Madriguera: galería cubierta desde el fondo del cañón hasta las dunas. `roof`: altura de su techo por fuera. */
export const BURROW: { path: P3[]; half: number; h: number; roof: number; from: number; to: number } = { path: [[-321, -300, FLOOR], [-344, -302, 8.5], [-364, -308, 14], [-384, -318, 20], [-404, -329, 26.6]], half: 3.9, h: 5.8, roof: 28, from: -328, to: -379 };
/** Bajada al nido, a cielo abierto. */
const DESCENT: P3[] = [[-364, -372, 30], [-380, -352, 29], [-402, -357, 24], [-422, -347, 17.4], [-434, -331, 10.4], [-441, -312, 6]];
/** Entrada al Foso de los trolls. */
const STAIRS: P3[] = [[-400, -480, 30], [-420, -490, 27.4], [-437, -499, 22]];
/** Desfiladero de la muralla de roca. */
const GORGE: P3[] = [[-468, -400, 28], [-482, -398, 26.5], [-500, -395, 21.8]];
const flat = (r: P3[]): P2[] => r.map(([x, z]) => [x, z]);
export const ROADS: P2[][] = [...GRADED.map(flat), BED, flat(DESCENT), flat(STAIRS)];
const pathDist = distTo([...ROADS, flat(BURROW.path), flat(RIFT).slice(-2)]), outDist = distTo([...GRADED.map(flat), BED, flat(DESCENT)]);
function along(r: P3[], x: number, z: number): { d: number; y: number } { let d = 99, y = 0; for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], s = segDist(x, z, [a[0], a[1]], [b[0], b[1]]); if (s.d < d) { d = s.d; y = lerp(a[2], b[2], s.t); } } return { d, y }; }
function grade(x: number, z: number): { d: number; y: number } { let best = { d: 99, y: 0 }; for (const r of GRADED) { const s = along(r, x, z); if (s.d < best.d) best = s; } return best; }
/** Suelo de la madriguera en su punto más cercano. */
export const burrowAt = (x: number, z: number): { d: number; y: number } => along(BURROW.path, x, z);
/** Duna: sube despacio por barlovento y cae deprisa al otro lado (0…1). */
export function dune(x: number, z: number): number { const u = (x * 0.55 + z * 0.84) / 27 + noise(x / 40 + 3, z / 40) * 1.7, f = u - Math.floor(u); return smooth(f < 0.7 ? f / 0.7 : (1 - f) / 0.3) * (0.45 + 0.55 * noise(x / 30 + 60, z / 30 + 11)); }
/** La Costilla: muralla de roca entre la meseta y la costa. */
const ribX = (z: number) => -483 + 7 * Math.sin(z / 34) + 3 * Math.sin(z / 12.5);
const coast = (z: number) => -553 + 4 * Math.sin(z / 15) + 2 * Math.sin(z / 5.3);
/** ¿Cuánto hay de costa abierta a esta altura del borde sur? */
const open = (dz: number) => smooth(clamp((106 - Math.abs(dz)) / 14, 0, 1));
export const seaAt = (x: number, z: number): number => x < -536 && Math.abs(z - CZ) < 112 ? SEA : -99;

function own(x: number, z: number): number {
  const dx = x - CX, dz = z - CZ, j = (noise(x / 18, z / 18) - 0.5) * 12, bay = open(dz), cx = riftX(z), dune01 = smooth(clamp((z + 354) / 26, 0, 1)) * smooth(clamp((-338 - x) / 16, 0, 1));
  // Norte del cañón: la ladera. Al sur: meseta lisa al oeste y dunas al este; tras la Costilla, cuesta abajo hasta el mar
  let h = x > cx ? 21.5 + (fbm(x / 30 + 5, z / 30 + 17) - 0.5) * 8 : lerp(30 + (noise(x / 10, z / 10) - 0.5) * 1.2, 25.2 + dune(x, z) * 6.4, dune01);
  if (x < -486) h = lerp(29, 13.5, smooth(clamp((-490 - x) / 58, 0, 1))) + (fbm(x / 24, z / 24 + 40) - 0.5) * 7;
  const eN = dx - 12 + j, eS = -dx - 70 * bay + j, eW = Math.abs(dz) + j; h += ridge(dx, dz, Math.max(eN, eS, eW));
  if (bay > 0 && x < -540) h = lerp(h, -7, smooth(clamp((coast(z) - x) / 6.5, 0, 1)) * bay);
  // El cañón: paredes a plomo y un escalón a media altura
  { const w = 15.2 + (noise(z / 9 + 4, 3) - 0.5) * 4, d = Math.abs(x - cx) + (noise(x / 5, z / 5) - 0.5) * 1.6, end = smooth(clamp((166 - Math.abs(dz)) / 8, 0, 1)); h = lerp(h, 15 + noise(x / 6, z / 6), smooth(clamp((w + 2.6 - d) / 1.8, 0, 1)) * end); h = lerp(h, FLOOR + (noise(x / 7, z / 7) - 0.5) * 0.7, smooth(clamp((w - 0.4 - d) / 2.2, 0, 1)) * end); }
  const g = grade(x, z); h = lerp(h, g.y, smooth(clamp(1.35 - g.d / 9, 0, 1)) * 0.985);
  // Llanos: parada, campamento, barco, bolera, mirador, cala y alrededores del nido
  h = lerp(h, 20, disc(x, z, SX, SZ, 13, 9)); h = lerp(h, 30, disc(x, z, KX, KZ, 26, 8)); h = lerp(h, 27, disc(x, z, WX, WZ, 13, 9)); h = lerp(h, 27, disc(x, z, HX, HZ, 8, 9)); h = lerp(h, LANE.y, disc(x, z, LX, LZ, 13, 7)); h = lerp(h, 31, disc(x, z, MX, MZ, 8, 6)); h = lerp(h, 1.4, disc(x, z, VX, VZ, 9, 8));
  if (bay > 0) h = lerp(h, 0.4 - clamp((VX - 5 - x) * 0.42, 0, 5), disc(x, z, VX - 9, VZ, 8, 5));
  h = lerp(h, 28, disc(x, z, NEST.x, NEST.z, 31, 9)); h = lerp(h, 30, disc(x, z, TX, TZ, 10, 6)); h = lerp(h, 30, disc(x, z, FX, FZ, 20, 6));
  h = lerp(h, 20, disc(x, z, -516, -404, 4.4, 4)); h = lerp(h, 27, disc(x, z, -378, -258, 4, 4));
  // La Costilla y su desfiladero
  { const d = Math.abs(x - ribX(z)) + (noise(x / 5 + 9, z / 5) - 0.5) * 2.2, k = smooth(clamp((8.4 - d) / 2.4, 0, 1)); if (k > 0) h = Math.max(h, lerp(h, 49 + (noise(x / 9, z / 9) - 0.5) * 7 + 14 * smooth(clamp((Math.abs(dz) - 132) / 16, 0, 1)), k)); }
  { const s = along(GORGE, x, z); h = lerp(h, s.y, smooth(clamp((5.4 + (noise(x / 4, z / 4) - 0.5) * 1.6 - s.d) / 1.8, 0, 1))); }
  // Foso, tumba, nido y su bajada
  h = lerp(h, 22, disc(x, z, FX, FZ, 13.4 + (noise(x / 4, z / 4) - 0.5) * 1.4, 2.2)); { const s = along(STAIRS, x, z); if (s.d < 9) h = lerp(h, s.y, smooth(clamp((3.8 - s.d) / 1.5, 0, 1))); }
  h = lerp(h, 21, disc(x, z, TX, TZ, 5.4, 0.9));
  h = lerp(h, NEST.y, disc(x, z, NEST.x, NEST.z, NEST.r + 0.8 + (noise(x / 5, z / 5) - 0.5) * 1.6, 2.4)); { const s = along(DESCENT, x, z); if (s.d < 9) h = lerp(h, s.y, smooth(clamp((4.4 + (noise(x / 4, z / 4) - 0.5) * 1.2 - s.d) / 1.7, 0, 1))); }
  // Madriguera y grieta del volcán: zanjas que luego se cubren (o no)
  { const s = burrowAt(x, z); if (s.d < 15) { const c = x < BURROW.from + 4 && x > BURROW.to - 6; if (c) h = lerp(h, BURROW.roof, smooth(clamp((13 - s.d) / 5, 0, 1)) * smooth(clamp((-329 - x) / 4, 0, 1))); h = lerp(h, s.y, smooth(clamp((BURROW.half + 1 - s.d) / 1.4, 0, 1))); } }
  if (x > -232) { const s = along(RIFT, x, z); h = lerp(h, s.y, smooth(clamp((4.6 + (noise(x / 5, z / 5) - 0.5) * 1.8 - s.d) / 1.7, 0, 1))); }
  return h;
}

export const MOORLAND = {
  water: [{ kind: 'water', x: -556, z: CZ, w: 40, d: 222, y: SEA }] as Hazard[],
  zones: [
    { name: 'Nido del escorpión', x: NEST.x, z: NEST.z, r: 25, below: 22 }, { name: 'Foso de los trolls', x: FX, z: FZ, r: 15 }, { name: 'Tumba del troll', x: TX, z: TZ, r: 7 }, { name: 'Campamento troll', x: KX, z: KZ, r: 27 }, { name: 'Risco de las águilas', x: NDX, z: NDZ, r: 12, y: 50 },
    { name: 'Madriguera', x: -352, z: -305, r: 27, below: 21 }, { name: 'Puente de las águilas', x: -322, z: -400, r: 21, y: 20 }, ...[-244, -284, -324, -364, -404, -444, -484, -522].map((z) => ({ name: 'Cañón de las águilas', x: riftX(z), z, r: 25, below: 19 })),
    { name: 'Barco varado', x: WX, z: WZ, r: 21 }, { name: 'Bolera de Grum', x: LX, z: LZ, r: 15 }, { name: 'La ballena', x: HX, z: HZ, r: 16 }, { name: 'Cala de la sal', x: VX, z: VZ, r: 17, below: 9 }, { name: 'Mirador del mar', x: MX, z: MZ, r: 15 }, { name: 'Arco de Salitre', x: AX, z: AZ, r: 15 }, { name: 'Camino de la costa', x: -520, z: -390, r: 40 },
    { name: 'Mar de dunas', x: -400, z: -276, r: 70 }, { name: 'Meseta de los trolls', x: -404, z: -444, r: 74 }, { name: 'Parada de la sal', x: SX, z: SZ, r: 17 }, { name: 'Grieta de la sal', x: -206, z: -408, r: 20 }, { name: 'Ladera del volcán', x: -250, z: -330, r: 62 }, { name: 'Ladera del volcán', x: -250, z: -450, r: 74 },
  ] as Zone[],
};
/** Caracolas fósiles que aún guardan el mar. */
export const SHELLS: Record<string, { name: string; where: string }> = { ballena: { name: 'la de la ballena', where: 'entre las costillas de la ballena' }, canon: { name: 'la del cañón', where: 'en el fondo del cañón' }, meseta: { name: 'la de la meseta', where: 'al borde de la Meseta de los trolls' }, proa: { name: 'la del barco', where: 'en lo alto del Barco varado' }, cala: { name: 'la de la cala', where: 'en la costa, al otro lado de la muralla de roca' } };

export function moorRegion(o: Parts, forge: { height: (x: number, z: number) => number }): Region {
  // Al norte (+x) manda el borde de la Fragua.
  const { node, height } = bakeHeights(CX, CZ, (x, z) => { const k = smooth(clamp((CX + HALF - x) / 20, 0, 1)); return k >= 1 ? own(x, z) : lerp(forge.height(CX + HALF, z), own(x, z), k); });
  const paint = (x: number, z: number): Paint => {
    const n = noise(x / 5, z / 5), path = smooth(clamp((2.6 + (n - 0.5) * 2 - pathDist(x, z)) / 1.2, 0, 1)), sand = clamp(smooth(clamp((z + 350) / 22, 0, 1)) * smooth(clamp((-340 - x) / 12, 0, 1)) * smooth(clamp((x + 476) / 6, 0, 1)) + disc(x, z, NEST.x, NEST.z, 24, 3) + disc(x, z, VX - 3, VZ, 13, 7) + smooth(clamp((9 - Math.abs(x - riftX(z))) / 6, 0, 1)) * 0.5, 0, 1);
    const slab = Math.max(disc(x, z, SX, SZ, 8 + n * 2, 2) * 0.5, disc(x, z, KX, KZ, 15 + n * 3, 3) * 0.75, disc(x, z, FX, FZ, 13, 1.5) * 0.7, disc(x, z, TX, TZ, 7.6, 1.2));
    return { path: path * (1 - slab) * (1 - disc(x, z, NEST.x, NEST.z, 22, 2)), stone: slab, forest: sand, grass: clamp((1 - path * 1.2) * (1 - slab) * (1 - sand) * (0.05 + smooth(clamp((noise(x / 13 + 31, z / 13) - 0.42) * 3, 0, 1)) * 0.5) * (x < -486 ? 1.5 : 1), 0, 1) };
  };
  const { wall, build, prop, post, pillar, chest, ring: hook, table, npc, foe, vault, local, tower } = placer(height, o), { props, trees, arenas, solids, spawns } = o;
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

  // --- Entradas: la grieta (desde dentro del volcán) y el portón de huesos del paso exterior ---
  props.push({ kind: 'breach', id: 'brecha', x: -84.6, y: 10.2, z: -426, yaw: -1.394, r: 5.2, h: 9 }, { kind: 'bonegate', id: 'huesos', x: -187, y: 17.8, z: -311.6, yaw: -1.42, r: 7.6, h: 10 });

  // --- Parada de la sal: la caravana de Salmuera, sin una rueda ---
  const cart = build('saltcart', SX - 6, SZ + 7, 2.5); wall(cart, 0, 0, 0, 3, 3.6, 5.4); { const p = local(cart, 3.4, 0, 0.6); prop('shop', 'tienda-paramo', p.x, p.z, { name: 'Tienda', r: 2.6, needs: 'rueda_puesta' }); } npc('salmuera', 'Salmuera, la salinera', 'salmuera', SX - 1.5, SZ + 3.6, 1.1, 'villager'); build('bonfire', SX + 3.4, SZ - 2.6); post(SX + 3.4, height(SX + 3.4, SZ - 2.6), SZ - 2.6, 0.9, 0.7);
  prop('inspect', 'grieta-paramo', -227, -396.4, { name: 'Mojón de sal', r: 2.6, text: 'Un mojón de piedra con una capa de sal encima. Alguien ha escrito con el dedo: «Norte: enanos. Sur: el mar. Medio: que os vaya bien».' });

  // --- Ladera del volcán ---
  for (const [x, z] of [[-262, -330], [-270, -350], [-256, -284], [-272, -434], [-258, -458], [-282, -470]] as P2[]) foe('armadillo', x, z);
  { const b = build('niche', -238, -290, -PI / 2 - 0.25); for (const q of [-1, 1]) wall(b, q * 3.3, -1, 0, 2.6, 6, 6); wall(b, 0, -1, -2.6, 9, 6, 1.6); wall(b, 0, 3.8, 0.2, 9, 1.6, 7); const d = local(b, 0, 0, 2.6), c = local(b, 0, 0, -0.6); prop('boulder', 'hornacina', d.x, d.z, { yaw: b.yaw, r: 2.1, h: 3.6 }); props.push({ kind: 'chest', id: 'hornacina', x: c.x, y: height(c.x, c.z) + 0.02, z: c.z, yaw: b.yaw, gives: 'mana', coins: 40 }); post(c.x, height(c.x, c.z), c.z, 0.55, 0.8); }
  chest('ladera-sal', -262, -508, 0.8, { gives: 'heart', coins: 60, lock: 'camp:m0' }); foe('armadillo', -266, -500, { camp: 'm0' }); foe('armadillo', -254, -502, { camp: 'm0' }); foe('eagle', -262, -494, { camp: 'm0', y: 34 });
  prop('inspect', 'vista-volcan', -226, -440, { name: 'Pared tibia', r: 2.6, text: 'Al otro lado de esta pared está el volcán. No se ve, pero la roca está tibia como una taza. Alguien ha grabado a la altura de la nuca: «Aquí se duerme de maravilla».' });

  // --- Cañón de las águilas ---
  for (const [x, z, y, r] of PIERS) pillar(x, y, z, r, y - FLOOR + 2, 'sandstone'); pillar(-333.4, 15.5, -399.2, 2.9, 14.5, 'sandstone'); // contrafuerte: sin él, quien se cae queda encajado entre el pilar y la pared
  for (const s of SPANS) { build('ropebridge', (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, 0, { y: 0 }); const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), yaw = Math.atan2(s.b[0] - s.a[0], s.b[1] - s.a[1]), n = 8, sag = (t: number) => Math.sin(t * PI) * -0.45; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (s.gap && t > s.gap[0] && t < s.gap[1]) continue; solids.push({ x: lerp(s.a[0], s.b[0], t), y: lerp(s.a[2], s.b[2], t) + sag(t) - 0.12, z: lerp(s.a[1], s.b[1], t), w: 2.6, h: 0.24, d: L / n + 0.12, yaw, pitch: -Math.atan2(s.b[2] - s.a[2], L), kind: 'wood' }); } }
  pillar(-318, 25, -374, 2.8, 24, 'sandstone'); props.push({ kind: 'score', id: 'paramo', x: -318, y: 25, z: -374 }); hook('aguja-paramo', -318, 32, -374); build('eaglenest', -318, -374, 0.4, { y: 25, s: 0.7 });
  { const b = build('needle', CLIFF.x, CLIFF.z, 0.3, { y: FLOOR }); void b; post(CLIFF.x, FLOOR - 2, CLIFF.z, CLIFF.r, CLIFF.y - FLOOR + 2, false, 'sandstone'); }
  prop('wind', 'termica', -325, -459.5, { r: 2.8, h: 66, needs: 'amulet_viento' }); build('eaglenest', CLIFF.x - 1.6, CLIFF.z - 1.2, 1, { y: CLIFF.y, s: 1.15 }); props.push({ kind: 'chest', id: 'risco', x: CLIFF.x + 3.2, y: CLIFF.y, z: CLIFF.z + 2, yaw: 0.9, gives: 'heart', coins: 80 }); post(CLIFF.x + 3.2, CLIFF.y, CLIFF.z + 2, 0.55, 0.8);
  for (const [x, z, y] of [[-318, -288, 27], [-312, -340, 28], [-322, -424, 32], [-316, -500, 30], [-333, -470, 66]] as P3[]) foe('eagle', x, z, { y });
  for (const [x, z] of [[-312, -318], [-310, -356], [-331, -442], [-312, -270]] as P2[]) foe('armadillo', x, z); chest('canon', -330, -428, 1.4, { gives: 'heart' }); prop('shell', 'canon', -310, -490.5);

  // --- Madriguera: bajo las dunas, con un peñasco en la entrada ---
  prop('boulder', 'rodadero', -329.5, -300.8, { yaw: PI / 2, r: 4.2, h: 6 }); build('burrow', -354, -305, 0);
  { let last: P2 = [0, 0]; for (let i = 1; i < BURROW.path.length; i++) { const a = BURROW.path[i - 1], b = BURROW.path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let s = 1; s < L; s += 2.4) { const t = s / L, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), y0 = lerp(a[2], b[2], t) + BURROW.h; if (x > BURROW.from || x < BURROW.to || y0 > BURROW.roof - 0.4) continue; solids.push({ x, y: (y0 + BURROW.roof) / 2, z, w: BURROW.half * 2 + 2.4, h: BURROW.roof - y0, d: 3, yaw, kind: 'stone' }); last = [x, z]; } } void last; }
  foe('armadillo', -350, -303); foe('armadillo', -368, -311); { const [x, z] = [-372.4, -309.4]; prop('chest', 'madriguera', x, z, { yaw: 2.4, gives: 'mana', coins: 50 }); post(x, height(x, z), z, 0.55, 0.8); }

  // --- Mar de dunas: la ballena, el barco y la bolera ---
  { const b = build('whale', HX, HZ, 1.2); for (const [x, z, r] of [[0, -13.4, 1.6]] as const) { const p = local(b, x, 0, z); post(p.x, p.y - 0.5, p.z, r, 2.6, false); } const c = local(b, 0, 0, 6); prop('shell', 'ballena', c.x, c.z); }
  const ship = build('shipwreck', WX, WZ, 0.5); // casco volcado sobre un costado, partido por la mitad
  for (const [x, y, z, w, h, d] of [[-4.6, -2, 2, 1, 9, 17], [4.4, -2, 4.6, 1, 6.6, 12.4], [0, 4.4, 4.6, 9.4, 0.5, 11.6], [0, -1, 10.6, 9.4, 11, 1], [-1, -2, -10.6, 5, 6.2, 9]] as const) wall(ship, x, y, z, w, h, d); { const d = local(ship, 1, 0, -1.4), c = local(ship, -1.6, 0, 7.2), g = local(ship, 1.8, 0, 7); prop('drift', 'bodega-barco', local(ship, 0, 0, -0.6).x, local(ship, 0, 0, -0.6).z, { yaw: ship.yaw, r: 4.2, h: 4.4 }); void d; props.push({ kind: 'chest', id: 'bodega-barco', x: c.x, y: height(c.x, c.z) + 0.02, z: c.z, yaw: ship.yaw + 0.4, gives: 'heart', coins: 80 }); post(c.x, height(c.x, c.z), c.z, 0.55, 0.8); prop('gem', 'bodega-barco', g.x, g.z); const t = local(ship, 0.4, 5.05, 8.4); props.push({ kind: 'shell', id: 'proa', x: t.x, y: t.y - 0.1, z: t.z }); pillar(local(ship, 8.4, 0, 6).x, 29.6, local(ship, 8.4, 0, 6).z, 1.3, 5, 'sandstone'); }
  npc('caliza', 'Caliza, la que lee piedras', 'caliza', WX + 9.5, WZ - 9, face(WX + 9.5, WZ - 9, WX - 8, WZ - 20), 'villager');
  { const b = build('lane', LANE.x, (LANE.z0 + LANE.z1) / 2, 0); void b; prop('pins', 'bolera', LANE.x, LANE.z1); prop('ball', 'canto', LANE.x, LANE.z0); const h = build('trollhut', LANE.x - 11, LANE.z0 + 5, 1.5); wall(h, 0, 0, 0, 4.6, 4, 4.6); npc('grum', 'Grum', 'grum', LANE.x - 4.4, LANE.z0 - 1, 0.7, 'troll'); }
  for (const [x, z] of [[-400, -292], [-404, -240], [-420, -270]] as P2[]) foe('armadillo', x, z); foe('eagle', -376, -300, { y: 40 }); foe('eagle', -410, -262, { y: 42 });
  chest('dunas', -352, -242, 1.2, { gives: 'heart', coins: 60, lock: 'camp:m2' }); foe('troll', -358, -250, { camp: 'm2' }); foe('armadillo', -366, -244, { camp: 'm2' });
  { const path = ([[-420, -262], [-410, -276], [-402, -290], [-394, -300], [-386, -294]] as P2[]).map(([x, z]) => ({ x, y: height(x, z) + 1.3, z })); props.push({ kind: 'wisp', id: 'w9', ...path[0], path }); chest('luz-paramo', -382, -288, 2.6, { gives: 'mana', lock: 'wisp:w9' }); }

  // --- Meseta de los trolls: campamento, tumba y foso ---
  { const pot = build('trollpot', KX, KZ, 0.4); post(KX, pot.y, KZ, 1.7, 2); for (const [x, z, s] of [[-384, -462, 1], [-416, -458, 1.1], [-412, -430, 0.95]] as P3[]) { const b = build('trollhut', x, z, face(x, z, KX, KZ), { s }); wall(b, 0, 0, 0, 4.6 * s, 4 * s, 4.6 * s); } const dk = build('trolldeck', -418.5, -444, PI / 2); wall(dk, 0, -0.5, 0, 9, 3, 6); { const L = Math.hypot(4.4, 2.5), m = local(dk, 0, 1.25, 5.1); solids.push({ ...m, y: m.y - 0.16, w: 4, h: 0.3, d: L, yaw: dk.yaw, pitch: Math.atan2(2.5, 4.4), kind: 'wood' }); } for (const [x, z] of [[-381, -432], [-420, -420], [-396, -470]] as P2[]) { build('totem', x, z, face(x, z, KX, KZ)); post(x, height(x, z), z, 0.5, 4.5); }
    const r = local(dk, -2, 2.5, -0.6); props.push({ kind: 'relic', id: 'rueda', x: r.x, y: r.y, z: r.z, needs: 'camp:m1' }); const c = local(dk, 2.4, 2.5, -0.8); props.push({ kind: 'chest', id: 'trolls', x: c.x, y: c.y, z: c.z, yaw: dk.yaw, gives: 'mana', coins: 70, lock: 'camp:m1' }); post(c.x, c.y, c.z, 0.55, 0.8); }
  foe('troll', -394, -438, { camp: 'm1' }); foe('troll', -408, -452, { camp: 'm1' }); foe('armadillo', -390, -452, { camp: 'm1' }); foe('troll', -372, -440); foe('troll', -430, -470); foe('armadillo', -360, -466); foe('eagle', -380, -486, { y: 46 }); foe('troll', -440, -424); foe('armadillo', -452, -440); prop('shell', 'meseta', -351.5, -462);
  prop('slab', 'tumba', TX, TZ, { r: 7.2, h: 1 }); props[props.length - 1].y = 30.08; props.push({ kind: 'bounce', id: 'tumba', x: TX + 3, y: 21, z: TZ - 2.4, v: 42 }); post(TX + 3, 21.45, TZ - 2.4, 1.05, 0.9, true, 'shelf'); chest('tumba', TX - 2.8, TZ + 1.6, 1.2, { gives: 'heart', coins: 80 }); prop('inspect', 'tumba', TX + 0.4, TZ + 3.4, { name: 'Un troll muy viejo', r: 2.4, text: 'Un esqueleto enorme, sentado, con su garrote sobre las rodillas y flores secas en el regazo. Alguien viene a cambiarlas. Las últimas no son tan viejas.' }); build('trolltomb', TX, TZ, 0.5);
  arenas.push({ id: 'foso', name: 'Foso de los trolls', x: FX, y: 22, z: FZ, r: 12, waves: [
    [{ type: 'armadillo', x: -6, z: 6 }, { type: 'armadillo', x: 6, z: 5 }, { type: 'armadillo', x: 0, z: -8 }], [{ type: 'troll', x: 0, z: 7 }, { type: 'eagle', x: 6, z: -3 }, { type: 'eagle', x: -6, z: -3 }, { type: 'armadillo', x: -7, z: 5 }], [{ type: 'troll', x: -6, z: 5 }, { type: 'troll', x: 6, z: 5 }, { type: 'armadillo', x: 0, z: 9 }, { type: 'armadillo', x: 0, z: -9 }, { type: 'eagle', x: 0, z: 0 }],
  ] }); build('trollring', FX, FZ, 0.6); chest('foso', FX - 10.4, FZ + 2, PI / 2, { gives: 'heart', coins: 60, lock: 'arena:foso' });

  // --- Nido del Escorpión ---
  build('nesthall', NEST.x, NEST.z, 0.2); for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2, r = NEST.eye + 6.5; solids.push({ x: NEST.x + Math.sin(a) * r, y: NEST.roof + 0.6, z: NEST.z + Math.cos(a) * r, w: 8.4, h: 1.8, d: 13, yaw: a, kind: 'stone' }); }
  arenas.push({ id: 'escorpion', name: 'Escorpión gigante', x: NEST.x, y: NEST.y, z: NEST.z, r: 19.4, boss: 'La arena respira muy despacio', waves: [[{ type: 'scorpion', x: 0, z: 0, elite: true }]] }); prop('amulet', 'arena', NEST.x + 1, NEST.z + 16, { color: '#e8b04a', needs: 'arena:escorpion' }); chest('escorpion', NEST.x - 12, NEST.z + 12, 2.4, { gives: 'mana', coins: 100, lock: 'arena:escorpion' });
  prop('inspect', 'huellas', -376, -348, { name: 'Pisadas borradas', r: 2.6, text: 'Las huellas de una caravana entera bajan hasta aquí y se acaban. No hay huellas de vuelta. Del fondo sale un ruido de pinzas, tranquilo, como de alguien que teje.' });

  // --- Más allá de la Costilla: la costa ---
  prop('drift', 'costa', -482, -398, { yaw: PI / 2 - 0.1, r: 6.2, h: 6.5 }); foe('troll', -516, -404); foe('eagle', -530, -420, { y: 34 }); foe('armadillo', -508, -366); foe('armadillo', -524, -358); foe('eagle', -526, -346, { y: 32 });
  build('seaarch', AX, AZ, PI / 2); for (const q of [-1, 1]) post(AX, height(AX, AZ + q * 5), AZ + q * 5, 1.5, 9, false); solids.push({ x: AX - 3.4, y: 12, z: AZ, w: 40, h: 16, d: 1.4, yaw: PI / 2, kind: 'stone' }); prop('inspect', 'paso-puerto', AX + 1.6, AZ, { name: 'Arco de Salitre', r: 4.6, text: 'Un arco de piedra con un farol apagado. Detrás no hay camino: hay niebla, y es de las que empujan. Dentro suena una campana de barco. Dos toques. Luego, muy lejos, un cañón.' });
  prop('shell', 'cala', VX + 4, VZ + 6); chest('cala', VX + 3, VZ - 8, 0.6, { gives: 'heart', coins: 70 }); prop('inspect', 'botella', VX - 1.5, VZ + 1, { name: 'Botella con un papel', r: 2.2, text: '«Si oís cañones, no son truenos. Si oís cantar, no contestéis. Y si encontráis esto, llegáis tarde a la fiesta, pero todavía queda fiesta». Firma una ese, muy redonda, con un sol dibujado al lado.' });
  prop('inspect', 'mirador-mar', MX - 5, MZ + 1, { name: 'Catalejo de latón', r: 2.4, text: 'Se ve el puerto. O se vería: la niebla solo deja asomar los palos de los barcos. Ninguno se mueve, y todos tienen las velas puestas. En el más grande hay una luz verde que va y viene.' }); build('spyglass', MX - 5.6, MZ + 0.6, -PI / 2); chest('mirador-mar', MX + 3, MZ - 6, 1, { gives: 'mana', coins: 60 });

  // --- Monolitos: agujas de arenisca sueltas, para orientarse ---
  for (const [x, z, r, h] of [[-282, -300, 2.6, 13], [-276, -306, 1.7, 8], [-240, -482, 3, 16], [-286, -446, 1.8, 9], [-262, -540, 2.6, 12], [-352, -386, 2, 9], [-430, -390, 2.6, 9], [-424, -386, 1.6, 7], [-452, -466, 2.8, 7], [-376, -520, 2, 9], [-348, -354, 2.2, 10], [-402, -204, 3, 15], [-344, -250, 1.8, 8], [-428, -210, 2, 10], [-520, -500, 3, 15], [-500, -300, 2.6, 13], [-522, -286, 1.8, 8], [-536, -300, 2.2, 10]] as const) { build('monolith', x, z, x, { r, h }); post(x, height(x, z) - 1, z, r, h + 1, false, 'sandstone'); }

  // --- Casetas, pared arañada, mesas ---
  vault('salazon', -270, -490, -1.2, 'rust', { gives: 'mana', coins: 50 }); vault('espejismo', -418, -234, 2.6, 'veil', { gives: 'heart', coins: 60 }); vault('pararrayos', -450, -386, -2.2, 'volt', { gives: 'mana', coins: 60 }); vault('espolon', -258, -240, 2.2, 'thornlock', { gives: 'heart', coins: 60 }); vault('ostra', -508, -474, 0.9, 'crack', { gives: 'mana', coins: 60 }); tower('paramo', -424, -522, 0.7, 15, { gives: 'heart', coins: 80 });
  table('Ladera del volcán', SX + 3, SZ + 3, 1.2); table('Borde del cañón', -292, -410, 0.6); table('Campamento troll', -374, -416, 1.3); table('Barco varado', -378, -258, 2.2); table('Nido del escorpión', -372, -362, 0.8); table('Camino de la costa', -516, -404, 1.6);

  // Los que nacen en el suelo, por la altura del suelo (hay techos encima)
  const own_ = (q: { x: number; z: number }) => Math.abs(q.x - CX) < HALF && Math.abs(q.z - CZ) < HALF; for (const s of spawns) if (own_(s) && s.y === undefined) s.y = height(s.x, s.z) + 0.1;

  // --- Cardones, dragos y troncos secos ---
  const clear: [number, number, number][] = [[SX, SZ, 17], [KX, KZ, 27], [WX, WZ, 19], [HX, HZ, 18], [LX, LZ, 17], [FX, FZ, 18], [TX, TZ, 11], [MX, MZ, 10], [VX, VZ, 15], [NEST.x, NEST.z, 31], [AX, AZ, 12]];
  for (const p of props) if (own_(p) && p.kind !== 'wisp') clear.push([p.x, p.z, 5]); for (const s of spawns) if (own_(s)) clear.push([s.x, s.z, 3]); for (const t of o.tables) if (own_(t)) clear.push([t.x, t.z, 4]); for (const b of o.buildings) if (own_(b)) clear.push([b.x, b.z, 5]);
  const step = 7;
  for (let i = 0; i < SIZE / step; i++) for (let j = 0; j < SIZE / step; j++) {
    const x = CX - HALF + (i + 0.15 + 0.7 * hash(i + 1831, j + 7203)) * step, z = CZ - HALF + (j + 0.15 + 0.7 * hash(i + 3217, j + 1759)) * step, e = Math.max(x - CX, Math.abs(z - CZ)); if (e > 187 || x > CX + HALF - 5) continue;
    const far = e > 156, grove = smooth(clamp((noise(x / 26 + 191, z / 26 + 139) - 0.38) * 2.6, 0, 1)), sand = paint(x, z).forest, q0 = hash(i + 6340, j + 4971); if (q0 > (far ? 0.22 : sand > 0.5 ? 0.05 : 0.05 + 0.3 * grove)) continue;
    if (outDist(x, z) < 6.5 || burrowAt(x, z).d < 7 || Math.abs(x - riftX(z)) < 21 && Math.abs(x - riftX(z)) > 12 || !far && !roomy(trees, x, z) || clear.some(([a, b, q]) => Math.hypot(x - a, z - b) < q)) continue;
    const y = height(x, z), sl = Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3; if (sl > (far ? 1 : 0.55) || y < SEA + 1.4) continue;
    const q = hash(i + 1357, j + 3767), low = y < 12 && x > -340, kind: TreeKind = low ? (q < 0.6 ? 'cardon' : 'bare') : q < 0.5 ? 'cardon' : q < 0.84 ? 'drago' : 'bare'; trees.push({ x, y: y - 0.1, z, s: (far ? 0.85 : 0.9) + hash(i + 1915, j + 2898) * 0.45, yaw: q * 40, kind });
  }
  for (const t of trees) if (own_(t) && Math.max(Math.abs(t.x - CX), Math.abs(t.z - CZ)) < 184) post(t.x, t.y - 0.5, t.z, (t.kind === 'cardon' ? 0.55 : 0.42) * t.s, t.kind === 'cardon' ? 6 : 5, true, 'bark');
  return { id: 'paramo', name: 'Páramo rocoso', cx: CX, cz: CZ, node, height, paint, water: seaAt };
}
