// Bosque espinoso: su plano (data/plano/thorn.ts), llevado a su sitio del mundo.
import * as P from './plano/thorn.ts';
import { moved, SHIFT } from './atlas.ts';
const S = SHIFT.espinoso;
export const { PETAL, LEVELS, LAIR, ROSE_TOP, MEMORIES, HEDGES } = P;
export const TP = moved(P.TP, S), ROADS = moved(P.ROADS, S), STEMS = moved(P.STEMS, S), ROOTS = moved(P.ROOTS, S), FUSES = moved(P.FUSES, S);
