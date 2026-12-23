# RE·IMAGE 3D

Versión 3D de mundo abierto de *Metroidvania RE·IMAGE: El Ojo de la Calamidad*. Three.js para dibujar, Rapier para la física y TypeScript.

**Estado: fase 3.** Brisaclara y el Bosque mágico con el equipo completo: Espadachín, Maga y Artificiero se relevan en pleno combate, cuatro amuletos abren zonas selladas, hay dos salas de desafío, mejoras de armas y un editor para añadir tus propias piezas al mundo. El campo de pruebas gris de la fase 1 sigue en la portada. El plan completo está en [`docs/PLAN-3D.md`](docs/PLAN-3D.md).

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
| Especial: escudo, hadas o gancho | F | RT |
| Relevo: siguiente · con enfoque, el anterior | S | LB |
| Enfoque | A | LT |
| Cámara | Q y W, o arrastrar el ratón | Stick derecho |
| Mapa y menú · pausa · ajustes · reaparecer | Intro · Esc · Tab · R | View · Menu · — · — |

**Enfoque** hace dos cosas. Un toque fija al enemigo más cercano o, si no hay ninguno, centra la cámara. Mantenido, cambia lo que hacen las demás teclas: golpe alto o hacia abajo (C), escudo mágico (V), explosión (F) y salto alto (X).

Todo se puede reasignar en *Controles*. La lista de técnicas de cada personaje está en el menú (Intro).

## El equipo

| | Espadachín | Maga | Artificiero |
|---|---|---|---|
| Vida | 100 | 85 | 110 |
| Ataque (C) | Espada, tres golpes | Chispas a distancia | Cadena larga |
| Cargado (C mantenida) | Media luna | Mariposas que persiguen | Bomba rebotadora |
| Enfoque + C en el aire | Golpe abajo que rebota | Viento bajo los pies | Bomba que impulsa |
| Especial (F) | Escudo que se lanza | Dos hadas: una cura, otra ataca | Gancho a anillas, muros y enemigos |
| Dash a toda velocidad | Patineta de escudo | Rastro de mariposas | Carrera cohete |

Cada uno tiene su vida y se recupera despacio mientras descansa. Si uno cae, entra el siguiente; solo se pierde si caen los tres.

## Qué se puede hacer

- **Historia:** los amigos de la taberna, «El que recuerda» (despertar tres raíces de luz y conseguir el amuleto de agua) y el encargo del alquimista. Con el equipo completo: «La brisa dormida», «La cantera muda», «Lo que teje la oscuridad» y «Suelo hueco».
- **Mejorar para llegar más lejos:** la bomba abre la cantera, el fuego quema la telaraña del nido, la tierra rompe el suelo agrietado y el viento permite planear.
- **Salas de desafío:** la Forja fría y el Nido de la Tejedora se cierran y mandan tres oleadas.
- **Yunque de Dura:** sube a cada personaje a ★★ y ★★★ con monedas o con una gema estelar.
- **Explorar:** 14 cofres, 8 fragmentos de corazón, 5 de maná, 2 gemas y una partitura. Hay campamentos, campanas, luces que seguir, setas saltarinas y una corriente de aire. Las copas del Gran Árbol se escalan.
- **Enemigos del bosque:** el treant se camufla de arbusto y sus bayas se devuelven de un tajo; la araña enreda; el hada roba maná.
- **Mesas:** al sentarte recuperas vida y maná, se guarda la partida, se descubre el mapa y puedes viajar allí desde el menú.

La partida se guarda sola al descansar, al terminar una escena y al recoger tesoros. Si el juego va lento, baja la calidad por su cuenta (se puede desactivar en *Opciones*).

## Editor del mundo

Se abre desde la portada. Eliges una pieza a la izquierda (árboles, bloques, anillas, setas, cofres, carteles, enemigos…), tocas el suelo y la ajustas a la derecha. *Probar aquí* juega desde ese punto con los tres personajes y sin tocar tu partida. Lo que pongas aparece también en la partida normal.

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
