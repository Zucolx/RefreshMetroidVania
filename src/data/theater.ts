// El Gran Teatro: su plano (data/plano/theater.ts), llevado a su sitio del mundo.
import * as P from './plano/theater.ts';
import { COACH } from './plano/valley.ts';
import { moved, SHIFT } from './atlas.ts';
export type { SetId, ActDef, Room } from './plano/theater.ts';
const S = SHIFT.teatro;
export const { TL, TP, TDOORS, HOLES, T_PANELS, T_STAIRS, LANDING, BEAMS, BOARDS, ROWS, ACTS, ROPES, POSTER, T_TEXT } = P;
export const STAGEHOUSE = moved(P.STAGEHOUSE, S), T_LIFTS = moved(P.T_LIFTS, S);
import type { V3 } from '../core/math.ts';
/** La verja de los carruajes es del castillo: se queda con el valle. */
export const AP = { ...moved(P.AP, S), gate: moved(COACH, SHIFT.valle) }, AVENUE = moved(P.AVENUE, S);
export const toTheater = (p: { x: number; z: number }): { x: number; z: number } => P.toTheater({ x: p.x - S.dx, z: p.z - S.dz });
export const fromTheater = (x: number, y: number, z: number): V3 => { const q = P.fromTheater(x, y, z); return { ...q, x: q.x + S.dx, z: q.z + S.dz }; };
export const roomAt = (p: V3): P.Room | null => P.roomAt({ ...p, x: p.x - S.dx, z: p.z - S.dz });
