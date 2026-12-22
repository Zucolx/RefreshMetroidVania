# RE·IMAGE 3D

Versión 3D de mundo abierto de *Metroidvania RE·IMAGE: El Ojo de la Calamidad*. Three.js para dibujar, Rapier para la física y TypeScript.

**Estado: fase 1.** Hay un campo de pruebas gris con el Espadachín completo y tres enemigos, para afinar la sensación antes de construir el mundo. El plan completo está en [`docs/PLAN-3D.md`](docs/PLAN-3D.md).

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

Con `pnpm dev` en marcha, http://localhost:5173/tools/visor.html abre un visor de modelos para desarrollo.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Moverse | Flechas | Stick izquierdo o cruceta |
| Saltar | X | A |
| Atacar | C | X |
| Dash | D | B |
| Usar mesa o poción | Z | Y |
| Magia | V | RB |
| Escudo estelar | F | RT |
| Cambiar personaje (fase 3) | S | LB |
| Enfoque | A | LT |
| Cámara | Q y W, o arrastrar el ratón | Stick derecho |
| Menú · pausa · ajustes · reaparecer | Intro · Esc · Tab · R | View · Menu · — · — |

**Enfoque** hace dos cosas. Un toque fija al enemigo más cercano o, si no hay ninguno, centra la cámara. Mantenido, cambia lo que hacen las demás teclas: golpe alto o hacia abajo (C), escudo mágico (V), explosión (F) y salto alto (X).

Todo se puede reasignar en *Controles*. La lista de técnicas está en el menú (Intro).

## Panel de ajustes (Tab)

Cambia en vivo la velocidad, los saltos, la espada, la cámara y los enemigos mientras juegas. Trae dos puntos de partida: *3D recomendado* y *Cifras de RE·IMAGE*, que son las del 2D pasadas a metros. *Copiar valores* deja los números en el portapapeles.

## Versión 2D anterior

El laboratorio 2D que había aquí está completo en la rama `claude/great-noether-6u6e6f`.

## Android y Steam

[`platforms/android`](platforms/android/README.md) y [`platforms/steam`](platforms/steam/README.md) empaquetan `dist/`. Aún no se han probado con la versión 3D.
