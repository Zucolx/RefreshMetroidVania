// Copiado de RE·IMAGE (src/voices.js).
// Voces de los personajes: nadie habla con palabras grabadas; cada uno «habla»
// con las notas de su propio instrumento de teclado. El texto del diálogo se
// convierte en una melodía (las vocales son notas; la entonación sube en las
// preguntas, salta en las exclamaciones y cae al terminar la frase).
//
// Cada personaje jugable tiene además un MOTIVO de cuatro notas. Los nueve
// motivos, uno detrás de otro, forman «La canción de los Nueve», el tema
// principal del juego (music.js).
import { playNote, audioReady, audioTime } from './audio.js';

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  blues: [0, 3, 5, 6, 7, 10], whole: [0, 2, 4, 6, 8, 10], minPenta: [0, 3, 5, 7, 10], majPenta: [0, 2, 4, 7, 9],
  dread: [0, 1, 6, 7],
};

// inst: instrumento de teclado · base: nota más grave (MIDI) · span: grados que
// recorre · gap: separación mínima entre notas (s) · dur: duración de cada nota
// per: 'vowel' (una nota por vocal) o 'word' (una por palabra)
// motif: su compás de «La canción de los Nueve» (ya en su registro)
export const VOICES = {
  swordsman: { name: 'piano', inst: 'piano', base: 60, scale: 'major', span: 8, gap: 0.075, dur: 0.16, vol: 0.42, motif: [64, 69, 71, 72] },
  mage: { name: 'celesta', inst: 'celesta', base: 72, scale: 'lydian', span: 9, gap: 0.07, dur: 0.2, vol: 0.42, motif: [81, 84, 89, 88] },
  artificer: { name: 'clavinet', inst: 'clav', base: 48, scale: 'blues', span: 7, gap: 0.08, dur: 0.14, vol: 0.5, motif: [55, 52, 55, 60] },
  alchemist: { name: 'piano de juguete', inst: 'toypiano', base: 65, scale: 'whole', span: 8, gap: 0.065, dur: 0.14, vol: 0.46, motif: [74, 71, 67, 74] },
  puppeteer: { name: 'cajita de música', inst: 'musicbox', base: 67, scale: 'harmonic', span: 7, gap: 0.09, dur: 0.24, vol: 0.44, motif: [84, 83, 81, 88] },
  count: { name: 'órgano grave', inst: 'organ', base: 50, scale: 'minor', span: 6, gap: 0.1, dur: 0.16, vol: 0.32, steady: true, motif: [50, 57, 53, 50] },
  clockmaker: { name: 'clave', inst: 'harpsi', base: 57, scale: 'dorian', span: 7, gap: 0.09, dur: 0.12, vol: 0.4, steady: true, motif: [65, 69, 72, 69] },
  wolfdragon: { name: 'órgano de rock', inst: 'rockorgan', base: 38, scale: 'minPenta', span: 6, gap: 0.1, dur: 0.13, vol: 0.5, motif: [38, 41, 45, 50] },
  pinkslime: { name: 'xilófono', inst: 'xylo', base: 74, scale: 'majPenta', span: 8, gap: 0.06, dur: 0.14, vol: 0.5, motif: [83, 86, 91, 89] },
  metalslime: { name: 'vibráfono', inst: 'vibes', base: 62, scale: 'mixolydian', span: 8, gap: 0.085, dur: 0.2, vol: 0.44, motif: [67, 71, 74, 77] },
  fencer: { name: 'órgano de cámara', inst: 'organ', base: 62, scale: 'minor', span: 8, gap: 0.07, dur: 0.12, vol: 0.3, motif: [62, 69, 74, 73] },
  sunny: { name: 'acordeón alegre', inst: 'accordion', base: 64, scale: 'major', span: 8, gap: 0.07, dur: 0.13, vol: 0.38, motif: [67, 72, 76, 74] },
  // --- Reparto secundario ---
  witch: { name: 'clave desafinado', inst: 'harpsi', base: 60, scale: 'harmonic', span: 8, gap: 0.075, dur: 0.12, vol: 0.38, detune: 40 },
  narrator: { name: 'piano eléctrico', inst: 'epiano', base: 48, scale: 'minor', span: 7, gap: 0.2, dur: 0.5, vol: 0.3, per: 'word' },
  villager: { name: 'piano de pared', inst: 'upright', base: 55, scale: 'major', span: 7, gap: 0.075, dur: 0.14, vol: 0.42 },
  fairy: { name: 'copas de cristal', inst: 'glass', base: 79, scale: 'majPenta', span: 7, gap: 0.08, dur: 0.22, vol: 0.34 },
  dwarf: { name: 'acordeón', inst: 'accordion', base: 43, scale: 'dorian', span: 6, gap: 0.09, dur: 0.11, vol: 0.34 },
  goblin: { name: 'clavinet desafinado', inst: 'clav', base: 63, scale: 'blues', span: 6, gap: 0.06, dur: 0.1, vol: 0.44, detune: 35 },
  slimeFolk: { name: 'marimba', inst: 'marimba', base: 60, scale: 'majPenta', span: 8, gap: 0.07, dur: 0.18, vol: 0.5 },
  pirate: { name: 'acordeón marinero', inst: 'accordion', base: 40, scale: 'harmonic', span: 6, gap: 0.09, dur: 0.15, vol: 0.4, detune: 18, motif: [40, 47, 52, 51] },
  parrot: { name: 'piano de juguete chillón', inst: 'toypiano', base: 81, scale: 'majPenta', span: 6, gap: 0.05, dur: 0.07, vol: 0.4, detune: 25 },
  calamity: { name: 'piano grave', inst: 'darkpiano', base: 28, scale: 'dread', span: 4, gap: 0.26, dur: 1.2, vol: 0.44, per: 'word', cluster: true },
};

export const voiceOf = (id) => VOICES[id] || VOICES.villager;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const VOWEL = /[aeiouáéíóúüAEIOUÁÉÍÓÚÜ]/;
const LETTER = /[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/;

// Plan de notas de una frase: para cada carácter, null o { deg, vel }.
function plan(text, v) {
  const out = new Array(text.length).fill(null);
  const perWord = v.per === 'word';
  let deg = 2 + (hash(text) % 3);
  let prevLetter = false;
  const idx = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], letter = LETTER.test(ch);
    const sound = perWord ? letter && !prevLetter : VOWEL.test(ch);
    prevLetter = letter;
    if (!sound) continue;
    const code = ch.toLowerCase().charCodeAt(0);
    const step = v.steady ? (idx.length % 2 ? -1 : 1) * (1 + (code % 2)) : ((code * 7 + i * 3) % 5) - 2;
    deg = Math.max(0, Math.min(v.span, deg + step));
    const loud = ch !== ch.toLowerCase() && ch === ch.toUpperCase();
    out[i] = { deg, vel: loud ? 1.35 : 1 };
    idx.push(i);
  }
  // Entonación al final de cada frase.
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '?' && ch !== '!' && ch !== '.' && ch !== '…') continue;
    const tail = idx.filter((k) => k < i).slice(-3);
    if (!tail.length) continue;
    const lastDeg = out[tail[tail.length - 1]].deg;
    out[tail[tail.length - 1]].end = true;
    if (ch === '?') tail.forEach((k, n) => { out[k].deg = Math.min(v.span + 2, lastDeg + n + (n === tail.length - 1 ? 2 : 0)); });
    else if (ch === '!') { const o = out[tail[tail.length - 1]]; o.deg = Math.min(v.span + 2, o.deg + 2); o.vel *= 1.3; }
    else { const o = out[tail[tail.length - 1]]; o.deg = ch === '.' ? 0 : Math.max(0, o.deg - 1); o.vel *= 0.85; }
  }
  return out;
}

function degMidi(v, deg, pitch) {
  const sc = SCALES[v.scale];
  return v.base + pitch + sc[((deg % sc.length) + sc.length) % sc.length] + 12 * Math.floor(deg / sc.length);
}

// Una frase que se va diciendo a medida que el texto aparece en pantalla.
export class Speech {
  // pitch: semitonos de desplazamiento (para distinguir a los vecinos entre sí).
  constructor(voiceId, text, pitch = 0) {
    this.v = voiceOf(voiceId);
    this.pitch = pitch;
    this.notes = plan(text, this.v);
    this.said = 0;
    this.nextAt = 0;
  }

  // shown: número de caracteres ya visibles. Toca las notas nuevas.
  update(shown) {
    if (!audioReady()) { this.said = Math.floor(shown); return; }
    const v = this.v, now = audioTime(), to = Math.min(this.notes.length, Math.floor(shown));
    for (let i = this.said; i < to; i++) {
      const n = this.notes[i];
      // Las notas que llegan antes de tiempo se saltan (el ritmo lo marca `gap`),
      // igual que el texto que se muestra de golpe: no se recita entero.
      // La última nota de cada frase (la de la entonación) suena siempre.
      if (!n || (now < this.nextAt && !n.end)) continue;
      const t = Math.max(now, this.nextAt);
      this.nextAt = t + v.gap;
      const midi = degMidi(v, n.deg, this.pitch);
      playNote(v.inst, midi, { t, dur: n.end ? v.dur * 1.6 : v.dur, vel: v.vol * n.vel, bus: 'voice', detune: v.detune || 0 });
      if (v.cluster) playNote(v.inst, midi + 1, { t: t + 0.03, dur: v.dur, vel: v.vol * n.vel * 0.7, bus: 'voice' });
    }
    this.said = to;
  }
}

// Desplazamiento de tono propio de cada vecino (según su nombre).
export function pitchOf(name) { return (hash(name || '') % 7) - 3; }

// ---------------------------------------------------------------------------
// Motivos y exclamaciones
// ---------------------------------------------------------------------------
// Toca el motivo del personaje. gap: separación entre notas (s).
export function playMotif(id, { gap = 0.075, vel = 1, at = 0, bus = 'voice', hold = false } = {}) {
  const v = VOICES[id];
  if (!v || !v.motif || !audioReady()) return 0;
  const t = audioTime() + at;
  v.motif.forEach((m, i) => {
    const last = i === v.motif.length - 1;
    playNote(v.inst, m, { t: t + i * gap, dur: last && hold ? gap * 4 : Math.max(v.dur, gap * 0.95), vel: v.vol * vel * (last ? 1.15 : 1), bus });
  });
  return v.motif.length * gap;
}

// Exclamaciones cortas con la voz del personaje.
//   hurt: queja · ko: cae · cheer: aplaude · yell: grito de ataque · hey: saludo
export function bark(id, kind) {
  const v = VOICES[id];
  if (!v || !audioReady()) return;
  const t = audioTime(), n = (deg, at, dur = v.dur, vel = 1) => playNote(v.inst, degMidi(v, deg, 0), { t: t + at, dur, vel: v.vol * vel, bus: 'voice' });
  const m = (midi, at, dur = v.dur, vel = 1) => playNote(v.inst, midi, { t: t + at, dur, vel: v.vol * vel, bus: 'voice' });
  const top = degMidi(v, 4, 0);
  if (kind === 'hurt') { m(top, 0, 0.1, 1.1); m(top - 1, 0.07, 0.16, 0.9); }
  else if (kind === 'ko') { [...v.motif].reverse().forEach((x, i) => m(x - (i === 3 ? 12 : 0), i * 0.16, i === 3 ? 0.9 : 0.2, 1 - i * 0.12)); }
  else if (kind === 'cheer') { n(2, 0); n(4, 0.09); n(7, 0.18, v.dur * 1.5, 1.1); }
  else if (kind === 'yell') { n(4, 0, 0.08, 1.1); n(7, 0.06, 0.2, 1.25); }
  else if (kind === 'hey') { n(4, 0); n(2, 0.1); }
}

// Dice una frase entera con la voz indicada (sin diálogo en pantalla).
let aloud = null;
export function sayAloud(voiceId, text, speed = 30) {
  if (aloud) clearInterval(aloud);
  const sp = new Speech(voiceId, text), t0 = performance.now();
  aloud = setInterval(() => {
    const shown = ((performance.now() - t0) / 1000) * speed;
    sp.update(shown);
    if (shown > text.length + 2) { clearInterval(aloud); aloud = null; }
  }, 16);
}
