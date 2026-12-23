// Cuentas del mapa de pantalla: norte = +x, este = +z.
export type MapMode = 'no' | 'fijo' | 'gira';
/** Giro del mapa en pantalla (a derechas): 0 con el norte arriba; en giratorio, la vista queda arriba. */
export const mapTurn = (mode: MapMode, view: number): number => (mode === 'gira' ? view - Math.PI / 2 : 0);
/** Desplazamiento en el mundo → en pantalla, con el mapa girado `turn` y `s` puntos por metro. */
export function onMap(dx: number, dz: number, turn: number, s: number): { x: number; y: number } { const c = Math.cos(turn), n = Math.sin(turn), a = dz * s, b = -dx * s; return { x: a * c - b * n, y: a * n + b * c }; }
/** Rumbo del mundo → giro a derechas de una flecha que apunta hacia arriba. */
export const arrowTurn = (yaw: number, turn: number): number => Math.PI / 2 - yaw + turn;
