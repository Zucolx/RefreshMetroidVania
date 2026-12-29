// Fragua enana y Volcán: su plano (data/plano/forge.ts), llevado a su sitio del mundo.
import * as P from './plano/forge.ts';
import { ask, moved, SHIFT } from './atlas.ts';
const S = SHIFT.fragua;
export const { LAVA, POOL, wrapA, HALLWAY, HATCH, GAPS, FALLS, ROOF, LAMPS } = P;
export const VC = moved(P.VC, S), FP = moved(P.FP, S), LAIR = moved(P.LAIR, S), BONES = moved(P.BONES, S), SHRINE = moved(P.SHRINE, S), RIFT = moved(P.RIFT, S), PASS = moved(P.PASS, S), ROADS = moved(P.ROADS, S), CANAL = moved(P.CANAL, S);
import type { V3 } from '../core/math.ts';
import type { P2 } from './terrain.ts';
export const TUNNEL = { ...P.TUNNEL, from: P.TUNNEL.from + S.dz, to: P.TUNNEL.to + S.dz, y: (z: number): number => P.TUNNEL.y(z - S.dz) };
export const RAIL = { len: P.RAIL.len, p: P.RAIL.p.map((p) => moved(p, S)) };
export const polar = (a: number, r: number): P2 => moved(P.polar(a, r), S);
export const terrace = P.terrace, cone = ask(P.cone, S), lavaAt = ask(P.lavaAt, S);
export const railAt = (s: number): { p: V3; yaw: number; pitch: number } => { const q = P.railAt(s); return { ...q, p: moved(q.p, S) }; };
