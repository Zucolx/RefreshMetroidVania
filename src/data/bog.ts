// Pantano: su plano (data/plano/bog.ts), llevado a su sitio del mundo.
import * as P from './plano/bog.ts';
import { ask, moved, SHIFT } from './atlas.ts';
const S = SHIFT.pantano;
export const { BOG, DECK, RUNGS, TOWER_TOP } = P;
export const BP = moved(P.BP, S), ROADS = moved(P.ROADS, S), WALKS = moved(P.WALKS, S), MUD = moved(P.MUD, S), FROGS = moved(P.FROGS, S);
export const mudAt = ask(P.mudAt, S);
