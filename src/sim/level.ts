// Campo de pruebas de la fase 1: datos del escenario. La física y el render
// leen lo mismo, así que lo que se ve es exactamente lo que se pisa.
import { clamp, smooth, type V3 } from '../core/math.ts';
import type { Physics } from './physics.ts';

export type Kind = 'stone' | 'dark' | 'gold' | 'red' | 'light' | 'shelf' | 'moss' | 'wood' | 'bark' | 'rock' | 'lily' | 'jelly' | 'basalt' | 'sandstone';
export interface Block { x: number; y: number; z: number; w: number; h: number; d: number; yaw?: number; pitch?: number; roll?: number; kind: Kind }
export interface Pillar { x: number; y: number; z: number; r: number; h: number; kind: Kind }
export interface Hazard { kind: 'spike' | 'lava' | 'water'; x: number; z: number; w: number; d: number; y: number; /** Mar abierto, no charca. */ sea?: boolean }
export type EnemyType = 'patroller' | 'wolf' | 'shooter' | 'treant' | 'spider' | 'spiderling' | 'fairy' | 'frog' | 'blackFairy' | 'orc' | 'moth' | 'fencer' | 'goblin' | 'greenSlime' | 'bug' | 'scrapbot' | 'sparkgob' | 'mecha' | 'bramble' | 'vinetreant' | 'palegob' | 'witch' | 'cage' | 'lizard' | 'golem' | 'hyena' | 'fatlizard' | 'armadillo' | 'troll' | 'eagle' | 'scorpion' | 'pirata' | 'canonero' | 'pirana' | 'tiburon' | 'sunny' | 'bat' | 'ghost' | 'armor' | 'conde' | 'marioneta' | 'sombra' | 'mascara' | 'payaso' | 'titere' | 'frasco' | 'cepillo' | 'gato';
/** `camp`: grupo que, al vencerlo entero, no vuelve y abre su cofre. */
export interface Spawn { type: EnemyType; x: number; z: number; y?: number; camp?: string; summoned?: boolean;
  /** No aparece si la partida ya tiene esta marca. */ unless?: string;
  /** Versión enorme; `arena`: lo ha traído una sala de desafío. */ elite?: boolean; arena?: string;
  /** Slime pequeño, salido de otro: la sala no acaba hasta vencerlo. */ split?: boolean;
  /** Zarza de una mecha: rebrota enseguida. */ fuse?: boolean }
/** Sala de desafío: al entrar se cierra y llegan oleadas. */
export interface ArenaDef { id: string; name: string; x: number; y: number; z: number; r: number; waves: { type: EnemyType; x: number; z: number; y?: number; elite?: boolean }[][]; /** Marca necesaria para que se cierre. */ needs?: string; /** Hasta dónde hay que entrar para que empiece (si no, casi todo el radio). */ enter?: number; /** Duelo amistoso: perderlo no tumba a nadie. Es el subtítulo del rótulo. */ text?: string; /** Los enemigos de alrededor vuelven a su sitio al empezar: aquí solo pelean los de la sala. */ alone?: boolean; /** Jefe: subtítulo del rótulo y barra de vida grande. */ boss?: string; /** Subtítulo del rótulo, si no es un jefe. */ sub?: string }
export interface Table { name: string; x: number; y: number; z: number; yaw: number; /** Cristal de protección que la guarda. */ crystal?: Crystal }
/** En qué va el cristal: torre con tienda, arco, aguja de roca, incrustado en un muro o en un árbol, tocón o altar. */
export type CrystalKind = 'torre' | 'arco' | 'aguja' | 'muro' | 'arbol' | 'tocon' | 'altar';
/** `y`: suelo de su base; `cy`: altura del centro del cristal sobre ella; `s`: media altura del cristal; `r`: hasta dónde no se acercan los monstruos. */
export interface Crystal { kind: CrystalKind; x: number; y: number; z: number; yaw: number; cy: number; s: number; r: number; land: string }
export interface Sign { x: number; y: number; z: number; title: string; text: string }
/** `y`: solo por encima de esa altura (copas…). */
export interface Zone { name: string; x: number; z: number; r: number; y?: number; below?: number }
export type TreeKind = 'oak' | 'tall' | 'pine' | 'blossom' | 'autumn' | 'cypress' | 'bare' | 'luna' | 'lila' | 'mangle' | 'sauce' | 'chicle' | 'menta' | 'espino' | 'rosal' | 'brasa' | 'cardon' | 'drago' | 'palmera' | 'olivo';
export interface Tree { x: number; y: number; z: number; s: number; yaw: number; kind: TreeKind }
export type BuildingType = 'spanbridge' | 'thicket' | 'cottage' | 'tavern' | 'stall' | 'mill' | 'fountain' | 'arch' | 'bridge' | 'greatTree' | 'fallenTrunk' | 'ruins' | 'roots' | 'caldron' | 'counter' | 'passage' | 'nest' | 'fence' | 'lamp' | 'quarry' | 'block' | 'signpost' | 'vault' | 'ruinhouse' | 'belfry' | 'well' | 'aqueduct' | 'crypt' | 'grave' | 'palisade' | 'watchtower' | 'tent' | 'bonfire' | 'totem' | 'castle' | 'watchruin' | 'hay' | 'scarecrow' | 'cart' | 'brokenbridge' | 'mushhouse' | 'lightfount' | 'bloomlamp' | 'dewtree' | 'bigshroom' | 'chrysalis' | 'moonarch' | 'crystals' | 'moonstones' | 'boat' | 'thorngate' | 'duelring' | 'stilthouse' | 'dock' | 'boardwalk' | 'mangrove' | 'biglog' | 'stump' | 'vent' | 'umbrella' | 'lectern' | 'mudcave' | 'mudpillar' | 'gobhut' | 'gobtower' | 'cauldron' | 'workgate' | 'scrapheap' | 'conveyor' | 'goblincrane' | 'rainbench' | 'slimedome' | 'slimeinn' | 'jellyfount' | 'flask' | 'bigbook' | 'bubblevent' | 'crusher' | 'workshop' | 'cable' | 'starthoop' | 'rosebush' | 'hedge' | 'roundstone' | 'stems' | 'thornhall' | 'elfhouse' | 'rosetemper' | 'elflamp' | 'dwarfforge' | 'dwarfhouse' | 'hatchery' | 'brazier' | 'dwarfstatue' | 'lavacanal' | 'minegate' | 'minetunnel' | 'volcano' | 'railway' | 'fireshrine' | 'bonepile' | 'magmahall' | 'oldforge' | 'obsidian' | 'clawtower' | 'saltcart' | 'ropebridge' | 'needle' | 'shipwreck' | 'whale' | 'nesthall' | 'burrow' | 'trollhut' | 'trolldeck' | 'trollpot' | 'trolltomb' | 'trollring' | 'niche' | 'lane' | 'seaarch' | 'eaglenest' | 'spyglass' | 'monolith' | 'seagate' | 'barricade' | 'seahouse' | 'anchorstone' | 'customs' | 'fishhall' | 'quay' | 'bollard' | 'pier' | 'raft' | 'oldpier' | 'skiff' | 'slipway' | 'rig' | 'rigbridge' | 'dockforge' | 'saltpan' | 'saltheap' | 'saltshed' | 'saltmill' | 'lighthouse' | 'breakwater' | 'fishrod' | 'battery' | 'beachbar' | 'barrels' | 'galleon' | 'sunkship' | 'reefarch' | 'siphon' | 'theater' | 'coachgate' | 'showarch' | 'postercolumn' | 'fairlamp' | 'ticketbooth' | 'showfountain' | 'carousel' | 'bigtent' | 'fairstall' | 'wagon' | 'topiary' | 'lairhouse' | 'witchhouse';
export interface Building { type: BuildingType; x: number; y: number; z: number; yaw: number; s?: number; color?: string; roof?: string; len?: number; sign?: string; w?: number; h?: number; d?: number; r?: number }
export interface PropDef {
  kind: 'chest' | 'heart' | 'mana' | 'score' | 'ingredient' | 'crystal' | 'bell' | 'bounce' | 'wind' | 'wisp' | 'amulet' | 'magicDoor' | 'shop' | 'inspect' | 'anchor' | 'rubble' | 'web' | 'slab' | 'anvil' | 'gem' | 'rust' | 'veil' | 'portcullis' | 'relic' | 'townbell' | 'seed' | 'lantern' | 'racer' | 'mist' | 'fount' | 'mudbridge' | 'crack' | 'piece' | 'croaker' | 'pond' | 'volt' | 'workdoor' | 'arc' | 'coil' | 'bubble' | 'page' | 'hoops' | 'hopper' | 'flask' | 'mecha' | 'ember' | 'root' | 'thornlock' | 'thorndoor' | 'memory' | 'tomb' | 'temper' | 'hat' | 'minedoor' | 'plug' | 'cart' | 'cartstop' | 'nest' | 'cria' | 'geyser' | 'clawwall' | 'breach' | 'bonegate' | 'boulder' | 'drift' | 'shell' | 'pins' | 'ball' | 'customs' | 'diary' | 'bottle' | 'beacon' | 'fogbank' | 'shipdoor' | 'shipgun' | 'helm' | 'keepdoor' | 'clock' | 'tictac' | 'stagedoor' | 'trapdoor' | 'tramoya' | 'spot' | 'rope' | 'cartel' | 'cerrojo' | 'casita' | 'remedio' | 'olla' | 'jaula' | 'zocalo' | 'grifo';
  id: string; x: number; y: number; z: number; yaw?: number;
  coins?: number; gives?: 'heart' | 'mana'; lock?: string; group?: string; v?: number; r?: number; h?: number; path?: V3[]; text?: string; name?: string; needs?: string; color?: string;
}
/** Pieza que se pisa y se mueve cuando la historia tiene su marca (`flag`): recorre `ride`, se coloca en `slide` o gira (`spin`). `y` es la altura que se pisa. */
export interface LiftDef { id: string; kind: 'escalon' | 'lampara' | 'libro' | 'montacargas' | 'engranaje' | 'arbol' | 'tronco' | 'ola' | 'barco' | 'escollo' | 'torrecilla' | 'luna' | 'contrapeso' | 'noria' | 'tiovivo' | 'hoja' | 'sarten' | 'platillo' | 'tren'; x: number; y: number; z: number; w: number; h: number; d: number; yaw: number; pitch?: number; round?: boolean; flag: string; ride?: { to: V3; via?: V3; every: number; rest: number }; slide?: V3; spin?: number;
  /** Decorado: baja del telar cuando toca su acto y, si no, no está. */ set?: string; /** Cabina de noria: radio, ángulo de salida, segundos por vuelta y eje del plano. */ orbit?: { r: number; a: number; every: number; ax: number; az: number } }
export interface NpcDef { id: string; name: string; look: string; x: number; y: number; z: number; yaw: number; voice?: string }
/** Qué hay pintado en el suelo (0…1). */
export interface Paint { path: number; stone: number; grass: number; forest: number }

/** Trozo de continente de 384 m con su propio relieve. Las vecinas coinciden en el borde. */
export interface Region {
  id: string; name: string; cx: number; cz: number;
  /** Lado (m) y alturas de los nudos, cada `CELL` metros. */ size: number; grid: Float32Array;
  node(ix: number, iz: number): number; height(x: number, z: number): number; paint(x: number, z: number): Paint;
  /** Altura del agua en ese punto, o -99. */
  water(x: number, z: number): number;
  /** Barro que frena (0…1). */ mud?(x: number, z: number): number;
  /** Gelatina amarilla que acelera (0…1). */ slick?(x: number, z: number): number;
  /** Altura de la lava en ese punto, o -99. */ lava?(x: number, z: number): number;
}

export interface Level {
  name: string; size: number; cells: number;
  height(x: number, z: number): number;
  /** Altura en un nudo de la rejilla. */
  node(ix: number, iz: number): number;
  blocks: Block[]; pillars: Pillar[]; hazards: Hazard[]; spawns: Spawn[]; tables: Table[]; signs: Sign[]; zones: Zone[];
  start: V3 & { yaw: number };
  /** 'gris': campo de pruebas; 'mundo': Brisaclara y el Bosque mágico. */
  style: 'gris' | 'mundo';
  /** Muros invisibles a esta distancia del centro. */
  limit: number;
  /** Cuerpos invisibles (los modelos se dibujan aparte). `thin`: la cámara los ignora. */
  solids: Block[]; posts: (Pillar & { thin?: boolean })[];
  trees: Tree[]; buildings: Building[]; props: PropDef[]; npcs: NpcDef[];
  arenas: ArenaDef[]; lifts: LiftDef[];
  paint(x: number, z: number): Paint;
  /** Regiones del continente (vacío en el campo de pruebas). */
  regions: Region[]; region(x: number, z: number): Region | null; water(x: number, z: number): number; mud(x: number, z: number): number; slick(x: number, z: number): number; lava(x: number, z: number): number;
  /** ¿Se pasa a pie de una tierra a la otra? */ joined(a: Region, b: Region): boolean;
  /** ¿Está dentro de los límites del mundo? */
  inside(x: number, z: number): boolean;
}
export const PLAIN = { style: 'gris' as const, limit: 92, solids: [], posts: [], trees: [], buildings: [], props: [], npcs: [], arenas: [], lifts: [], paint: () => ({ path: 0, stone: 0, grass: 0, forest: 0 }), regions: [], region: () => null, water: () => -99, mud: () => 0, slick: () => 0, lava: () => -99, joined: () => false, inside: (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < 92 };

const SIZE = 192, CELLS = 128, CELL = SIZE / CELLS;
/** 1 dentro del círculo, 0 fuera, con borde suave. */
export const disc = (x: number, z: number, cx: number, cz: number, r: number, soft: number): number => { const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz, R = r + soft; if (d2 >= R * R) return 0; if (d2 <= r * r) return 1; return smooth((R - Math.sqrt(d2)) / soft); };
/** 1 dentro del rectángulo, 0 fuera. */
export const rect = (x: number, z: number, cx: number, cz: number, w: number, d: number, soft: number) =>
  smooth(clamp((w / 2 + soft - Math.abs(x - cx)) / soft, 0, 1)) * smooth(clamp((d / 2 + soft - Math.abs(z - cz)) / soft, 0, 1));

function terrain(x: number, z: number): number {
  const hills = 1.5 + Math.sin(x * 0.075 + 1) * Math.cos(z * 0.066) * 1.6 + Math.sin(x * 0.16 + z * 0.12) * 0.5;
  // Zonas llanas a cota 0.
  const flat = Math.max(
    disc(x, z, 0, -52, 15, 10), disc(x, z, 0, 0, 21, 9), rect(x, z, -46, -12, 40, 48, 8),
    rect(x, z, 0, -76, 150, 9, 5), rect(x, z, 34, -44, 24, 22, 6), rect(x, z, 0, -26, 9, 34, 8), rect(x, z, -24, 34, 24, 20, 6), rect(x, z, 20, -24, 13, 13, 5));
  let h = hills * (1 - flat);
  // Meseta de los tiradores, al norte.
  h = h * (1 - disc(x, z, 4, 58, 19, 5)) + 5.5 * disc(x, z, 4, 58, 19, 5);
  // Fosas (pinchos y lava): el peligro queda por debajo del suelo, nunca encima.
  h -= 2.4 * rect(x, z, 20, -24, 7, 7, 1.5);
  h -= 2 * rect(x, z, -24, 34, 15, 12, 1.5);
  // Montañas del borde.
  const e = Math.max(Math.abs(x), Math.abs(z));
  return h + 13 * smooth(clamp((e - 82) / 13, 0, 1)) * (1 + 0.35 * Math.sin(x * 0.09) * Math.cos(z * 0.11 + 1));
}

const node = (ix: number, iz: number) => terrain(ix * CELL - SIZE / 2, iz * CELL - SIZE / 2);
/** Altura interpolada sobre la misma rejilla que usa la física. */
function height(x: number, z: number): number {
  const fx = clamp((x + SIZE / 2) / CELL, 0, CELLS - 0.001), fz = clamp((z + SIZE / 2) / CELL, 0, CELLS - 0.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  return (node(ix, iz) * (1 - u) + node(ix + 1, iz) * u) * (1 - v) + (node(ix, iz + 1) * (1 - u) + node(ix + 1, iz + 1) * u) * v;
}

export function buildTestLevel(): Level {
  const blocks: Block[] = [], pillars: Pillar[] = [], signs: Sign[] = [];
  /** Bloque apoyado en y0. */
  const on = (x: number, y0: number, z: number, w: number, h: number, d: number, kind: Kind = 'stone', yaw = 0) => blocks.push({ x, y: y0 + h / 2, z, w, h, d, kind, yaw });

  // --- Circuito de saltos (oeste): alturas crecientes y torre con mirador ---
  [1.5, 3, 4, 7, 9].forEach((h, i) => on(-31, 0, -30 + i * 7, 5, h, 4, i % 2 ? 'stone' : 'light'));
  on(-54, 0, -8, 9, 24, 9, 'dark');
  const ring: [number, number][] = [[-46.5, -14], [-46.5, -7], [-47, 0], [-54, 0.5], [-61.5, 0], [-61.5, -8], [-61, -16], [-54, -16.5]];
  ring.forEach(([x, z], i) => on(x, 2.2 + i * 2.9 - 0.6, z, 5, 0.6, 5, i % 2 ? 'gold' : 'light'));
  on(-54, 24, -8, 11, 0.5, 11, 'gold');
  // Pared alta para probar el salto alto cargado
  on(-38, 0, 6, 8, 10, 3, 'red');

  // --- Arena central: pilares bajos ---
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    pillars.push({ x: Math.sin(a) * 21, y: 1.6, z: Math.cos(a) * 21, r: 0.9, h: 3.2, kind: i % 2 ? 'gold' : 'stone' });
  }
  // --- Subida a la meseta (norte) ---
  blocks.push({ x: 4, y: 2.45, z: 34, w: 9, h: 0.8, d: 15.5, pitch: -0.375, kind: 'light' });
  on(-6, 5.5, 57, 5, 1.4, 1, 'stone', 0.4); on(12, 5.5, 62, 5, 1.4, 1, 'stone', -0.5); on(4, 5.5, 68, 6, 4, 2, 'dark');

  // --- Casa en ruinas (este): prueba de cámara en espacios cerrados ---
  const hx = 34, hz = -44;
  on(hx - 7, 0, hz, 0.8, 5, 14, 'stone'); on(hx + 7, 0, hz, 0.8, 5, 14, 'stone'); on(hx, 0, hz - 7, 14.8, 5, 0.8, 'stone');
  on(hx - 4.8, 0, hz + 7, 5.2, 5, 0.8, 'stone'); on(hx + 4.8, 0, hz + 7, 5.2, 5, 0.8, 'stone'); on(hx, 3.6, hz + 7, 4.6, 1.4, 0.8, 'stone');
  on(hx, 5, hz, 15.6, 0.5, 15.6, 'red'); on(hx, 0, hz - 1, 0.8, 5, 6, 'stone');

  // --- Recta de velocidad (sur) con muros en los extremos ---
  on(-74, 0, -76, 1.5, 5, 9, 'red'); on(74, 0, -76, 1.5, 5, 9, 'red');
  for (let x = -60; x <= 60; x += 20) { on(x, 0, -82, 1, 2.4, 1, 'gold'); on(x, 0, -70, 1, 2.4, 1, 'gold'); }

  // --- Lava: columnas para cruzar ---
  [[-29, 30], [-25.5, 34], [-22, 37.5], [-19, 33]].forEach(([x, z]) => pillars.push({ x, y: -0.7, z, r: 1.3, h: 2.6, kind: 'dark' }));
  // Muros invisibles en la cima de las montañas: nadie sale del campo.

  const sign = (x: number, z: number, title: string, text: string, y = 0) => signs.push({ x, y: height(x, z) + y, z, title, text });
  sign(-5, -44, 'Moverse', '{move} moverse · {jump} saltar, dos veces en el aire · {dash} dash; sigue corriendo para esprintar');
  sign(6, -34, 'Pelear', '{attack} combo de tres · mantén {attack} y suelta: media luna · {magic} magia · {special} escudo');
  sign(-7, -20, 'Enfoque', 'En combate apunta solo; toca {focus} para fijar a uno. Con {focus} mantenida: {attack} golpe alto (abajo en el aire), {magic} escudo mágico, {special} explosión, {jump} salto alto');
  sign(-26, -34, 'Saltos', 'Mantén {focus} + {jump}, espera y suelta: salto alto. La torre tiene un mirador');
  sign(15, -30, 'Pinchos', 'En el aire, {focus} + {attack} golpea hacia abajo y rebota, también sobre pinchos');
  sign(-14, 24, 'Lava', 'Las columnas permiten cruzar; el rebote también');
  sign(6, -69, 'Recta de velocidad', 'Esprinta y pulsa {dash} a tope: patineta de escudo. {jump} salta sobre ella');
  sign(27, 0, 'Lobos', 'Cuando el lobo brilla va a morder: golpéalo justo entonces para hacer un parry');
  sign(10, 26, 'Tiradores', 'Arriba disparan de lejos. {special} para los proyectiles; el escudo mágico los devuelve');

  return {
    ...PLAIN, name: 'Campo de pruebas', size: SIZE, cells: CELLS, height, node, blocks, pillars, signs,
    hazards: [
      { kind: 'spike', x: 20, z: -24, w: 8.5, d: 8.5, y: -1.7 },
      { kind: 'lava', x: -24, z: 34, w: 17, d: 14, y: -0.9 },
    ],
    spawns: [
      { type: 'patroller', x: -8, z: 6 }, { type: 'patroller', x: 9, z: -3 }, { type: 'patroller', x: 1, z: 11 },
      { type: 'wolf', x: 46, z: 8 }, { type: 'wolf', x: 54, z: 16 }, { type: 'wolf', x: 50, z: -4 },
      { type: 'shooter', x: -5, z: 60 }, { type: 'shooter', x: 13, z: 58 },
    ],
    tables: [
      { name: 'Mesa del campamento', x: 7, y: 0, z: -52, yaw: -1.2 },
      { name: 'Mesa de la arena', x: -15, y: 0, z: -14, yaw: 0.8 },
      { name: 'Mesa del mirador', x: -54, y: 24.5, z: -5, yaw: 0 },
    ],
    zones: [
      { name: 'Campamento', x: 0, z: -52, r: 16 }, { name: 'Arena central', x: 0, z: 0, r: 22 }, { name: 'Circuito de saltos', x: -46, z: -12, r: 24 },
      { name: 'Pradera de los lobos', x: 50, z: 6, r: 24 }, { name: 'Meseta de los tiradores', x: 4, z: 58, r: 21 },
      { name: 'Casa en ruinas', x: 34, z: -44, r: 10 }, { name: 'Foso de lava', x: -24, z: 34, r: 12 },
    ],
    start: { x: 0, y: 0, z: -56, yaw: 0 },
  };
}

export function addToPhysics(l: Level, ph: Physics): void {
  if (l.regions.length) for (const r of l.regions) ph.heightfield(r.size / 1.5, r.size, r.node, r.cx, r.cz); else ph.heightfield(l.cells, l.size, l.node);
  for (const b of l.blocks) ph.box(b, b.w, b.h, b.d, b.yaw, b.pitch);
  for (const p of l.pillars) ph.cylinder(p, p.r, p.h);
  for (const b of l.solids) ph.box(b, b.w, b.h, b.d, b.yaw, b.pitch, b.roll);
  for (const p of l.posts) ph.cylinder(p, p.r, p.h, p.thin);
  // Muros invisibles donde se acaba el continente.
  if (!l.regions.length) for (const s of [-1, 1]) { ph.box({ x: s * (l.limit + 1), y: 40, z: 0 }, 2, 160, l.size); ph.box({ x: 0, y: 40, z: s * (l.limit + 1) }, l.size, 160, 2); }
  for (const r of l.regions) for (const s of [-1, 1]) for (const wide of [true, false]) {
    // Cada lado, menos el tramo que comparte con una vecina a la que se puede pasar
    const H = r.size / 2, E = H - 5, c = wide ? r.cz : r.cx, open = l.regions.filter((q) => q !== r && l.joined(r, q) && Math.abs((wide ? q.cx - r.cx : q.cz - r.cz) * s - H - q.size / 2) < 1).map((q) => { const m = wide ? q.cz : q.cx; return [Math.max(c - H, m - q.size / 2), Math.min(c + H, m + q.size / 2)]; }).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
    const put = (a: number, b: number) => { if (b - a > 0.5) ph.box(wide ? { x: r.cx + s * E, y: 40, z: (a + b) / 2 } : { x: (a + b) / 2, y: 40, z: r.cz + s * E }, wide ? 2 : b - a, 160, wide ? b - a : 2); }; let at = c - H; for (const [a, b] of open) { put(at, a); at = b; } put(at, c + H);
  }
  ph.commit();
}

const inside = (h: Hazard, p: { x: number; z: number }, m: number) => Math.abs(p.x - h.x) < h.w / 2 + m && Math.abs(p.z - h.z) < h.d / 2 + m;
/** Altura del agua en un punto (-99 si no hay). */
export function surface(l: Level, x: number, z: number): number { let y = l.water(x, z); if (y < -90) for (const h of l.hazards) if (h.kind === 'water' && inside(h, { x, z }, 0)) y = Math.max(y, h.y); return l.height(x, z) > y ? -99 : y; }
/** ¿Hay un peligro en ese punto del suelo? (para no pisarlo ni guardarlo como sitio seguro) */
export function hazardNear(l: Level, p: V3, margin = 0): boolean {
  return l.hazards.some((h) => {
    if (h.kind === 'lava' && l.regions.length) { if (!inside(h, p, margin) || p.y > h.y + 5 || p.y < h.y - 4) return false; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + a * margin, z = p.z + b * margin, y = l.lava(x, z); if (y > -90 && l.height(x, z) < y - 0.1) return true; } return false; }
    if (h.kind !== 'water') return inside(h, p, margin) && Math.abs(p.y - h.y) < 4;
    if (!inside(h, p, margin) || p.y > h.y + 2.5) return false;
    // Agua honda en el propio punto o en el margen.
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (l.height(p.x + a * margin, p.z + b * margin) < h.y - 0.7) return true;
    return false;
  });
}
export function hazardAt(l: Level, p: V3, margin = 0, swims = false): Hazard | null {
  return l.hazards.find((h) => !(swims && h.kind === 'water') && inside(h, p, margin) && (h.kind !== 'lava' || !l.regions.length || l.lava(p.x, p.z) > -90) && p.y < h.y + (h.kind === 'water' ? -0.95 : 0.25) && p.y > h.y - 5) ?? null;
}
