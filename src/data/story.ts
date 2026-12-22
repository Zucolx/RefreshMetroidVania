// Textos de la historia. Parten de RE·IMAGE; se adaptan donde el mundo 3D lo pide.
export const TEXTS = {
  passages: {
    west: 'El camino de la fragua. Un desprendimiento corta el paso y, al otro lado, los enanos golpean la roca. Tardarán en abrirlo.',
    north: 'El camino del valle. La guardia ha bajado el rastrillo: nadie sale hacia el castillo hasta nueva orden.',
    exit: 'La senda del Claro de las hadas. Un velo de luz la cierra, tibio al tacto. No es el momento… todavía.',
  } as Record<string, string>,
  passageNames: { west: 'Camino de la fragua', north: 'Camino del valle', exit: 'Senda del claro' } as Record<string, string>,
  arch: 'Un arco de piedra más viejo que la aldea, con nueve huecos tallados en forma de rombo. Uno brilla con una luz tibia. Los demás están apagados, como si esperasen a alguien.',
  nest: 'Una telaraña gruesa como un puño tapa la cueva. La espada se queda pegada. Haría falta fuego.',
  cracked: 'El suelo está agrietado y suena a hueco. Haría falta caer sobre él con mucha más fuerza.',
  score: ['Canción del primer brote', 'Antes de que hubiera reinos, el bosque ya guardaba el agua. Los antiguos lo llamaban «el que recuerda».'],
};

/** Narración inicial: [texto, toma de cámara]. */
export const INTRO: [string, 'sky' | 'eye' | 'forest' | 'far' | 'town'][] = [
  ['Desde que el mundo tiene memoria, un mal lo azota una y otra vez.', 'sky'],
  ['La llaman La Calamidad: una entidad caótica que se abre en los cielos como un ojo que nunca parpadea.', 'eye'],
  ['Cuando mira hacia abajo, los monstruos brotan de la tierra… y los animales que alcanza su mirada dejan de ser lo que eran.', 'forest'],
  ['Nadie sabe qué quiere. Todos los que intentaron cerrarla están enterrados bajo ella.', 'far'],
  ['Esta historia no empieza con ella, sino en la aldea de Brisaclara, el día en que un joven espadachín decide que ya no basta con esperar a que el cielo vuelva a cerrarse.', 'town'],
];

export const INGREDIENTS: Record<string, { name: string; where: string }> = {
  seta: { name: 'Seta luminosa', where: 'el hueco del Montículo' }, flor: { name: 'Flor de hada', where: 'las copas del Gran Árbol' }, baya: { name: 'Baya dorada', where: 'la Gran sala' },
};
export const CRYSTALS: Record<string, string> = { monticulo: 'el hueco del Montículo', copas: 'las copas del Gran Árbol', tronco: 'dentro del tronco caído' };

/** Lo que dicen los vecinos: [condición, líneas]. Vale la primera que se cumple. */
export type Ask = (flag: string) => boolean;
export const VILLAGERS: Record<string, [(has: Ask) => boolean, string[]][]> = {
  nela: [
    [(h) => h('amulet_agua'), ['El pozo vuelve a cantar por las noches. Lo oigo desde la cama, como cuando era niña.', 'No me digas cómo lo has hecho. Dime solo que piensas volver cada vez que salgas.']],
    [() => true, ['Cuando yo era niña, el Ojo ya se abría en el cielo. La Calamidad, la llaman.', 'Dicen que cuando te mira, los animales se vuelven locos y salen monstruos de la nada.', 'Tú ten cuidado, hijo. He enterrado a demasiados que salieron por esa puerta.']],
  ],
  panadero: [
    [() => true, ['Pan recién hecho. En cada mesa de descanso del camino dejamos pan y zumo para los que viajan.', 'Siéntate, come, y volverás allí si algo sale mal. Es lo poco que podemos hacer por quienes se arriesgan.']],
  ],
  guardia: [
    [(h) => h('camp:c2'), ['¿Has limpiado el camino de lobos tú solo? Entonces puede que aún quede esperanza para el valle.', 'El rastrillo sigue bajado. Órdenes. Pero cuando se levante, quiero que seas tú quien pase primero.']],
    [() => true, ['Por el camino del norte se va al valle… y al castillo del vampiro. Solo relojes parados y malas noticias.', 'Una manada de lobos ronda antes de llegar al paso. Cuando brillan, van a morder: es el momento de golpear.', '¿El arco viejo del mirador? Lleva ahí desde antes que la aldea. Nueve huecos y ninguna puerta. Nadie sabe para qué sirve.']],
  ],
  lenadora: [
    [(h) => h('amulet_agua'), ['He vuelto a oír correr el agua bajo las raíces. Los pájaros también lo saben.', 'Más allá de la senda del este viven las hadas buenas. Cuando el velo se abra, dales recuerdos.']],
    [(h) => h('friends'), ['El bosque está raro. Las raíces de luz se apagaron en una sola noche y las hadas blancas roban la magia a quien pasa.', 'Fíjate en los arbustos: los que llevan bayas amarillas no son arbustos. Si te lanzan una, devuélvesela de un tajo.', 'Desde aquí se ve el Gran Árbol. Si te pierdes, búscalo: se sube por las repisas que rodean el tronco.']],
    [() => true, ['Los lobos del valle no eran así. Desde que el Ojo los miró, tienen la pupila en rombo.', 'Más allá del bosque viven las hadas buenas. Y más allá… el pantano de los goblins.']],
  ],
};

export const TIPS: Record<string, string> = {
  hablar: 'Acércate a alguien y pulsa {item} para hablar. Las mesas sirven para descansar y guardar.',
  mapa: 'Pulsa {menu} para ver el mapa. Desde él puedes viajar a cualquier mesa en la que te hayas sentado.',
  bosque: 'Toca {focus} para fijar a un enemigo. Los arbustos con bayas amarillas están vivos.',
  arana: 'Las telarañas te frenan: corta con {attack} para soltarte. La explosión ({focus} + {special}) espanta a las arañas.',
  hada: 'El hada blanca te roba maná. Cae de un solo golpe, si la alcanzas.',
  seta: 'Las setas doradas te lanzan por los aires. Al caer puedes volver a saltar.',
  luz: 'Una luz perdida. Síguela: quiere enseñarte algo.',
  agua: 'Amuleto de agua: mantén {magic} y suelta. La magia cargada hace mucho más daño y rompe la guardia de los treants.',
};
