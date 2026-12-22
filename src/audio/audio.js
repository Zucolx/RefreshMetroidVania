// Copiado de RE·IMAGE (src/audio.js); los volúmenes los guarda core/save.ts.
// Motor de sonido: todo se sintetiza con Web Audio (sin archivos de audio).
//  · Buses separados para música, efectos, voces y ambiente, con reverberación.
//  · Sintetizador de instrumentos de teclado (piano, clave, órgano, celesta…)
//    que usan la música (music.js) y las voces de los personajes (voices.js).
//  · Efectos de sonido (sfx).
import { CONFIG as C } from '../data/config.ts';

let ctx = null;
let master = null;
let noiseBuf = null;
let meter = null;
const buses = {};
const BUS_NAMES = ['music', 'sfx', 'voice', 'amb'];

// ---------------------------------------------------------------------------
// Contexto, buses y reverberación
// ---------------------------------------------------------------------------
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
  master.connect(comp).connect(ctx.destination);
  meter = ctx.createAnalyser();
  meter.fftSize = 2048;
  comp.connect(meter);
  // Reverberación sencilla: ruido con caída exponencial como respuesta al impulso.
  const verb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 1.7);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  verb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  verb.connect(wet).connect(master);
  const sends = { music: 0.2, sfx: 0.12, voice: 0.22, amb: 0.3 };
  for (const name of BUS_NAMES) {
    const g = ctx.createGain();
    g.connect(master);
    const s = ctx.createGain();
    s.gain.value = sends[name];
    g.connect(s).connect(verb);
    buses[name] = g;
  }
  // Ruido blanco compartido (2 s) para todos los efectos de ruido.
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  applyVolume();
  return ctx;
}

export function applyVolume() {
  if (!master) return;
  const A = C.audio;
  master.gain.value = A.muted ? 0 : A.volume * 0.85;
  buses.music.gain.value = A.music * 0.55;
  buses.sfx.gain.value = A.sfx * 1.0;
  buses.voice.gain.value = A.voice * 0.6;
  buses.amb.gain.value = A.sfx * 0.5;
}

// Los navegadores exigen un gesto del usuario para empezar a sonar.
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended' && !document.hidden) c.resume();
}
for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
  window.addEventListener(ev, unlockAudio, { passive: true });
}
// Con la pestaña oculta el audio se detiene (y la música no se descuadra).
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});

export function audioReady() { return !!ctx && ctx.state === 'running' && !C.audio.muted; }
export function audioTime() { return ctx ? ctx.currentTime : 0; }
export function audioContext() { return ensure(); }
export function getBus(name) { ensure(); return buses[name] || buses.sfx; }
const ready = audioReady;

// Nivel de salida ahora mismo (pico y RMS, 0–1): para depurar la mezcla.
export function outputLevel() {
  if (!meter) return { peak: 0, rms: 0 };
  const d = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(d);
  let peak = 0, sum = 0;
  for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return { peak, rms: Math.sqrt(sum / d.length) };
}

export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------------------
// Sintetizador de instrumentos
// ---------------------------------------------------------------------------
// Formas de onda (amplitud de cada armónico).
const HARMONICS = {
  piano: [1, 0.55, 0.3, 0.2, 0.11, 0.08, 0.05, 0.03],
  upright: [1, 0.7, 0.42, 0.3, 0.22, 0.14, 0.1, 0.07, 0.04],
  harpsi: Array.from({ length: 18 }, (_, i) => (i % 2 ? 0.7 : 1) / (i + 1)),
  organ: [1, 0.9, 0.05, 0.6, 0, 0.32, 0, 0.36],
  reed: [1, 0.6, 0.7, 0.3, 0.45, 0.2, 0.25, 0.1, 0.12],
  clav: Array.from({ length: 14 }, (_, i) => (i % 2 ? 0.35 : 1) / (i + 1)),
  epiano: [1, 0.3, 0.08, 0.04],
  soft: [1, 0.18, 0.05],
  bassw: [1, 0.6, 0.35, 0.2, 0.1],
  pad: [1, 0.5, 0.33, 0.2, 0.15, 0.1, 0.08],
  lead: [1, 0, 0.33, 0, 0.2, 0, 0.14, 0, 0.11],
};
const waves = {};
function waveOf(name) {
  if (waves[name]) return waves[name];
  const h = HARMONICS[name];
  const real = new Float32Array(h.length + 1), imag = new Float32Array(h.length + 1);
  h.forEach((a, i) => { imag[i + 1] = a; });
  return (waves[name] = ctx.createPeriodicWave(real, imag));
}

// a: ataque · d: caída · s: nivel sostenido (0 = percusivo, como un piano)
// r: liberación · lp: [corte inicial, corte final] en múltiplos de la nota
// parts: parciales inarmónicos [razón, amplitud, caída] · chorus: desafinación
// (cents) de un segundo oscilador · vib/trem: [Hz, profundidad] · drive: saturación
export const INSTRUMENTS = {
  // --- Teclados ---
  piano: { wave: 'piano', a: 0.004, d: 1.5, s: 0, r: 0.12, lp: [7, 1.3], chorus: 3 },
  upright: { wave: 'upright', a: 0.004, d: 1.0, s: 0, r: 0.1, lp: [8, 1.6], chorus: 10 },
  darkpiano: { wave: 'piano', a: 0.006, d: 2.4, s: 0, r: 0.3, lp: [3.5, 0.9], chorus: 16 },
  epiano: { wave: 'epiano', a: 0.005, d: 1.7, s: 0, r: 0.16, parts: [[4, 0.22, 0.12]], trem: [5.2, 0.22] },
  harpsi: { wave: 'harpsi', a: 0.002, d: 0.75, s: 0, r: 0.05, hp: 1.2 },
  organ: { wave: 'organ', a: 0.012, d: 0.1, s: 0.9, r: 0.06, vib: [5.8, 5] },
  rockorgan: { wave: 'organ', a: 0.008, d: 0.1, s: 0.9, r: 0.06, vib: [6.4, 9], drive: 1.6, lp: [6, 6] },
  accordion: { wave: 'reed', a: 0.03, d: 0.2, s: 0.85, r: 0.09, chorus: 13, lp: [5, 4] },
  celesta: { wave: 'soft', a: 0.002, d: 0.9, s: 0, r: 0.2, parts: [[4, 0.3, 0.25], [9.1, 0.08, 0.06]] },
  musicbox: { wave: 'soft', a: 0.001, d: 0.8, s: 0, r: 0.3, parts: [[5.4, 0.22, 0.18], [8.9, 0.07, 0.05]] },
  toypiano: { wave: 'soft', a: 0.001, d: 0.45, s: 0, r: 0.1, parts: [[2.76, 0.4, 0.2], [5.4, 0.2, 0.08]] },
  clav: { wave: 'clav', a: 0.002, d: 0.36, s: 0, r: 0.04, lp: [9, 1.4] },
  marimba: { wave: 'soft', a: 0.003, d: 0.7, s: 0, r: 0.12, parts: [[4, 0.22, 0.14], [10, 0.05, 0.03]], lp: [6, 2] },
  xylo: { wave: 'soft', a: 0.002, d: 0.5, s: 0, r: 0.1, parts: [[3.93, 0.35, 0.1], [9.2, 0.12, 0.04]] },
  vibes: { wave: 'soft', a: 0.003, d: 2.2, s: 0, r: 0.3, parts: [[4, 0.25, 0.5]], trem: [4.5, 0.35] },
  glass: { wave: 'soft', a: 0.03, d: 1.4, s: 0, r: 0.4, parts: [[2, 0.2, 0.8], [3.01, 0.1, 0.5]] },
  // --- Acompañamiento ---
  bass: { wave: 'bassw', a: 0.006, d: 0.5, s: 0.5, r: 0.06, lp: [5, 2] },
  pad: { wave: 'pad', a: 0.25, d: 0.4, s: 0.8, r: 0.5, lp: [3, 3], chorus: 8 },
  strings: { wave: 'pad', a: 0.12, d: 0.3, s: 0.85, r: 0.3, lp: [4, 4], chorus: 10, vib: [5, 4] },
  lead: { wave: 'lead', a: 0.01, d: 0.2, s: 0.7, r: 0.08, lp: [5, 4], vib: [5.5, 6] },
  flute: { wave: 'soft', a: 0.04, d: 0.2, s: 0.8, r: 0.1, vib: [5, 6] },
  harp: { wave: 'piano', a: 0.003, d: 1.1, s: 0, r: 0.3, lp: [5, 1] },
  bell: { wave: 'soft', a: 0.002, d: 2.5, s: 0, r: 0.6, parts: [[2.76, 0.5, 1.2], [5.4, 0.25, 0.6], [8.93, 0.12, 0.3]] },
};

let driveCurve = null;
function shaper(amount) {
  if (!driveCurve) {
    driveCurve = new Float32Array(257);
    for (let i = 0; i < 257; i++) { const x = (i / 128) - 1; driveCurve[i] = Math.tanh(x * 2.5); }
  }
  const ws = ctx.createWaveShaper();
  ws.curve = driveCurve;
  const pre = ctx.createGain();
  pre.gain.value = amount;
  pre.connect(ws);
  return { input: pre, output: ws };
}

// Toca una nota. midi puede llevar decimales. Opciones:
//   t: instante de inicio (tiempo del contexto) · dur: duración (s)
//   vel: intensidad 0–1 · bus: 'music' | 'voice' | 'sfx' | nodo · pan: −1…1
export function playNote(inst, midi, { t = 0, dur = 0.3, vel = 0.6, bus = 'music', pan = 0, detune = 0 } = {}) {
  if (!ready()) return;
  const def = INSTRUMENTS[inst] || INSTRUMENTS.piano;
  const now = ctx.currentTime;
  t = Math.max(t || now, now);
  const f = midiHz(midi) * Math.pow(2, detune / 1200);
  const dest = typeof bus === 'string' ? getBus(bus) : bus;
  const perc = def.s <= 0;
  // Las notas graves de los instrumentos percusivos resuenan más.
  const dk = perc ? def.d * Math.max(0.35, Math.min(2.2, Math.pow(2, (60 - midi) / 26))) : def.d;
  const end = perc ? Math.min(t + def.a + dk * 1.6, t + dur + def.r * 5) : t + dur + def.r * 5;

  const env = ctx.createGain();
  const gate = ctx.createGain();
  // Con saturación (drive) la envolvente va normalizada y la intensidad se
  // aplica después, para que la distorsión no iguale todas las notas.
  const peak = def.drive ? 1 : vel;
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(peak, t + def.a);
  if (perc) env.gain.setTargetAtTime(0, t + def.a, dk / 3.2);
  else env.gain.setTargetAtTime(peak * def.s, t + def.a, Math.max(0.02, def.d / 3));
  gate.gain.setValueAtTime(1, t);
  gate.gain.setTargetAtTime(0, t + dur, def.r / 2.5);

  let head = env;         // donde entran los osciladores
  if (def.lp) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.6;
    const top = (m) => Math.min(16000, Math.max(200, f * m));
    lp.frequency.setValueAtTime(top(def.lp[0]), t);
    if (def.lp[1] !== def.lp[0]) lp.frequency.setTargetAtTime(top(def.lp[1]), t + def.a, Math.max(0.05, dk / 4));
    lp.connect(env);
    head = lp;
  } else if (def.hp) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = f * def.hp;
    hp.connect(env);
    head = hp;
  }
  let tail = env;
  if (def.drive) {
    const d = shaper(def.drive), post = ctx.createGain();
    post.gain.value = vel * 0.55;
    env.connect(d.input); d.output.connect(post);
    tail = post;
  }
  if (def.trem) {
    const tr = ctx.createGain();
    tr.gain.value = 1 - def.trem[1] / 2;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = def.trem[0];
    const depth = ctx.createGain();
    depth.gain.value = def.trem[1] / 2;
    lfo.connect(depth).connect(tr.gain);
    lfo.start(t); lfo.stop(end);
    tail.connect(tr);
    tail = tr;
  }
  tail.connect(gate);
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    gate.connect(p).connect(dest);
  } else gate.connect(dest);

  const oscs = [];
  const mk = (cents, amp) => {
    const o = ctx.createOscillator();
    o.setPeriodicWave(waveOf(def.wave));
    o.frequency.value = f;
    o.detune.value = cents;
    if (amp === 1) o.connect(head);
    else { const g = ctx.createGain(); g.gain.value = amp; o.connect(g).connect(head); }
    oscs.push(o);
    return o;
  };
  if (def.chorus) { mk(-def.chorus / 2, 0.6); mk(def.chorus / 2, 0.6); } else mk(0, 1);
  if (def.vib) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = def.vib[0];
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(def.vib[1], t + 0.25);
    lfo.connect(depth);
    for (const o of oscs) depth.connect(o.detune);
    lfo.start(t); lfo.stop(end);
  }
  for (const [ratio, amp, dec] of def.parts || []) {
    const pf = f * ratio;
    if (pf > 15000) continue;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = pf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel * amp, t);
    g.gain.setTargetAtTime(0, t + 0.002, dec / 3);
    o.connect(g).connect(gate);
    o.start(t); o.stop(Math.min(end, t + dec * 2.2));
  }
  for (const o of oscs) { o.start(t); o.stop(end); }
}

// ---------------------------------------------------------------------------
// Ruido y tonos (base de los efectos y de la percusión)
// ---------------------------------------------------------------------------
// Ráfaga de ruido filtrado. at: retraso en segundos; t: instante absoluto.
export function burst({ dur = 0.4, freq = 800, q = 0.7, vol = 0.4, type = 'lowpass', sweep = 0.3, at = 0, t = 0, bus = 'sfx', attack = 0 }) {
  if (!ready()) return;
  const t0 = Math.max(t || ctx.currentTime, ctx.currentTime) + at;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t0 + dur);
  const g = ctx.createGain();
  if (attack > 0) { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); } else g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  n.connect(f).connect(g).connect(typeof bus === 'string' ? getBus(bus) : bus);
  n.start(t0, Math.random() * 1.2, dur + 0.05);
}

// Tono con barrido de frecuencia.
export function tone({ freq = 200, to = 60, dur = 0.2, vol = 0.3, type = 'sine', at = 0, t = 0, bus = 'sfx', attack = 0.002 }) {
  if (!ready()) return;
  const t0 = Math.max(t || ctx.currentTime, ctx.currentTime) + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(typeof bus === 'string' ? getBus(bus) : bus);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

// Percusión para la música. k: tipo · t: instante · v: intensidad
export function drum(k, t, v = 0.6, bus = 'music') {
  if (!ready()) return;
  switch (k) {
    case 'k': tone({ freq: 150, to: 42, dur: 0.2, vol: v * 0.9, t, bus }); burst({ dur: 0.02, freq: 1800, vol: v * 0.2, t, bus }); break;
    case 's': burst({ dur: 0.16, freq: 2200, type: 'bandpass', q: 0.8, vol: v * 0.55, sweep: 0.6, t, bus }); tone({ freq: 210, to: 150, dur: 0.09, vol: v * 0.35, type: 'triangle', t, bus }); break;
    case 'h': burst({ dur: 0.035, freq: 8000, type: 'highpass', vol: v * 0.22, sweep: 1, t, bus }); break;
    case 'o': burst({ dur: 0.22, freq: 7000, type: 'highpass', vol: v * 0.2, sweep: 1, t, bus }); break;
    case 't': tone({ freq: 140, to: 80, dur: 0.28, vol: v * 0.7, t, bus }); break;
    case 'T': tone({ freq: 95, to: 55, dur: 0.5, vol: v * 0.85, t, bus }); burst({ dur: 0.12, freq: 300, vol: v * 0.2, t, bus }); break;
    case 'r': tone({ freq: 1700, to: 1500, dur: 0.03, vol: v * 0.3, type: 'triangle', t, bus }); burst({ dur: 0.02, freq: 3000, type: 'bandpass', vol: v * 0.2, t, bus }); break;
    case 'c': burst({ dur: 0.09, freq: 1500, type: 'bandpass', q: 1, vol: v * 0.45, sweep: 0.7, t, bus }); break;
    case 'm': burst({ dur: 0.05, freq: 6000, type: 'bandpass', q: 1.2, vol: v * 0.16, sweep: 1, t, bus, attack: 0.012 }); break;
    case 'a': // yunque
      for (const [f, a] of [[2093, 0.3], [3170, 0.2], [4410, 0.12]]) tone({ freq: f, to: f * 0.995, dur: 0.22, vol: v * a, type: 'sine', t, bus });
      burst({ dur: 0.03, freq: 5000, type: 'highpass', vol: v * 0.2, t, bus });
      break;
    default: break;
  }
}

// ---------------------------------------------------------------------------
// Instrumentos sueltos que ya usaba el juego (lira, xilófono, ocarina)
// ---------------------------------------------------------------------------
const PENTA = [0, 3, 5, 7, 10];
function pentaMidi(step, octave = 0) {
  return 69 + PENTA[((step % 5) + 5) % 5] + 12 * (Math.floor(step / 5) + octave);
}

// Cuerda pulsada (lira de las hadas). step: grado de la pentatónica de La menor.
export function lyre(step = Math.floor(Math.random() * 10), { octave = 0, vol = 0.25, pan = 0, bright = false, at = 0 } = {}) {
  if (!ready()) return;
  playNote(bright ? 'celesta' : 'harp', pentaMidi(step, octave), { t: ctx.currentTime + at, dur: bright ? 0.4 : 0.9, vel: vol * 0.9, bus: 'sfx', pan });
}

// Nota de xilófono: `semi` semitonos sobre La4.
export function xylophone(semi, { vol = 0.22, at = 0 } = {}) {
  if (!ready()) return;
  playNote('xylo', 69 + semi, { t: ctx.currentTime + at, dur: 0.3, vel: vol * 2, bus: 'voice' });
}

// Nota de ocarina: seno suave con vibrato y un soplo de aire.
export function ocarina(step, { octave = 1, dur = 0.4, vol = 0.12 } = {}) {
  if (!ready()) return;
  playNote('flute', pentaMidi(step, octave), { dur, vel: vol * 1.4, bus: 'sfx' });
  burst({ dur: 0.08, freq: 2500, type: 'bandpass', q: 0.8, vol: vol * 0.25, sweep: 0.9 });
}

// Las notas usadas como efecto suenan más bajas que los golpes y ruidos.
const NOTE_SFX = 0.45;

// Arpegio rápido con un instrumento (fanfarrias y avisos).
function arp(inst, notes, { gap = 0.09, dur = 0.3, vel = 0.5, bus = 'sfx', at = 0 } = {}) {
  if (!ready()) return;
  const t = ctx.currentTime + at;
  notes.forEach((m, i) => { if (m != null) playNote(inst, m, { t: t + i * gap, dur, vel: vel * NOTE_SFX, bus }); });
}

// Limita cuántas veces por segundo suena un efecto repetitivo.
const lastPlay = {};
function throttled(name, gap) {
  const now = performance.now();
  if (now - (lastPlay[name] || 0) < gap * 1000) return true;
  lastPlay[name] = now;
  return false;
}

// ---------------------------------------------------------------------------
// Efectos de sonido
// ---------------------------------------------------------------------------
export const sfx = {
  // --- Combate ---
  slash: () => burst({ dur: 0.12, freq: 3000, type: 'bandpass', q: 1.5, vol: 0.2, sweep: 0.4 }),
  hit: () => { tone({ freq: 220, to: 90, dur: 0.1, vol: 0.25, type: 'square' }); burst({ dur: 0.08, freq: 2500, vol: 0.15 }); },
  enemyHit: () => { if (throttled('ehit', 0.05)) return; tone({ freq: 180, to: 110, dur: 0.07, vol: 0.2, type: 'triangle' }); burst({ dur: 0.05, freq: 1800, type: 'bandpass', vol: 0.14 }); },
  enemyDie: () => {
    if (throttled('edie', 0.06)) return;
    tone({ freq: 420, to: 70, dur: 0.28, vol: 0.24, type: 'sawtooth' });
    burst({ dur: 0.3, freq: 1400, vol: 0.26, sweep: 0.15 });
    tone({ freq: 880, to: 1500, dur: 0.12, vol: 0.06, at: 0.08 });
  },
  parry: () => { tone({ freq: 1800, to: 1500, dur: 0.18, vol: 0.18, type: 'triangle' }); tone({ freq: 2700, to: 2400, dur: 0.12, vol: 0.1 }); },
  explosion: () => { burst({ dur: 0.7, freq: 1200, vol: 0.42, sweep: 0.08 }); tone({ freq: 120, to: 35, dur: 0.5, vol: 0.36 }); },
  shockwave: () => { tone({ freq: 90, to: 30, dur: 0.6, vol: 0.42 }); burst({ dur: 0.35, freq: 400, vol: 0.26, sweep: 0.2 }); },
  magic: () => { tone({ freq: 700, to: 1300, dur: 0.15, vol: 0.16 }); tone({ freq: 1400, to: 2100, dur: 0.1, vol: 0.06, at: 0.03 }); },
  magicCharged: () => { tone({ freq: 400, to: 1500, dur: 0.28, vol: 0.2 }); burst({ dur: 0.3, freq: 3000, type: 'bandpass', q: 2, vol: 0.1, sweep: 2 }); },
  shield: () => { arp('glass', [72, 79, 84], { gap: 0.04, dur: 0.5, vel: 0.35 }); burst({ dur: 0.3, freq: 2000, type: 'bandpass', q: 3, vol: 0.06, sweep: 2.5 }); },
  hurt: () => { tone({ freq: 300, to: 120, dur: 0.2, vol: 0.25, type: 'sawtooth' }); burst({ dur: 0.1, freq: 900, vol: 0.18 }); },
  hazard: () => { burst({ dur: 0.35, freq: 5000, type: 'highpass', vol: 0.18, sweep: 0.4 }); tone({ freq: 200, to: 80, dur: 0.25, vol: 0.2, type: 'sawtooth' }); },
  web: () => burst({ dur: 0.25, freq: 1800, type: 'highpass', vol: 0.12, sweep: 0.6 }),
  howl: () => tone({ freq: 380, to: 620, dur: 0.9, vol: 0.18, type: 'sawtooth', attack: 0.1 }),
  flame: () => burst({ dur: 0.3, freq: 900, vol: 0.22, sweep: 0.5 }),
  cough: () => burst({ dur: 0.12, freq: 600, type: 'bandpass', vol: 0.3, sweep: 0.8 }),
  shotgun: () => { burst({ dur: 0.35, freq: 900, vol: 0.45, sweep: 0.1 }); tone({ freq: 160, to: 50, dur: 0.18, vol: 0.35, type: 'square' }); },
  splash: () => { burst({ dur: 0.25, freq: 900, type: 'lowpass', vol: 0.25, sweep: 0.3 }); tone({ freq: 260, to: 120, dur: 0.12, vol: 0.12 }); },
  freeze: () => { tone({ freq: 2600, to: 1800, dur: 0.25, vol: 0.1, type: 'triangle' }); burst({ dur: 0.3, freq: 5000, type: 'highpass', vol: 0.12, sweep: 0.5 }); },
  zap: () => { tone({ freq: 1200, to: 300, dur: 0.12, vol: 0.12, type: 'sawtooth' }); burst({ dur: 0.1, freq: 4000, type: 'bandpass', q: 2, vol: 0.15, sweep: 0.3 }); },
  squish: () => tone({ freq: 220, to: 520, dur: 0.12, vol: 0.1 }),
  pop: () => { tone({ freq: 500, to: 150, dur: 0.1, vol: 0.2 }); burst({ dur: 0.15, freq: 1500, vol: 0.2, sweep: 0.3 }); },
  chargeReady: () => arp('celesta', [84, 91], { gap: 0.05, dur: 0.2, vel: 0.3 }),
  // --- Jefes ---
  bossRoar: () => {
    tone({ freq: 95, to: 48, dur: 1.1, vol: 0.5, type: 'sawtooth', attack: 0.08 });
    tone({ freq: 143, to: 60, dur: 1.0, vol: 0.3, type: 'square', attack: 0.1 });
    burst({ dur: 1.0, freq: 500, vol: 0.3, sweep: 0.3, attack: 0.1 });
  },
  bossDie: () => {
    for (let i = 0; i < 5; i++) { burst({ dur: 0.5, freq: 1400 - i * 150, vol: 0.4, sweep: 0.1, at: i * 0.22 }); tone({ freq: 140 - i * 12, to: 35, dur: 0.4, vol: 0.4, at: i * 0.22 }); }
  },
  eyeBeam: () => { tone({ freq: 90, to: 880, dur: 0.9, vol: 0.2, type: 'sawtooth', attack: 0.3 }); burst({ dur: 1.4, freq: 3000, type: 'bandpass', q: 4, vol: 0.14, sweep: 0.5, at: 0.7 }); tone({ freq: 660, to: 600, dur: 1.2, vol: 0.12, type: 'square', at: 0.8 }); },
  tentacle: () => { burst({ dur: 0.3, freq: 300, vol: 0.4, sweep: 3 }); tone({ freq: 70, to: 160, dur: 0.25, vol: 0.4, type: 'sawtooth' }); },
  // Títere Gigante: madera que cruje, mandíbula que castañetea, hilos que se tensan o se rompen.
  creak: () => { if (throttled('creak', 0.35)) return; tone({ freq: 150, to: 92, dur: 0.55, vol: 0.13, type: 'sawtooth', attack: 0.06 }); burst({ dur: 0.5, freq: 650, type: 'bandpass', q: 9, vol: 0.16, sweep: 0.55, attack: 0.12 }); },
  clack: () => { if (throttled('clack', 0.07)) return; tone({ freq: 950, to: 480, dur: 0.04, vol: 0.13, type: 'square' }); burst({ dur: 0.05, freq: 2600, type: 'bandpass', q: 3, vol: 0.18, sweep: 0.5 }); },
  stringSnap: () => { if (throttled('snap', 0.05)) return; burst({ dur: 0.12, freq: 4600, type: 'highpass', vol: 0.22, sweep: 0.3 }); tone({ freq: 1500, to: 260, dur: 0.14, vol: 0.12, type: 'triangle' }); },
  stringTaut: () => { tone({ freq: 220, to: 330, dur: 0.35, vol: 0.12, type: 'triangle', attack: 0.02 }); tone({ freq: 440, to: 660, dur: 0.3, vol: 0.06, type: 'sine' }); },
  thud: () => { if (throttled('thud', 0.12)) return; tone({ freq: 72, to: 36, dur: 0.25, vol: 0.34 }); burst({ dur: 0.14, freq: 320, type: 'lowpass', vol: 0.2, sweep: 0.4 }); },
  crunch: () => { burst({ dur: 0.32, freq: 1300, type: 'bandpass', q: 1, vol: 0.42, sweep: 0.3 }); tone({ freq: 170, to: 48, dur: 0.32, vol: 0.36, type: 'square' }); for (let i = 0; i < 3; i++) tone({ freq: 900, to: 420, dur: 0.04, vol: 0.12, type: 'square', at: 0.05 + i * 0.06 }); },
  cackle: () => { for (let i = 0; i < 6; i++) { tone({ freq: 560 - i * 34, to: 400 - i * 34, dur: 0.08, vol: 0.11, type: 'square', at: i * 0.12 }); burst({ dur: 0.05, freq: 2400, type: 'bandpass', q: 3, vol: 0.1, at: i * 0.12 }); } },
  // Gran Lagarto de fuego: bola rodando y fuego apagado con agua.
  roll: () => { if (throttled('roll', 0.16)) return; tone({ freq: 58, to: 44, dur: 0.18, vol: 0.22, type: 'sawtooth' }); burst({ dur: 0.16, freq: 420, type: 'lowpass', vol: 0.2, sweep: 0.6 }); },
  steam: () => { burst({ dur: 1, freq: 5200, type: 'highpass', vol: 0.32, sweep: 0.3, attack: 0.02 }); tone({ freq: 520, to: 160, dur: 0.45, vol: 0.12, type: 'triangle' }); },
  whisper: () => burst({ dur: 1.2, freq: 1200, type: 'bandpass', q: 6, vol: 0.4, sweep: 1.8, attack: 0.4 }),
  // --- Mejoras (estrellas de daño) ---
  upgrade: (kind) => {
    if (kind === 'forge') for (let i = 0; i < 3; i++) drum('a', audioTime() + i * 0.16, 0.7, getBus('sfx'));
    else if (kind === 'slime') { for (let i = 0; i < 5; i++) tone({ freq: 300 + i * 90, to: 900 + i * 120, dur: 0.07, vol: 0.12, at: i * 0.06 }); }
    else arp('glass', [79, 84, 88, 91], { gap: 0.07, dur: 0.6, vel: 0.5 });
    arp('bell', [72, 76, 79, 84], { gap: 0.09, dur: 1, vel: 0.45, at: 0.45 });
  },
  denied: () => { tone({ freq: 220, to: 180, dur: 0.12, vol: 0.12, type: 'square' }); tone({ freq: 180, to: 150, dur: 0.14, vol: 0.1, type: 'square', at: 0.12 }); },
  // --- Costa ---
  cannon: () => { tone({ freq: 110, to: 38, dur: 0.45, vol: 0.5 }); burst({ dur: 0.5, freq: 900, vol: 0.4, sweep: 0.12 }); },
  rifle: () => { burst({ dur: 0.12, freq: 3200, type: 'bandpass', q: 1.2, vol: 0.35, sweep: 0.3 }); tone({ freq: 400, to: 120, dur: 0.08, vol: 0.2, type: 'square' }); },
  anchor: () => { tone({ freq: 240, to: 160, dur: 0.3, vol: 0.2, type: 'triangle' }); burst({ dur: 0.25, freq: 1400, type: 'bandpass', q: 2, vol: 0.18, sweep: 0.5 }); },
  treasure: () => { for (let i = 0; i < 8; i++) tone({ freq: 1800 + i * 140, to: 2000 + i * 140, dur: 0.08, vol: 0.08, type: 'triangle', at: i * 0.05 }); arp('bell', [72, 76, 79, 84, 88], { gap: 0.1, dur: 1.2, vel: 0.45, at: 0.3 }); },
  // --- Páramo ---
  eagle: () => { tone({ freq: 2300, to: 1500, dur: 0.32, vol: 0.14, type: 'sawtooth', attack: 0.02 }); tone({ freq: 2500, to: 1700, dur: 0.22, vol: 0.1, type: 'triangle', at: 0.1 }); },
  sand: () => { if (throttled('sand', 0.3)) return; burst({ dur: 0.4, freq: 2600, type: 'bandpass', q: 0.8, vol: 0.2, sweep: 0.5, attack: 0.08 }); },
  // --- Gancho del artificiero ---
  thwip: () => { burst({ dur: 0.1, freq: 1600, type: 'bandpass', q: 3, vol: 0.3, sweep: 3.2 }); tone({ freq: 900, to: 2400, dur: 0.07, vol: 0.07, type: 'triangle' }); },
  whoosh: () => { if (throttled('whoosh', 0.2)) return; burst({ dur: 0.34, freq: 500, type: 'bandpass', q: 1.4, vol: 0.34, sweep: 3.4, attack: 0.1 }); },
  // --- Movimiento ---
  jump: () => tone({ freq: 300, to: 520, dur: 0.08, vol: 0.1, type: 'triangle' }),
  doubleJump: () => { tone({ freq: 420, to: 820, dur: 0.1, vol: 0.1, type: 'triangle' }); burst({ dur: 0.1, freq: 2500, type: 'bandpass', q: 1, vol: 0.08, sweep: 1.6 }); },
  highJump: () => { tone({ freq: 200, to: 900, dur: 0.3, vol: 0.12, type: 'triangle' }); burst({ dur: 0.3, freq: 1200, type: 'bandpass', vol: 0.12, sweep: 2.5 }); },
  land: (k = 0.5) => { burst({ dur: 0.09, freq: 500, vol: 0.1 + k * 0.2, sweep: 0.3 }); tone({ freq: 110, to: 60, dur: 0.08, vol: 0.08 + k * 0.2 }); },
  // Pasos: el timbre depende del suelo (hierba, piedra, madera, barro).
  step: (ground = 'stone') => {
    if (throttled('step', 0.09)) return;
    const v = 0.1 + Math.random() * 0.03;
    if (ground === 'grass') burst({ dur: 0.06, freq: 2600, type: 'bandpass', q: 0.7, vol: v, sweep: 0.5 });
    else if (ground === 'wood') { tone({ freq: 170 + Math.random() * 30, to: 110, dur: 0.05, vol: v * 1.6, type: 'triangle' }); burst({ dur: 0.03, freq: 1500, type: 'bandpass', vol: v * 0.6 }); }
    else if (ground === 'mud') burst({ dur: 0.09, freq: 500, type: 'lowpass', vol: v * 1.8, sweep: 1.8 });
    else { burst({ dur: 0.04, freq: 1900, type: 'bandpass', q: 1.5, vol: v * 1.1, sweep: 0.7 }); tone({ freq: 240, to: 200, dur: 0.03, vol: v * 0.5, type: 'triangle' }); }
  },
  dash: () => { burst({ dur: 0.2, freq: 900, type: 'bandpass', q: 0.9, vol: 0.3, sweep: 4 }); tone({ freq: 500, to: 220, dur: 0.14, vol: 0.08, type: 'triangle' }); },
  sprint: () => burst({ dur: 0.35, freq: 600, type: 'bandpass', q: 1.2, vol: 0.32, sweep: 5, attack: 0.05 }),
  swap: () => { burst({ dur: 0.25, freq: 800, type: 'bandpass', q: 2, vol: 0.34, sweep: 5 }); tone({ freq: 300, to: 1200, dur: 0.2, vol: 0.14 }); },
  ko: () => { tone({ freq: 440, to: 55, dur: 0.6, vol: 0.25, type: 'sawtooth' }); burst({ dur: 0.4, freq: 800, vol: 0.2, sweep: 0.2 }); },
  respawn: () => arp('glass', [60, 67, 72, 76], { gap: 0.07, dur: 0.6, vel: 0.35 }),
  heartbeat: () => { tone({ freq: 70, to: 45, dur: 0.12, vol: 0.3 }); tone({ freq: 62, to: 40, dur: 0.14, vol: 0.22, at: 0.16 }); },
  meditate: () => arp('glass', [72, 79], { gap: 0.18, dur: 1.2, vel: 0.22 }),
  recovered: () => arp('celesta', [72, 76, 79, 84], { gap: 0.06, dur: 0.4, vel: 0.3 }),
  noMana: () => tone({ freq: 160, to: 120, dur: 0.12, vol: 0.12, type: 'square' }),
  // --- Objetos e historia ---
  pickup: () => arp('harp', [72, 76, 79, 84], { gap: 0.09, dur: 0.6, vel: 0.5 }),
  coin: (big = false) => {
    if (throttled('coin', 0.035)) return;
    const base = big ? 88 : 91 + Math.floor(Math.random() * 3) * 2;
    playNote('celesta', base, { dur: 0.12, vel: 0.14, bus: 'sfx' });
    playNote('celesta', base + (big ? 7 : 5), { t: audioTime() + 0.05, dur: 0.2, vel: 0.13, bus: 'sfx' });
  },
  amulet: () => arp('bell', [60, 67, 72, 76, 79, 84], { gap: 0.11, dur: 1.4, vel: 0.38 }),
  checkpoint: () => arp('celesta', [67, 72, 76], { gap: 0.1, dur: 0.5, vel: 0.35 }),
  save: () => arp('epiano', [60, 64, 67, 72, 76], { gap: 0.1, dur: 0.9, vel: 0.45 }),
  door: () => { burst({ dur: 0.6, freq: 500, type: 'bandpass', q: 1.5, vol: 0.2, sweep: 4, attack: 0.1 }); arp('glass', [67, 74], { gap: 0.15, dur: 0.6, vel: 0.2 }); },
  questItem: () => arp('celesta', [76, 79, 83, 88], { gap: 0.06, dur: 0.4, vel: 0.4 }),
  toast: () => arp('glass', [79, 84], { gap: 0.07, dur: 0.3, vel: 0.18 }),
  gate: () => { tone({ freq: 60, to: 40, dur: 1.6, vol: 0.4, type: 'sawtooth', attack: 0.3 }); arp('bell', [57, 64, 69, 72, 76], { gap: 0.16, dur: 2, vel: 0.38 }); },
  // --- Interfaz ---
  uiMove: () => { if (throttled('ui', 0.04)) return; playNote('celesta', 84, { dur: 0.06, vel: 0.07, bus: 'sfx' }); },
  uiSelect: () => arp('celesta', [84, 91], { gap: 0.05, dur: 0.18, vel: 0.26 }),
  uiBack: () => arp('celesta', [84, 77], { gap: 0.05, dur: 0.15, vel: 0.2 }),
  dialogNext: () => playNote('glass', 91, { dur: 0.08, vel: 0.1, bus: 'sfx' }),
  pause: () => arp('epiano', [72, 67], { gap: 0.08, dur: 0.2, vel: 0.3 }),
  // --- Animaciones de reposo (muy suaves) ---
  scrape: () => burst({ dur: 0.18, freq: 4200, type: 'bandpass', q: 3, vol: 0.05, sweep: 0.7 }),
  tick: () => tone({ freq: 2400, to: 2200, dur: 0.03, vol: 0.05, type: 'square' }),
  clink: () => tone({ freq: 2100, to: 2050, dur: 0.12, vol: 0.06, type: 'triangle' }),
  bubble: () => tone({ freq: 380 + Math.random() * 300, to: 900, dur: 0.06, vol: 0.05 }),
  page: () => burst({ dur: 0.12, freq: 3000, type: 'highpass', vol: 0.05, sweep: 0.5 }),
  swish: () => burst({ dur: 0.15, freq: 1400, type: 'bandpass', q: 2, vol: 0.05, sweep: 1.6 }),
  clap: () => burst({ dur: 0.06, freq: 2200, type: 'bandpass', q: 1, vol: 0.12, sweep: 0.5 }),
};
