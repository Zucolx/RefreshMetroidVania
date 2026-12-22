# RE·IMAGE 3D

Versión 3D de mundo abierto de *Metroidvania RE·IMAGE: El Ojo de la Calamidad*. Three.js para dibujar, Rapier para la física y TypeScript.

**Estado: fase 2.** Se juega el inicio de la historia en Brisaclara y el Bosque mágico, un solo mundo sin cortes: dos misiones completas, cofres y secretos, mesas de descanso, mapa, tienda y partida guardada. El campo de pruebas gris de la fase 1 sigue en la portada. El plan completo está en [`docs/PLAN-3D.md`](docs/PLAN-3D.md).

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
| Hablar, abrir, sentarse; si no hay nada cerca, poción | Z | Y |
| Magia | V | RB |
| Escudo estelar | F | RT |
| Cambiar personaje (fase 3) | S | LB |
| Enfoque | A | LT |
| Cámara | Q y W, o arrastrar el ratón | Stick derecho |
| Mapa y menú · pausa · ajustes · reaparecer | Intro · Esc · Tab · R | View · Menu · — · — |

**Enfoque** hace dos cosas. Un toque fija al enemigo más cercano o, si no hay ninguno, centra la cámara. Mantenido, cambia lo que hacen las demás teclas: golpe alto o hacia abajo (C), escudo mágico (V), explosión (F) y salto alto (X).

Todo se puede reasignar en *Controles*. La lista de técnicas está en el menú (Intro).

## Qué se puede hacer

- **Historia:** los amigos de la taberna, «El que recuerda» (despertar tres raíces de luz y conseguir el amuleto de agua) y el encargo del alquimista.
- **Explorar:** 8 cofres, 4 fragmentos de corazón, 3 de maná y una partitura. Hay campamentos, campanas, luces que seguir, setas saltarinas y una corriente de aire. Las copas del Gran Árbol se escalan.
- **Enemigos del bosque:** el treant se camufla de arbusto y sus bayas se devuelven de un tajo; la araña enreda; el hada roba maná.
- **Mesas:** al sentarte recuperas vida y maná, se guarda la partida, se descubre el mapa y puedes viajar allí desde el menú.

La partida se guarda sola al descansar, al terminar una escena y al recoger tesoros. Si el juego va lento, baja la calidad por su cuenta (se puede desactivar en *Opciones*).

## Panel de ajustes (Tab)

Cambia en vivo la velocidad, los saltos, la espada, la cámara y los enemigos mientras juegas. Trae dos puntos de partida: *3D recomendado* y *Cifras de RE·IMAGE*, que son las del 2D pasadas a metros. *Copiar valores* deja los números en el portapapeles.

## Versión 2D anterior

El laboratorio 2D que había aquí está completo en la rama `claude/great-noether-6u6e6f`.

## Android y Steam

[`platforms/android`](platforms/android/README.md) y [`platforms/steam`](platforms/steam/README.md) empaquetan `dist/`. Aún no se han probado con la versión 3D.
