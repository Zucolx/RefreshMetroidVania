// Páramo rocoso: su plano (data/plano/moor.ts), llevado a su sitio del mundo.
import * as P from './plano/moor.ts';
import { ask, moved, SHIFT } from './atlas.ts';
const S = SHIFT.paramo;
export const { SEA, SHELLS } = P;
export const MP = moved(P.MP, S), NEST = moved(P.NEST, S), PIERS = moved(P.PIERS, S), CLIFF = moved(P.CLIFF, S), ROADS = moved(P.ROADS, S);
export const LANE = { ...P.LANE, x: P.LANE.x + S.dx, z0: P.LANE.z0 + S.dz, z1: P.LANE.z1 + S.dz }, SPANS = P.SPANS.map((s) => ({ ...s, a: moved(s.a, S), b: moved(s.b, S) })), BURROW = { ...P.BURROW, path: moved(P.BURROW.path, S), from: P.BURROW.from + S.dx, to: P.BURROW.to + S.dx };
export const riftX = (z: number): number => P.riftX(z - S.dz) + S.dx;
export const burrowAt = ask(P.burrowAt, S), dune = ask(P.dune, S), seaAt = ask(P.seaAt, S);
