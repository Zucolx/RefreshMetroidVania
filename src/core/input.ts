// Entrada unificada: teclado + mandos + táctil → acciones por paso fijo.
// La simulación solo conoce InputFrame, así que las pruebas la alimentan a mano.
import { ACTION_IDS, controls, type Action } from './controls.ts';

export interface InputFrame {
  /** Palanca de movimiento: x a la derecha, y hacia delante (-1…1). */
  mx: number; my: number;
  held: Record<Action, boolean>;
  pressed: Partial<Record<Action, boolean>>;
  released: Partial<Record<Action, boolean>>;
  /** Atacar en el aire sobre un enemigo cae en picado (esquema 3D). */
  plunge?: boolean;
}

export const emptyHeld = () => Object.fromEntries(ACTION_IDS.map((a) => [a, false])) as Record<Action, boolean>;
export const emptyFrame = (): InputFrame => ({ mx: 0, my: 0, held: emptyHeld(), pressed: {}, released: {} });

function stickFrom(held: Record<Action, boolean>, ax: number, ay: number) {
  let mx = (held.right ? 1 : 0) - (held.left ? 1 : 0) + ax;
  let my = (held.up ? 1 : 0) - (held.down ? 1 : 0) + ay;
  const l = Math.hypot(mx, my);
  if (l > 1) { mx /= l; my /= l; }
  return { mx, my };
}

export class Input {
  device: 'keyboard' | 'gamepad' | 'touch' = 'keyboard';
  /** Giro manual de cámara acumulado desde el último fotograma (radianes). */
  look = { x: 0, y: 0 };
  zoom = 0;
  touchStick = { x: 0, y: 0 };
  /** Reasignación en curso: recibe la siguiente tecla o botón. */
  capture: ((kind: 'keys' | 'pad', token: string) => void) | null = null;
  /** Los botones del ratón cuentan como acciones solo durante la partida. */
  mouseOn = false;
  /** El ratón está capturado y mueve la cámara. */
  locked = false;
  /** El navegador soltó el ratón sin que lo pidiéramos (Esc, cambio de ventana). */
  onLost = (): void => {};
  private surface: HTMLElement | null = null; private wantLock = false; private lockErrors = 0; private lockWorks = false; private leaving = false;
  private keys = new Set<string>();
  private touch: Partial<Record<Action, boolean>> = {};
  private pad: Partial<Record<Action, boolean>> = {};
  private axis = { x: 0, y: 0 };
  private down = emptyHeld();
  private acc: { pressed: Partial<Record<Action, boolean>>; released: Partial<Record<Action, boolean>> } = { pressed: {}, released: {} };
  private padWait = new Set<string>();

  attach(surface: HTMLElement): void {
    addEventListener('keydown', (e) => this.onKey(e, true));
    addEventListener('keyup', (e) => this.onKey(e, false));
    addEventListener('blur', () => this.clear());
    this.surface = surface;
    // Tras un toque, el navegador finge además un ratón: no cuenta como teclado.
    let touched = -1e4; addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') touched = performance.now(); }, true);
    const button = (e: MouseEvent, on: boolean) => { const k = 'Mouse' + e.button; if (on) { this.keys.add(k); this.device = performance.now() - touched < 900 ? 'touch' : 'keyboard'; } else this.keys.delete(k); this.recompute(); };
    let drag = false;
    surface.addEventListener('mousedown', (e) => {
      if (this.capture) { this.captureMouse(e); return; }
      // El primer clic solo captura el ratón: no gasta un ataque.
      if (this.wantLock && !this.locked && this.canLock) { this.requestLock(); e.preventDefault(); return; }
      drag = true; if (this.mouseOn) { button(e, true); e.preventDefault(); }
    });
    addEventListener('mouseup', (e) => { drag = false; button(e, false); });
    surface.addEventListener('mousemove', (e) => {
      // Algunos navegadores sueltan saltos enormes al capturar: se ignoran.
      if (Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return;
      if (this.locked) { this.look.x += e.movementX * 0.0026; this.look.y += e.movementY * 0.0022; if (e.movementX || e.movementY) this.device = 'keyboard'; }
      else if (drag) { this.look.x += e.movementX * 0.005; this.look.y += e.movementY * 0.004; }
    });
    // Asignar un botón del ratón: el izquierdo solo vale sobre la propia casilla.
    addEventListener('mousedown', (e) => { if (this.capture && e.target !== surface) this.captureMouse(e); }, true);
    document.addEventListener('pointerlockchange', () => {
      const on = document.pointerLockElement === surface, lost = this.locked && !on && !this.leaving; this.locked = on; if (!on) this.leaving = false;
      if (on) { this.lockWorks = true; this.lockErrors = 0; } if (lost && this.wantLock) this.onLost();
    });
    document.addEventListener('pointerlockerror', () => { this.lockErrors++; });
    surface.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    // Dedos fuera de los botones: uno gira la cámara y dos la acercan o la alejan.
    const fingers = new Map<number, { x: number; y: number }>(); let gap = 0; const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' || e.target !== surface && !(e.target as HTMLElement | null)?.classList?.contains('touch') || fingers.size > 1) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) gap = apart(); });
    addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; this.device = 'touch';
      if (fingers.size === 1) { this.look.x += dx * 0.0065; this.look.y += dy * 0.0048; } else { const d = apart(); if (Math.abs(d - gap) > 34) { this.zoom += d > gap ? -1 : 1; gap = d; } }
    });
    for (const k of ['pointerup', 'pointercancel'] as const) addEventListener(k, (e) => { fingers.delete(e.pointerId); });
  }

  private captureMouse(e: MouseEvent): void {
    const here = (e.target as HTMLElement | null)?.classList?.contains('wait'); if (e.button === 0 && !here) return;
    e.preventDefault(); e.stopPropagation(); const cb = this.capture!; this.capture = null;
    // El clic que sigue no debe volver a abrir la casilla.
    if (e.button === 0) addEventListener('click', (c) => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true });
    cb('keys', 'Mouse' + e.button);
  }
  /** Si el navegador no deja capturar el ratón, se juega arrastrando. */
  get canLock(): boolean { return !!this.surface?.requestPointerLock && (this.lockWorks || this.lockErrors < 2); }
  get needsClick(): boolean { return this.wantLock && !this.locked && this.canLock; }
  private requestLock(): void { try { const r = this.surface!.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { this.lockErrors++; } }
  /** Pide o suelta el ratón según lo que haya en pantalla. */
  grab(on: boolean): void {
    if (on === this.wantLock) return; this.wantLock = on;
    if (on && this.canLock) this.requestLock(); else if (!on && this.locked) { this.leaving = true; document.exitPointerLock(); }
  }

  private onKey(e: KeyboardEvent, isDown: boolean): void {
    if (isDown && this.capture) {
      e.preventDefault(); e.stopPropagation();
      const cb = this.capture; this.capture = null;
      if (!e.repeat) cb('keys', e.code);
      return;
    }
    const t = e.target as HTMLElement | null;
    // En un menú, los botones y deslizadores se quedan con sus teclas.
    if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && e.code !== 'Tab' && e.code !== 'Escape') return;
    if (e.ctrlKey || e.metaKey || (e.altKey && isDown && e.code !== 'AltLeft' && !ACTION_IDS.some((a) => controls.keys[a].includes(e.code)))) return;
    if (ACTION_IDS.some((a) => controls.keys[a].includes(e.code)) && !(t && t.tagName === 'BUTTON' && e.code === 'Enter')) e.preventDefault();
    if (e.repeat) return;
    if (isDown) { this.keys.add(e.code); this.device = 'keyboard'; } else this.keys.delete(e.code);
    this.recompute();
  }

  setTouch(a: Action, v: boolean): void { this.touch[a] = v; if (v) this.device = 'touch'; this.recompute(); }

  /** Lee los mandos (una vez por fotograma). */
  poll(dt: number): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const held: Partial<Record<Action, boolean>> = {};
    let ax = 0, ay = 0;
    for (const p of pads) {
      if (!p) continue;
      const on = (t: string) => t[0] === 'b' && !!p.buttons[+t.slice(1)] && (p.buttons[+t.slice(1)].pressed || p.buttons[+t.slice(1)].value > 0.5);
      if (this.capture) {
        for (let i = 0; i < p.buttons.length; i++) {
          if (!on('b' + i)) { this.padWait.delete('b' + i); continue; }
          if (this.padWait.has('b' + i)) continue;
          const cb = this.capture; this.capture = null; this.padWait.add('b' + i);
          cb('pad', 'b' + i);
          return;
        }
        continue;
      }
      for (const a of ACTION_IDS) if (controls.pad[a].some(on)) held[a] = true;
      const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
      ax += dz(p.axes[0] ?? 0); ay -= dz(p.axes[1] ?? 0);
      const lx = dz(p.axes[2] ?? 0), ly = dz(p.axes[3] ?? 0);
      this.look.x += lx * 3.2 * dt; this.look.y += ly * 2.2 * dt;
      if (ax || ay || lx || ly || Object.keys(held).length) this.device = 'gamepad';
    }
    this.pad = held; this.axis = { x: ax, y: ay };
    this.recompute();
  }

  private recompute(): void {
    for (const a of ACTION_IDS) {
      const d = !!this.touch[a] || !!this.pad[a] || controls.keys[a].some((k) => this.keys.has(k));
      if (d === this.down[a]) continue;
      this.down[a] = d;
      (d ? this.acc.pressed : this.acc.released)[a] = true;
    }
  }

  holding(a: Action): boolean { return this.down[a]; }
  /** Consume una pulsación suelta (menús, pausa…). */
  consume(a: Action): boolean {
    if (!this.acc.pressed[a]) return false;
    delete this.acc.pressed[a];
    return true;
  }

  step(): InputFrame {
    const f: InputFrame = { ...stickFrom(this.down, this.axis.x + this.touchStick.x, this.axis.y + this.touchStick.y), held: { ...this.down }, ...this.acc, plunge: controls.scheme === 'raton' };
    // Un toque más corto que un paso cuenta como mantenido en ese paso.
    for (const a of Object.keys(f.pressed) as Action[]) f.held[a] = true;
    this.acc = { pressed: {}, released: {} };
    return f;
  }

  clear(): void {
    this.keys.clear(); this.touch = {}; this.pad = {}; this.touchStick = { x: 0, y: 0 };
    this.recompute();
    this.acc = { pressed: {}, released: {} };
  }
}

/** Entrada manual para las pruebas y las demostraciones automáticas. */
export class FakeInput {
  private down = emptyHeld();
  private acc: Pick<InputFrame, 'pressed' | 'released'> = { pressed: {}, released: {} };
  stick = { x: 0, y: 0 };
  hold(a: Action, v = true): this {
    if (v !== this.down[a]) (v ? this.acc.pressed : this.acc.released)[a] = true;
    this.down[a] = v;
    return this;
  }
  tap(a: Action): this { this.acc.pressed[a] = true; this.acc.released[a] = true; return this; }
  step(): InputFrame {
    const f: InputFrame = { ...stickFrom(this.down, this.stick.x, this.stick.y), held: { ...this.down }, ...this.acc };
    for (const a of Object.keys(f.pressed) as Action[]) f.held[a] = true;
    this.acc = { pressed: {}, released: {} };
    return f;
  }
}
