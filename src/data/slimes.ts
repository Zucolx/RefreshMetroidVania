// Asentamiento slime: su plano (data/plano/slimes.ts), llevado a su sitio del mundo.
import * as P from './plano/slimes.ts';
import { ask, moved, SHIFT } from './atlas.ts';
const S = SHIFT.slimes;
export const { SODA, CELESTE, TRACK_W, PAGES, FLASK_TOP, BENCHES, BARRELS } = P;
export const SP = moved(P.SP, S), ROADS = moved(P.ROADS, S), TRACK = moved(P.TRACK, S), LOOP = moved(P.LOOP, S), COILS = moved(P.COILS, S), HOOPS = moved(P.HOOPS, S), LAP = moved(P.LAP, S), CABLES = moved(P.CABLES, S);
export const slickAt = ask(P.slickAt, S), trackAt = ask(P.trackAt, S);
