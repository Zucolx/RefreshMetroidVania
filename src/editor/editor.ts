// Editor del mundo: coloca piezas sobre Brisaclara y las guarda en el equipo.
import * as THREE from 'three';
import { clamp, type V3 } from '../core/math.ts';
import { goMode } from '../core/mode.ts';
import { loadExtras, loadSettings, saveExtras } from '../core/save.ts';
import { cleanText, keepIn, LIMIT, packExtras, PIECES, pieceOf, readExtras, type Extra } from '../data/extras.ts';
import { buildWorld } from '../data/world.ts';
import { GameView } from '../render/view.ts';
import { Game } from '../sim/game.ts';
import { button, el } from '../ui/dom.ts';
import { modelOf, type Model } from './models.ts';

const R = (v: number) => Math.round(v * 100) / 100, near = (x: number, z: number) => { const q = keepIn(x, z); return { x: R(q.x), z: R(q.z) }; }, HELP = 'Flechas: mover · Q y W: girar · Rueda: acercar · Arrastrar: girar la cámara o mover lo elegido · R: girar pieza · Supr: borrar · Ctrl+Z: deshacer · Ctrl+D: duplicar';

export class Editor {
  list: Extra[] = loadExtras(); selected: string | null = null; tool: string | null = null;
  focus: V3 = { x: 0, y: 8, z: -100 }; yaw = 0; pitch = 0.62; dist = 34; readonly game: Game; readonly view: GameView; manual = false;
  private models = new Map<string, { m: Model; at: V3; key: string }>(); private undo: string[] = []; private redo: string[] = []; private keys = new Set<string>(); private ray = new THREE.Raycaster(); private t = 0;
  private props: HTMLElement; private palette = new Map<string, HTMLElement>(); private count: HTMLElement; private note: HTMLElement; private bUndo: HTMLButtonElement; private bRedo: HTMLButtonElement; private noteT = 0; private ring: THREE.Mesh; private ghost: { e: Extra; m: Model } | null = null; private canvas: HTMLCanvasElement; private dialog: HTMLElement | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas; loadSettings();
    this.game = new Game({ level: buildWorld() }); this.view = new GameView(canvas, this.game);
    try { const p = JSON.parse(sessionStorage.getItem('reimage3d.probar') ?? 'null'); if (p && Number.isFinite(p.x + p.y + p.z)) { this.focus = { x: p.x, y: p.y, z: p.z }; if (Number.isFinite(p.yaw + p.dist)) { this.yaw = p.yaw; this.dist = p.dist; } } } catch { /* sin sitio guardado */ }
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c5a059', depthTest: false, transparent: true })); this.ring.renderOrder = 9; this.ring.visible = false; this.view.scene.add(this.ring);
    const ui = document.getElementById('ui')!; ui.innerHTML = ''; const root = el('div', 'editor', '', ui), bar = el('header', '', '<h1>Editor del mundo</h1>', root);
    const go = el('select', '', '<option value="">Ir a…</option>', bar); go.setAttribute('aria-label', 'Ir a un lugar'); this.game.level.zones.forEach((z, i) => { const o = el('option', '', z.name, go); o.value = String(i); });
    go.onchange = () => { const z = this.game.level.zones[+go.value]; if (go.value && z) { this.focus = { x: z.x, y: this.floor(z.x, z.z, z.y !== undefined ? 60 : 200), z: z.z }; this.dist = 34; } go.value = ''; go.blur(); };
    this.count = el('span', 'count', '', bar); el('div', 'gap', '', bar);
    this.bUndo = button('Deshacer', 'btn', () => this.step(-1), bar); this.bRedo = button('Rehacer', 'btn', () => this.step(1), bar); button('Exportar', 'btn', () => this.exportar(), bar); button('Importar', 'btn', () => this.importar(), bar); button('Salir', 'btn', () => this.leave(''), bar); button('Probar aquí', 'btn pri', () => this.probar(), bar);
    const pal = el('nav', 'palette', '', root); pal.setAttribute('aria-label', 'Piezas');
    for (const g of [...new Set(PIECES.map((p) => p.group))]) { el('h2', '', g, pal); const box = el('div', '', '', pal); for (const p of PIECES.filter((q) => q.group === g)) { const b = button(p.name, 'btn', () => this.pick(this.tool === p.k ? null : p.k), box); b.setAttribute('aria-pressed', 'false'); this.palette.set(p.k, b); } }
    this.props = el('aside', 'props', '', root); this.note = el('div', 'note', '', root); this.note.setAttribute('role', 'status'); el('footer', '', HELP, root);
    this.bind(); this.refresh(); (window as unknown as { __editor: Editor }).__editor = this;
    let last = performance.now(); const loop = (n: number) => { const dt = Math.min(0.1, Math.max(0, (n - last) / 1000)); last = n; if (!this.manual) this.frame(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  private floor(x: number, z: number, from = 200): number { return this.game.physics.ground(x, from, z, 300)?.y ?? this.game.level.height(x, z); }
  get current(): Extra | null { return this.list.find((e) => e.id === this.selected) ?? null; }

  // --- Cambios (cada uno se guarda y se puede deshacer) ---
  private mark = ''; private markT = 0;
  /** Apunta el estado anterior; con la misma `tag` seguida cuenta como un solo cambio. */
  private before(tag = ''): void { const same = tag && tag === this.mark && this.t - this.markT < 1.2; this.mark = tag; this.markT = this.t; if (same) return; this.undo.push(JSON.stringify(packExtras(this.list))); if (this.undo.length > 100) this.undo.shift(); this.redo = []; }
  private commit(full = true): void { saveExtras(this.list); if (full) this.refresh(); else this.status(); }
  step(d: -1 | 1): void { const from = d < 0 ? this.undo : this.redo, to = d < 0 ? this.redo : this.undo, s = from.pop(); if (s === undefined) return; to.push(JSON.stringify(packExtras(this.list))); this.list = readExtras(s); this.mark = ''; this.commit(); }
  pick(k: string | null): void { this.tool = k; this.selected = null; this.dropGhost(); this.refresh(); if (k) this.say(`Toca el suelo para colocar: ${pieceOf(k)!.name}`); }
  private fresh(k: string, at: V3): Extra { const t = pieceOf(k)!; return { id: 'n' + Math.floor(Math.random() * 1e9).toString(36), k, x: R(at.x), y: R(at.y + (t.lift ?? 0)), z: R(at.z), yaw: 0, p: Object.fromEntries((t.params ?? []).map((q) => [q.key, q.def])), ...(t.text ? { text: t.text } : {}) }; }
  place(k: string, at: V3): Extra | null { if (this.list.length >= LIMIT) { this.say(`Has llegado al máximo de ${LIMIT} piezas`); return null; } this.before(); const e = this.fresh(k, at); this.list.push(e); this.selected = e.id; this.commit(); return e; }
  remove(): void { if (!this.current) return; this.before(); this.list = this.list.filter((e) => e.id !== this.selected); this.selected = null; this.commit(); }
  duplicate(): void { const c = this.current; if (!c || this.list.length >= LIMIT) return; this.before(); const e: Extra = { ...structuredClone(c), id: 'n' + Math.floor(Math.random() * 1e9).toString(36), ...near(c.x + Math.cos(this.yaw) * 3, c.z - Math.sin(this.yaw) * 3) }; this.list.push(e); this.selected = e.id; this.commit(); }
  edit(f: (e: Extra) => void, tag: string, full = false): void { const c = this.current; if (!c) return; this.before(c.id + tag); f(c); const t = readExtras(JSON.stringify(packExtras([c])))[0]; if (t) Object.assign(c, t); this.commit(full); }
  private say(t: string): void { this.note.textContent = t; this.note.classList.add('on'); this.noteT = 3; }

  // --- Salir, probar, compartir ---
  private leave(q: string): void { saveExtras(this.list); sessionStorage.setItem('reimage3d.probar', JSON.stringify({ x: this.focus.x, y: this.floor(this.focus.x, this.focus.z, this.focus.y + 3) + 0.1, z: this.focus.z, yaw: this.yaw, dist: this.dist })); goMode(q); }
  probar(): void { this.leave('probar'); }
  private box(title: string, text: string, value: string, ok: string, on: (v: string) => string | null, extra?: [string, () => void]): void {
    this.dialog?.remove(); const m = (this.dialog = el('div', 'modal', '', document.getElementById('ui')!)), w = el('div', 'ask', `<h2>${title}</h2><p>${text}</p>`, m), a = el('textarea', '', '', w), err = el('p', 'err', '', w), s = el('div', 'seg', '', w); a.value = value; a.setAttribute('aria-label', title);
    const close = () => { m.remove(); this.dialog = null; }; button(ok, 'btn pri', () => { const e = on(a.value); if (e) err.textContent = e; else close(); }, s); if (extra) button(extra[0], 'btn', extra[1], s); button('Cerrar', 'btn', close, s); a.focus(); if (value) a.select(); m.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); };
  }
  private exportar(): void {
    const v = JSON.stringify({ juego: 'RE·IMAGE 3D', ...packExtras(this.list) }); this.box('Exportar', `${this.list.length} piezas. Copia el texto o descárgalo para compartirlo.`, v, 'Copiar', (t) => { navigator.clipboard?.writeText(t).then(() => this.say('Copiado'), () => this.say('No se pudo copiar: selecciona el texto y usa Ctrl+C')); return null; },
      ['Descargar', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([v], { type: 'application/json' })); a.download = 'brisaclara.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }]);
  }
  private importar(): void { this.box('Importar', 'Pega aquí un texto exportado. Sustituye a lo que hay ahora; se puede deshacer.', '', 'Importar', (v) => { const l = readExtras(v); if (!l.length) return 'Ese texto no contiene piezas del editor.'; this.before(); this.list = l; this.selected = null; this.commit(); this.say(`${l.length} piezas importadas`); return null; }); }

  // --- Paneles ---
  private status(): void { this.count.textContent = `${this.list.length} ${this.list.length === 1 ? 'pieza' : 'piezas'}`; this.bUndo.disabled = !this.undo.length; this.bRedo.disabled = !this.redo.length; }
  private refresh(): void {
    this.status(); for (const [k, b] of this.palette) { b.classList.toggle('on', k === this.tool); b.setAttribute('aria-pressed', String(k === this.tool)); }
    const s = this.props, c = this.current; s.innerHTML = ''; s.classList.toggle('empty', !c);
    if (!c) { el('h2', '', this.tool ? pieceOf(this.tool)!.name : 'Nada elegido', s); el('p', '', this.tool ? (pieceOf(this.tool)!.hint ?? '') + ' Toca el suelo para colocarla. Esc para terminar.' : 'Elige una pieza de la lista y toca el suelo, o toca una pieza ya colocada para cambiarla.', s); if (this.list.length) button('Quitar todas las piezas', 'btn', () => { this.before(); this.list = []; this.commit(); this.say('Todo quitado. Puedes deshacerlo.'); }, s); return; }
    const t = pieceOf(c.k)!; el('h2', '', t.name, s); if (t.hint) el('p', '', t.hint, s);
    const slider = (name: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, show: (v: number) => string) => { const l = el('label', '', `<span>${name}</span><b>${show(get())}</b>`, s), i = el('input', '', '', l); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(get()); i.oninput = () => { this.edit(() => set(+i.value), name); l.querySelector('b')!.textContent = show(+i.value); }; };
    if (t.text) { const l = el('label', '', '<span>Texto</span>', s), a = el('textarea', '', '', l); a.maxLength = 240; a.value = c.text ?? ''; a.oninput = () => { this.edit((e) => { e.text = cleanText(a.value); }, 'texto'); }; }
    for (const q of t.params ?? []) slider(q.name, q.min, q.max, q.step, () => c.p[q.key], (v) => { c.p[q.key] = v; }, (v) => `${R(v)}${q.unit ? ' ' + q.unit : ''}`);
    if (!['lamp', 'anchor', 'wind', 'bounce'].includes(c.k) && t.group !== 'Enemigos') slider('Giro', -180, 180, 5, () => Math.round(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)) * 180 / Math.PI), (v) => { c.yaw = v * Math.PI / 180; }, (v) => `${v}°`);
    const base = this.game.level.height(c.x, c.z); slider('Altura sobre el terreno', -2, 45, 0.1, () => clamp(R(c.y - base), -2, 45), (v) => { c.y = R(this.game.level.height(c.x, c.z) + v); }, (v) => `${R(v)} m`);
    if (t.elite) { const l = el('label', 'chk', '', s), i = el('input', '', '', l); i.type = 'checkbox'; i.checked = !!c.elite; l.append(' Enorme (como la Tejedora)'); i.onchange = () => this.edit((e) => { e.elite = i.checked; }, 'elite'); }
    const b = el('div', 'seg', '', s); button('Posar', 'btn', () => this.edit((e) => { e.y = R(this.surface(e)); }, 'posar', true), b); button('Duplicar', 'btn', () => this.duplicate(), b); button('Borrar', 'btn del', () => this.remove(), b);
  }
  /** Superficie bajo una pieza, contando las demás. */
  private surface(e: Extra): number { this.ray.set(new THREE.Vector3(e.x, e.y + 1.5, e.z), new THREE.Vector3(0, -1, 0)); this.ray.far = 300; const h = this.hitPieces(e.id), y = this.game.physics.ground(e.x, e.y + 1.5, e.z, 300)?.y ?? this.game.level.height(e.x, e.z); return h ? Math.max(h.point.y, y) : y; }

  // --- Apuntar ---
  private hitPieces(skip?: string): { id: string; point: THREE.Vector3; distance: number } | null {
    let best: { id: string; point: THREE.Vector3; distance: number } | null = null; this.ray.camera = this.view.camera;
    for (const [id, v] of this.models) { if (id === skip) continue; const o: THREE.Object3D[] = []; v.m.group.updateWorldMatrix(true, true); v.m.group.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).depthWrite && !(q as THREE.SkinnedMesh).isSkinnedMesh) o.push(q); }); const h = this.ray.intersectObjects(o, false)[0]; if (h && (!best || h.distance < best.distance)) best = { id, point: h.point, distance: h.distance }; }
    return best;
  }
  /** Qué hay bajo el puntero: pieza y punto del mundo. */
  private under(x: number, y: number, skip?: string): { id: string | null; at: V3 } | null {
    this.ray.far = 500; this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.view.camera); const o = this.ray.ray.origin, d = this.ray.ray.direction, w = this.game.physics.cast(o, d.x, d.y, d.z, 500), h = this.hitPieces(skip);
    // Los enemigos y anillas son pequeños: vale con pasar cerca de ellos.
    let near: string | null = null, nd = 1.1; if (!skip) for (const e of this.list) { const c = new THREE.Vector3(e.x, e.y + 0.6, e.z), q = this.ray.ray.distanceToPoint(c); if (q < nd && c.distanceTo(o) < (w?.dist ?? 500) + 1) { nd = q; near = e.id; } }
    if (h && (!w || h.distance < w.dist)) return { id: h.id, at: h.point }; return w ? { id: near, at: w } : near ? { id: near, at: this.list.find((e) => e.id === near)! } : null;
  }

  private bind(): void {
    const pts = new Map<number, { x: number; y: number }>(); let moved = 0, mode: 'look' | 'pan' | 'drag' | null = null, off = { x: 0, y: 0, z: 0 }, pinch = 0, c = this.canvas;
    c.oncontextmenu = (e) => e.preventDefault();
    c.onpointerdown = (e) => { (document.activeElement as HTMLElement)?.blur(); c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (pts.size === 2) { mode = 'pan'; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; } mode = e.button === 1 || e.shiftKey ? 'pan' : 'look'; const s = this.current; if (e.button === 0 && s && !this.tool) { const h = this.under(e.clientX, e.clientY); if (h?.id === s.id) { const g = this.under(e.clientX, e.clientY, s.id); if (g) { mode = 'drag'; off = { x: s.x - g.at.x, y: s.y - g.at.y, z: s.z - g.at.z }; } } } };
    c.onpointermove = (e) => {
      const p = pts.get(e.pointerId); if (!p) { if (this.tool && e.pointerType === 'mouse') this.hover(e.clientX, e.clientY); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); this.zoom(pinch / Math.max(1, d)); pinch = d; this.pan(-dx / 2, -dy / 2); }
      else if (mode === 'pan') this.pan(-dx, -dy); else if (mode === 'look') { this.yaw -= dx * 0.006; this.pitch = clamp(this.pitch + dy * 0.005, 0.08, 1.5); }
      else if (mode === 'drag' && this.selected) { const h = this.under(e.clientX, e.clientY, this.selected); if (h) this.edit((s) => { const lift = off.y; Object.assign(s, near(h.at.x + off.x, h.at.z + off.z)); s.y = R(h.at.y + (Math.abs(lift) < 0.4 ? 0 : lift)); }, 'arrastre'); }
    };
    const up = (e: PointerEvent) => { const had = pts.delete(e.pointerId); if (mode === 'drag' && moved >= 6) this.refresh(); if (had && !pts.size && moved < 6 && e.type === 'pointerup' && e.button === 0) this.click(e.clientX, e.clientY); if (!pts.size) mode = null; }; c.onpointerup = up; c.onpointercancel = up; c.onpointerleave = () => { if (!pts.size) this.dropGhost(); };
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { passive: false });
    const typing = (e: KeyboardEvent) => { const t = e.target as HTMLElement; return t.matches?.('textarea, select, input'); };
    addEventListener('keydown', (e) => {
      if (this.dialog || typing(e)) return; const k = e.code, ctrl = e.ctrlKey || e.metaKey; let used = true;
      if (ctrl && k === 'KeyZ') this.step(e.shiftKey ? 1 : -1); else if (ctrl && k === 'KeyY') this.step(1); else if (ctrl && k === 'KeyD') this.duplicate(); else if (ctrl) used = false;
      else if (k === 'Delete' || k === 'Backspace') this.remove(); else if (k === 'Escape') this.pick(null); else if (k === 'KeyR') this.edit((s) => { s.yaw += (e.shiftKey ? -1 : 1) * Math.PI / 12; if (s.yaw > Math.PI) s.yaw -= Math.PI * 2; if (s.yaw < -Math.PI) s.yaw += Math.PI * 2; }, 'giro', true);
      else if (k === 'PageUp' || k === 'PageDown') this.edit((s) => { s.y += k === 'PageUp' ? 0.5 : -0.5; }, 'alto', true); else if (/^Arrow|^Key[QW]$/.test(k)) this.keys.add(k); else used = false; if (used) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  private zoom(k: number): void { this.dist = clamp(this.dist * k, 4, 160); }
  private pan(dx: number, dy: number): void { const k = this.dist / innerHeight * 1.1, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.move((-c * dx - s * dy) * k, (s * dx - c * dy) * k); }
  private move(x: number, z: number): void { Object.assign(this.focus, keepIn(this.focus.x + x, this.focus.z + z, 5)); }
  click(x: number, y: number): void { const h = this.under(x, y); if (this.tool) { if (h) this.place(this.tool, h.at); return; } this.selected = h?.id ?? null; this.refresh(); }
  private hover(x: number, y: number): void { const h = this.under(x, y); if (!h) { this.dropGhost(); return; } if (!this.ghost || this.ghost.e.k !== this.tool) { this.dropGhost(); const e = this.fresh(this.tool!, { x: 0, y: 0, z: 0 }), m = modelOf(e, this.game); this.view.scene.add(m.group); this.ghost = { e, m }; } this.ghost.m.group.position.set(h.at.x, h.at.y, h.at.z); }
  private dropGhost(): void { if (this.ghost) { this.view.scene.remove(this.ghost.m.group); this.ghost.m.dispose(); this.ghost = null; } }

  /** Crea, mueve o quita los modelos para que coincidan con la lista. */
  private sync(): void {
    const ids = new Set(this.list.map((e) => e.id)); for (const [id, v] of this.models) if (!ids.has(id)) { this.view.scene.remove(v.m.group); v.m.dispose(); this.models.delete(id); }
    let budget = 6; for (const e of this.list) {
      const key = JSON.stringify([e.k, e.yaw, e.p, e.elite]), v = this.models.get(e.id), still = v && v.key === key;
      // Al mover solo se desplaza; al soltar se rehace (la valla sigue el terreno).
      if (still) { v.m.group.position.set(e.x - v.at.x, e.y - v.at.y, e.z - v.at.z); continue; } if (budget-- <= 0) continue;
      if (v) { this.view.scene.remove(v.m.group); v.m.dispose(); } const m = modelOf(e, this.game); this.view.scene.add(m.group); this.models.set(e.id, { m, at: { x: e.x, y: e.y, z: e.z }, key });
    }
  }
  frame(dt: number): void {
    this.t += dt; const k = this.keys, turn = (k.has('KeyQ') ? 1 : 0) - (k.has('KeyW') ? 1 : 0), fx = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0), sx = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0), v = this.dist * 0.9 * dt, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.yaw += turn * dt * 1.8;
    if (fx || sx) this.move((s * fx - c * sx) * v, (c * fx + s * sx) * v); const y = this.game.level.height(this.focus.x, this.focus.z); this.focus.y += (Math.max(y, Math.min(this.focus.y, y + 40)) - this.focus.y) * Math.min(1, dt * 8); if (fx || sx) this.focus.y += (y - this.focus.y) * Math.min(1, dt * 4);
    const h = Math.cos(this.pitch) * this.dist, cam = this.view.camera, f = this.focus, px = f.x - s * h, pz = f.z - c * h, py = Math.max(f.y + 1 + Math.sin(this.pitch) * this.dist, this.game.level.height(px, pz) + 1.2); cam.position.set(px, py, pz); cam.lookAt(f.x, f.y + 1, f.z);
    this.sync(); for (const [id, m] of this.models) { const e = this.list.find((q) => q.id === id)!; m.m.group.visible = Math.hypot(e.x - f.x, e.z - f.z) < 120; if (m.m.group.visible) m.m.update(dt, this.t); } const e = this.current; this.ring.visible = !!e; if (e) { this.ring.position.set(e.x, e.y + 0.1, e.z); this.ring.scale.setScalar(Math.max(1.1, e.p.r ?? 0, (e.p.w ?? 0) * 0.62, (e.p.d ?? 0) * 0.62, (e.p.len ?? 0) * 0.52) + Math.sin(this.t * 5) * 0.05); }
    if (this.noteT > 0) { this.noteT -= dt; if (this.noteT <= 0) this.note.classList.remove('on'); } this.view.still(dt, this.game, this.focus);
  }
}
