// Pintor del mapa: una lámina por región, compartida por el mapa del menú y el de pantalla.
// Se pinta por filas, para poder repartirla entre cuadros sin tirones.
import type { Game } from '../sim/game.ts';
import type { Region } from '../sim/level.ts';
import { FOG } from '../sim/progress.ts';
import { el } from './dom.ts';

/** Lado del mapa en sus propias unidades, y en puntos reales de la lámina. */
export const MAP = 600, PX = 960;
export interface MapSource { data: Uint8Array; size: number }
/** Planta de los edificios: [ancho, fondo, color] en unidades del mapa. */
const PLAN: Partial<Record<string, [number, number, string]>> = { seahouse: [12, 10, ''], seagate: [66, 5, '#bcb29e'], fishhall: [35, 23, '#4a8a8a'], customs: [21, 20, '#3a7aa8'], quay: [2.4, 225, '#f4ead6'], pier: [0, 0, '#b08c66'], raft: [6, 6, '#b08c66'], oldpier: [28, 53, '#8f7a66'], lighthouse: [15, 15, '#c8463a'], battery: [46, 46, '#d6cebc'], saltpan: [23, 17, '#f2d8dc'], saltshed: [10, 8, '#8a9aa0'], dockforge: [10, 9, '#c8553f'], slipway: [11, 34, '#b08c66'], rig: [7, 7, '#5c4636'], galleon: [17, 68, '#5c463a'], beachbar: [9, 9, '#d8ba74'], anchorstone: [8, 8, '#f4ead6'], saltcart: [6, 9, '#5a8a9a'], shipwreck: [14, 34, '#8a6e54'], whale: [10, 34, '#efe4cc'], trollhut: [8, 8, '#a8764a'], trolldeck: [14, 10, '#8a6748'], trollpot: [6, 6, '#3c3a40'], needle: [24, 24, '#c47c4a'], monolith: [8, 8, '#b8693e'], niche: [14, 12, '#b8693e'], lane: [9, 32, '#d8b078'], seaarch: [18, 5, '#a89c8c'], cottage: [12, 10, ''], tavern: [20, 13, ''], mill: [9, 9, ''], ruinhouse: [12, 10, '#8a7a70'], belfry: [9, 9, '#5a5060'], crypt: [50, 38, '#8c868f'], castle: [46, 36, '#4a4058'], theater: [60, 62, '#4f857c'], coachgate: [16, 4, '#8a7f90'], showarch: [12, 2, '#7a1c33'], carousel: [13, 13, '#c5a059'], bigtent: [12, 12, '#93293f'], fairstall: [4, 3, '#c5a059'], wagon: [4, 7, '#4f857c'], ticketbooth: [4, 4, '#7a1c33'], topiary: [6, 1.6, '#5a7a44'], tent: [6, 7, '#8a5f44'], vault: [9, 9, '#77717c'], watchruin: [13, 13, '#8f8993'], palisade: [13, 2, '#6b4f3a'], aqueduct: [0, 5, '#a39d9f'], mushhouse: [12, 12, ''], lightfount: [9, 9, '#8ff5e6'], dewtree: [17, 17, '#8f88b4'], bigshroom: [8, 8, ''], moonarch: [11, 3, '#d6d0ea'], crystals: [6, 6, '#8fa8ff'], stilthouse: [11, 10, '#93814c'], boardwalk: [7, 0, '#8f7658'], mangrove: [28, 28, '#5f7a3e'], mudcave: [44, 44, '#8a7356'], gobhut: [8, 8, '#a8945a'], gobtower: [9, 9, '#8a3a2a'], cauldron: [9, 9, '#4a4c52'], stump: [6, 6, '#8aa552'], workgate: [16, 5, '#8a5538'], slimedome: [9, 9, ''], slimeinn: [13, 9, '#b0583a'], jellyfount: [8, 8, '#8fdcf4'], flask: [25, 25, '#cfe8ff'], bigbook: [24, 16, '#fbf3df'], scrapheap: [7, 7, '#8a7a6c'], goblincrane: [6, 6, '#f2c230'], crusher: [9, 8, '#a8643a'], workshop: [60, 60, '#6a6470'], elfhouse: [9, 9, ''], stems: [30, 30, '#d8305a'], thornhall: [68, 68, '#4a2f3c'], rosebush: [3.6, 3.6, '#c8405e'], hedge: [7, 3, '#3a6a48'], rosetemper: [6, 6, '#e8eef4'], dwarfhouse: [12, 10, ''], dwarfforge: [13, 13, '#e8822e'], hatchery: [14, 11, '#c8a070'], dwarfstatue: [6, 6, '#a89a92'], minegate: [26, 6, '#857a78'], railway: [0.1, 0.1, '#8a8fa0'], fireshrine: [14, 14, '#c5a059'], oldforge: [30, 30, '#6a5c58'], obsidian: [6, 6, '#3a2f4a'], clawtower: [10, 10, '#8a7a74'] };
const ROUND = ['lighthouse', 'battery', 'rig', 'beachbar', 'anchorstone', 'trollhut', 'trollpot', 'needle', 'monolith', 'whale', 'mushhouse', 'dewtree', 'bigshroom', 'lightfount', 'mangrove', 'mudcave', 'gobhut', 'cauldron', 'stump', 'slimedome', 'jellyfount', 'flask', 'scrapheap', 'workshop', 'elfhouse', 'stems', 'thornhall', 'rosebush', 'rosetemper', 'dwarfforge', 'dwarfstatue', 'fireshrine', 'oldforge', 'obsidian'];

const LAVA = [232, 104, 40]; /** Cuánto oscurece el mar hondo. */ const SEA = [62, 74, 44];
export class MapArt {
  /** Colores del suelo de una región (la termina si hace falta) y si ya está lista sin esperar. */
  source: ((id: string) => MapSource) | null = null; ready: (id: string) => boolean = () => true;
  private g: Game; private done = new Map<string, HTMLCanvasElement>(); private work = new Map<string, Generator<void, HTMLCanvasElement>>(); private fogs = new Map<string, { s: string; c: HTMLCanvasElement }>();
  constructor(g: Game) { this.g = g; }

  /** La lámina, ahora mismo (para el menú). */
  get(R: Region): HTMLCanvasElement { while (!this.done.has(R.id)) this.step(R, 1e9); return this.done.get(R.id)!; }
  /** La lámina si ya está pintada. */
  peek(id: string): HTMLCanvasElement | null { return this.done.get(id) ?? null; }
  /** Pinta `ms` milisegundos. Devuelve true si ya está. */
  step(R: Region, ms: number): boolean {
    if (this.done.has(R.id)) return true; let w = this.work.get(R.id); if (!w) this.work.set(R.id, (w = this.paint(R)));
    for (const t = performance.now(); performance.now() - t < ms;) { const k = w.next(); if (k.done) { this.done.set(R.id, k.value); this.work.delete(R.id); return true; } } return false;
  }
  /** Punto del mundo en unidades del mapa de su región: arriba el norte (+x) y a la derecha el este (+z). */
  at(R: Region, x: number, z: number): { x: number; y: number } { const S = this.g.level.size; return { x: ((z - R.cz) / S + 0.5) * MAP, y: (0.5 - (x - R.cx) / S) * MAP }; }
  /** ¿Está descubierto ese punto? */
  known(R: Region, x: number, z: number): boolean { const S = this.g.level.size, i = Math.floor(((x - R.cx) / S + 0.5) * FOG), j = Math.floor(((z - R.cz) / S + 0.5) * FOG); return this.g.story!.fogOf(R.id)[i * FOG + j] === '1'; }
  /** Lo que falta por descubrir: FOG × FOG puntos, opacos donde no se ha estado. */
  fog(id: string): HTMLCanvasElement {
    const s = this.g.story!.fogOf(id), old = this.fogs.get(id); if (old?.s === s) return old.c; const c = old?.c ?? el('canvas'); c.width = c.height = FOG; const y = c.getContext('2d')!; y.fillStyle = '#e4e0d6';
    for (let i = 0; i < FOG; i++) for (let j = 0; j < FOG; j++) if (s[i * FOG + j] === '0') y.fillRect(j, FOG - 1 - i, 1, 1); this.fogs.set(id, { s, c }); return c;
  }

  private *paint(R: Region): Generator<void, HTMLCanvasElement> {
    const m = this.source!(R.id), c = el('canvas'); c.width = c.height = PX; const x = c.getContext('2d')!, S = this.g.level.size, L = this.g.level, N = m.size, on = (o: { x: number; z: number }) => Math.abs(o.x - R.cx) < S / 2 && Math.abs(o.z - R.cz) < S / 2, sea = [104, 178, 200];
    const im = x.createImageData(PX, 1), D = im.data;
    for (let b = 0; b < PX; b++) {
      const lx = (0.5 - (b + 0.5) / PX) * S, wx = lx + R.cx, u = Math.max(0, Math.min(N - 1.001, (lx / S + 0.5) * N - 0.5)), i = u | 0, fu = u - i;
      for (let a = 0; a < PX; a++) {
        const lz = ((a + 0.5) / PX - 0.5) * S, wz = lz + R.cz, v = Math.max(0, Math.min(N - 1.001, (lz / S + 0.5) * N - 0.5)), j = v | 0, fv = v - j, k = (j * N + i) * 4, e = k + 4, f = k + N * 4, h = f + 4, o = a * 4, hot = R.lava ? R.lava(wx, wz) : -99, deep = Math.max(R.water(wx, wz), hot) - R.height(wx, wz), w = Math.max(0, Math.min(1, deep * 1.4 + 0.5)); // orilla suave
        const tide = R.id === 'puerto' ? Math.max(0, Math.min(1, (deep - 1) / 11)) : 0, sh = w === 1 ? 1 : 1 + Math.max(-0.45, Math.min(0.35, (R.height(wx + 1.5, wz - 1.5) - R.height(wx - 1.5, wz + 1.5)) * 0.13));
        for (let q = 0; q < 3; q++) { const land = w === 1 ? 0 : (((m.data[k + q] * (1 - fu) + m.data[e + q] * fu) * (1 - fv) + (m.data[f + q] * (1 - fu) + m.data[h + q] * fu) * fv) * 0.78 + 50) * sh; D[o + q] = land + ((hot > -90 ? LAVA[q] : sea[q] - tide * SEA[q]) - land) * w; } D[o + 3] = 255;
      }
      x.putImageData(im, 0, b); if (b % 4 === 3) yield;
    }
    x.scale(PX / MAP, PX / MAP);
    for (const t of L.trees) if (on(t)) { const q = this.at(R, t.x, t.z); x.fillStyle = t.kind === 'autumn' ? '#a8522a' : t.kind === 'bare' ? '#6a5a58' : t.kind === 'luna' ? '#3aa8a8' : t.kind === 'lila' ? '#7a5ac0' : t.kind === 'sauce' ? '#6a8a3a' : t.kind === 'chicle' ? '#d870a8' : t.kind === 'menta' ? '#3a9a8c' : t.kind === 'espino' ? '#4a5a5e' : t.kind === 'rosal' ? '#c84a74' : t.kind === 'brasa' ? '#d8582a' : t.kind === 'cardon' ? '#4a7a3a' : t.kind === 'drago' ? '#8a8a3a' : t.kind === 'palmera' ? '#5f9a3a' : t.kind === 'olivo' ? '#8a9a5a' : '#1f5a4b'; x.globalAlpha = 0.34; x.beginPath(); x.arc(q.x, q.y, 2.7 * t.s, 0, 7); x.fill(); } x.globalAlpha = 1; yield;
    x.strokeStyle = '#3a2a24'; x.lineWidth = 1.2; for (const b of L.buildings) { const P = PLAN[b.type]; if (!P || !on(b)) continue; const q = this.at(R, b.x, b.z), w = P[0] || b.w! * MAP / S, h = P[1] || b.len! * MAP / S; x.save(); x.translate(q.x, q.y); x.rotate(Math.PI / 2 - b.yaw); x.fillStyle = b.roof ?? (P[2] || (P[2] === '' && (R.id === 'claro' || R.id === 'slimes' || R.id === 'espinoso') ? b.color : '') || '#7a1c33'); if (ROUND.includes(b.type)) { x.beginPath(); x.arc(0, 0, w / 2 * (b.type === 'bigshroom' ? b.s! / 3 : 1), 0, 7); x.fill(); x.stroke(); x.restore(); continue; } if (b.type === 'aqueduct') x.rotate(Math.PI); x.fillRect(-w / 2, -h / 2, w, h); x.strokeRect(-w / 2, -h / 2, w, h); x.restore(); }
    if (R.id === 'brisaclara') { const tr = this.at(R, 8, 62); x.fillStyle = '#7fc79a'; x.beginPath(); x.arc(tr.x, tr.y, 27, 0, 7); x.fill(); x.strokeStyle = '#2f7a66'; x.lineWidth = 3; x.stroke(); } return c;
  }
}
