// La Guarida: su plano (data/plano/lair.ts), llevado a su sitio del mundo.
import * as P from './plano/lair.ts';
import { moved, SHIFT } from './atlas.ts';
export type { LairRoom, RoomBox, Block, Drum } from './plano/lair.ts';
const S = SHIFT.espinoso;
export const { shrunk, ROOMS, HEARTH, HOLES, L_PANELS, TABLE, STEPS, LOAF, STOOL, DRAWER, CUP, CANDLE, DISHES, BASKET, SHELF_E, SHELF_W, CAN, CASE, SPOOL, NICHE, TOYSHELF, TRACK, DRESSER, CLOCK, POT, LOGS, HOBS, RUG, BED, CAGE, BENCH, POTS, DESK, TOMES, RULER, COT, CUBE, CUBES, FORT, REMEDY, REMEDY_FLAG, TAPS, L_TEXT } = P;
export const LAIRHOUSE = moved(P.LAIRHOUSE, S), COTTAGE = moved(P.COTTAGE, S), L_LIFTS = moved(P.L_LIFTS, S), LAIR_ZONES = moved(P.LAIR_ZONES, S);
import type { V3 } from '../core/math.ts';
export const fromLair = (x: number, y: number, z: number): V3 => moved(P.fromLair(x, y, z), S);
export const toLair = (p: V3): V3 => P.toLair({ ...p, x: p.x - S.dx, z: p.z - S.dz });
export const lairAt = (p: V3): P.LairRoom | null => P.lairAt({ ...p, x: p.x - S.dx, z: p.z - S.dz });
