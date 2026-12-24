// Textos de la historia. Parten de RE·IMAGE; se adaptan donde el mundo 3D lo pide.
export const TEXTS = {
  passages: {
    west: 'El camino de la fragua. Un desprendimiento corta el paso y, al otro lado, los enanos golpean la roca. A este ritmo les queda para meses. Con una buena bomba, para un momento.',
    north: 'El camino del valle. La guardia ha bajado el rastrillo: nadie sale hacia el castillo hasta nueva orden.',
    exit: 'La senda del Claro de las hadas. Un velo de luz la cierra, tibio al tacto. No es el momento… todavía.',
    thorn: 'El camino del Bosque espinoso. Las zarzas se cierran al acercar la mano, como si alguien las avisara. Al otro lado, muy lejos, una risa.',
    swamp: 'El camino del pantano. El barro se ha tragado el puente y huele a goma quemada. De noche no lo cruzaría ni una rana.',
    work: 'Un portón de hierro con cara de goblin. Los tubos vibran. Detrás, una voz metálica carraspea y dice: «Va otro. ¿Qué hace un electrón cuando llega tarde? …Descargarse con el primero que pasa».',
  } as Record<string, string>,
  passageNames: { west: 'Camino de la fragua', north: 'Camino del valle', exit: 'Senda del claro', thorn: 'Camino del Bosque espinoso', swamp: 'Camino del pantano', work: 'Portón del taller' } as Record<string, string>,
  castle: 'Las puertas del castillo son de hierro negro y no tienen cerradura. Dentro suena un reloj, muy despacio. No parece que hoy vaya a abrirte nadie.',
  rust: 'Una reja comida por el óxido. No hay llave que gire ahí dentro. Un buen ácido, en cambio…',
  veil: 'Un velo frío hecho de rostros que no terminan de formarse. La mano pasa; el resto del cuerpo, no. Habría que dejar de ser sólido.',
  portcullis: 'El rastrillo del valle está bajado. La Guardia de la aldea tiene la orden, y la manivela.',
  rubble: 'Un derrumbe cierra el paso. Está agrietado: una buena bomba lo abriría.',
  arch: 'Un arco de piedra más viejo que la aldea, con nueve huecos tallados en forma de rombo. Uno brilla con una luz tibia. Los demás están apagados, como si esperasen a alguien.',
  nest: 'Una telaraña gruesa como un puño tapa la cueva. La espada se queda pegada. Haría falta fuego.',
  cracked: 'El suelo está agrietado y suena a hueco. Haría falta caer sobre él con mucha más fuerza.',
  scoreBog: ['Tango de la rana viuda', 'Cuatro voces y mucho barro. Al dorso, con letra de goblin: «Ezto zuena mejor zi la olla hierve». Debajo, alguien ha corregido las faltas en rosa.'],
  scoreSlimes: ['Vals para un matraz solo', 'Hay que tocarlo despacio: el cristal contesta. Al dorso, con letra redonda y rosa: «Él dice que no sabe bailar. Es mentira. Cuenta los pasos en voz alta».'],
  thornlock: 'Una puerta de espino trenzado. En el centro, entre las púas, hay un ojo de cerradura larguísimo y muy estrecho. No es para una llave: es para una punta fina, y con ganas.',
  thornTop: 'La puerta está viva. Late despacio, a tres tiempos, como si tuviera tres corazones en otra parte.',
  thornTown: 'Un muro de zarzas más alto que una casa corta el camino al Pueblo de las Rosas. Al otro lado, alguien toca la flauta muy bajito, para que no lo oigan.',
  root: 'Un corazón de madera y espinas, del tamaño de un buey. Late. Los cortes se le cierran solos, pero la corteza está seca: ardería.',
  ember: 'Una rosa roja que humea por los bordes. Está caliente. Un golpe y prendería todo lo que tenga cerca.',
  hat: 'El sombrero de la bruja, con su cinta de espinas y una rosa roja. Por dentro lleva bordada una letra muy pequeña: una ele.',
  hatKnown: 'El sombrero de Rosaura. Por dentro lleva bordada una ele. Alguien le ha cambiado la rosa por una fresca.',
  scoreThorn: ['Nana de las zarzas', 'La bruja no siempre fue bruja. Esta nana se cantaba de día, con la ventana abierta. Al dorso, una lista: «agua, abono, cinta azul, que no se me olvide preguntar si hay carta».'],
  volt: 'Una puerta de chapa goblin sin tirador ni cerradura. Al lado sobresalen dos bornes pelados. Con corriente de sobra, quizá alguien pudiera convencerla.',
  arc: 'Tres arcos de electricidad cierran el taller. Los cables salen por encima del muro, cada uno hacia un lado del valle. Sin bobinas, no hay valla.',
  coil: 'Una bobina goblin. Mientras chisporrotea, tocarla quema. Pero cada pocos segundos se queda callada, como si cogiera aire.',
  mecha: 'La máquina está apagada. En el frasco de la espalda solo queda una mancha plateada y un olor a tormenta.',
  bridge: 'El puente se ha hundido entero en el barro. Al otro lado asoma una argolla de hierro. Habría que engancharla desde aquí y tirar muy fuerte.',
  crack: 'Una rendija en la piedra, del ancho de una mano. Sale aire fresco. Por aquí solo pasaría alguien sin huesos.',
  pond: 'El agua no refleja las raíces: refleja un claro con flores que ya no está. Juncia dice que este estanque recuerda la forma de las cosas.',
  scoreGlade: ['Nana de la primera hada', 'Se canta bajito y sin letra. Al dorso, con tinta que brilla: «Mientras alguien la recuerde, el Ojo no sabrá dónde estamos».'],
  mist: 'Un velo de luz tibia cierra la senda del claro. Dentro se oyen risas muy pequeñas, como si alguien os estuviera mirando.',
  scoreValley: ['Toque de anochecer', 'Tres campanadas y un silencio. Al dorso, con otra letra: «El conde ha pedido que dejemos de tocar. Dice que el reloj del castillo se atrasa cuando nos oye».'],
  scoreForge: ['Martillo y yunque', 'Compás de dos por cuatro, sin melodía: solo golpes. Al dorso, con carbón: «Si la montaña no sigue el ritmo, golpea más despacio. Es muy mayor».'],
  minedoor: 'Un portón de roble y hierro, con el dintel tallado a martillo: «Pasa, pero limpia las botas». Está atrancado por orden de Maese Brok.',
  plug: 'Un tapón de magma a medio cuajar cierra la grieta. Por las rendijas se cuela un ronquido, largo y profundo. Haría falta algo capaz de enfriarlo de golpe.',
  clawwall: 'Una pared llena de surcos, de abajo arriba. Son marcas de garras: alguien sube por aquí a menudo. Con las manos no hay quien se agarre.',
  coldanvil: 'El yunque está frío. Encima, un martillo bien colocado y una nota: «Vuelvo cuando vuelva el fuego».',
  breach: 'La pared de la galería está cuarteada de arriba abajo. Al apoyar la oreja se oye viento, y el viento huele a sal. Un golpe de los que derrumban techos la abriría.',
  bonegate: 'Un portón de costillas y colmillos, atrancado por el otro lado. Hay un cartel: «TROLLZ. NO PAZAR». Alguien ha tachado el «NO» y luego se ha arrepentido.',
  boulder: 'Un peñasco redondo encajado en la entrada. Las bombas solo lo tiznan. Haría falta algo igual de duro, igual de redondo y con mucha prisa.',
  drift: 'Una duna entera, metida donde no cabe. La arena vuelve a su sitio en cuanto la apartas, como si alguien le hubiera dicho que se quedara.',
  customs: 'Una puerta con el escudo de la Aduana y, encima, una calavera pintada con prisa. No tiene cerradura: tiene un loro.',
  scoreHarbor: ['Saloma de los ahogados', 'La cantaban para izar las velas todos a la vez. Desde que se hundieron la cantan todos a destiempo, y es mucho más bonita.'],
  scoreMoor: ['Canto del páramo', 'Esta tierra fue un mar. Las rocas aún guardan sal, y los escorpiones duermen sobre los huesos de los barcos.'],
  score: ['Canción del primer brote', 'Antes de que hubiera reinos, el bosque ya guardaba el agua. Los antiguos lo llamaban «el que recuerda».'],
};

/** Narración inicial: [texto, toma de cámara]. */
/** Hacia dónde está la Calamidad en el cielo: siempre el mismo sitio, al este (+z). */
export const EYE = [0.37, 0.36, 1] as const;
export const INTRO: [string, 'sky' | 'eye' | 'beasts' | 'graves' | 'town'][] = [
  ['Desde que el mundo tiene memoria, un mal lo azota una y otra vez.', 'sky'],
  ['La llaman La Calamidad: una entidad caótica que se abre en los cielos como un ojo que nunca parpadea.', 'eye'],
  ['Cuando mira hacia abajo, los monstruos brotan de la tierra… y los animales que alcanza su mirada de ser lo que eran.', 'beasts'],
  ['Nadie sabe qué quiere. Todos los que intentaron cerrarla están enterrados bajo ella.', 'graves'],
  ['Esta historia no empieza con ella, sino en la aldea de Brisaclara, el día en que un joven espadachín decide que ya no basta con esperar a que el cielo vuelva a cerrarse.', 'town'],
];

export const INGREDIENTS: Record<string, { name: string; where: string }> = {
  seta: { name: 'Seta luminosa', where: 'el hueco del Montículo' }, flor: { name: 'Flor de hada', where: 'las copas del Gran Árbol' }, baya: { name: 'Baya dorada', where: 'la Gran sala' },
};
/** Los dos que faltaban, en el Valle. */
export const VALLEY_INGREDIENTS: typeof INGREDIENTS = { raiz: { name: 'Raíz de mandrágora', where: 'las catacumbas del cementerio viejo' }, musgo: { name: 'Musgo de acueducto', where: 'el extremo roto del acueducto' } };
export const CRYSTALS: Record<string, string> = { monticulo: 'el hueco del Montículo', copas: 'las copas del Gran Árbol', tronco: 'dentro del tronco caído' };

/** Lo que dicen los vecinos: [condición, líneas]. Vale la primera que se cumple. */
export type Ask = (flag: string) => boolean;
export const VILLAGERS: Record<string, [(has: Ask) => boolean, string[]][]> = {
  nela: [
    [(h) => h('amulet_agua'), ['El pozo vuelve a cantar por las noches. Lo oigo desde la cama, como cuando era niña.', 'No me digas cómo lo has hecho. Dime solo que piensas volver cada vez que salgas.']],
    [() => true, ['Cuando yo era niña, el Ojo ya se abría en el cielo. La Calamidad, la llaman.', 'Dicen que cuando te mira, los animales se vuelven locos y salen monstruos de la nada.', 'Tú ten cuidado, hijo. He enterrado a demasiados que salieron por esa puerta.']],
  ],
  panadero: [
    [(h) => h('amulet_viento'), ['¡Vuelve a girar! ¿Lo oyes? Ese crujido es pan para todo el invierno.', 'Dicen que quien escucha la brisa aprende a caer despacio. Tú pareces haberla escuchado bien.']],
    [(h) => h('equipo'), ['¿Has visto el molino? Lleva dos días parado. Sin viento no hay harina, y sin harina no hay pan.', 'La brisa nace en lo alto del Peñón del Viento, justo detrás. Los viejos dejaron anillas de hierro para subir, pero ya nadie sabe usarlas.', 'Aunque ese amigo tuyo de la cadena… quizá él sí.']],
    [() => true, ['Pan recién hecho. En cada mesa de descanso del camino dejamos pan y zumo para los que viajan.', 'Siéntate, come, y volverás allí si algo sale mal. Es lo poco que podemos hacer por quienes se arriesgan.']],
  ],
  guardia: [
    [(h) => h('campana_puesta'), ['La he oído. Desde aquí, con el viento a favor. Una campana en Valdecuervo, después de tanto tiempo.', 'Mi padre era de allí. No le gustaba hablar de ello. Creo que hoy habría dicho algo.']],
    [(h) => h('gate:valle') && h('gate:cantera'), ['El paso sigue abierto y la cantera también. Al final voy a tener que aprender a dormir.', 'Los orcos no bajaban de las colinas hasta que el castillo encendió las luces. No creo que sea casualidad.']],
    [(h) => h('gate:valle'), ['El rastrillo está arriba y así se queda. Si no volvéis, no quiero tener que explicárselo a nadie.', 'Y si os quedan bombas: una cuadrilla de enanos sigue atrapada en la cantera del sur. El sendero pasa junto al molino.']],
    [(h) => h('gate:cantera'), ['Has abierto la cantera a bombazos. Los enanos no sé si te lo perdonarán, pero yo sí.', 'Dura es de fiar. Cobra caro, pero lo que sale de su yunque no se rompe.']],
    [(h) => h('equipo'), ['Una cuadrilla de enanos de la fragua se quedó atrapada en la cantera del sur. El derrumbe tapó la entrada.', 'A golpes de espada no se abre. Si tu amigo lleva bombas de las buenas, sigue el sendero que pasa junto al molino.']],
    [(h) => h('camp:c2'), ['¿Has limpiado el camino de lobos tú solo? Entonces puede que aún quede esperanza para el valle.', 'El rastrillo sigue bajado. Órdenes. Pero cuando se levante, quiero que seas tú quien pase primero.']],
    [() => true, ['Por el camino del norte se va al valle… y al castillo del vampiro. Solo relojes parados y malas noticias.', 'Una manada de lobos ronda antes de llegar al paso. Cuando brillan, van a morder: es el momento de golpear.', '¿El arco viejo del mirador? Lleva ahí desde antes que la aldea. Nueve huecos y ninguna puerta. Nadie sabe para qué sirve.']],
  ],
  lenadora: [
    [(h) => h('amulet_tierra'), ['El bosque respira. Hacía años que no se oía a los grillos junto a esa cueva.', 'Con eso que llevas encima, ten cuidado con los sitios donde el suelo suena a hueco. O no lo tengas.']],
    [(h) => h('amulet_fuego'), ['¿Fuego? Entonces hay algo que puedes hacer por mí. Más allá del tronco caído, una telaraña tapa una cueva.', 'La llaman el Nido de la Tejedora. Mis perros entraron y no han vuelto. Nadie ha vuelto.']],
    [(h) => h('gate:claro'), ['Así que se ha abierto. De niña dejaba miel junto al velo. Por la mañana siempre faltaba, y siempre había una flor en su sitio.', 'Dale recuerdos a la de las trenzas moradas, si sigue asustándose de todo.']],
    [(h) => h('amulet_agua'), ['He vuelto a oír correr el agua bajo las raíces. Los pájaros también lo saben.', 'Más allá de la senda del este viven las hadas buenas. Cuando el velo se abra, dales recuerdos.']],
    [(h) => h('friends'), ['El bosque está raro. Las raíces de luz se apagaron en una sola noche y las hadas blancas roban la magia a quien pasa.', 'Fíjate en los arbustos: los que llevan bayas amarillas no son arbustos. Si te lanzan una, devuélvesela de un tajo.', 'Desde aquí se ve el Gran Árbol. Si te pierdes, búscalo: se sube por las repisas que rodean el tronco.']],
    [() => true, ['Los lobos del valle no eran así. Desde que el Ojo los miró, tienen la pupila en rombo.', 'Más allá del bosque viven las hadas buenas. Y más allá… el pantano de los goblins.']],
  ],
  menta: [
    [(h) => h('claro_luz'), ['Ya no hace falta que susurremos. He tardado un rato en acordarme de cómo se habla alto.', 'Desde la corona del Árbol del Rocío se ven los tres faroles a la vez. Se sube por las setas del tronco.']],
    [(h) => h('q_luz'), ['Yo cuido las flores de luna. No dan mucha luz, pero nunca se han apagado. Una semilla cansada se repone a su lado en un suspiro.', 'Y si os persiguen, no os paréis a pelear con la semilla encima. Cada golpe se la va gastando.']],
    [() => true, ['Ah. Sois de verdad. Lila dijo que había gente grande en la senda, pero Lila también dice que las piedras la miran.', 'La puerta de la posada lleva a todas las mesas en las que os hayáis sentado. A nosotras nos viene enorme.']],
  ],
  jardinero: [
    [(h) => h('raiz:rosaleda'), ['Habéis quemado el corazón y los setos siguen verdes. Con cuidado. Se agradece el cuidado.', 'Cuando se abra el camino a casa, os enseñaré rosas que no pinchan. Son aburridas, pero hay que tenerlas.']],
    [() => true, ['Me pilló el muro fuera del pueblo, con las tijeras en la mano. Llevo tres meses podando un laberinto que crece por la noche.', 'Las rosas blancas para la paz, las rojas para el valor y las negras… para las brujas.', 'Si ves un rosal que respira, no es un rosal. Corre. O pódalo, si te ves con ganas.']],
  ],
  jardinero2: [
    [(h) => h('lino_fin'), ['He ido a la casa del jardín a regar. Había una regadera junto a la lápida. No era mía.', 'No pregunto. En este oficio se aprende a no preguntar quién riega.']],
    [() => true, ['En casa. He besado una valla. No se lo contéis a nadie.', 'Abajo, junto a la Rosaleda, hay una casa sin nadie. Era de una mujer que sabía más de rosas que todos nosotros juntos.']],
  ],
  cocinero: [
    [(h) => h('fragua_viva'), ['¡Horno! ¡Tengo horno! Llevaba un mes friendo piedras.', 'Hoy hay estofado de verdad. El pan sigue siendo pan de enano. Hay tradiciones que no se tocan.']],
    [(h) => h('crias_fin'), ['Brasa se me ha metido en la olla. Dice Runa que es buena señal. La sopa opina otra cosa.', 'El pan de los enanos es duro como la piedra. No es un insulto: es la receta.']],
    [() => true, ['El pan de los enanos es duro como la piedra. No es un insulto: es la receta.', 'Sin fuego en los hornos solo puedo servir cosas frías. Sopa fría. Asado frío. Té frío. Empiezan a mirarme mal.', 'Si subís al volcán, no piséis donde borbotea. O pisad, si tenéis prisa por subir.']],
  ],
  zarzamora: [
    [(h) => h('lino_fin'), ['Rosaura. Claro que me acuerdo. Me enseñó a injertar cuando yo ya era vieja y ella todavía no.', 'Un día dejó de bajar al mercado. Y ninguno subimos a preguntar. Eso también es una espina.']],
    [() => true, ['Los elfos cuidamos estas rosas desde antes de que el cielo tuviera ojos.', 'La bruja sembró zarzas en el camino y nos dejó aislados. Gracias por abrirlo.', 'El rosal templador de la plaza afila las hojas élficas. Pregunta a la maestra Espina.']],
  ],
  cardo: [
    [(h) => h('espinoso_fin'), ['A veces todavía huelo el queso desde muy lejos. Es una habilidad. La estoy entrenando.', 'La señora de la escoba cantaba por las noches, ¿sabéis? Cuando creía que yo dormía.']],
    [() => true, ['Ser ratón no está tan mal. Cabes en todas partes. Lo malo son las jaulas.', 'Mi hermano dice que no me vuelva a reír de ningún sombrero. Yo le he dicho que lo intentaré.', 'Si lo veis triste, decidle que muerdo mejor que él.']],
  ],
  profesor: [
    [(h) => h('metal_une'), ['Hipótesis: un golpe es masa por velocidad. Corolario: más densidad, más dolor. El matraz se encarga del resto.', 'Una artista y un científico. Dicen que juntos son imparables. Yo añadiría: y desordenadísimos.']],
    [() => true, ['La Slime Rosa y el Slime Metálico son muy queridos aquí. Él me corregía los apuntes; ella, los dibujos de los apuntes.', 'Desde que faltan, la pizarra está perfecta. Es horrible.']],
  ],
  membrillo: [
    [(h) => h('paginas_fin'), ['He leído las cuatro páginas. «Lo que no tiene forma propia no puede ser deformado».', 'Llevo diez años buscando qué nos falta para que el Ojo nos posea. Y resulta que no nos falta: es que nos sobra.']],
    [() => true, ['Estudio por qué los monstruos del Ojo no nos afectan como a los demás. Aún no tengo respuesta. Quizá no tenemos nada que poseer.', 'O quizá sí, y es tan blando que se le escurre. Me gusta más esa, pero no es muy científica.']],
  ],
};

/** Lo que cuentan las páginas del libro bebido. */
/** Los cuatro recuerdos de Lino. */
export const MEMORY_TEXT: Record<string, string[]> = {
  caballito: ['Un caballito de madera al que le falta una rueda. Debajo, tallado con un cuchillo pequeño: «LINO». La ene está al revés.'],
  cinta: ['Una cinta azul atada al tallo de un rosal. Tiene un nudo mal hecho y otro encima, perfecto, de alguien que lo arregló después.'],
  carta: ['Una carta sin abrir. La letra es de soldado: recta y con prisa.', 'El sobre dice «Para Rosaura, la de las rosas». El sello se rompió por el peso de tantos dedos que no se atrevieron.'],
  peonza: ['Una peonza gastada. Si la haces girar, se inclina siempre hacia el mismo lado: hacia la casa.'],
};
export const PAGES_TEXT: Record<string, string> = {
  matraz: '«…y cuando el Ojo se abrió por primera vez, los que tenían nombre lo olvidaron, y los que tenían forma la perdieron…»',
  libro: '«…pero hubo quien no tenía ni lo uno ni lo otro, y a ese la mirada le pasó por encima como el agua por el agua…»',
  repisa: '«…lo que no tiene forma propia no puede ser deformado. Lo que puede volver a juntarse no está roto…»',
  cuarzo: '«…nueve huecos tiene el arco. No dicen a quién esperan. Dicen cuántos hacen falta para no tener miedo…»',
};

/** Tesoros tras una puerta de habilidad: [puerta, pista de la brújula]. */
export const SEALED: Record<string, [string, string]> = {
  bodega: ['porta', 'Dentro del galeón'], canones: ['porta', 'Dentro del galeón'], camarote: ['camarote', 'En el camarote del galeón'],
  forja: ['cantera', 'Tras el derrumbe de la cantera'], nido: ['nido', 'Tras la telaraña gruesa'], hondo1: ['hondo1', 'Bajo un suelo agrietado'], hondo2: ['hondo2', 'Bajo un suelo agrietado'], hondo: ['hondo2', 'Bajo un suelo agrietado'],
  'vault-bodega': ['bodega', 'Tras una reja oxidada'], 'vault-celda': ['celda', 'Tras una reja oxidada'], cripta: ['cripta', 'Tras un velo de ánimas'], valle: ['cripta', 'Tras un velo de ánimas'], sima: ['sima', 'Bajo un suelo agrietado'],
  'vault-cienaga': ['cienaga', 'Tras una reja oxidada'], 'vault-hondon': ['hondon', 'Tras un velo de ánimas'], 'vault-desague': ['desague', 'Por una rendija estrecha'], 'vault-raicilla': ['raicilla', 'Por una rendija estrecha'], 'vault-madriguera': ['madriguera', 'Por una rendija estrecha'], 'vault-grieta': ['grieta', 'Por una rendija estrecha'],
  taller: ['taller', 'Tras la valla de rayos del taller'],
  espinas: ['zarzal', 'Bajo un suelo agrietado'], hoyo: ['zarzal', 'Bajo un suelo agrietado'], guarida: ['cima', 'En la guarida de la bruja'], pueblo: ['rosas', 'En el Pueblo de las Rosas'], corral: ['rosas', 'En el Pueblo de las Rosas'],
  'vault-estoque': ['estoque', 'Tras una cerradura de espino'], 'vault-duelista': ['duelista', 'Tras una cerradura de espino'], 'vault-aguja': ['aguja', 'Tras una cerradura de espino'], 'vault-aguijon': ['aguijon', 'Tras una cerradura de espino'], 'vault-alfiler': ['alfiler', 'Tras una cerradura de espino'],
  boca: ['mina', 'Dentro del volcán'], superior: ['mina', 'Dentro del volcán'], camara: ['mina', 'Dentro del volcán'], osario: ['mina', 'Dentro del volcán'], losas: ['mina', 'Dentro del volcán'], chimenea: ['mina', 'Dentro del volcán'], volcan: ['mina', 'Dentro del volcán'], lagarto: ['lagarto', 'Tras un tapón de magma'],
  tumba: ['tumba', 'Bajo un suelo agrietado'], hornacina: ['hornacina', 'Tras un peñasco redondo'], 'bodega-barco': ['bodega-barco', 'Tras una duna que no se deja apartar'], cala: ['costa', 'Más allá de la muralla de roca'], 'mirador-mar': ['costa', 'Más allá de la muralla de roca'], 'vault-ostra': ['ostra', 'Por una rendija estrecha'],
  'vault-salazon': ['salazon', 'Tras una reja oxidada'], 'vault-espejismo': ['espejismo', 'Tras un velo de ánimas'], 'vault-pararrayos': ['pararrayos', 'Tras una puerta galvánica'], 'vault-espolon': ['espolon', 'Tras una cerradura de espino'],
  aduana: ['aduana', 'Tras una puerta que guarda un loro'], 'vault-salmuera': ['salmuera', 'Tras una reja oxidada'], 'vault-camposanto': ['camposanto', 'Tras un velo de ánimas'], 'vault-dinamo': ['dinamo', 'Tras una puerta galvánica'], 'vault-acantilado': ['acantilado', 'Tras una cerradura de espino'], 'vault-cangrejo': ['cangrejo', 'Por una rendija estrecha'],
  'vault-escoria': ['escoria', 'Por una rendija estrecha'], 'vault-ceniza': ['ceniza', 'Tras un velo de ánimas'], 'vault-crisol': ['crisol', 'Tras una puerta galvánica'], 'vault-lima': ['lima', 'Tras una cerradura de espino'],
  'vault-esqueje': ['esqueje', 'Tras una reja oxidada'], 'vault-trepadora': ['trepadora', 'Por una rendija estrecha'], 'vault-sepia': ['sepia', 'Tras un velo de ánimas'], 'vault-dedal': ['dedal', 'Tras una cerradura de espino'], 'vault-corchete': ['corchete', 'Tras una cerradura de espino'],
  'vault-sumidero': ['sumidero', 'Por una rendija estrecha'], 'vault-alambique': ['alambique', 'Tras una reja oxidada'], 'vault-condensador': ['condensador', 'Tras una puerta galvánica'], 'vault-acumulador': ['acumulador', 'Tras una puerta galvánica'], 'vault-molino': ['molino', 'Tras una puerta galvánica'], 'vault-relojero': ['relojero', 'Tras una puerta galvánica'], 'vault-rocio': ['rocio', 'Tras una puerta galvánica'], 'vault-turbina': ['turbina', 'Tras una puerta galvánica'],
  poza: ['poza', 'Bajo un suelo agrietado'], 'vault-jardin': ['jardin', 'Tras un velo de ánimas'], 'vault-capullo': ['capullo', 'Tras una reja oxidada'],
};
/** Tesoros que están bajo el agua: hay que saber bucear. */
/** Cofres hundidos en las aguas de las primeras tierras: esperan al amuleto de las mareas. */
export const DROWNED: { id: string; x: number; z: number; gives: 'heart' | 'mana'; coins: number }[] = [
  { id: 'hundido-brisa', x: -97, z: 86, gives: 'heart', coins: 60 }, { id: 'hundido-valle', x: 354, z: 137, gives: 'mana', coins: 60 }, { id: 'hundido-claro', x: -121, z: 329, gives: 'heart', coins: 70 }, { id: 'hundido-pantano', x: -28, z: 755, gives: 'mana', coins: 70 },
  { id: 'hundido-slimes', x: 107, z: 1208, gives: 'mana', coins: 70 }, { id: 'hundido-espinas', x: 242, z: 296, gives: 'heart', coins: 80 }, { id: 'hundido-paramo', x: -566, z: -440, gives: 'heart', coins: 80 },
];
export const SUNKEN = new Set(['pecio', 'arrecife', 'pilotes', 'cenote', ...DROWNED.map((d) => d.id)]);
/** Páginas del diario del capitán. */
export const DIARY = [
  '«Día 1. Hemos saqueado Puerto Salitre. Nos llevamos el arca del pueblo, llena de plata. Fiesta».',
  '«Día 2. Sigue la fiesta. Dice el contramaestre que el barco se hundió anoche y que estamos muertos. Le he descontado el ron».',
  '«Día 3. Tormenta. El arca resbaló por la borda y se fue al fondo, debajo del barco. Maldito mar».',
  '«Día 4. He apagado el faro y me he quedado la llave. Con niebla se busca mejor: nadie pregunta».',
  '«Día 5. Muerdemuelles y yo bajamos a por ella. Empezaremos por el viejo muelle. Y si alguien se acerca a MI tesoro, que se lo explique a mi tiburón».',
];
/** Recados en botellas, por orden de lectura. */
export const LETTERS = [
  '«Día 1. Se busca barco. Grande. Con velas. No importa si viene con fantasmas. Firmado: S.»',
  '«Día 4. He encontrado uno. Tiene velas, cañones y fantasmas. No tiene capitán. ¡¡NO TIENE CAPITÁN!! S.»',
  '«Día 5. Le he dicho al timón que se mueva. Se lo he dicho de ocho maneras. Dos eran educadas. S.»',
  '«Día 9. Los muertos no bailan mal. El loro dice que sin insignia no hay barco. El loro me cae bien, pero es un loro. S.»',
  '«Día 12. Dicen que el Ojo lo ve todo. Pues que mire bien: voy a ser capitana. S.»',
];
/** Tesoros que se ganan hablando: se suman al recuento. */
export const GIFTS = { heart: 4, gem: 6 };
export const TIPS: Record<string, string> = {
  poseido: 'Un ojo en rombo sobre la cabeza: el Ojo lo mira a él y él te mira a ti. Los poseídos aguantan más y lanzan esquirlas, pero sueltan el doble de monedas.',
  brujula: 'La Destinofortuna señala el tesoro más cercano y late más deprisa al acercarte. {compass} la guarda o la saca; en Amuletos eliges qué busca.',
  alquimista: 'Alquimista: {attack} lanza frascos en arco; mantén y suelta para dejar ácido, que también disuelve rejas oxidadas. {special}: piel de piedra. Mantén {special}: piel etérea, y los golpes te atraviesan.',
  equipo: 'Ya sois cuatro y en el equipo caben tres. Siéntate en cualquier mesa y pulsa {special} para elegir quién viaja contigo.',
  negra: 'Las hadas negras beben maná mucho más deprisa que las blancas. Acaba con ellas primero, o cúbrete con el escudo mágico.',
  orco: 'El orco avisa antes de golpear: cuando su hacha brilla, un ataque a tiempo la detiene. De lejos lanza rocas; tu escudo mágico se las devuelve.',
  goblin: 'Los goblins vienen en pandilla y avisan antes del garrotazo: cuando el garrote brilla, un golpe a tiempo los tumba.',
  slime: 'Los slimes grandes se parten en dos al caer. Aparta a uno antes de rematar al otro.',
  mosquito: 'Si un mosquito te pica, se queda agarrado chupando vida. Un ataque o un dash lo sueltan.',
  barro: 'El barro frena a quien va a pie. Rodéalo, o crúzalo montado: mantén {dash} sin soltar la dirección.',
  coro: 'Escucha a las ranas y repite la melodía tocándolas en el mismo orden: con un golpe, un proyectil o saltando encima.',
  rosa: 'Slime Rosa: {attack} da brochazos que salpican. Mantén {special} y suelta en el color que quieras: rojo explota, verde envenena y azul hiela. Sobre el agua, el azul deja placas que se pisan.',
  rendija: 'La Slime Rosa cabe por las rendijas estrechas. Hay una en casi todas las tierras que ya conoces.',
  metal: 'Slime Metálico: {attack} estira el brazo hasta muy lejos, luego martillo y cuchillas. Mantén {attack} y suelta: esfera Tesla. {special} es un impulso que atraviesa; si cruza su propia esfera, los rayos salen de él.',
  pared: 'El Slime Metálico se pega a las paredes: empuja hacia ella y pulsa {jump} para impulsarte. En los muros, tantas veces como quieras; en la roca viva solo agarra una vez por salto.',
  volt: 'El Slime Metálico lleva corriente: las puertas galvánicas se abren en cuanto se acerca. Hay una en cada tierra que ya conoces.',
  pintura: 'La pintura de la Slime Rosa conduce: a un enemigo manchado, la electricidad del Slime Metálico le duele la mitad más.',
  amarilla: 'La gelatina amarilla acelera. Montado, se corre casi la mitad más, y el impulso dura un poco al salir de ella.',
  flan: 'Los flanes rebotan en toda su superficie. Los más oscuros lanzan más alto.',
  nadar: 'Sabéis nadar: {jump} os saca del agua de un salto y {dash} es una brazada fuerte. En el agua no se ataca.',
  burbuja: 'Métete en una burbuja y te subirá. {jump} te suelta con un salto entero; arriba del todo, revienta y te impulsa.',
  bobina: 'Mientras la bobina chisporrotea, tocarla quema. Espera a que se calle y golpea: con cuatro golpes cae.',
  chatarrin: 'El Chatarrín marca en el suelo dónde va a caer. Si lo esquivas, se queda panza arriba y recibe casi el doble. Un golpe justo antes de que aterrice también lo tumba.',
  chispero: 'La mochila del goblin chispero estalla un segundo después de vencerlo. Aléjate… o mándalo de un golpe contra los demás.',
  mecha: 'El Mecha Goblin se protege de lo que más usas. Cambia de compañero y de ataque: su barra dice qué lleva puesto.',
  reinicio: 'Se está reiniciando: la cabina se abre y todo le hace el doble de daño. ¡Ahora!',
  circuito: 'Pasa por todos los aros antes de que se acabe el tiempo y vuelve al primero. A pie no llegas: mantén {dash} para ir montado.',
  lodo: 'Con el amuleto de lodo, el barro no te frena y tu dash deja charcos venenosos. Comparte pétalo con el de viento.',
  brasa: 'Golpea una rosa de brasa y prenderá las zarzas de alrededor. El fuego salta de una a otra: si has cortado una, espera a que rebrote.',
  zarza: 'Las zarzas pinchan al tocarlas. Se cortan a golpes, o arden enseguida con cualquier fuego.',
  rosal: 'Algunos rosales respiran. Cuando la liana brilla, apártate de lado o corta: un golpe a tiempo la parte en dos.',
  palido: 'El goblin pálido huye si te acercas. Acorrálalo contra una pared, o devuélvele la piedra con el escudo mágico.',
  bruja: 'Golpea la jaula tres veces, o alcanza a la bruja cuando brille en una pasada, y caerá al suelo. Sus bolas de fuego queman sus propias zarzas.',
  esgrimista: 'Esgrimista: {attack} corta muy rápido. Mantén {attack} y suelta: estocada hacia donde apuntas; a veces atraviesa a todos. {special}: en guardia un instante; si te golpean entonces, devuelve el golpe.',
  espino: 'La estocada del Esgrimista abre las cerraduras de espino. Hay una en cada tierra que ya conoces.',
  espinas: 'Con el amuleto de espinas, el escudo mágico ({focus} + {magic}) devuelve los golpes y hace brotar zarzas a tus pies.',
  polilla: 'Las polillas se encogen y brillan antes de lanzarse: un tajo en ese momento las detiene.',
  semilla: 'La semilla de luz se va apagando. Pasa junto a las flores de luna para alimentarla y evita los golpes hasta llegar a su farol.',
  corro: 'Las hadas del corro corren más que tú. Mantén {dash} sin soltar la dirección para ir montado, y recorta por dentro de la vuelta.',
  duelo: 'El Esgrimista desvía los golpes de frente y responde. Páralo cuando brille su hoja, o castígalo después de un fondo.',
  relevo: 'Pulsa {swap} para dar el relevo, o {char1}, {char2} y {char3} para elegir. Cada uno tiene su propia vida.',
  maga: 'Maga: {attack} lanza chispas. En el aire, {focus} + {attack} es viento para rebotar. {special} llama a dos hadas. Mantén {jump} tras el doble salto para planear.',
  artificiero: 'Artificiero: {special} lanza el gancho a anillas, muros y enemigos. En el balanceo, {jump} te suelta con impulso. Mantén {attack} y suelta: bomba.',
  viento: 'Con el amuleto de viento, todos planean: mantén {jump} después del doble salto.',
  fuego: 'Con el amuleto de fuego, {boom} lanza tres bolas. Queman las telarañas gruesas.',
  tierra: 'Con el amuleto de tierra, cae desde muy alto para crear una onda: rompe el suelo agrietado. Un salto alto cargado ({focus} + {jump}) basta.',
  lagarto: 'Al lagarto de fuego se le hincha la garganta antes de escupir: apártate de lado, o golpéalo en ese instante y se atragantará. Panza arriba recibe más daño.',
  golem: 'El gólem de lava estalla dos segundos después de caer: aléjate, o empújalo contra los demás. La magia de agua lo vuelve piedra y se desmorona sin ruido.',
  lagartazo: 'Hecho una bola, el Gran Lagarto casi no nota los golpes. Hazle rodar contra las paredes: acaba mareado. Un escudo a tiempo también lo frena.',
  boca: 'Cuando el Gran Lagarto coge aire, abre la boca. Magia cargada de agua, ahí dentro: mantén {magic} y suelta.',
  apagado: '¡Apagado! Mientras esté gris no puede escupir fuego y todo le duele más.',
  magma: 'Amuleto de magma: camina sobre la lava y cuajará bajo tus pies. No te pares: el basalto dura poco. Comparte pétalo con el de tierra.',
  basalto: 'La lava se enfría donde pisas. Sigue andando: cada losa aguanta un par de segundos.',
  respiradero: 'Cuando un respiradero borbotea, está a punto de soplar. Súbete para salir volando, o lleva hasta él a los enemigos.',
  lobodragon: 'Lobo-Dragón: {attack} da zarpazos y cada uno calienta sus garras; al rojo vivo entra en Furia ígnea. Mantén {attack} y suelta: lanzallamas. {special}: se abalanza y se agarra al lomo; cuanto más lo mantienes, más lejos llega.',
  furia: '¡Furia ígnea! Durante unos segundos corre más, sus garras queman y el lanzallamas llega más lejos.',
  trepar: 'El Lobo-Dragón trepa por las paredes arañadas: empuja hacia ella para subir y pulsa {jump} para soltarte. Hay una en cada tierra que ya conoces.',
  vagoneta: 'La vagoneta corre sola. {jump} salta los tramos sin vía y {attack} golpea los faroles al pasar.',
  armadillo: 'Hecho una bola, el armadillo casi no nota los golpes… pero un golpe lo manda rodando adonde apuntes. Lánzalo contra los demás o contra un peñasco.',
  bolo: '¡Así! Un armadillo lanzado tumba a quien pille y parte los peñascos redondos. Luego se queda mareado.',
  troll: 'El troll se cura si pasa tres segundos sin recibir golpes: no lo sueltes. El barrido se puede parar cuando brilla; el garrotazo al suelo, se salta.',
  aguila: 'El águila chilla antes de lanzarse en picado por donde estás. Apártate, o golpéala al pasar: cae al suelo y ahí sí se la alcanza.',
  escorpion: 'La sombra roja del aguijón te sigue y se queda quieta al final: muévete entonces. Si lo clava en la arena, se le atasca.',
  aguijon: '¡Atascado! Mientras tira del aguijón, todo le duele la mitad más.',
  desenterrar: 'Lo has sacado de la arena. La explosión ({boom}), las bombas y las ondas llegan hasta ahí abajo.',
  arena: 'Con el amuleto de arena, {boom} levanta un remolino que gira contigo, atraviesa corazas y barre las dunas que tapan un paso. Comparte pétalo con el de fuego.',
  pirata: 'Los piratas ahogados avisan antes del sablazo: páralos cuando brille el sable. Y si puedes, échalos por la borda: el mar se los queda.',
  sunny: 'Sunny: {special} cambia entre la espada pirata y la carabina. Mantén {attack} y suelta: doble tajo en aspa, o el cañón de mano. Con {focus} al soltarlo, el cañón la lanza por los aires.',
  carabina: 'Carabina: {attack} dispara al apuntado. {focus} + {attack} en el aire dispara hacia abajo y la levanta. Mantén {attack} para el cañón.',
  canon: 'El retroceso del cañón empuja hacia atrás. Suéltalo con {focus} pulsado y disparará al suelo: un salto enorme.',
  borda: '¡Al agua! Los ahogados no saben nadar. Un empujón junto al borde los quita de en medio al momento.',
  esquivan: 'Los enemigos aprenden: algunos se apartan de tu primer golpe y te rodean. Amaga, corta el paso o espera a que ataquen ellos.',
  ahogados: 'Estos viven aquí abajo: saltan más lejos y ven a quien bucea. {attack} lanza burbujas; {dash} te aparta en cualquier dirección.',
  canonero: 'El cañonero tarda en girar el cañón. Rodéalo: de frente lo tapa el hierro, y por detrás le duele casi el doble.',
  canonero2: '¡Por la espalda! Ahí no hay cañón que lo tape.',
  pirana: 'Un corro de burbujas avisa: ahí va a saltar una piraña. Apártate de la línea y caerá aleteando.',
  tiburon: 'Bajo el agua no se le alcanza, pero se le ve: mira adónde nada. Cuando suba al muelle, a por él.',
  noray: '¡Contra el noray! Cuando vaya a embestir, colócate con un noray detrás… y quítate en el último momento.',
  bocado: 'En el agua manda Muerdemuelles. Sal cuanto antes: {jump}.',
  mareas: 'Amuleto de las mareas: el agua te sostiene. Anda, corre y monta por el mar. Para bucear, ponte sobre agua honda y pulsa {focus} + {jump}.',
  mareas2: 'Estás de pie sobre el mar. Mantén {dash} para montar por encima de las olas, o {focus} + {jump} para sumergirte.',
  bucear2: 'Bajo el agua: {jump} sube, {focus} baja y {dash} da una brazada en cualquier dirección. {attack} lanza burbujas que buscan a los enemigos. No te falta el aire.',
  regata: 'Pasa por todas las boyas antes de que se acabe el tiempo y vuelve a la primera. Montado y por encima del mar.',
  crias: 'Acércate despacio a una cría de lagarto y pulsa {item} para que se suba a tu mochila.',
  yunque: 'Las monedas de plata mejoran a cada compañero en el yunque de Dura.',
  hablar: 'Acércate a alguien y pulsa {item} para hablar. Las mesas sirven para descansar y guardar.',
  mapa: 'Pulsa {menu} para ver el mapa. Desde él puedes viajar a cualquier mesa en la que te hayas sentado.',
  bosque: 'En combate el enfoque apunta solo. Toca {focus} para fijar a un enemigo concreto. Los arbustos con bayas amarillas están vivos.',
  arana: 'Las telarañas te frenan: corta con {attack} para soltarte. La explosión ({boom}) espanta a las arañas.',
  hada: 'El hada blanca te roba maná. Cae de un solo golpe, si la alcanzas.',
  seta: 'Las setas doradas te lanzan por los aires. Al caer puedes volver a saltar.',
  luz: 'Una luz perdida. Síguela: quiere enseñarte algo.',
  agua: 'Amuleto de agua: mantén {magic} y suelta. La magia cargada hace mucho más daño y rompe la guardia de los treants.',
};
