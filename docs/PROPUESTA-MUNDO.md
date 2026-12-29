# Propuesta: un mundo sin muros de tierra

Estado: **hecho** (diciembre de 2026), con los tres pasos a la vez. Cómo funciona está en `ARCHITECTURE.md`, «El continente». Lo que sigue es la propuesta tal como se escribió.

## Qué pasa hoy

- Diez tierras cuadradas de 384 m en rejilla. `ridge()` (`src/data/terrain.ts`) levanta 26–38 m de roca desde unos 44 m antes de cada borde.
- Entre dos vecinas hay 88 m de roca y un paso de unos 26 m con una puerta. Del 26 al 34 % de cada tierra es pared (Puerto Salitre, 1 %).
- Lo de dentro está apretado: la mediana a la cosa más próxima va de 4,5 m (Espinoso) a 10 m (Páramo).

## Orden propuesto

1. **Abrir las fronteras** sin mover nada: los 88 m de roca pasan a ser campo con un obstáculo natural en medio. De una en una, empezando por las tres de Brisaclara.
2. **Repartir las cosas** al abrir cada frontera: una cuarta parte de campamentos y cofres sueltos pasa a la franja, más una sorpresa propia y una silueta lejana por tierra.
3. **Separar las tierras** unos 100 m más, sin rejilla y con un borde del mundo natural (costa, sierra lejana o niebla). Hay coordenadas absolutas en más de 40 archivos, así que se decide después de caminar por el paso 1.

## Fronteras

Las marcas de historia y quién abre cada paso no cambian.

| Frontera | Qué separa | Qué cierra hasta que toca |
|---|---|---|
| Brisaclara – Claro | Vaguada con arroyo y bosque | Niebla que te devuelve por donde entraste (`gate:claro`) |
| Brisaclara – Valle | Cañón con río y bancales | El rastrillo del puente, único paso (`gate:valle`) |
| Brisaclara – Fragua | Pedregal en gradas | El derrumbe de la cañada (`gate:fragua`) |
| Claro – Espinoso | Zarzal | El Esgrimista abre el sendero (`gate:bosque`) |
| Valle – Espinoso | El mismo zarzal; hoy no hay paso | A la vez que el del Claro |
| Claro – Pantano | Ciénaga ancha | El puente hundido (`gate:pantano`) |
| Pantano – Slimes | Canal de vertidos y dique bajo | El portón del taller (`gate:taller-puerta`) |
| Fragua – Páramo | Grieta con lava | La brecha del volcán y el portón de huesos |
| Páramo – Puerto | Acantilado y dunas | La niebla marina y el farol del arco (`gate:puerto`) |
| Valle – Teatro | Barbecho y avenida de carteles | La cochera del castillo |

## Lo que enseñó el ensayo (Brisaclara – Claro)

- Cambios: en `world.ts` y `glade.ts` el borde `e` deja de contar el lado compartido, las dos llaman a `hollow()` y desaparece el edificio `passage` de la salida.
- Las dos mallas casan (0,005 m de diferencia máxima en la junta). Se cruza a pie en cualquier punto probado, no solo por el camino: 106 m en unos 15 s.
- Triángulos: +16 % a pie y +3 % desde el aire. No se ha medido en una tarjeta gráfica real.
- Al quitar la cresta el horizonte puede quedar vacío: hacen falta siluetas de las tierras lejanas.
- **Sin resolver:** la niebla que devuelve, y que nadie rodee el obstáculo planeando, trepando o nadando antes de tiempo.

```ts
export const brook = (x: number) => 192 + 10 * Math.sin(x * 0.028 + 0.6) + 4 * Math.sin(x * 0.075);
export function hollow(x: number, z: number, h: number): number {
  const open = smooth(clamp((158 - Math.abs(x)) / 26, 0, 1)); if (open <= 0) return h; const u = Math.abs(z - brook(x)), n = noise(x / 13, z / 13);
  let q = lerp(h, 3.6 + n * 1.6 + u * 0.045, smooth(clamp((52 - u) / 34, 0, 1)) * open); q = lerp(q, 0.9, smooth(clamp((7.2 - u + n * 2.4) / 5, 0, 1)) * open); return q;
}
```
