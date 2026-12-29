// Interfaz de la historia: diálogos, aviso de acción, misiones, mapa y tienda.
import type { Input } from '../core/input.ts';
import { saveSettings } from '../core/save.ts';
import type { GameEvent } from '../sim/events.ts';
import type { Game } from '../sim/game.ts';
import { hearts, manaShards } from '../sim/progress.ts';
import type { Story } from '../sim/story.ts';
import { CONFIG as C } from '../data/config.ts';
import type { Land } from '../data/atlas.ts';
import { LAND_AMULETS } from '../data/land-amulets.ts';
import { GIFTS, INTRO } from '../data/story.ts';
import type { GameView } from '../render/view.ts';
import { FIND_COLORS } from '../render/compass-view.ts';
import { FIND_NAMES } from '../sim/compass.ts';
import { wrap, yawOf } from '../core/math.ts';
import { button, el } from './dom.ts';
import { MAP, MapArt, PX } from './map-art.ts';
import { MAP_MODES, Minimap } from './minimap.ts';
import { DIAL } from './party-ui.ts';


export class StoryUI {
  private g: Game; private s: Story; private input: Input; private keysIn: (s: string) => string;
  private dlg: HTMLElement; private who: HTMLElement; private txt: HTMLElement; private opts: HTMLElement; private next: HTMLElement; private act: HTMLElement; private quest: HTMLElement; private mark: HTMLElement; private banner: HTMLElement; private hint: HTMLElement; private intro: HTMLElement; private coins: HTMLElement; private layer: HTMLElement;
  private last = ''; private actKey = ''; private questKey = ''; private bannerT = 0; private hintT = 0; private introI = -1; private coinN = -1; private queue: string[] = [];
  readonly art: MapArt; readonly mini: Minimap;

  constructor(root: HTMLElement, hud: HTMLElement, g: Game, input: Input, keysIn: (s: string) => string) {
    this.g = g; this.s = g.story!; this.input = input; this.keysIn = keysIn; const r = (this.layer = el('div', 'story', '', root));
    this.art = new MapArt(g); this.mini = new Minimap(r, g, this.art, input, keysIn);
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

  private gaze: HTMLElement | null = null; private gazeKey = '';
  /** Mientras se pisa una tierra protegida sin su amuleto. */
  private eye(busy: boolean): void {
    const p = this.g.player, r = this.g.level.region(p.pos.x, p.pos.z), b = r && LAND_AMULETS[r.id as Land], k = b && !busy && !p.resting && !this.s.spared(r.id) ? r.id : ''; if (k === this.gazeKey) return; this.gazeKey = k;
    this.gaze ??= el('div', 'gaze hide', '<svg viewBox="0 0 30 20" aria-hidden="true"><path d="M1 10 Q15 -4 29 10 Q15 24 1 10Z" fill="#fff4fa"/><circle cx="15" cy="10" r="6.4" fill="#e2468a"/><ellipse cx="15" cy="10" rx="1.7" ry="5" fill="#1e1e1e"/></svg><div></div>', this.layer); this.gaze.classList.toggle('hide', !k); if (k && b) this.gaze.lastElementChild!.innerHTML = `El Ojo os ve<small>Falta el ${b.name}</small>`;
  }
  update(dt: number, v: GameView, zoneBusy: boolean): void {
    const s = this.s, d = s.dialog, p = this.g.player, busy = s.busy; this.eye(busy); this.compass(v, busy); this.mini.update(v.cam.yaw, busy, dt);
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
    if (at && !busy && !fight && !p.resting) { const dist = Math.hypot(at.x - p.pos.x, at.z - p.pos.z); if (dist > 9) { vis = true; const touch = this.input.device === 'touch'; const c = v.camera, dx = at.x - c.position.x, dz = at.z - c.position.z, f = c.getWorldDirection(v.tmp), front = f.x * dx + f.z * dz > 0, W = innerWidth, H = innerHeight, o = front ? v.project(at.x, at.y + 2.4, at.z) : null; let x = o ? o.x : (f.x * dz - f.z * dx > 0 ? W : 0), y = o ? o.y : H * 0.4; let cx = Math.max(46, Math.min(W - 46, x)); const corner = touch && cx > W - 270 && y > H - 290; let cy = corner ? Math.max(76, H - 290) : Math.max(H * 0.14, Math.min(H * 0.66, y)); const tall = H > W, small = W <= 900 || H <= 520; m.classList.toggle('side', !o || cx !== x);
      // En pantallas pequeñas, ni sobre el mapa ni sobre la misión.
      if (touch && small && C.map.mode !== 'no' && cx > W - 185 && cy < (tall ? 236 : 170)) { if (tall) cy = 236; else cx = W - 185; } if (small && cx < 250 && cy < 204) cy = 204;
      m.style.transform = `translate(${cx}px, ${cy}px)`; const t = `${Math.round(dist)} m`; if (m.lastElementChild!.textContent !== t) m.lastElementChild!.textContent = t; } } m.classList.toggle('hide', !vis);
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

  mapTab(sec: HTMLElement, travel: (n: string) => void, shown?: string): void {
    const L = this.g.level, R = L.regions.find((r) => r.id === shown) ?? L.region(this.g.player.pos.x, this.g.player.pos.z)!, A = this.art, on = (o: { x: number; z: number }) => L.region(o.x, o.z) === R;
    const s = this.s, p = this.g.player, w = el('div', 'map', '', sec), c = el('canvas', '', '', w), side = el('div', 'mapside', '', sec); c.width = c.height = PX; const x = c.getContext('2d')!; x.scale(PX / MAP, PX / MAP); sec.classList.add('wide');
    x.drawImage(A.get(R), 0, 0, MAP, MAP); x.filter = `blur(${7 * PX / MAP}px)`; x.imageSmoothingEnabled = true; for (let k = 0; k < 3; k++) x.drawImage(A.fog(R.id), -6, -6, MAP + 12, MAP + 12); x.filter = 'none'; const known = (a: number, b: number) => A.known(R, a, b);
    // Rótulos: del mismo tamaño en pantalla se vea como se vea el mapa, y sin pisarse unos a otros
    const fs = 13 * Math.max(1, Math.min(2.2, MAP / (w.clientWidth || MAP) * 0.85)), used: [number, number, number, number][] = L.tables.filter((k) => on(k) && known(k.x, k.z)).map((k) => { const q = A.at(R, k.x, k.z), h = fs * 0.7; return [q.x - h, q.y - h, q.x + h, q.y + h]; }), named = new Set<string>(); x.textAlign = 'center'; x.font = `700 ${fs}px "Segoe UI", system-ui, sans-serif`; x.lineJoin = 'round';
    for (const z of this.g.level.zones) {
      if (z.r >= 60 || z.y !== undefined || named.has(z.name) || !on(z) || !known(z.x, z.z)) continue; named.add(z.name); const q = A.at(R, z.x, z.z), m = x.measureText(z.name).width / 2 + 4, X = Math.max(m + 4, Math.min(MAP - m - 4, q.x)), Y0 = q.y - Math.min(26, z.r * 0.8);
      const Y = [0, -1, 1, -2, 2, 3].map((k) => Y0 + k * fs * 1.15).find((y) => y > fs + 4 && y < MAP - 6 && used.every(([l, t, r, b]) => X + m < l || X - m > r || y + 3 < t || y - fs > b)); if (Y === undefined) continue;
      used.push([X - m, Y - fs, X + m, Y + 3]); x.lineWidth = fs * 0.31; x.strokeStyle = '#fffaf0e0'; x.strokeText(z.name, X, Y); x.fillStyle = '#3a2028'; x.fillText(z.name, X, Y);
    }
    for (const n of this.g.level.props) if (n.kind === 'chest' && on(n) && known(n.x, n.z) && !s.data.taken['chest:' + n.id]) { const q = A.at(R, n.x, n.z); if (s.data.rests.length > 1) { x.fillStyle = '#c5a059'; x.strokeStyle = '#3a2a24'; x.lineWidth = 1.5; x.fillRect(q.x - 4, q.y - 3, 8, 6); x.strokeRect(q.x - 4, q.y - 3, 8, 6); } }
    const pct = (a: number, b: number) => { const q = A.at(R, a, b); return `left:${(q.x / MAP) * 100}%;top:${(q.y / MAP) * 100}%`; }, t = s.tracked(), q = this.g.compass.target; if (q && s.data.compass && on(q.pos)) { const i = el('i', 'hallazgo', '', w); i.setAttribute('style', pct(q.pos.x, q.pos.z)); i.title = `${FIND_NAMES[this.g.compass.find]} (Destinofortuna)`; } if (t?.at && on(t.at)) el('i', 'goal', '', w).setAttribute('style', pct(t.at.x, t.at.z)); if (on(p.pos)) el('i', 'me', '', w).setAttribute('style', `${pct(p.pos.x, p.pos.z)};transform:translate(-50%,-50%) rotate(${Math.PI / 2 - p.yaw}rad)`);
    el('h3', '', R.name, side); const seen = L.regions.filter((r) => s.visited(r.id)); if (seen.length > 1) { const g = el('div', 'seg', '', side); for (const r of seen) { const b = button(r.name.split(' ')[0], 'btn' + (r === R ? ' on' : ''), () => { sec.innerHTML = ''; this.mapTab(sec, travel, r.id); }, g); b.setAttribute('aria-pressed', String(r === R)); } } const danger = this.g.inDanger(); el('p', '', danger ? 'No puedes viajar con enemigos encima.' : 'Elige un cristal despierto para viajar hasta él.', side);
    for (const k of this.g.level.tables) { if (!on(k)) continue; const been = s.data.rests.includes(k.name); if (!been) { if (known(k.x, k.z)) el('i', 'pin off', '', w).setAttribute('style', pct(k.x, k.z)); continue; } const go = () => travel(k.name), pin = button('', 'pin', go, w); pin.setAttribute('style', pct(k.x, k.z)); pin.title = k.name; pin.tabIndex = -1; const b = button(k.name, 'btn', go, side); pin.disabled = b.disabled = danger; b.onmouseenter = b.onfocus = () => pin.classList.add('on'); b.onmouseleave = b.onblur = () => pin.classList.remove('on'); }
    if (!L.tables.some((k) => on(k) && s.data.rests.includes(k.name))) el('p', '', 'Aún no has despertado ningún cristal de aquí.', side); el('small', '', 'Los cristales azules están dormidos; a los amarillos se puede viajar. Los rectángulos dorados son cofres sin abrir.' + (s.has('brujula') ? ' La estrella es lo que señala la Destinofortuna.' : ''), side);
    el('h4', '', 'Mapa en pantalla', side); const mm = el('div', 'seg', '', side); for (const [l, v] of MAP_MODES) { const b = button(l, 'btn' + (C.map.mode === v ? ' on' : ''), () => { C.map.mode = v; saveSettings(); for (const k of mm.children) { k.classList.toggle('on', k === b); k.setAttribute('aria-pressed', String(k === b)); } }, mm); b.setAttribute('aria-pressed', String(C.map.mode === v)); }
  }
  shop(sec: HTMLElement, again: () => void): void {
    const s = this.s, p = this.g.player; el('h3', '', 'Tienda de la taberna', sec); el('p', '', `Llevas <b>${s.data.coins}</b> monedas de plata.`, sec);
    for (const [k, n, d, h] of [['potion', 'Poción de vida', 'Cura la mitad de tu vida. Se bebe con la tecla de usar.', `${p.potions} de ${C.potion.max}`], ['shard', 'Fragmento de vida', `Tu vida máxima sube ${C.shop.shardHp} puntos para siempre.`, `${s.data.shards} de ${C.shop.shardMax}`]] as const) { const r = el('div', 'card', `<i class="ic ${k}"></i><div><b>${n}</b> <small>${h}</small><p>${d}</p></div>`, sec), why = s.cannotBuy(k), b = button(why ?? `${C.shop[k]} monedas`, 'btn' + (why ? '' : ' pri'), () => { s.buy(k); again(); }, r); b.disabled = !!why; }
  }
}
