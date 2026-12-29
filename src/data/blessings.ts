// Zonas libres y zonas protegidas. Al Ojo del cielo le basta con mirar para
// volver más fiero lo que mira; hay tierras a las que no llega su mirada (las
// libres) y otras a las que sí (las protegidas). Con la bendición de alguien de
// allí, el Ojo te pasa por alto y sus enemigos vuelven a ser los de siempre.
import type { Land } from './atlas.ts';

/** `flag`: marca de la partida que la concede. `giver` y `where`: quién la da y dónde encontrarlo. */
export interface Blessing { flag: string; name: string; gift: string; giver: string; where: string; color: string }
export const BLESSINGS: Partial<Record<Land, Blessing>> = {
  valle: { flag: 'gate:valle', name: 'Bendición del Cuervo', gift: 'una pluma de cuervo', giver: 'La Guardia', where: 'en la plaza de Brisaclara, cuando el equipo esté completo', color: '#5a6a8a' },
  espinoso: { flag: 'gate:bosque', name: 'Bendición de la Espina', gift: 'una espina de la primera rosa', giver: 'El Esgrimista', where: 'en el Claro de las hadas, junto al corro del duelo', color: '#c84a7a' },
  pantano: { flag: 'gate:pantano', name: 'Bendición del Rocío', gift: 'una gota de rocío en la frente', giver: 'El hada Lila', where: 'en el puente hundido, al este del Claro', color: '#5fb0a0' },
  slimes: { flag: 'gate:taller-puerta', name: 'Bendición de Gelatina', gift: 'una huella rosa en la frente', giver: 'La Slime Rosa', where: 'ante el portón del taller, al este del Pantano', color: '#e888b8' },
  teatro: { flag: 'gate:cochera', name: 'Bendición del Conde', gift: 'un abono con su sello', giver: 'El Conde', where: 'en su castillo, cuando vuelva a ser él', color: '#c5a059' },
};
/** Marca con la que empieza la historia de cada tierra a la que se puede llegar antes de tiempo. */
export const OPENS: Partial<Record<Land, string>> = { claro: 'gate:claro', ...Object.fromEntries(Object.entries(BLESSINGS).map(([k, b]) => [k, b.flag])) };
/** Por qué las libres lo son. */
export const FREE: Partial<Record<Land, string>> = { brisaclara: 'El Gran Árbol la cubre con su sombra', claro: 'Siempre es de noche: el Ojo no la distingue', fragua: 'El humo del volcán lo tapa todo', paramo: 'La sal del aire le escuece', puerto: 'Al otro lado de la montaña, su mirada llega cansada' };
/** Lo que dicen los vecinos a quien llega antes de tiempo. */
export const STRANGERS: Partial<Record<Land, string[]>> = {
  valle: ['¿De dónde salís? Por el puente no ha pasado nadie. Tenéis cara de que el Ojo os haya visto.', 'La Guardia de Brisaclara sabe cómo cruzar sin que mire. Volved con su pluma y hablamos con calma.'],
  claro: ['¡Shhh! ¿Cómo habéis entrado? La senda la guarda Lila.', 'Hablad con ella en el arco del arroyo. Sin su permiso, para nosotras sois un ruido.'],
  espinoso: ['Deprisa, marchaos. Las zarzas ya saben que estáis aquí.', 'Hay un esgrimista en el Claro que lleva una espina encima. A él no lo oyen.'],
  pantano: ['¿Habéis venido por el barro? ¿A pie? …Mirad hacia arriba. No, mejor no.', 'Con una gota de rocío en la frente, el Ojo os toma por lluvia. Las hadas la reparten.'],
  slimes: ['¡Gente! ¡Dura! ¿Habéis trepado por la chatarra?', 'Aquí el Ojo mira mucho. Buscad a la Slime Rosa, al otro lado del dique: su huella despista.'],
  teatro: ['Aún no se abren las puertas. Sin abono, el Ojo os cuenta como público.', 'El Conde tenía palco. Si alguien puede invitaros, es él.'],
};
