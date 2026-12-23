// Acciones y teclas. Hay dos esquemas: «3D» (WASD y ratón, el de por defecto) y
// «Clásico», el del autor: flechas, X saltar, C atacar, D dash, Z objeto y V F S A.
export const ACTIONS = [
  { id: 'up', label: 'Adelante' }, { id: 'down', label: 'Atrás' }, { id: 'left', label: 'Izquierda' }, { id: 'right', label: 'Derecha' },
  { id: 'jump', label: 'Saltar' }, { id: 'attack', label: 'Atacar' }, { id: 'dash', label: 'Dash' },
  { id: 'item', label: 'Usar / objeto' }, { id: 'magic', label: 'Magia (disparo)' }, { id: 'special', label: 'Habilidad' }, { id: 'burst', label: 'Explosión (definitiva)' },
  { id: 'compass', label: 'Brújula Destinofortuna' }, { id: 'swap', label: 'Cambiar personaje' }, { id: 'focus', label: 'Enfoque (fijar / técnica)' },
  { id: 'char1', label: 'Compañero 1' }, { id: 'char2', label: 'Compañero 2' }, { id: 'char3', label: 'Compañero 3' },
  { id: 'camLeft', label: 'Cámara a la izquierda / enemigo anterior' }, { id: 'camRight', label: 'Cámara a la derecha / enemigo siguiente' },
  { id: 'cursor', label: 'Mostrar el cursor (mantener)', system: true },
  { id: 'menu', label: 'Mapa y menú', system: true }, { id: 'mapMode', label: 'Mapa de pantalla: fijo / giratorio', system: true }, { id: 'quests', label: 'Misiones', system: true }, { id: 'gear', label: 'Amuletos y equipo', system: true }, { id: 'pause', label: 'Pausa', system: true },
  { id: 'lab', label: 'Panel de ajustes', system: true }, { id: 'respawn', label: 'Reaparecer', system: true },
  { id: 'fullscreen', label: 'Pantalla completa', system: true },
] as const satisfies readonly { id: string; label: string; system?: boolean }[];

export type Action = (typeof ACTIONS)[number]['id'];
export const ACTION_IDS = ACTIONS.map((a) => a.id) as Action[];
export type Bindings = Record<Action, string[]>;

export const CLASSIC_KEYS: Bindings = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  jump: ['KeyX'], attack: ['KeyC'], dash: ['KeyD'], item: ['KeyZ'],
  magic: ['KeyV'], special: ['KeyF'], swap: ['KeyS'], focus: ['KeyA'], compass: ['KeyE'],
  char1: ['Digit1'], char2: ['Digit2'], char3: ['Digit3'],
  camLeft: ['KeyQ'], camRight: ['KeyW'], burst: [], cursor: [], quests: ['KeyJ'], gear: ['KeyK'],
  menu: ['Enter'], mapMode: ['KeyG'], pause: ['Escape'], lab: ['Tab'], respawn: ['KeyR'], fullscreen: ['F11'],
};
/** WASD y ratón, al estilo de Genshin Impact. MouseN = botón del ratón (0 izquierdo, 1 rueda, 2 derecho). */
export const MOUSE_KEYS: Bindings = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], attack: ['Mouse0'], dash: ['ShiftLeft', 'Mouse2'], item: ['KeyF', 'KeyZ'],
  special: ['KeyE'], burst: ['KeyQ'], magic: ['KeyR'], focus: ['KeyV', 'Mouse1'], swap: ['KeyX'], compass: ['KeyT'],
  char1: ['Digit1'], char2: ['Digit2'], char3: ['Digit3'],
  camLeft: [], camRight: [], cursor: ['AltLeft'], quests: ['KeyJ'], gear: ['KeyC', 'KeyB'],
  menu: ['KeyM', 'Enter'], mapMode: ['KeyG'], pause: ['Escape'], lab: ['Tab'], respawn: ['Backspace'], fullscreen: ['F11'],
};
export type SchemeId = 'raton' | 'clasico';
export const SCHEMES: Record<SchemeId, { name: string; text: string; keys: Bindings }> = {
  raton: { name: '3D: WASD y ratón', text: 'Como en Genshin Impact: el ratón mueve la cámara, clic ataca, E habilidad, Q definitiva.', keys: MOUSE_KEYS },
  clasico: { name: 'Clásico: flechas', text: 'Todo en el teclado: flechas, X saltar, C atacar, D dash. La cámara va sola.', keys: CLASSIC_KEYS },
};

// Mando (disposición estándar): bN = botón, aN± = eje.
export const DEFAULT_PAD: Bindings = {
  up: ['b12'], down: ['b13'], left: ['b14'], right: ['b15'],
  jump: ['b0'], attack: ['b2'], dash: ['b1'], item: ['b3'],
  magic: ['b5'], special: ['b7'], swap: ['b4'], focus: ['b6'], compass: ['b11'],
  char1: [], char2: [], char3: [], camLeft: [], camRight: [], burst: [], cursor: [], quests: [], gear: [],
  menu: ['b8'], mapMode: [], pause: ['b9'], lab: [], respawn: [], fullscreen: [],
};

export const controls = { scheme: 'raton' as SchemeId, keys: structuredClone(MOUSE_KEYS), pad: structuredClone(DEFAULT_PAD) };
const same = (a: Partial<Bindings>, b: Bindings) => ACTION_IDS.every((k) => !a[k] || String(a[k]) === String(b[k]));
export function setScheme(id: SchemeId): void { controls.scheme = id; controls.keys = structuredClone(SCHEMES[id].keys); }

export function loadControls(saved: { scheme?: unknown; keys?: Partial<Bindings>; pad?: Partial<Bindings> } | null | undefined): void {
  if (saved?.scheme === 'raton' || saved?.scheme === 'clasico') setScheme(saved.scheme);
  else if (saved?.keys) {
    // Ajustes de antes de los esquemas: quien no tocó nada estrena el 3D; quien
    // había cambiado teclas conserva las suyas sobre el clásico.
    if (same(saved.keys, CLASSIC_KEYS)) { setScheme('raton'); saved = { pad: saved.pad }; } else setScheme('clasico');
  }
  for (const a of ACTION_IDS) {
    if (Array.isArray(saved?.keys?.[a])) controls.keys[a] = saved.keys[a].filter((k) => typeof k === 'string');
    if (Array.isArray(saved?.pad?.[a])) controls.pad[a] = saved.pad[a].filter((k) => typeof k === 'string');
  }
  // Una acción nueva no le quita la tecla a lo que ya tenías asignado.
  if (saved?.keys) for (const a of ACTION_IDS) if (!saved.keys[a]) controls.keys[a] = controls.keys[a].filter((k) => !ACTION_IDS.some((b) => b !== a && saved!.keys![b] && controls.keys[b].includes(k)));
}
export function resetControls(): void {
  setScheme(controls.scheme);
  controls.pad = structuredClone(DEFAULT_PAD);
}
/** Asigna una tecla y se la quita a quien la tuviera, para que no haya dos acciones en una. */
export function bind(kind: 'keys' | 'pad', action: Action, token: string): void {
  for (const a of ACTION_IDS) controls[kind][a] = controls[kind][a].filter((k) => k !== token);
  controls[kind][action] = [token];
}

const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espacio', AltLeft: 'Alt', Escape: 'Esc', Enter: 'Intro', Tab: 'Tab',
  ShiftLeft: 'Mayús', ShiftRight: 'Mayús der.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl der.', Backspace: 'Retroceso', Mouse0: 'Clic izq.', Mouse1: 'Clic rueda', Mouse2: 'Clic der.', Mouse3: 'Ratón 4', Mouse4: 'Ratón 5',
};
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '✚↑', '✚↓', '✚←', '✚→'];
export function tokenName(t: string): string {
  if (/^b\d+$/.test(t)) return PAD_NAMES[+t.slice(1)] ?? t;
  return NAMES[t] ?? t.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
export const keyName = (a: Action) => controls.keys[a].map(tokenName).join(' / ') || '—';
export const padName = (a: Action) => controls.pad[a].map(tokenName).join(' / ') || '—';
