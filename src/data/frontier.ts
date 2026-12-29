// Lo que hay en las fronteras: puentes, puertas y lo que da motivo para pararse
// en mitad del campo. Coordenadas del mundo.
import { across, BORDERS, FORD, roadAt, SPILL } from './borders.ts';
import { TEXTS } from './story.ts';
import { hash, noise, placer, type P2, type Parts } from './terrain.ts';

const PI = Math.PI;
export function frontier(o: Parts, height: (x: number, z: number) => number): void {
  const { wall, build, prop, post, pillar, chest, npc, foe, local } = placer(height, o), { props, solids } = o, border = (kind: string, a: string) => BORDERS.find((b) => b.kind === kind && b.a === a)!;
  const note = (id: string, x: number, z: number, r = 4) => prop('inspect', 'paso-' + id, x, z, { text: TEXTS.passages[id], name: TEXTS.passageNames[id], r });

  // ================= Brisaclara – Fragua: la cañada, tapada por el derrumbe =================
  { const b = build('passage', 0, -219, 0, { sign: 'west' }); for (const s of [-1, 1]) wall(b, s * 9.6, -2, -1.5, 10.8, 16, 2.5); props.push({ kind: 'rubble', id: 'fragua', ...local(b, 0, 0, -1.5), yaw: 0, r: 4.6, h: 9 }); note('west', 4.4, -215); }

  // ================= Brisaclara – Claro: el arroyo =================
  { const [x, z] = roadAt('arroyo'), b = build('passage', x, z - 17, PI, { sign: 'exit' }); for (const s of [-1, 1]) post(...([local(b, s * 5, 0, -1.5).x, b.y - 0.5, local(b, s * 5, 0, -1.5).z] as const), 1.1, 10, false); props.push({ kind: 'mist', id: 'claro', ...local(b, 0, 0, -1.5), yaw: PI, r: 4.2, h: 9 });
    for (let i = -2; i <= 2; i++) pillar(x + (i % 2) * 0.9, 0.34 + (i & 1) * 0.12, z + i * 2.9, 1.35, 3.6, 'rock');
    // Más vados, para quien no va por el camino
    for (const X of [-150, 96]) { const u = across(border('arroyo', 'brisaclara'), X, 240).u, Z = 240 - u; for (let i = -2; i <= 2; i++) pillar(X + (i % 2) * 0.8, 0.3 + (i & 1) * 0.12, Z + i * 2.9, 1.25, 3.6, 'rock'); } }

  // ================= Brisaclara – Valle: el tajo y su puente =================
  { const [x, z] = roadAt('tajo'), L = 40, y = Math.max(height(x - L / 2, z), height(x + L / 2, z)) + 0.12, b = build('spanbridge', x, z, PI / 2, { y, len: L }); wall(b, 0, -0.5, 0, 4.6, 0.5, L); for (const s of [-1, 1]) wall(b, s * 2.35, 0, 0, 0.3, 1.1, L - 1);
    const g = build('passage', x - L / 2 - 1.4, z, -PI / 2, { sign: 'north', y }); for (const s of [-1, 1]) wall(g, s * 5.6, -3, -1.6, 5.4, 14.6, 3.2); wall(g, 0, 7.8, -1.6, 6, 4, 3.2); props.push({ kind: 'portcullis', id: 'valle', ...local(g, 0, 0, -1.2), yaw: -PI / 2, r: 3, h: 8 }); }
  // El vado: aquí las orillas se tienden y se cruza sin pedir permiso
  { const X = 240 - across(border('tajo', 'brisaclara'), 240, FORD.z).u; for (let i = -3; i <= 3; i++) pillar(X + i * 3.4, 0.28 + (i & 1) * 0.14, FORD.z + Math.sin(i * 2) * 1.6, 1.3, 2.6, 'rock'); build('signpost', X - 34, FORD.z - 5, 1.2); prop('inspect', 'vado', X - 34, FORD.z - 5, { name: 'Cartel del vado', r: 2.6, text: '«Por aquí también se llega al valle. La Guardia lo sabe. Los de la Guardia también saben por qué nadie vuelve por aquí». Debajo, con tiza: «El Ojo os ve».' }); }

  // ================= Claro y Valle – Espinoso: el zarzal =================
  { const [x, z] = roadAt('zarzal', 'claro'); prop('thorndoor', 'bosque', x, z, { yaw: -PI / 2, r: 12, h: 12 }); prop('inspect', 'paso-zarzas', x - 5, z, { text: TEXTS.passages.thorn, name: TEXTS.passageNames.thorn, r: 5 }); }
  for (const b of BORDERS) if (b.kind === 'zarzal') for (let t = b.from + 14, i = 0; t < b.to - 14; t += 7.4, i++) for (let k = 0; k < 2; k++) {
    // Matorrales de espino a los dos lados de la línea, con claros por los que colarse
    const q = t + hash(i, 700 + k) * 5, u = (k ? 1 : -1) * (3 + hash(i, 710 + k) * 9), ln = b.at + (b.axis === 'x' ? -across(b, b.at, q).u : -across(b, q, b.at).u); if (Math.abs(q - b.road) < (b.a === 'claro' ? 13 : 9) || noise(q / 17 + 40, b.at) < 0.36) continue;
    const [x, z]: P2 = b.axis === 'x' ? [ln + u, q] : [q, ln + u], y = height(x, z); if (y < 2.4) continue; const s = 0.9 + hash(i, 720 + k) * 0.8; build('thicket', x, z, hash(i, 730 + k) * 6.28, { s, len: i * 2 + k }); post(x, y - 0.5, z, 2.5 * s, 4.4 * s, false);
  }

  // ================= Claro – Pantano: la ciénaga =================
  { const [x, z] = roadAt('cienaga'); props.push({ kind: 'mudbridge', id: 'pantano', x, y: 5.95, z, yaw: 0, r: 4.4, h: 9 }); solids.push({ x, y: 5.75, z, w: 4.2, h: 0.36, d: 14.4, kind: 'wood' }); }

  // ================= Pantano – Slimes: el dique de chatarra =================
  { const [x, z] = roadAt('dique'), gate = build('workgate', x, z, PI, { y: 6 }); for (const s of [-1, 1]) wall(gate, s * 9.4, -2, -1.5, 8.4, 18, 2.5); wall(gate, 0, 11, -1.5, 12, 5, 2.5); props.push({ kind: 'workdoor', id: 'taller-puerta', x, y: 6, z: z + 1.4, yaw: PI, r: 5.3, h: 11 }); prop('inspect', 'taller', x, z - 4, { text: TEXTS.passages.work, name: TEXTS.passageNames.work, r: 5 });
    for (const [dx, dz, s] of [[-9, -8, 1.1], [9, -12, 1.3], [-10, 5, 1], [10, 9, 1.2], [-6, 16, 0.9]] as const) { const X = SPILL.x + dx, Z = 1200 + dz; build('scrapheap', X, Z, X * 3, { s }); post(X, height(X, Z) - 1, Z, 2.7 * s, 3.4 * s, false); } }
  void foe; void npc; void chest;
}
