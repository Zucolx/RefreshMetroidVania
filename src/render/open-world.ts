// Mundo abierto: reúne suelo, árboles, edificios, agua y cielo, y cambia la luz
// y la niebla según la zona, sin cortes.
import { KEEP, wingAt, type Wing } from '../data/castle.ts';
import { roomAt, STAGEHOUSE } from '../data/theater.ts';
import { cellAt, SIGHT } from './theater-sight.ts';
import { lairAt } from '../data/lair.ts';
import { DEN } from './lair-sight.ts';
import { ROOM_IDS } from './lair-view.ts';
import { HALLS } from './theater-view.ts';
import { belowDecks, FLOORS, toShip } from '../data/galleon.ts';
import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/math.ts';
import { BP } from '../data/bog.ts';
import { GP, LANTERNS } from '../data/glade.ts';
import { COILS, SP } from '../data/slimes.ts';
import { LAIR, TP } from '../data/thorn.ts';
import { gorge as gorgeX, VP } from '../data/valley.ts';
import { landWeights } from '../data/borders.ts';
import { FP, LAIR as MAGMA, TUNNEL, VC } from '../data/forge.ts';
import { PLACES } from '../data/world.ts';
import type { Level, Region } from '../sim/level.ts';
import { Buildings } from './buildings.ts';
import { Decor } from './decor.ts';
import { Ground, waterMesh } from './ground.ts';
import { CalamitySky } from './calamity.ts';
import { Rain } from './paint-view.ts';
import { Petals } from './petals.ts';
import { burrowAt, BURROW, NEST, riftX } from '../data/moor.ts';
import { Cinders } from './cinders.ts';
import { Dust } from './dust.ts';
import { HP } from '../data/harbor.ts';
import { nestTime } from './moor-buildings.ts';
import { Sea, seaU } from './sea.ts';
import { kindle, lavaMesh, lavaTime } from './forge-buildings.ts';
import { Sky } from './sky.ts';
import { buildTables } from './tables.ts';
import { heroU } from './toon.ts';
import { Trees, windU } from './trees.ts';
import type { WorldLike } from './world.ts';

interface Mood { fog: string; near: number; far: number; hemi: string; under: string; amb: number; sun: string; power: number; top: string; low: string; /** Color que resalta aquí a un enemigo apuntado. */ aura: string }
type MoodId = 'town' | 'forest' | 'hall' | 'high' | 'dusk' | 'gorge' | 'crypt' | 'castle' | 'glade' | 'dim' | 'cocoon' | 'bog' | 'mire' | 'camp' | 'heart' | 'jelly' | 'shop' | 'thorn' | 'bloom' | 'den' | 'roses' | 'dwarf' | 'ash' | 'crater' | 'magma' | 'moor' | 'rift' | 'dunes' | 'nest' | 'coast' | 'taken' | 'port' | 'fiesta' | 'cenote' | 'hold' | 'keep' | 'still' | 'vault' | 'fair' | 'velvet' | 'boards' | 'wings' | 'cellar' | 'dread' | 'kitchen' | 'burrow' | 'sprouts' | 'potions' | 'lullaby';
const IDS: MoodId[] = ['town', 'forest', 'hall', 'high', 'dusk', 'gorge', 'crypt', 'castle', 'glade', 'dim', 'cocoon', 'bog', 'mire', 'camp', 'heart', 'jelly', 'shop', 'thorn', 'bloom', 'den', 'roses', 'dwarf', 'ash', 'crater', 'magma', 'moor', 'rift', 'dunes', 'nest', 'coast', 'taken', 'port', 'fiesta', 'cenote', 'hold', 'keep', 'still', 'vault', 'fair', 'velvet', 'boards', 'wings', 'cellar', 'dread', 'kitchen', 'burrow', 'sprouts', 'potions', 'lullaby'];
const MOODS: Record<MoodId, Mood> = {
  town: { fog: '#cfe5ef', near: 70, far: 430, hemi: '#e6f1ff', under: '#d3c39c', amb: 1.4, sun: '#fff0cf', power: 2.45, top: '#4a90d8', low: '#d3e9f3', aura: '#ff2f6e' },
  forest: { fog: '#a5d3cc', near: 26, far: 260, hemi: '#cdeee6', under: '#6c9c74', amb: 1.35, sun: '#fff0c6', power: 2.35, top: '#4694c6', low: '#c2e6dd', aura: '#ff2f78' },
  hall: { fog: '#3b7f86', near: 10, far: 120, hemi: '#8fd4da', under: '#2f5a5c', amb: 1.5, sun: '#d2f1f4', power: 1.35, top: '#3a86a8', low: '#8ccac8', aura: '#ffc53a' },
  // Valle: atardecer que no termina
  dusk: { fog: '#e8b592', near: 60, far: 430, hemi: '#f2d6d8', under: '#a88a6c', amb: 1.2, sun: '#ffc487', power: 2.6, top: '#5f5a9a', low: '#f4b98c', aura: '#12e0ff' },
  gorge: { fog: '#b08a8c', near: 24, far: 230, hemi: '#d8c0d4', under: '#7a6670', amb: 1.25, sun: '#ffb27a', power: 1.9, top: '#54508c', low: '#e0a088', aura: '#1ff0d8' },
  crypt: { fog: '#33425e', near: 8, far: 90, hemi: '#8fb4e0', under: '#4a5070', amb: 2.3, sun: '#a8c8ff', power: 0.9, top: '#2a3458', low: '#4a5c84', aura: '#ffb21f' },
  castle: { fog: '#8a7296', near: 45, far: 330, hemi: '#c8b4dc', under: '#5e5068', amb: 1.15, sun: '#ffb494', power: 2.3, top: '#3a3468', low: '#c87a80', aura: '#9dff2e' },
  // Claro de las hadas: noche con luna; más cerrada donde hay un farol sin luz
  glade: { fog: '#55639f', near: 38, far: 340, hemi: '#bcc8ff', under: '#5f709e', amb: 1.85, sun: '#d3deff', power: 1.55, top: '#1b2362', low: '#6675bd', aura: '#ffb52a' },
  dim: { fog: '#33365e', near: 16, far: 185, hemi: '#949ad0', under: '#4c5078', amb: 1.6, sun: '#aeb6e6', power: 1, top: '#14173c', low: '#3a4074', aura: '#ff9a2a' },
  cocoon: { fog: '#63407f', near: 18, far: 150, hemi: '#e2bcf4', under: '#625088', amb: 1.75, sun: '#f2d0ff', power: 1.2, top: '#261a4c', low: '#663f8a', aura: '#7dff5a' },
  // Pantano: llueve siempre; más cerrado en lo hondo, con humo de hogueras en el campamento y luz de agua bajo el mangle
  bog: { fog: '#9dac96', near: 14, far: 205, hemi: '#cfdcd0', under: '#5f6c4c', amb: 1.42, sun: '#e8ead4', power: 1.15, top: '#6d8280', low: '#adbaa4', aura: '#ff2fa0' },
  mire: { fog: '#77866a', near: 8, far: 115, hemi: '#c0d0a4', under: '#5a6444', amb: 1.45, sun: '#dfe8b8', power: 0.95, top: '#5f7468', low: '#8f9d7c', aura: '#ff4fb0' },
  camp: { fog: '#b09a78', near: 16, far: 190, hemi: '#e8d8b4', under: '#7a6444', amb: 1.45, sun: '#ffdca0', power: 1.4, top: '#7c8478', low: '#c4ae88', aura: '#2ff0ff' },
  heart: { fog: '#5f8a80', near: 10, far: 120, hemi: '#b8ecdc', under: '#5a6a58', amb: 1.6, sun: '#d8fff0', power: 1.05, top: '#4f7a74', low: '#7fae9c', aura: '#ff4fb0' },
  // Asentamiento slime: mañana de pasteles recién llovida, y la penumbra caliente del taller
  jelly: { fog: '#d8e6f4', near: 60, far: 420, hemi: '#f2ecff', under: '#c4d4bc', amb: 1.35, sun: '#fff2d8', power: 2.4, top: '#6aa8ea', low: '#ffe2ee', aura: '#ff2f5e' },
  shop: { fog: '#8a7484', near: 26, far: 210, hemi: '#d8c0cc', under: '#6a5a5c', amb: 1.25, sun: '#ffc890', power: 1.85, top: '#4a4a80', low: '#d8a08a', aura: '#2ff0ff' },
  // Bosque espinoso: penumbra rosada; se abre al vencer a la bruja. En su guarida casi es de noche, y en el pueblo siempre es la tarde
  thorn: { fog: '#a98aa6', near: 24, far: 300, hemi: '#d8c0dc', under: '#6f6a6c', amb: 1.45, sun: '#ffc4c0', power: 1.55, top: '#4f4680', low: '#c08aa8', aura: '#2ff0c8' },
  bloom: { fog: '#e6c0c8', near: 46, far: 400, hemi: '#f6dce4', under: '#8f9a7c', amb: 1.4, sun: '#ffe2c0', power: 2.3, top: '#6f86cc', low: '#f8ccd0', aura: '#10c8e8' },
  den: { fog: '#75536f', near: 30, far: 210, hemi: '#dcc4e2', under: '#6e5a5e', amb: 1.7, sun: '#ffc4b0', power: 1.75, top: '#2c2050', low: '#96597f', aura: '#7dff5a' },
  roses: { fog: '#f2d0c0', near: 60, far: 420, hemi: '#fff0e8', under: '#a8b088', amb: 1.35, sun: '#ffdca4', power: 2.5, top: '#5f92d8', low: '#ffdcd0', aura: '#10b8f0' },
  // Fragua y Volcán: tarde de cobre al pie de la montaña, ceniza en las faldas y, dentro, luz que viene de abajo
  dwarf: { fog: '#d0a59a', near: 50, far: 400, hemi: '#f2e0e0', under: '#94786a', amb: 1.4, sun: '#ffcf98', power: 2.3, top: '#5f5a94', low: '#f6b48c', aura: '#10d8ff' },
  ash: { fog: '#b08a82', near: 40, far: 350, hemi: '#e8ccc6', under: '#7c655e', amb: 1.35, sun: '#ffb888', power: 2.1, top: '#4c4066', low: '#e09070', aura: '#14f0e0' },
  crater: { fog: '#6e2e24', near: 30, far: 250, hemi: '#f0b8a0', under: '#d05a30', amb: 2.5, sun: '#ffd0a0', power: 0.35, top: '#2c1420', low: '#8c3420', aura: '#2ff0ff' },
  magma: { fog: '#5c241e', near: 24, far: 170, hemi: '#f4b49a', under: '#d8582c', amb: 2.5, sun: '#ffc090', power: 0.5, top: '#2a1018', low: '#7c2a1a', aura: '#38e8ff' },
  // Páramo: mediodía polvoriento; sombra roja en el cañón, oro en las dunas, penumbra en el nido y aire de mar tras la muralla
  moor: { fog: '#e8c8a0', near: 60, far: 430, hemi: '#fbeada', under: '#b28c66', amb: 1.32, sun: '#ffe4b4', power: 2.55, top: '#4f80b8', low: '#f4dcb6', aura: '#1a7dff' },
  rift: { fog: '#cf9c74', near: 26, far: 270, hemi: '#f4d8bc', under: '#a06e4c', amb: 1.4, sun: '#ffd4a0', power: 2.2, top: '#5f86b4', low: '#eec69a', aura: '#12d8ff' },
  dunes: { fog: '#f2d8a8', near: 50, far: 380, hemi: '#fff2dc', under: '#c8a470', amb: 1.32, sun: '#ffecc2', power: 2.7, top: '#5c90c4', low: '#fae6be', aura: '#1a6dff' },
  nest: { fog: '#8c6c50', near: 18, far: 130, hemi: '#ecd2b0', under: '#8c6a48', amb: 1.75, sun: '#ffe2ae', power: 1.75, top: '#43567a', low: '#b8946c', aura: '#2ff0ff' },
  coast: { fog: '#bfd2d4', near: 40, far: 350, hemi: '#ecf6f6', under: '#94a094', amb: 1.36, sun: '#fff2dc', power: 2.05, top: '#5a92b8', low: '#e0ecea', aura: '#ff2f78' },
  // Puerto Salitre: niebla y luz de ceniza mientras mandan los ahogados; después, mediodía blanco y azul; y una noche de farolillos
  taken: { fog: '#94a6a8', near: 22, far: 235, hemi: '#d4e0e0', under: '#8b938c', amb: 1.5, sun: '#e4ece0', power: 1.35, top: '#5a7280', low: '#aebcbb', aura: '#ff2f78' },
  port: { fog: '#cbe8f2', near: 90, far: 480, hemi: '#eef8ff', under: '#d0c4a0', amb: 1.32, sun: '#fff3d6', power: 2.65, top: '#2f86d8', low: '#dcf2f8', aura: '#ff2f6e' },
  fiesta: { fog: '#3c4a86', near: 44, far: 370, hemi: '#bcc4f4', under: '#6e5a5c', amb: 1.42, sun: '#c0ccff', power: 1.1, top: '#161c52', low: '#5460a8', aura: '#ffb52a' },
  // Dentro del castillo: cálido donde el reloj anda, azul y quieto donde sigue parado, y la cripta
  keep: { fog: '#4a3444', near: 20, far: 130, hemi: '#ffe0c0', under: '#8a6470', amb: 1.75, sun: '#ffc490', power: 0.75, top: '#2c2440', low: '#6a4858', aura: '#2ff0ff' },
  still: { fog: '#3c4668', near: 14, far: 110, hemi: '#b4c8f0', under: '#5c6286', amb: 1.75, sun: '#b0c8ff', power: 0.65, top: '#1e2444', low: '#46527a', aura: '#ff9a2a' },
  vault: { fog: '#2f3850', near: 10, far: 85, hemi: '#a4b8dc', under: '#566080', amb: 1.7, sun: '#ffcf9a', power: 0.55, top: '#1a2036', low: '#3a4664', aura: '#ff9a2a' },
  // Gran Teatro: la avenida en un ocaso rosado, el patio vino y oro, las tablas a oscuras bajo los focos, bastidores y sótano
  fair: { fog: '#b88a94', near: 46, far: 330, hemi: '#f4d0cc', under: '#8a6a6a', amb: 1.32, sun: '#ffc08a', power: 2.35, top: '#4a4a86', low: '#f0a08a', aura: '#2ff0e0' },
  velvet: { fog: '#5a2838', near: 22, far: 130, hemi: '#ffe2c4', under: '#9a5a5c', amb: 1.85, sun: '#ffcf98', power: 0.8, top: '#2c1a2c', low: '#6a3044', aura: '#2ff0ff' },
  boards: { fog: '#3a2638', near: 18, far: 120, hemi: '#f0d4e0', under: '#7a5a68', amb: 1.62, sun: '#ffe0b0', power: 1.15, top: '#1e1628', low: '#4a3048', aura: '#2ff0ff' },
  // El escenario cuando baja el Títere Gigante: todo a oscuras menos él
  dread: { fog: '#1a0a12', near: 10, far: 70, hemi: '#9a7c92', under: '#5a2028', amb: 0.72, sun: '#ffb48a', power: 0.85, top: '#08040a', low: '#1c0a10', aura: '#2ff0ff' },
  wings: { fog: '#4a382e', near: 18, far: 110, hemi: '#ffe0bc', under: '#8a6a50', amb: 1.75, sun: '#ffd09a', power: 0.75, top: '#2a2024', low: '#5a4434', aura: '#2ff0ff' },
  cellar: { fog: '#33262a', near: 9, far: 80, hemi: '#f0c8a8', under: '#6a4a48', amb: 1.6, sun: '#ffb070', power: 0.6, top: '#1a1418', low: '#44302e', aura: '#2ff0ff' },
  // La casa de la bruja: lumbre y vino, serrín, luna verde entre macetas, morado de botica y azul de cuarto de niño
  kitchen: { fog: '#2c1a26', near: 26, far: 150, hemi: '#ffe8d8', under: '#c89a90', amb: 2.5, sun: '#ffc890', power: 0.4, top: '#160e1a', low: '#3a2430', aura: '#2ff0ff' },
  burrow: { fog: '#4a3424', near: 16, far: 90, hemi: '#fff0d8', under: '#c8a078', amb: 2.4, sun: '#ffd09a', power: 0.4, top: '#1a1210', low: '#4a3424', aura: '#2ff0ff' },
  sprouts: { fog: '#1e3a3c', near: 20, far: 120, hemi: '#e4fff4', under: '#8fb8a0', amb: 2.45, sun: '#c8fff0', power: 0.4, top: '#0e1c22', low: '#24464a', aura: '#ff5aa0' },
  potions: { fog: '#241a36', near: 20, far: 120, hemi: '#f0e4ff', under: '#a890c0', amb: 2.5, sun: '#d8c0ff', power: 0.4, top: '#120c1c', low: '#33244a', aura: '#ffb52a' },
  lullaby: { fog: '#3a4a78', near: 26, far: 130, hemi: '#f0f4ff', under: '#b8b0b8', amb: 2.35, sun: '#d0dcff', power: 0.4, top: '#1a2248', low: '#4a5c94', aura: '#ff6ac0' },
  // Bajo cubierta: faroles cálidos en la penumbra
  hold: { fog: '#5a3f34', near: 12, far: 95, hemi: '#ffd8a4', under: '#8a5c40', amb: 1.85, sun: '#ffd0a0', power: 0.7, top: '#2a2030', low: '#6a4a3c', aura: '#2ff0ff' },
  cenote: { fog: '#5fa8a4', near: 14, far: 120, hemi: '#d0f4ec', under: '#5f8f88', amb: 1.7, sun: '#f4fff0', power: 1.6, top: '#4a9ac0', low: '#a8e0d8', aura: '#ff6a2f' },
  high: { fog: '#c6e4ea', near: 60, far: 420, hemi: '#e2f3ff', under: '#8fae7a', amb: 1.15, sun: '#fff0cc', power: 2.45, top: '#4590d4', low: '#d3ebf0', aura: '#ff2f6e' },
};

/** Lo que se dibuja de una región. Se construye por partes, en segundo plano. */
/** Alas del castillo desde las que se ve el campo. */
const OPEN_WINGS = new Set<Wing>(['vestibulo', 'salon', 'almenas']);
/** Lo que dura un presagio, en segundos. */
const OMEN = 7.5;
/** Trozos en que se parte, más o menos, la preparación de una región. */
const CHUNKS = 960;
class RegionView {
  readonly group = new THREE.Group(); readonly region: Region; ready = false;
  readonly ground: Ground; trees: Trees | null = null; readonly buildings = new Buildings(); readonly decor = new Decor(); water: THREE.ShaderMaterial | null = null; tables: ReturnType<typeof buildTables> | null = null;
  private work: Generator<void>; private q = 'alta';
  constructor(l: Level, r: Region) { this.region = r; this.ground = new Ground(l, r); this.work = this.build(l); }
  private *build(l: Level): Generator<void> {
    const R = this.region, H = R.size / 2, own = <T extends { x: number; z: number }>(a: T[]) => a.filter((o) => l.region(o.x, o.z) === R && Math.abs(o.x - R.cx) <= H && Math.abs(o.z - R.cz) <= H);
    const part: Level = { ...l, trees: own(l.trees), buildings: own(l.buildings), pillars: own(l.pillars), blocks: own(l.blocks), tables: own(l.tables) };
    yield* this.ground.build(l); this.group.add(this.ground.group); yield; this.trees = new Trees(part); this.group.add(this.trees.group); yield; yield* this.buildings.build(part); this.group.add(this.buildings.group); yield* this.decor.build(l, R); this.group.add(this.decor.group);
    const w = waterMesh(l, R, this.ground.height); this.water = w.mat; this.tables = buildTables(part); this.group.add(w.group, this.tables.group, lavaMesh(l, R, this.ground.height)); this.ready = true;
    // Nada de esto se mueve: three no tiene que repasar sus posiciones en cada cuadro.
    for (const o of [this.ground.group, this.trees.group, this.decor.group, w.group]) { o.updateMatrixWorld(true); o.matrixWorldAutoUpdate = false; } this.quality(this.q);
  }
  /** Trabaja `ms` milisegundos (o hasta acabar). Devuelve true si ya está completa. */
  step(ms: number): boolean { const t = performance.now(); let k = t; while (!this.ready) { this.work.next(); this.done++; k = performance.now(); if (k - t > ms) break; } this.spent += k - t; return this.ready; }
  private done = 0; private spent = 0;
  /** Milisegundos por cuadro para llegar a tiempo si faltan `time` segundos: poco si sobra, más si vienes deprisa. */
  budget(time: number, dt: number): number { const left = Math.max(60, CHUNKS - this.done) * (this.done ? this.spent / this.done : 1.4); return clamp(left / Math.max(1, time / Math.max(dt, 0.008)), 2.5, 16); }
  quality(q: string): void { this.q = q; this.ground.quality(q); this.decor.quality(q); this.trees?.quality(q); }
  /** Suelta lo que ocupa en memoria (lo que comparte con otras se queda). Los materiales no: sus sombreadores se reaprovechan al volver. */
  free(shared: Set<unknown>): void {
    const gone = new Set<unknown>(), drop = (o: { dispose(): void } | null | undefined) => { if (o && !shared.has(o) && !gone.has(o)) { gone.add(o); o.dispose(); } };
    for (const o of parts(this.group)) drop(o as { dispose(): void }); for (const t of this.ground.textures) drop(t);
  }
  /** Distancia del punto al cuadrado de la región (0 si está dentro). */
  far(p: { x: number; z: number }): number { return Math.max(0, Math.abs(p.x - this.region.cx) - this.region.size / 2, Math.abs(p.z - this.region.cz) - this.region.size / 2); }
}

/** Geometrías, mallas repetidas y carteles que cuelgan de un grupo. */
function parts(g: THREE.Object3D): Set<unknown> {
  const s = new Set<unknown>(); g.traverse((o) => { const m = o as THREE.Mesh & { isInstancedMesh?: boolean }; if (!m.geometry) return; s.add(m.geometry); if (m.isInstancedMesh) s.add(m); for (const q of [m.material].flat()) { const t = (q as THREE.MeshToonMaterial | undefined)?.map; if (t && (t as THREE.CanvasTexture).isCanvasTexture) s.add(t); } }); return s;
}
/** Hasta dónde se dibuja lo construido, en metros, si la niebla no lo tapa antes. */
const FAR = { baja: 190, media: 280, alta: 400 } as const;
/** Tierras montadas a la vez como mucho: donde estás, las que la tocan y la última que dejaste. */
const HELD = { baja: 3, media: 4, alta: 5 } as const;
/** Con memoria de sobra se guardan dos más: volver a una tierra no cuesta nada. */
const ROOMY = ((globalThis.navigator as { deviceMemory?: number } | undefined)?.deviceMemory ?? 4) >= 8 ? 2 : 0;

export class OpenWorld implements WorldLike {
  readonly sun = new THREE.DirectionalLight('#fff0cf', 2.4);
  private rain = new Rain(); readonly sky = new Sky(); readonly regions: RegionView[]; private scene: THREE.Scene;
  private hemi = new THREE.HemisphereLight('#e6f1ff', '#c9b98f', 1.1); private fog = new THREE.Fog('#cfe5ef', 70, 430);
  private w = Object.fromEntries(IDS.map((k) => [k, k === 'town' ? 1 : 0])) as Record<MoodId, number>; private motes: THREE.Points; private last = 0;
  /** ¿Arde ya este farol del Claro? */
  lit: (id: string) => boolean = () => false;
  /** Cuánto se ha fijado en vosotros la Calamidad (0…1): crece con la historia. */
  gaze = 0;
  /** Escena que manda sobre el cielo (introducción); null: el de diario. */
  stage: { reveal: number; doom: number; open: number; size?: number; look?: [number, number] } | null = null;
  private cal = new CalamitySky(); private omenT = 0; private doom = 0; private reveal = 0; private faced = false;
  /** Presagio: aparece entera y os mira unos segundos. Donde la ciega la luz de las hadas, no. */
  omen(): void { if (this.sky.mat.uniforms.night.value < 0.4) this.omenT = OMEN; }
  before(r: THREE.WebGLRenderer, q: string, force = false): void { if (this.faced || force) this.cal.draw(r, this.last, q === 'baja' ? 512 : this.reveal > 0.03 ? 1024 : 512, this.reveal > 0.03 ? 0 : 0.08); }
  /** ¿Se ha abierto el portón del taller? Entonces escampa a su alrededor. */
  opened: () => boolean = () => false; private calm = 0;
  /** ¿Está rota ya esta bobina del Asentamiento? */
  broken: (id: string) => boolean = () => false;
  /** ¿Se han marchitado ya las zarzas de la bruja? */
  /** ¿Anda ya el reloj de esa ala del castillo? */ ticking: (wing: Wing) => boolean = () => false; /** ¿Están encendidas las luces de sala del Gran Teatro? */ lights: () => boolean = () => false; /** Cuánto se oscurece el escenario por el Títere Gigante (0…1). */ dread: () => number = () => 0; /** Relojes del castillo en marcha, por orden. */ chimes: () => boolean[] = () => [];
  /** El galeón ya es de Sunny, y si su escotilla está cerrada. */ sailed: () => boolean = () => false; hatch: () => boolean = () => false;
  freed: () => boolean = () => false; private dawn = -1; private petals = new Petals(); private cinders = new Cinders(); private dust = new Dust();
  /** ¿Ha vuelto el fuego a la Fragua enana? */ forged: () => boolean = () => false; /** ¿Lleva ya la caravana su cuarta rueda? */ wheeled: () => boolean = () => false;
  /** Puerto Salitre: tomado, libre o en plena noche de fiesta. */ harbor: () => 'tomado' | 'libre' | 'noche' = () => 'tomado'; private free = -1; private party = 0; readonly sea: Sea; /** Altura del agua si la cámara está debajo (la pone la vista). */ dive: number | null = null;
  /** ¿Está despierto el cristal de esa mesa? */ awake: (name: string) => boolean = () => false;
  readonly accent = new THREE.Color('#ff2f78');
  readonly shadowSpan = 64;
  /** Teatro adentro todo está ya a la sombra del tejado: el sol se apaga y las sombras no se rehacen. */ still = false; private hush = 1;
  set windy(v: number) { for (const r of this.regions) r.buildings.wind += (v - r.buildings.wind) * 0.01; }

  constructor(scene: THREE.Scene, l: Level, at: { x: number; z: number }) {
    this.sea = new Sea(l); this.level = l; this.scene = scene; this.sky.mat.uniforms.uCal.value = this.cal.target.texture; scene.fog = this.fog; this.motes = this.makeMotes(); this.regions = l.regions.map((r) => new RegionView(l, r)); this.finish(l.region(at.x, at.z)!.id);
    const c = this.sun.shadow.camera, s = this.shadowSpan / 2; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 170; this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.1;
    scene.add(this.hemi, this.sun, this.sun.target, this.sky.mesh, this.motes, this.rain.mesh, this.petals.mesh, this.cinders.mesh, this.dust.mesh, this.sea.group);
  }
  /** Termina ahora una región (al cargar, al viajar o al abrir su mapa). */
  finish(id: string): RegionView { const r = this.regions.find((q) => q.region.id === id)!; if (!r.ready) { r.step(Infinity); this.scene.add(r.group); } return r; }
  private seen = { x: 1e9, z: 0 }; private pace = 0;
  /** Avanza las regiones pendientes, primero la más cercana, sin pasarse del tiempo (de golpe si se acaba de viajar junto a una). */
  private prepare(p: { x: number; z: number }, dt: number): void {
    const went = Math.hypot(p.x - this.seen.x, p.z - this.seen.z), jump = went > 20; this.seen = { x: p.x, z: p.z }; if (!jump) this.pace += (went / Math.max(dt, 0.004) - this.pace) * 0.05;
    if (jump) for (const q of this.regions) if (!q.ready && q.far(p) < 45) { q.step(Infinity); this.scene.add(q.group); }
    const soon = this.soon(); this.tidy(p); const want = (r: RegionView) => (r.region.id === soon ? Math.min(35, r.far(p)) : r.far(p)), todo = this.regions.filter((r) => !r.ready && want(r) < 150); if (!todo.length) return; todo.sort((a, b) => want(a) - want(b)); const r = todo[0], d = want(r);
    if (r.step(d === 0 || (jump && d < 90) ? Infinity : r.budget(Math.max(0, d - 12) / Math.max(7, this.pace), dt))) { this.scene.add(r.group); }
  }
  /** Tierra que va a enseñar una escena desde lejos. */ soon: () => string | null = () => null;
  private level: Level; private grade = 'alta';
  /** Suelta la tierra más lejana cuando hay demasiadas montadas: la memoria no crece por mucho que se camine. */
  private tidy(p: { x: number; z: number }): void {
    const keep = this.soon(), on = this.regions.filter((r) => r.ready && r.region.id !== keep), max = (HELD[this.grade as keyof typeof HELD] ?? 4) + ROOMY; if (on.length <= max || DEN.on) return; const r = on.reduce((a, b) => (b.far(p) > a.far(p) ? b : a)); if (r.far(p) < 210) return;
    const shared = new Set<unknown>(); for (const q of on) if (q !== r) for (const o of parts(q.group)) shared.add(o); this.scene.remove(r.group); r.free(shared); const n = new RegionView(this.level, r.region); n.quality(this.grade); this.regions[this.regions.indexOf(r)] = n;
  }
  /** Polen de día, luciérnagas en lo hondo: puntos que envuelven a la cámara. */
  private makeMotes(): THREE.Points {
    const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 1 }, k: { value: new THREE.Color('#fff3c0') }, s: { value: 1 } },
      vertexShader: 'uniform float t, s; uniform vec3 c; varying float v; void main(){ vec3 R = vec3(30.0, 12.0, 30.0), q = position * R + vec3(sin(t * 0.3 + position.y * 40.0) * 1.4 + t * 0.35, sin(t * 0.5 + position.x * 60.0) * 0.8, cos(t * 0.27 + position.x * 30.0) * 1.4); vec3 w = c + mod(q - c, R) - R * 0.5; vec4 m = viewMatrix * vec4(w, 1.0); v = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * 1.7 + position.z * 90.0), 2.0)) * smoothstep(15.0, 8.0, length(m.xyz)) * smoothstep(0.6, 2.0, -m.z); gl_Position = projectionMatrix * m; gl_PointSize = s * (38.0 + 30.0 * position.x) / max(1.0, -m.z); }',
      fragmentShader: 'uniform vec3 k; uniform float a; varying float v; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float f = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(mix(k, vec3(1.0), f * f * 0.6), (f * f * 0.8 + smoothstep(0.35, 0.2, d) * 0.5) * v * a); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
  }
  quality(q: string): void { this.grade = q; for (const r of this.regions) r.quality(q); this.motes.visible = q !== 'baja'; this.petals.mesh.geometry.instanceCount = q === 'baja' ? 120 : 420; this.cinders.mesh.geometry.instanceCount = q === 'baja' ? 110 : 360; this.dust.mesh.geometry.instanceCount = q === 'baja' ? 130 : 420; }

  private wasDen = false; /** Lo que sabe la casa de la bruja: hervor deshecho, jaula vacía y velas apagadas por el Gato. */ house: () => { calm: boolean; free: boolean; dark: number; tick: boolean } = () => ({ calm: false, free: false, dark: 0, tick: true });
  /** Dentro de la casa solo existe la casa: de su región se queda ella y sus mesas. */
  private den(t: number): void {
    for (const r of this.regions) { if (!r.ready) continue; const mine = r.region.id === 'espinoso'; r.group.visible = mine || !DEN.on; if (!mine) continue; const L = r.buildings.lair; for (const c of r.group.children) c.visible = !DEN.on || c === r.buildings.group || c === r.tables!.group; for (const c of r.buildings.group.children) c.visible = (c === L.root) === DEN.on; if (!DEN.on) continue; r.tables!.update(t, r.group.position, this.awake);
      const H = this.house(), k = 1 - H.dark * 0.8; for (const id of ROOM_IDS) L.rooms[id].visible = DEN.seen.has(id); L.fire?.update(t, H.calm ? 0.45 : k); L.flames.forEach((f, i) => { f.visible = H.dark < 0.5; f.scale.set(1, 0.9 + 0.16 * Math.sin(t * 9 + i * 2.1) + 0.06 * Math.sin(t * 23 + i), 1); f.rotation.z = Math.sin(t * 3 + i) * 0.1; }); if (L.pendulum) L.pendulum.rotation.z = Math.sin(t * (H.tick ? 5.2 : 1.6)) * (H.tick ? 0.2 : 0.1); if (L.mobile) { L.mobile.rotation.y = t * 0.16; L.mobile.rotation.z = Math.sin(t * 0.6) * 0.03; } if (L.cage) { L.cage.rotation.z = Math.sin(t * 0.8) * 0.05; L.cage.rotation.y = Math.sin(t * 0.33) * 0.5; const c = L.cage.getObjectByName('cardo'); if (c) c.visible = !H.free; } if (L.brew) { L.brew.material.color.set(H.calm ? '#8fd8ff' : '#a45ae8').multiplyScalar(0.92 + 0.08 * Math.sin(t * 3)); L.brew.position.y = 7.1 + Math.sin(t * 1.7) * 0.05; } }
  }
  /** Cuánto pesa cada ambiente en un punto. */
  private weigh(p: THREE.Vector3): Record<MoodId, number> {
    const house = lairAt(p); if (house) { const o = { ...NONE }; o[DEN_MOOD[house]] = 1; return o; }
    const k = (v: number) => smooth(clamp(v, 0, 1)), dh = Math.hypot(p.x - PLACES.hall[0], p.z - PLACES.hall[1]), W = landWeights(p.x, p.z), valley = W.valle, thorns = W.espinoso, slime = W.slimes, shop = slime * k((33 - Math.hypot(p.x - SP.work[0], p.z - SP.work[1])) / 9), marsh = W.pantano, claro = W.claro, west0 = 1 - valley - thorns - slime - marsh - claro - W.teatro - W.brisaclara, port = west0 * k((-p.x - 562) / 22), waste = west0 * k((-p.x - 186) / 36) - port, west = west0 - waste - port, home = W.brisaclara;
    const hall = k((29 - dh) / 7) * k((3 - p.y) / 7) * home, high = k((p.y - 18) / 10) * (p.z > 0 ? 1 : 0) * home * (1 - hall), forest = k((p.z + 14) / 34) * (home - hall - high);
    const show = W.teatro, hallIn = show > 0 ? roomAt(p) : null, velvet = hallIn === 'patio' || hallIn === 'vestibulo' ? show : 0, stage = hallIn === 'escenario' || hallIn === 'telares' ? show : 0, dread = stage * this.dread(), boards = stage - dread, wings = hallIn === 'bastidores' || hallIn === 'ensayo' ? show : 0, cellar = hallIn === 'sotano' ? show : 0;
    const [cx, cz] = VP.crypt, [dx, dz] = VP.castle, crypt = valley * k((15 - Math.max(Math.abs(p.x - cx), Math.abs(p.z - cz) * 1.3)) / 3) * k((7 - p.y) / 2.5), gorge = (valley - crypt) * k((3 - p.y) / 6) * k((20 - Math.abs(p.x - gorgeX(p.z))) / 5), inside = valley > 0 ? wingAt(p) : null, room = inside && inside !== 'almenas' ? valley - crypt - gorge : 0, deep = inside === 'cripta' ? room * 0.75 : 0, alive = (room - deep) * (inside && this.ticking(inside) ? 1 : 0), stopped = room - deep - alive, castle = (valley - crypt - gorge - room) * k((95 - Math.hypot(p.x - dx, p.z - dz)) / 45);
    let dim = 0; if (claro > 0) for (const [id, L] of Object.entries(LANTERNS)) if (!this.lit(id)) dim = Math.max(dim, k((L.r - Math.hypot(p.x - L.at[0], p.z - L.at[1])) / 20)); const cocoon = claro * k((24 - Math.hypot(p.x - GP.moth[0], p.z - GP.moth[1])) / 6); dim *= claro - cocoon;
    const D = (q: readonly number[], r: number, w: number) => k((r - Math.hypot(p.x - q[0], p.z - q[1])) / w), heart = marsh * D(BP.mangrove, 15, 5) * k((17 - p.y) / 4), camp = (marsh - heart) * Math.max(D(BP.camp, 34, 16), D(BP.pot, 28, 12)) * k((22 - p.y) / 6), mire = (marsh - heart - camp) * Math.max(D(BP.caves, 22, 6), D(BP.choir, 24, 12) * 0.6, D(BP.vents, 24, 12) * 0.5) * k((20 - p.y) / 6);
    const roses = thorns * D(TP.pueblo, 62, 22), free = this.dawn < 0 ? 0 : smooth(this.dawn), den = (thorns - roses) * D(TP.cima, LAIR.r + 3, 8) * (1 - free), rest = thorns - roses - den;
    const rv = Math.hypot(p.x - VC.x, p.z - VC.z), magma = west * D([MAGMA.x, MAGMA.z], 27, 5) * k((30 - p.y) / 5), crater = Math.max(0, west - magma) * Math.max(k((86 - rv) / 6), k((TUNNEL.from - 4 - p.z) / 20) * k((6.5 - Math.abs(p.x)) / 1.5)) * k((61 - p.y) / 5), out = Math.max(0, west - magma - crater), dwarf = out * k((66 - Math.hypot(p.x - FP.town[0], p.z - FP.town[1])) / 26);
    const bu = waste > 0 ? burrowAt(p.x, p.z) : null, nest = waste * Math.max(D([NEST.x, NEST.z], NEST.r + 2, 5) * k((19 - p.y) / 6), bu && p.x < BURROW.from + 4 && p.x > BURROW.to ? k((5.4 - bu.d) / 1.4) * k((bu.y + 6 - p.y) / 2) : 0), rift = (waste - nest) * k((18 - Math.abs(p.x - riftX(p.z))) / 5) * k((20 - p.y) / 7), coast = (waste - nest - rift) * k((-p.x - 480) / 16), dunes = (waste - nest - rift - coast) * k((p.z + 408) / 26) * k((-p.x - 330) / 18);
    const pool = port * D(HP.cenote, 9.6, 2.5) * k((13 - p.y) / 5), ship = port > 0 && p.y < FLOORS.deck - 0.2 && belowDecks({ x: HP.ship[0], z: HP.ship[1] }, p) || port > 0 && p.y > FLOORS.deck - 0.4 && p.y < FLOORS.poop - 0.8 && toShip({ x: HP.ship[0], z: HP.ship[1] }, p).z < -14.2 && Math.hypot(p.x - HP.ship[0], p.z - HP.ship[1]) < 28 ? port : 0, open = port - pool - ship, F = smooth(clamp(this.free, 0, 1)), N = this.party;
    return { ...NONE, velvet, boards, dread, wings, cellar, fair: Math.max(0, show - velvet - stage - wings - cellar), keep: alive, still: stopped, vault: deep, cenote: pool, hold: ship, taken: open * (1 - F), port: open * F * (1 - N), fiesta: open * F * N, nest, rift, coast, dunes, moor: Math.max(0, waste - nest - rift - coast - dunes), magma, crater, dwarf, ash: out - dwarf, roses, den, thorn: rest * (1 - free), bloom: rest * free, shop, jelly: slime - shop, heart, camp, mire, bog: Math.max(0, marsh - heart - camp - mire), cocoon, dim, glade: Math.max(0, claro - cocoon - dim), hall, high, forest: Math.max(0, forest), town: Math.max(0, home - hall - high - forest), crypt, gorge, castle, dusk: Math.max(0, valley - crypt - gorge - castle - room) };
  }
  /** Coloca a la Calamidad en el cielo y tiñe el mundo cuando se muestra. */
  private angel(t: number, dt: number, cam: THREE.Vector3, dir: THREE.Vector3 | undefined, night: number, u: Record<string, THREE.IUniform>): void {
    const S = this.stage, m = this.cal.mien; this.omenT = Math.max(0, this.omenT - dt); const o = this.omenT, k = smooth(clamp(Math.min(o / 1.8, (OMEN - o) / 1.4), 0, 1)) * (1 - night);
    if (S) { this.reveal = S.reveal * (1 - night); this.doom = S.doom * (1 - night); } else { this.reveal = k * 0.96; this.doom = k * 0.8; }
    u.reveal.value = this.reveal; u.doom.value = this.doom; u.veil.value = DEN.on ? 0 : (0.2 + 0.2 * this.gaze) * (1 - Math.min(1, this.w.crypt + this.w.keep + this.w.still + this.w.vault + this.w.velvet + this.w.boards + this.w.dread + this.w.wings + this.w.cellar)) * (1 - (this.w.jelly + this.w.shop) * 0.55); u.size.value = S?.size ?? 0.092 + 0.026 * this.gaze + 0.012 * k;
    // Nunca parpadea: solo se abre. Sus ojos van y vienen hasta que os encuentra.
    m.open = S?.open ?? 1 + 0.16 * k; m.dilate = 0.55 * k * (0.8 + 0.2 * Math.sin(t * 5)); m.look.x = damp(m.look.x, S?.look ? S.look[0] : k > 0.1 ? 0 : Math.sin(t * 0.21) * 0.6, 3, dt); m.look.y = damp(m.look.y, S?.look ? S.look[1] : k > 0.1 ? -0.7 : -0.25 + Math.sin(t * 0.13) * 0.35, 3, dt);
    const e = u.eye.value as THREE.Vector3; this.faced = (!dir || dir.dot(e) > 0.35) && (u.veil.value * (1 - night) * (1 - (u.cover.value as number) * 0.95) + this.reveal > 0.012);
    if (this.doom > 0.002) { const d = this.doom; (u.top.value as THREE.Color).lerp(A.set('#3c0f26'), d); (u.low.value as THREE.Color).lerp(A.set('#a8443a'), d * 0.95); this.fog.color.lerp(A.set('#7a3436'), d * 0.8); this.hemi.color.lerp(A.set('#c98a90'), d * 0.8); this.hemi.groundColor.lerp(A.set('#4a2a34'), d * 0.8); this.hemi.intensity *= 1 - 0.38 * d; this.sun.color.lerp(A.set('#ff7a52'), d * 0.8); this.sun.intensity *= 1 - 0.5 * d; }
  }
  /** Con la cámara bajo el agua, todo se vuelve del color del fondo: niebla corta, luz que baila y nada de cielo. */
  private water(t: number, cam: THREE.Vector3, night: number): void {
    const y = this.dive, w = this.w; this.sky.mesh.visible = y === null; if (y === null) { this.sea.update(t, cam, null, W0, W1, 0, 0); return; } const deep = clamp((y - cam.y) / 14, 0, 1), marsh = w.bog + w.mire + w.camp + w.heart, dark = clamp(night, 0, 1);
    W0.set('#1b8aa6').lerp(A.set('#2f6f74'), w.taken * 0.85).lerp(A.set('#4a5f36'), clamp(marsh, 0, 1)).lerp(A.set('#8a5a9a'), clamp(w.jelly * 0.35, 0, 1)).lerp(A.set('#173a78'), dark * 0.85).lerp(A.set('#0b3a5c'), deep * 0.62); W1.set('#a6f0f4').lerp(A.set('#9fc4c0'), w.taken * 0.8).lerp(A.set('#c8d8a0'), clamp(marsh, 0, 1)).lerp(A.set('#6a8ae0'), dark * 0.8);
    const far = marsh > 0.5 ? 17 : 46 - 10 * w.taken - 8 * dark; this.fog.color.copy(W0); this.fog.near = 1.5; this.fog.far = far; this.hemi.color.lerp(W1, 0.75); this.hemi.groundColor.lerp(A.copy(W0).lerp(W1, 0.35), 0.8); this.hemi.intensity = 1.75 - 0.25 * dark; this.sun.color.lerp(W1, 0.7); this.sun.intensity *= 0.62 * (1 - 0.35 * deep); this.accent.set('#ff5a3a'); this.sea.update(t, cam, y, W0, W1, far, (1 - 0.75 * dark) * (1 - 0.6 * w.taken) * (1 - 0.8 * clamp(marsh, 0, 1)));
  }
  update(t: number, focus: THREE.Vector3, cam: THREE.Vector3, dir?: THREE.Vector3): void {
    const dt = clamp(t - this.last, 0, 0.1); this.last = t; { const f = this.freed() ? 1 : 0; this.dawn = this.dawn < 0 ? f : this.dawn + clamp(f - this.dawn, -dt / 5, dt / 5); } const p = focus, to = this.weigh(p); this.prepare(p, dt);
    { const h = this.harbor(), f = h === 'tomado' ? 0 : 1, n = h === 'noche' ? 1 : 0, was = this.free < 0; this.free = was ? f : this.free + clamp(f - this.free, -dt / 4, dt / 4); this.party = was ? n : this.party + clamp(n - this.party, -dt / 3, dt / 3); }
    const jump = this.sky.mesh.position.distanceTo(cam) > 12 || DEN.on !== this.wasDen, mix = (f: (m: Mood) => string, out: THREE.Color) => { out.setRGB(0, 0, 0); for (const k of IDS) if (this.w[k] > 0.001) { A.set(f(MOODS[k])); out.r += A.r * this.w[k]; out.g += A.g * this.w[k]; out.b += A.b * this.w[k]; } }, num = (f: (m: Mood) => number) => IDS.reduce((a, k) => a + f(MOODS[k]) * this.w[k], 0);
    for (const k of IDS) this.w[k] = jump ? to[k] : damp(this.w[k], to[k], 1.4, dt);
    mix((m) => m.fog, this.fog.color); this.fog.near = num((m) => m.near); this.fog.far = num((m) => m.far); mix((m) => m.hemi, this.hemi.color); mix((m) => m.under, this.hemi.groundColor); this.hemi.intensity = num((m) => m.amb) * (DEN.on ? 1 - 0.74 * this.house().dark : 1); mix((m) => m.sun, this.sun.color); this.sun.intensity = num((m) => m.power);
    { let b: MoodId = 'town'; for (const k of IDS) if (this.w[k] > this.w[b]) b = k; this.accent.set(MOODS[b].aura); }
    const u = this.sky.mat.uniforms; mix((m) => m.top, u.top.value); mix((m) => m.low, u.low.value); u.t.value = t; const night = this.w.glade + this.w.dim + this.w.cocoon + this.w.fiesta; u.night.value = night; u.dawn.value = damp(u.dawn.value, 1 - this.w.dim * 0.75 - this.w.cocoon * 0.5, 1, dt); const wet = this.w.bog + this.w.mire + this.w.camp; this.calm = damp(this.calm, this.opened() ? 1 : 0, jump ? 99 : 0.9, dt); const dry = this.calm * clamp(1.5 - Math.hypot(p.x - SP.pass[0], p.z - SP.pass[1] + 20) / 46, 0, 1); u.cover.value = (wet + this.w.heart) * (1 - 0.6 * dry) + this.w.taken * 0.92 + this.w.coast * 0.45 * (1 - smooth(clamp(this.free, 0, 1))); this.sun.intensity *= 1 + 0.35 * dry * wet; u.rosy.value = this.w.dwarf * 0.5 + (this.w.ash + this.w.crater) * 0.8 + this.w.thorn * 0.8 + this.w.den + this.w.bloom * 0.45 + this.w.roses * 0.2; u.bow.value = this.w.jelly + this.w.shop * 0.45 + this.w.bog * Math.max(clamp((p.z - 1165) / 60, 0, 1) * 0.5, dry * 0.55); this.rain.update(t, cam, (this.w.bog + this.w.camp * 0.8 + this.w.mire * 0.7) * (1 - dry) * (cam.y < 13 && Math.hypot(cam.x - BP.mangrove[0], cam.z - BP.mangrove[1]) < 11 || Math.hypot(cam.x - BP.caves[0], cam.z - BP.caves[1]) < 13 ? 0.08 : 1)); this.angel(t, dt, cam, dir, night, u); this.sky.mesh.position.copy(cam); seaU.gloom.value = (1 - smooth(clamp(this.free, 0, 1))) * 0.95; seaU.night.value = smooth(this.party); this.water(t, cam, night);
    lavaTime(t); nestTime(t); this.dust.update(t, cam, this.w.dunes * 0.85 + this.w.moor * 0.5 + this.w.rift * 0.35 + this.w.nest * 0.3 + this.w.coast * 0.12); this.cinders.update(t, cam, this.w.dwarf * 0.35 + this.w.ash * 0.75 + this.w.crater + this.w.magma, this.w.crater + this.w.magma);
    heroU.value.set(p.x, p.y + 0.95, p.z); windU.value = t; const reach = this.fog.far + 30;
    // Desde el Páramo, las montañas tapan todo menos la cumbre del volcán.
    const veiled = !SIGHT.outdoors; const boxed = cam.x < -215 && cam.z < -263 && cam.y < 46;
    // Salas sin vistas al campo (cámara incluida): ni árboles ni hierba de fuera
    const inHall = roomAt(p), camHall = roomAt(cam), wing = wingAt(p), eye = wingAt(cam), shut = !!inHall && !!camHall || !!wing && !!eye && !OPEN_WINGS.has(wing) && !OPEN_WINGS.has(eye);
    if (DEN.on || this.wasDen) this.den(t); this.wasDen = DEN.on; if (!DEN.on) for (const r of this.regions) { if (!r.ready) continue; r.group.visible = r.far(cam) < reach && !(boxed && r.region.id !== 'paramo' && r.region.id !== 'fragua' && r.region.id !== 'puerto') && !(veiled && r.region.id !== 'teatro'); if (!r.group.visible) continue; r.buildings.cull(cam, Math.min(this.fog.far + 6, FAR[this.grade as keyof typeof FAR] ?? 300)); r.ground.group.visible = !veiled; if (!veiled) r.ground.update(t, cam, p, dir); const out = !shut && !veiled; r.trees!.group.visible = r.decor.group.visible = out; if (out) { r.trees!.update(t, cam, this.fog.far, dir); r.decor.update(t, cam); } r.buildings.update(t); if (r.region.id === 'fragua') kindle(r.buildings.forge, this.forged(), dt); if (r.region.id === 'paramo' && r.buildings.moor.wheel) r.buildings.moor.wheel.visible = this.wheeled(); if (r.region.id === 'teatro') { const T = r.buildings.theater; T.inner.visible = Math.hypot(cam.x - STAGEHOUSE.x, cam.z - STAGEHOUSE.z) < 74; T.lamps.visible = this.lights(); for (const h of HALLS) T.halls[h].visible = !SIGHT.on || SIGHT.seen.has(h); for (const q of r.buildings.group.children) if (q !== T.inner) q.visible = !veiled; } if (r.region.id === 'valle') { const K = r.buildings.castle, on = this.chimes(), d = Math.hypot(cam.x - KEEP.x, cam.z - KEEP.z); K.inner.visible = d < 78; K.alive.forEach((q, i) => { q.visible = !!on[i]; K.still[i].visible = !on[i]; }); const all = !!on[6], h = all ? t * 0.02 : 0; K.hands.forEach((q, i) => { (q.userData.spin as THREE.Object3D).rotation.z = i ? -5 * Math.PI / 6 - h / 12 : -h; }); } if (r.region.id === 'puerto') { const H = r.buildings.harbor, f = this.free > 0.5, n = this.party > 0.5; H.shut.visible = !f; H.free.visible = f && !n; H.night.visible = f && n; { const mine = this.sailed(); H.heart.visible = mine; H.grim.visible = !mine; H.lid.visible = this.hatch(); } if (H.mill) H.mill.rotation.z = t * (0.35 + 0.5 * Math.max(0, this.free)); } if (r.buildings.wires.length) Object.keys(COILS).forEach((id, i) => { const w = r.buildings.wires[i]; if (w) w.uniforms.on.value = this.broken(id) ? 0 : 1; }); r.tables!.update(t, cam, this.awake); r.water!.uniforms.t.value = t; r.water!.uniforms.glow.value = this.w.hall * 0.45; r.water!.uniforms.night.value = r.region.id === 'claro' ? 1 : r.region.id === 'puerto' || r.region.id === 'paramo' ? 0 : night * 0.5; }
    const mu = (this.motes.material as THREE.ShaderMaterial).uniforms; mu.t.value = t; mu.c.value.copy(cam); const sub = this.dive !== null; mu.s.value = this.w.hall * 1.5 + this.w.forest * 1.15 + this.w.town * 0.6 + this.w.high * 0.7 + (this.w.dusk + this.w.castle) * 0.8 + this.w.crypt * 1.3 + this.w.glade * 1.7 + this.w.dim * 0.8 + this.w.cocoon * 1.4 + this.w.heart * 1.5 + this.w.mire * 1.1 + this.w.jelly * 1.6 + this.w.shop * 1.1 + this.w.thorn * 0.9 + this.w.den * 1.2 + this.w.bloom * 0.9 + this.w.roses * 0.8 + this.w.dwarf * 0.6 + this.w.nest * 1.3 + this.w.rift * 0.5; if (DEN.on) mu.s.value = 1.25; mu.a.value = sub ? 0.7 : DEN.on ? 0.6 : 0.35 + this.w.glade * 0.6 + this.w.cocoon * 0.4 + this.w.forest * 0.3 + this.w.hall * 0.65; mu.k.value.set('#fff3c0').lerp(A.set('#8ffff0'), this.w.hall).lerp(A.set('#ffcf8a'), this.w.dusk).lerp(A.set('#9fd0ff'), this.w.crypt).lerp(A.set('#ffe9a0'), this.w.glade * 0.8).lerp(A.set('#ff9ae8'), this.w.cocoon).lerp(A.set('#c8ff9a'), this.w.mire + this.w.bog).lerp(A.set('#ffb0dc'), this.w.heart).lerp(A.set('#d8f4ff'), this.w.jelly).lerp(A.set('#ffb45a'), this.w.shop).lerp(A.set('#ffc0d8'), this.w.thorn + this.w.bloom + this.w.roses).lerp(A.set('#ff8ac8'), this.w.den); if (sub) { mu.s.value = 0.8; mu.k.value.set('#d8fbff'); } this.petals.update(t, cam, this.w.thorn * 0.8 + this.w.bloom + this.w.roses + this.w.den * 0.4, this.w.thorn + this.w.den);
    { const in_ = (c: string) => c !== 'fuera' && c !== 'frente', deep = SIGHT.on && in_(cellAt(p)) && (in_(SIGHT.here) || SIGHT.here === 'frente' && veiled); if (DEN.on) this.hush = 0; else this.hush = jump ? (deep ? 0 : 1) : damp(this.hush, deep ? 0 : 1, 5, dt); if (this.hush < 0.01) this.hush = 0; this.sun.intensity *= this.hush; this.still = this.hush === 0; }
    // La sombra sigue al jugador a saltos de texel, para que no tiemble.
    const s = this.shadowSpan / this.sun.shadow.mapSize.x * 4, q = (v: number) => Math.round(v / s) * s; this.sun.target.position.set(q(p.x), q(p.y), q(p.z)); this.sun.position.set(q(p.x) + 38, q(p.y) + 74, q(p.z) - 46);
  }
}
const NONE = Object.fromEntries(IDS.map((k) => [k, 0])) as Record<MoodId, number>, DEN_MOOD = { cocina: 'kitchen', ratonera: 'burrow', semillero: 'sprouts', botica: 'potions', lino: 'lullaby' } as const;
const A = new THREE.Color(), W0 = new THREE.Color(), W1 = new THREE.Color();
