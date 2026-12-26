// Posturas de descanso: qué hace el cuerpo de cada uno al sentarse a la mesa,
// al aplaudir, al hablar en una escena y en sus dos animaciones de reposo.
import { clamp, easeOut, lerp, smooth } from '../core/math.ts';
import type { CharId } from '../data/characters.ts';
import { DUO, PINK_SONG } from '../data/idles.ts';
import type { Extra } from '../sim/stage.ts';
import type { Mood } from './head.ts';
import type { Pose } from './pose.ts';

type Set = (o: Partial<Pose>) => void;
/** Lo que cambia además de la postura. `goo`: cuánto se ha derretido; `armed`: si se le ve el arma. */
export interface Act { rate: number; mood: Mood; shut: boolean; spin: number; goo: number; gape: number; armed: boolean; mouth: number; /** Cuánto cuelga boca abajo. */ hang: number }
/** De 0 a 1 entre los segundos `a` y `b`. */
const ramp = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));
/** Dentro de [a, b], con entrada y salida de `s` segundos. */
const during = (t: number, a: number, b: number, s = 0.3) => ramp(t, a, a + s) * (1 - ramp(t, b - s, b));
const STILL: Partial<Pose> = { hx: 0, hz: 0, hYaw: 0, hRoll: 0, sYaw: 0, sRoll: 0, nYaw: 0, nRoll: 0, lx: 0.12, ly: 0, lz: 0.03, lp: 0, lt: 0.25, rx: -0.12, ry: 0, rz: -0.03, rp: 0, rt: -0.3 };
/** Cuándo la piedra va y viene por la hoja (0…1) y cuándo se ha prendido la mecha. */
export const hone = (t: number) => 0.5 - 0.5 * Math.cos(t * 4);
export const fuse = (t: number) => t > 3.4 && t < 4.3;
export const edge = (t: number) => (t * 0.6) % 1;

/** Comer y beber a la mesa: pan con la izquierda, zumo con la derecha. */
export const bite = (t: number): [number, number] => [Math.max(0, Math.sin(t * 0.9)) ** 6, Math.max(0, Math.sin(t * 0.9 + 3.6)) ** 6];

export function actPose(who: CharId, a: Extra, t: number, set: Set): Act {
  const o: Act = { rate: 9, mood: 'normal', shut: false, spin: 0, goo: 0, gape: 0, armed: false, mouth: 0, hang: 0 }, q = a.t, br = Math.sin(t * 1.9);
  if (a.act === 'sit' || a.act === 'clap') {
    const [eat, sip] = a.act === 'sit' ? bite(q) : [0, 0], b = Math.sin(t * 1.5) * 0.008, robe = who === 'maga' ? 0.86 : 1;
    set({ ...STILL, hy: -0.44 + b, nYaw: Math.sin(q * 0.4) * 0.35, sPitch: 0.12 - sip * 0.1, nPitch: 0.04 + eat * 0.1 - sip * 0.32, lx: 0.13, lz: 0.4 * robe, lt: 0.2, rx: -0.13, rz: 0.34 * robe, rt: -0.2, Lx: 0.02 - eat * 0.1, Ly: -0.26 + eat * 0.34, Lz: 0.34 - eat * 0.12, Le: 0.7, Rx: -0.02 + sip * 0.1, Ry: -0.27 + sip * 0.36, Rz: 0.33 - sip * 0.11, Re: 0.7, bx: 0.1, by: 0.95 - sip * 0.75, bz: 0.2 - sip * 0.8 });
    if (eat > 0.5 || sip > 0.5) o.mood = 'calm';
    if (a.act === 'clap') { const k = Math.abs(Math.sin(Math.max(0, q) * 10)), up = Math.max(0, Math.sin(Math.max(0, q) * 6.5)) * (q < 0.5 ? 1 : 0.35); set({ hy: -0.43 + up * 0.07, sPitch: 0.02, nPitch: -0.12, nYaw: 0, Lx: -0.1 + k * 0.12, Ly: -0.06, Lz: 0.32, Le: 0.8, Rx: 0.1 - k * 0.12, Ry: -0.06, Rz: 0.32, Re: 0.8, bx: 0.3, by: 0.8, bz: 0.5 }); o.mood = 'calm'; o.rate = 24; }
    return o;
  }
  if (a.act === 'walk') { const p = t * 9, s = Math.sin(p), c = Math.cos(p); set({ ...STILL, hy: -0.05 + Math.abs(s) * 0.02, sPitch: 0.06, lz: s * 0.2, ly: Math.max(0, c) * 0.1, rz: -s * 0.2, ry: Math.max(0, -c) * 0.1, Ly: -0.44, Lz: -s * 0.16, Ry: -0.44, Rz: s * 0.16 }); o.rate = 14; return o; }
  if (a.act === 'stand' || a.act === 'talk') {
    o.armed = true; o.rate = 8; set({ hy: -0.012 + br * 0.005 }); if (a.act === 'talk') { const n = Math.sin(t * 5), w = Math.sin(t * 2.3); set({ nPitch: n * 0.05, Lx: 0.06 + w * 0.05, Ly: -0.2 + n * 0.04, Lz: 0.27, Le: 0.6, sYaw: w * 0.08 }); o.gape = Math.max(0, Math.sin(t * 13)) * 0.5; }
    return o;
  }
  set({ ...STILL, hy: -0.015 + br * 0.004, sPitch: 0.03, nPitch: 0, Le: 0.6, Re: 0.6 });
  if (a.kind === DUO) return dance(q, set, o);
  const first = a.kind === 0;
  switch (who) {
    case 'espadachin':
      if (first) {
        // Rodilla en tierra, la hoja tendida delante y la piedra a lo largo del filo
        const s = 0.18 + hone(q) * 0.3; o.armed = true; o.rate = 12;
        set({ hy: -0.43, hz: -0.04, sPitch: 0.26, nPitch: 0.34, nYaw: 0.18 + hone(q) * 0.28, lx: 0.17, lz: 0.32, lt: 0.2, rx: -0.13, rz: -0.36, ry: 0.03, rp: 1.15, rt: -0.1, Rx: -0.05, Ry: -0.3, Rz: 0.27, Re: 0.9, bx: 0.98, by: 0.08, bz: 0.16, Lx: -0.21 + s * 0.98, Ly: -0.245, Lz: 0.27 + s * 0.16, Le: 0.8 });
      } else {
        const w = Math.sin(q * 1.6); o.shut = true; o.mood = 'calm'; o.rate = 7;
        set({ hx: w * 0.02, hRoll: w * 0.035, sRoll: -w * 0.05, nRoll: w * 0.08, sPitch: 0.04, nPitch: 0.06 + Math.sin(q * 3) * 0.03, Lx: -0.11, Ly: 0.075, Lz: 0.25, Le: 0.85, Rx: 0.11, Ry: 0.075, Rz: 0.25, Re: 0.85, bx: 0.2, by: 0.7, bz: 0.6, rp: Math.max(0, Math.sin(q * 6.28)) * 0.25 });
      }
      break;
    case 'maga': o.armed = true;
      set({ Rx: -0.2, Ry: -0.2, Rz: 0.2, Re: 0.5, bx: 0, by: 1, bz: 0.12 });
      if (first) { const p = (q % 1.5) / 1.5; set({ sPitch: 0.08, nPitch: 0.3, nYaw: 0.16 - p * 0.24, Lx: 0.02 - during(q % 1.5, 0.65, 1.1, 0.15) * 0.1, Ly: -0.24 + during(q % 1.5, 0.65, 1.1, 0.15) * 0.1, Lz: 0.33, Le: 0.7 }); }
      else { const w = Math.sin(q * 1.3); o.mood = 'calm'; set({ hRoll: w * 0.03, sYaw: w * 0.12, sPitch: -0.06, nPitch: -0.26, nYaw: 0.28 + w * 0.15, Lx: 0.13 + w * 0.05, Ly: 0.22 + Math.sin(q * 2.1) * 0.03, Lz: 0.27, Le: 0.5 }); }
      break;
    case 'artificiero':
      if (first) {
        // Afloja, aprieta… se prende la mecha, y la apaga con los dedos
        const lit = fuse(q), pinch = ramp(q, 3.95, 4.25) * (1 - ramp(q, 4.4, 4.7)), relief = during(q, 4.35, 5.7, 0.3), sh = lit ? Math.sin(q * 60) * 0.008 : 0, tw = Math.sin(q * 9); o.rate = lit ? 26 : 11; if (relief > 0.4) o.mood = 'calm';
        set({ sPitch: 0.2 - (lit ? 0.24 : 0) - relief * 0.16, nPitch: 0.3 - (lit ? 0.22 : 0) - relief * 0.5, nRoll: lit ? 0 : tw * 0.03, hy: lit ? -0.07 : -0.03, Lx: -0.11 + sh, Ly: -0.23 + (lit ? 0.02 : 0), Lz: 0.33, Le: 0.7, Rx: 0.02 + sh + pinch * 0.12, Ry: -0.22 + tw * 0.008 + (lit ? 0.18 : 0) + pinch * 0.04, Rz: 0.34 - (lit ? 0.1 : 0) + pinch * 0.12, Re: 0.85, bx: 0.8, by: 0.1 + tw * 0.12, bz: 0.35 });
        if (lit) set({ lx: 0.17, lz: 0.16, rx: -0.17, rz: -0.16 });
      } else { const s = q * 10; set({ hx: Math.sin(s) * 0.012, hRoll: Math.sin(s) * 0.02, sPitch: -0.05, nPitch: -0.28, nYaw: -0.12, lx: 0.16, rx: -0.17, Lx: 0.13, Ly: -0.35, Lz: 0.03, Le: 1, Rx: 0.02 + Math.sin(s) * 0.05, Ry: 0.43, Rz: 0.06 + Math.cos(s) * 0.05, Re: 0.4, bx: 0, by: 1, bz: 0.1 }); o.rate = 20; }
      break;
    case 'alquimista':
      if (first) { const e = ramp(q, 5.2, 5.45), w = Math.sin(q * 2) * 0.03; o.armed = true; set({ hy: -0.03, sPitch: 0.12 - e * 0.18, nPitch: 0.24 - e * 0.42, Lx: -0.05, Ly: -0.27 + e * 0.46, Lz: 0.33 - e * 0.05, Le: 0.7, Rx: 0.06 + w - e * 0.2, Ry: 0.02 + w - e * 0.05, Rz: 0.31, Re: 0.9, bx: lerp(0.93, 0.1, e), by: lerp(-0.32 + w, 1, e), bz: 0.1 }); }
      else { const u = Math.sin(q * 5.03); set({ sPitch: 0.04, nPitch: -0.16 + Math.sin(q * 10) * 0.03, nYaw: u * 0.12, Lx: 0.03, Ly: -0.24 + u * 0.045, Lz: 0.32, Le: 0.75, Rx: -0.03, Ry: -0.24 - u * 0.045, Rz: 0.32, Re: 0.75, bx: 0, by: 0.6, bz: 0.8 }); o.rate = 24; }
      break;
    case 'rosa':
      if (first) {
        // El caballete queda a su izquierda, de cara a quien mira
        const s = Math.sin(q * 15.7), c = Math.cos(q * 15.7), done = ramp(q, 5.2, 5.5), dip = during(q % 1.9, 1.45, 1.9, 0.12); o.armed = true; o.rate = 16;
        set({ hYaw: 0.12, sYaw: 0.3 - done * 0.3, nYaw: 0.62 - done * 0.3, nPitch: 0.02 - done * 0.1, sPitch: 0.05 - done * 0.12, hy: -0.02 + done * Math.abs(Math.sin(q * 9)) * 0.06, lx: 0.12, lz: 0.08, rx: -0.13, rz: -0.08, Rx: lerp(-0.34, -0.24, done) - dip * 0.02, Ry: lerp(-0.2 - dip * 0.12, 0.34, done), Rz: lerp(0.2, 0.08, done), Re: 0.8, bx: lerp(0.98, -0.2, done), by: lerp(0.13 + s * 0.05 + Math.sin(q * 0.9) * 0.08 - dip * 0.3, 1, done), bz: lerp(0.12 + c * 0.03, 0.05, done), Lx: lerp(0.13, 0.26, done), Ly: lerp(-0.36, 0.34, done), Lz: lerp(0.02, 0.06, done), Le: 1 }); if (done > 0.5) o.mood = 'calm';
      } else { o.goo = melt(q); for (const [n] of PINK_SONG) if (q >= n && q < n + 0.3) o.mouth = 1 - (q - n) / 0.3; set({ hy: -0.35 * o.goo, sPitch: 0.3 * o.goo, Lx: 0.3, Ly: -0.2, Rx: -0.3, Ry: -0.2 }); }
      break;
    case 'metal':
      if (first) { const w = Math.sin(q * 2.4); o.rate = 14; o.mood = 'calm'; set({ sPitch: 0.04, nPitch: 0.2, nYaw: w * 0.2, hRoll: w * 0.03, Lx: 0.1 + Math.max(0, w) * 0.05, Ly: -0.15 + w * 0.07, Lz: 0.28, Le: 0.85, Rx: -0.1 - Math.max(0, -w) * 0.05, Ry: -0.15 - w * 0.07, Rz: 0.28, Re: 0.85 }); }
      else { o.goo = melt(q); set({ hy: -0.35 * o.goo, sPitch: 0.3 * o.goo, Lx: 0.3, Ly: -0.2, Rx: -0.3, Ry: -0.2 }); }
      break;
    case 'esgrimista': o.armed = true;
      if (first) {
        // Saluda: hoja vertical ante la cara, y abajo de golpe. Una reverencia, y otra vez.
        const s = (from: number) => { const up = ramp(q, from, from + 0.5), dn = easeOut(clamp((q - from - 1.45) / 0.3, 0, 1)); return [up * (1 - dn), dn] as const; }, [u1, d1] = s(0.15), [u2, d2] = s(3.15), up = Math.max(u1, u2), bow = during(q, 2.05, 3.1, 0.35), down = q < 3.15 ? d1 : d2; o.rate = 26; if (up > 0.6) o.shut = q % 3 > 0.9 && q % 3 < 1.3;
        set({ hy: -0.01, lx: 0.075, rx: -0.07, lz: 0.02, rz: 0, lt: 0.45, rt: -0.45, sPitch: -0.03 + bow * 0.55, nPitch: 0.02 + bow * 0.25, hYaw: 0, Rx: lerp(-0.16, 0.13, up) - down * (1 - up) * 0.1, Ry: lerp(-0.33, 0.03, up), Rz: lerp(0.13, 0.27, up), Re: 0.6, bx: lerp(-0.3, 0.02, up), by: lerp(-0.6, 1, up), bz: lerp(0.75, 0.05, up), Lx: lerp(0.13, 0.32, bow), Ly: lerp(-0.36, -0.1, bow), Lz: lerp(0.01, -0.24, bow), Le: 1 });
      } else { const k = 0.18 + edge(q) * 0.3; o.rate = 16; set({ hYaw: -0.1, sPitch: 0.06, nPitch: 0.2, nYaw: 0.2 + edge(q) * 0.25, nRoll: 0.06, Rx: 0.0, Ry: -0.26, Rz: 0.24, Re: 0.8, bx: 0.9, by: 0.28, bz: 0.34, Lx: -0.32 + k * 0.92, Ly: -0.2 + k * 0.27, Lz: 0.25 + k * 0.33, Le: 0.7 }); }
      break;
    case 'titiritero':
      // Cuelga boca abajo de su hilo y se zurce la levita; o teje entre los dedos la silueta de su títere y la deshace
      if (first) { const up = ramp(q, 0.15, 0.6) * (1 - ramp(q, 5.3, 5.8)), w = Math.sin(q * 6) * 0.05 * up; o.hang = up; o.rate = 12; set({ hy: 0, sPitch: 0.1 * up, sRoll: Math.sin(q * 1.6) * 0.08 * up, nPitch: 0.3 * up, lx: 0.045, ly: 0, lz: 0, rx: -0.045, ry: 0.12 * up, rz: 0.03, Lx: -0.02 + w, Ly: -0.1, Lz: 0.28, Le: 0.8, Rx: 0.04 - w, Ry: -0.16 + w, Rz: 0.26, Re: 0.8 }); }
      else { const up = ramp(q, 0.1, 0.6) * (1 - ramp(q, 5.4, 5.9)), w = Math.sin(q * 3.4) * 0.03 * (q < 4.6 ? 1 : 0), sad = ramp(q, 4.7, 5.2) * up; o.rate = 11; if (sad > 0.4) o.shut = true; set({ sPitch: 0.06, nPitch: (0.22 + sad * 0.12) * up, lx: 0.085, lz: 0.03, rx: -0.085, rz: -0.03, Lx: lerp(-0.02, 0.0, up) + w, Ly: lerp(-0.14, -0.04 - sad * 0.16, up), Lz: 0.33, Le: 0.75, Rx: lerp(0.06, 0.0, up) - w, Ry: lerp(-0.2, -0.04 - sad * 0.16, up), Rz: 0.33, Re: 0.75 }); }
      break;
    case 'relojero':
      // Abre su reloj de bolsillo y da golpecitos; o sujeta un engranaje y lo ajusta
      if (first) { const up = ramp(q, 0.1, 0.6) * (1 - ramp(q, 5.3, 5.9)), nod = Math.floor(q) % 2 ? 0.05 : 0; o.rate = 10; o.armed = false; set({ sPitch: 0.02, nPitch: 0.1 + up * 0.22 + nod * up, nYaw: up * 0.12, lx: 0.09, lz: 0.03, rx: -0.1, rz: -0.02, Lx: lerp(0.06, 0.06, up), Ly: lerp(-0.3, 0.0, up), Lz: lerp(-0.17, 0.29, up), Le: 0.8, Rx: lerp(-0.13, -0.05, up), Ry: lerp(-0.4, -0.16, up), Rz: lerp(0.1, 0.24, up) + Math.max(0, Math.sin(q * 6.28)) * 0.02 * up, Re: 0.8 }); }
      else { const up = ramp(q, 0.1, 0.6) * (1 - ramp(q, 5.3, 5.9)), w = Math.sin(q * 6.28) * 0.03 * up; o.rate = 14; o.armed = false; set({ sPitch: 0.08 * up, nPitch: 0.32 * up, Lx: lerp(0.06, 0.1, up), Ly: lerp(-0.3, -0.16, up), Lz: lerp(-0.17, 0.3, up), Le: 0.7, Rx: lerp(-0.13, -0.07, up) + w, Ry: lerp(-0.4, -0.09, up), Rz: lerp(0.1, 0.3, up), Re: 0.8 }); }
      break;
    case 'sunny':
      if (first) { const w = Math.sin(q * 0.8), up = ramp(q, 0.1, 0.6) * (1 - ramp(q, 5.4, 5.9)); o.rate = 9; o.shut = false; set({ hYaw: w * 0.18, sYaw: w * 0.24, sPitch: -0.04, nPitch: -0.05 - Math.max(0, w) * 0.06, lx: 0.12, lz: 0.14, rx: -0.13, rz: -0.12, rt: -0.7, Rx: lerp(-0.12, 0.07, up), Ry: lerp(-0.35, 0.16, up), Rz: lerp(0.06, 0.24, up), Re: 0.95, Lx: lerp(0.13, -0.09, up), Ly: lerp(-0.36, 0.17, up), Lz: lerp(0, 0.4, up), Le: 0.8 }); }
      else { const pip = ramp(q, 0.05, 0.3) * (1 - ramp(q, 0.85, 1.1)), arm = ramp(q, 0.9, 1.5) * (1 - ramp(q, 5.2, 5.8)), pet = during(q, 2.6, 4.8, 0.35); o.rate = 12; if (arm > 0.5) o.mood = 'calm'; set({ sPitch: 0.02 - arm * 0.05, nPitch: -0.06, nYaw: arm * 0.5, nRoll: arm * 0.08, Lx: lerp(0.13, 0.22, arm), Ly: lerp(-0.36, 0.02, arm), Lz: lerp(0, 0.36, arm), Le: 0.6, Rx: lerp(lerp(-0.12, 0.13, pip), 0.3, pet), Ry: lerp(lerp(-0.36, 0.12, pip), 0.16 + Math.sin(q * 7) * 0.03, pet), Rz: lerp(lerp(0.04, 0.21, pip), 0.32, pet), Re: 0.8 }); o.mouth = pip; }
      break;
    case 'lobodragon': wolf(first, q, t, set, o); break;
  }
  return o;
}
const melt = (q: number) => ramp(q, 0, 0.5) * (1 - ramp(q, 5.4, 5.9));

/** Se desgarra la camiseta y aúlla; o se sienta a coserla. */
function wolf(first: boolean, q: number, t: number, set: Set, o: Act): void {
  if (!first) {
    const sit = ramp(q, 0, 0.5) * (1 - ramp(q, 5.55, 6)), show = during(q, 5, 5.6, 0.2), k = (q * 2.5) % 1, s = Math.sin(k * 6.283); o.rate = 14;
    set({ hy: lerp(-0.02, -0.72, sit), sPitch: 0.3 - show * 0.3, nPitch: 0.34 - show * 0.5, nYaw: s * 0.04, lx: lerp(0.12, -0.1, sit), ly: 0.03 * sit, lz: lerp(0.03, 0.27, sit), lt: lerp(0.25, 1.4, sit), lp: 0.2 * sit, rx: lerp(-0.12, 0.1, sit), rz: lerp(-0.03, 0.33, sit), rt: lerp(-0.3, -1.4, sit), rp: 0.2 * sit, Lx: -0.07 + show * 0.14, Ly: -0.25 + show * 0.06, Lz: 0.22 - show * 0.06, Le: 0.9, Rx: 0.12 + s * 0.1 - show * 0.2, Ry: -0.2 + Math.abs(Math.sin(k * 3.1416)) * 0.16 - show * 0.02, Rz: 0.24 + Math.abs(Math.sin(k * 3.1416)) * 0.1 - show * 0.1, Re: 0.9, bx: 0.4, by: 0.3, bz: 0.8 }); if (show > 0.4) o.mood = 'calm'; return;
  }
  const grab = 1 - ramp(q, 1.25, 1.36), pull = clamp((q - 0.45) / 0.8, 0, 1), sh = Math.sin(t * 45) * 0.012 * pull, fling = during(q, 1.25, 1.75, 0.12), howl = during(q, 1.6, 4.1, 0.25), proud = ramp(q, 4, 4.5); o.mood = 'fierce'; o.rate = q < 1.25 ? 16 : 24; o.gape = Math.max(fling * 0.5, howl);
  if (grab > 0.5) set({ hy: -0.05 - pull * 0.05, sPitch: 0.14 + pull * 0.1, nPitch: 0.24, Lx: -0.13 + pull * 0.07 + sh, Ly: -0.11, Lz: 0.2, Le: 1, Rx: 0.13 - pull * 0.07 - sh, Ry: -0.11, Rz: 0.2, Re: 1, bx: 0, by: 0.4, bz: 0.9 });
  else set({ hy: -0.09 * howl, sPitch: lerp(-0.12, -0.3, howl) + proud * 0.24, nPitch: lerp(-0.15, -0.62, howl) + proud * 0.12, nYaw: howl * Math.sin(t * 2) * 0.12, lx: 0.2, lz: 0.06, lt: 0.4, rx: -0.2, rz: -0.06, rt: -0.45, Lx: lerp(0.4, 0.13, proud), Ly: lerp(0.08 + howl * 0.12, -0.35, proud), Lz: lerp(0.02, 0.01, proud), Le: 0.9, Rx: lerp(-0.42, -0.13, proud), Ry: lerp(0.08 + howl * 0.12, -0.35, proud), Rz: lerp(0.02, 0.01, proud), Re: 0.9, bx: 0, by: lerp(0.8, -0.5, proud), bz: 0.6 });
}

/** El baile de los slimes: pasos de lado, giro, ola con los brazos y ¡tachán! */
function dance(q: number, set: Set, o: Act): Act {
  const s = Math.sin(q * 6.283), c = Math.cos(q * 6.283); o.rate = 26; o.mood = 'calm';
  if (q < 2) set({ hx: s * 0.07, hy: -0.03 - Math.abs(c) * 0.05, hRoll: s * 0.12, sRoll: -s * 0.1, nRoll: s * 0.14, lx: 0.13 + s * 0.06, ly: Math.max(0, s) * 0.12, rx: -0.13 + s * 0.06, ry: Math.max(0, -s) * 0.12, Lx: 0.2, Ly: s > 0 ? 0.36 : -0.18, Lz: 0.12, Le: 0.9, Rx: -0.2, Ry: s > 0 ? -0.18 : 0.36, Rz: 0.12, Re: 0.9, bx: 0, by: 0.8, bz: 0.5 });
  else if (q < 3.2) { o.spin = smooth((q - 2) / 1.2) * Math.PI * 2; set({ hy: 0.01, nPitch: -0.12, lx: 0.05, rx: -0.07, ry: 0.06, rp: 0.4, Lx: 0.42, Ly: 0.12, Lz: 0.05, Le: 0.6, Rx: -0.42, Ry: 0.12, Rz: 0.05, Re: 0.6, bx: -0.8, by: 0.4, bz: 0.2 }); }
  else if (q < 5) set({ hy: -0.03 - Math.abs(s) * 0.05, hRoll: s * 0.1, sRoll: -s * 0.12, nRoll: s * 0.1, lx: 0.16, rx: -0.16, Lx: 0.4, Ly: 0.08 + s * 0.22, Lz: 0.08, Le: 0.7, Rx: -0.4, Ry: 0.08 - s * 0.22, Rz: 0.08, Re: 0.7, bx: -0.8, by: 0.4, bz: 0.2 });
  else { const u = easeOut(clamp((q - 5) / 0.3, 0, 1)); set({ hy: 0.03 * u, sPitch: -0.12 * u, nPitch: -0.3 * u, lx: 0.17, rx: -0.17, Lx: 0.24, Ly: lerp(-0.1, 0.4, u), Lz: 0.05, Le: 0.7, Rx: -0.24, Ry: lerp(-0.1, 0.4, u), Rz: 0.05, Re: 0.7, bx: -0.3, by: 1, bz: 0.1 }); }
  return o;
}
