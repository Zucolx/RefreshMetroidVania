// Qué salas del Gran Teatro se ven ahora mismo. Desde la sala de la cámara se
// mira por cada hueco (puerta, escalera, escotillón, embocadura) y solo se dibuja
// lo que asoma por él. Con las puertas cerradas al exterior, fuera no se pinta nada.
import type * as THREE from 'three';
import { portals, PortalSight, type Portal } from './portal-sight.ts';
import type { V3 } from '../core/math.ts';
import { fromTheater, HOLES, roomAt, STAGEHOUSE, TDOORS, TL, TP, type Room } from '../data/theater.ts';
import type { Hall } from './theater-view.ts';

export type Cell = Hall | 'fuera';
const HALL_OF: Record<Room, Hall> = { vestibulo: 'frente', patio: 'patio', escenario: 'escena', telares: 'escena', bastidores: 'oeste', ensayo: 'este', sotano: 'sotano' };
export const cellAt = (p: V3): Cell => { const r = roomAt(p); return !r ? 'fuera' : r === 'escenario' && p.y < STAGEHOUSE.y + 0.9 ? 'sotano' /* el hueco bajo las tablas es ya sótano */ : HALL_OF[r]; };
const { inZ, inX, inY } = portals<Cell>(fromTheater);
const D = TDOORS;
/** Los huecos entre salas: los mismos que abren los muros en data/theater.ts. */
export const PORTALS: Portal<Cell>[] = [
  inZ('fuera', 'frente', TP.front, D.front), inZ('frente', 'patio', TP.mid, D.hall), inZ('frente', 'patio', TP.mid, D.gallery), inZ('patio', 'escena', TP.mouth, D.mouth),
  inX('patio', 'oeste', -TP.x, D.west), inX('patio', 'oeste', -TP.x, D.sewing), inX('patio', 'este', TP.x, D.east), inX('escena', 'oeste', -TP.x, D.stage), inX('escena', 'oeste', -TP.x, D.loft),
  inY('escena', 'sotano', TL.stage, HOLES.hatch), inY('oeste', 'sotano', TL.hall, HOLES.down),
];
export class TheaterSight extends PortalSight<Cell> {
  /** ¿Está la cámara lo bastante cerca para que importe? */ on = false; /** Sala de la cámara. */ here: Cell = 'fuera';
  constructor() { super(PORTALS); this.seen.add('fuera'); }
  update(cam: THREE.PerspectiveCamera, who: V3): void {
    const c = cam.position; this.on = Math.hypot(c.x - STAGEHOUSE.x, c.z - STAGEHOUSE.z) < 120; this.seen.clear(); this.here = this.on ? cellAt(c) : 'fuera'; if (!this.on) { this.seen.add('fuera'); return; }
    // La cámara se ha metido en un muro mientras tú sigues dentro: mejor dibujar de más
    if (this.here === 'fuera' && cellAt(who) !== 'fuera') { this.all(); return; } this.sweep(cam, this.here); this.seen.add(cellAt(who));
  }
  /** ¿Puede verse lo que hay en ese punto? Lejos del teatro, siempre. */
  sees(p: V3): boolean { return !this.on || this.seen.has(cellAt(p)); }
  /** ¿Se ve algo del exterior? */ get outdoors(): boolean { return !this.on || this.seen.has('fuera'); }
}
/** Uno para todo el dibujo: lo actualiza view.ts con la cámara de cada cuadro. */
export const SIGHT = new TheaterSight();
