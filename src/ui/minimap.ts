// Mapa de pantalla: redondo, siempre a la vista y con dos modos. Fijo: el norte
// arriba y la flecha gira. Giratorio: arriba es hacia donde miras y gira el mapa.
import { HEARTH, HOLES, lairAt, LAIRHOUSE, ROOMS, shrunk } from '../data/lair.ts';
import { controls } from '../core/controls.ts';
import type { Input } from '../core/input.ts';
import { damp } from '../core/math.ts';
import { saveSettings } from '../core/save.ts';
import { CONFIG as C } from '../data/config.ts';
import { FIND_COLORS } from '../render/compass-view.ts';
import type { Game } from '../sim/game.ts';
import { el } from './dom.ts';
import type { MapArt } from './map-art.ts';
import { arrowTurn, mapTurn, onMap, type MapMode } from './map-math.ts';

export const MAP_MODES: readonly (readonly [string, MapMode])[] = [['Fijo al norte', 'fijo'], ['Giratorio', 'gira'], ['Oculto', 'no']];

/** Metros del centro al borde: a pie y montado (se ve más lejos cuando se va deprisa). */
const NEAR = 44, FAR = 70;
/** Sitio que sobra alrededor del círculo, para las letras del borde. */
const PAD = 11;
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="lazo" d="M20 12a8 8 0 1 1-2.6-5.9M20 3v4.6h-4.6"/><path class="aguja" d="M12 6.5 15 17l-3-2-3 2z"/></svg>';

export class Minimap {
  private g: Game; private art: MapArt; private input: Input; private keysIn: (s: string) => string;
  private box: HTMLElement; private c: HTMLCanvasElement; private x: CanvasRenderingContext2D; private big: HTMLElement; private swap: HTMLElement;
  private r = NEAR; private size = 0; private label = ''; private last = ''; private turnT = 0; private turn = 0; private fog = '';

  constructor(root: HTMLElement, g: Game, art: MapArt, input: Input, keysIn: (s: string) => string) {
    this.g = g; this.art = art; this.input = input; this.keysIn = keysIn;
    this.box = el('div', 'radar hide', '', root); this.c = el('canvas', '', '', this.box); this.x = this.c.getContext('2d')!; const row = el('div', 'leyenda', '', this.box);
    this.big = el('button', '', '', row); this.swap = el('button', 'girar', '', row); this.big.tabIndex = this.swap.tabIndex = -1; this.big.setAttribute('aria-label', 'Abrir el mapa grande');
    this.c.onclick = this.big.onclick = () => { input.setTouch('menu', true); setTimeout(() => input.setTouch('menu', false), 50); }; this.swap.onclick = () => this.toggle();
  }
  /** Fijo ↔ giratorio (si estaba oculto, vuelve fijo). */
  toggle(): void {
    C.map.mode = C.map.mode === 'fijo' ? 'gira' : 'fijo'; saveSettings(); const p = this.g.player.center;
    this.g.emit('toast', p, { text: C.map.mode === 'gira' ? 'Mapa giratorio: arriba es hacia donde miras' : 'Mapa fijo: el norte, siempre arriba' });
  }

  update(view: number, busy: boolean, dt: number): void {
    const g = this.g, p = g.player, on = C.map.mode !== 'no' && !busy; this.box.classList.toggle('hide', !on);
    // Lo que se va a ver pronto se pinta poco a poco, aunque el mapa esté oculto en ese momento.
    if (C.map.mode !== 'no') for (const R of g.level.regions) if (!this.art.peek(R.id) && Math.max(Math.abs(p.pos.x - R.cx), Math.abs(p.pos.z - R.cz)) < R.size / 2 + 60 && this.art.ready(R.id)) { this.art.step(R, 1.5); break; }
    if (!on) return;
    const k = C.map.mode + this.input.device + controls.scheme + controls.keys.mapMode + controls.keys.menu + controls.pad.mapMode; if (k !== this.label) {
      this.label = k; this.last = ''; const pad = this.input.device === 'gamepad', name = C.map.mode === 'gira' ? 'Giratorio' : 'Fijo', key = (pad ? controls.pad : controls.keys).mapMode.length ? this.keysIn('{mapMode}') : '';
      this.big.innerHTML = `${this.keysIn('{menu}')}<span>Mapa</span>`; this.swap.innerHTML = `${PIN}${key}<span>${name}</span>`; this.swap.classList.toggle('gira', C.map.mode === 'gira'); this.swap.setAttribute('aria-label', `Mapa ${name.toLowerCase()}: cambiar`); this.turnT = 0.35;
    }
    // Al cambiar de modo gira hasta su sitio; después va pegado a la vista.
    this.r = damp(this.r, p.kit.riding ? FAR : NEAR, 2.2, dt); const goal = mapTurn(C.map.mode, view), d = Math.atan2(Math.sin(goal - this.turn), Math.cos(goal - this.turn)); this.turnT = Math.max(0, this.turnT - dt); this.turn = this.turnT > 0 ? this.turn + d * (1 - Math.exp(-14 * dt)) : goal;
    const css = this.c.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), size = Math.round(css * dpr); if (!size) return; if (size !== this.size) { this.size = this.c.width = this.c.height = size; this.last = ''; }
    const t = g.story!.tracked()?.at, m = g.threats.map((e) => `${e.pos.x.toFixed(1)},${e.pos.z.toFixed(1)}`).join(), key = [p.pos.x.toFixed(2), p.pos.z.toFixed(2), this.turn.toFixed(3), view.toFixed(3), p.yaw.toFixed(2), this.r.toFixed(1), m, t && t.x + t.z, g.compass.target?.pos.x, g.arenas.active?.def.id, g.story!.data.rests.length, g.level.regions.filter((R) => this.art.peek(R.id)).length].join('|');
    const fog = g.story!.fogOf(g.level.region(p.pos.x, p.pos.z)?.id ?? ''); if (key === this.last && fog === this.fog) return; this.last = key; this.fog = fog; this.draw(css, dpr, view);
  }

  /** Dentro de la casa de la bruja no hay terreno: se dibuja su planta. */
  private plan(s: number, a: number): void {
    const x = this.x, p = this.g.player.pos, here = lairAt(p); x.fillStyle = '#2a2028'; x.fillRect(-999, -999, 1998, 1998); x.save(); x.rotate(a); x.scale(s, s); x.translate(-(p.z - LAIRHOUSE.z), p.x - LAIRHOUSE.x); for (const [k, r] of [...Object.entries(ROOMS), ['cocina', HEARTH] as const]) { x.fillStyle = k === here ? '#d8b98a' : '#8a7060'; x.fillRect(r.z0, -r.x1, r.z1 - r.z0, r.x1 - r.x0); } x.fillStyle = '#d8b98a'; const h = HOLES; for (const [X, z0, z1] of [[26.5, h.ratonera[0], h.ratonera[1]], [26.5, h.tabla[0], h.tabla[1]], [-26.5, h.lino[0], h.lino[1]], [11.5, h.tiro[0], h.tiro[1]]]) x.fillRect(z0, -X - 1.6, z1 - z0, 3.2); for (const [Z, x0, x1] of [[4.5, h.sur[0], h.sur[1]], [20.5, h.norte[0], h.norte[1]]]) x.fillRect(Z - 0.6, -x1, 1.2, x1 - x0); x.restore();
  }
  private draw(css: number, dpr: number, view: number): void {
    const g = this.g, x = this.x, p = g.player, s0 = g.story!, L = g.level, H = css / 2, R0 = H - PAD, s = R0 / this.r, a = this.turn, at = (o: { x: number; z: number }) => onMap(o.x - p.pos.x, o.z - p.pos.z, a, s), near = (o: { x: number; z: number }, m = 6) => Math.hypot(o.x - p.pos.x, o.z - p.pos.z) < this.r + m;
    x.setTransform(dpr, 0, 0, dpr, H * dpr, H * dpr); x.clearRect(-H, -H, css, css); x.save(); x.beginPath(); x.arc(0, 0, R0, 0, 7); x.clip(); x.fillStyle = '#e4e0d6'; x.fillRect(-H, -H, css, css);
    // Terreno y, encima, lo que falta por descubrir
    x.save(); x.rotate(a); x.scale(s, s); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; const seen = L.regions.filter((R) => Math.max(Math.abs(p.pos.x - R.cx), Math.abs(p.pos.z - R.cz)) < R.size / 2 + this.r * 1.45);
    for (const R of seen) { const c = this.art.peek(R.id); if (c) x.drawImage(c, R.cz - p.pos.z - R.size / 2, p.pos.x - R.cx - R.size / 2, R.size, R.size); } x.globalAlpha = 0.72; for (const R of seen) x.drawImage(this.art.fog(R.id), R.cz - p.pos.z - R.size / 2, p.pos.x - R.cx - R.size / 2, R.size, R.size); x.restore(); x.globalAlpha = 1;
    if (shrunk(p.pos)) this.plan(s, a);
    const dot = (q: { x: number; y: number }, r: number, fill: string, line = '#1e1e1e', w = 1.5) => { x.beginPath(); x.arc(q.x, q.y, r, 0, 7); x.fillStyle = fill; x.fill(); x.strokeStyle = line; x.lineWidth = w; x.stroke(); }, rhomb = (q: { x: number; y: number }, r: number, fill: string, line: string, w = 2) => { x.beginPath(); x.moveTo(q.x, q.y - r); x.lineTo(q.x + r, q.y); x.lineTo(q.x, q.y + r); x.lineTo(q.x - r, q.y); x.closePath(); x.fillStyle = fill; x.fill(); x.strokeStyle = line; x.lineWidth = w; x.stroke(); };
    // Sala en la que se pelea, cofres vistos, mesas y quien te ataca
    const A = g.arenas.active?.def; if (A) { const q = at(A); x.beginPath(); x.arc(q.x, q.y, A.r * s, 0, 7); x.strokeStyle = '#c5a059'; x.lineWidth = 2.5; x.stroke(); }
    const known = (o: { x: number; z: number }) => { const R = L.region(o.x, o.z); return !!R && this.art.known(R, o.x, o.z); };
    if (s0.data.rests.length > 1) for (const o of L.props) if (o.kind === 'chest' && near(o) && !s0.data.taken['chest:' + o.id] && known(o)) { const q = at(o); x.fillStyle = '#c5a059'; x.strokeStyle = '#3a2a24'; x.lineWidth = 1.5; x.fillRect(q.x - 4, q.y - 3, 8, 6); x.strokeRect(q.x - 4, q.y - 3, 8, 6); }
    for (const o of L.tables) if (near(o)) { if (s0.data.rests.includes(o.name)) rhomb(at(o), 6.5, '#ffd84a', '#2f86c4', 2.5); else if (known(o)) rhomb(at(o), 5.5, '#2f86c4', '#12304a', 1.5); }
    for (const e of g.threats) if (near(e.pos)) dot(at(e.pos), e.radius > 1.1 ? 6 : 3.6, '#e0304a', '#fff', 1.4);
    // Hacia dónde mira la cámara, y tú
    x.save(); x.rotate(arrowTurn(view, a)); const f = x.createRadialGradient(0, 0, 4, 0, 0, R0 * 0.62); f.addColorStop(0, 'rgba(255,255,255,.75)'); f.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = f; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R0 * 0.62, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); x.fill(); x.restore();
    x.restore();
    // Borde
    x.beginPath(); x.arc(0, 0, R0, 0, 7); x.strokeStyle = '#1e1e1e'; x.lineWidth = 5; x.stroke(); x.beginPath(); x.arc(0, 0, R0, 0, 7); x.strokeStyle = '#c5a059'; x.lineWidth = 2; x.stroke();
    // Lo que se busca: si cae fuera, se queda en el borde señalando
    const edge = (o: { x: number; z: number }, paint: (q: { x: number; y: number }) => void, c: string) => { const q = at(o), l = Math.hypot(q.x, q.y), lim = R0 - 10; if (l > lim) { const n = Math.atan2(q.y, q.x); x.save(); x.rotate(n); x.beginPath(); x.lineJoin = 'round'; x.moveTo(R0 + 9.5, 0); x.lineTo(R0 - 3, -5.5); x.lineTo(R0 - 0.5, 0); x.lineTo(R0 - 3, 5.5); x.closePath(); x.fillStyle = c; x.fill(); x.strokeStyle = '#1e1e1e'; x.lineWidth = 1.2; x.stroke(); x.restore(); q.x *= (lim - 5) / l; q.y *= (lim - 5) / l; } paint(q); };
    const find = s0.data.compass ? g.compass.target : null; if (find) edge(find.pos, (q) => { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.2 : 7.4, n = i * Math.PI / 5 - Math.PI / 2; x.lineTo(q.x + Math.cos(n) * r, q.y + Math.sin(n) * r); } x.closePath(); x.fillStyle = FIND_COLORS[g.compass.find]; x.fill(); x.strokeStyle = '#1e1e1e'; x.lineWidth = 1.4; x.stroke(); }, FIND_COLORS[g.compass.find]);
    const t = s0.tracked()?.at; if (t) edge(t, (q) => { dot(q, 6.5, '#ffd23a', '#1e1e1e', 2); dot(q, 2.2, '#fff', '#fff', 0.5); }, '#ffd23a');
    x.save(); x.rotate(arrowTurn(p.yaw, a)); x.beginPath(); x.moveTo(0, -9.5); x.lineTo(6.5, 7); x.lineTo(0, 3.4); x.lineTo(-6.5, 7); x.closePath(); x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#7a1c33'; x.fill(); x.restore();
    // Puntos cardinales: la N en su sello, los demás más discretos
    x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [n, dx, dz] of [['E', 0, 1], ['S', -1, 0], ['O', 0, -1], ['N', 1, 0]] as const) { const q = onMap(dx, dz, a, R0), N = n === 'N'; dot(q, N ? 9.5 : 6.5, N ? '#7a1c33' : '#1e1e1e', '#c5a059', N ? 2 : 1.2); x.fillStyle = N ? '#fff' : '#e8d9b4'; x.font = `800 ${N ? 12 : 9}px "Segoe UI", system-ui, sans-serif`; x.fillText(n, q.x, q.y + 0.5); }
  }
}
