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
| `src/data` | `config.ts` (todos los números y el panel de ajustes), `looks.ts` (aspecto de personajes), `world.ts` (el mundo) y `story.ts` (textos) |
| `src/sim` | Física, nivel, jugador, enemigos, proyectiles, objetos (`props.ts`), historia (`story.ts`), partida (`progress.ts`) y `Game`, que lo une todo |
| `src/sim/kits` | Lo propio de cada personaje. Hoy, `swordsman.ts` |
| `src/render` | Mundo, modelos, animación y efectos |
| `src/audio` | Sintetizador y música copiados de RE·IMAGE, y `sounds.ts`, que une sucesos con sonidos |
| `src/ui` | `ui.ts` (portada, HUD, menús, ajustes, táctil) y `story-ui.ts` (diálogos, misiones, mapa, tienda) |
| `tests` | Pruebas con `node:test`. `util.ts` tiene `Bench`, una partida que se maneja por código |

## Convenciones

- Metros y segundos. 24 píxeles de RE·IMAGE son 1 metro.
- `y` es arriba. Con giro 0 se mira a `+z`, y la derecha del personaje es `-x`.
- La simulación avanza a pasos fijos de 1/60 s; al dibujar se interpola entre dos pasos.
- `general.speed` (0,8, como en RE·IMAGE) escala el tiempo de la acción sin cambiar las alturas de salto.
- Lo aleatorio de la simulación pasa por `Game.rng`, que tiene semilla.
- TypeScript sin `enum` ni propiedades en constructores: Node ejecuta los `.ts` directamente.

## El mundo

`data/world.ts` describe todo el escenario: el terreno es una función de altura, y encima van edificios, árboles, objetos, vecinos y enemigos. La física y el dibujo leen esos mismos datos. **+z es el este y +x el norte.**

- **Suelo** (`render/ground.ts`): 64 sectores con tres niveles de detalle y el color pintado una vez en una textura. La hierba la coloca el sombreador alrededor del jugador.
- **Árboles** (`render/trees.ts`): las copas son cartas que miran a la cámara. De lejos se usan menos y más grandes. Lo que tapa al personaje se vuelve de trama.
- **Ambiente** (`render/open-world.ts`): luz, niebla y cielo se mezclan según la zona.

`tests/explorador.ts` recorre el mundo con los saltos del personaje y avisa si algo queda inalcanzable. Otra prueba camina de la aldea a la salida y escala el Gran Árbol. Pásalas siempre que muevas algo.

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

## Esqueleto y animación

`render/skeleton.ts` define un esqueleto humanoide de 35 huesos: 21 del cuerpo y 14 de capa y bufanda. Las familias (media, alta, robusta, menuda) cambian proporciones, no huesos, y todos comparten animaciones. El Espadachín usa la media y el tirador la menuda.

Una postura (`render/pose.ts`) dice dónde van manos, pies, cadera, columna y hoja. La cinemática inversa dobla codos y rodillas, y el paso de una postura a otra se suaviza solo. Para una animación nueva basta con pedir otra postura en `player-view.ts`.

La malla se genera por código en `humanoid.ts`. Si más adelante se usan modelos GLB, tienen que respetar los nombres de `BONES`.

## Añadir cosas

- **Un número ajustable:** ponlo en `CONFIG` y añade su línea en `TUNABLES`.
- **Un enemigo:** una clase en `sim/enemies/types.ts`, su vista en `render/enemy-view.ts` y su aparición en el nivel.
- **Un personaje:** un `Kit` nuevo, un aspecto en `data/looks.ts` y sus posturas.
- **Un vecino:** su ficha en `world.ts`, sus frases en `VILLAGERS`, su aspecto en `looks.ts` y su postura en `npc-view.ts`.
- **Un objeto:** un tipo en `PropDef`, su lógica en `props.ts` y su modelo en `props-view.ts`.
- **Un sonido o efecto:** emite un `GameEvent` y recógelo en `sounds.ts` o `effects.ts`.
