# RE·IMAGE 3D

Versión 3D de mundo abierto de *Metroidvania RE·IMAGE: El Ojo de la Calamidad*. Three.js para dibujar, Rapier para la física y TypeScript.

**Estado: fase 5 empezada; diez tierras y dos mazmorras.** El mundo ya es un continente de regiones unidas sin cortes ni cargas. Desde el Bosque mágico, hacia el este, se llega al **Claro de las hadas**: una noche que no termina, con un pueblo de setas, un árbol gigante que se escala, un lago lleno de estrellas y tres faroles que se han quedado sin luz. Más allá empieza el **Pantano**: una ciénaga donde nunca deja de llover, con pasarelas de tablas, un mangle gigante, un coro de ranas y goblins que cocinan lo que no deben. Al otro lado del portón escampa: el **Asentamiento slime** es un pueblo de gelatina con un matraz del tamaño de una torre, burbujas que suben, un circuito amarillo para correr montado y el taller del **Mecha Goblin**, el primer jefe que aprende de cómo peleas. Al norte del Claro, tras el sendero de las zarzas, sube el **Bosque espinoso**: terrazas de rosales, tallos por los que se camina, una rosa del tamaño de una plaza y, arriba del todo, la guarida de la **bruja**. Quien la vence abre el **Pueblo de las Rosas**. Al oeste de Brisaclara, tras una pared que solo cede a las bombas, está la **Fragua enana**: un pueblo de yunques fríos al pie de un **volcán** hueco, con dos galerías sobre un lago de lava, una vagoneta que le da media vuelta y el **Gran Lagarto de fuego** dormido encima de la vena. Al caer, el Lagarto parte la montaña por el sur y deja una grieta que huele a sal: al otro lado empieza el **Páramo rocoso**, que fue un mar. Hay un cañón con puente de cuerda y águilas, una meseta de trolls, un mar de dunas con un barco varado y el esqueleto de una ballena, el **Escorpión gigante** bajo la arena y, tras una muralla de roca, la costa. Siguiendo el mar, el Arco de Salitre lleva a **Puerto Salitre**: un pueblo blanco que los piratas ahogados no dejan dormir, con faro, astillero, salinas y un fondo marino que se bucea. Anclado en su bahía espera el **Barco pirata**, un galeón de 66 metros que se recorre de la bodega a las cofas. Hacia el norte de Brisaclara está el **Valle del castillo**: la aldea vacía de Valdecuervo, sus catacumbas, un acueducto, un barranco y una fortaleza orca. En su colina, el **Castillo del vampiro**: todos sus relojes marcan las cinco y dentro nada se mueve, ni el vino que se estaba cayendo. Se entra andando, sin cargas. Más al norte, por la verja que abre el Conde, la **Avenida de los Carteles** cruza una feria parada hasta el **Gran Teatro de Marionetas**, donde una función lleva cien años sin terminar. El Alquimista, la Slime Rosa, el Slime Metálico, el Esgrimista, el Lobo-Dragón, Sunny, el Relojero y el Titiritero se unen por el camino, y en las mesas eliges qué tres viajan. El campo de pruebas gris de la fase 1 sigue en la portada. El plan completo está en [`docs/PLAN-3D.md`](docs/PLAN-3D.md).

## Ejecutar

Hace falta Node 22.18 o posterior y pnpm (nunca npm).

```bash
pnpm install
```

```bash
pnpm dev
```

Abre http://localhost:5173. El resto de órdenes:

| Orden | Qué hace |
|---|---|
| `pnpm check` | Comprueba los tipos y pasa las pruebas |
| `pnpm build` | Genera el juego en `dist/` |
| `pnpm preview` | Sirve `dist/` para probarlo |

**Probar un bioma.** En la portada, este botón empieza en la entrada del Valle, del Claro, del Pantano, del Asentamiento, del Bosque espinoso, de la Fragua, del Páramo, del Puerto, del Barco pirata, del Castillo del vampiro o del Gran Teatro con todo lo anterior hecho. También en el Pantano con la Slime Rosa ya unida, en el Asentamiento con el Slime Metálico, en el Bosque con el Esgrimista, en la Fragua con el Lobo-Dragón, en el Castillo con el Relojero, en el Teatro con el Titiritero o directamente ante el Títere Gigante, y en el Puerto con el amuleto de las mareas. Cada prueba se guarda aparte: tu partida no cambia.

Con `pnpm dev` en marcha, http://localhost:5173/tools/visor.html abre un visor de modelos para desarrollo.

## Controles

Hay dos esquemas de teclado y se cambia de uno a otro en *Controles*. El de por defecto es el **3D**, parecido al de Genshin Impact. El **clásico** es el original del juego, todo en el teclado.

| Acción | 3D (WASD y ratón) | Clásico | Mando |
|---|---|---|---|
| Moverse | W A S D | Flechas | Stick izquierdo o cruceta |
| Cámara · acercar | Ratón · rueda | Q y W (va sola) | Stick derecho |
| Atacar (mantener: cargado) | Clic izquierdo | C | X |
| Dash y sprint | Mayús o clic derecho | D | B |
| Saltar | Espacio | X | A |
| Habilidad: escudo, hadas o gancho | E | F | RT |
| Explosión | Q | A + F | LT + RT |
| Magia a distancia | R | V | RB |
| Hablar, abrir, sentarse, poción | F o Z | Z | Y |
| Elegir personaje | 1, 2 y 3 | 1, 2 y 3 | — |
| Relevo al siguiente | X | S | LB |
| Enfoque | V o clic de la rueda | A | LT |
| Brújula Destinofortuna | T | E | R3 |
| Mapa · misiones · amuletos | M · J · C | Intro · J · K | View |
| Pausa · ajustes · cursor | Esc · Tab · Alt | Esc · Tab | Menu |

**Modo apuntado.** Se activa cuando atacas, usas magia o la habilidad con un enemigo cerca, o si pasas más de cuatro segundos junto al mismo. Entonces el juego apunta al que más importa, lo rodea un aura de un color que contrasta con el lugar y la cámara se abre. Se apaga solo a los cinco segundos sin pelear y nunca salta mientras vas montado. Se puede desactivar en *Controles* y ajustar en el panel (Tab).

**Gancho.** Un toque de la habilidad lo lanza a lo que convenga. **Mantenida**, apuntas a mano sobre el hombro y sale al soltar; atacar lo cancela. Lo que captura sale despedido contra el enemigo u obstáculo más cercano y, si no hay nada, contra el suelo.

**Monturas.** Esprinta y pulsa dash otra vez. Duran mientras mantengas la dirección, se puede saltar con ellas y esquivan solas troncos, postes y agua honda.

**Tecla de enfoque.** Un toque fija a ese enemigo; con uno fijado, un tirón del ratón pasa al siguiente. Mantenida, cambia lo que hacen otras teclas: golpe alto o hacia abajo (atacar), escudo mágico (magia) y salto alto (saltar). En el esquema 3D, atacar en el aire con un enemigo debajo cae en picado sin pulsar nada más.

**Cámara.** En combate se aleja y sube para enseñar a los que te rodean, y una flecha roja avisa si te atacan desde fuera de la imagen. Con el Artificiero, al acercarte a una anilla la busca y la encuadra.

**Táctil.** Palanca a la izquierda y botones a la derecha. Un dedo en cualquier otro sitio gira la cámara y dos la acercan o la alejan.

Todo se puede reasignar, también los botones del ratón. La lista de técnicas de cada personaje está en el menú.

## El equipo

| | Espadachín | Maga | Artificiero | Alquimista | Slime Rosa | Slime Metálico | Esgrimista | Lobo-Dragón | Sunny | Relojero | Titiritero |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Vida | 100 | 85 | 110 | 90 | 95 | 105 | 85 | 105 | 95 | 85 | 95 |
| Ataque | Espada, tres golpes | Chispas a distancia | Cadena larga | Frascos en arco; alguno encanta al enemigo | Brocha: tres golpes que salpican | Puño que se estira cuatro metros, martillo y cuchillas | Ropera: tres cortes, los más rápidos | Garras: tres zarpazos. Cada golpe las calienta; al rojo vivo, seis segundos de furia | Espada pirata (tajo, revés y estocada) o carabina a distancia | Llave de dar cuerda, tres golpes. Cada uno se repite solo un instante después | Hilos de seda a media distancia. Cada golpe ata uno, hasta tres por enemigo: lo frenan y le beben la vida |
| Ataque cargado | Media luna | Mariposas que persiguen | Bomba rebotadora | Charco de ácido que frena | Baldazo arcoíris sobre el enemigo apuntado | Esfera Tesla que suelta rayos (recarga de 6 s) | Estocada hacia donde apuntas; una de cada cuatro es crítica y atraviesa a todos | Lanzallamas: quema en cono, deshace proyectiles y prende telarañas | Doble tajo en aspa, o un cañón de mano que también la lanza por los aires | Burbuja de tiempo: dentro, enemigos y disparos van a cámara lenta y los mecanismos se paran | Telar: una tela en el suelo que pega y va atando |
| Ataque hacia abajo | Golpe abajo que rebota | Viento bajo los pies | Bomba que impulsa | Frasco que impulsa (en el suelo, nube que aparta) | Brochazo abajo que rebota | Bola de metal que rebota y descarga | Punta abajo que rebota | Doble zarpazo que rebota, también en la lava | Sablazo que rebota, o disparo que la levanta | Llave abajo que rebota | Un hilo que se ancla en lo que haya debajo y tira de él hacia arriba |
| Habilidad | Escudo que se lanza | Dos hadas: una cura, otra ataca | Gancho a anillas, muros y enemigos | Piel de piedra (mitad de daño) o, si mantienes, piel etérea (los golpes te atraviesan) | Onda de pintura: mantén y suelta en rojo (explota), verde (envenena) o azul (hiela) | Impulso que atraviesa enemigos; si cruza su esfera, los rayos salen de él | Guardia de medio segundo: devuelve el golpe o el proyectil a quien lo mandó | Zarpada: se abalanza, se agarra al lomo y sale de una voltereta | Cambia de arma | Deja una marca; al pulsar otra vez vuelve a ella y, en el viaje, nada le toca | Tirón: arrastra a todos los atados. Si la mantienes, corte: rompe los hilos con daño por cada uno |
| Montura (dash a toda velocidad) | Patineta de escudo: choca y lanza | Levitación: cruza el agua, aparta y puede atacar | Cohete: el más rápido; explota al chocar | Ola de poción: deja vapores | Patinaje: deja bolas de slime que se pegan | Surf de metal: atraviesa y electrocuta | La escoba de la bruja: vuela sobre el agua con la ropera de lanza | Carrera a cuatro patas: arrolla y deja huellas de fuego | Surf sobre una ola, también en el mar | Engranaje gigante: arrolla y deja una estela que frena | Hilos tendidos: mientras corre, deja seda que corta y ata a quien la cruza |

Cada uno tiene su vida y se recupera despacio mientras descansa. Si uno cae, entra el siguiente; solo se pierde si caen los tres.

Viajan tres. Cuando se une alguien más, siéntate en una mesa y pulsa la tecla de habilidad (`E` en el esquema por defecto) para cambiar el equipo. `1`, `2` y `3` llaman a quien esté en cada puesto.

## Qué se puede hacer

- **Historia:** los amigos de la taberna, «El que recuerda» (despertar tres raíces de luz y conseguir el amuleto de agua) y el encargo del alquimista. Con el equipo completo: «La brisa dormida», «La cantera muda», «Lo que teje la oscuridad» y «Suelo hueco». En el Valle: «El paso del norte», «Lo que falta en el caldero», «La campana de Valdecuervo» y «Los que no descansan». En el Claro: «La senda del claro», «La luz que se apaga», «Tres que no quieren volver» y «Un asalto amistoso». En el Pantano: «El puente que se tragó el barro», «Seis pedazos», «La barquera sin pértiga», «El coro de la ciénaga» y «Una voz detrás del portón». En el Asentamiento: «Seis pedazos, a propósito», «Tres bobinas», «La pila que cuenta chistes», «El libro que se bebieron» y «El circuito de Gelatinito». En el Bosque espinoso: «Zarzas con oídos», «Tres corazones de zarza», «La bruja del bosque espinoso», «El Pueblo de las Rosas» y «El jardín vacío». En la Fragua: «El camino de la fragua», «La montaña no contesta», «Las botas del abuelo», «Gordo como un barril», «El fuego vuelve a casa», «Cuatro que no son malas» e «Inspección de faroles». En el Páramo: «La grieta que huele a sal», «Una rueda de menos», «La duna que ronca», «Donde se fue el mar», «Esta tierra fue un mar» y «Diez huesos».
- **La Calamidad:** el Ojo que nunca parpadea está siempre en el cielo, al este, como un velo detrás de las nubes. Se hace más presente según avanzas, y al cerrar un bioma se muestra entera y os mira. En el Claro no la verás: la luz de las hadas la ciega.
- **Poseídos:** cuantas más salas de desafío vences, más criaturas alcanza su mirada. Llevan un ojo en rombo sobre la cabeza, aguantan más, lanzan esquirlas y sueltan el doble de monedas. A los slimes no les afecta.
- **Mejorar para llegar más lejos:** la bomba abre la cantera, el fuego quema la telaraña del nido, la tierra rompe el suelo agrietado y el viento permite planear. El ácido disuelve rejas oxidadas (hay una esperando en Brisaclara) y la piel etérea cruza velos de ánimas. La Slime Rosa cabe por las rendijas (hay una en cada bioma) y su onda azul deja placas de hielo sobre el agua. El Slime Metálico abre las puertas galvánicas (también una por tierra) y se pega a las paredes para saltar de una a otra. La punta del Esgrimista abre las cerraduras de espino. El Lobo-Dragón trepa por las paredes arañadas (un farallón con cofre en cada tierra) y planea con sus alas.
- **Semillas de luz:** cógelas y llévalas a su farol antes de que se apaguen. Las flores de luna del camino las alimentan; los golpes las gastan, y las polillas te ven desde lejos mientras llevas una.
- **Corro de hadas:** tres hadas dan vueltas por el Claro y solo se rinden si las alcanzas. A pie es difícil: para eso están las monturas.
- **Pedazos de slime:** seis manchas rosas que tiemblan cuando te acercas. Llévalas al estanque del Abuelo Mangle.
- **Coro de ranas:** cuatro ranas cantan una melodía cada vez más larga y hay que repetirla tocándolas en orden.
- **Barro:** frena a quien va a pie. Las monturas lo cruzan, y el amuleto de lodo lo anula y además deja charcos venenosos al hacer dash.
- **Burbujas, flanes y gelatina amarilla:** métete en una burbuja y te sube; los flanes rebotan en toda su cara; la gelatina amarilla acelera, y mucho más si vas montado. El circuito da una vuelta entera al Asentamiento contra el reloj.
- **Bobinas:** queman mientras chisporrotean. Espera a que se callen y golpéalas; con las tres rotas cae la valla del taller.
- **Mecha Goblin:** cada cierto rato analiza qué usas más (magia, golpes de cerca o ataques de lejos) y se protege de eso. La barra dice qué lleva puesto. Al reiniciarse queda abierto y recibe el doble. Con media vida combina dos defensas.
- **Rosas de brasa:** humean. Un golpe prende las zarzas que tengan cerca, y el fuego corre de una a otra hasta el corazón. Si cortas la hilera, la mecha se rompe; rebrota al rato.
- **La bruja:** vuela alto, pero la jaula cuelga bajo. Tres golpes a la jaula, o pararla cuando brilla en una pasada, y cae. En el suelo recibe la mitad más de daño.
- **Lava:** quema y te devuelve al último sitio firme. Con el **amuleto de magma** se cuaja bajo tus pies: cada pisada deja una losa de basalto que aguanta un momento. También enfría los tapones de magma.
- **Vagoneta:** da media vuelta al cráter por encima de la lava. Salta los tres tramos sin vía y golpea los cinco faroles en un mismo viaje.
- **Crías de lagarto:** cuatro, escondidas por la Fragua y el volcán. No se cazan: se les tiende la mano.
- **Armadillo de bolos:** hecho una bola casi no nota los golpes, pero un golpe lo manda rodando adonde apuntas. Lanzado así tumba enemigos y parte los **peñascos redondos**, que ninguna bomba abre.
- **Bolera de Grum:** un troll vegetariano, un armadillo que se presta y diez huesos. Un golpe a Canto lo echa a rodar; de frente caen ocho y con un poco de efecto, los diez. Hay dos tiradas.
- **Caracolas fósiles:** cinco. Cada una guarda un trozo de lo que vio el mar antes de irse.
- **Amuleto de arena:** la explosión levanta un remolino que gira contigo, atraviesa corazas y barre las dunas que tapan un paso. Comparte pétalo con el de fuego.
- **Portón de huesos:** se abre desde el Páramo y une las dos tierras por fuera, sin bajarse de la montura.
- **Gran Lagarto de fuego:** hecho una rueda, las placas lo paran casi todo. Haz que se estrelle contra las paredes hasta que se maree. Cuando coge aire para la llamarada, una magia de agua en la boca lo apaga.
- **Recuerdos de Lino:** cuatro cosas de un niño, repartidas por el bosque. Hay una lápida que las espera.
- **Salas de desafío:** la Forja fría, el Nido de la Tejedora, el Cuartel orco, la Crisálida, La Olla, La Trituradora, el Claro de las zarzas, el Osario del volcán, la Forja abandonada y el Cambio de guardia, en las almenas del castillo, y la Sala de ensayo del teatro, se cierran y mandan tres oleadas. El duelo con el Esgrimista solo empieza si lo aceptas, y perderlo no te tumba.
- **Yunque de Dura:** sube a cada personaje a ★★ y ★★★ con monedas o con una gema estelar. La **fuente de luz** del Claro hace lo mismo para la Maga y el Alquimista, el **matraz** del Asentamiento, para los dos slimes, y el **rosal templador**, para el Esgrimista. El **yunque de Brok**, cuando vuelve a arder la fragua, sirve para todos.
- **Brújula Destinofortuna:** te la da la abuela Nela tras hablar con tus amigos. Señala el tesoro más a mano, avisa de lo que falta para cogerlo y late más deprisa al acercarte. En *Amuletos y objetos* eliges qué busca: corazones, maná, cofres o gemas.
- **Explorar:** 206 cofres, 104 fragmentos de corazón, 73 de maná, 21 gemas y 11 partituras. Hay campamentos, campanas, luces que seguir, setas saltarinas y corrientes de aire. Las copas del Gran Árbol y la corona del Árbol del Rocío se escalan.
- **Enemigos del bosque:** el treant se camufla de arbusto y sus bayas se devuelven de un tajo; la araña enreda; el hada roba maná.
- **Enemigos del Valle:** el orco avisa con el hacha y se le puede parar a tiempo; de lejos lanza rocas. El Caudillo salta y levanta una onda que se esquiva saltando. El hada negra bebe maná mucho más deprisa. En esta tierra todos son más fieros: te ven de más lejos, se avisan entre ellos, corren más y pueden atacar tres a la vez; los patrulleros cargan, los orcos encadenan dos hachazos y los tiradores disparan en ráfaga.
- **Proyectiles enemigos:** vuelan un 40 % más rápido en todo el mundo. Esa velocidad y la fiereza del Valle se ajustan en el menú, en «Enemigos».
- **Enemigos del Claro:** la polilla se encoge y brilla antes de lanzarse; un tajo en ese momento la detiene. La Polilla lunar encadena picados y se posa a descansar: ahí es donde se le pega.
- **Enemigos del Pantano:** el goblin va en pandilla y su garrote brilla antes de caer. El slime verde se parte en dos y el grande, en más. El mosquito se te agarra y bebe vida: atacar o hacer dash lo suelta.
- **Enemigos del Asentamiento:** el Chatarrín marca dónde va a caer; si lo esquivas, queda panza arriba y recibe casi el doble. La mochila del goblin chispero estalla un segundo después de vencerlo: aléjate o mándalo contra los suyos.
- **Enemigos del Bosque espinoso:** la zarza corta el paso y pincha; se quita a golpes o con fuego. Hay rosales que respiran: lanzan una liana recta que se esquiva de lado o se corta de un tajo. El goblin pálido dispara de lejos y huye si te acercas.
- **Enemigos de la Fragua y el Volcán:** el lagarto se acerca a saltitos y escupe una llamarada; un tajo cuando se le hincha la garganta le hace tragársela, y a veces se atraganta él solo. El gólem de lava es lento, quema de cerca y estalla dos segundos después de caer, salvo que el agua lo vuelva piedra. La hiena de fuego ronda, se ríe y embiste en línea recta.
- **Enemigos del Páramo:** el armadillo rueda y rebota tres veces antes de marearse. El troll se cura si pasa tres segundos sin recibir golpes; su barrido se puede parar y su garrotazo al suelo se salta. El águila chilla y se lanza en picado por donde estás: un golpe a tiempo la tira al suelo. El **Escorpión gigante** encadena pinzas, clava el aguijón donde estabas (y se le atasca: ahí recibe la mitad más) y nada bajo la arena, donde solo le llegan explosiones, bombas y temblores, que lo sacan aturdido. A media vida escupe veneno.
- **Enemigos del Puerto:** el pirata ahogado da dos sablazos, que se pueden parar, y salta con el sable por delante; si cae al agua, el mar se lo queda. El cañonero tarda en girar y por detrás recibe mucho más. La piraña burbujea antes de saltar.
- **Pirata domatiburones:** bajo el agua se le ve pero no se le alcanza. Se le pega cuando sube al muelle, y más si Muerdemuelles embiste un noray: ponte delante y quítate. A quien se cae al agua, el tiburón lo devuelve de un bocado.
- **Enemigos del Castillo:** el murciélago pasa en arco y chilla desde abajo; se le golpea al pasar. El fantasma es niebla mientras lo miras y toma forma a tu espalda; si le sostienes la mirada se enfada, embiste y se queda mareado. El acero lo atraviesa, pero cada golpe te da maná para la magia. La armadura a veces para tu golpe y lo devuelve con una media luna.
- **Amuleto de las mareas:** andas, corres y cabalgas sobre el agua. Enfoque + saltar bucea; dentro, saltar sube, enfoque baja, dash da una brazada y atacar lanza burbujas. No hay aire que contar. En el móvil, sobre agua honda, el botón Enfoque pasa a decir Bucear. Hay siete cofres hundidos en las tierras anteriores: los delatan las burbujas.
- **Castillo del vampiro:** suena la campana de Elvira y sus puertas ceden. Hay siete relojes; dar cuerda a uno devuelve el tiempo a su ala. Mientras está parada, lo que cuelga en el aire (escalones, libros, arañas de luz, ruedas dentadas) se puede pisar; al ponerla en hora, la gran escalera se recompone y las lámparas y el montalibros vuelven a subir y bajar. Con seis en hora se abre el salón del trono. Al poner en hora el corredor, un montacargas une el salón con el piso del trono: sirve de atajo si caes en el duelo o desde lo alto de la torre.
- **El Conde:** no es malo, lo posee la Calamidad y mueve su armadura desde dentro. Cuando clava la espada, dos agujas de luz barren el suelo: se saltan. A media vida, cada golpe se repite un segundo después. Aguanta hasta que se le pare la cuerda: entonces el Ojo afloja, se oye su voz de verdad y recibe más daño. Al vencer queda libre y se queda a vivir en el castillo.
- **Gran Teatro de Marionetas:** el Conde te da su abono y Pizpireta, la taquillera, tus entradas. La obra tiene tres actos que se pelean sobre el escenario, cada uno con su decorado: árboles, un mar de tela y una luna que se pisan. Al terminar uno se abre otra parte del edificio (bastidores y camerinos, el sótano por el escotillón, los telares) y allí está la cuerda que baja el decorado siguiente. El público es de madera y no te quita ojo.
- **Enemigos del Teatro:** la marioneta avanza a tirones y se queda colgando después de atacar: ese es el momento. El actor sombra repite lo que haces medio segundo más tarde. La máscara esquiva cuatro de cada diez golpes, salvo mientras se ríe. Algunas cajas de regalo tienen muelle. También hay trampillas que crujen antes de abrirse, focos que tiemblan antes de caer y cuerdas que enredan.
- **El Títere Gigante:** el jefe del teatro. Baja colgando, sin vida, y despierta cuando te acercas. Es un duelo de paradas:
  - **Tú le paras a él.** Encadena zarpazos con las dos manos; cuando la garra brilla en dorado, atácale para pararla. A la tercera parada se le rompe la postura y recibe mucho más daño. Con la Maga, el Artificiero y el Alquimista vale acertarle a la garra encendida desde cerca. La cabeza que te lanza también se devuelve de un golpe.
  - **Él te para a ti.** Si lo aporreas, cruza las garras (brillo azul): quien le pegue de frente se lleva un contraataque, y los disparos vuelven. Rodéalo o rómpele la guardia con un golpe cargado.
  - **Lo que no se para:** el molinete (salta o aléjate), los hilos (si te atrapa, machaca atacar) y las caídas desde el telar, que pueden ser varias seguidas.
  - **Sin cabeza,** por debajo del 60 %, corre a cuatro patas y ataca más seguido. Si falla el salto, suele caer de bruces.
- **Capullos:** quien cae con tres hilos del Titiritero queda envuelto en seda ocho segundos. Se puede pisar, para disparos, dar de comer al Titiritero o reventar para atar a los demás. Sus hilos también descorren cerrojos por la rendija, las telarañas no lo enredan y planea sin amuleto.
- **Amuleto de los hilos:** tus golpes atan y, de vez en cuando, juntan a los enemigos. Al Titiritero le hace atar dos hilos por golpe.
- **Mecanismos desbocados:** engranajes que giran demasiado deprisa para pasar. Solo la burbuja del Relojero los detiene.
- **Regata:** ocho boyas por la bahía, montado y contrarreloj.
- **Mesas:** al sentarte recuperas vida y maná, se guarda la partida, se descubre el mapa y puedes viajar allí desde el menú. Se sienta el equipo entero: comen, beben y, si te quedas mirando, se levantan por turnos a actuar mientras los demás aplauden.
- **Descansar:** quédate quieto unos segundos lejos del peligro y cada personaje se entretiene a su manera. Hay dos animaciones por cabeza (afilar la espada, tocar la ocarina, leer, hacer malabares, pintar un cuadro, coser la camiseta…) y un baile si viajan los dos slimes. La cámara da la vuelta para verlo; se puede quitar en *Opciones*.

La partida se guarda sola al descansar, al terminar una escena y al recoger tesoros. Si el juego va lento, primero baja un poco la resolución y la recupera cuando puede; solo si no basta, baja la calidad (se puede desactivar en *Opciones*).

## Editor del mundo

Se abre desde la portada. Eliges una pieza a la izquierda (árboles, bloques, anillas, setas, cofres, carteles, enemigos…), tocas el suelo y la ajustas a la derecha. *Probar aquí* juega desde ese punto con tres personajes y sin tocar tu partida. Lo que pongas aparece también en la partida normal.

| Tecla | Acción |
|---|---|
| Flechas · Q y W · rueda | Mover, girar y acercar la cámara |
| R · RePág y AvPág | Girar y subir o bajar la pieza |
| Ctrl+D · Supr | Duplicar · borrar |
| Ctrl+Z · Ctrl+Y | Deshacer · rehacer |

Se guarda en este navegador. Con *Exportar* e *Importar* se comparte como texto.

## Panel de ajustes (Tab)

Cambia en vivo la velocidad, los saltos, la espada, la cámara y los enemigos mientras juegas. Trae dos puntos de partida: *3D recomendado* y *Cifras de RE·IMAGE*, que son las del 2D pasadas a metros. *Copiar valores* deja los números en el portapapeles.

## Versión 2D anterior

El laboratorio 2D que había aquí está completo en la rama `claude/great-noether-6u6e6f`.

## Android y Steam

[`platforms/android`](platforms/android/README.md) y [`platforms/steam`](platforms/steam/README.md) empaquetan `dist/`. Aún no se han probado con la versión 3D.
