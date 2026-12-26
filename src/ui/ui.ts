// Interfaz en DOM: portada, HUD, ventana de juego, panel de ajustes y táctil.
import type { Puppet } from '../sim/enemies/theater.ts';
import { BUOYS } from '../data/harbor.ts';
import './style.css';
import { ACTIONS, ACTION_IDS, bind, controls, keyName, padName, resetControls, SCHEMES, setScheme, tokenName, type Action, type SchemeId } from '../core/controls.ts';
import type { Input } from '../core/input.ts';
import { goMode } from '../core/mode.ts';
import { wrap, yawOf } from '../core/math.ts';
import { saveSettings } from '../core/save.ts';
import { applyPreset, CONFIG as C, DEFAULTS, getPath, PRESETS, setPath, TUNABLES } from '../data/config.ts';
import { TRIALS, type Trial } from '../data/trials.ts';
import type { GameEvent } from '../sim/events.ts';
import type { Game } from '../sim/game.ts';
import type { Enemy } from '../sim/enemies/enemy.ts';
import { Mecha } from '../sim/enemies/scrap.ts';
import type { GameView } from '../render/view.ts';
import { ui as snd } from '../audio/sounds.ts';
import { button, el } from './dom.ts';
import { PartyUI } from './party-ui.ts';
import { CHARS, type CharId } from '../data/characters.ts';
import { MAP_MODES } from './minimap.ts';
import { StoryUI } from './story-ui.ts';
import { LAMPS } from '../data/forge.ts';
import type { WolfDragon } from '../sim/kits/wolfdragon.ts';
// @ts-ignore — módulos JS.
import { applyVolume } from '../audio/audio.js';
// @ts-ignore
import { platform } from '../core/platform.js';

export type Screen = 'title' | 'play' | 'menu';
type Tab = 'mapa' | 'misiones' | 'amuletos' | 'equipo' | 'yunque' | 'fuente' | 'matraz' | 'rosal' | 'tienda' | 'tecnicas' | 'viajar' | 'controles' | 'opciones';
const EYE = '<svg viewBox="0 0 32 32" fill="none" stroke="#c5a059" stroke-width="2.4"><path d="M2 16C8 7 24 7 30 16 24 25 8 25 2 16Z"/><circle cx="16" cy="16" r="5" fill="#c5a059"/></svg>';

export class UI {
  screen: Screen = 'title';
  lab = false;
  /** Solo en la historia. */
  story: StoryUI | null = null; private party: PartyUI; private techWho: CharId | null = null; hasSave = false; onNew = (): void => {};
  onStart = (): void => {}; onTitle = (): void => {}; onRestart = (): void => {}; onTravel = (_x: number, _z: number, _y?: number): void => {};
  private root = document.getElementById('ui')!;
  private hud: HTMLElement; private hp: HTMLElement[]; private hpText: HTMLElement; private mp: HTMLElement; private mpBar: HTMLElement; private pots: HTMLElement;
  private keys: HTMLElement; private zone: HTMLElement; private tip: HTMLElement; private toastEl: HTMLElement; private fps: HTMLElement; private dbg: HTMLElement; private vig: HTMLElement; private fade: HTMLElement; private info: HTMLElement;
  private heat: HTMLElement; private boss: HTMLElement; private bossW = ''; private shout: HTMLElement; private lap: HTMLElement; private fear: HTMLElement; private grip: HTMLElement; private fearK = 0; private fearS = '';
  private floats: HTMLElement; private nums: { e: HTMLElement; x: number; y: number; z: number; t: number; dx: number; life: number }[] = []; private bars = new Map<Enemy, { e: HTMLElement; i: HTMLElement }>();
  private title: HTMLElement; private modal: HTMLElement; private section!: HTMLElement; private tabs = new Map<Tab, HTMLElement>(); private tab: Tab = 'tecnicas';
  private panel: HTMLElement; private touch: HTMLElement;
  private specialKey: HTMLElement | null = null; private swapKey: HTMLElement | null = null; private compassKey: HTMLElement | null = null; private who = '';
  private toastT = 0; private zoneT = 0; private lastZone = ''; private tipKey = ''; private device = ''; private frames: number[] = []; private cache: Record<string, string> = {};
  private g: Game; private input: Input; private slow = 0;

  constructor(g: Game, input: Input, trial: Trial | null = null) {
    this.g = g; this.input = input;
    const r = this.root;
    this.fear = el('div', 'fear', '<i></i><b></b>', r); this.grip = el('div', 'grip hide', '<span></span><div><i></i></div>', r); this.floats = el('div', 'floats', '', r); this.boss = el('div', 'boss hide', '<h4></h4><div class="vida"><i></i><i></i></div><p></p>', r); this.shout = el('div', 'shout hide', '', r); this.lap = el('div', 'lap hide', '<b></b><span></span>', r); this.vig = el('div', 'vig', '', r);
    this.hud = el('div', 'hud', `<div class="face">${EYE}</div><div class="bar hp"><i class="lag"></i><i class="v"></i><b></b></div><div class="bar mp"><i class="v"></i></div><div class="bar heat hide" title="Calor de las garras"><i class="v"></i></div><div class="pots"></div>`, r);
    this.hp = [...this.hud.querySelectorAll<HTMLElement>('.hp i')]; this.hpText = this.hud.querySelector('.hp b')!; this.mpBar = this.hud.querySelector('.mp')!; this.mp = this.hud.querySelector('.mp i')!; this.pots = this.hud.querySelector('.pots')!;
    this.party = new PartyUI(r, this.hud.querySelector('.face')!, g); this.heat = this.hud.querySelector('.heat')!;
    this.info = el('div', 'info', '', r); this.fps = el('div', 'fps', '', this.info); this.dbg = el('div', 'dbg', '', this.info);
    this.keys = el('div', 'keys', '', r); this.zone = el('div', 'zone', '<h2></h2>', r); this.tip = el('div', 'tip hide', '', r); this.toastEl = el('div', 'toast', '', r);
    this.clickEl = el('div', 'clic hide', 'Haz clic para mover la cámara con el ratón', r);
    this.touch = this.buildTouch(); this.fade = el('div', 'fade', '', r);
    this.panel = this.buildPanel(); this.modal = this.buildModal();
    this.title = el('div', 'title', '<h1>RE·IMAGE<small>3D</small></h1><p></p>', r);
    const m = el('div', 'menu', '', this.title);
    if (g.story) {
      const old = (this.hasSave = Object.keys(g.story.data.flags).length > 0);
      if (old) button('Continuar', '', () => this.play(), m);
      const again = trial ? 'Empezar la prueba de nuevo' : 'Nueva partida', fresh = button(old ? again : 'Jugar', '', () => { if (!old) { this.play(); return; } if (fresh.dataset.sure) this.onNew(); else { fresh.dataset.sure = '1'; fresh.textContent = 'Borrar y empezar: pulsa otra vez'; } }, m); fresh.onblur = () => { if (fresh.dataset.sure) { delete fresh.dataset.sure; fresh.textContent = again; } };
      if (trial) button('Volver a mi partida', '', () => goMode(''), m); else { button('Probar un bioma', '', () => this.trials(m), m); button('Campo de pruebas', '', () => goMode('campo'), m); button('Editor del mundo', '', () => goMode('editor'), m); } this.story = new StoryUI(r, this.hud, g, input, (s) => this.keysIn(s));
    } else { button('Entrar al campo de pruebas', '', () => this.play(), m); button('Volver a la historia', '', () => goMode(''), m); }
    this.title.querySelector('p')!.textContent = trial ? `Prueba: ${trial.name}, ${trial.text}. Se guarda aparte: tu partida no cambia.` : g.story ? 'El Ojo de la Calamidad.' : 'Campo de pruebas: afina la sensación con el panel de ajustes (Tab).';
    button('Controles', '', () => this.openMenu('controles'), m); button('Opciones', '', () => this.openMenu('opciones'), m); button('Pantalla completa', '', () => platform.toggleFullscreen(), m);
    if (platform.target === 'steam' || platform.target === 'android') button('Salir', '', () => platform.quit(), m);
    this.refresh(); (m.firstChild as HTMLElement).focus();
  }

  /** Lista de biomas para probar, en el sitio del menú de la portada. */
  private trials(m: HTMLElement): void {
    const back = [...m.children], p = this.title.querySelector('p')!, text = p.textContent; m.replaceChildren(); p.textContent = 'Empieza en la entrada de un bioma, con lo anterior hecho. Se guarda aparte: tu partida no cambia.';
    m.classList.add('many'); for (const t of TRIALS) button(`${t.name}<small>${t.text}</small>`, '', () => { sessionStorage.setItem('reimage3d.empezar', '1'); goMode('bioma=' + t.id); }, m);
    button('Atrás', '', () => { m.classList.remove('many'); m.replaceChildren(...back); p.textContent = text; (back.find((b) => b.textContent === 'Probar un bioma') as HTMLElement).focus(); }, m); (m.firstChild as HTMLElement).focus();
  }

  // --- Pantallas ---
  play(): void { const first = this.title.parentElement && !this.title.classList.contains('hide'); this.screen = 'play'; if (first) this.onStart(); this.refresh(); this.input.clear(); (document.activeElement as HTMLElement)?.blur(); saveSettings(); }
  openMenu(tab: Tab): void { this.techWho = null; this.returnTo = this.screen === 'title' ? 'title' : 'play'; this.screen = 'menu'; this.show(tab); this.refresh(); this.input.clear(); (this.tabs.get(tab) ?? this.section.querySelector<HTMLElement>('button:not(:disabled)') ?? this.modal.querySelector('button')!).focus(); }
  private returnTo: Screen = 'play';
  back(): void { this.input.capture = null; if (this.returnTo === 'title') { this.screen = 'title'; this.refresh(); saveSettings(); this.title.querySelector('button')!.focus(); } else this.play(); snd.back(); }
  toggleLab(): void { this.lab = !this.lab; this.refresh(); if (!this.lab) { (document.activeElement as HTMLElement)?.blur(); saveSettings(); } }
  private refresh(): void {
    const playing = this.screen === 'play', t = this.screen === 'title' || (this.screen === 'menu' && this.returnTo === 'title');
    this.title.classList.toggle('hide', !t); this.modal.classList.toggle('hide', this.screen !== 'menu');
    for (const e of [this.hud, this.keys, this.info, this.zone, this.floats, this.party.root]) e.classList.toggle('hide', t);
    this.panel.classList.toggle('hide', !this.lab || !playing); this.keys.classList.toggle('hide', t || this.lab); this.story?.show(playing);
    this.touch.classList.toggle('hide', !playing || !platform.coarse); this.info.style.right = this.lab && playing ? '360px' : '';
  }
  /** Teclas dentro de los menús: flechas, saltar o Intro para aceptar, Esc para volver. */
  menuInput(): void {
    const i = this.input, box = this.screen === 'title' ? this.title : this.modal;
    if (this.screen === 'menu' && (i.consume('pause') || i.consume('menu') || (controls.scheme === 'clasico' && i.consume('dash')))) { this.back(); return; }
    const list = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((e) => e.offsetParent && e.tabIndex >= 0), cur = document.activeElement as HTMLElement, at = list.indexOf(cur);
    const go = (d: number) => { const n = list[(at + d + list.length) % list.length]; n?.focus(); n?.scrollIntoView({ block: 'nearest' }); snd.move(); };
    if (i.consume('down')) go(1); if (i.consume('up')) go(at < 0 ? 0 : -1);
    if (i.consume('right') && this.screen === 'menu' && cur?.closest('nav')) { this.section.querySelector<HTMLElement>('button, input')?.focus(); snd.move(); }
    if (i.consume('left') && this.screen === 'menu') { (this.tabs.get(this.tab) ?? this.modal.querySelector('button')!).focus(); snd.move(); }
    if (i.consume('jump') || i.consume('attack')) { if (at >= 0) cur.click(); else list[0]?.focus(); }
    i.clear();
  }

  // --- Ventana ---
  private buildModal(): HTMLElement {
    const m = el('div', 'modal hide', '', this.root), w = el('div', 'win', '', m), n = el('nav', '', '<h2>En pausa</h2>', w); w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Menú');
    button('Continuar', '', () => this.back(), n);
    const extra = this.g.story ? [['mapa', 'Mapa'], ['misiones', 'Misiones'], ['amuletos', 'Amuletos y objetos'], ['equipo', 'Equipo']] as const : [['viajar', 'Viajar']] as const;
    for (const [t, l] of [...extra, ['tecnicas', 'Técnicas'], ['controles', 'Controles'], ['opciones', 'Opciones']] as const) this.tabs.set(t, button(l, '', () => this.show(t), n));
    el('div', 'sep', '', n);
    if (!this.g.story) button('Empezar de nuevo', '', () => { this.returnTo = 'play'; this.onRestart(); this.play(); }, n); button('Ir a la portada', '', () => { this.screen = 'title'; this.onTitle(); this.refresh(); this.title.querySelector('button')!.focus(); }, n);
    this.section = el('section', '', '', w); return m;
  }
  private show(t: Tab): void {
    this.tab = t; this.input.capture = null; for (const [k, b] of this.tabs) b.classList.toggle('on', k === t);
    const s = this.section; s.innerHTML = ''; s.scrollTop = 0; s.classList.remove('wide'); const again = () => { this.show(t); this.section.querySelector<HTMLElement>('button:not(:disabled)')?.focus(); };
    if (t === 'mapa') this.story!.mapTab(s, (n) => { if (this.g.story!.travel(n)) { this.returnTo = 'play'; this.resetZone(); this.play(); } });
    if (t === 'misiones') this.story!.quests(s, again);
    if (t === 'tienda') this.story!.shop(s, again);
    if (t === 'tecnicas') this.party.techs(s, (x) => this.keysIn(x), this.techWho ?? this.g.player.who, (id) => { this.techWho = id; this.show(t); this.section.querySelector<HTMLElement>('.picks .on')?.focus(); });
    if (t === 'amuletos') this.party.amulets(s, again);
    if (t === 'equipo') this.party.roster(s, again);
    if (t === 'yunque') { const p = this.g.player.pos, brok = this.g.level.region(p.x, p.z)?.id === 'fragua'; if (brok) el('p', '', 'Fuego de volcán. Maese Brok afila lo que le traigáis: espadas, ganchos o garras.', s); this.party.anvil(s, again, brok ? 'Yunque de Brok' : 'Yunque de Dura'); }
    if (t === 'fuente') this.party.anvil(s, again, 'Fuente de luz', ['maga', 'alquimista', 'titiritero']); if (t === 'matraz') { el('p', '', 'Nuestra ciencia es exacta: con unas monedas de plata, vuestra masa golpeará con más densidad.', s); this.party.anvil(s, again, 'Laboratorio gelatinoso', ['rosa', 'metal']); } if (t === 'rosal') { el('p', '', 'Una hoja élfica no se forja: se templa con savia de rosal.', s); this.party.anvil(s, again, 'Rosal templador', ['esgrimista']); }
    if (t === 'viajar') {
      el('h3', '', 'Viajar a una zona', s); const p = el('div', 'places', '', s), go = (n: string, x: number, z: number, y?: number) => button(n, 'btn', () => { this.returnTo = 'play'; this.onTravel(x, z, y); this.play(); }, p);
      const at: Record<string, [number, number, number?]> = { 'Campamento': [0, -56], 'Arena central': [0, -13], 'Circuito de saltos': [-31, -38], 'Pradera de los lobos': [33, 2], 'Meseta de los tiradores': [4, 21], 'Casa en ruinas': [34, -32], 'Foso de lava': [-24, 22] };
      for (const z of this.g.level.zones) go(z.name, ...(at[z.name] ?? [z.x, z.z]) as [number, number]); go('Mirador de la torre', -51, -10, 24.6); go('Recta de velocidad', -66, -76); go('Foso de pinchos', 20, -32);
    }
    if (t === 'controles') {
      el('h3', '', 'Controles', s); const sc = el('div', 'schemes', '', s);
      for (const id of Object.keys(SCHEMES) as SchemeId[]) { const k = SCHEMES[id], on = controls.scheme === id, b = button(`<b>${k.name}</b><span>${k.text}</span>`, 'btn' + (on ? ' on' : ''), () => { if (controls.scheme !== id) setScheme(id); this.device = ''; saveSettings(); this.show('controles'); this.section.querySelector<HTMLElement>('.schemes .on')?.focus(); }, sc); b.setAttribute('aria-pressed', String(on)); }
      this.choice(s, 'Modo apuntado al atacar', [['No', false], ['Sí', true]], C.lock.auto, (v) => { C.lock.auto = v; });
      el('p', '', 'Pulsa en una casilla y luego la tecla o el botón (del ratón o del mando) que quieras.', s);
      for (const sys of [false, true]) {
        el('h4', '', sys ? 'Sistema' : 'Juego', s);
        for (const a of ACTIONS) { if (('system' in a && a.system) !== sys && !(sys === false && !('system' in a))) continue; const r = el('div', 'row', `<span>${a.label}</span>`, s); for (const kind of ['keys', 'pad'] as const) this.binder(kind, a.id, r); }
      }
      const r = el('div', 'seg', '', s); r.style.marginTop = '16px'; button('Restablecer este esquema', 'btn', () => { resetControls(); this.device = ''; saveSettings(); this.show('controles'); }, r);
    }
    if (t === 'opciones') {
      el('h3', '', 'Opciones', s); el('h4', '', 'Sonido', s);
      for (const [k, l] of [['volume', 'Volumen general'], ['music', 'Música'], ['sfx', 'Efectos']] as const) { const r = el('div', 'row two', `<span>${l}</span>`, s), i = el('input', '', '', r); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(C.audio[k]); i.setAttribute('aria-label', l); i.oninput = () => { C.audio[k] = +i.value; applyVolume(); }; }
      this.choice(s, 'Silencio', [['No', false], ['Sí', true]], C.audio.muted, (v) => { C.audio.muted = v; applyVolume(); });
      el('h4', '', 'Imagen', s);
      this.choice(s, 'Calidad', [['Baja', 'baja'], ['Media', 'media'], ['Alta', 'alta']], C.render.quality, (v) => { C.render.quality = v; C.render.auto = false; });
      this.choice(s, 'Bajar la calidad si va lento', [['No', false], ['Sí', true]], C.render.auto, (v) => { C.render.auto = v; });
      this.choice(s, 'Mostrar FPS y datos', [['No', false], ['Sí', true]], C.debug.showInfo, (v) => { C.debug.showInfo = v; });
      const r = el('div', 'row two', '<span>Pantalla completa</span>', s); button('Cambiar', 'btn', () => platform.toggleFullscreen(), el('div', '', '', r));
      if (this.g.story) this.choice(s, 'Mapa en pantalla', MAP_MODES, C.map.mode, (v) => { C.map.mode = v; });
      el('h4', '', 'Cámara', s);
      const c = el('div', 'row two', '<span>Sensibilidad</span>', s), i = el('input', '', '', c); i.type = 'range'; i.min = '0.2'; i.max = '3'; i.step = '0.1'; i.value = String(C.camera.sensitivity); i.setAttribute('aria-label', 'Sensibilidad de cámara'); i.oninput = () => { C.camera.sensitivity = +i.value; };
      this.choice(s, 'Eje vertical invertido', [['No', false], ['Sí', true]], C.camera.invertY, (v) => { C.camera.invertY = v; });
      if (this.g.story) this.choice(s, 'Mirar al personaje al descansar', [['No', false], ['Sí', true]], C.camera.idle, (v) => { C.camera.idle = v; });
    }
  }
  private choice<const T extends string | boolean>(s: HTMLElement, label: string, opts: readonly (readonly [string, T])[], v: T, on: (v: T) => void): void {
    const r = el('div', 'row two', `<span>${label}</span>`, s), g = el('div', 'seg', '', r);
    for (const [l, o] of opts) { const b = button(l, 'btn' + (o === v ? ' on' : ''), () => { on(o); for (const k of g.children) k.classList.toggle('on', k === b); saveSettings(); }, g); b.setAttribute('aria-pressed', String(o === v)); }
  }
  private binder(kind: 'keys' | 'pad', a: Action, r: HTMLElement): void {
    const b = button((kind === 'keys' ? keyName : padName)(a), 'btn', () => {
      b.textContent = kind === 'keys' ? 'Pulsa tecla…' : 'Pulsa botón…'; b.classList.add('wait');
      const wait = () => { this.input.capture = (k, token) => { if (k !== kind) { wait(); return; } if (token !== 'Escape' || a === 'pause') bind(kind, a, token); saveSettings(); const top = this.section.scrollTop; this.show('controles'); this.section.scrollTop = top; this.input.clear(); }; };
      wait();
    }, r); b.title = kind === 'keys' ? 'Teclado' : 'Mando';
  }

  // --- Panel de ajustes en vivo ---
  private buildPanel(): HTMLElement {
    const p = el('aside', 'panel hide', '<h2>Panel de ajustes</h2><p>Los cambios se aplican mientras juegas y se guardan al cerrar.</p>', this.root), rows: (() => void)[] = [];
    const seg = el('div', 'seg', '', p); for (const [id, v] of Object.entries(PRESETS)) button(v.label, 'btn', () => { applyPreset(id); for (const f of rows) f(); }, seg);
    const ch = el('div', 'checks', '', p);
    for (const [l, get, set] of [['Invencible', () => C.debug.godMode, (v: boolean) => { C.debug.godMode = v; }], ['Maná infinito', () => C.debug.infiniteMana, (v: boolean) => { C.debug.infiniteMana = v; }], ['Congelar enemigos', () => C.enemies.frozen, (v: boolean) => { C.enemies.frozen = v; }], ['Ver cuerpos', () => C.debug.showHitboxes, (v: boolean) => { C.debug.showHitboxes = v; }], ['Ver datos', () => C.debug.showInfo, (v: boolean) => { C.debug.showInfo = v; }]] as const) { const b = el('label', '', '', ch), i = el('input', '', '', b); i.type = 'checkbox'; i.checked = get(); i.onchange = () => { set(i.checked); i.blur(); }; b.append(l); }
    TUNABLES.forEach((g, n) => {
      const d = el('details', '', `<summary>${g.group}</summary>`, p); d.open = n < 2;
      for (const [path, name, a, z, st] of g.items) {
        const l = el('label', '', `<span>${name}</span><b></b>`, d), i = el('input', '', '', l), b = l.querySelector('b')!; i.type = 'range'; i.min = String(a); i.max = String(z); i.step = String(st); l.title = `Por defecto: ${getPath(path, DEFAULTS)}`;
        const show = () => { const v = getPath(path); i.value = String(v); b.textContent = String(+v.toFixed(3)); l.classList.toggle('mod', v !== getPath(path, DEFAULTS)); };
        i.oninput = () => { setPath(path, +i.value); show(); }; i.onchange = () => i.blur(); show(); rows.push(show);
      }
    });
    const s = el('div', 'seg', '', p); button('Restablecer todo', 'btn', () => { for (const g of TUNABLES) for (const [k] of g.items) setPath(k, getPath(k, DEFAULTS)); applyPreset('tres'); for (const f of rows) f(); }, s); button('Copiar valores', 'btn', () => { void navigator.clipboard?.writeText(JSON.stringify(Object.fromEntries(TUNABLES.flatMap((g) => g.items.map((i) => [i[0], getPath(i[0])]))), null, 1)); this.toast('Valores copiados'); }, s); button('Cerrar', 'btn pri', () => this.toggleLab(), s);
    return p;
  }

  /** 0 en seco, 1 de pie sobre agua honda, 2 buceando: cambia lo que dicen las teclas. */ private wet = 0; private focusKey: HTMLElement | null = null; private jumpKey: HTMLElement | null = null;
  // --- Táctil ---
  private buildTouch(): HTMLElement {
    const t = el('div', 'touch hide', '', this.root), st = el('div', 'stick', '<i></i>', t), knob = st.firstChild as HTMLElement;
    const move = (e: PointerEvent) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } /* A tope antes del borde: el pulgar no mira dónde está. */ const k = Math.min(1 / Math.max(l, 1e-3), 1.3); this.input.touchStick = l > 1 ? { x, y: -y } : { x: x * k, y: -y * k }; this.input.device = 'touch'; knob.style.transform = `translate(${x * 46}px, ${y * 46}px)`; };
    const end = () => { this.input.touchStick = { x: 0, y: 0 }; knob.style.transform = ''; };
    st.onpointerdown = (e) => { st.setPointerCapture(e.pointerId); move(e); }; st.onpointermove = (e) => { if (st.hasPointerCapture(e.pointerId)) move(e); }; st.onpointerup = st.onpointercancel = end;
    const B: [Action, string, number, number, string][] = [['jump', 'Saltar', 18, 18, 'big'], ['attack', 'Atacar', 104, 22, 'big'], ['dash', 'Dash', 26, 106, ''], ['magic', 'Magia', 100, 110, ''], ['special', 'Escudo', 172, 90, ''], ['focus', 'Enfoque', 194, 20, ''], ['item', 'Usar', 170, 160, ''], ['swap', 'Relevo', 96, 176, ''], ['compass', 'Brújula', 24, 184, 'mini']];
    for (const [a, l, r, b, c] of B) { const k = el('button', c, l, t); k.style.right = `max(${r}px, calc(env(safe-area-inset-right) + ${r}px))`; k.style.bottom = b + 'px'; const set = (v: boolean) => { this.input.setTouch(a, v); k.classList.toggle('on', v); }; if (a === 'special') this.specialKey = k; if (a === 'swap') this.swapKey = k; if (a === 'compass') this.compassKey = k; if (a === 'focus') this.focusKey = k; if (a === 'jump') this.jumpKey = k; /* Sobre agua honda, un toque en Enfoque ya es bucear: con un pulgar no se pulsan dos botones. */ k.onpointerdown = (e) => { k.setPointerCapture(e.pointerId); set(true); if (a === 'focus' && this.wet === 1) { setTimeout(() => this.input.setTouch('jump', true), 50); setTimeout(() => this.input.setTouch('jump', false), 140); } e.preventDefault(); }; k.onpointerup = k.onpointercancel = () => set(false); }
    const sys = el('button', 'sys', '❚❚', t); sys.style.right = '14px'; sys.style.top = '14px'; sys.setAttribute('aria-label', 'Pausa'); sys.onclick = () => this.openMenu(this.g.story ? 'mapa' : 'tecnicas');
    return t;
  }

  private keysIn(s: string): string {
    const pad = this.input.device === 'gamepad', name = (a: Action) => (pad ? padName : keyName)(a);
    const T: Record<string, string> = { move: 'Palanca', jump: 'Saltar', attack: 'Atacar', dash: 'Dash', magic: 'Magia', special: CHARS[this.g.player.who].special, swap: 'Relevo', focus: 'Enfoque', item: 'Usar', compass: 'Brújula', menu: '❚❚', pause: '❚❚', mapMode: '⟳' };
    // La explosión tiene tecla propia en el esquema 3D; en los demás, enfoque + habilidad.
    const own = this.input.device === 'keyboard' ? controls.keys.burst.length : pad ? controls.pad.burst.length : 0; s = s.replace(/\{boom\}/g, own ? '{burst}' : '{focus} + {special}');
    return s.replace(/\{(\w+)\}/g, (_, k: string) => {
      if (this.input.device === 'touch' && T[k]) return `<kbd>${T[k]}</kbd>`;
      if (k === 'move') return pad ? '<kbd>Stick</kbd>' : ['up', 'left', 'down', 'right'].map((a) => `<kbd>${controls.keys[a as Action].map(tokenName)[0] ?? '—'}</kbd>`).join('');
      return ACTION_IDS.includes(k as Action) ? `<kbd>${name(k as Action).split(' / ')[0]}</kbd>` : k;
    });
  }
  toast(s: string, t = 1.8): void { this.toastEl.textContent = s; this.toastT = t; this.toastEl.classList.add('on'); }

  // --- Durante la partida ---
  events(list: GameEvent[]): void {
    this.story?.events(list);
    for (const e of list) {
      if (e.type === 'hit') this.num(e, String(Math.round(e.a ?? 0)), (e.a ?? 0) >= 20 ? 'num big' : 'num');
      else if (e.type === 'hurt') this.num(e, '−' + Math.round(e.a ?? 0), 'num me');
      else if (e.type === 'denied') { if (e.text) this.toast(e.text); }
      else if (e.type === 'toast') this.toast(e.text!, 3);
      else if (e.type === 'banner' || e.type === 'tip' || e.type === 'quest') continue;
      else if (e.type === 'rest') { if (!e.kind) this.toast(`${e.text}: descanso y punto de regreso`); }
      else if (e.type === 'noMana') { this.mpBar.classList.remove('low'); void this.mpBar.offsetWidth; this.mpBar.classList.add('low'); }
      else if (e.type === 'idle') { if (e.text) this.num(e, e.text, e.kind === 'nombre' ? 'num rot' : 'num txt', e.kind === 'nombre' ? 2.6 : 1.4, e.kind === 'nombre' ? '' : '#ffe9a8'); }
      else if (e.text && this.g.idle.of(this.g.player.who)) this.num({ ...e, y: e.y + 0.1 }, e.text, 'num txt', 1.3, e.color);
      else if (e.text) this.num({ ...e, y: e.y + 0.7 }, e.text, 'num txt');
    }
  }
  private num(p: { x: number; y: number; z: number }, text: string, cls: string, life = 0.85, color = ''): void { if (this.nums.length > 26) this.nums.shift()!.e.remove(); const e = el('div', cls, '', this.floats); e.textContent = text; e.style.color = color; e.style.transform = 'translate(-999px,0)'; const calm = life > 0.9; this.nums.push({ e, x: p.x, y: p.y + (calm ? 0 : 0.5), z: p.z, t: 0, dx: calm ? 0 : (Math.random() - 0.5) * 46, life }); }
  private set(k: string, e: HTMLElement, prop: 'width' | 'opacity', v: string): void { if (this.cache[k] !== v) { this.cache[k] = v; e.style[prop] = v; } }

  /** El miedo del Títere Gigante: bordes negros, latido rojo cuando pierde la cabeza y visión de túnel cuando te arrastra. */
  private dread(g: Game, v: GameView): void {
    const e = g.enemies.find((q) => q.type === 'titere') as Puppet | undefined, p = g.player, c = !p.dead && e && p.captured?.by === e ? p.captured : null; this.fearK += ((e && !g.story?.busy ? e.gloom : 0) - this.fearK) * 0.06; const k = Math.round(this.fearK * 25) / 25, q = c ? v.project(p.pos.x, p.pos.y + 1, p.pos.z) : null;
    const now = [k, !!e && e.headless && e.state !== 'ending' && !c, q && Math.round(q.x), q && Math.round(q.y), c?.n].join(); if (now === this.fearS) return; this.fearS = now;
    this.fear.style.opacity = String(k); this.fear.classList.toggle('hide', k < 0.03); this.fear.classList.toggle('rojo', !!e && e.headless && e.state !== 'ending'); this.fear.classList.toggle('tunel', !!q); this.grip.classList.toggle('hide', !q); if (!q || !c) return;
    this.fear.style.setProperty('--x', `${q.x}px`); this.fear.style.setProperty('--y', `${q.y}px`); this.grip.style.transform = `translate(-50%, 0) translate(${Math.round(q.x)}px, ${Math.round(Math.min(innerHeight - 90, q.y + 70))}px)`; const s = this.grip.children[0], t = '¡Machaca atacar!'; if (s.textContent !== t) s.textContent = t; (this.grip.children[1].firstChild as HTMLElement).style.width = `${Math.min(1, c.n / c.need) * 100}%`;
  }
  update(dt: number, v: GameView): void {
    const g = this.g, p = g.player, D = this.input.device;
    this.party.update(v, !!g.story?.busy || !!p.resting); if (this.specialKey) this.specialKey.textContent = CHARS[p.who].special; this.swapKey?.classList.toggle('hide', p.team.length < 2); this.compassKey?.classList.toggle('hide', !g.story?.has('brujula'));
    this.wet = p.diving ? 2 : p.tread !== null && p.canDive(g) ? 1 : 0; if (this.focusKey && this.jumpKey) { const a = this.wet === 2 ? 'Bajar' : this.wet ? 'Bucear' : 'Enfoque', b = this.wet === 2 ? 'Subir' : 'Saltar'; if (this.focusKey.textContent !== a) this.focusKey.textContent = a; if (this.jumpKey.textContent !== b) this.jumpKey.textContent = b; }
    if (D !== this.device || this.who !== p.who + p.team.length + this.wet) { this.who = p.who + p.team.length + this.wet; this.device = D; this.tipKey = ''; this.story?.redraw();
      const list: Action[] = ['attack', 'jump', 'dash', 'special', 'magic', 'burst', 'item', 'focus']; if (p.team.length > 1) list.push('swap');
      const L: Partial<Record<Action, string>> = { jump: 'Saltar', attack: 'Atacar', dash: 'Dash', item: 'Usar / poción', magic: 'Magia', burst: 'Explosión', special: CHARS[p.who].special, focus: this.wet ? 'Enfoque + saltar: bucear' : 'Enfoque', swap: 'Relevo', ...(this.wet === 2 ? { jump: 'Subir', focus: 'Bajar', attack: 'Burbujas', dash: 'Brazada' } : {}) }, bound = (a: Action) => D === 'touch' || controls[D === 'gamepad' ? 'pad' : 'keys'][a].length > 0;
      this.keys.innerHTML = list.filter((a) => a !== 'burst' || (D !== 'touch' && bound(a))).map((a) => a === 'swap' && D === 'keyboard' && bound('char1') ? `<div class="trio">${this.keysIn('{char1}{char2}{char3}')}</div><span>Relevo</span>` : `${this.keysIn(`{${a}}`)}<span>${L[a]}</span>`).join('') + `${this.keysIn('{lab}')}<span>Ajustes</span>`; }
    const w = `${(p.hp / p.maxHp) * 100}%`; this.set('hp', this.hp[1], 'width', `calc((100% - 4px) * ${p.hp / p.maxHp})`); this.set('hpl', this.hp[0], 'width', `calc((100% - 4px) * ${p.hp / p.maxHp})`); this.set('mp', this.mp, 'width', `calc((100% - 4px) * ${(p.mana / p.maxMana).toFixed(3)})`); void w;
    const ht = `${Math.ceil(p.hp)} / ${p.maxHp}`; if (this.hpText.textContent !== ht) this.hpText.textContent = ht;
    const ps = String(p.potions); if (this.pots.dataset.n !== ps) { this.pots.dataset.n = ps; this.pots.innerHTML = Array.from({ length: C.potion.max }, (_, i) => `<span class="${i < p.potions ? '' : 'off'}"></span>`).join(''); this.pots.setAttribute('aria-label', `${ps} pociones`); }
    this.set('vig', this.vig, 'opacity', String(p.hurtT > 0 ? 0.8 : p.hp < p.maxHp * 0.3 && !p.dead ? (0.3 + Math.sin(g.time * 4) * 0.12).toFixed(2) : 0));
    this.set('fade', this.fade, 'opacity', p.dead && p.deadT > 1.35 ? '1' : '0');

    // Cartel cercano, mesa o zona
    const s = g.level.signs.find((k) => Math.hypot(k.x - p.pos.x, k.z - p.pos.z) < 4.2 && Math.abs(k.y - p.pos.y) < 3), key = g.story ? '' : p.nearTable ? 'mesa' : s ? s.title : '';
    if (key !== this.tipKey) { this.tipKey = key; this.tip.classList.toggle('hide', !key); if (key) this.tip.innerHTML = p.nearTable ? `<h3>${p.nearTable.name}</h3>${this.keysIn('{item} descansar: recupera vida, maná y pociones')}` : `<h3>${s!.title}</h3>${this.keysIn(s!.text)}`; }
    const z = g.level.zones.find((k) => Math.hypot(k.x - p.pos.x, k.z - p.pos.z) < k.r && p.pos.y > (k.y ?? -99) && p.pos.y < (k.below ?? 999)), quiet = !!g.story?.busy; this.story?.update(dt, v, this.zoneT > 0); for (const e of [this.hud, this.keys, this.zone, this.toastEl, this.touch, this.party.root]) e.classList.toggle('dim', quiet); if (!quiet && z && z.name !== this.lastZone) { this.lastZone = z.name; this.zone.querySelector('h2')!.textContent = z.name === 'Galeón sin nombre' && g.story?.sailed ? 'El Corazón del Mar' : z.name; this.zoneT = 2.6; this.zone.classList.add('on'); }
    if (this.zoneT > 0 && (this.zoneT -= dt) <= 0) this.zone.classList.remove('on'); if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.toastEl.classList.remove('on');

    // Números y barras de vida
    this.nums = this.nums.filter((n) => { n.t += dt; const q = v.project(n.x, n.y + n.t * (n.life > 0.9 ? 0.16 : 1.1), n.z), a = n.t / n.life; if (a >= 1) { n.e.remove(); return false; } const k = n.t < 0.1 ? 0.6 + n.t * 7 : 1.3 - Math.min(0.3, (n.t - 0.1) * 2); n.e.style.transform = q ? `translate(${q.x + n.dx * Math.min(1, n.t * 4)}px, ${q.y}px) translate(-50%, -50%) scale(${k.toFixed(2)})` : 'translate(-999px,0)'; n.e.style.opacity = String(a > 0.65 ? (1 - a) / 0.35 : 1); return true; });
    for (const [e, b] of this.bars) if (e.dead || !g.enemies.includes(e) || (e.showHp <= 0 && g.lock !== e)) { b.e.remove(); this.bars.delete(e); }
    for (const e of g.enemies) {
      if (e.showHp <= 0 && g.lock !== e || e.boss) continue;
      let b = this.bars.get(e); if (!b) { const d = el('div', 'ehp', '<i></i>', this.floats); this.bars.set(e, (b = { e: d, i: d.firstChild as HTMLElement })); }
      const q = v.project(e.pos.x, e.pos.y + e.height * e.scale + 0.45, e.pos.z); b.e.classList.toggle('lock', g.lock === e); b.i.style.width = `${Math.max(0, e.hp / e.maxHp) * 100}%`; b.e.style.transform = q ? `translate(${q.x}px, ${q.y}px) translate(-50%, -100%)` : 'translate(-999px,0)';
    }
    // Jefe: barra ancha con lo que lleva puesto, y lo que grita por encima de la cabina
    this.dread(g, v);
    const boss = g.story?.busy || p.dead ? undefined : g.enemies.find((e) => e.boss && !e.dead && e.state !== 'ending' && e.state !== 'wait' && !(e as { asleep?: boolean }).asleep), note = boss?.note, loud = g.enemies.find((e) => !!e.speech); this.boss.classList.toggle('hide', !boss); if (boss) { const nm = this.boss.children[0]; if (nm.textContent !== boss.boss) nm.textContent = boss.boss!; this.zone.classList.remove('on'); const bar = this.boss.children[1] as HTMLElement, tx = this.boss.children[2] as HTMLElement, w = `${(boss.hp / boss.maxHp * 100).toFixed(1)}%`; if (this.bossW !== w) { this.bossW = w; for (const i of Array.from(bar.children)) (i as HTMLElement).style.width = w; } bar.classList.toggle('furia', boss.rage); const m = note?.text ?? (boss instanceof Mecha ? boss.rage ? 'Furioso: dos defensas a la vez' : 'Os está estudiando' : boss.type === 'scorpion' ? boss.rage ? 'Furioso: encadena pinzas y escupe veneno' : 'Haz que clave el aguijón en la arena: se le atasca' : boss.type === 'conde' ? 'No es él: la Calamidad lo mueve. Aguanta hasta que se le pare la cuerda' : boss.type === 'titere' ? 'El Ojo mueve sus hilos. Cuando cae a plomo o tropieza, queda abierto' : boss.rage ? 'Fuera de sí' : boss.type === 'sunny' ? 'Aguanta sus ataques: cada pocos se queda sin aire' : boss.type === 'witch' ? 'La jaula cuelga de su escoba: es su punto débil' : 'Hazle rodar contra las paredes hasta que se maree'); if (tx.textContent !== m) { tx.textContent = m; tx.style.color = note?.color ?? '#cfd8ff'; } }
    const say = loud?.speech?.text ?? ''; if (say !== this.shout.textContent) this.shout.textContent = say; this.shout.classList.toggle('hide', !say); if (loud && say) {
      // A un lado de la cabina, para no tapar al piloto; en vertical no cabe y va debajo de la barra.
      const q = v.project(loud.pos.x, loud.pos.y + loud.height * loud.scale * (loud.radius > 1.5 ? 1 : 1.25), loud.pos.z), tall = innerWidth < 520, w = this.shout.offsetWidth, side = q ? q.x + 96 + w < innerWidth - (innerWidth > 900 ? 210 : 20) : true; this.shout.classList.toggle('izq', !tall && side); this.shout.classList.toggle('der', !tall && !side);
      this.shout.style.transform = !q ? 'translate(-999px,0)' : tall ? `translate(${innerWidth / 2 - w / 2}px, 178px)` : `translate(${side ? q.x + 96 : Math.max(12, q.x - 96 - w)}px, ${Math.min(innerHeight - 160, Math.max(innerWidth > 900 ? 112 : 84, q.y - 30))}px)`;
    }
    // Vuelta al circuito en marcha
    { const w = g.player.who === 'lobodragon' ? (g.player.kit as WolfDragon) : null; this.heat.classList.toggle('hide', !w); if (w) { const s = `${Math.round(w.heat)}%`, i = this.heat.firstElementChild as HTMLElement; if (i.style.width !== s) i.style.width = s; this.heat.classList.toggle('on', w.furious); } }
    const cart = g.player.cart; if (cart) { const d = cart.gapAhead(), T = d !== null && d < 13 && !cart.air ? '¡Salta!' : cart.reach() >= 0 ? '¡Golpea!' : 'Vagoneta', N = `${cart.lamps.size} de ${LAMPS.length} faroles`, a = this.lap.children[0], c = this.lap.children[1]; if (a.textContent !== T) a.textContent = T; if (c.textContent !== N) c.textContent = N; this.lap.classList.toggle('poco', T !== 'Vagoneta'); }
    const lap = g.props.lap; this.lap.classList.toggle('hide', !lap && !cart || !!g.story?.busy); if (lap) { const T = `${lap.left.toFixed(1).replace('.', ',')} s`, N = `${lap.i} de ${lap.n} ${lap.n === BUOYS.length ? 'boyas' : 'aros'}`; const a = this.lap.children[0], c = this.lap.children[1]; if (a.textContent !== T) a.textContent = T; if (c.textContent !== N) c.textContent = N; this.lap.classList.toggle('poco', lap.left < 6); }
    // Avisos en el borde: alguien fuera de la imagen está a punto de golpearte.
    let n = 0; if (!g.story?.busy && !p.dead) for (const e of g.threats) {
      if (n >= 4 || e.dead || !g.isAttacking(e)) continue; const c = e.center, q = v.project(c.x, c.y, c.z); if (q && q.x > 30 && q.x < innerWidth - 30 && q.y > 20 && q.y < innerHeight - 20) continue;
      const a = wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - v.cam.yaw), sx = -Math.sin(a), sy = -Math.cos(a), d = this.dangers[n] ?? (this.dangers[n] = el('div', 'danger', '<i></i>', this.floats)); n++;
      d.style.transform = `translate(${innerWidth * (0.5 + sx * 0.41)}px, ${innerHeight * (0.5 + sy * 0.38)}px) rotate(${Math.atan2(sy, sx)}rad)`; d.classList.remove('hide');
    }
    for (; n < this.dangers.length; n++) this.dangers[n].classList.add('hide');
    this.info.classList.toggle('hide', !C.debug.showInfo || this.screen !== 'play');
  }
  frame(ms: number, v: GameView): void {
    // Primero baja la resolución poco a poco; solo si no basta, un escalón de calidad.
    if (C.render.auto && this.screen === 'play' && ms < 250 && !document.hidden) { this.slow = v.adapt(ms) ? this.slow + 1 : Math.max(0, this.slow - 0.02); if (this.slow > 4) { this.slow = 0; const q = C.render.quality; if (q !== 'baja') { C.render.quality = q === 'alta' ? 'media' : 'baja'; this.toast(`Calidad ${C.render.quality}: el equipo iba justo`, 3); saveSettings(); } } }
    this.frames.push(ms); if (this.frames.length < 30) return;
    if (C.debug.showInfo) { const f = this.frames, avg = f.reduce((a, b) => a + b, 0) / f.length, worst = Math.max(...f), p = this.g.player, i = v.renderer.info.render;
      this.fps.textContent = `${Math.round(1000 / avg)} FPS · peor ${worst.toFixed(0)} ms`; this.dbg.textContent = `${i.calls} dibujos · ${Math.round(i.triangles / 1000)} mil triángulos · resolución ${Math.round(v.scale * 100)} %\nposición ${p.pos.x.toFixed(1)}, ${p.pos.y.toFixed(1)}, ${p.pos.z.toFixed(1)}\nvelocidad ${p.speed.toFixed(1)} m/s`; }
    this.frames = [];
  }
  /** Aviso para capturar el ratón (los navegadores exigen un clic). */
  click(on: boolean): void { this.clickT = on ? this.clickT + 1 : 0; this.clickEl.classList.toggle('hide', this.clickT < 20); }
  private dangers: HTMLElement[] = []; private clickT = 0; private clickEl: HTMLElement;
  resetZone(): void { this.lastZone = ''; }
}
