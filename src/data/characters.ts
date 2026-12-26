// Personajes jugables y amuletos: datos comunes a simulación, interfaz y sonido.
import { CONFIG as C } from './config.ts';

export type CharId = 'espadachin' | 'maga' | 'artificiero' | 'alquimista' | 'rosa' | 'metal' | 'esgrimista' | 'lobodragon' | 'sunny' | 'relojero' | 'titiritero';
export const CHARS: Record<CharId, { name: string; color: string; voice: string; hp(): number; regen: number; ranged: boolean; special: string }> = {
  espadachin: { name: 'Espadachín', color: '#c23a4a', voice: 'swordsman', hp: () => C.player.maxHp, regen: 1, ranged: false, special: 'Escudo' },
  maga: { name: 'Maga', color: '#8a5cf0', voice: 'mage', hp: () => 85, regen: 1.3, ranged: true, special: 'Hadas' },
  artificiero: { name: 'Artificiero', color: '#e8822e', voice: 'artificer', hp: () => 110, regen: 1, ranged: false, special: 'Gancho' },
  alquimista: { name: 'Alquimista', color: '#3f9a5e', voice: 'alchemist', hp: () => 90, regen: 1, ranged: true, special: 'Piel' },
  rosa: { name: 'Slime Rosa', color: '#f27ab0', voice: 'pinkslime', hp: () => 95, regen: 1, ranged: false, special: 'Pintura' },
  metal: { name: 'Slime Metálico', color: '#8fa0ba', voice: 'metalslime', hp: () => 105, regen: 1, ranged: false, special: 'Impulso' },
  esgrimista: { name: 'Esgrimista', color: '#4fb8e8', voice: 'fencer', hp: () => 85, regen: 1.1, ranged: false, special: 'Guardia' },
  lobodragon: { name: 'Lobo-Dragón', color: '#d8482a', voice: 'wolfdragon', hp: () => 105, regen: 0.9, ranged: false, special: 'Zarpada' },
  sunny: { name: 'Sunny', color: '#ff9a2a', voice: 'sunny', hp: () => 95, regen: 1, ranged: false, special: 'Arma' },
  titiritero: { name: 'Titiritero', color: '#e05a9a', voice: 'puppeteer', hp: () => 95, regen: 1, ranged: false, special: 'Tirón' },
  relojero: { name: 'Relojero', color: '#c8962e', voice: 'clockmaker', hp: () => 85, regen: 1, ranged: false, special: 'Marca' },
};
export const CHAR_IDS = Object.keys(CHARS) as CharId[];

export type AmuletId = 'agua' | 'fuego' | 'tierra' | 'viento' | 'lodo' | 'espinas' | 'magma' | 'arena' | 'mareas' | 'hilos';
/** Pétalos de la flor de amuletos: uno por ranura. */
export const SLOTS = { arriba: 'Explosión', centro: 'Magia cargada', abajo: 'Caída y escudo', izquierda: 'Dash y aire', derecha: 'Ataques básicos' } as const;
export const AMULETS: Record<AmuletId, { name: string; slot: keyof typeof SLOTS; color: string; glow: string; text: string; opens: string }> = {
  agua: { name: 'Amuleto de agua', slot: 'centro', color: '#3aa8ff', glow: '#bfefff', text: 'La magia cargada se vuelve agua: mucho más daño, y aturde a los treants.', opens: '' },
  fuego: { name: 'Amuleto de fuego', slot: 'arriba', color: '#ff7a2a', glow: '#ffd27a', text: 'La explosión se convierte en tres bolas de fuego que persiguen a los enemigos.', opens: 'Quema las telarañas gruesas.' },
  tierra: { name: 'Amuleto de tierra', slot: 'abajo', color: '#c9a35a', glow: '#f2dca0', text: 'Caer desde muy alto crea una onda. El escudo mágico dura dos segundos más.', opens: 'Rompe el suelo agrietado.' },
  viento: { name: 'Amuleto de viento', slot: 'izquierda', color: '#7fe8c8', glow: '#e0fff4', text: 'Todos planean: mantén saltar tras el doble salto. El dash llega más lejos y hay uno más en el aire.', opens: 'Lleva a cualquier sitio que veas desde lo alto.' },
  lodo: { name: 'Amuleto de lodo', slot: 'izquierda', color: '#8a6a3a', glow: '#c8e08a', text: 'El dash por el suelo deja charcos de lodo que frenan y envenenan.', opens: 'Anda por el barro como si fuera suelo firme.' },
  espinas: { name: 'Amuleto de espinas', slot: 'abajo', color: '#ff6a9a', glow: '#ffd0e0', text: 'El escudo mágico devuelve el golpe a quien lo da, y a tus pies brotan zarzas que lo retienen.', opens: '' },
  magma: { name: 'Amuleto de magma', slot: 'abajo', color: '#ff5a1a', glow: '#ffd27a', text: 'La lava se enfría bajo tus pies: cada pisada deja un momento de basalto. Y el fuego te hace la mitad de daño.', opens: 'Enfría los tapones de magma.' },
  arena: { name: 'Amuleto de arena', slot: 'arriba', color: '#e8b04a', glow: '#fff0c0', text: 'La explosión levanta un remolino de arena que gira contigo unos segundos y desgasta a quien se acerque. Atraviesa corazas.', opens: 'Barre las dunas que tapan un paso.' },
  mareas: { name: 'Amuleto de las mareas', slot: 'derecha', color: '#3fb8d8', glow: '#c8f4ff', text: 'El agua te sostiene: anda, corre y cabalga sobre ella, o bucea como un pez. El primer golpe de cada combo suelta burbujas que atrapan.', opens: 'Hace del mar un camino más.' },
  hilos: { name: 'Amuleto de los hilos', slot: 'derecha', color: '#e05a9a', glow: '#ffe0f2', text: 'Tus golpes atan: el enemigo va a medio gas, y de vez en cuando los hilos tiran de los que tenga cerca y los juntan.', opens: '' },
};
export const AMULET_IDS = Object.keys(AMULETS) as AmuletId[];
