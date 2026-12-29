// «Probar un bioma»: partidas de prueba que empiezan donde empieza cada bioma,
// con lo anterior hecho. Se guardan aparte y nunca tocan la partida normal.
import { carry } from './atlas.ts';
import { newProgress, type Progress } from '../sim/progress.ts';

export interface Trial { id: string; name: string; text: string; /** x, z, rumbo y, si no es a ras de suelo, altura. */ at: [number, number, number, number?]; flags: string[]; team: string[]; /** Misión que se sigue al empezar. */ track?: string }

const BOSQUE = ['intro', 'friends', 'friends2', 'sala', 'amulet_agua', 'brujula', 'equipo', 'q_molino', 'amulet_viento', 'gate:cantera', 'arena:forja', 'amulet_fuego', 'gate:nido', 'arena:nido', 'amulet_tierra', 'gate:hondo1', 'gate:hondo2', 'fase3', 'q_alquimista', 'ing_seta', 'ing_flor', 'ing_baya', 'alch_done'];
const VALLE = ['gate:valle', 'alq_une', 'gate:cripta'], CLARO = ['gate:claro', 'q_luz', 'farol:lago', 'farol:setario', 'farol:luna', 'arena:crisalida', 'claro_luz'];
const ROSA = ['gate:pantano', 'juncia', 'q_rosa', 'pieza:orilla', 'pieza:troncos', 'pieza:islote', 'pieza:coro', 'pieza:cuevas', 'pieza:olla', 'rosa_viva', 'rosa_une'], PORTON = ['coro:pantano', 'arena:olla', 'metal_habla', 'pantano_fin'], METAL = ['gate:taller-puerta', 'guardiana', 'bobina:farallon', 'bobina:isla', 'bobina:trituradora', 'arena:trituradora', 'gate:taller', 'mecha_visto', 'arena:mecha', 'metal_libre', 'metal_une', 'q_vuelta'], TEAM = ['espadachin', 'maga', 'artificiero'];

const SENDERO = ['q_duelo', 'duelo_si', 'arena:duelo', 'gate:bosque', 'claro_fin'], BRUJA = ['linde', 'arena:zarzas', 'raiz:linde', 'raiz:rosaleda', 'raiz:zarzal', 'gate:cima', 'cima_habla', 'guarida_visto', 'guarida_dentro', 'q_guarida', 'raton_cartero', 'remedio:raiz', 'remedio:polvo', 'sartenes', 'remedio:lagrima', 'gate:tabla', 'gate:tiro', 'olla', 'gato_visto', 'arena:gato', 'guarida_fin', 'bruja_vista', 'arena:bruja', 'gate:rosas', 'esgrimista_une'];

const FRAGUA = ['gate:fragua', 'rosas_visto'], VOLCAN = ['q_mina', 'gate:mina', 'amulet_magma', 'gate:lagarto', 'arena:lagarto', 'lobo_une'], PARAMO = ['fragua_viva', 'crias_fin', 'fragua_fin', 'gate:brecha', 'q_crias'];

const MAR = ['paramo_visto', 'q_rueda', 'rueda', 'rueda_puesta', 'arena:escorpion', 'amulet_arena', 'gate:costa', 'costa_vista', 'q_caracolas', 'caracolas_fin', 'paramo_fin'], MAREAS = ['farol_arco', 'gate:puerto', 'puerto_visto', 'q_puerto', 'catalejo', 'sombrero', 'garfio', 'gate:aduana', 'diario', 'faro', 'arena:tiburon', 'camp:h1', 'camp:h2', 'camp:h3', 'camp:h4', 'camp:h5', 'amulet_mareas'], CANONES = ['arca', 'insignia', 'banquete', 'puerto_fin', 'gate:porta', 'noche_puerto'], SUNNY = ['porta_vista', 'camp:b1', 'camp:b2', 'mecha', 'gate:reja', 'sunny_vista', 'arena:sunny', 'insignia_dada', 'sunny_une', 'gate:camarote', 'q_botellas'];

/** El valle en paz y la campana en su sitio; y el castillo, ya con tiempo. */
const CAMPANA = ['q_campana', 'campana', 'arena:cuartel', 'campana_puesta', 'valle_fin'], RELOJES = ['gate:castillo', 'castillo_visto', 'tip_relojes', 'reloj:vestibulo', 'gate:salon', 'reloj:salon', 'gate:torre', 'reloj:biblioteca', 'reloj:corredor', 'reloj:cripta', 'reloj:torre', 'gate:trono', 'camp:k1', 'camp:k4', 'camp:k5', 'arena:conde', 'reloj:trono', 'relojero_une'];
const ABONO = ['abono', 'gate:cochera'], FUNCION = ['entrada', 'gate:teatro', 'q_cartel', 'teatro_visto', 'arena:acto1', 'gate:bastidores', 'tramoya:mar', 'arena:acto2', 'tramoya:luna', 'gate:utileria', 'arena:acto3', 'gate:telares', 'tramoya:final', 'arena:titere', 'titiritero_une', 'camp:w2', 'camp:w3', 'camp:w4'];
const EXTERIORES = [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN, ...PARAMO, ...MAR, ...MAREAS, ...CANONES.filter((f) => f !== 'noche_puerto'), ...SUNNY, ...CAMPANA];

/** La puerta de la cima, abierta, y la casa sin pisar. */
const CASA = ['linde', 'arena:zarzas', 'raiz:linde', 'raiz:rosaleda', 'raiz:zarzal', 'gate:cima', 'cima_habla'], COCINA = [...CASA, ...BRUJA.slice(BRUJA.indexOf('guarida_visto'), BRUJA.indexOf('gato_visto'))];

const PLAN: Trial[] = [
  { id: 'guarida', name: 'La Guarida: la casa que encoge', text: 'ante la puerta de zarzas de la cima', at: [478.8, 360, 0], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...CASA], team: ['espadachin', 'maga', 'artificiero'], track: 'guarida' },
  { id: 'gato', name: 'Duelo con el Gato', text: 'en la cocina, con la olla ya al fuego', at: [470, 409, 3.14, 300.05], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...COCINA], team: ['espadachin', 'maga', 'artificiero'], track: 'guarida' },
  { id: 'teatro', name: 'Gran Teatro de Marionetas', text: 'desde la verja de los carruajes, con el abono del Conde', at: [586, 82, 1.57], flags: [...EXTERIORES, ...RELOJES, ...ABONO], team: ['espadachin', 'maga', 'artificiero'], track: 'abono' },
  { id: 'titere', name: 'Duelo con el Títere Gigante', text: 'a oscuras, al pie del escenario', at: [843, 4, 1.57, 28.05], flags: [...EXTERIORES, ...RELOJES, ...ABONO, ...FUNCION.slice(0, FUNCION.indexOf('arena:titere'))], team: ['espadachin', 'maga', 'artificiero'], track: 'funcion' },
  { id: 'titiritero', name: 'Teatro con el Titiritero', text: 'ya unido al equipo, sobre las tablas', at: [863, 4, -1.57, 29.45], flags: [...EXTERIORES, ...RELOJES, ...ABONO, ...FUNCION], team: ['titiritero', 'espadachin', 'maga'], track: 'cartel' },
  { id: 'castillo', name: 'Castillo del vampiro', text: 'ante sus puertas, con la campana del valle ya en su sitio', at: [531, 81, 0], flags: EXTERIORES, team: ['espadachin', 'maga', 'artificiero'], track: 'castillo' },
  { id: 'relojero', name: 'Castillo con el Relojero', text: 'ya unido al equipo, en el vestíbulo', at: [532, 98, 0, 36.1], flags: [...EXTERIORES, ...RELOJES], team: ['relojero', 'espadachin', 'maga'] },
  { id: 'barco', name: 'Barco pirata', text: 'la noche de los cañones, desde la balsa del galeón', at: [-894.9, -433, 0.5, 0.5], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN, ...PARAMO, ...MAR, ...MAREAS, ...CANONES], team: ['espadachin', 'maga', 'artificiero'], track: 'galeon' },
  { id: 'sunny', name: 'Puerto con Sunny', text: 'ya unida al equipo, en el muelle', at: [-760, -384, -1.57, 2.6], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN, ...PARAMO, ...MAR, ...MAREAS, ...CANONES.filter((f) => f !== 'noche_puerto'), ...SUNNY], team: ['sunny', 'espadachin', 'maga'], track: 'botellas' },
  { id: 'puerto', name: 'Puerto Salitre', text: 'desde el Arco de Salitre', at: [-558, -385, -1.57], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN, ...PARAMO, ...MAR], team: ['espadachin', 'maga', 'lobodragon'], track: 'arco' },
  { id: 'mareas', name: 'Puerto con el amuleto de las mareas', text: 'el pueblo, libre: andar sobre el mar y bucear', at: [-716, -384, -1.57], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN, ...PARAMO, ...MAR, ...MAREAS], team: ['espadachin', 'maga', 'lobodragon'], track: 'arca' },
  { id: 'paramo', name: 'Páramo rocoso', text: 'desde la grieta del volcán', at: [-226, -402, -0.7], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN, ...PARAMO], team: ['espadachin', 'maga', 'lobodragon'], track: 'rueda' },
  { id: 'fragua', name: 'Fragua enana y Volcán', text: 'desde el camino de la fragua', at: [0, -198, 3.14], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA], team: ['espadachin', 'maga', 'artificiero'], track: 'mina' },
  { id: 'lobodragon', name: 'Volcán con el Lobo-Dragón', text: 'ya unido al equipo, en la plaza de los enanos', at: [6, -272, 3.14], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA, ...FRAGUA, ...VOLCAN], team: ['lobodragon', 'maga', 'espadachin'], track: 'yunque' },
  { id: 'espinoso', name: 'Bosque espinoso', text: 'desde el sendero de las zarzas', at: [170, 404, 1.57], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO], team: ['espadachin', 'maga', 'metal'], track: 'raices' },
  { id: 'esgrimista', name: 'Bosque con el Esgrimista', text: 'ya unido al equipo', at: [430, 458, 0.3], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL, ...SENDERO, ...BRUJA], team: ['esgrimista', 'maga', 'espadachin'], track: 'rosas' },
  { id: 'slimes', name: 'Asentamiento slime', text: 'desde el portón del taller', at: [30, 895, 0], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON], team: ['rosa', 'espadachin', 'maga'] },
  { id: 'metal', name: 'Asentamiento con el Slime Metálico', text: 'ya unido al equipo', at: [-14, 1072, 0], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA, ...PORTON, ...METAL], team: ['metal', 'rosa', 'espadachin'] },
  { id: 'pantano', name: 'Pantano', text: 'desde el puente hundido', at: [-44, 497, 0], flags: [...BOSQUE, ...VALLE, ...CLARO], team: TEAM, track: 'puente' },
  { id: 'rosa', name: 'Pantano con la Slime Rosa', text: 'ya unida al equipo', at: [-30, 650, 0.4], flags: [...BOSQUE, ...VALLE, ...CLARO, ...ROSA], team: ['rosa', 'maga', 'artificiero'] },
  { id: 'claro', name: 'Claro de las hadas', text: 'desde el velo de luz', at: [-20, 162, 0], flags: [...BOSQUE, ...VALLE], team: TEAM },
  { id: 'valle', name: 'Valle del castillo', text: 'desde la aldea, junto a la Guardia', at: [29, -107, 2.1], flags: BOSQUE, team: TEAM },
];
/** Los sitios se apuntan en el plano de cada tierra; aquí, ya en el mundo. */
export const TRIALS: Trial[] = PLAN.map((t) => { const [x, z, ...q] = t.at; return { ...t, at: [...carry(x, z), ...q] as Trial['at'] }; });
export const trialOf = (id: string | null): Trial | null => TRIALS.find((t) => t.id === id) ?? null;
export function trialProgress(t: Trial): Progress { const p = newProgress(); for (const f of t.flags) p.flags[f] = true; p.team = [...t.team]; p.who = t.team[0]; p.coins = 150; p.potions = 3; p.shards = 2; if (t.track) p.track = t.track; return p; }
