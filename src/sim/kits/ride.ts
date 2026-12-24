// Monturas del dash a toda velocidad: patineta de escudo, cohete, levitación y
// ola. Todas duran mientras se mantenga la dirección y esquivan solas lo fino.
import { CONFIG as C } from '../../data/config.ts';
import { clamp, turnTo, wrap, yawOf, type V3 } from '../../core/math.ts';
import type { Game } from '../game.ts';
import type { KitInput } from './kit.ts';

export interface Ride { yaw: number; release: number; t: number; /** Impulso de la gelatina amarilla: entra deprisa y se va despacio. */ boost: number }
export const newRide = (yaw: number): Ride => ({ yaw, release: 0, t: 0, boost: 0 });
/** Se suelta la dirección un instante: la montura se acaba. */
export const RELEASE = 0.18;

/** Agua donde se hunde: honda y sin puente, pasarela ni hielo encima. */
function deep(g: Game, x: number, y: number, z: number): boolean {
  const m = g.level.lava(x, z); if (m > -90 && m - g.level.height(x, z) > 0.1 && m < y + 1.5 && !(g.story?.has('amulet_magma') && !g.story.data.off.includes('magma')) && (g.physics.ground(x, y + 1.5, z, y + 1.5 - m + 1)?.y ?? -99) < m + 0.2) return true;
  if (g.player.tides) return false; const w = g.level.water(x, z); return w - g.level.height(x, z) > 0.95 && w < y + 1 && (g.physics.ground(x, y + 1.5, z, y + 1.5 - w + 1)?.y ?? -99) < w - 0.95;
}
/** Suelo o agua bajo quien flota, mirando un poco por delante para subir las orillas; null si no hay nada cerca. */
export function skim(g: Game, p: { pos: V3; vel: V3 }): number | null {
  let best: number | null = null;
  for (const t of [0, 0.07, 0.14]) { const x = p.pos.x + p.vel.x * t, z = p.pos.z + p.vel.z * t, h = g.physics.ground(x, p.pos.y + 0.9, z, 16), w = Math.max(g.level.water(x, z), g.level.lava(x, z) + 0.3), y = h ? h.y : -99, v = w > y && w < p.pos.y + 0.6 ? w : h && h.ny > 0.66 ? y : null; if (v !== null && (best === null || v > best)) best = v; } return best;
}
/** Distancia libre en un rumbo, a la altura de las rodillas y sin caer al agua honda. */
function room(g: Game, at: V3, yaw: number, max: number, float: boolean): number {
  if (!float) for (let d = 3; d < max; d += 2.5) if (deep(g, at.x + Math.sin(yaw) * d, at.y, at.z + Math.cos(yaw) * d)) { max = d; break; }
  const h = g.physics.cast({ x: at.x, y: at.y + 0.75, z: at.z }, Math.sin(yaw), 0, Math.cos(yaw), max); return !h || h.ny > 0.55 ? max : h.dist;
}
/**
 * Ayuda al volante: si un tronco, un poste o una esquina se cruza y hay hueco
 * al lado, corrige un poco el rumbo; con el agua honda, igual. Ante una pared
 * de verdad no hace nada. Quien flota (`float`) no teme al agua.
 */
export function dodge(r: Ride, g: Game, at: V3, speed: number, dt: number, float = false): void {
  const k = C.ride.assist; if (k <= 0) return;
  const max = clamp(speed * 0.72, 7, 18), side = (s: number, y = r.yaw): V3 => ({ x: at.x + Math.cos(y) * s, y: at.y, z: at.z - Math.sin(y) * s });
  const L = room(g, side(0.55), r.yaw, max, float), R = room(g, side(-0.55), r.yaw, max, float), near = Math.min(L, R, room(g, at, r.yaw, max, float)); if (near >= max) return;
  if (g.props.fragile({ x: at.x + Math.sin(r.yaw) * near, y: at.y + 1, z: at.z + Math.cos(r.yaw) * near }, 1.6)) return;
  let best = 0, score = near + 2.2; for (const a of [0.12, 0.25, 0.4, 0.6]) for (const s of [1, -1]) { const y = r.yaw + a * s, d = Math.min(room(g, side(0.5, y), y, max, float), room(g, side(-0.5, y), y, max, float)) - a * 3.4 + (Math.sign(L - R) === s ? 0.5 : 0); if (d > score) { score = d; best = a * s; } }
  if (best) r.yaw = turnTo(r.yaw, r.yaw + best, k * (1 + (1 - near / max) * 3.4) * dt);
}
/** Dirección, esquiva y velocidad de cualquier montura. */
export function steer(r: Ride, g: Game, p: { pos: V3; vel: V3; yaw: number; faceYaw: number | null }, inp: KitInput, speed: number, turn: number, dt: number, float = false): void {
  r.t += dt; let want = 0; const fast = p.pos.y - g.level.height(p.pos.x, p.pos.z) < 1.5 ? g.level.slick(p.pos.x, p.pos.z) : 0; r.boost += (fast - r.boost) * Math.min(1, dt * (fast > r.boost ? 6 : 0.9)); speed *= 1 + C.slick.ride * r.boost; if (r.boost > 0.5) g.story?.tip('amarilla');
  if (inp.moving) { r.release = 0; const y = yawOf(inp.move.x, inp.move.z); want = Math.abs(wrap(y - r.yaw)); r.yaw = turnTo(r.yaw, y, turn * dt); } else r.release += dt;
  // Quien gira a fondo manda: la ayuda solo acompaña al ir recto.
  if (want < 0.5) dodge(r, g, p.pos, speed, dt, float);
  p.yaw = r.yaw; p.faceYaw = null; p.vel.x = Math.sin(r.yaw) * speed; p.vel.z = Math.cos(r.yaw) * speed;
}
