# Arquitectura

La regla principal: **la simulación no sabe que existe una pantalla**. `src/sim` se ejecuta igual en el navegador y en Node, y por eso el combate y el movimiento se prueban sin abrir el juego.

```
teclas, mando, táctil ─► core/input ─► InputFrame ─► sim/Game.step() ─► estado + GameEvent
                                                                        │
                                     render/GameView · audio/sounds · ui/UI ◄─┘
```

| Carpeta | Contenido |
|---|---|
| `src/core` | Matemáticas, entrada, controles, cámara automática, guardado y plataforma |
| `src/data` | `config.ts` (todos los números y el panel de ajustes), `looks.ts` (aspecto de personajes), `world.ts` (el mundo), `story.ts` (textos), `characters.ts` (equipo y amuletos) y `extras.ts` (piezas del editor) |
| `src/sim` | Física, nivel, jugador, enemigos, proyectiles, objetos (`props.ts`), historia (`story.ts`), partida (`progress.ts`) y `Game`, que lo une todo |
| `src/sim/kits` | Lo propio de cada personaje: `swordsman.ts`, `mage.ts` y `artificer.ts` sobre la base `kit.ts` |
| `src/render` | Mundo, modelos, animación y efectos |
| `src/audio` | Sintetizador y música copiados de RE·IMAGE, y `sounds.ts`, que une sucesos con sonidos |
| `src/ui` | `ui.ts` (portada, HUD, menús, ajustes, táctil) y `story-ui.ts` (diálogos, misiones, mapa, tienda) y `party-ui.ts` (equipo, amuletos, yunque, técnicas) |
| `src/editor` | Editor del mundo (`?editor`). Se carga aparte |
| `tests` | Pruebas con `node:test`. `util.ts` tiene `Bench`, una partida que se maneja por código |

## Convenciones

- Metros y segundos. 24 píxeles de RE·IMAGE son 1 metro.
- `y` es arriba. Con giro 0 se mira a `+z`, y la derecha del personaje es `-x`.
- La simulación avanza a pasos fijos de 1/60 s; al dibujar se interpola entre dos pasos.
- `general.speed` (0,8, como en RE·IMAGE) escala el tiempo de la acción sin cambiar las alturas de salto.
- Lo aleatorio de la simulación pasa por `Game.rng`, que tiene semilla.
- TypeScript sin `enum` ni propiedades en constructores: Node ejecuta los `.ts` directamente.

## El mundo

El continente se compone de **regiones** cuadradas de 384 m (`Level.regions`), unidas borde con borde. Cada una vive en su archivo de `data/` (`world.ts` para Brisaclara, `valley.ts` para el Valle, `glade.ts` para el Claro, `bog.ts` para el Pantano, `slimes.ts` para el Asentamiento) y `buildWorld()` las junta. `level.region(x, z)` dice en cuál estás. En cada una, el terreno es una función de altura, y encima van edificios, árboles, objetos, vecinos y enemigos. La física y el dibujo leen esos mismos datos. **+z es el este y +x el norte.**

- **Regiones** (`RegionView` en `render/open-world.ts`): la tuya se dibuja al cargar. Las demás se preparan a trozos durante la partida: unos 900 trozos de 1 a 2 ms, y `budget()` reparte los que tocan por cuadro según lo que falte y lo deprisa que vengas y de golpe si viajas a ellas. Las que quedan lejos se ocultan.
- **Suelo** (`render/ground.ts`): 64 sectores por región con tres niveles de detalle y el color pintado una vez en una textura. La hierba la coloca el sombreador alrededor del jugador.
- **Árboles** (`render/trees.ts`): las copas son cartas que miran a la cámara. De lejos se usan menos y más grandes. Lo que tapa al personaje se vuelve de trama.
- **Ambiente** (`render/open-world.ts`): luz, niebla y cielo se mezclan según la zona. El Claro usa tres (`glade`, `dim` junto a un farol sin luz y `cocoon`); su suma es el uniforme `night` del cielo (luna, estrellas y aurora) y del agua. El Pantano usa cuatro (`bog`, `mire`, `camp` y `heart`), que suman el uniforme `cover` del cielo encapotado y encienden la lluvia (`Rain` en `render/paint-view.ts`: una malla que sigue a la cámara).
- El Asentamiento usa `jelly` y `shop`, que encienden el arcoíris (`bow`) y apagan parte del velo del Ojo: con el cielo limpio se vería demasiado.
- **Gelatina** (`render/gel.ts`): material de cúpulas y plataformas, vidrio, líquido del matraz, pompas, cables y la banda del circuito. Todo lo que use un sombreador nuevo va también en `gelSamples()`, con los mismos atributos de geometría: si sobra o falta una normal, se compila otro en plena partida.
- **Gelatina rápida** (`level.slick`, `slickAt` en `data/slimes.ts`): de 0 a 1 en cada punto. A pie acelera un poco; montado llena `Ride.boost`, que tarda en gastarse.
- **Bosque espinoso** (`data/thorn.ts`): `thorn` es la penumbra, `bloom` el mismo sitio con la bruja vencida (`freed()` decide y `dawn` lo cambia en cinco segundos), `den` la guarida y `roses` el pueblo. Los pétalos son `render/petals.ts`. `STEMS` son los tallos por los que se camina: física y dibujo salen de la misma lista.
- **Fragua y Volcán** (`data/forge.ts`): `dwarf` es el pueblo, `ash` la ladera, `crater` el interior y `magma` la cámara del jefe; `forged` (la fragua encendida) lo aclara todo un poco. El volcán es un cono hueco dentro de la misma región: `terrace` da la altura de las galerías, y lo que el relieve no puede hacer (techo de la mina, bóveda de la cámara, pasarelas) son cuerpos físicos aparte. Bajo techo, los enemigos necesitan `y`: si no, aparecerían encima.
- **Páramo rocoso** (`data/moor.ts`): región al sur de la Fragua. `moor` es la ladera y la meseta, `rift` el cañón, `dunes` las dunas, `nest` el nido y la madriguera, y `coast` lo que hay tras la muralla de roca. `RIFT` y `PASS` (en `data/forge.ts`) son la grieta del volcán y el paso exterior: el relieve de las dos regiones los usa para que casen. En el suelo, `uV` 2 pinta estratos en las paredes y ondas en la arena. Desde el Páramo, `OpenWorld` no dibuja las regiones que tapan las montañas.
- **Puerto Salitre** (`data/harbor.ts`): región al sur del Páramo, casi toda mar. `GRADED` son los caminos con su altura, `WEST` y `EAST` los brazos de roca y `SIPHON` la galería inundada del cenote. Se dibuja en `harbor-buildings.ts`, `harbor-props.ts` (objetos, peces, gaviotas y avisos) y `harbor-view.ts` (gente y bichos). `HarborLive` guarda lo que cambia con la historia: tablones y banderas (tomado), banderines (libre) y farolillos (noche). `OpenWorld.harbor()` dice en qué estado está.
- **Barco pirata** (`data/galleon.ts`, `render/galleon-view.ts`): el galeón en sus propios ejes (`toShip`/`fromShip`; +z es la proa). `FLOORS` son las alturas, `WELLS` los huecos de escalera, `GUNS`, `MASTS` y `SPARS` lo que hay encima. La física y el dibujo leen las mismas constantes. `Story.wakeShip` abre la porta, cierra la escotilla durante el duelo y decide quién espera en cubierta. La jefa está en `sim/enemies/captain.ts` y la jugable en `sim/kits/sunny.ts`; comparten armas y posturas en `render/sunny-view.ts`.
- **Castillo del vampiro** (`data/castle.ts`): está en su colina del Valle, con sus propios ejes (`fromKeep`/`toKeep`; +z es la fachada). `PANELS` son muros y suelos con sus huecos: `pieces()` los parte en cajas y de ahí salen la física y el dibujo. `CLOCKS` son los siete relojes, uno por ala, y `wingAt()` dice en cuál estás. `hill()` levanta la colina y el tajo de roca de detrás. Se dibuja en `render/castle-view.ts`: cada ala tiene dos caras (`still`, parada y azul; `alive`, en hora y cálida) y `drawCastle` es un generador que se construye por partes. Los ambientes son `keep`, `still` y `vault`. En las salas sin vistas al campo no se dibujan ni árboles ni hierba.
- **Piezas móviles** (`level.lifts`, `sim/lifts.ts`): plataformas que esperan una marca de la historia y entonces van a su sitio (`slide`), suben y bajan (`ride`) o giran (`spin`), y llevan a quien esté encima. Al colocar una, deja 5,4 m libres por arriba: el salto doble no debe dar contra el piso siguiente. Una prueba lo mide.
- **El Conde** (`sim/enemies/castle.ts`): `hands` son las agujas que barren el suelo, y a media vida sus golpes dejan ecos. Está poseído (`haunted` dibuja la pupila del Ojo sin las ventajas de `possess()`); `PLEAS` es su voz verdadera cuando se cansa. `Story.condeFalls` lo libera y desde `arena:conde` es un vecino más. Los fantasmas no salen de su ala (`wing`).
- **Relojero** (`sim/kits/clockmaker.ts`, `render/clock-view.ts`): `bubble` frena a los enemigos y pasa los disparos a `bubbleShots`; `props.halt` para los mecanismos `tictac`. `mark` es la marca a la que vuelve.
- **Gran Teatro** (`data/theater.ts`): región propia (`teatro`) con el edificio en sus ejes (`fromTheater`/`toTheater`; +z es la fachada). `T_PANELS` funciona como `PANELS`; `render/theater-view.ts` decide el revestimiento de cada cara según la sala que tiene delante (`owner`). `ACTS` y `ROPES` son la función; `Story.scenery` dice qué decorado toca y los `LiftDef` con `set` bajan con él. `roomAt()` da la sala para la luz (`velvet`, `boards`, `wings`, `cellar`), la música y lo que no hace falta dibujar. Telón, público, focos y claraboya están en `TheaterFx` (`render/theater-props.ts`).
- **Visibilidad por huecos** (`render/portal-sight.ts`): la comparten el teatro (`SIGHT`) y la Guarida (`DEN`, en `render/lair-sight.ts`). Un edificio nuevo con interior solo tiene que dar su lista de huecos.
- **Qué se dibuja dentro del teatro** (`render/theater-sight.ts`): `SIGHT` mira desde la sala de la cámara por cada hueco de `PORTALS` y guarda en `seen` las salas que asoman. `sortRooms()` reparte cada triángulo de la obra por la sala a la que mira. Lo usan el edificio, el público, los objetos, los vecinos y los enemigos; si no se ve la calle, tampoco se dibujan la fachada, el terreno ni las demás tierras, y las sombras no se rehacen (`OpenWorld.still`). Si abres un hueco nuevo en `TDOORS` o `HOLES`, añádelo a `PORTALS`.
- **La Guarida** (`data/lair.ts`): la casa de la bruja por dentro, encogida. Está a 300 m de altura sobre la cima del Bosque espinoso (`LAIRHOUSE`), así que en planta y en el mapa coincide con ella; `shrunk()` dice si algo está dentro. `L_PANELS` son los muros, `ROOMS` las estancias y el resto, muebles con sus medidas: la física, `render/lair-view.ts` y el minimapa leen lo mismo. Lo que sobresale de una pared debe ser sólido, o la cámara se mete dentro. `Story.enterHouse`, `leaveHouse` y `regrow` llevan de un tamaño a otro. Marcas: `remedio:<id>`, `brote:<n>`, `sartenes`, `olla`, `arena:gato` y `guarida_fin`; sin la última, la bruja no sale al claro.
- **Luz horneada** (`bake` en `render/lair-view.ts`): velas, lumbre y rincones van en el color de cada vértice. Una vela nueva es `candle()` más `light()`. Las paredes se reparten en paños pequeños (`Cloth`, `bx`) para que la luz tenga dónde posarse.
- **El Gato** (`Cat` en `sim/enemies/lair.ts`, `render/cat-view.ts`): el mismo cuerpo ronda (`prowler`, no se le puede vencer) y pelea (`spawn.arena`). Rondando solo ve a ras de suelo; `peep()` es el agujero donde mete la zarpa. `dark` apaga la cocina y `yarn` es el ovillo. La piel (`Pelt`) se recalcula cada cuadro a lo largo del espinazo y `walk()` planta las patas. `free` le quita los rombos de la Calamidad.
- **La compañía** (`sim/enemies/theater.ts`, `render/theater-enemies.ts`): `WoodBody` es el cuerpo articulado que comparten marionetas, sombra y Pizpireta.
- **Títere Gigante** (`Puppet` en `sim/enemies/theater.ts`): empieza en `lower` (baja), `wait` (cuelga) y `wake`; `Story.giantWakes` lo muestra de cerca la primera vez. `begin()` lanza un ataque y `chain`/`arm` llevan la cadena de zarpazos. `onParried` suma a `broken` hasta `poise`; `deflect()` es su propia parada (`guard`). `press` mide cuánto lo agobias. `die()` no lo mata: pasa por `ending` y luego cierra la arena con `settle`.
- **Su cuerpo**: `render/giant-sculpt.ts` esculpe las piezas (`rings` hace pieles cerradas; `skull()` es la función del cráneo) y `render/giant-view.ts` las mueve. `pose()` da el tronco en ángulos y manos y pies en metros; `bones()` resuelve cada miembro con dos huesos y `walk` planta los pies. Los bordes oscuros van en `render/fear.ts`, dentro de la escena: como capa de la página frenaban mucho. `gloom` dice cuánto se apaga todo y la cámara tiene un encuadre propio (`giant`).
- **Titiritero** (`sim/kits/puppeteer.ts`, `render/silk-view.ts`): `Enemy.silk` guarda los hilos atados y `stuckT` el pegado del telar. `tied`, `looms`, `cocoons` y `strands` viven en el kit y siguen aunque salga otro. Toda la seda se dibuja con `Threads`, una sola malla de segmentos. `kit.webproof` evita las telarañas.
- **Inteligencia común** (`sim/enemies/mind.ts`): cada enemigo tiene un `Mind` que actúa antes de su `think`: acelera su reloj, suma un desplazamiento (`drift`) para rodear, esquiva o corrige la puntería (`tilt`). Los estados de aviso no se aceleran.
- **Mar** (`render/sea.ts`): el agua de la bahía es la de siempre y cede el sitio al mar de fuera según `openSea`, que está en TypeScript y en GLSL: si cambia una, cambia la otra. `Sea` dibuja también la superficie vista desde abajo y los haces de sol. `OpenWorld.dive` es la altura del agua si la cámara está debajo; con ella cambian niebla, luz y cielo en cualquier tierra.
- **Mareas y buceo** (`sim/player.ts`): `tread` es la altura del agua sobre la que se está de pie y `diving` si se bucea. Los enemigos con `aquatic` ven a quien bucea y no se ahogan. `surface()` da la altura del agua en un punto.
- **Muerdemuelles** (`SharkView`): el cuerpo es una sola malla que se dobla en la CPU cada cuadro; mandíbula, cola, aletas y montura son piezas que siguen esa misma curva.
- **Bolos** (`sim/bowling.ts`): la bolera es una simulación aparte, sin cuerpos físicos. En combate, `Armadillo.launch` hace lo mismo con un enemigo de verdad, y `Props.smash` parte los peñascos.
- **Proyectiles enemigos** (`C.enemies.shotSpeed`): `Projectile` multiplica velocidad y gravedad de todo lo que lanza un enemigo, de modo que la parábola no cambia y solo tarda menos. **Fiereza** (`Enemy.fierce`): vista, carrera, prisa, aviso, turnos y manada de los enemigos de una tierra; hoy solo la usa el Valle (`C.valleyFierce`). El turno de ataque (`Game.takeToken`) caduca si quien lo tiene se queda lejos, helado o tarda más de 6 s.
- **Lava** (`level.lava`, `hazardAt`): la altura a la que quema en cada punto. Quema y devuelve al último sitio firme. Con el amuleto de magma, `Game.floes` guarda las losas de basalto que cuajan bajo los pies. `render/forge-buildings.ts` dibuja lava, cascadas y canal con el mismo sombreador.
- **Fuego** (`render/flame.ts`): `Jet` (llamarada en cono), `fireRing` (ola que corre por el suelo) y `Tongues` (hogueras). En `Jet` el color se pasa a sRGB antes de multiplicarlo por la opacidad: al revés, varias capas se queman en amarillo.
- **Barro** (`level.mud`, `MUD` en `data/bog.ts`): de 0 a 1 en cada punto. `Player.footing` lo convierte en freno, igual que el agua que no cubre.
- **Agua** (`Player.swim`, `C.swim`): donde no se hace pie se nada. `surface()` da la altura del agua, `updateSwim` decide si se entra o se sale, `swimKeys` deja solo salto, brazada, usar y relevo, y `paddle` mueve y encarama a las orillas bajas. Nadie pierde vida ni vuelve atrás por caer. Los enemigos sí se ahogan. Toda agua honda debe tener una orilla por la que salir, y el explorador de las pruebas (`tests/explorador.ts`) también nada, así que una puerta no puede depender del agua.
- **Paredes** (`Physics.steep`): por encima de unos 54° el suelo no sostiene. Se resbala y no se recuperan los saltos, así que los taludes que cierran cada región no se escalan.
- **Resplandores** (`halos` en `render/glade-buildings.ts`): los brillos fijos de una región van en una sola malla. No son luces: el charco de luz bajo cada flor está pintado en el suelo (`LAMPS`).

`tests/explorador.ts` recorre el mundo con los saltos del personaje y avisa si algo queda inalcanzable. Otra prueba camina de la aldea a la salida y escala el Gran Árbol. Pásalas siempre que muevas algo.

## El continente

El mundo ya no es una rejilla de cuadros con murallas. Se monta en este orden (`src/data/world.ts`):

1. **Planos** (`data/plano/*`): cada tierra se dibuja en sus coordenadas de siempre. `data/atlas.ts` dice cuánto se mueve (`SHIFT`) y la lleva al mundo; las fachadas `data/<tierra>.ts` exportan lo mismo, ya movido. **Fuera de `plano/` todo son coordenadas del mundo**; `carry(x, z)` convierte un punto apuntado en el plano.
2. **Juntas** (`data/continent.ts`): `assemble` casa las alturas de dos tierras vecinas en 52 m y apoya otra vez las piezas en el suelo resultante.
3. **Fronteras** (`data/borders.ts`): arroyo, tajo, zarzal, ciénaga, dique y campos. `carve` les da forma, `seamWater` su agua y `mixAt` reparte suelo, ambiente y música entre las tierras que se tocan.
4. **Pasos** (`data/frontier.ts`): puentes, puertas, vado y boquetes.
5. **Campo abierto** (`data/wilds.ts`): campamentos, miradores, restos y manadas. Se apunta un sitio aproximado y `settle` busca al lado un trozo llano, seco y libre.
6. **Cristales** (`data/crystals.ts`): `plant` pone uno junto a cada mesa y `clearFoes` saca a los enemigos de su luz.

Las siete tierras del este miden 480 m; Fragua, Páramo y Puerto siguen en 384 porque comparten grieta y pasos. Alrededor, mar (`SEA = 0`).

### Amuletos de las tierras

`data/land-amulets.ts` separa las tierras en **protegidas** (Valle, Espinoso, Pantano, Asentamiento, Teatro) y **libres**. En una protegida sin su amuleto, `Game.gaze` marca a cada enemigo con `cursed`: aguanta más (`C.gaze.guard`), pega más (`C.gaze.hit`), casi no se tambalea (`poise`) y es más fiero. Además, `Game.hunt` señala al jugador cada `C.gaze.every` segundos: los enemigos en calma a menos de `call` metros salen a buscarlo (`Enemy.huntT`), corriendo por el modo común `Mind.pursue` hasta tenerlo a `near` metros, y persiguen `reach` veces más lejos. Junto a un cristal despierto no señala. La marca que abría cada puerta es ahora la que da el amuleto, así que las partidas guardadas valen.

Cada amuleto es un objeto simbólico (pluma, espina, rocío, gelatina, sello): `Story.hang` lo enseña en plano corto (`story.token`), `render/land-amulet-view.ts` tiene los cinco modelos y cuelga del cinturón el de la tierra en la que estás, y `AMULET_ART` (`ui/party-ui.ts`) su dibujo en el menú. No ocupan hueco ni se quitan, al contrario que los de poder (`AMULETS`).

`OPENS` dice desde qué marca empieza la historia de una tierra. Antes, sus vecinos tratan al equipo de forastero, las salas no se cierran y solo se tocan cofres, corazones, maná, gemas, notas y cristales.

### Cristales de protección

`Table.crystal`. Dormido es azul; `Story.wakeCrystal` lo despierta (al tocarlo o al sentarse). `Game.repel` impide que entren enemigos y disparos en su radio (17 m fuera, 9 o menos bajo techo), salvo en salas y contra jefes. Sentarse llama a `settleDown`: los que se habían alejado vuelven a su sitio, sin revivir a nadie.

## La historia

`sim/story.ts` lleva misiones, diálogos y escenas. Una escena es un generador que se lee como un guion:

```ts
private *ejemplo(): Scene {
  yield this.mage('Llegas tarde.');
  yield this.ask('Maga', '¿Vamos?', ['Sí', 'No'], 'mage', 'maga');
  if (this.choice === 0) this.flag('vamos');
}
```

El progreso son marcas (`flags`) y tesoros recogidos (`taken`) en un JSON propio, que se valida al leerlo.

## Pintura, hielo y coro

- `sim/paint.ts`: la onda de la Slime Rosa (`PaintWave`) corre a ras de suelo o de agua y al chocar explota, deja un charco de veneno o hiela. Sobre el agua, la azul va dejando placas (`Floe`): cuerpos físicos de verdad que duran nueve segundos.
- `Enemy.freeze` mete a cualquier enemigo en un cubo sólido que se puede pisar. A los de élite solo los frena.
- `sim/choir.ts`: las ranas (`croaker`) cantan, escuchan y repiten. Las toca un golpe, un proyectil, una onda o un salto encima.
- **Rendijas** (`crack`): puerta que solo cruza quien tiene `kit.soft`. Cada puerta que sella un tesoro va en `GATES` (`sim/props.ts`) y su tesoro, en `SEALED` (`data/story.ts`): de ahí saca la brújula lo que falta.

## Electricidad, chatarra y el Mecha Goblin

- `sim/tesla.ts`: `shock` (descarga, con la mitad más si el enemigo está manchado de pintura: `Enemy.paintT`), `numb` (paralizar, nunca a un jefe), `arcs` (rayos en cadena) y la esfera `Orb`.
- `sim/kits/metal.ts`: el Slime Metálico. `zip`, `ball`, `wave` y `cling` son estados que mueven el cuerpo; `coil` es la esfera reabsorbida. `kit.live` abre las puertas `volt`, igual que `kit.soft` abre las rendijas.
- `render/metal-view.ts` dibuja sus brazos elásticos fuera del esqueleto (el puño puede estar a cuatro metros) y `Bolts`, todos los rayos del juego en una sola malla. Cualquiera puede pedir uno con el suceso `zap` y su campo `to`.
- `sim/enemies/scrap.ts`: `Mecha.habit()` clasifica cada golpe en magia, cerca o lejos; `learn()` elige la defensa y `reboot()` la quita. `note` y `speech` son lo que enseña la interfaz. Una sala con `boss` esconde el rótulo normal y usa la barra grande.
- `sim/enemies/thorn.ts`: las zarzas (`Bramble`) son sólidas (`solid`), y por eso `Game.sector` mira su cara y no su centro. El fuego pasa de una a otra en `pass()` y llega a los corazones con `props.scorch`. Un punto de aparición con `fuse` rebrota junto a ti; con `unless`, desaparece con su marca.
- **La bruja** (`Witch`) mueve la jaula (`Cage`) y al aliado (`FencerAlly`). `finale` es lo que la escena final anima. Quien ponga `boss` en un enemigo tiene barra grande con `note`, `speech` y `rage`.
- `sim/kits/duelist.ts`: el Esgrimista. `kit.piercing` abre las puertas `thornlock`. `render/thorn-view.ts` dibuja a todos los del bosque y `ThornFx` lo que va suelto (lianas, avisos y brotes).
- `sim/enemies/volcano.ts`: lagarto, gólem, hiena y el Gran Lagarto (`FatLizard`). `balled` decide cuándo lo paran las placas, `rocks` y `rings` son lo que cae y lo que corre por el suelo, y `douse` lo apaga. No muere al acabarse la vida: `finale` lo lleva rodando hasta su rincón. Un jefe nuevo con medidas propias debe quedar fuera del reparto de `createEnemy`, que da a los de élite la vida de otro.
- `sim/kits/wolfdragon.ts`: el Lobo-Dragón. `heat` y `fury` son el calor de las garras, `flame` el lanzallamas, `pounce` y `hold` la zarpada, y `climb` la pared (`clawwall`) por la que trepa. `render/wolf-view.ts` le pone hocico, cuernos, cola, alas y las posturas a cuatro patas.
- `sim/cart.ts`: la vagoneta. Mientras `player.cart` existe, manda ella: la vía es `RAIL`, los tramos rotos `GAPS` y los faroles `LAMPS`.
- **Farallones** (`placer().tower`): pared arañada, cofre `garra-<id>` y saliente, uno por tierra. Las pruebas de alcance los dan por sellados.
- La máquina parada del taller es un objeto (`mecha`), no el enemigo: mientras existe el enemigo, el objeto se oculta. Los dos comparten las piezas de `render/mecha-model.ts`.
- **Burbujas** (`bubblesOf`), **circuito** (`hoops`, tiempo en `LAP`) y **bobinas** (`coilLive`) viven en `sim/props.ts`. Si cambias `TRACK`, `tests/slimes.test.ts` da la vuelta montado y a pie y dice cuánto se tarda.

## Conversaciones y descanso

- **Puesta en escena** (`sim/stage.ts`): `Story.stage` decide quién está de pie en un diálogo y desde dónde se le mira. Si habla un compañero, `place()` lo coloca junto al protagonista. `compose()` prueba varios encuadres y descarta los que tapa una pared, otro personaje o un sombrero (`HATS`), y los que cruzarían la línea entre los dos bandos. De un bando a otro se corta; dentro del mismo, la cámara se desliza.
- Una escena manda con `shot`. Con `reply: true`, si contesta alguien del equipo se le mira a él. Para una voz sin cuerpo (tras una puerta), di de dónde sale con `stage.voice`.
- **Descanso** (`sim/idle.ts`, nombres y canciones en `data/idles.ts`): `solo` es la animación de pie; `seats` y `show`, la mesa. `beat()` emite lo que suena y chispea. Las posturas están en `render/idle-pose.ts` y lo que saca cada uno, en `render/idle-props.ts`.
- `render/crew.ts` dibuja al resto del equipo, sentado, actuando o conversando, con los mismos cuerpos que usa el protagonista.

## La Calamidad

- `render/calamity.ts` es el modelo completo, con las medidas y los colores de `calamity-art.js` de RE·IMAGE: ojo en círculo perfecto, dos ruedas con ojos, alas de fuego rotas, corona, tentáculos, círculos con runas y líquido negro. `Mien` lo gobierna (tono, forma de la pupila según la fase, párpados, alas, grietas), listo para el combate final. **Nunca parpadea.**
- `CalamitySky` lo dibuja en una textura aparte y `sky.ts` la compone: `veil` es el velo de diario, detrás de las nubes; `reveal`, la aparición entera, por delante. `doom` tiñe el cielo y la luz del mundo.
- `Story.gaze` (0…1) dice cuánto se ha fijado en vosotros. `stare()` es la escena del presagio; para lanzarla al acabar algo, pon el texto en `due` y espera sola a que no haya peligro.
- `render/intro-stage.ts` monta los decorados de la introducción.
- Poseídos: `Enemy.possess()`. Quién lo está sale de la posición de cada criatura y de `Story.dread`, así que no cambia al recargar.

## Posturas

Una postura (`render/pose.ts`) dice dónde están manos y pies; la cinemática inversa dobla codos y rodillas. Los brazos respetan tres reglas, comprobadas en `tests/calamidad.test.ts`: detrás del cuerpo van estirados y hacia abajo, con la mano alta el codo cae, y con la mano baja el codo nunca llega al hombro. Para balanceos usa `arm(hombro, codo)`, que trabaja con ángulos. Al crear posturas de combate parte de `STANCE`.

El arma (`bx, by, bz`) sale siempre por el lado del pulgar. Con el brazo colgando, el pulgar mira hacia delante: si pides la punta hacia atrás, la mano se gira del revés. Solo puede ir atrás siguiendo la línea del brazo, como en el dash. La prueba del agarre lo mide.

En los golpes, `shoulder()` gira el hombro del brazo armado: el codo da vueltas alrededor de la línea hombro-mano hasta que la mano empuña el arma sin torcerse. Lo usan también los enemigos y los vecinos. Al crear un golpe desde arriba, deja que la hoja cuelgue hacia atrás más que el antebrazo (`an` cerca de 2,9). Si el pecho va girado, calcula «al frente» descontando ese giro, como `ahead()` en el Esgrimista.

## Modos de arranque

`core/mode.ts` decide si la página arranca en la historia, el campo de pruebas, el editor o la prueba de un bioma (`data/trials.ts`). El modo se recuerda en la pestaña y se recarga, en vez de cambiar la dirección: así funciona también dentro de otra página. Al añadir un bioma, añade su prueba a `TRIALS`; `tests/pantano.test.ts` comprueba que empieza en suelo firme y con su misión a la vista.

## Mapa

`ui/map-art.ts` pinta una lámina por región (960 × 960) a partir del color y la altura del suelo. La usan el mapa del menú, que la pide entera con `get`, y el de pantalla, que la va pintando con `step` a 1,5 ms por cuadro mientras te acercas. `ui/minimap.ts` dibuja el círculo: `C.map.mode` es `fijo` (norte arriba), `gira` (arriba es hacia donde miras) o `no`. Las cuentas están en `ui/map-math.ts` y tienen sus pruebas en `tests/mapa.test.ts`.

## Enfoque y cámara

`Game.updateFocus` decide diez veces por segundo quién participa en la pelea (`threats`) y a quién se apunta (`focus`). Puntúa distancia, dirección pedida, si está atacando y si ya lo has golpeado, y favorece al que ya estaba enfocado para que no baile. Solo hay `focus` mientras dura `aimT`: lo pone `engage()` (atacar con alguien cerca) o `beside()` (un rato junto al mismo enemigo). `render/aura.ts` lo dibuja copiando la malla del contorno, con el color `aura` del ambiente. `lock` es otra cosa: el enemigo fijado a mano, que siempre manda. Los ataques usan `aimTarget` (lo que tienes delante y, si no hay nada, el enfoque).

`FollowCamera` recibe la pelea (`foes`, `focus`) o un punto de interés (`interest`, la anilla del gancho) y mezcla el encuadre con pesos suaves. Con el ratón (`free`) solo acompaña: nunca gira mientras lo mueves.

Con una pared a la espalda (`FollowCamera.climb`), en vez de pegarse al personaje, la cámara sube por la pared y mira desde arriba. Si además hay un enemigo delante, `flank()` la abre al lado con más sitio para ver la pelea de perfil; con el ratón en la mano no se mueve sola. La superficie del agua también la frena (`GameView.overWater`).

Al final de todo, `leash()` gira la mirada lo justo para que el personaje nunca salga de la imagen, por estrecha que sea la sala. Todo mueble alto debe ser sólido: si no, la cámara se mete dentro.

Los esquemas de teclas están en `SCHEMES` (`core/controls.ts`). Los botones del ratón son teclas normales llamadas `Mouse0`, `Mouse1` y `Mouse2`.

## Rendimiento

- **Nada se compila en partida.** `GameView.warm` dibuja una vez todo lo que puede aparecer mientras carga. El número de luces es fijo: los objetos que brillan usan `Glow` y `PropsView` mueve dos luces reales a los más cercanos. Añadir una `PointLight` suelta provocaría un tirón.
- **Pocos dibujos.** Lo quieto se funde en una malla por sector. Los árboles lejanos van en una malla por especie. Las mesas y los proyectiles comparten modelo.
- **Detalle por distancia** (`detail.ts`): sin contorno a partir de 24 m, sin sombra a partir de 34 m, y animación a saltos de lejos o fuera de la imagen.
- **Modelos reciclados** (`GameView`): solo tienen modelo los enemigos a menos de 72 m, y al soltarlo pasa a otro del mismo tipo. `STOCK` dice cuántos se preparan de cada uno: **un enemigo nuevo debe estar en esa lista**, que también sirve para precalentar su sombreador. `once()` (`geometry.ts`) memoriza geometrías: cada cuerpo y cada cabeza se esculpen una sola vez.
- **Hierba donde se mira:** el corro de hierba se adelanta hacia donde apunta la cámara, con menos matas para el mismo efecto.
- **Regiones bajo demanda:** solo se construyen las que están a menos de 150 m.
- **Descarga por partes** (`vite.config.ts`): física, motor y juego van en archivos distintos.
- **Copas con sombra:** toda malla con `leafMaterial()` que proyecte sombra necesita `leafDepth()`; si no, la sombra sale mal y se compila un sombreador en plena partida.
- **Lo que no se ve no se calcula:** la distancia de dibujo sigue a la niebla y el cielo se pinta el último.
- **Resolución dinámica** (`GameView.adapt`): de 100 a 60 % según el tiempo de cuadro. Si bajarla no ayuda, la devuelve.

`?rapido` se salta la preparación inicial, para desarrollo.

- **Fuera de la vista no se dibuja.** Suelo, árboles, hierba y construcciones van en trozos con su esfera; three descarta los que no entran en el cono de la cámara, los árboles lejanos se filtran por rumbo y `Buildings.cull` quita lo que ya tapa la niebla.
- **Montar una tierra va por pasos** (`yield`): si un edificio nuevo tarda más de unos 30 ms, hacerlo generador como `thornhall`. Cada planta de la decoración se modela solo si hace falta y se comparte (`PLANTS`).
- **Las tierras lejanas se sueltan.** `OpenWorld.tidy` mantiene montadas 3, 4 o 5 (calidad baja, media, alta; dos más si el equipo tiene 8 GB o más) y libera geometrías y texturas de la más lejana. Los materiales se quedan para no recompilar sombreadores al volver.

## Equipo, puertas y salas

- **Quién viaja:** `story.roster` son todos los que se han unido y `player.team`, los tres del equipo. Se cambia con `story.pickTeam()` junto a una mesa y se guarda en la partida.
- **Monturas:** `kits/ride.ts` tiene la dirección, la velocidad y la esquiva (`dodge`) comunes; cada kit guarda la suya (`skate`, `rocket`, `hover`, `surf`) y `kit.riding` dice si hay alguna. Los modelos están en `render/rides.ts`. `TREE_GAP` separa los árboles para que quepan: respétalo al crear regiones.
- **Gancho:** `aim()` elige solo; `sight()` usa la mira de la cámara (`game.sight`); `hurlAt()` decide contra qué se lanza lo capturado.
- **Brújula:** `sim/compass.ts`. Un tesoro tras una puerta de habilidad debe estar en `SEALED` (`data/story.ts`).
- **Zonas:** `sim/zone.ts` son los charcos de ácido y los vapores.
- **Relevo:** `Player` es uno solo y cambia de `Kit`. Guarda la vida de quien descansa en `bench` y quién ha caído en `ko`. Movimiento, magia y cámara son comunes.
- **Puertas de habilidad:** objetos `rubble`, `web`, `slab` y `rust`. Un `blast()` con la fuente adecuada (`bomba`, `fuego`, `tierra`, `acido`) las abre. `veil` se abre al tocarlo con piel etérea; `portcullis` y `mist`, desde la historia. Al abrirse dejan la marca `gate:<id>`. Una prueba comprueba con el explorador que sin habilidad no se llega a nada de lo sellado y que con ella se llega a todo.
- **Semillas de luz:** `sim/seeds.ts`. Una `seed` y un `lantern` con el mismo `id` forman pareja; `v` son los segundos que dura. Al encender el farol queda `farol:<id>`, y desaparecen los enemigos con `unless: 'farol:<id>'`.
- **Hadas del corro:** objetos `racer` con una vuelta cerrada en `path`; la persecución está en `props.ts`.
- **Duelos:** una sala con `needs` no se cierra sin esa marca y, si además lleva `text`, perderla no tumba al equipo (`Arenas.yield`).
- **Salas de desafío:** una `ArenaDef` en el nivel (centro, radio y oleadas). `sim/arena.ts` cierra, manda enemigos y deja `arena:<id>`. Si cae el equipo, se reinicia.

## Editor

`data/extras.ts` define las piezas. `readExtras` valida lo guardado o importado y `applyExtras` lo convierte en piezas normales del nivel antes de crear la partida, así que física, enemigos y dibujo no saben que vienen del editor. `editor/models.ts` monta cada pieza con los modelos del juego. Para añadir una pieza: su ficha en `PIECES` y su caso en `applyExtras`.

`?probar` juega con el equipo completo y sin guardar.

## Esqueleto y animación

La cabeza (`render/head.ts`) se esculpe por código: anchura, frente y nuca por altura, más un relieve mínimo de cuencas, nariz, labios y mentón. La piel es lisa a propósito: los detalles pintados ensucian la cara a la distancia de juego. Ojos, párpados, cejas y boca son piezas con volumen; no hay texturas. Los rasgos de cada cual están en `face`, en `data/looks.ts`, y hay cuatro expresiones: `normal`, `fierce`, `pain` y `calm`.

`render/skeleton.ts` define un esqueleto humanoide de 35 huesos: 21 del cuerpo y 14 de capa y bufanda. Las familias (media, alta, robusta, menuda) cambian proporciones, no huesos, y todos comparten animaciones. El Espadachín usa la media y el tirador la menuda.

Una postura (`render/pose.ts`) dice dónde van manos, pies, cadera, columna y hoja. La cinemática inversa dobla codos y rodillas, y el paso de una postura a otra se suaviza solo. Para una animación nueva basta con pedir otra postura en `player-view.ts`.

La malla se genera por código en `humanoid.ts`. Si más adelante se usan modelos GLB, tienen que respetar los nombres de `BONES`.

## Añadir cosas

- **Una región:** un archivo en `data/` con su altura, pintura, agua y piezas; en el borde, su altura debe coincidir con la de la vecina. Súmala en `buildWorld()`, dale ambiente en `open-world.ts` y música en `main.ts`. Las pruebas miden la junta y buscan sitios inalcanzables o vacíos; sigue el ejemplo de `tests/valle.test.ts`. Los identificadores (cofres, puertas, campamentos) son únicos en todo el mundo: lo comprueba `tests/mundo.test.ts`.
- **Un número ajustable:** ponlo en `CONFIG` y añade su línea en `TUNABLES`.
- **Un enemigo:** una clase en `sim/enemies/types.ts`, su vista en `render/enemy-view.ts` y su aparición en el nivel.
- **Un personaje:** un `Kit` nuevo, un aspecto en `data/looks.ts` y sus posturas.
- **Un vecino:** su ficha en `world.ts`, sus frases en `VILLAGERS`, su aspecto en `looks.ts` y su postura en `npc-view.ts`.
- **Un objeto:** un tipo en `PropDef`, su lógica en `props.ts` y su modelo en `props-view.ts`.
- **Un sonido o efecto:** emite un `GameEvent` y recógelo en `sounds.ts` o `effects.ts`.
