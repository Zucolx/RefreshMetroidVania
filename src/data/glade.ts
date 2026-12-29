// Claro de las hadas: su plano (data/plano/glade.ts), llevado a su sitio del mundo.
import * as P from './plano/glade.ts';
import { moved, SHIFT } from './atlas.ts';
const S = SHIFT.claro;
export const { LAKE } = P;
export const GP = moved(P.GP, S), LANTERNS = moved(P.LANTERNS, S), LAMPS = moved(P.LAMPS, S), ROADS = moved(P.ROADS, S), RACES = moved(P.RACES, S);
