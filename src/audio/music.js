// Copiado de RE·IMAGE (src/music.js): banda sonora original sintetizada.
// Música original del juego, compuesta para él y sintetizada en tiempo real
// (sin archivos de audio: libre de derechos). Cada pista se escribe como
// acordes + melodía en grados de la escala y se compila a una lista de notas
// que un secuenciador programa con el reloj de Web Audio.
//
// Notación de la melodía (un compás por cadena; las fichas se reparten a
// partes iguales por el compás):
//   1–7  grado de la escala de la pista     '  una octava arriba   ,  una abajo
//   # b  sostenido / bemol delante          -  alarga la nota      .  silencio
import { CONFIG as C } from '../data/config.ts';
import { audioReady, audioTime, audioContext, getBus, playNote, drum, burst, tone } from './audio.js';

const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  dim: [0, 3, 6], sus4: [0, 5, 7], sus2: [0, 2, 7], 5: [0, 7, 12],
};

function pitchClass(name) {
  let pc = PC[name[0]];
  if (name[1] === '#') pc++; else if (name[1] === 'b') pc--;
  return (pc + 12) % 12;
}

function parseChord(sym) {
  const m = /^([A-G][#b]?)(maj7|m7|sus4|sus2|dim|m|7|5)?$/.exec(sym);
  if (!m) throw new Error('Acorde desconocido: ' + sym);
  return { root: pitchClass(m[1]), tones: QUALITIES[m[2] || ''] };
}

// ---------------------------------------------------------------------------
// Pistas
// ---------------------------------------------------------------------------
// El tema principal, «La canción de los Nueve»: cada compás es el motivo de un
// personaje (ver voices.js). Suena en el título, en el ascenso final, en la
// segunda fase del último jefe y en los créditos.
const NINE = [
  ['Am', '5, - 1 - 2 - 3 -'], ['F', '1 - 3 - 6 - 5 -'], ['C', '7, - 5, - 7, - 3 -'],
  ['G', '4 - 2 - 7, - 4 -'], ['Am', '3 - 2 - 1 - 5 -'], ['F', '6, - 1 - 3 - 1 -'],
  ['Dm', '4, - 6, - 1 - 4 -'], ['G', '2 - 4 - 7 - 6 -'], ['G7', '7, - 2 - 4 - 6 -'],
];

const TRACKS = {
  title: {
    bpm: 96, key: 'A', mode: 'minor', form: 'AB', vol: 0.9,
    lead: { inst: 'piano', oct: 4, vol: 0.5 },
    lead2: { inst: 'strings', oct: 5, vol: 0.28 },
    comp: { inst: 'harp', style: 'arp8', oct: 3, vol: 0.22 },
    bass: { inst: 'bass', style: 'root', vol: 0.4 },
    pad: { inst: 'pad', oct: 3, vol: 0.14 },
    sections: {
      A: [...NINE, ['Am', '1 - - - - - 5, -']],
      B: [...NINE.map(([c, m]) => [c, '', m]), ['E', '', '5, - - - #7, - 2 -']],
    },
    drums: { B: ['T...............', '..........T.....'] },
  },
  intro: {
    bpm: 60, key: 'A', mode: 'minor', form: 'A', vol: 0.8,
    lead: { inst: 'darkpiano', oct: 3, vol: 0.5 },
    pad: { inst: 'strings', oct: 3, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.3 },
    sections: { A: [
      ['Am', '1 - - - - - 5, -'], ['Am', 'b5 - - - - - - -'], ['Dm', '4 - - - 6 - - -'], ['Am', '5 - - - 3 - 1 -'],
      ['F', '6 - - - 1\' - - -'], ['E', '5 - - - #7 - - -'], ['Am', '1\' - - - 5 - - -'], ['Am', '1 - - - - - - -'],
    ] },
  },
  town: {
    bpm: 112, key: 'C', mode: 'major', form: 'AABA', vol: 0.85,
    lead: { inst: 'piano', oct: 5, vol: 0.42 },
    comp: { inst: 'accordion', style: 'offbeat', oct: 4, vol: 0.13 },
    bass: { inst: 'bass', style: 'rootfifth', vol: 0.42 },
    sections: {
      A: [
        ['C', '5 - 3 5 1\' - 5 -'], ['G', '7 - 5 7 2\' - 7 -'], ['Am', '6 - 5 6 1\' - 6 -'], ['F', '6 5 4 5 6 - 4 -'],
        ['C', '5 - 3 5 1\' - 3\' -'], ['G', '2\' - 7 2\' 5 - 7 -'], ['F', '6 - 1\' 6 7 - 2\' 7', null, 'G'], ['C', '1\' - - 5 1\' - . .'],
      ],
      B: [
        ['Am', '3\' - 1\' 6 3\' - 1\' -'], ['Em', '7 - 5 3 5 - 7 -'], ['F', '1\' - 6 4 6 - 1\' -'], ['C', '7 1\' 2\' 1\' 5 - 3 -'],
        ['Am', '3\' - 1\' 6 3\' - 1\' -'], ['Em', '2\' 3\' 2\' 7 5 - 7 -'], ['Dm', '4\' - 2\' 6 4 - 6 -'], ['G', '5 6 7 2\' 5\' - - -'],
      ],
    },
    drums: { A: ['m.m.m.m.m.m.m.m.', '....r.......r...', 'k.......k.......'], B: ['m.m.m.m.m.m.m.m.', '....r.......r.r.', 'k.......k.....k.'] },
  },
  forest: {
    bpm: 132, beats: 3, key: 'A', mode: 'lydian', form: 'AAB', vol: 0.85,
    lead: { inst: 'flute', oct: 4, vol: 0.34 },
    comp: { inst: 'celesta', style: 'arp6', oct: 4, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.3 },
    pad: { inst: 'glass', oct: 4, vol: 0.1 },
    sections: {
      A: [
        ['A', '3 - 5 - 1\' -'], ['B', '2\' - 6 - 4 -'], ['F#m', '1\' - 6 - 3 -'], ['E', '7 - 5 - 2 -'],
        ['A', '3 - 5 - 1\' 2\''], ['B', '4\' - 2\' - 6 -'], ['C#m', '3\' - 7 - 5 -'], ['E', '5 - 7 - 2\' -'],
      ],
      B: [
        ['F#m', '6 - - 1\' 6 -'], ['E', '5 - - 7 5 -'], ['A', '3 - 5 - 3\' -'], ['B', '4\' - 2\' - 6 -'],
        ['F#m', '6 - 1\' - 3\' -'], ['E', '2\' - 7 - 5 -'], ['B', '4 - 6 - 2\' -'], ['B', '4\' - - - - -'],
      ],
    },
  },
  fairy: {
    bpm: 84, beats: 3, key: 'G', mode: 'major', form: 'AAB', vol: 0.85,
    lead: { inst: 'musicbox', oct: 5, vol: 0.36 },
    comp: { inst: 'harp', style: 'waltz', oct: 4, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.26 },
    pad: { inst: 'glass', oct: 4, vol: 0.08 },
    sections: {
      A: [
        ['G', '3 - 5 - 3 -'], ['Em', '5 - 3 - 1 -'], ['C', '6 - 1\' - 6 -'], ['D', '5 - 4 - 2 -'],
        ['G', '3 - 5 - 1\' -'], ['Em', '1\' - 7 - 5 -'], ['C', '6 - 1\' - 2\' -', null, 'D'], ['G', '1\' - - - . .'],
      ],
      B: [
        ['C', '4 - 6 - 1\' -'], ['G', '5 - 3 - 1 -'], ['Am', '2 - 4 - 6 -'], ['D', '7 - 5 - 2 -'],
        ['C', '4 - 6 - 1\' -'], ['G', '2\' - 1\' - 5 -'], ['D', '7 - 6 - 5 -'], ['G', '1 - - - . .'],
      ],
    },
  },
  // Bosque espinoso: un vals menor, con clave y arpa, algo inquietante.
  thorn: {
    bpm: 100, beats: 3, key: 'E', mode: 'minor', form: 'AAB', vol: 0.85,
    lead: { inst: 'harpsi', oct: 5, vol: 0.28 },
    comp: { inst: 'harp', style: 'waltz', oct: 4, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.28 },
    pad: { inst: 'strings', oct: 4, vol: 0.07 },
    sections: {
      A: [
        ['Em', '5 - 3 - 1 -'], ['C', '3 - 5 - 6 -'], ['Am', '1\' - 7 - 6 -'], ['B7', '#7 - 6 - 5 -'],
        ['Em', '5 - 3 - 5 6'], ['C', '7 - 1\' - 3\' -'], ['Am', '2\' - 1\' - 6 -'], ['B7', '#7 - - - . .'],
      ],
      B: [
        ['G', '3\' - 2\' - 1\' -'], ['D', '2\' - 1\' - 7 -'], ['Em', '1\' - 7 - 5 -'], ['C', '6 - 5 - 3 -'],
        ['Am', '4 - 6 - 1\' -'], ['Em', '7 - 5 - 3 -'], ['B7', '#7 - 2\' - 4\' -'], ['Em', '1\' - - - . .'],
      ],
    },
  },
  // Pueblo de las Rosas: una canción élfica, tranquila, con flauta y arpa.
  roses: {
    bpm: 78, beats: 3, key: 'D', mode: 'major', form: 'AAB', vol: 0.85,
    lead: { inst: 'flute', oct: 5, vol: 0.32 },
    comp: { inst: 'harp', style: 'arp6', oct: 4, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.24 },
    pad: { inst: 'glass', oct: 4, vol: 0.08 },
    sections: {
      A: [
        ['D', '3 - 2 - 1 -'], ['Bm', '6, - 1 - 3 -'], ['G', '4 - 3 - 2 -'], ['A', '5 - - - 3 -'],
        ['D', '3 - 5 - 1\' -'], ['F#m', '7 - 5 - 3 -'], ['G', '4 - 6 - 5 -', null, 'A'], ['D', '1 - - - . .'],
      ],
      B: [
        ['G', '6 - 1\' - 6 -'], ['D', '5 - 3 - 1 -'], ['Em', '2 - 4 - 6 -'], ['A', '5 - 7 - 2\' -'],
        ['G', '1\' - 6 - 4 -'], ['D', '3 - 5 - 1\' -'], ['A', '7 - 6 - 5 -'], ['D', '1 - - - . .'],
      ],
    },
  },
  swamp: {
    bpm: 96, key: 'D', mode: 'dorian', form: 'A', vol: 0.85, swing: 0.3,
    lead: { inst: 'clav', oct: 4, vol: 0.4 },
    comp: { inst: 'epiano', style: 'offbeat', oct: 4, vol: 0.14 },
    bass: { inst: 'bass', style: 'walk', vol: 0.46 },
    sections: { A: [
      ['Dm7', '1 . 3 4 5 . 4 3'], ['G7', '6, . 1 3 5 . 3 .'], ['Dm7', '1 . 3 4 5 . 7 5'], ['G7', '6 . 5 4 2 . 6, .'],
      ['Fmaj7', '3 . 5 7 2\' . 7 5'], ['Em7', '2 . 4 6 1\' . 6 4'], ['Dm7', '1 . 3 5 7 . 5 3'], ['A7', '5 . #7 2\' 4\' . 2\' #7'],
    ] },
    drums: { A: ['k.....k...k.....', '....r.......r..r', 'm.mmm.mmm.mmm.mm'] },
  },
  dwarf: {
    bpm: 100, key: 'E', mode: 'dorian', form: 'A', vol: 0.85,
    lead: { inst: 'accordion', oct: 4, vol: 0.3 },
    comp: { inst: 'organ', style: 'pulse', oct: 3, vol: 0.1 },
    bass: { inst: 'bass', style: 'beat', vol: 0.46 },
    sections: { A: [
      ['Em', '1 - 1 3 5 - 3 -'], ['D', '7, - 7, 2 4 - 2 -'], ['Em', '1 - 3 5 1\' - 5 -'], ['A', '6 - 4 6 1\' - 6 -'],
      ['Em', '5 - 5 7 1\' - 7 -'], ['D', '7 - 4 2 7, - 2 -'], ['G', '3 - 5 7 4 - 6 1\'', null, 'A'], ['Em', '1\' - 5 3 1 - . .'],
    ] },
    drums: { A: ['k...k...k...k...', '....a.......a...', '..h...h...h...h.'] },
  },
  volcano: {
    bpm: 138, key: 'D', mode: 'phrygian', form: 'A', vol: 0.8,
    lead: { inst: 'rockorgan', oct: 4, vol: 0.2 },
    comp: { inst: 'clav', style: 'pulse8', oct: 3, vol: 0.16 },
    bass: { inst: 'bass', style: 'drive', vol: 0.44 },
    sections: { A: [
      ['Dm', '1 - 1 5 4 - 3 2'], ['Eb', '2 - 2 4 3 - 2 7,'], ['Dm', '1 - 1 5 6 - 5 4'], ['Cm', '7, - 2 4 7 - 4 2'],
      ['Dm', '1\' - 1\' 5 4 - 3 2'], ['Eb', '2 - 4 6 2\' - 6 4'], ['Gm', '4 - 6 1\' 4\' - 1\' 6'], ['A', '5 5 #7 5 #2\' - #7 5'],
    ] },
    drums: { A: ['k..k..k.k..k..k.', '....s.......s...', 'h.h.h.h.h.h.h.h.', '..............tt'] },
  },
  valley: {
    bpm: 76, key: 'A', mode: 'minor', form: 'A', vol: 0.85,
    lead: { inst: 'piano', oct: 4, vol: 0.46 },
    comp: { inst: 'harp', style: 'broken', oct: 3, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.32 },
    pad: { inst: 'strings', oct: 3, vol: 0.14 },
    sections: { A: [
      ['Am', '5 - - 3 1 - - -'], ['F', '1\' - - 6 3 - - -'], ['C', '7 - - 5 3 - 5 -'], ['G', '2\' - - 7 4 - 2 -'],
      ['Am', '5 - 6 5 3 - 1 -'], ['F', '6 - 1\' 6 4 - 3 -'], ['Dm', '4 - 6 - 1\' - 6 -'], ['E', '5 - #7 - 2\' - - -'],
    ] },
  },
  castle: {
    bpm: 88, key: 'D', mode: 'minor', form: 'A', vol: 0.8,
    lead: { inst: 'harpsi', oct: 4, vol: 0.3 },
    bass: { inst: 'bass', style: 'beat', vol: 0.34 },
    pad: { inst: 'organ', oct: 3, vol: 0.09 },
    sections: { A: [
      ['Dm', '1 3 5 3 1\' 5 3 5 1 3 5 3 1\' 5 3 5'], ['Gm', '4 6 1\' 6 4\' 1\' 6 1\' 4 6 1\' 6 4\' 1\' 6 1\''],
      ['A', '5 #7 2\' #7 5\' 2\' #7 2\' 5 #7 2\' #7 5\' 4\' 2\' #7'], ['Dm', '1\' 5 3 5 1 3 5 3 1\' - - - 5 - 3 -'],
      ['Bb', '6 1\' 3\' 1\' 6 1\' 3\' 1\' 6 1\' 3\' 1\' 4\' 3\' 1\' 6'], ['Gm', '4 6 1\' 6 4 6 1\' 6 2\' 1\' 6 4 6 4 3 2'],
      ['A', '5, #7, 2 #7, 5 2 #7, 2 5 #7 2\' #7 5 4 3 2'], ['Dm', '1 - - - 5, - - - 1 - - - . . . .'],
    ] },
    drums: { A: ['T...............'] },
  },
  theater: {
    bpm: 120, beats: 3, key: 'G', mode: 'minor', form: 'AAB', vol: 0.85,
    lead: { inst: 'musicbox', oct: 5, vol: 0.34 },
    comp: { inst: 'toypiano', style: 'waltz', oct: 4, vol: 0.2 },
    bass: { inst: 'bass', style: 'root', vol: 0.34 },
    sections: {
      A: [
        ['Gm', '1 - 3 - 5 -'], ['Gm', '#4 - 5 - 3 -'], ['Cm', '4 - 6 - 1\' -'], ['D', '#7 - 6 - 5 -'],
        ['Gm', '1\' - 7 - 5 -'], ['Eb', '6 - 5 - 3 -'], ['Cm', '4 - 3 - 2 -', null, 'D'], ['Gm', '1 - - - . .'],
      ],
      B: [
        ['Bb', '3 - 5 - 7 -'], ['F', '2 - 4 - 7 -'], ['Gm', '1\' - 5 - 3 -'], ['D', '2 - #7 - 5 -'],
        ['Bb', '3\' - 2\' - 7 -'], ['F', '2\' - 1\' - 7 -'], ['Cm', '6 - 4 - #7 -', null, 'D'], ['Gm', '1\' - - - . .'],
      ],
    },
  },
  boss: {
    bpm: 160, key: 'E', mode: 'minor', form: 'A', vol: 0.8,
    lead: { inst: 'harpsi', oct: 4, vol: 0.3 },
    comp: { inst: 'rockorgan', style: 'block', oct: 3, vol: 0.1 },
    bass: { inst: 'bass', style: 'drive', vol: 0.46 },
    sections: { A: [
      ['Em', '1 1 5 1 3 1 5 1'], ['Em', '1 1 5 1 4 3 2 1'], ['C', '6 6 3\' 6 1\' 6 3\' 6'], ['D', '7 7 4\' 7 2\' 7 4\' 2\''],
      ['Em', '5 - 1\' - 7 5 3 5'], ['Em', '5 - 1\' - 2\' 1\' 7 5'], ['C', '6 - 1\' - 3\' 1\' 6 1\''], ['B', '5 - #7 - 2\' #7 5 #7'],
    ] },
    drums: { A: ['k.k...k.k.k...k.', '....s.......s...', 'hhhhhhhhhhhhhhhh'] },
  },
  rift: {
    bpm: 126, key: 'A', mode: 'minor', form: 'A', vol: 0.8,
    lead: { inst: 'strings', oct: 4, vol: 0.34 },
    comp: { inst: 'piano', style: 'arp16', oct: 4, vol: 0.16 },
    bass: { inst: 'bass', style: 'drive', vol: 0.4 },
    sections: { A: [
      ...NINE.slice(0, 7), ['E', '5 - #7 - 2\' - 5\' -'],
    ] },
    drums: { A: ['k...k...k...k...', '....s.......s..s', 'h.hhh.hhh.hhh.hh'] },
  },
  calamity: {
    bpm: 150, key: 'A', mode: 'phrygian', form: 'A', vol: 0.8,
    lead: { inst: 'darkpiano', oct: 3, vol: 0.5 },
    lead2: { inst: 'rockorgan', oct: 4, vol: 0.16 },
    bass: { inst: 'bass', style: 'drive', vol: 0.44 },
    sections: { A: [
      ['Am', '1 1 2 1 5 1 2 1', '1 - - - - - - -'], ['Bb', '2 2 4 2 6 2 4 2', '2 - - - - - - -'],
      ['Am', '1 1 2 1 5 1 7 5', '1 - - - 5 - - -'], ['Bb', '2 2 4 6 2\' 6 4 2', '2 - - - 4 - - -'],
      ['Dm', '4 4 6 4 1\' 4 6 4', '4 - - - - - 6 -'], ['Bb', '2 2 4 2 6 4 2 1', '6 - - - 4 - 2 -'],
      ['E', '5 5 #7 5 2\' 5 #7 5', '5 - - - - - - -'], ['E', '5 #7 5\' #7 5 #7 2\' #7', '#7 - - - 2\' - - -'],
    ] },
    drums: { A: ['k.kk..k.k.kk..k.', '....s.......s.ss', 'hhhhhhhhhhhhhhhh'] },
  },
  // Segunda fase: «La canción de los Nueve» se impone a La Calamidad.
  calamity2: {
    bpm: 156, key: 'A', mode: 'minor', form: 'A', vol: 0.85,
    lead: { inst: 'strings', oct: 5, vol: 0.3 },
    lead2: { inst: 'piano', oct: 4, vol: 0.4 },
    comp: { inst: 'rockorgan', style: 'pulse8', oct: 3, vol: 0.08 },
    bass: { inst: 'bass', style: 'drive', vol: 0.44 },
    sections: { A: [...NINE.map(([c, m]) => [c, m, m]), ['E', '5 - #7 - 2\' - 5\' -', '5, - #7, - 2 - 5 -']] },
    drums: { A: ['k.k...k.k.k...k.', '....s.......s.s.', 'hhhhhhhhhhhhhhhh'] },
  },
  rest: {
    bpm: 72, key: 'C', mode: 'major', form: 'A', vol: 0.8,
    lead: { inst: 'epiano', oct: 4, vol: 0.42 },
    bass: { inst: 'bass', style: 'root', vol: 0.24 },
    pad: { inst: 'pad', oct: 3, vol: 0.1 },
    sections: { A: [
      ['C', '3 - 5 - 1\' - 5 -'], ['Am', '3 - 6 - 1\' - 6 -'], ['F', '4 - 6 - 1\' - 6 -'], ['G', '2 - 5 - 7 - 5 -'],
      ['C', '5 - 3 - 1 - 3 -'], ['Em', '5 - 3 - 7, - 3 -'], ['F', '6 - 4 - 7 - 5 -', null, 'G'], ['C', '1 - - - . . . .'],
    ] },
  },
  ending: {
    bpm: 104, key: 'A', mode: 'minor', form: 'AB', vol: 0.9,
    lead: { inst: 'piano', oct: 4, vol: 0.48 },
    lead2: { inst: 'strings', oct: 5, vol: 0.3 },
    comp: { inst: 'harp', style: 'arp8', oct: 4, vol: 0.2 },
    bass: { inst: 'bass', style: 'rootfifth', vol: 0.4 },
    pad: { inst: 'pad', oct: 3, vol: 0.14 },
    sections: {
      A: [['C', NINE[0][1]], ['F', NINE[1][1]], ['C', NINE[2][1]], ['G', NINE[3][1]], ['Am', NINE[4][1]], ['F', NINE[5][1]], ['Dm', NINE[6][1]], ['G', NINE[7][1]], ['G7', NINE[8][1]], ['C', '3 - - - 5 - 3\' -']],
      B: [['C', NINE[0][1], NINE[0][1]], ['F', NINE[1][1], NINE[1][1]], ['C', NINE[2][1], NINE[2][1]], ['G', NINE[3][1], NINE[3][1]], ['Am', NINE[4][1], NINE[4][1]], ['F', NINE[5][1], NINE[5][1]], ['Dm', NINE[6][1], NINE[6][1]], ['G', NINE[7][1], NINE[7][1]], ['G7', NINE[8][1], NINE[8][1]], ['C', '3 - - - - - - -', '3 - 5 - 3\' - - -']],
    },
    drums: { A: ['k.......k.......', '....r.......r...'], B: ['k...k...k...k...', '....s.......s...', 'm.m.m.m.m.m.m.m.'] },
  },
  // Asentamiento slime: marimba y vibráfono, a saltitos.
  slimes: {
    bpm: 116, key: 'F', mode: 'major', form: 'AAB', vol: 0.85, swing: 0.25,
    lead: { inst: 'marimba', oct: 5, vol: 0.42 },
    comp: { inst: 'vibes', style: 'offbeat', oct: 4, vol: 0.12 },
    bass: { inst: 'bass', style: 'rootfifth', vol: 0.36 },
    sections: {
      A: [
        ['F', '1 . 3 . 5 . 3 .'], ['Dm', '6 . 5 . 3 . 1 .'], ['Bb', '4 . 6 . 1\' . 6 .'], ['C', '5 - 7, 2 5 - . .'],
        ['F', '1 . 3 5 1\' . 5 .'], ['Dm', '6 . 1\' 6 5 . 3 .'], ['Bb', '4 . 3 . 2 . 5 .', null, 'C'], ['F', '1 - - - . . . .'],
      ],
      B: [
        ['Bb', '4 4 6 . 1\' . 6 .'], ['F', '3 3 5 . 1\' . 5 .'], ['Gm', '2 2 4 . 6 . 4 .'], ['C', '5 . 7 . 2\' . 5 .'],
        ['Bb', '6 . 1\' . 4\' . 1\' .'], ['F', '5 . 3 . 1 . 3 .'], ['Gm', '2 . 4 . 7 . 6 .', null, 'C'], ['F', '1 - - - . . . .'],
      ],
    },
    drums: { A: ['k.......k.......', '....r.......r...', 'm.m.m.m.m.m.m.m.'], B: ['k.......k...k...', '....r.......r.r.', 'm.m.m.m.m.m.m.m.'] },
  },
  // Páramo rocoso: aire de frontera, con acordeón (como una armónica) y arpa.
  wasteland: {
    bpm: 92, key: 'E', mode: 'dorian', form: 'A', vol: 0.85,
    lead: { inst: 'accordion', oct: 4, vol: 0.3 },
    comp: { inst: 'harp', style: 'broken', oct: 3, vol: 0.22 },
    bass: { inst: 'bass', style: 'rootfifth', vol: 0.38 },
    sections: { A: [
      ['Em', '1 - - 3 5 - - -'], ['G', '7 - 5 3 5 - - -'], ['D', '4 - 2 7, 2 - - -'], ['Em', '1 - - - 5, - 7, -'],
      ['Em', '1 - 3 5 1\' - - 7'], ['G', '7 - 5 - 3 - 5 -'], ['A', '6 - 4 6 1\' - 6 -'], ['B7', '5 - #7 - 2\' - 5 -'],
    ] },
    drums: { A: ['k.....k.k.......', '....r.......r...', 'm...m.m.m...m.m.'] },
  },
  // Puerto Salitre libre: marimba y flauta, con el acordeón a contratiempo.
  coast: {
    bpm: 116, key: 'G', mode: 'major', form: 'AB', vol: 0.85,
    lead: { inst: 'marimba', oct: 4, vol: 0.4 },
    lead2: { inst: 'flute', oct: 5, vol: 0.14 },
    comp: { inst: 'accordion', style: 'offbeat', oct: 4, vol: 0.11 },
    bass: { inst: 'bass', style: 'rootfifth', vol: 0.38 },
    sections: {
      A: [
        ['G', '1 - 3 5 1\' - 5 3'], ['C', '4 - 6 1\' 6 - 4 -'], ['D', '5 - 7 2\' 7 - 5 4'], ['G', '3 - 1 3 5 - - -'],
        ['Em', '3 - 5 7 5 - 3 -'], ['C', '4 - 6 4 1 - 4 6'], ['D', '5 4 3 2 7, - 2 -'], ['G', '1 - - - . . . .'],
      ],
      B: [
        ['C', '6 - 1\' - 6 5 4 -', '1 - - - 3 - - -'], ['G', '5 - 3 - 1 3 5 -', '7, - - - 1 - - -'], ['Am', '6 - 1\' 3\' 2\' - 1\' 6', '1 - - - 3 - - -'], ['D', '5 - - 7 2\' - - -', '7, - - - 2 - - -'],
        ['C', '1\' 7 6 5 4 - 6 -', '3 - - - 1 - - -'], ['G', '5 - 3 5 1\' - 5 -', '3 - - - 5 - - -'], ['D7', '4 - 6 - 7 - 2\' -', '2 - - - 4 - - -'], ['G', '1\' - - - . . . .', '1 - - - . . . .'],
      ],
    },
    drums: { A: ['k.......k.......', '....r.......r...', 'm.m.m.m.m.m.m.m.'], B: ['k.......k...k...', '....r.......r...', 'm.m.m.m.m.m.m.m.'] },
  },
  // Puerto Salitre tomado: niebla, piano eléctrico y arpa, muy despacio.
  coastGloom: {
    bpm: 70, key: 'D', mode: 'minor', form: 'A', vol: 0.8,
    lead: { inst: 'epiano', oct: 4, vol: 0.32 },
    comp: { inst: 'harp', style: 'broken', oct: 3, vol: 0.15 },
    bass: { inst: 'bass', style: 'root', vol: 0.28 },
    pad: { inst: 'pad', oct: 3, vol: 0.12 },
    sections: { A: [
      ['Dm', '1 - - - 3 - 2 -'], ['Bb', '6, - - - 1 - 7, -'], ['Gm', '4, - 6, - 1 - - -'], ['A', '#7, - - - 2 - - -'],
      ['Dm', '5 - 4 - 3 - 1 -'], ['Gm', '4 - 3 - 2 - 6, -'], ['Bb', '1 - 7, - 6, - 4, -'], ['A', '5, - - - #7, - - -'],
    ] },
  },
  // Barco pirata: una saloma de taberna con acordeón, clave y bajo empujando.
  pirates: {
    bpm: 126, key: 'A', mode: 'minor', form: 'A', vol: 0.85,
    lead: { inst: 'accordion', oct: 4, vol: 0.32 },
    comp: { inst: 'harpsi', style: 'pulse8', oct: 3, vol: 0.12 },
    bass: { inst: 'bass', style: 'drive', vol: 0.4 },
    sections: { A: [
      ['Am', '5, - 1 - 1 2 3 1'], ['Am', '5, - 1 - 1 2 3 -'], ['G', '2 - 7, - 7, 1 2 7,'], ['G', '5, - 7, - 2 - 5 -'],
      ['Am', '5, - 1 - 1 2 3 1'], ['F', '6 - 5 - 3 - 1 -'], ['E7', '7, - #7, - 2 - 3 -'], ['Am', '1 - - - . . . .'],
    ] },
    drums: { A: ['k.....k...k.....', '....r.......r...', 'm.m.m.m.m.m.m.m.'] },
  },
  lab: {
    bpm: 100, key: 'D', mode: 'major', form: 'A', vol: 0.8,
    lead: { inst: 'epiano', oct: 4, vol: 0.4 },
    comp: { inst: 'vibes', style: 'block', oct: 4, vol: 0.12 },
    bass: { inst: 'bass', style: 'rootfifth', vol: 0.36 },
    sections: { A: [
      ['D', '1 - 3 5 - 3 1 -'], ['Bm', '6, - 1 3 - 1 6, -'], ['G', '4 - 6 1\' - 6 4 -'], ['A', '5 - 7 2\' - 7 5 -'],
    ] },
    drums: { A: ['k.......k.k.....', '....r.......r...', 'm.m.m.m.m.m.m.m.'] },
  },
};

// Las pistas de una sola sección ganan una variación (B) para que el bucle no
// se repita tan pronto: media sección solo con el acompañamiento y la otra
// media con la melodía una octava más arriba. Forma: A A B.
const octaveUp = (mel) => (mel ? mel.split(/\s+/).map((t) => (/[1-7]/.test(t) ? t + '\'' : t)).join(' ') : mel);
for (const id of ['swamp', 'dwarf', 'volcano', 'castle', 'boss', 'rift', 'calamity', 'lab', 'wasteland', 'coastGloom', 'pirates']) {
  const t = TRACKS[id], A = t.sections.A;
  t.sections.B = A.map(([c, m, m2, c2], i) => (i < A.length / 2 ? [c, '', m2, c2] : [c, octaveUp(m), m2, c2]));
  t.form = 'AAB';
  if (t.drums) t.drums.B = t.drums.A;
}

// ---------------------------------------------------------------------------
// Compilación: pista → lista de eventos ordenados por tiempo (en negras)
// ---------------------------------------------------------------------------
function degreeMidi(tok, keyMidi, scale) {
  const m = /^([#b]?)([1-7])([',]*)$/.exec(tok);
  if (!m) throw new Error('Nota desconocida: ' + tok);
  let midi = keyMidi + scale[+m[2] - 1];
  if (m[1] === '#') midi++; else if (m[1] === 'b') midi--;
  for (const ch of m[3]) midi += ch === '\'' ? 12 : -12;
  return midi;
}

function chordNotes(ch, oct) {
  const base = 12 * (oct + 1) + ch.root - (ch.root > 7 ? 12 : 0);
  return ch.tones.map((i) => base + i);
}

function compile(tr) {
  const beats = tr.beats || 4, scale = MODES[tr.mode], key = pitchClass(tr.key);
  const ev = [];
  const add = (b, part, midi, d, v = 1) => ev.push({ b, part, midi, d, v });
  let bar0 = 0;
  const last = {};
  const melody = (str, part, b0) => {
    if (!str) { last[part] = null; return; }
    const cfg = tr[part], toks = str.trim().split(/\s+/), step = beats / toks.length;
    const keyMidi = 12 * (cfg.oct + 1) + key;
    toks.forEach((tok, i) => {
      if (tok === '-') { if (last[part]) last[part].d += step; return; }
      if (tok === '.') { last[part] = null; return; }
      const e = { b: b0 + i * step, part, midi: degreeMidi(tok, keyMidi, scale), d: step, v: i === 0 ? 1 : 0.85 };
      ev.push(e);
      last[part] = e;
    });
  };
  const harmony = (ch, b0, len) => {
    const root = 36 + ch.root - (ch.root > 7 ? 12 : 0);       // bajo: Do2…Sol2
    if (tr.bass) {
      const fifth = root + 7, st = tr.bass.style;
      if (st === 'root') add(b0, 'bass', root, len);
      else if (st === 'beat') for (let b = 0; b < len; b++) add(b0 + b, 'bass', root, 0.8, b ? 0.8 : 1);
      else if (st === 'rootfifth') { add(b0, 'bass', root, len / 2 - 0.1); if (len > 1) add(b0 + len / 2, 'bass', len >= 4 ? fifth - 12 : root, len / 2 - 0.1, 0.85); }
      else if (st === 'drive') for (let b = 0; b < len * 2; b++) add(b0 + b / 2, 'bass', b % 4 === 3 ? root + 12 : root, 0.4, b % 2 ? 0.7 : 1);
      else if (st === 'walk') { const w = [root, root + ch.tones[1], fifth, root + (ch.tones[3] || 9)]; for (let b = 0; b < len; b++) add(b0 + b, 'bass', w[b % 4], 0.85, b ? 0.85 : 1); }
    }
    if (tr.pad) for (const n of chordNotes(ch, tr.pad.oct)) add(b0, 'pad', n, len, 1);
    if (tr.comp) {
      const n = chordNotes(ch, tr.comp.oct), st = tr.comp.style, up = [...n, n[0] + 12];
      const chord = (b, d, v) => { for (const m of n) add(b, 'comp', m, d, v); };
      if (st === 'block') chord(b0, len, 1);
      else if (st === 'pulse') for (let b = 0; b < len; b++) chord(b0 + b, 0.45, b ? 0.75 : 1);
      else if (st === 'pulse8') for (let b = 0; b < len * 2; b++) chord(b0 + b / 2, 0.22, b % 2 ? 0.6 : 0.9);
      else if (st === 'offbeat') for (let b = 0; b < len; b++) chord(b0 + b + 0.5, 0.3, 0.85);
      else if (st === 'waltz') for (let b = 1; b < len; b++) chord(b0 + b, 0.5, 0.8);
      else if (st === 'broken') { const seq = [n[0], n[2], up[3], n[2]]; for (let b = 0; b < len; b++) add(b0 + b, 'comp', seq[b % 4] + (b % 4 === 2 ? 0 : 0), 1.2, b ? 0.8 : 1); }
      else if (st === 'arp8') { const seq = [n[0], n[1], n[2], up[3], n[2], n[1], n[2], n[1]]; for (let b = 0; b < len * 2; b++) add(b0 + b / 2, 'comp', seq[b % 8], 0.6, b % 2 ? 0.75 : 1); }
      else if (st === 'arp6') { const seq = [n[0], n[1], n[2], up[3], n[2], n[1]]; for (let b = 0; b < len * 2; b++) add(b0 + b / 2, 'comp', seq[b % 6], 0.7, b % 2 ? 0.75 : 1); }
      else if (st === 'arp16') { const seq = [n[0], n[1], n[2], up[3]]; for (let b = 0; b < len * 4; b++) add(b0 + b / 4, 'comp', seq[b % 4] + (b % 8 >= 4 ? 12 : 0), 0.3, b % 4 ? 0.65 : 1); }
    }
  };
  for (const s of tr.form) {
    const bars = tr.sections[s], pats = (tr.drums && tr.drums[s]) || [];
    for (const [sym, mel, mel2, sym2] of bars) {
      // Un compás puede llevar dos acordes (el 4.º elemento, en la segunda mitad).
      if (sym2) { harmony(parseChord(sym), bar0, beats / 2); harmony(parseChord(sym2), bar0 + beats / 2, beats / 2); }
      else harmony(parseChord(sym), bar0, beats);
      melody(mel, 'lead', bar0);
      melody(mel2, 'lead2', bar0);
      for (const p of pats) {
        const step = beats / p.length;
        for (let i = 0; i < p.length; i++) if (p[i] !== '.') ev.push({ b: bar0 + i * step, drum: p[i], v: i % 4 === 0 ? 1 : 0.75 });
      }
      bar0 += beats;
    }
  }
  // Swing: las corcheas a contratiempo se retrasan.
  if (tr.swing) for (const e of ev) { const f = e.b % 1; if (Math.abs(f - 0.5) < 0.01) e.b += tr.swing * 0.5 * 0.5; }
  ev.sort((a, b) => a.b - b.b);
  return { events: ev, len: bar0 };
}

const compiled = {};
function getCompiled(id) {
  if (!compiled[id]) compiled[id] = compile(TRACKS[id]);
  return compiled[id];
}

export const TRACK_IDS = Object.keys(TRACKS);
// Títulos de la banda sonora (sala de música del menú).
export const TRACK_NAMES = {
  thorn: 'Vals del bosque espinoso', roses: 'Canción del Pueblo de las Rosas',
  title: 'La canción de los Nueve', intro: 'El ojo que nunca parpadea', town: 'Aldea de Brisaclara', forest: 'Bosque mágico',
  fairy: 'Nana del claro de las hadas', swamp: 'Ciénaga con swing', dwarf: 'La fragua de los enanos', volcano: 'Interior del volcán',
  valley: 'Atardecer en el valle', castle: 'Castillo del vampiro', theater: 'Vals de las marionetas', boss: '¡A por el grandullón!',
  rift: 'La Grieta del Cielo', calamity: 'La Calamidad', calamity2: 'Los Nueve contra el Ojo', rest: 'Pan y zumo de naranja',
  ending: 'Cielo vacío (créditos)', lab: 'Laboratorio', wasteland: 'Páramo rocoso', slimes: 'Asentamiento slime',
  coastGloom: 'Niebla en Puerto Salitre', coast: 'Puerto Salitre', pirates: 'Saloma de los ahogados',
};
// Para las pruebas: compila todas las pistas (lanza un error si alguna está mal escrita).
export function compileAll() { return TRACK_IDS.map((id) => ({ id, ...getCompiled(id), bpm: TRACKS[id].bpm })); }

// ---------------------------------------------------------------------------
// Secuenciador
// ---------------------------------------------------------------------------
const LOOKAHEAD = 0.28;
let wanted = null;         // pista que debería sonar
let cur = null;            // { id, tr, comp, gain, t0, idx, loop, spb }
let timer = null;
let duckUntil = 0;
let muffled = false;
let muffleNode = null;

function musicOut() {
  // Filtro de «pausa»: la música suena apagada con el juego en pausa.
  if (!muffleNode) {
    const ctx = audioContext();
    muffleNode = ctx.createBiquadFilter();
    muffleNode.type = 'lowpass';
    muffleNode.frequency.value = 18000;
    muffleNode.connect(getBus('music'));
  }
  return muffleNode;
}

function start(id) {
  const ctx = audioContext(), now = ctx.currentTime;
  if (cur) {
    const old = cur.gain;
    old.gain.cancelScheduledValues(now);
    old.gain.setTargetAtTime(0, now, 0.18);
    setTimeout(() => old.disconnect(), 1500);
  }
  cur = null;
  if (!id || !TRACKS[id]) return;
  const tr = TRACKS[id];
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(tr.vol ?? 0.85, now + 0.6);
  gain.connect(musicOut());
  cur = { id, tr, comp: getCompiled(id), gain, t0: now + 0.25, idx: 0, loop: 0, spb: 60 / tr.bpm };
}

function tick() {
  if (!audioReady() || C.audio.music <= 0.001) { if (cur) { cur.gain.disconnect(); cur = null; } return; }
  if ((cur ? cur.id : null) !== wanted) start(wanted);
  updateAmbience();
  if (!cur) return;
  const now = audioTime(), { comp, tr, spb, gain } = cur;
  // Tras un salto de reloj (pestaña en segundo plano) se reengancha.
  let guard = 0;
  while (guard++ < 400) {
    const e = comp.events[cur.idx];
    const t = cur.t0 + (cur.loop * comp.len + e.b) * spb;
    if (t > now + LOOKAHEAD) break;
    if (t >= now - 0.03) {
      if (e.drum) drum(e.drum, t, e.v * (tr.drumVol ?? 0.6), gain);
      else {
        const p = tr[e.part];
        playNote(p.inst, e.midi, { t, dur: Math.max(0.05, e.d * spb * 0.95), vel: p.vol * e.v * (0.92 + Math.random() * 0.16), bus: gain });
      }
    }
    if (++cur.idx >= comp.events.length) { cur.idx = 0; cur.loop++; }
  }
  // Fin de una fanfarria: la música vuelve a su volumen.
  if (duckUntil && now > duckUntil) { duckUntil = 0; gain.gain.setTargetAtTime(tr.vol ?? 0.85, now, 0.3); }
}

function ensureTimer() {
  if (!timer) timer = setInterval(tick, 50);
}

// Pide que suene una pista (o null para silencio). Se puede llamar cada
// fotograma: solo cambia cuando la pista es distinta.
export function playMusic(id) {
  wanted = id && TRACKS[id] ? id : null;
  ensureTimer();
}
export function currentMusic() { return wanted; }

// Música apagada (filtro paso bajo) mientras el juego está en pausa.
export function muffleMusic(on) {
  if (on === muffled || !audioReady()) return;
  muffled = on;
  musicOut().frequency.setTargetAtTime(on ? 500 : 18000, audioTime(), 0.12);
}

// ---------------------------------------------------------------------------
// Fanfarrias (suenan por encima de la pista, que baja un momento)
// ---------------------------------------------------------------------------
const STINGERS = {
  // [instrumento, [[midi…] | midi, inicio (s), duración (s)]…]
  victory: { len: 2.6, notes: [['piano', 60, 0, 0.2], ['piano', 64, 0.14, 0.2], ['piano', 67, 0.28, 0.2], ['piano', [72, 76, 79], 0.46, 0.5], ['piano', [70, 74, 77], 0.9, 0.4], ['piano', [72, 76, 79, 84], 1.3, 1.3], ['strings', [60, 67, 72], 0.46, 2.1]] },
  join: { len: 1.8, notes: [['harp', [60, 64, 67], 0, 0.5], ['harp', [65, 69, 72], 0.35, 0.5], ['harp', [67, 71, 74], 0.7, 0.5], ['harp', [72, 76, 79, 84], 1.05, 1.2], ['glass', 96, 1.05, 0.8]] },
  gameover: { len: 2.4, notes: [['darkpiano', 57, 0, 0.5], ['darkpiano', 56, 0.4, 0.5], ['darkpiano', 53, 0.8, 0.5], ['darkpiano', [45, 52, 57], 1.3, 1.6]] },
  amulet: { len: 2.2, notes: [['bell', 69, 0, 0.6], ['bell', 72, 0.2, 0.6], ['bell', 76, 0.4, 0.6], ['bell', [81, 84], 0.7, 1.6], ['strings', [57, 64, 69], 0.4, 1.8]] },
  omen: { len: 3.2, notes: [['darkpiano', [33, 39], 0, 2.6], ['darkpiano', [34, 40], 0.9, 2], ['strings', [45, 51], 0.2, 2.8]] },
  finale: { len: 4.5, notes: [['piano', [48, 60, 64, 67, 72], 0, 4], ['strings', [60, 64, 67, 72, 76], 0, 4.2], ['bell', [72, 79, 84], 0.05, 3.5], ['organ', [36, 48], 0, 4]] },
};

export function stinger(name) {
  const s = STINGERS[name];
  if (!s || !audioReady()) return;
  const now = audioTime();
  if (cur) { cur.gain.gain.cancelScheduledValues(now); cur.gain.gain.setTargetAtTime((cur.tr.vol ?? 0.85) * 0.2, now, 0.05); duckUntil = now + s.len; }
  for (const [inst, notes, at, dur] of s.notes) {
    for (const m of Array.isArray(notes) ? notes : [notes]) playNote(inst, m, { t: now + at, dur, vel: 0.5, bus: 'music' });
  }
}

// ---------------------------------------------------------------------------
// Ambiente: un fondo de ruido filtrado y sonidos sueltos al azar por zona
// ---------------------------------------------------------------------------
const spot = {
  bird: () => { const f = 2400 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone({ freq: f, to: f * (1.15 + Math.random() * 0.3), dur: 0.07, vol: 0.05, at: i * 0.11, bus: 'amb' }); },
  cricket: () => { for (let i = 0; i < 4; i++) tone({ freq: 4700, to: 4600, dur: 0.03, vol: 0.022, type: 'square', at: i * 0.06, bus: 'amb' }); },
  frog: () => { const f = 150 + Math.random() * 60; for (let i = 0; i < 2; i++) tone({ freq: f, to: f * 1.5, dur: 0.11, vol: 0.09, type: 'square', at: i * 0.17, bus: 'amb' }); },
  bubble: () => tone({ freq: 160 + Math.random() * 120, to: 520, dur: 0.09, vol: 0.09, bus: 'amb' }),
  lava: () => { tone({ freq: 70 + Math.random() * 40, to: 190, dur: 0.16, vol: 0.14, bus: 'amb' }); burst({ dur: 0.25, freq: 2500, type: 'highpass', vol: 0.03, sweep: 0.5, bus: 'amb' }); },
  crackle: () => { for (let i = 0; i < 3; i++) burst({ dur: 0.015, freq: 3500, type: 'bandpass', q: 2, vol: 0.06, at: Math.random() * 0.3, bus: 'amb' }); },
  anvil: () => drum('a', audioTime() + 0.02, 0.1, getBus('amb')),
  crow: () => { for (let i = 0; i < 2; i++) tone({ freq: 640, to: 480, dur: 0.16, vol: 0.05, type: 'sawtooth', at: i * 0.24, bus: 'amb' }); },
  howlWind: () => burst({ dur: 2.6, freq: 420, type: 'bandpass', q: 5, vol: 0.07, sweep: 1.9, attack: 1, bus: 'amb' }),
  drip: () => tone({ freq: 1500, to: 2300, dur: 0.05, vol: 0.06, bus: 'amb' }),
  creak: () => tone({ freq: 95, to: 150, dur: 0.5, vol: 0.05, type: 'sawtooth', attack: 0.1, bus: 'amb' }),
  chime: () => playNote('glass', [81, 84, 88, 91, 93][Math.floor(Math.random() * 5)], { dur: 0.8, vel: 0.12, bus: 'amb' }),
  toybox: () => playNote('musicbox', [79, 82, 86, 87][Math.floor(Math.random() * 4)], { dur: 0.6, vel: 0.08, bus: 'amb' }),
  whisper: () => burst({ dur: 1.4, freq: 1100, type: 'bandpass', q: 7, vol: 0.05, sweep: 1.7, attack: 0.5, bus: 'amb' }),
  eagleCry: () => { tone({ freq: 2200, to: 1500, dur: 0.3, vol: 0.035, type: 'sawtooth', attack: 0.03, bus: 'amb' }); tone({ freq: 2300, to: 1600, dur: 0.24, vol: 0.03, type: 'sawtooth', attack: 0.03, at: 0.42, bus: 'amb' }); },
  wave: () => burst({ dur: 2.4, freq: 520, type: 'lowpass', q: 0.4, vol: 0.09, sweep: 0.45, attack: 1, bus: 'amb' }),
  gull: () => { for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) tone({ freq: 1500, to: 2100, dur: 0.16, vol: 0.035, type: 'triangle', at: i * 0.22, bus: 'amb' }); },
  shipBell: () => { playNote('bell', 69, { dur: 1.6, vel: 0.07, bus: 'amb' }); playNote('bell', 69, { t: audioTime() + 0.5, dur: 1.6, vel: 0.06, bus: 'amb' }); },
  rattle: () => { for (let i = 0; i < 7; i++) burst({ dur: 0.02, freq: 4200, type: 'bandpass', q: 3, vol: 0.035, at: i * 0.045, bus: 'amb' }); },
};
// bed: [frecuencia, Q, volumen] del fondo · rain: [frecuencia, volumen] de la lluvia, si llueve · spots: [sonido, pausa mín., pausa máx.]
const AMBIENCES = {
  town: { bed: [600, 0.5, 0.012], spots: [['bird', 2, 6]] },
  forest: { bed: [2400, 0.6, 0.016], spots: [['bird', 1.5, 5], ['cricket', 3, 8]] },
  fairy: { bed: [3000, 0.6, 0.012], spots: [['chime', 1.5, 4], ['cricket', 4, 9]] },
  thorn: { bed: [700, 0.7, 0.02], spots: [['cricket', 2, 6], ['crow', 6, 14], ['chime', 5, 11]] },
  roses: { bed: [2400, 0.6, 0.012], spots: [['chime', 2, 5], ['cricket', 4, 9]] },
  swamp: { bed: [300, 0.7, 0.03], spots: [['frog', 1.5, 5], ['bubble', 1, 4], ['cricket', 3, 7]] },
  // Pantano: lluvia sobre hojas y agua; a cubierto se oye lejos y gotea.
  bog: { bed: [420, 0.5, 0.05], rain: [4200, 0.075], spots: [['frog', 1.5, 5], ['bubble', 1.5, 5], ['drip', 1, 3]] },
  bogIn: { bed: [340, 0.6, 0.06], rain: [1100, 0.02], spots: [['drip', 0.6, 2], ['drip', 1.4, 4], ['bubble', 2, 6]] },
  dwarf: { bed: [120, 0.8, 0.07], spots: [['anvil', 2, 6], ['crackle', 0.6, 2]] },
  volcano: { bed: [90, 0.9, 0.11], spots: [['lava', 0.8, 3], ['crackle', 1, 3]] },
  valley: { bed: [450, 1.2, 0.03], spots: [['crow', 5, 12], ['howlWind', 6, 12]] },
  castle: { bed: [260, 1.5, 0.028], spots: [['drip', 2, 6], ['howlWind', 7, 14]] },
  theater: { bed: [200, 0.8, 0.018], spots: [['creak', 3, 8], ['toybox', 5, 12]] },
  rift: { bed: [140, 1.6, 0.08], spots: [['whisper', 2, 6], ['howlWind', 5, 10]] },
  night: { bed: [800, 0.5, 0.01], spots: [['cricket', 2, 5]] },
  slimeland: { bed: [900, 0.6, 0.012], spots: [['bubble', 0.8, 2.5], ['chime', 3, 7]] },
  wasteland: { bed: [520, 1.1, 0.04], spots: [['howlWind', 4, 9], ['eagleCry', 6, 14], ['rattle', 5, 12]] },
  coast: { bed: [650, 0.4, 0.03], spots: [['wave', 3, 6], ['gull', 3, 8]] },
  // Bajo el agua: un rumor grave y burbujas.
  deep: { bed: [150, 0.9, 0.1], spots: [['bubble', 0.7, 2.6], ['bubble', 2, 6], ['chime', 6, 14]] },
  coastGloom: { bed: [500, 0.5, 0.035], spots: [['wave', 3, 6], ['shipBell', 9, 18], ['howlWind', 8, 14]] },
  pirate: { bed: [420, 0.5, 0.04], spots: [['wave', 2.5, 5], ['creak', 2, 6], ['shipBell', 12, 22]] },
  sunnyShip: { bed: [600, 0.4, 0.035], spots: [['wave', 2.5, 5], ['gull', 3, 8], ['creak', 4, 9], ['shipBell', 14, 26]] },
};

let ambWanted = null, ambCur = null, ambBed = null, ambNext = [];

function updateAmbience() {
  if (ambWanted !== ambCur) {
    const ctx = audioContext(), now = ctx.currentTime;
    if (ambBed) { const b = ambBed; b.g.gain.setTargetAtTime(0, now, 0.3); setTimeout(() => { try { b.src.stop(); } catch { /* ya parado */ } b.g.disconnect(); }, 1600); ambBed = null; }
    ambCur = ambWanted;
    const a = AMBIENCES[ambCur];
    if (a) {
      const src = ctx.createBufferSource();
      const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = a.bed[0]; f.Q.value = a.bed[1];
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(a.bed[2], now + 1.2);
      src.connect(f).connect(g).connect(getBus('amb'));
      if (a.rain) { const h = ctx.createBiquadFilter(), v = ctx.createGain(); h.type = 'bandpass'; h.frequency.value = a.rain[0]; h.Q.value = 0.3; v.gain.value = a.rain[1] / a.bed[2]; src.connect(h).connect(v).connect(g); }
      src.start();
      ambBed = { src, g };
      ambNext = a.spots.map(([, lo, hi]) => performance.now() + (lo + Math.random() * (hi - lo)) * 1000);
    }
  }
  const a = AMBIENCES[ambCur];
  if (!a || muffled) return;
  const t = performance.now();
  a.spots.forEach(([name, lo, hi], i) => {
    if (t < ambNext[i]) return;
    ambNext[i] = t + (lo + Math.random() * (hi - lo)) * 1000;
    spot[name]();
  });
}

export function setAmbience(id) {
  ambWanted = id && AMBIENCES[id] ? id : null;
  ensureTimer();
}
