// El castillo: su plano (data/plano/castle.ts), llevado a su sitio del mundo.
import * as P from './plano/castle.ts';
import { moved, SHIFT } from './atlas.ts';
export type { Panel, ClockDef, Wing } from './plano/castle.ts';
const S = SHIFT.valle;
export const { CLOCKS, LV, CORE, DOORS, WELL, CRACK, PANELS, pieces, boxOf, SHELVES, RING, COLUMNS, STAIRS, CASTLE_TEXT } = P;
export const KEEP = moved(P.KEEP, S), LIFTS = moved(P.LIFTS, S), APPROACH = moved(P.APPROACH, S);
import type { V3 } from '../core/math.ts';
const back = (p: V3): V3 => ({ ...p, x: p.x - S.dx, z: p.z - S.dz });
export const toKeep = (p: { x: number; z: number }): { x: number; z: number } => P.toKeep({ x: p.x - S.dx, z: p.z - S.dz });
export const fromKeep = (x: number, y: number, z: number): V3 => { const q = P.fromKeep(x, y, z); return { ...q, x: q.x + S.dx, z: q.z + S.dz }; };
export const wingAt = (p: V3): P.Wing | null => P.wingAt(back(p));
export const indoors = (p: V3): boolean => P.indoors(back(p));
