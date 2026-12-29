// Valle del castillo: su plano (data/plano/valley.ts), llevado a su sitio del mundo.
import * as P from './plano/valley.ts';
import { moved, SHIFT } from './atlas.ts';
const S = SHIFT.valle;
export const VP = moved(P.VP, S), ROADS = moved(P.ROADS, S);
export const gorge = (z: number): number => P.gorge(z - S.dz) + S.dx;
