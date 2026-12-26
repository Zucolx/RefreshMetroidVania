// Animaciones de descanso de cada personaje, como en RE·IMAGE: dos por cabeza,
// y un baile a dúo para los dos slimes. Aquí van sus nombres y lo que suena.
import type { CharId } from './characters.ts';

/** Quieto `delay` s empieza la primera; dura `time` y descansa `gap` antes de la siguiente. A la mesa, un poco antes. */
export const REST_TIME = { delay: 3.5, time: 6, gap: 2.5, table: 3, rise: 0.7, cheer: 1.8 } as const;
export const DUO = 2;
export const DUO_WITH: Partial<Record<CharId, CharId>> = { rosa: 'metal', metal: 'rosa' };
export const IDLE_NAMES: Record<CharId, string[]> = {
  espadachin: ['Afila su espada…', 'Toca una melodía con su ocarina ♪'], maga: ['Lee su grimorio…', 'Juega con mariposas de luz'],
  artificiero: ['Ajusta una bomba (con cuidado)…', 'Hace girar la cadena'], alquimista: ['Mezcla pociones…', 'Hace malabares con frascos'],
  rosa: ['Pinta un cuadro…', 'Canta con voz de xilófono…', '¡Baila con el Slime Metálico!'], metal: ['Juega con electricidad…', 'Se vuelve slime para pensar…', '¡Baila con la Slime Rosa!'],
  esgrimista: ['Saluda con la espada', 'Revisa el filo de la hoja'], lobodragon: ['Se desgarra la camiseta…', 'Cose la camiseta rota…'], sunny: ['Otea el horizonte con el catalejo…', 'Silba a su loro ♪'],
  titiritero: ['Colgado de un hilo, zurciendo…', 'La silueta del títere'],
  relojero: ['Consulta su reloj de bolsillo…', 'Ajusta un engranaje…'],
};
/** [segundo, nota, duración] de la ocarina, en grados de la escala pentatónica. */
export const OCARINA: [number, number, number][] = [[0.5, 2, 0.35], [0.9, 4, 0.35], [1.3, 5, 0.7], [2.1, 4, 0.35], [2.5, 2, 0.35], [2.9, 0, 0.8], [3.8, 1, 0.3], [4.15, 2, 0.3], [4.5, 4, 0.45], [5, 2, 0.8]];
/** [segundo, semitonos] de la canción de la Slime Rosa: Re, La, Fa#, Re, Mi, Fa#, Sol, Fa#, Mi, Fa#, Re. */
/** Cajita de música del Titiritero: segundo y nota. */
export const TOYBOX: [number, number][] = [[0.4, 11], [1, 9], [1.6, 7], [2.2, 4], [2.8, 7], [3.4, 9], [4, 4]];
export const PINK_SONG: [number, number][] = [5, 12, 9, 5, 7, 9, 10, 9, 7, 9, 5].map((n, i) => [0.7 + i * 0.4 + (i >= 3 ? 0.15 : 0) + (i >= 7 ? 0.15 : 0), n]);
export const LYRE: [number, number][] = [[0.6, 4], [1.6, 6], [2.6, 5], [3.6, 7], [4.6, 9]];
export const DANCE_BASS = [-7, -3, 0, -3, -5, -1, 2, -1];
export const MATH = ['∑', 'π', '∫', '√', '∞', 'Δ', '≈', 'φ', '÷'];
export const CHEERS = ['¡Oh!', '¡Bravo!', '¡Otra, otra!', '¡Genial!', '¡Ja, ja!', '¡Qué arte!'];
export const MUNCH = ['Ñam', 'Mmm…', 'Glup', 'Está bueno'];
/** Asientos alrededor de la mesa (ángulo respecto a ella) y a qué distancia. */
export const SEATS = [0.6, 2.7, 4.95] as const;
export const SEAT_R = 1.15;
