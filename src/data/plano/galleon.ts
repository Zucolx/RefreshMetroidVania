// El galeón de la bahía: 66 m de eslora y cinco alturas que se pisan. Se entra
// por la porta de estribor, desde la balsa; dentro están la cubierta de cañones
// y la bodega, y arriba, la cubierta con sus dos castillos, el camarote del
// capitán y las jarcias. En ejes del barco, +z es la proa y +x, estribor.
import type { Building, Kind, PropDef } from '../../sim/level.ts';
import { TIDE } from './harbor.ts';
import type { Parts } from '../terrain.ts';
import { placer } from '../terrain.ts';

const PI = Math.PI;
/** Alturas sobre el mar: bodega, cubierta de cañones, cubierta, castillo de proa y castillo de popa. */
export const FLOORS = { hold: 2.8, guns: 7.4, deck: 12, fore: 14.6, poop: 16.6 } as const;
/** Media manga por dentro, popa, proa y rumbo. */
export const HULL = { w: 7.6, out: 8.5, stern: -26, waist: 18, bow: 30, yaw: 0.12 } as const;
/** Escaleras de dentro: hueco en la tablazón de arriba [x0, x1, z0, z1]. */
export const WELLS = { hold: [4.1, 7.6, 3.5, 12.5], deck: [-7.6, -4.1, -12.5, -3.5] } as const;
/** Porta de estribor (z) y palos (z, altura de la cofa). */
export const PORT = { z0: -7.6, z1: -4.4 } as const;
export const MASTS: [number, number][] = [[2, 31], [14, 31], [-20, 27]];
/** Vergas que se pisan en el palo mayor: altura y lado. */
export const SPARS: [number, number][] = [[16.1, 1], [20, -1], [23.9, 1], [27.6, -1]];
/** Y en el de mesana, sobre el castillo de popa. */
export const AFT_SPARS: [number, number][] = [[20.3, 1], [23.8, -1]];
/** Cañones de los costados: lado y z. */
export const GUNS: [number, number][] = [[-1, -23.4], [-1, 0.4], [-1, 5.6], [-1, 10.8], [-1, 16], [1, -23.4], [1, -17.6], [1, -11.8], [1, 0.6], [1, 16]];
/** Donde se pelea: rectángulo de la cubierta, en ejes del barco. */
export const RING = { x: 6.9, z0: -12.6, z1: 17.4 } as const;

export interface Frame { x: number; z: number }
/** Del mundo a los ejes del barco y al revés. */
export const toShip = (at: Frame, p: { x: number; z: number }): Frame => { const c = Math.cos(HULL.yaw), s = Math.sin(HULL.yaw), x = p.x - at.x, z = p.z - at.z; return { x: x * c - z * s, z: x * s + z * c }; };
export const fromShip = (at: Frame, x: number, z: number): Frame => { const c = Math.cos(HULL.yaw), s = Math.sin(HULL.yaw); return { x: at.x + x * c + z * s, z: at.z - x * s + z * c }; };
/** ¿Está a bordo, bajo cubierta? */
export function belowDecks(at: Frame, p: { x: number; y: number; z: number }): boolean { if (p.y < FLOORS.hold - 0.6 || p.y > FLOORS.deck - 0.4) return false; const q = toShip(at, p); return Math.abs(q.x) < HULL.w + 0.4 && q.z > HULL.stern && q.z < 24; }
export function onDeck(at: Frame, p: { x: number; y: number; z: number }, m = 0): boolean { const q = toShip(at, p); return p.y > FLOORS.deck - 0.5 && p.y < FLOORS.deck + 1.6 && Math.abs(q.x) < RING.x + 0.6 - m && q.z > RING.z0 - m && q.z < RING.z1 - m; }

export function galleon(o: Parts, height: (x: number, z: number) => number, GX: number, GZ: number): void {
  const { build, local, post, foe } = placer(height, o), b: Building = build('galleon', GX, GZ, HULL.yaw, { y: TIDE }), { props, solids, arenas, tables } = o, W = HULL.w, F = FLOORS;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, kind: Kind = 'wood', yaw = 0) => { solids.push({ ...local(b, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), w: x1 - x0, h: y1 - y0, d: z1 - z0, yaw: b.yaw + yaw, kind }); };
  /** Escalera: rampa de tablas entre dos alturas. */
  const stair = (x: number, w: number, z0: number, y0: number, z1: number, y1: number) => { const up = z1 > z0, a = up ? z0 : z1, c = up ? z1 : z0, ya = up ? y0 : y1, yc = up ? y1 : y0, len = Math.hypot(c - a, yc - ya); solids.push({ ...local(b, x, (ya + yc) / 2 - 0.16, (a + c) / 2), w, h: 0.32, d: len + 0.2, yaw: b.yaw, pitch: -Math.atan2(yc - ya, c - a), kind: 'wood' }); };
  const put = (kind: PropDef['kind'], id: string, x: number, y: number, z: number, q: Partial<PropDef> = {}) => { const p = local(b, x, y, z); props.push({ kind, id, x: p.x, y: p.y, z: p.z, yaw: b.yaw, ...q }); }, loot = (id: string, x: number, y: number, z: number, yaw: number, q: Partial<PropDef>) => { put('chest', id, x, y, z, { ...q, yaw: b.yaw + yaw }); const p = local(b, x, y, z); post(p.x, y, p.z, 0.55, 0.8); };
  const pirate = (x: number, y: number, z: number, camp: string, elite = false) => { const p = local(b, x, 0, z); foe('pirata', p.x, p.z, { y: y + 0.05, camp, unless: 'arena:sunny', ...(elite ? { elite } : {}) }); }, gunner = (x: number, y: number, z: number, camp: string) => { const p = local(b, x, 0, z); foe('canonero', p.x, p.z, { y: y + 0.05, camp, unless: 'arena:sunny' }); };

  // --- Casco: quilla, fondo de la bodega, costados y proa en punta ---
  box(-4, 4, -9, -5, -25, 20); box(-8.2, 8.2, -5, F.hold, HULL.stern, HULL.waist); for (let z = HULL.waist; z < HULL.bow - 0.5; z += 2) { const q = 8.05 - 5.45 * (z - 18) / 12; box(-q, q, -5, F.hold, z, z + 2); }
  for (const s of [-1, 1]) {
    const side = (y0: number, y1: number, z0: number, z1: number) => box(s > 0 ? W : -HULL.out, s > 0 ? HULL.out : -W, y0, y1, z0, z1);
    if (s < 0) side(F.hold - 0.4, F.deck + 1.1, HULL.stern, HULL.waist); else { side(F.hold - 0.4, F.deck + 1.1, HULL.stern, PORT.z0); side(F.hold - 0.4, F.deck + 1.1, PORT.z1, HULL.waist); side(F.hold - 0.4, F.guns, PORT.z0, PORT.z1); side(F.guns + 3.1, F.deck + 1.1, PORT.z0, PORT.z1); }
    side(F.deck, F.poop + 1.1, HULL.stern, -14); { const a = [s * 8.05, HULL.waist], c = [s * 2.6, HULL.bow], p = local(b, (a[0] + c[0]) / 2, 7.9, (a[1] + c[1]) / 2); solids.push({ ...p, w: 0.9, h: 15.4, d: Math.hypot(c[0] - a[0], c[1] - a[1]) + 0.6, yaw: b.yaw + Math.atan2(c[0] - a[0], c[1] - a[1]), kind: 'wood' }); }
  }
  box(-HULL.out, HULL.out, F.hold - 0.4, F.poop + 1.1, HULL.stern - 0.9, HULL.stern); box(-3, 3, F.hold, F.fore + 1, HULL.bow - 0.8, HULL.bow);
  box(-6, 6, F.hold, F.deck, 24.6, 25); // mamparo de proa
  // Tablazones, con el hueco de cada escalera
  const floor = (y: number, w: number, [x0, x1, z0, z1]: readonly number[], end = 25) => { const t = 0.4; if (x0 > 0) { box(-w, x0, y - t, y, HULL.stern, end); box(x0, w, y - t, y, HULL.stern, z0); box(x0, w, y - t, y, z1, end); } else { box(x1, w, y - t, y, HULL.stern, end); box(-w, x1, y - t, y, HULL.stern, z0); box(-w, x1, y - t, y, z1, end); } };
  floor(F.guns, W, WELLS.hold); floor(F.deck, HULL.out - 0.1, WELLS.deck); stair(5.85, 3.3, 12.3, F.hold, 3.6, F.guns); stair(-5.85, 3.3, -12.3, F.guns, -3.6, F.deck);
  // Caja de la escalera de cubierta, con la reja en su boca
  box(-4.2, -3.9, F.guns, F.deck - 0.4, -12.6, -3.4); box(-W, -3.9, F.guns, F.deck - 0.4, -3.5, -3.2); { const p = local(b, -5.8, F.guns, -12.7); props.push({ kind: 'shipdoor', id: 'reja', ...p, yaw: b.yaw, r: 1.75, h: 3.9 }); }
  { const p = local(b, 8.05, F.guns, -6); props.push({ kind: 'shipdoor', id: 'porta', ...p, yaw: b.yaw + PI / 2, r: 1.55, h: 2.6 }); }
  for (const [s, z] of GUNS) { const p = local(b, s * 6.7, 0, z); post(p.x, FLOORS.guns, p.z, 0.75, 1.3, true, 'wood'); }
  // Balsa, plancha y rellano
  box(8.7, 12.4, -0.5, 0.45, -31, -25.6); stair(10.2, 2.7, -26, 0.4, -8.2, F.guns); box(8.4, 11.6, F.guns - 0.4, F.guns, -8.4, -3.6); { const p = local(b, 11.8, 0, -30.4); post(p.x, -1, p.z, 0.18, 3.2, true, 'wood'); }

  // --- Castillos y camarote ---
  for (const s of [-1, 1]) box(s > 0 ? 1.2 : -HULL.out, s > 0 ? HULL.out : -1.2, F.deck, F.poop - 0.4, -14.3, -13.9); box(-1.2, 1.2, F.deck + 3.1, F.poop - 0.4, -14.3, -13.9); box(-HULL.out, HULL.out, F.poop - 0.4, F.poop, HULL.stern, -13.6); { const p = local(b, 0, F.deck, -14.1); props.push({ kind: 'shipdoor', id: 'camarote', ...p, yaw: b.yaw, r: 1.25, h: 3 }); }
  stair(6.1, 2.6, -5.4, F.deck, -13.6, F.poop); for (let z = 19; z < HULL.bow - 0.5; z += 1.8) { const q = 8.05 - 5.45 * (z - 18) / 12; box(-q, q, F.deck, F.fore, z, Math.min(HULL.bow, z + 1.8)); } stair(-5.6, 2.6, 13.4, F.deck, 19, F.fore); { const n = 6; for (let i = 0; i < n; i++) solids.push({ ...local(b, 0, F.fore + 0.5 + i * 0.42, 30.4 + i * 1.35), w: 1, h: 0.5, d: 1.5, yaw: b.yaw, kind: 'wood' }); }

  // --- Palos, vergas, cofas y el puente de cuerda ---
  for (const [z, top] of MASTS) { const p = local(b, 0, 0, z); post(p.x, F.hold, p.z, 0.5, top + 7, true, 'wood'); solids.push({ ...local(b, 0, top - 0.2, z), w: 4.4, h: 0.4, d: 4.4, yaw: b.yaw, kind: 'wood' }); }
  for (const [y, s] of AFT_SPARS) box(s > 0 ? 0.5 : -4.1, s > 0 ? 4.1 : -0.5, y - 0.4, y, -21.3, -18.7);
  for (const [y, s] of SPARS) box(s > 0 ? 0.5 : -4.3, s > 0 ? 4.3 : -0.5, y - 0.4, y, 0.7, 3.3); { const z0 = MASTS[0][0] + 2.2, z1 = MASTS[1][0] - 2.2, n = 8, y = MASTS[0][1]; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, sag = 0.7; solids.push({ ...local(b, 0, y - Math.sin(t * PI) * sag - 0.14, z0 + (z1 - z0) * t), w: 2, h: 0.24, d: (z1 - z0) / n + 0.15, yaw: b.yaw, pitch: Math.cos(t * PI) * sag * PI / (z1 - z0), kind: 'wood' }); } }
  put('gem', 'galeon', 0, MASTS[1][1], 14.9); loot('cofa', 1.2, MASTS[2][1], -20.9, 0.4, { gives: 'heart', coins: 90 });

  // --- Bodega: toneles, hamacas y los que no se enteraron de que la fiesta acabó ---
  for (const [x, z, w, d, h] of [[-5.6, -21, 3.4, 5, 1.7], [-6, -9, 2.6, 3, 1.5], [5.6, -14, 3, 4, 1.7], [-6, 6, 2.6, 4, 1.6], [0, 19.5, 5, 2.4, 1.3]] as const) box(x - w / 2, x + w / 2, F.hold, F.hold + h, z - d / 2, z + d / 2);
  pirate(-2, F.hold, -4, 'b1'); pirate(2.6, F.hold, -9, 'b1'); pirate(-1.6, F.hold, 9, 'b1'); pirate(1, F.hold, -17, 'b1', true); put('relic', 'mecha', 0, F.hold + 0.6, 18.1, { needs: 'camp:b1' }); loot('bodega', 4.6, F.hold, -23.6, -0.6, { gives: 'heart', coins: 110, lock: 'camp:b1' });
  // --- Cubierta de cañones: cuatro muertos de guardia y una pieza aún cargada, mirando a la reja ---
  gunner(2.4, F.guns, 15.4, 'b2'); gunner(-1, F.guns, -22, 'b2'); pirate(-3, F.guns, 6, 'b2'); pirate(1.6, F.guns, -14, 'b2'); pirate(-5, F.guns, 1, 'b2');
  put('shipgun', 'reja', -5.8, F.guns, -19.4, { r: 3.3 }); { const p = local(b, -5.8, 0, -19.4); post(p.x, F.guns, p.z, 0.8, 1.4, true, 'wood'); } loot('canones', -4.4, F.guns, 20.6, 2.7, { gives: 'heart', coins: 80, lock: 'camp:b2' });
  { const p = local(b, 4.4, F.guns, -21.6); tables.push({ name: 'Rancho del galeón', ...p, yaw: b.yaw + 0.7 }); }
  // --- Camarote, timón y lo que se lee por ahí ---
  box(-7.4, -3.4, F.deck, F.deck + 0.9, -25.6, -22.6); box(1, 4.4, F.deck, F.deck + 1, -20.8, -19); loot('camarote', 5.8, F.deck, -24, -0.8, { gives: 'heart', coins: 150 }); put('inspect', 'mapa-sunny', 2.7, F.deck + 1, -18.6, { name: 'Mapa a medio pintar', r: 2.2, text: 'Un mapa del mar entero, copiado a mano. Las rutas del capitán están tachadas. Encima, con otra tinta: «Aquí, delfines. Aquí, dicen que no hay nada: ¡IR!».' });
  put('helm', 'timon', 0, F.poop, -16.4, { r: 2.4 }); put('inspect', 'galeon', 9.6, F.guns, -6, { name: 'Porta de estribor', r: 2.6, text: 'Cerrada y calafateada desde dentro. Al otro lado suena un acordeón, y alguien canta por encima, desafinando con mucho cariño. No parece un muerto.' });
  put('inspect', 'mascaron', 0, F.fore, 28.4, { name: 'Mascarón de proa', r: 2.2, text: 'Un tiburón dorado con mala cara. Alguien le ha pintado un parche, un bigote y, en la frente, «LO SIENTO».' });
  { const n = local(b, 0, F.deck, 8.6); o.npcs.push({ id: 'sunny', name: 'Sunny', look: 'sunny', x: n.x, y: F.deck, z: n.z, yaw: b.yaw + PI, voice: 'sunny' }); const p = local(b, 0, F.deck, 2.4); arenas.push({ id: 'sunny', name: 'Sunny, el corazón del mar', x: p.x, y: F.deck, z: p.z, r: 17.5, needs: 'sunny_lista', boss: 'Quiere la insignia. Y la quiere ya', waves: [[{ type: 'sunny', x: n.x - p.x, z: n.z - p.z, y: 0, elite: true }]] }); }
  { const p = local(b, 2.6, F.poop, -17.4); o.npcs.push({ id: 'contramaestre', name: 'Contramaestre Lampa', look: 'lampa', x: p.x, y: F.poop, z: p.z, yaw: b.yaw + 0.3, voice: 'villager' }); }
}
