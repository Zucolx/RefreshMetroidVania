# RE·IMAGE 3D — análisis y plan de cambios

Propuesta para redefinir **RefreshMetroidVania** como la versión 3D de mundo abierto de
*El Ojo de la Calamidad · Metroidvania RE·IMAGE* (rama `claude/admiring-bohr-vxby9h`).

> **Estado:** fases 0 a 3 construidas. Fase 4 en marcha, bioma a bioma: hechos el **Valle del castillo**, el **Claro de las hadas**, el **Pantano**, el **Asentamiento slime**, el **Bosque espinoso** con el Pueblo de las Rosas la **Fragua enana** con su **Volcán**, el **Páramo rocoso** y **Puerto Salitre**, que espera tu prueba. También el **Barco pirata**, con Sunny: con él terminan las tierras de la fase 4. Fase 5 empezada: hechos el **Castillo del vampiro**, con el Relojero, y el **Gran Teatro**, con el Titiritero.
> **Regla del proyecto:** `MetroidVania-RE-IMAGE` es solo lectura. Se consulta y se copia de ahí; nunca se escribe.

## 1. De dónde partimos

| | RE·IMAGE (referencia) | Refresh (este repositorio) |
|---|---|---|
| Qué es | Juego completo con historia y final | Laboratorio de mecánicas, sin historia |
| Personajes / jefes | 11 / 8 | 6 / 0 |
| Mundo | 21 zonas, 182 enemigos, 44 mesas, 3 pasos secretos | 6 niveles sueltos |
| Contenido | 9 amuletos, 25 pistas, tiendas, mejoras, 10 salas de desafío | 5 amuletos |
| Código | 42.280 líneas en `src/` | 11.452 líneas, mejor separadas del DOM |
| Pruebas | Validador de niveles | 382 pruebas (pasan todas) y validador |
| Plataformas | Web y HTML portable | Web, Android y Steam |

**Conclusión:** el contenido y las reglas salen de RE·IMAGE; la forma de organizar el código, las pruebas y
los envoltorios de Android y Steam salen de Refresh. El juego 2D actual de Refresh queda superado por
RE·IMAGE y no se porta.

## 2. Qué se aprovecha

| Parte de RE·IMAGE | Destino | Motivo |
|---|---|---|
| Música, voces, efectos de sonido | Casi tal cual | No dependen del dibujo; se añade posición 3D al sonido |
| Misiones, partida, conexiones, tiendas, mejoras, secretos | Casi tal cual | Son datos y reglas (se separan sus iconos dibujados) |
| Diálogos y escenas | Texto igual, puesta en escena nueva | `story/index.js` mezcla guion y dibujo |
| `config.js` (daños, tiempos, vida, costes) | Se conserva convertido a metros | Es el equilibrio ya afinado del juego |
| Personajes, enemigos y jefes | **Reescritura guiada** | La lógica vale, pero piensa en izquierda/derecha: `facing` aparece 688 veces |
| Física y mundo por casillas | **Nuevo** | No existe la profundidad |
| Niveles (3.736 líneas) | **Nuevo**, usándolos como guion | Dicen qué hay en cada zona, no su forma en 3D |
| Dibujo (unas 5.800 líneas con llamadas a canvas) | **Nuevo** | Canvas 2D → modelos, materiales y luces |
| Menús | Nuevos, con la misma estructura | Se aplican tus colores |

Lo reutilizable casi directo son unas 2.200 líneas de 42.280. **No es una conversión: es un juego nuevo
con el diseño, los números, la historia y el sonido ya resueltos.**

## 3. Tecnología

| Pieza | Elección | Por qué |
|---|---|---|
| Render | **Three.js** (r188) | Mantiene JavaScript, y con ello música, reglas, Android y Steam |
| Física | **Rapier 3D** | Cápsula con escalones y pendientes; funciona en Node, así que se puede probar sin pantalla (comprobado) |
| Empaquetado | **Vite** | Hace falta al dejar de ser un proyecto sin dependencias |
| Lenguaje | **TypeScript** en lo nuevo, JS en lo portado | Evita errores al pasar de 2 a 3 ejes |
| Paquetes | **pnpm**, nunca npm | Sin scripts de instalación por defecto y con edad mínima de versión |

Alternativa descartada: **Godot 4**. Tiene mejor editor de mundos, pero obliga a reescribir también lo que
sí se puede reutilizar, y su versión web pesa más.

Todo el repositorio usa ya pnpm, incluidas las guías de Android y Steam.

## 4. El mundo abierto

**Exterior continuo y mazmorras aparte.** Se camina por todo el continente sin pantallas de carga; los
interiores se cargan al cruzar su puerta. Así se conserva la exploración abierta y también los espacios
cerrados que hacen que sea un metroidvania.

```
                La Grieta (en el cielo)
                           ┆
                           ┆                         Bosque espinoso ── Pueblo de las Rosas
                           ┆                                │
  Fragua enana ────── BRISACLARA ── Bosque mágico ── Claro de hadas ── Pantano ── Asent. slime
        │                  │                                              ┊
    [Volcán] ┄┄┄┄┄┄┄┄┄┄┄ Valle ── [Castillo] ── [Gran Teatro] ┄┄┄┄┄┄┄┄┄┄┄┄┘
        │
  Páramo rocoso
        │
  Puerto Salitre ── mar ── Barco pirata

[ ] interior    ┄ ┊ paso secreto (el tercero une Bosque mágico y Pantano)
```

- **12 exteriores:** Brisaclara, Bosque mágico, Claro de las hadas, Pantano, Asentamiento slime, Bosque
  espinoso, Pueblo de las Rosas, Valle, Fragua, Páramo, Puerto Salitre y Barco pirata.
- **9 interiores:** Volcán, Cámara del magma, Castillo, Teatro, Sótano del teatro, Guarida de la bruja,
  Campo de prácticas, La Grieta y El Ojo.
- **Tamaño:** unos 1,2 × 1,2 km. Con la escala 24 px = 1 m se corre a 10 m/s, así que cruzarlo lleva unos
  2 minutos. Mejor denso que enorme: las zonas actuales más anchas equivalen a unos 250–300 m.
- **El Ojo se ve desde todas partes** y se abre más con cada jefe vencido. Es la brújula del juego.
- **Orden libre:** se puede ir a cualquier bioma desde el principio. Las habilidades abren atajos, secretos
  y mazmorras; no levantan muros invisibles en el campo.
- Carga por sectores de 64 m, con niveles de detalle para lo lejano.

### Diseño de niveles: inspiración en Genshin Impact

Se toman sus **principios** de exploración, no sus mapas, personajes ni arte.

| Principio | Cómo se aplica aquí |
|---|---|
| Siempre se ve un destino | Cada bioma tiene un hito visible de lejos: castillo, volcán, árbol del claro, faro, mástiles del barco; y el Ojo encima de todo |
| El relieve esconde y descubre | Colinas y crestas tapan el siguiente lugar hasta que las coronas; el camino directo siempre cruza algo interesante |
| Subir y luego planear | Las alturas premian con vistas y con un vuelo hasta el próximo destino |
| Puntos de descanso que revelan el mapa | Las **mesas**: al sentarte se descubre su sector y sirven de viaje rápido |
| Pequeños retos por el campo | Campamentos, cofres, corrientes de aire, mecanismos y acertijos cortos que se resuelven en el sitio |
| Guías sutiles | Hadas, luciérnagas o el loro de Sunny llevan hacia un secreto, sin marcadores en pantalla |
| Dominios | Las 10 **salas de desafío** ya existentes, con puerta propia en el mundo |
| Elementos que reaccionan | Se amplía lo que ya hay: el agua apaga el fuego, la pintura conduce la electricidad, el fuego quema zarzas |
| Cada región con identidad | Paleta, música, relieve, enemigos y pueblo propios (ya vienen de RE·IMAGE) |

Dos diferencias a propósito, para que siga siendo un metroidvania:

- **No se escala todo.** Solo superficies marcadas (hiedra, redes, roca agrietada). Si se pudiera trepar
  cualquier pared, las puertas de habilidad no servirían.
- **El planeo se gana.** La Maga y Sunny lo tienen de serie; el amuleto de viento se lo da al resto, y
  desde ese momento el mapa entero cambia. Es un uso nuevo del amuleto.

No se incluyen gacha, energía diaria ni tareas repetitivas.

### Las puertas de habilidad en 3D

| Habilidad | En 2D | En 3D |
|---|---|---|
| Fuego | Quema zarzas y telarañas | Igual; abre claros y cuevas selladas |
| Tierra | Rompe suelo agrietado al caer | Igual; abre cavernas bajo el campo |
| Viento | Corrientes que elevan | Columnas de aire para alcanzar mesetas, y planeo para todo el equipo |
| Hilos / gancho | Anclajes para balancearse | Balanceo en 3D entre árboles, mástiles y torres |
| Mareas | Andar sobre el agua y bucear | El mar y los lagos pasan a ser terreno |
| Slimes | Rendijas de una casilla | Tuberías, rejas y grietas |
| Relojero | Detiene mecanismos | Igual, en castillo y teatro |

## 5. Controles

Tus teclas: flechas, **X** saltar, **C** atacar, **D** dash, **Z** objeto y **V F S A** para el resto.
Esto condiciona dos cosas del diseño:

1. **Las dos manos están ocupadas, así que no hay ratón para la cámara.** La cámara tiene que ser
   automática: sigue por detrás, esquiva paredes, encuadra al enemigo fijado y tiene planos propios en jefes
   e interiores. El ratón y el stick derecho la mueven, pero son opcionales.
2. **↑ y ↓ ahora sirven para moverse en profundidad.** Los combos «↑ + ataque», «↓ + magia» o «↑ para
   hablar» dejan de ser posibles. Los sustituye **A mantenida**.

| Tecla | Sola | Con A mantenida |
|---|---|---|
| Flechas | Mover (respecto a la cámara) | Apuntar |
| X | Saltar / doble salto | Salto alto cargado; sobre el agua, bucear |
| C | Combo; mantener = cargado | Golpe hacia arriba; en el aire, golpe hacia abajo |
| D | Dash; mantener = sprint | — |
| Z | Hablar, abrir, sentarse; si no hay nada cerca, usar objeto | Cambiar de objeto (poción, hogar) |
| V | Magia; mantener = cargada | Escudo |
| F | Especial | Explosión mágica |
| S | Personaje siguiente | Personaje anterior |
| A (toque) | Fijar enemigo; sin enemigos, centrar cámara | — |
| Intro / Esc | Menú de juego / pausa | |

Todo seguirá siendo reasignable, con mando y táctil.

## 6. Combate y personajes

- Las cajas de golpe pasan a ser arcos, esferas y cápsulas. Las estelas marcan el alcance real, como ahora.
- Los apuntados en 8 direcciones van al enemigo fijado o hacia donde miras, con ayuda suave.
- Los enemigos que rodean necesitan **turnos de ataque**: en 2D solo venían por dos lados.
- Se conservan el equipo de 3, el relevo, las entradas heroicas, el parry, los amuletos y las estrellas.
- **Los 8 jefes se rediseñan uno a uno.** Los más delicados son el Domatiburones (pelea sobre un muelle) y
  La Calamidad (un ojo plano visto de frente): se plantean como arenas circulares.

## 7. Aspecto

**Toon con contorno, generado por código**, sin modelos externos: sombra en dos tonos con borde nítido, luz
de contorno y colores limpios. Los escenarios son de pocos polígonos; los personajes llevan una malla
continua que se dobla con su esqueleto, no piezas rígidas sueltas.

### Esqueletos de personajes: inspiración en Genshin Impact

Se toma el **método**: cuerpos estilizados de proporción anime, pocas familias de esqueleto con animaciones
compartidas y mucha personalidad en la pose y la ropa. Los modelos, la ropa y las animaciones son propios:
nada se extrae ni se copia del juego.

Un **esqueleto humanoide común** de unos 30 huesos (cadera, columna, cuello, cabeza, hombros, brazos,
manos simplificadas, piernas y pies), con nombres estándar para poder cargar más adelante modelos GLB. Sobre
él, cinco familias, deducidas de las proporciones que ya tienen en RE·IMAGE:

| Familia | Personajes | Rasgo |
|---|---|---|
| Media | Espadachín, Maga, Alquimista, Sunny | Proporción base |
| Alta y fina | Titiritero, Relojero, Esgrimista | Piernas largas o torso estrecho |
| Robusta | Artificiero | Torso y piernas más anchos |
| Fiera | Lobo-Dragón | Humanoide encorvado con cola, orejas, mandíbula y garras |
| Slime | Slime Rosa, Slime Metálico | Humanoide blando: se estira, se aplasta y se cuela por rendijas |

- **Capas de animación:** base común (correr, saltar, caer, planear, trepar, nadar) + estilo propio de cada
  uno + ataques de la parte superior + reacciones. Así se ataca corriendo sin duplicar animaciones.
- **Se conserva cómo se mueve cada uno.** RE·IMAGE ya define zancada, rebote, inclinación y balanceo de
  brazos por personaje; esos valores pasan a dar carácter a la animación en 3D.
- **IK** en pies (pendientes y escalones), manos (arma, hiedra, gancho) y mirada (hacia el enemigo o vecino).
- **Movimiento secundario:** huesos con muelle para melena, coleta, lazo, pañuelo, faldones y cola.
- **Puntos de enganche** en manos, espalda y cintura: el arma se guarda al explorar y aparece al pelear.
- **Vecinos y enemigos humanoides** (piratas, orcos, goblins, marionetas) reutilizan estas familias a otra
  escala. Arañas, lobos, aves y jefes grandes llevan esqueleto propio.

El límite real es el acabado: generado por código se logra un estilo limpio y coherente, **no el detalle de
los modelos de Genshin**, que hacen a mano equipos de artistas. Por eso cada personaje se podrá sustituir por
un GLB que use el mismo esqueleto, sin tocar combate ni animaciones.

Interfaz pensada primero para escritorio y luego para móvil: fondo `#f4f5f7`, primario `#7a1c33`,
acento `#c5a059` y oscuro `#1e1e1e`.

## 8. Estructura nueva

```
src/
  core/      bucle a 60 Hz, entrada, partida, plataforma      (base: Refresh)
  data/      misiones, diálogos, números, amuletos, enemigos  (base: RE·IMAGE)
  sim/       física, combate, jugador, kits, IA               sin render: se prueba en Node
  world/     terreno, sectores, biomas, interiores
  render/    escena, cámara, materiales, modelos, efectos
  audio/     música, voces, efectos                           (base: RE·IMAGE)
  ui/        menús, HUD, mapa, editor del mundo, laboratorio
tests/ · tools/ · platforms/ · docs/
```

El juego 2D actual sale de la rama nueva, pero se conserva completo en `claude/great-noether-6u6e6f`.
La partida usa una clave propia: no lee ni pisa las de RE·IMAGE.

## 9. Fases

Cada fase acaba en algo jugable.

| Fase | Contenido | Se da por buena cuando… |
|---|---|---|
| **0. Base** | pnpm, Vite, Three.js, Rapier, estructura, pruebas; retirar el 2D | Se abre una escena 3D y las pruebas pasan |
| **1. Sensación** | Espadachín completo con el esqueleto común, cámara, tus controles, 3 enemigos, panel de ajustes, terreno gris | **Moverse y pelear es divertido.** Si no, no se sigue |
| **2. Porción real** | Brisaclara y Bosque mágico sin cortes: aspecto final, música, vecinos, mesa, misión, guardado | Se juega el inicio de la historia y explorar engancha sin seguir la misión |
| **3. Sistemas** | Relevo con Maga y Artificiero, amuletos, puertas de habilidad, tiendas, mapa, editor | Funciona el ciclo de explorar y mejorar |
| **4. Continente** | Resto de exteriores, enemigos y compañeros, bioma a bioma | Se recorre todo el mapa |
| **5. Mazmorras** | Volcán, castillo, teatro, barco, guarida y 7 jefes | Se reúnen los Nueve |
| **6. Final** | La Grieta, La Calamidad, atardecer y créditos | La historia se completa |
| **7. Salida** | Rendimiento, táctil, Android y Steam | Va fluido en los equipos objetivo |

### Qué cambió en la fase 2 respecto al plan

- La Maga y el Artificiero están en la taberna, pero **se unen al equipo en la fase 3**, cuando exista el relevo. Mientras, te mandan por delante al bosque.
- «El que recuerda» es una misión nueva. Une los tres lugares grandes del bosque y da sentido al amuleto de agua; en RE·IMAGE estaba en la Gran sala sin misión.
- El encargo del alquimista se divide: ahora los tres ingredientes del bosque, con recompensa; los dos del valle, en la fase 4.
- La Gran sala es una hondonada a cielo abierto, no una cueva: así el mundo no tiene cortes.
- Los tres caminos de salida (fragua, valle y claro) están cerrados con motivo dentro de la historia.
- Quedan a la vista dos secretos para más adelante: una telaraña que pide fuego y un suelo agrietado que pide tierra.

### Qué cambió en la fase 3 respecto al plan

- **Amuletos adelantados.** Fuego, tierra y viento estaban en el volcán, el valle y el castillo. Aquí se consiguen ya, porque sin ellos no había nada que abrir. Las zonas de las fases 4 y 5 necesitarán otra recompensa principal.
- **Estrellas:** 100, 120 y 145 % de daño en vez de 65, 80 y 100 %. Así nadie empieza más débil que en las fases anteriores.
- **La Tejedora** es un enemigo nuevo, más duro que una araña y por debajo de un jefe. No existía en RE·IMAGE.
- **El editor** trabaja sobre el mundo real y añade piezas. No cambia el terreno ni borra lo que ya hay.
- La «tienda» nueva es el yunque de Dura; la del pueblo sigue igual.
- **Controles** (a petición, tras la primera prueba): el esquema por defecto pasa a ser WASD y ratón, parecido al de Genshin Impact; el original queda como «Clásico». Se añaden enfoque automático, cámara de combate y una pasada de rendimiento.

### Fase 4, bioma a bioma

| Bioma | Compañero | Estado |
|---|---|---|
| Valle del castillo | Alquimista | Hecho; falta tu prueba |
| Claro de las hadas | Ninguno todavía (se conoce al Esgrimista) | Hecho; falta tu prueba |
| Pantano | Slime Rosa | Hecho; falta tu prueba |
| Asentamiento slime | Slime Metálico | Hecho; falta tu prueba |
| Bosque espinoso y Pueblo de las Rosas | Esgrimista | Hecho; falta tu prueba |
| Fragua enana y Volcán | Lobo-Dragón | Hecho; falta tu prueba |
| Páramo rocoso | Nadie se une; amuleto de arena | Hecho y probado |
| Puerto Salitre | Nadie se une; amuleto de las mareas | Hecho; falta tu prueba |
| Barco pirata | Sunny | Hecho; falta tu prueba |

Decisiones tomadas en el Valle:

- **Continente por regiones** de 384 m unidas sin cortes. Añadir un bioma ya no obliga a tocar los anteriores.
- **Equipo de tres entre los que se unan.** Se elige en las mesas, para que cada habilidad de exploración sea una decisión.
- **La Guardia abre el paso** cuando el equipo está completo. No hace falta terminar los secretos del bosque.
- **Valdecuervo, Elvira y su campana** son nuevos: dan al valle una historia propia que se cierra sin entrar al castillo.
- **El castillo se ve pero no se entra:** es una mazmorra de la fase 5.
- **El Caudillo orco** es más duro que un orco y queda por debajo de un jefe.
- El velo de ánimas y la reja oxidada son puertas nuevas. Sustituyen como recompensa a los amuletos que se adelantaron en la fase 3.

Decisiones tomadas en el Claro:

- **Siempre es de noche.** El día es de Brisaclara y el atardecer, del Valle. «La luz ciega al Ojo»: es el único sitio donde no se ve en el cielo.
- **Lila abre la senda** cuando el equipo está completo. El Valle y el Claro se pueden hacer en cualquier orden.
- **Los tres faroles y las semillas de luz** son nuevos: en RE·IMAGE el Claro era un pueblo de paso. Mientras un farol no arde, su zona está más oscura y con polillas.
- **El corro** nace de que os gustó recorrer el mapa montado: cada hada da una vuelta pensada para las monturas.
- **El Esgrimista no se une aquí**, igual que en el 2D: busca a la bruja que convirtió a su hermano en ratón. El duelo es opcional y nuevo.
- **La fuente de luz** mejora a la Maga, al Alquimista y, cuando se une, al Titiritero, como en el original.
- Dos salidas cerradas con motivo: las zarzas (Bosque espinoso) y el puente hundido (Pantano).

Decisiones tomadas en el Pantano:

- **Nunca deja de llover**, para que no se parezca a ninguno de los tres anteriores.
- **El puente lo saca el Artificiero** en cuanto el equipo está completo: no hace falta terminar el Claro.
- **La Slime Rosa se une aquí** y no en el Asentamiento: así tiene un bioma entero para aprender a jugarla antes de rescatar a su compañero. Está hecha pedazos y se recompone en el estanque del Abuelo Mangle.
- **Juncia, su barca y el coro de ranas** son nuevos. La barca es un atajo que se gana, no un peaje: las pasarelas llegan a los mismos sitios.
- **Rendijas en los tres biomas anteriores**, para que volver con ella tenga premio.
- **El amuleto de lodo** anula el barro y el dash deja charcos que frenan y envenenan. Comparte pétalo con el de viento: hay que elegir.
- **El Slime Metálico se oye pero no se ve**, y el Mecha Goblin espera detrás del portón: los dos son del siguiente bioma.

Revisión de la Calamidad y las posturas (a petición, tras el Pantano):

- La Calamidad recupera el diseño del original, en 3D. A diario sigue siendo sutil; se muestra entera en la portada, la introducción y al cerrar cada bioma.
- Vuelven los poseídos y la pupila en rombo de los lobos. En el original dependían de los jefes vencidos; aquí, de las salas de desafío.
- Todas las posturas de los cinco personajes, los vecinos y los enemigos humanoides se repasaron una a una.

Decisiones tomadas en el Asentamiento:

- **Al cruzar el portón deja de llover** y sale el sol con arcoíris: es el contraste con el Pantano. El Ojo se ve aún menos que en otros sitios, porque el cielo está limpio.
- **El portón lo abre la Slime Rosa** partiéndose otra vez en seis pedazos, ahora porque quiere. Cierra su historia del Pantano.
- **Las tres bobinas** son nuevas: obligan a recorrer el bioma (farallón, isla y Trituradora) antes del jefe, en el orden que quieras y siguiendo los cables.
- **El Mecha Goblin** es el primer jefe de verdad. Conserva todo lo del original: escaneo, tres defensas, reinicio con el piloto al descubierto, furia con dos a la vez y el Slime Metálico de pila en la espalda. Si caes, vuelve a empezar con una escena corta.
- **El Slime Metálico** trae todo su repertorio y una habilidad de exploración nueva: las puertas galvánicas. Hay una en cada tierra anterior.
- **Burbujas, circuito, biblioteca y vecinos con encargos** son nuevos. En RE·IMAGE el Asentamiento era un pueblo de paso con cinco vecinos, que conservan su aspecto y sus frases.
- El baile en pareja de los dos slimes queda para más adelante.

Decisiones tomadas en el Bosque espinoso:

- **El Pueblo de las Rosas va dentro de la misma región.** En el original es el epílogo tras vencer a la bruja; aquí está detrás de un muro de zarzas que se seca cuando ella cae.
- **La guarida de la bruja también**, aunque el plan la ponía en la fase 5: sin ella, ni el bosque ni el Esgrimista tenían final.
- **El Esgrimista se une aquí** y es el séptimo. Trae la estocada apuntada, la guardia que devuelve golpes y proyectiles y, de montura, la escoba de la bruja.
- **Las rosas de brasa** convierten las zarzas en mechas: el fuego pasa de una a otra hasta el corazón que hay que quemar. Son tres y se hacen en cualquier orden.
- **La bruja** conserva todo lo del original: vuela con la jaula colgando, tres golpes a la jaula o una parada en plena pasada la tiran, y el final con las lianas, la bola de fuego y la estocada.
- **El Gran Tallo y el Rosal ancestral** son nuevos: se sube andando por ellos y la rosa gigante se ve desde medio bosque. En su corola está el amuleto de espinas.
- **Lino** es nuevo. Cuatro recuerdos cuentan por qué la bruja plantó el bosque, y cambian lo que se dice al final.
- **Cerraduras de espino:** una en cada tierra anterior, para volver con el Esgrimista.
- **El amanecer del bosque:** al caer la bruja, la penumbra se aclara poco a poco.

Decisiones tomadas en la Fragua y el Volcán:

- **Los dos juntos y en la misma región.** El plan ponía el Volcán en la fase 5, pero sin él el Lobo-Dragón no tenía dónde unirse. La mina de los enanos lleva del pueblo al cráter sin cargas.
- **Se entra con una bomba** por el oeste de Brisaclara. El resto se abre desde dentro: Brok quita la tranca de la mina, el amuleto de magma enfría el tapón y detrás duerme el jefe.
- **El Lobo-Dragón es el octavo.** Conserva garras, lanzallamas, brazo y pierna de metal, cuernos con anillos, cola y alas. Aquí además trepa por paredes arañadas, y hay una en cada tierra anterior.
- **El Gran Lagarto** conserva lo del original: rueda contra las paredes, tira piedras del techo, abrasa, se lanza en plancha y acaba enterrado por su propia embestida. Se puede apagar con agua.
- **La vagoneta, las crías y la Charca de magma** son nuevas. También los vecinos con encargos: Runa y Tolva.
- **La lava vuelve al canal** cuando cae el lagarto: la fragua se enciende y el yunque de Brok mejora a cualquiera.

Decisiones tomadas en el Páramo rocoso:

- **«Esta tierra fue un mar»** sale de la partitura original y aquí manda en todo: barco varado, ballena, caracolas, sal. El mar no se secó: huyó cuando lo miró el Ojo.
- **Se conserva** el cañón con sus pilares y su puente, la térmica al risco, la madriguera, la meseta, la tumba, el foso y el nido. Como el viento y la tierra ya se consiguen en Brisaclara, el risco y la tumba guardan corazones.
- **El armadillo se lanza.** En el original solo rebotaba; aquí un golpe lo convierte en bolo. Es la mecánica propia de esta tierra.
- **El Escorpión** mantiene su ciclo (pinza, aguijón que se atasca, pinza, bajo la arena) y su veneno a media vida. Encadena más pinzas y, furioso, emerge dos veces.
- **Se entra por la grieta** que abre el Gran Lagarto al caer. El paso exterior se abre desde dentro y sirve para ir montado.
- **Nadie se une aquí**, como en el original. Vecinos nuevos: Salmuera, Caliza y Grum.

Decisiones tomadas en Puerto Salitre:

- **El Puerto y el Barco son tierras distintas.** Aquí el galeón se ve anclado y no se sube. Las pistas del capitán (catalejo, sombrero y garfio), el loro y el diario, que en el original estaban a bordo, se han traído al pueblo.
- **El pueblo tiene tres caras:** tomado, con niebla y tablones; libre, con banderines y faro encendido; y la noche del banquete, que acaba con los cañonazos que anuncian el Barco.
- **El faro abre al jefe.** Su haz deshace la niebla que empuja fuera del viejo muelle.
- **El Pirata domatiburones** conserva su ciclo (salto con anclas, pirañas, fusil y embestida) y su final. Nuevo: los norayes lo aturden.
- **Las mareas sirven en todo el mundo.** Por eso hay cofres hundidos en siete tierras anteriores.
- **Nadie se une aquí.** Vecinos: Vigía Ancla, la alcaldesa Marea, Bruno, Lía, la Vieja Ancla y el loro.

Decisiones tomadas en el Barco pirata:

- **Se recorre de verdad:** cinco alturas (bodega, cubierta de cañones, cubierta y dos castillos), tres palos con vergas que se pisan y un puente de cuerda. Para eso el galeón creció de 44 a 66 m.
- **La entrada es un puzle corto:** la porta se abre la noche de los cañones; la mecha de la bodega dispara el cañón que revienta la reja de la escalera.
- **Sunny pelea con lo mismo que tendrá al unirse.** Se rinde, no muere. Quien cae al mar durante el duelo vuelve con el loro.
- **El barco cambia con la historia:** de velas grises con calavera a El Corazón del Mar, con velas nuevas, flores y farolillos. El timón lleva a cuatro sitios de la costa.
- **La noche del banquete dura hasta que Sunny se une**, aunque se descanse.

### Fase 5, mazmorra a mazmorra

| Mazmorra | Compañero | Estado |
|---|---|---|
| Castillo del vampiro | Relojero | Hecho; falta tu prueba |
| Gran Teatro | Titiritero | Hecho; falta tu prueba |
| Guarida de la bruja | — (Cardo) | Hecho; falta tu prueba |

Decisiones tomadas en el Castillo:

- **Es un edificio de verdad en su colina.** Se entra andando desde el Valle, sin carga, y por dentro caben nueve estancias en seis alturas.
- **El tiempo es la mecánica.** Todo se quedó en las cinco. Lo parado se pisa; lo que está en hora vuelve a moverse. Cada reloj cambia la luz de su ala, de azul a cálida.
- **Lo abre la campana de Elvira:** da continuación a la historia que cerraba el Valle.
- **El Conde no es malo: lo posee la Calamidad** (indicación del autor). El duelo no lo vence, lo suelta. Lleva la pupila del Ojo sobre el yelmo y pide ayuda cuando se le para la cuerda. Libre, se reencuentra con el Relojero y vive en el castillo; Elvira lo cuenta en el valle.
- **El Relojero se une al dar cuerda al séptimo reloj.** Sus mecanismos `tictac` sirven para volver a tierras anteriores más adelante.
- **Se pelea en el salón del trono**, dentro de una esfera de reloj de 21 m dibujada en el suelo.

Decisiones tomadas en el Gran Teatro:

- **Tiene su propia tierra,** pequeña: la Avenida de los Carteles, al norte del castillo, con feria, carpa, carromatos y jardín de setos. Se llega por la verja que abre el Conde, que tenía palco.
- **La función es la mazmorra.** El escenario es el centro y se vuelve a él tres veces. Cada acto abre una parte y cada parte guarda la cuerda del acto siguiente.
- **El Titiritero sigue la versión nueva de RE·IMAGE** (indicación del autor): medio araña, sin títere, con hilos que atan, frenan y beben la vida, y capullos. No tiene nombre propio: queda para más adelante.
- **El jefe es el Títere Gigante de RE·IMAGE, y da miedo** (indicación del autor: «aterrador y siniestro», «agresivo y difícil», con parada). Conserva la calavera de porcelana, la chistera, la chaqueta en jirones, el torso que se abre y la pérdida de la cabeza. Una primera versión con cabeza redonda y brazos de tubo se veía rara y no siniestra: ahora está encorvado, es más alto que ancho, tiene manos de cuchillas y pisa de verdad.
- **El duelo va de paradas en los dos sentidos.** Medido con pilotos automáticos (Espadachín, equipo completo, cuatro duelos cada uno): el experto gana los cuatro, el normal tres y el torpe dos, casi sin vida. Dura entre minuto y medio y dos minutos.
- **Los actos no se atascan.** Al empezar uno, los de fuera vuelven a su sitio; los payasos salen solos de la caja, las máscaras no suben más que un salto y todos saben saltar las olas.
- **Los telares se suben en menos de medio minuto.** Se quitaron los enemigos que disparaban desde lejos y las cuerdas cuelgan sobre las vigas, no en los huecos.

Decisiones tomadas en la Guarida:

- **En RE·IMAGE la guarida es solo el claro del combate**, y ese combate ya estaba hecho en el Bosque. Aquí la mazmorra es la casa de la bruja, entre la puerta de zarzas y la pelea.
- **La casa encoge a quien entra.** Si la bruja convierte a la gente en ratones, su casa se recorre a tamaño de ratón: la mesa es una meseta y el taburete, un campanario. No cambia ningún control: lo que crece es el mundo.
- **Tres ingredientes, tres maneras de subir:** en el semillero se riega y brotan hojas; en la botica se queman telarañas con frascos rojos y se cruza una balanza; al cuarto de Lino se llega por las sartenes que bajan los ratones.
- **El Gato ronda desde el principio.** No se le puede vencer: hay que rodearlo, subirse a algo o meterse en un agujero. Al final se le planta cara. También lo posee la Calamidad (las pupilas en rombo son las de los animales poseídos de RE·IMAGE); libre, ronronea.
- **Dificultad del Gato medida con pilotos** (Espadachín, cuatro duelos cada uno): el experto gana los cuatro, el normal tres y el torpe ninguno. Dura unos dos minutos.
- **El cuarto de Lino no tiene enemigos.** Explica a la bruja sin perdonarla, y encaja con los cuatro recuerdos del bosque.
- **Quien ya había vencido a la bruja también puede entrar:** la casa sigue encogiendo porque nadie le ha dicho que pare.
- **Vecinos nuevos:** el cartero, la costurera y el guardabosques, tres ratones que antes eran gente.

Inteligencia común de los enemigos (`sim/enemies/mind.ts`):

- **Todas las tierras aprietan** (`fierce`, y `homeFierce` en Brisaclara): ven más lejos, corren más, avisan un poco menos y atacan hasta tres a la vez.
- **Deciden:** se avisan entre ellos, se reparten alrededor, esquivan parte de los golpes y disparos, castigan al que bebe una poción, se apartan si les disparan desde donde no llegan y apuntan por delante de quien corre.
- **Con límites:** el aviso de cada golpe nunca se acelera más allá de `warn`, nadie esquiva en mitad de un ataque y no esquivan dos a la vez.

Mundo sin murallas, amuletos de las tierras y cristales:

- **Zonas protegidas:** Valle (la Guardia), Bosque espinoso (el Esgrimista), Pantano (Lila), Asentamiento slime (la Slime Rosa) y Teatro (el Conde). Cada uno da un amuleto. Se puede entrar sin él, pero el Ojo azuza a los enemigos.
- **Zonas libres:** Brisaclara, Claro, Fragua, Páramo y Puerto. La Fragua conserva sus paredes y su derrumbe: se abre con una explosión.
- **Cristales** en torres, arcos, agujas de roca, muros, tocones, altares y el Gran Árbol, siempre junto a una mesa.

## 10. Riesgos

| Riesgo | Cómo se controla |
|---|---|
| Cámara automática incómoda | Es lo primero que se prueba (fase 1), con ajustes en vivo |
| Personajes con acabado pobre al generarlos por código | El Espadachín se valida en la fase 1; si no convence, se pasa a GLB con el mismo esqueleto |
| Demasiado contenido | Bioma a bioma; ninguno empieza sin cerrar el anterior |
| Mundo grande y vacío | Tamaño contenido y un punto de interés visible cada 60–80 m |
| Rendimiento en móvil | Presupuesto desde la fase 2: unas 150 llamadas de dibujo y 200.000 triángulos |
| Los FPS reales no se pueden medir en la nube (no hay GPU) | Contador en pantalla y pruebas tuyas en tus equipos |

## 11. Decisiones

Propuesta por defecto; dime cuál cambiarías:

1. **Cámara:** tercera persona automática (alternativa: isométrica, más fácil pero menos «mundo abierto»).
2. **Mundo:** exterior continuo con interiores aparte, con exploración inspirada en Genshin Impact.
3. **Aspecto:** toon hecho por código, con esqueletos por familias inspirados en Genshin Impact.
4. **Tecnología:** Three.js.
5. **Alcance:** la historia completa, empezando por las fases 0 y 1.
