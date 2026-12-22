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
| `src/data` | `config.ts` (todos los números y el panel de ajustes) y `looks.ts` (colores de personajes) |
| `src/sim` | Física, nivel, jugador, enemigos, proyectiles y `Game`, que lo une todo |
| `src/sim/kits` | Lo propio de cada personaje. Hoy, `swordsman.ts` |
| `src/render` | Mundo, modelos, animación y efectos |
| `src/audio` | Sintetizador y música copiados de RE·IMAGE, y `sounds.ts`, que une sucesos con sonidos |
| `src/ui` | Portada, HUD, menús, panel de ajustes y controles táctiles (DOM) |
| `tests` | Pruebas con `node:test`. `util.ts` tiene `Bench`, una partida que se maneja por código |

## Convenciones

- Metros y segundos. 24 píxeles de RE·IMAGE son 1 metro.
- `y` es arriba. Con giro 0 se mira a `+z`, y la derecha del personaje es `-x`.
- La simulación avanza a pasos fijos de 1/60 s; al dibujar se interpola entre dos pasos.
- `general.speed` (0,8, como en RE·IMAGE) escala el tiempo de la acción sin cambiar las alturas de salto.
- Lo aleatorio de la simulación pasa por `Game.rng`, que tiene semilla.
- TypeScript sin `enum` ni propiedades en constructores: Node ejecuta los `.ts` directamente.

## Esqueleto y animación

`render/skeleton.ts` define un esqueleto humanoide de 35 huesos: 21 del cuerpo y 14 de capa y bufanda. Las familias (media, alta, robusta, menuda) cambian proporciones, no huesos, y todos comparten animaciones. El Espadachín usa la media y el tirador la menuda.

Una postura (`render/pose.ts`) dice dónde van manos, pies, cadera, columna y hoja. La cinemática inversa dobla codos y rodillas, y el paso de una postura a otra se suaviza solo. Para una animación nueva basta con pedir otra postura en `player-view.ts`.

La malla se genera por código en `humanoid.ts`. Si más adelante se usan modelos GLB, tienen que respetar los nombres de `BONES`.

## Añadir cosas

- **Un número ajustable:** ponlo en `CONFIG` y añade su línea en `TUNABLES`.
- **Un enemigo:** una clase en `sim/enemies/types.ts`, su vista en `render/enemy-view.ts` y su aparición en el nivel.
- **Un personaje:** un `Kit` nuevo, un aspecto en `data/looks.ts` y sus posturas.
- **Un sonido o efecto:** emite un `GameEvent` y recógelo en `sounds.ts` o `effects.ts`.
