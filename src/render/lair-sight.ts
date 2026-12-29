// Qué estancias de la casa de la bruja se ven ahora mismo. Dentro no se dibuja
// nada de fuera, y fuera no se dibuja nada de dentro.
import type * as THREE from 'three';
import type { V3 } from '../core/math.ts';
import { fromLair, HOLES, lairAt, shrunk, type LairRoom } from '../data/lair.ts';
import { portals, PortalSight, type Portal } from './portal-sight.ts';

const { inX, inZ } = portals<LairRoom>(fromLair), D = HOLES;
/** Los mismos huecos que abren los muros en data/lair.ts. */
const PORTALS: Portal<LairRoom>[] = [inX('cocina', 'ratonera', 26.5, D.ratonera), inX('cocina', 'semillero', 26.5, D.tabla), inX('cocina', 'botica', 11.5, D.tiro), inX('cocina', 'lino', -26.5, D.lino), inZ('ratonera', 'semillero', 4.5, D.sur), inZ('ratonera', 'botica', 20.5, D.norte)];
class LairSight extends PortalSight<LairRoom> {
  /** ¿Está la cámara dentro de la casa? */ on = false;
  constructor() { super(PORTALS); }
  update(cam: THREE.PerspectiveCamera, who: V3): void { this.on = shrunk(cam.position); this.seen.clear(); if (!this.on) return; const c = lairAt(cam.position), w = lairAt(who); if (!c) { this.all(); return; } this.sweep(cam, c); if (w) this.seen.add(w); }
  sees(p: V3): boolean { if (!this.on) return !shrunk(p); const r = lairAt(p); return !!r && this.seen.has(r); }
}
export const DEN = new LairSight();
