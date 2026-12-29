// Zonas libres y zonas protegidas. Al Ojo del cielo le basta con mirar para
// volver más fiero lo que mira; hay tierras a las que no llega su mirada (las
// libres) y otras a las que sí (las protegidas). Alguien de cada tierra
// protegida tiene un amuleto, un objeto suyo cargado de sentido: quien lo lleva
// pasa inadvertido, y los enemigos de allí vuelven a ser los de siempre.
import type { Land } from './atlas.ts';

export type AmuletShape = 'pluma' | 'espina' | 'rocio' | 'gelatina' | 'sello';
/** `flag`: marca de la partida que lo concede. `giver` y `where`: quién lo da y dónde encontrarlo. No ocupan hueco: se llevan siempre. */
export interface LandAmulet { flag: string; name: string; shape: AmuletShape; thing: string; text: string; giver: string; where: string; color: string }
export const LAND_AMULETS: Partial<Record<Land, LandAmulet>> = {
  valle: { flag: 'gate:valle', name: 'Amuleto del Cuervo', shape: 'pluma', thing: 'Pluma negra atada con hilo rojo', text: 'A los cuervos no los ve nadie. A quien lleva su pluma, tampoco.', giver: 'la Guardia', where: 'en la plaza de Brisaclara, cuando el equipo esté completo', color: '#5a6a8a' },
  espinoso: { flag: 'gate:bosque', name: 'Amuleto de la Espina', shape: 'espina', thing: 'Espina de la primera rosa, engarzada en plata', text: 'Las zarzas toman por zarza a quien la lleva. El Ojo también.', giver: 'el Esgrimista', where: 'en el Claro de las hadas, junto al corro del duelo', color: '#c84a7a' },
  pantano: { flag: 'gate:pantano', name: 'Amuleto del Rocío', shape: 'rocio', thing: 'Una gota de rocío del Gran Árbol, en su frasco', text: 'No se seca nunca. Desde arriba, el Ojo os toma por lluvia.', giver: 'el hada Lila', where: 'en el puente hundido, al este del Claro', color: '#5fb0a0' },
  slimes: { flag: 'gate:taller-puerta', name: 'Amuleto de Gelatina', shape: 'gelatina', thing: 'Un trocito de la Slime Rosa', text: 'Está templado y, si lo aprietas, devuelve el apretón. Dice al Ojo que sois de la familia.', giver: 'la Slime Rosa', where: 'ante el portón del taller, al este del Pantano', color: '#e888b8' },
  teatro: { flag: 'gate:cochera', name: 'Amuleto del Conde', shape: 'sello', thing: 'El sello de su palco, en lacre rojo', text: 'Quien lo lleva ya tiene sitio, y el Ojo no mira a quien ya está sentado.', giver: 'el Conde', where: 'en su castillo, cuando vuelva a ser él', color: '#c5a059' },
};
/** Marca con la que empieza la historia de cada tierra a la que se puede llegar antes de tiempo. */
export const OPENS: Partial<Record<Land, string>> = { claro: 'gate:claro', ...Object.fromEntries(Object.entries(LAND_AMULETS).map(([k, b]) => [k, b.flag])) };
/** Por qué las libres lo son. */
export const FREE: Partial<Record<Land, string>> = { brisaclara: 'El Gran Árbol la cubre con su sombra', claro: 'Siempre es de noche: el Ojo no la distingue', fragua: 'El humo del volcán lo tapa todo', paramo: 'La sal del aire le escuece', puerto: 'Al otro lado de la montaña, su mirada llega cansada' };
/** Lo que dicen los vecinos a quien llega antes de tiempo. */
export const STRANGERS: Partial<Record<Land, string[]>> = {
  valle: ['¿De dónde salís? Por el puente no ha pasado nadie. Tenéis cara de que el Ojo os haya visto.', 'La Guardia de Brisaclara sabe cómo cruzar sin que mire. Volved con su pluma y hablamos con calma.'],
  claro: ['¡Shhh! ¿Cómo habéis entrado? La senda la guarda Lila.', 'Hablad con ella en el arco del arroyo. Sin su permiso, para nosotras sois un ruido.'],
  espinoso: ['Deprisa, marchaos. Las zarzas ya saben que estáis aquí.', 'Hay un esgrimista en el Claro que lleva una espina encima. A él no lo oyen.'],
  pantano: ['¿Habéis venido por el barro? ¿A pie? …Mirad hacia arriba. No, mejor no.', 'Con una gota de rocío al cuello, el Ojo os toma por lluvia. Las hadas la reparten.'],
  slimes: ['¡Gente! ¡Dura! ¿Habéis trepado por la chatarra?', 'Aquí el Ojo mira mucho. Buscad a la Slime Rosa, al otro lado del dique: con un trozo suyo encima, el Ojo se despista.'],
  teatro: ['Aún no se abren las puertas. Sin el sello de un palco, el Ojo os cuenta como público.', 'El Conde tenía palco. Si alguien puede invitaros, es él.'],
};
