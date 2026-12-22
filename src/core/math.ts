export type V3 = { x: number; y: number; z: number };
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const approach = (v: number, to: number, step: number) => (v < to ? Math.min(v + step, to) : Math.max(v - step, to));
export const smooth = (u: number) => u * u * (3 - 2 * u);
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
/** Suavizado exponencial independiente de los fotogramas. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const TAU = Math.PI * 2;
/** Ángulo en (-π, π]. */
export function wrap(a: number): number {
  a = (a + Math.PI) % TAU;
  return (a <= 0 ? a + TAU : a) - Math.PI;
}
export const dampAngle = (a: number, b: number, rate: number, dt: number) => a + wrap(b - a) * (1 - Math.exp(-rate * dt));
export const turnTo = (a: number, b: number, step: number) => { const d = wrap(b - a); return a + clamp(d, -step, step); };
/** Rumbo de un vector del plano (0 = +z, crece hacia +x). */
export const yawOf = (x: number, z: number) => Math.atan2(x, z);
export const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const dist3 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Azar con semilla: la simulación se puede repetir igual en las pruebas. */
export class Rng {
  private s: number;
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  chance(p: number) { return this.next() < p; }
}
