// Interfaz de la historia: diálogos, aviso de acción, misiones, mapa y tienda.
import type { Input } from '../core/input.ts';
import type { GameEvent } from '../sim/events.ts';
import type { Game } from '../sim/game.ts';
import { FOG, hearts, manaShards } from '../sim/progress.ts';
import type { Region } from '../sim/level.ts';
import type { Story } from '../sim/story.ts';
import { CONFIG as C } from '../data/config.ts';
import { GIFTS, INTRO } from '../data/story.ts';
import type { GameView } from '../render/view.ts';
import { FIND_COLORS } from '../render/compass-view.ts';
import { FIND_NAMES } from '../sim/compass.ts';
import { wrap, yawOf } from '../core/math.ts';
import { button, el } from './dom.ts';
import { DIAL } from './party-ui.ts';

const MAP = 600;
export interface MapSource { data: Uint8Array; size: number;  }

export class StoryUI {
  private g: Game; private s: Story; private input: Input; private keysIn: (s: string) => string;
  private dlg: HTMLElement; private who: HTMLElement; private txt: HTMLElement; private opts: HTMLElement; private next: HTMLElement; private act: HTMLElement; private quest: HTMLElement; private mark: HTMLElement; private banner: HTMLElement; private hint: HTMLElement; private intro: HTMLElement; private coins: HTMLElement; private layer: HTMLElement;
  private last = ''; private actKey = ''; private questKey = ''; private bannerT = 0; private hintT = 0; private introI = -1; private coinN = -1; private queue: string[] = [];
  private bases = new Map<string, HTMLCanvasElement>(); map: ((id: string) => MapSource) | null = null;

  constructor(root: HTMLElement, hud: HTMLElement, g: Game, input: Input, keysIn: (s: string) => string) {
    this.g = g; this.s = g.story!; this.input = input; this.keysIn = keysIn; const r = (this.layer = el('div', 'story', '', root));
    this.quest = el('div', 'quest', '', r); this.mark = el('div', 'mark hide', '<i></i><span></span>', r); this.act = el('div', 'act hide', '', r); this.seed = el('div', 'seed hide', '<i></i><div><b></b></div>', r); this.banner = el('div', 'banner', '', r); this.hint = el('div', 'tip hint hide', '', r);
    this.dlg = el('div', 'dlg hide', '', r); this.who = el('div', 'who', '', this.dlg); this.txt = el('p', '', '', this.dlg); this.opts = el('div', 'opts', '', this.dlg); this.next = el('div', 'next', '▼', this.dlg); this.dlg.setAttribute('role', 'dialog'); this.dlg.setAttribute('aria-live', 'polite');
    this.intro = el('div', 'intro hide', '<p></p><small></small>', r); const skip = el('button', 'skip', 'Saltar introducción', this.intro); skip.onclick = (e) => { e.stopPropagation(); input.setTouch('pause', true); setTimeout(() => input.setTouch('pause', false), 50); }; this.coins = el('div', 'coins', '<i></i><b>0</b>', hud);
    this.dial = el('button', 'brux hide', `<div class="dial">${DIAL}</div><div class="what"><b></b><span></span><small></small></div>`, r); this.dial.tabIndex = -1; this.dial.setAttribute('aria-label', 'Guardar la Brújula Destinofortuna'); this.dial.onclick = () => this.s.toggleCompass(); this.aguja = this.dial.querySelector('.aguja')!;
    // Tocar o hacer clic también pasa el texto.
    const tap = () => { input.setTouch('jump', true); setTimeout(() => input.setTouch('jump', false), 50); }; this.dlg.onclick = this.intro.onclick = tap; this.act.onclick = () => { input.setTouch('item', true); setTimeout(() => input.setTouch('item', false), 50); };
  }
  private seed: HTMLElement; private seedW = '';
  private dial: HTMLElement; private aguja: SVGElement; private dialKey = '';
  /** Brújula: aguja respecto a la cámara, qué es, a cuánto y si está más arriba o más abajo. */
  private compass(v: GameView, busy: boolean): void {
    const c = this.g.compass, p = this.g.player, t = c.target, on = !!this.s.data.compass && this.s.has('brujula') && !busy && !p.resting; this.dial.classList.toggle('hide', !on); if (!on) return;
    if (t) { const a = wrap(yawOf(t.pos.x - p.pos.x, t.pos.z - p.pos.z) - v.cam.yaw); this.aguja.style.transform = `rotate(${(-a * 180 / Math.PI).toFixed(1)}deg)`; this.dial.style.setProperty('--late', `${(1.9 - c.heat * 1.45).toFixed(2)}s`); }
    const dy = t ? t.pos.y - p.pos.y : 0, far = c.dist < 12 ? 'Muy cerca' : `≈ ${Math.round(c.dist / 5) * 5} m`, k = t ? `${c.find}|${far}|${dy > 5 ? ' ↑' : dy < -5 ? ' ↓' : ''}|${c.hint}` : 'nada'; if (k === this.dialKey) return; this.dialKey = k; const [b, s, m] = this.dial.querySelectorAll('.what > *');
    b.textContent = t ? FIND_NAMES[c.find] : 'Nada por aquí'; s.textContent = t ? far + (dy > 5 ? ' · más arriba' : dy < -5 ? ' · más abajo' : '') : 'Elige otra búsqueda en Amuletos'; m.textContent = t ? c.hint : ''; this.dial.classList.toggle('near', !!t && c.dist < 40); this.dial.style.setProperty('--tono', t ? FIND_COLORS[c.find] : '#c5a059');
  }
  show(on: boolean): void { this.layer.classList.toggle('hide', !on); }
  redraw(): void { this.actKey = this.questKey = ''; }

  events(list: GameEvent[]): void {
    for (const e of list) {
      if (e.type === 'banner') this.queue.push(e.text!);
      else if (e.type === 'tip') { this.hint.innerHTML = this.keysIn(e.text!); this.hint.classList.remove('hide'); this.hintT = 8; }
      else if (e.type === 'quest') { if (e.kind === 'done') this.queue.push(`${e.text}|Misión completada`); else if (this.s.has('friends')) this.queue.push(`${e.text}|Nueva misión`); this.questKey = ''; }
    }
  }

  update(dt: number, v: GameView, zoneBusy: boolean): void {
    const s = this.s, d = s.dialog, p = this.g.player, busy = s.busy; this.compass(v, busy);
    // Narración inicial
    this.intro.classList.toggle('hide', !s.intro); if (s.intro) { const t = INTRO[s.intro.i][0], n = Math.floor(s.intro.t * 42); if (this.introI !== s.intro.i) { this.introI = s.intro.i; this.intro.querySelector('small')!.innerHTML = this.input.device === 'touch' ? 'Toca para continuar' : this.keysIn('{jump} continuar · {pause} saltar'); } this.type(this.intro.firstElementChild as HTMLElement, t, n); }
    // Diálogo
    this.dlg.classList.toggle('hide', !d);
    if (d) {
      const key = d.who + d.text; if (key !== this.last) { this.last = key; this.who.textContent = d.who; this.who.classList.toggle('hide', !d.who); this.dlg.classList.toggle('narr', !d.who); this.opts.innerHTML = ''; d.options?.forEach((o, i) => { const b = el('button', 'btn', o, this.opts); b.onclick = (e) => { e.stopPropagation(); d.sel = i; d.shown = 1e4; this.input.setTouch('jump', true); setTimeout(() => this.input.setTouch('jump', false), 50); }; }); }
      this.type(this.txt, d.text, Math.floor(d.shown)); const done = d.shown >= d.text.length; this.next.classList.toggle('on', done && !d.options); this.opts.classList.toggle('on', done); [...this.opts.children].forEach((b, i) => b.classList.toggle('on', i === d.sel));
    } else this.last = '';
    // Acción cercana
    const n = busy || p.resting ? null : s.near, ak = n ? n.label + n.name + this.input.device : p.resting ? 'mesa' + this.input.device + s.roster.length : ''; if (ak !== this.actKey) { this.actKey = ak; this.act.classList.toggle('hide', !ak); this.act.innerHTML = n ? `${this.keysIn('{item}')}<span>${n.label}</span><b>${n.name}</b>` : ak ? `${this.keysIn('{jump}')}<span>Levantarse</span>${s.roster.length > 3 ? `${this.keysIn('{special}')}<span>Cambiar equipo</span>` : ''}` : ''; }
    // Luz que le queda a la semilla
    { const S = this.g.seeds, on = !!S.carry && !busy, w = on ? `${Math.round(S.glow * 100)}%` : ''; if (w !== this.seedW) { this.seedW = w; this.seed.classList.toggle('hide', !on); this.seed.classList.toggle('low', on && S.left < 4); if (on) (this.seed.querySelector('b') as HTMLElement).style.width = w; } }
    // Misiones: la que se sigue, y su rumbo
    const q = s.tracked(), all = s.quests().filter((k) => !k.done), k2 = busy ? '' : (q ? q.id + q.text : '') + all.length; if (k2 !== this.questKey) { this.questKey = k2; this.quest.innerHTML = q ? `<h4>${q.title}</h4><p>${q.text}</p>${all.length > 1 ? `<small>${all.length - 1} más en el menú</small>` : ''}` : `<small>${all.length === 1 ? 'Una misión' : all.length + ' misiones'} sin seguir</small>`; }
    const fight = this.g.arenas.active !== null; this.quest.classList.toggle('hide', busy || !all.length || fight); this.quest.classList.toggle('away', this.bannerT > 0);
    const at = q?.at, m = this.mark; let vis = false;
    if (at && !busy && !fight && !p.resting) { const dist = Math.hypot(at.x - p.pos.x, at.z - p.pos.z); if (dist > 9) { vis = true; const touch = this.input.device === 'touch'; const c = v.camera, dx = at.x - c.position.x, dz = at.z - c.position.z, f = c.getWorldDirection(v.tmp), front = f.x * dx + f.z * dz > 0, W = innerWidth, H = innerHeight, o = front ? v.project(at.x, at.y + 2.4, at.z) : null; let x = o ? o.x : (f.x * dz - f.z * dx > 0 ? W : 0), y = o ? o.y : H * 0.4; const cx = Math.max(46, Math.min(W - 46, x)), corner = touch && cx > W - 270 && y > H - 290, cy = corner ? Math.max(76, H - 290) : Math.max(H * 0.14, Math.min(H * 0.66, y)); m.classList.toggle('side', !o || cx !== x); m.style.transform = `translate(${cx}px, ${cy}px)`; const t = `${Math.round(dist)} m`; if (m.lastElementChild!.textContent !== t) m.lastElementChild!.textContent = t; } } m.classList.toggle('hide', !vis);
    // Rótulos grandes, de uno en uno
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0.5) this.banner.classList.remove('on'); } else if (this.queue.length && !zoneBusy && !d) { const [a, b] = this.queue.shift()!.split('|'); this.banner.innerHTML = `<h2>${a}</h2>${b ? `<p>${b}</p>` : ''}`; this.banner.classList.add('on'); this.bannerT = b && b.length > 60 ? 6.5 : 4; }
    if (this.hintT > 0 && !busy && (this.hintT -= dt) <= 0) this.hint.classList.add('hide'); this.hint.classList.toggle('soft', busy || !!ak);
    if (this.coinN !== s.data.coins) { this.coinN = s.data.coins; this.coins.lastElementChild!.textContent = String(s.data.coins); this.coins.classList.remove('pop'); void this.coins.offsetWidth; this.coins.classList.add('pop'); }
  }
  /** Escribe el texto poco a poco sin mover las líneas: lo que falta ocupa su sitio, invisible. */
  private type(e: HTMLElement, t: string, n: number): void { const k = Math.min(n, t.length) + t; if (e.dataset.k === k) return; e.dataset.k = k; e.textContent = t.slice(0, n); if (n < t.length) { const r = el('span', 'rest', '', e); r.textContent = t.slice(n); } }

  // --- Pestañas del menú ---
  quests(sec: HTMLElement, again: () => void): void {
    el('h3', '', 'Misiones', sec); const s = this.s, l = s.quests(), t = s.tracked();
    for (const q of l.filter((k) => !k.done)) { const r = el('div', 'card' + (q.id === t?.id ? ' on' : ''), `<div><b>${q.title}</b><p>${q.text}</p></div>`, sec); button(q.id === t?.id ? 'Dejar de seguir' : 'Seguir', 'btn', () => { s.data.track = q.id === t?.id ? 'none' : q.id; again(); }, r); }
    if (!l.some((k) => !k.done)) el('p', '', 'No tienes misiones pendientes. El bosque aún guarda secretos.', sec);
    const done = l.filter((k) => k.done); if (done.length) { el('h4', '', 'Terminadas', sec); for (const q of done) el('div', 'row two', `<b>${q.title}</b><span>Completada</span>`, sec); }
    el('h4', '', 'Tesoros', sec); const T = s.data.taken, n = (k: string) => Object.keys(T).filter((x) => x.startsWith(k + ':')).length, L = this.g.level.props, tot = (k: 'heart' | 'mana') => L.filter((p) => p.kind === k || p.gives === k).length;
    for (const [a, b] of [['Fragmentos de corazón', `${hearts(s.data)} de ${tot('heart') + GIFTS.heart} · cada cuatro, +10 de vida`], ['Fragmentos de maná', `${manaShards(s.data)} de ${tot('mana')} · cada uno, +1 de maná`], ['Cofres', `${n('chest')} de ${L.filter((p) => p.kind === 'chest').length}`], ['Partituras', `${n('score')} de ${L.filter((p) => p.kind === 'score').length}`], ['Gemas estelares', `${n('gem')} de ${L.filter((p) => p.kind === 'gem').length + GIFTS.gem} · cada una paga una mejora`], ['Monedas de plata', String(s.data.coins)]]) el('div', 'row two', `<span>${a}</span><b>${b}</b>`, sec);
  }

  /** Dibujo de una región (se guarda: solo se pinta una vez). */
  private paint(R: Region): HTMLCanvasElement {
    const old = this.bases.get(R.id); if (old) return old; const m = this.map!(R.id), c = el('canvas'); this.bases.set(R.id, c); c.width = c.height = MAP; const x = c.getContext('2d')!, im = x.createImageData(MAP, MAP), S = this.g.level.size, L = this.g.level, on = (o: { x: number; z: number }) => Math.abs(o.x - R.cx) < S / 2 && Math.abs(o.z - R.cz) < S / 2;
    // Arriba el norte (+x) y a la derecha el este (+z).
    for (let b = 0; b < MAP; b++) for (let a = 0; a < MAP; a++) { const lz = (a / MAP - 0.5) * S, lx = (0.5 - b / MAP) * S, wx = lx + R.cx, wz = lz + R.cz, i = Math.min(m.size - 1, Math.floor((lx / S + 0.5) * m.size)), j = Math.min(m.size - 1, Math.floor((lz / S + 0.5) * m.size)), k = (j * m.size + i) * 4, o = (b * MAP + a) * 4, sh = 1 + Math.max(-0.45, Math.min(0.35, (R.height(wx + 1.5, wz - 1.5) - R.height(wx - 1.5, wz + 1.5)) * 0.13)), w = R.height(wx, wz) < R.water(wx, wz); for (let q = 0; q < 3; q++) im.data[o + q] = w ? [104, 178, 200][q] : (m.data[k + q] * 0.78 + 50) * sh; im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); for (const t of L.trees) if (on(t)) { const q = this.at(R, t.x, t.z); x.fillStyle = t.kind === 'autumn' ? '#a8522a' : t.kind === 'bare' ? '#6a5a58' : t.kind === 'luna' ? '#3aa8a8' : t.kind === 'lila' ? '#7a5ac0' : t.kind === 'sauce' ? '#6a8a3a' : t.kind === 'chicle' ? '#d870a8' : t.kind === 'menta' ? '#3a9a8c' : '#1f5a4b'; x.globalAlpha = 0.34; x.beginPath(); x.arc(q.x, q.y, 2.7 * t.s, 0, 7); x.fill(); } x.globalAlpha = 1;
    // Planta de los edificios: [ancho, fondo] en puntos del mapa.
    const PLAN: Partial<Record<string, [number, number, string]>> = { cottage: [12, 10, ''], tavern: [20, 13, ''], mill: [9, 9, ''], ruinhouse: [12, 10, '#8a7a70'], belfry: [9, 9, '#5a5060'], crypt: [50, 38, '#8c868f'], castle: [54, 26, '#4a4058'], tent: [6, 7, '#8a5f44'], vault: [9, 9, '#77717c'], watchruin: [13, 13, '#8f8993'], palisade: [13, 2, '#6b4f3a'], aqueduct: [0, 5, '#a39d9f'], mushhouse: [12, 12, ''], lightfount: [9, 9, '#8ff5e6'], dewtree: [17, 17, '#8f88b4'], bigshroom: [8, 8, ''], moonarch: [11, 3, '#d6d0ea'], crystals: [6, 6, '#8fa8ff'], stilthouse: [11, 10, '#93814c'], boardwalk: [7, 0, '#8f7658'], mangrove: [28, 28, '#5f7a3e'], mudcave: [44, 44, '#8a7356'], gobhut: [8, 8, '#a8945a'], gobtower: [9, 9, '#8a3a2a'], cauldron: [9, 9, '#4a4c52'], stump: [6, 6, '#8aa552'], workgate: [16, 5, '#8a5538'], slimedome: [9, 9, ''], slimeinn: [13, 9, '#b0583a'], jellyfount: [8, 8, '#8fdcf4'], flask: [25, 25, '#cfe8ff'], bigbook: [24, 16, '#fbf3df'], scrapheap: [7, 7, '#8a7a6c'], goblincrane: [6, 6, '#f2c230'], crusher: [9, 8, '#a8643a'], workshop: [60, 60, '#6a6470'] };
    x.strokeStyle = '#3a2a24'; x.lineWidth = 1.2; for (const b of L.buildings) { const P = PLAN[b.type]; if (!P || !on(b)) continue; const q = this.at(R, b.x, b.z), w = P[0] || b.w! * MAP / S, h = P[1] || b.len! * MAP / S; x.save(); x.translate(q.x, q.y); x.rotate(Math.PI / 2 - b.yaw); x.fillStyle = b.roof ?? (P[2] || (P[2] === '' && (R.id === 'claro' || R.id === 'slimes') ? b.color : '') || '#7a1c33'); if (['mushhouse', 'dewtree', 'bigshroom', 'lightfount', 'mangrove', 'mudcave', 'gobhut', 'cauldron', 'stump', 'slimedome', 'jellyfount', 'flask', 'scrapheap', 'workshop'].includes(b.type)) { x.beginPath(); x.arc(0, 0, w / 2 * (b.type === 'bigshroom' ? b.s! / 3 : 1), 0, 7); x.fill(); x.stroke(); x.restore(); continue; } if (b.type === 'aqueduct') x.rotate(Math.PI); x.fillRect(-w / 2, -h / 2, w, h); x.strokeRect(-w / 2, -h / 2, w, h); x.restore(); }
    if (R.id === 'brisaclara') { const tr = this.at(R, 8, 62); x.fillStyle = '#7fc79a'; x.beginPath(); x.arc(tr.x, tr.y, 27, 0, 7); x.fill(); x.strokeStyle = '#2f7a66'; x.lineWidth = 3; x.stroke(); } return c;
  }
  private at(R: Region, x: number, z: number) { const S = this.g.level.size; return { x: ((z - R.cz) / S + 0.5) * MAP, y: (0.5 - (x - R.cx) / S) * MAP }; }
  mapTab(sec: HTMLElement, travel: (n: string) => void, shown?: string): void {
    const L = this.g.level, R = L.regions.find((r) => r.id === shown) ?? L.region(this.g.player.pos.x, this.g.player.pos.z)!, fog = this.s.fogOf(R.id), on = (o: { x: number; z: number }) => L.region(o.x, o.z) === R;
    const s = this.s, p = this.g.player, w = el('div', 'map', '', sec), c = el('canvas', '', '', w), side = el('div', 'mapside', '', sec); c.width = c.height = MAP; const x = c.getContext('2d')!; sec.classList.add('wide');
    x.drawImage(this.paint(R), 0, 0); const f = el('canvas'); f.width = f.height = FOG; const y = f.getContext('2d')!; for (let i = 0; i < FOG; i++) for (let j = 0; j < FOG; j++) if (fog[i * FOG + j] === '0') { y.fillStyle = '#e4e0d6'; y.fillRect(j, FOG - 1 - i, 1, 1); } x.filter = 'blur(7px)'; x.imageSmoothingEnabled = true; for (let k = 0; k < 3; k++) x.drawImage(f, -6, -6, MAP + 12, MAP + 12); x.filter = 'none';
    const known = (a: number, b: number) => { const S = this.g.level.size, i = Math.floor(((a - R.cx) / S + 0.5) * FOG), j = Math.floor(((b - R.cz) / S + 0.5) * FOG); return fog[i * FOG + j] === '1'; };
    x.textAlign = 'center'; x.font = '700 13px "Segoe UI", system-ui, sans-serif'; x.lineJoin = 'round'; for (const z of this.g.level.zones) if (z.r < 60 && z.y === undefined && on(z) && known(z.x, z.z)) { const q = this.at(R, z.x, z.z), m = x.measureText(z.name).width / 2 + 8, X = Math.max(m, Math.min(MAP - m, q.x)); x.lineWidth = 4; x.strokeStyle = '#fffaf0e0'; const Y = q.y - Math.min(26, z.r * 0.8); x.strokeText(z.name, X, Y); x.fillStyle = '#3a2028'; x.fillText(z.name, X, Y); }
    for (const n of this.g.level.props) if (n.kind === 'chest' && on(n) && known(n.x, n.z) && !s.data.taken['chest:' + n.id]) { const q = this.at(R, n.x, n.z); if (s.data.rests.length > 1) { x.fillStyle = '#c5a059'; x.strokeStyle = '#3a2a24'; x.lineWidth = 1.5; x.fillRect(q.x - 4, q.y - 3, 8, 6); x.strokeRect(q.x - 4, q.y - 3, 8, 6); } }
    const pct = (a: number, b: number) => { const q = this.at(R, a, b); return `left:${(q.x / MAP) * 100}%;top:${(q.y / MAP) * 100}%`; }, t = s.tracked(), q = this.g.compass.target; if (q && s.data.compass && on(q.pos)) { const i = el('i', 'hallazgo', '', w); i.setAttribute('style', pct(q.pos.x, q.pos.z)); i.title = `${FIND_NAMES[this.g.compass.find]} (Destinofortuna)`; } if (t?.at && on(t.at)) el('i', 'goal', '', w).setAttribute('style', pct(t.at.x, t.at.z)); if (on(p.pos)) el('i', 'me', '', w).setAttribute('style', `${pct(p.pos.x, p.pos.z)};transform:translate(-50%,-50%) rotate(${Math.PI / 2 - p.yaw}rad)`);
    el('h3', '', R.name, side); const seen = L.regions.filter((r) => s.visited(r.id)); if (seen.length > 1) { const g = el('div', 'seg', '', side); for (const r of seen) { const b = button(r.name.split(' ')[0], 'btn' + (r === R ? ' on' : ''), () => { sec.innerHTML = ''; this.mapTab(sec, travel, r.id); }, g); b.setAttribute('aria-pressed', String(r === R)); } } const danger = this.g.inDanger(); el('p', '', danger ? 'No puedes viajar con enemigos encima.' : 'Elige una mesa para viajar hasta ella.', side);
    for (const k of this.g.level.tables) { if (!on(k)) continue; const been = s.data.rests.includes(k.name); if (!been) { if (known(k.x, k.z)) el('i', 'pin off', '', w).setAttribute('style', pct(k.x, k.z)); continue; } const go = () => travel(k.name), pin = button('', 'pin', go, w); pin.setAttribute('style', pct(k.x, k.z)); pin.title = k.name; pin.tabIndex = -1; const b = button(k.name, 'btn', go, side); pin.disabled = b.disabled = danger; b.onmouseenter = b.onfocus = () => pin.classList.add('on'); b.onmouseleave = b.onblur = () => pin.classList.remove('on'); }
    if (!L.tables.some((k) => on(k) && s.data.rests.includes(k.name))) el('p', '', 'Aún no te has sentado en ninguna mesa de aquí.', side); el('small', '', 'Las mesas grises están por visitar. Los rectángulos dorados son cofres sin abrir.' + (s.has('brujula') ? ' La estrella es lo que señala la Destinofortuna.' : ''), side);
  }
  shop(sec: HTMLElement, again: () => void): void {
    const s = this.s, p = this.g.player; el('h3', '', 'Tienda de la taberna', sec); el('p', '', `Llevas <b>${s.data.coins}</b> monedas de plata.`, sec);
    for (const [k, n, d, h] of [['potion', 'Poción de vida', 'Cura la mitad de tu vida. Se bebe con la tecla de usar.', `${p.potions} de ${C.potion.max}`], ['shard', 'Fragmento de vida', `Tu vida máxima sube ${C.shop.shardHp} puntos para siempre.`, `${s.data.shards} de ${C.shop.shardMax}`]] as const) { const r = el('div', 'card', `<i class="ic ${k}"></i><div><b>${n}</b> <small>${h}</small><p>${d}</p></div>`, sec), why = s.cannotBuy(k), b = button(why ?? `${C.shop[k]} monedas`, 'btn' + (why ? '' : ' pri'), () => { s.buy(k); again(); }, r); b.disabled = !!why; }
  }
}
