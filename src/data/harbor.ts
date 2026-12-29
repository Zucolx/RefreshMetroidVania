// Puerto Salitre: su plano (data/plano/harbor.ts), llevado a su sitio del mundo.
import * as P from './plano/harbor.ts';
import { ask, moved, SHIFT } from './atlas.ts';
const S = SHIFT.puerto;
export const { TIDE, DECK, COFA, YARDS, RACE, CLUES, BOTTLES } = P;
export const HP = moved(P.HP, S), LIGHT = moved(P.LIGHT, S), RIGS = moved(P.RIGS, S), RAFTS = moved(P.RAFTS, S), BUOYS = moved(P.BUOYS, S), ROADS = moved(P.ROADS, S);
export const OLD = { ...P.OLD, x: P.OLD.x + S.dx, z: P.OLD.z + S.dz }, SIPHON = { ...P.SIPHON, path: moved(P.SIPHON.path, S) };
export const HOUSES = P.HOUSES.map(([x, z, ...q]): [number, number, number, string, string] => [x + S.dx, z + S.dz, ...q]);
export const siphonAt = ask(P.siphonAt, S), tideAt = ask(P.tideAt, S), openSea = ask(P.openSea, S);
