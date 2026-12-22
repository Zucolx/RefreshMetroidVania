// Acciones y teclas. La disposición por defecto es la del autor:
// flechas, X saltar, C atacar, D dash, Z objeto y V F S A para lo demás.
export const ACTIONS = [
  { id: 'up', label: 'Adelante' }, { id: 'down', label: 'Atrás' }, { id: 'left', label: 'Izquierda' }, { id: 'right', label: 'Derecha' },
  { id: 'jump', label: 'Saltar' }, { id: 'attack', label: 'Atacar' }, { id: 'dash', label: 'Dash' },
  { id: 'item', label: 'Usar / objeto' }, { id: 'magic', label: 'Magia' }, { id: 'special', label: 'Especial' },
  { id: 'swap', label: 'Cambiar personaje' }, { id: 'focus', label: 'Enfoque (fijar / técnica)' },
  { id: 'camLeft', label: 'Cámara a la izquierda' }, { id: 'camRight', label: 'Cámara a la derecha' },
  { id: 'menu', label: 'Menú de juego', system: true }, { id: 'pause', label: 'Pausa', system: true },
  { id: 'lab', label: 'Panel de ajustes', system: true }, { id: 'respawn', label: 'Reaparecer', system: true },
  { id: 'fullscreen', label: 'Pantalla completa', system: true },
] as const satisfies readonly { id: string; label: string; system?: boolean }[];

export type Action = (typeof ACTIONS)[number]['id'];
export const ACTION_IDS = ACTIONS.map((a) => a.id) as Action[];
export type Bindings = Record<Action, string[]>;

export const DEFAULT_KEYS: Bindings = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  jump: ['KeyX'], attack: ['KeyC'], dash: ['KeyD'], item: ['KeyZ'],
  magic: ['KeyV'], special: ['KeyF'], swap: ['KeyS'], focus: ['KeyA'],
  camLeft: ['KeyQ'], camRight: ['KeyW'],
  menu: ['Enter'], pause: ['Escape'], lab: ['Tab'], respawn: ['KeyR'], fullscreen: ['F11'],
};

// Mando (disposición estándar): bN = botón, aN± = eje.
export const DEFAULT_PAD: Bindings = {
  up: ['b12'], down: ['b13'], left: ['b14'], right: ['b15'],
  jump: ['b0'], attack: ['b2'], dash: ['b1'], item: ['b3'],
  magic: ['b5'], special: ['b7'], swap: ['b4'], focus: ['b6'],
  camLeft: [], camRight: [],
  menu: ['b8'], pause: ['b9'], lab: [], respawn: [], fullscreen: [],
};

export const controls = { keys: structuredClone(DEFAULT_KEYS), pad: structuredClone(DEFAULT_PAD) };

export function loadControls(saved: { keys?: Partial<Bindings>; pad?: Partial<Bindings> } | null | undefined): void {
  for (const a of ACTION_IDS) {
    if (Array.isArray(saved?.keys?.[a])) controls.keys[a] = saved.keys[a].filter((k) => typeof k === 'string');
    if (Array.isArray(saved?.pad?.[a])) controls.pad[a] = saved.pad[a].filter((k) => typeof k === 'string');
  }
}
export function resetControls(): void {
  controls.keys = structuredClone(DEFAULT_KEYS);
  controls.pad = structuredClone(DEFAULT_PAD);
}
/** Asigna una tecla y se la quita a quien la tuviera, para que no haya dos acciones en una. */
export function bind(kind: 'keys' | 'pad', action: Action, token: string): void {
  for (const a of ACTION_IDS) controls[kind][a] = controls[kind][a].filter((k) => k !== token);
  controls[kind][action] = [token];
}

const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', Escape: 'Esc', Enter: 'Intro', Tab: 'Tab',
  ShiftLeft: 'Mayús', ShiftRight: 'Mayús der.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl der.', Backspace: 'Retroceso',
};
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '✚↑', '✚↓', '✚←', '✚→'];
export function tokenName(t: string): string {
  if (/^b\d+$/.test(t)) return PAD_NAMES[+t.slice(1)] ?? t;
  return NAMES[t] ?? t.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
export const keyName = (a: Action) => controls.keys[a].map(tokenName).join(' / ') || '—';
export const padName = (a: Action) => controls.pad[a].map(tokenName).join(' / ') || '—';
