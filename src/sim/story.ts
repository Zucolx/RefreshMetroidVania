// Historia: escenas, diálogos, misiones, vecinos, mesas y lo que se guarda.
// Una escena es un generador que entrega pasos; cada paso dura hasta que
// devuelve true. Así el guion se lee de arriba abajo.
import { belowDecks, FLOORS, fromShip, HULL, onDeck, toShip, WELLS } from '../data/galleon.ts';
import type { SunnyBoss } from './enemies/captain.ts';
import type { Puppet } from './enemies/theater.ts';
import { ACTS, BOARDS, fromTheater, POSTER, roomAt, ROPES, STAGEHOUSE, TL, type SetId } from '../data/theater.ts';
import type { Puppeteer } from './kits/puppeteer.ts';
import { CLOCKS, fromKeep, KEEP, LV, RING as THRONE, toKeep, wingAt } from '../data/castle.ts';
import { CONFIG as C } from '../data/config.ts';
import type { InputFrame } from '../core/input.ts';
import { dist2, dist3, lerp, yawOf, type V3 } from '../core/math.ts';
import { WALKS } from '../data/bog.ts';
import { COILS, LAP, PAGES } from '../data/slimes.ts';
import { MEMORIES, ROOTS } from '../data/thorn.ts';
import { CAGE, COTTAGE, fromLair, LAIRHOUSE, REMEDY, REMEDY_FLAG, RUG, shrunk } from '../data/lair.ts';
import type { Cat } from './enemies/lair.ts';
import { FencerAlly, type Witch } from './enemies/thorn.ts';
import { LANTERNS, RACES } from '../data/glade.ts';
import { HATCH, LAMPS } from '../data/forge.ts';
import { MP, SHELLS } from '../data/moor.ts';
import { BOTTLES, BUOYS, CLUES, HP, OLD, RACE } from '../data/harbor.ts';
import type { SharkPirate } from './enemies/pirates.ts';
import { Cart } from './cart.ts';
import type { Land } from '../data/atlas.ts';
import { LAND_AMULETS, OPENS, STRANGERS } from '../data/land-amulets.ts';
import { DIARY, EYE, CRYSTALS, INGREDIENTS, INTRO, LETTERS, MEMORY_TEXT, PAGES_TEXT, TEXTS, TIPS, VALLEY_INGREDIENTS, VILLAGERS } from '../data/story.ts';
import type { Game } from './game.ts';
import type { ArenaDef, NpcDef, Table } from './level.ts';
import { AMULET_IDS, AMULETS, type AmuletId, type CharId } from '../data/characters.ts';
import { bonusHp, FOG, gemsLeft, maxMana, type Progress } from './progress.ts';
import type { Prop } from './props.ts';
import { Stage } from './stage.ts';

type Step = (dt: number, f: InputFrame) => boolean;
type Scene = Generator<Step, void, void>;
export interface Dialog { who: string; text: string; voice: string; npc: string | null; shown: number; options?: string[]; sel: number }
export interface Quest { id: string; title: string; text: string; at: V3 | null; done: boolean }
export interface Near { label: string; name: string; pos: V3; table?: Table; act(): void }
/** Toma de cámara impuesta por una escena. */
export interface Shot { pos: V3; look: V3; cut: boolean; /** Si contesta alguien del equipo, se le mira a él. */ reply?: boolean }
const TEXT_SPEED = 42;
const SHIP_AT = { x: HP.ship[0], z: HP.ship[1] };
/** Adónde lleva El Corazón del Mar. */
const SAILS = [
  { name: 'Muelle nuevo', x: HP.pier[0] + 6, z: HP.pier[1], yaw: Math.PI / 2, text: 'A puerto, entonces. Cinco minutos, seis si saludamos a las gaviotas.' }, { name: 'Isla del Sol', x: HP.isle[0], z: HP.isle[1], yaw: Math.PI / 2, text: 'Buen sitio. Ahí dormía la capitana cuando no tenía barco. Dice que las palmeras roncan.' },
  { name: 'Rompeolas', x: HP.mole[0], z: HP.mole[1], yaw: Math.PI / 2, text: 'Al rompeolas. Sin romper nada, que lo he prometido.' }, { name: 'Cala de la sal', x: MP.cove[0], z: MP.cove[1], yaw: Math.PI, text: 'Costa del Páramo. Os dejamos en la arena y nos vamos antes de que nos pidan rescatar una caravana.' },
];

/** Marcas que conceden el amuleto de una tierra. */
const GRANTS = new Set(Object.values(LAND_AMULETS).map((b) => b.flag));
/** Lo que se puede tocar en una tierra cuya historia aún no ha empezado. */
const ANYTIME = new Set<string>(['chest', 'inspect', 'magicDoor', 'shop', 'mist', 'mudbridge', 'portcullis', 'thorndoor', 'workdoor', 'stagedoor', 'rubble', 'web', 'slab', 'rust', 'veil', 'crack', 'volt', 'thornlock', 'clawwall', 'keepdoor']);
/** Centro de un objeto por su id. */
const spotOf = (g: Game, id: string): V3 => g.props.list.find((p) => p.def.id === id)!.pos;

export class Story {
  data: Progress;
  dialog: Dialog | null = null;
  /** Narración: ficha, segundos de texto y segundos de toma. */
  intro: { i: number; t: number; s: number } | null = null;
  shot: Shot | null = null;
  /** Quién está en la conversación y desde dónde se le mira. */ readonly stage = new Stage();
  near: Near | null = null;
  /** Vecino con el que se habla (la cámara lo encuadra). */
  partner: NpcDef | null = null;
  /** Ventana que la partida pide abrir. */
  request: 'shop' | 'map' | 'anvil' | 'fount' | 'flask' | 'temper' | 'team' | null = null;
  onSave = (_p: Progress): void => {};
  private g: Game;
  private scene: Scene | null = null; private step: Step | null = null;
  private fogT = 0; private known = new Set<string>();
  private choice = 0;

  constructor(g: Game, data: Progress) {
    this.g = g; this.data = data; if (this.has('equipo')) { const T = (data.team as CharId[]).filter((c) => this.roster.includes(c)); g.player.team = T.length === 3 ? T : this.roster.slice(0, 3); g.player.setWho(g.player.team.includes(data.who as CharId) ? (data.who as CharId) : g.player.team[0]); } this.oneEach(); this.apply();
    g.player.hp = g.player.maxHp; g.player.mana = g.player.maxMana; g.player.potions = data.potions;
    for (const c of g.props.of('crystal')) c.on = this.has('crystal_' + c.def.id);
    for (const b of g.props.of('bell')) b.on = this.has('bell:' + b.def.group);
    for (const k of ['chest', 'heart', 'mana', 'score', 'gem'] as const) for (const p of g.props.of(k)) p.on = !!data.taken[k + ':' + p.def.id];
    for (const p of g.props.of('ingredient')) p.on = this.has('ing_' + p.def.id);
    for (const p of g.props.of('amulet')) p.on = this.has('amulet_' + p.def.id); for (const p of g.props.of('relic')) p.on = this.has(p.def.id);
    for (const p of g.props.of('piece')) p.on = this.has('pieza:' + p.def.id); for (const p of g.props.of('pond')) p.on = this.has('rosa_une'); for (const p of g.props.of('coil')) p.on = this.has('bobina:' + p.def.id); for (const p of g.props.of('page')) p.on = this.has('pagina:' + p.def.id); for (const p of g.props.of('mecha')) p.on = this.has('arena:mecha');
    for (const p of g.props.of('root')) p.on = this.has('raiz:' + p.def.id); for (const p of g.props.of('fogbank')) p.on = this.has(p.def.needs!); for (const p of g.props.of('memory')) p.on = this.has('recuerdo:' + p.def.id); for (const p of g.props.of('tomb')) p.on = this.has('lino_fin'); for (const p of g.props.of('hat')) p.on = this.has('arena:bruja'); for (const p of g.props.of('cria')) p.on = this.has('cria:' + p.def.id); for (const p of g.props.of('shell')) p.on = this.has('caracola:' + p.def.id); for (const p of g.props.of('bottle')) p.on = this.has('botella:' + p.def.id); for (const p of g.props.of('diary')) p.on = this.has('diario'); for (const p of g.props.of('beacon')) p.on = this.has('faro'); if (this.has('arena:lagarto') && this.has('lobo_une')) this.flag('gate:brecha');
    for (const p of g.props.of('clock')) p.on = this.has('reloj:' + p.def.id); for (const p of g.props.of('tramoya')) p.on = this.has(p.def.id === 'feria' ? 'feria_viva' : 'tramoya:' + p.def.id); for (const p of g.props.of('cartel')) p.on = this.has('cartel:' + p.def.id);
    for (const p of g.props.of('remedio')) p.on = this.has(REMEDY_FLAG + p.def.id); for (const p of g.props.of('grifo')) p.on = this.has('brote:' + p.def.id); if (!this.has('esgrimista_une') && !this.has('guarida_fin')) delete data.flags.bruja_lista;
    for (const k of ['seed', 'lantern'] as const) for (const p of g.props.of(k)) p.on = this.has('farol:' + p.def.id);
    for (const q of this.quests()) if (!q.done) this.known.add(q.id);
    const last = g.level.tables.find((t) => t.name === data.last);
    if (last) this.toTable(last);
  }

  // --- Estado ---
  has = (f: string): boolean => !!this.data.flags[f];
  flag(f: string): boolean { if (this.has(f)) return false; this.data.flags[f] = true; if (GRANTS.has(f)) this.g.temper(); return true; }
  /** ¿Pasa de largo el Ojo en esta tierra? Lo hace en las libres y en aquellas cuyo amuleto llevas. */
  /** Amuleto que cuelga del cinturón: el de la tierra en la que estás o, si no, el último que te dieron. */
  worn(land: string): Land | null { const A = LAND_AMULETS[land as Land]; if (A && this.has(A.flag)) return land as Land; let last: Land | null = null; const keys = Object.keys(this.data.flags); let at = -1; for (const [k, a] of Object.entries(LAND_AMULETS)) { const i = keys.indexOf(a.flag); if (i > at) { at = i; last = k as Land; } } return last; }
  spared(land: string): boolean { const b = LAND_AMULETS[land as Land]; return !b || this.has(b.flag); }
  /** ¿Ha empezado la historia de esta tierra? Se puede llegar antes, pero nadie te espera. */
  began(land: string): boolean { const f = OPENS[land as Land]; return !f || this.has(f); }
  beganAt(p: { x: number; z: number }): boolean { return this.began(this.g.level.region(p.x, p.z)?.id ?? ''); }
  count(prefix: string): number { return Object.keys(this.data.flags).filter((k) => k.startsWith(prefix)).length; }
  get busy(): boolean { return !!this.scene || !!this.intro; }
  save(): void { this.data.potions = this.g.player.potions; this.data.who = this.g.player.who; this.data.team = [...this.g.player.team]; this.onSave(this.data); }
  apply(): void { const p = this.g.player; p.bonusHp = bonusHp(this.data); p.maxHp = p.maxHpOf(p.who); p.maxMana = maxMana(this.data); p.stars = { ...this.data.stars }; p.amulets = new Set(AMULET_IDS.filter((a) => this.has('amulet_' + a) && !this.data.off.includes(a))); p.hp = Math.min(p.hp, p.maxHp); }
  /** Todos los que se han unido (en el equipo caben tres). */
  get roster(): CharId[] { return this.has('equipo') ? ['espadachin', 'maga', 'artificiero', ...(this.has('alq_une') ? ['alquimista' as const] : []), ...(this.has('rosa_une') ? ['rosa' as const] : []), ...(this.has('metal_une') ? ['metal' as const] : []), ...(this.has('esgrimista_une') ? ['esgrimista' as const] : []), ...(this.has('lobo_une') ? ['lobodragon' as const] : []), ...(this.has('sunny_une') ? ['sunny' as const] : []), ...(this.has('relojero_une') ? ['relojero' as const] : []), ...(this.has('titiritero_une') ? ['titiritero' as const] : [])] : ['espadachin']; }
  /** El equipo se cambia sentado a una mesa, o de pie junto a ella. */
  get canPick(): boolean { const p = this.g.player; return !!(p.resting || p.nearTable) && !this.g.inDanger(); }
  pickTeam(ids: CharId[]): void { if (!this.canPick || ids.length !== 3 || new Set(ids).size !== 3 || ids.some((c) => !this.roster.includes(c))) return; this.g.player.setTeam(ids); this.apply(); this.g.emit('buy', this.g.player.center); this.save(); }
  private ing(list: Record<string, unknown>): number { return Object.keys(list).filter((k) => this.has('ing_' + k)).length; }
  get owned(): AmuletId[] { return AMULET_IDS.filter((a) => this.has('amulet_' + a)); }
  /** Se pone un amuleto y guarda el que hubiera en su pétalo. */
  private wear(id: AmuletId): void { const off = new Set(this.data.off); off.delete(id); for (const o of this.owned) if (o !== id && AMULETS[o].slot === AMULETS[id].slot) off.add(o); this.data.off = [...off]; }
  /** Partidas en las que dos amuletos compartían pétalo a la vez: se queda puesto el último conseguido. */
  private oneEach(): void { const last = new Map<string, AmuletId>(); for (const a of this.owned) if (!this.data.off.includes(a)) last.set(AMULETS[a].slot, a); for (const a of last.values()) this.wear(a); }
  /** Pone o quita un amuleto de su pétalo (cada pétalo admite uno). */
  toggleAmulet(id: AmuletId): void {
    if (this.data.off.includes(id)) this.wear(id); else this.data.off = [...this.data.off, id]; this.apply(); this.save();
  }
  /** ¿Está este vecino en su sitio? Los compañeros dejan la taberna al unirse. */
  present = (n: NpcDef): boolean => !((n.id === 'maga' || n.id === 'artificiero') && this.has('equipo')) && !(n.id === 'alquimista' && this.has('alq_une')) && (n.id !== 'rosa' || this.has('rosa_viva') && !this.has('rosa_une')) && (n.id !== 'metal' || this.has('metal_libre') && !this.has('metal_une')) && !(n.id === 'esgrimista' && this.g.arenas.active?.def.id === 'duelo') && this.woods(n.id) && this.port(n.id) && (n.id !== 'lobo' || this.wolfHere) && (n.id !== 'sunny' || this.sunnyHere) && (n.id !== 'relojero' || this.clockHere) && (n.id !== 'conde' || this.has('arena:conde')) && (n.id !== 'titiritero' || this.titiHere) && (n.id !== 'contramaestre' || this.sailed) && (n.id !== 'dura' || this.has('gate:cantera') || !this.has('intro'));
  /** Quién está en cada sitio del Bosque espinoso según cómo vaya la historia. */
  private woods(id: string): boolean {
    const h = this.has; switch (id) {
      case 'esgrimista': return !h('gate:bosque'); case 'esgri_linde': return h('gate:bosque') && !h('gate:cima'); case 'esgri_cima': return h('gate:cima') && !h('esgrimista_une') && this.g.arenas.active?.def.id !== 'bruja';
      case 'jardinero': return !h('gate:rosas'); case 'jardinero2': case 'cardo': return h('gate:rosas') && !this.reunion; case 'cardo_cima': case 'esgri_fin': return this.reunion; case 'raton_cartero': case 'raton_guarda': return !h('guarida_fin'); case 'cartero2': case 'guarda2': return h('guarida_fin') && h('gate:rosas') && !this.reunion; default: return true;
    }
  }
  /** Los hermanos, juntos en la guarida (solo durante la escena). */ private reunion = false;
  /** El Relojero, recién salido de su reloj (solo durante su escena). */ clockHere = false; /** El Conde, de rodillas nada más librarse de la Calamidad. */ condeDown = false; /** El Titiritero, recién salido de su encierro (solo durante su escena). */ titiHere = false; /** Telón del Gran Teatro: 1, abierto. */ get veil(): number { return this.curtain ?? (this.has('teatro_visto') ? 1 : 0); } private curtain: number | null = null;
  /** Decorado que toca ahora sobre las tablas. */
  get scenery(): SetId | null { const h = this.has; return !h('arena:acto1') ? 'bosque' : h('tramoya:mar') && !h('arena:acto2') ? 'mar' : h('tramoya:luna') && !h('arena:acto3') ? 'luna' : null; }
  /** El Lobo-Dragón, recién caído del techo (solo durante su escena). */ wolfHere = false;
  /** Lianas que sujetan al jugador en la escena final (0…1). */ bound = 0;
  // --- Brújula Destinofortuna ---
  /** Elige qué busca ('' la guarda). */
  setCompass(sort: string): void { if (!this.has('brujula')) return; this.data.compass = sort; if (sort) this.lastSort = sort; this.save(); }
  toggleCompass(): void { if (!this.has('brujula')) return; const on = !this.data.compass; this.setCompass(on ? this.lastSort : ''); this.g.emit('buy', this.g.player.center); this.say('toast', on ? 'La Destinofortuna despierta' : 'Guardas la Destinofortuna'); }
  private lastSort = 'todo';
  private *gift(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id);
    yield say('Espera, hijo. Acércate, que a mi edad las cosas importantes se dicen bajito.');
    yield say('Esto era de mi marido. La llamaba Destinofortuna. No señala el norte: señala lo que alguien dejó atrás y todavía espera que lo encuentren.');
    yield this.hero('La aguja se mueve sola.');
    yield say('Corazones, chispas de maná, cofres que nadie volvió a abrir… Él la siguió toda la vida. El último día la dejó en la mesa y me señalaba a mí.');
    this.flag('brujula'); this.data.compass = 'todo'; this.g.emit('pickup', this.g.player.center, { kind: 'amulet' }); yield this.wait(0.9);
    this.say('banner', 'Brújula Destinofortuna|Señala corazones, maná, cofres y gemas por encontrar'); yield say('Llévatela. Las cosas perdidas no se encuentran desde una silla.'); this.tip('brujula');
  }
  // --- Yunque de Dura ---
  starsOf(id: CharId): number { return this.data.stars[id] ?? 1; }
  cannotForge(id: CharId): string | null { const s = this.starsOf(id); if (s >= 3) return 'Al máximo'; if (gemsLeft(this.data)) return null; const m = C.stars.cost[s - 1] - this.data.coins; return m > 0 ? `Te faltan ${m} monedas` : null; }
  forge(id: CharId): void { if (this.cannotForge(id)) return; const s = this.starsOf(id); if (gemsLeft(this.data)) this.data.gems++; else this.data.coins -= C.stars.cost[s - 1]; this.data.stars[id] = s + 1; this.apply(); this.g.emit('star', this.g.player.center, { a: s + 1 }); this.save(); }
  addCoins(v: number): void { this.data.coins += v; }
  private say(type: 'toast' | 'banner' | 'tip', text: string, kind?: string): void { this.g.emit(type, this.g.player.center, { text, kind }); }
  tip(id: string): void { if (this.flag('tip_' + id)) this.say('tip', TIPS[id]); }
  unlock(key: string, text: string): void { if (!this.flag(key)) return; this.say('toast', text); this.g.emit('chest', this.g.player.center, { kind: 'unlock' }); this.save(); }

  // --- Misiones ---
  quests(): Quest[] {
    const L = this.g.level, h = this.has, npc = (id: string): V3 | null => L.npcs.find((n) => n.id === id) ?? null, near = (list: Prop[]) => list.sort((a, b) => dist2(a.pos, this.g.player.pos) - dist2(b.pos, this.g.player.pos))[0]?.pos ?? null;
    const out: Quest[] = [], cr = this.count('crystal_'), ing = this.ing(INGREDIENTS), ing2 = this.ing(VALLEY_INGREDIENTS);
    out.push({ id: 'amigos', title: 'Los amigos de la taberna', text: 'Busca a la Maga y al Artificiero en la taberna', at: npc('maga'), done: h('friends') });
    if (h('friends')) {
      const dark = this.g.props.of('crystal').filter((c) => !c.on);
      out.push({ id: 'recuerda', title: 'El que recuerda', done: h('friends2'),
        text: h('amulet_agua') ? 'Vuelve a la taberna y cuéntales lo que has encontrado' : h('sala') ? 'La jaula de raíces se ha abierto: baja a la Gran sala' : `Despierta las raíces de luz del bosque: ${cr}/3 (Montículo, copas del Gran Árbol y tronco caído)`,
        at: h('amulet_agua') ? npc('maga') : h('sala') ? this.g.props.get('amulet', 'agua')?.pos ?? null : near(dark) });
    }
    if (h('friends')) out.push({ id: 'brujula', title: 'Lo que otros perdieron', done: h('brujula'), text: 'La abuela Nela quiere darte algo. Vive al fondo de la aldea', at: npc('nela') });
    if (h('q_alquimista')) out.push({ id: 'alquimista', title: 'El encargo del alquimista', done: h('alch_done'),
      text: ing >= 3 ? 'Lleva los ingredientes al Alquimista' : `Ingredientes del bosque: ${ing}/3 (${Object.entries(INGREDIENTS).filter(([k]) => !h('ing_' + k)).map(([, v]) => v.name.toLowerCase()).join(', ')})`,
      at: ing >= 3 ? npc('alquimista') : near(this.g.props.of('ingredient').filter((p) => !p.on && p.def.id in INGREDIENTS)) });
    // --- Fase 3: con el equipo completo ---
    if (h('equipo')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null;
      if (h('q_molino') || h('amulet_viento')) out.push({ id: 'molino', title: 'La brisa dormida', done: h('amulet_viento'), text: 'Sube al Peñón del Viento con el gancho del Artificiero: está junto al molino', at: pr('amulet', 'viento') });
      if (h('q_cantera') || h('gate:cantera')) out.push({ id: 'cantera', title: 'La cantera muda', done: h('amulet_fuego'), text: !h('gate:cantera') ? 'Abre el derrumbe de la cantera con una bomba del Artificiero' : !h('arena:forja') ? 'Entra en la Forja fría y sobrevive' : 'Recoge el amuleto de fuego', at: !h('gate:cantera') ? pr('rubble', 'cantera') : pr('amulet', 'fuego') });
      if (h('amulet_fuego')) out.push({ id: 'nido', title: 'Lo que teje la oscuridad', done: h('amulet_tierra'), text: !h('gate:nido') ? 'Quema la telaraña gruesa que hay tras el tronco caído' : !h('arena:nido') ? 'Vence a la Tejedora en su nido' : 'Recoge el amuleto de tierra', at: !h('gate:nido') ? pr('web', 'nido') : pr('amulet', 'tierra') });
      if (h('amulet_tierra')) out.push({ id: 'hondo', title: 'Suelo hueco', done: h('fase3'), text: `Rompe los suelos agrietados cayendo desde muy alto: ${this.count('gate:hondo')}/2`, at: near(this.g.props.of('slab').filter((p) => !p.on)) });
    }
    // --- Valle del castillo ---
    if (h('equipo')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null, open = h('gate:valle');
      out.push({ id: 'valle', title: 'El paso del norte', done: open, text: 'Pide a la Guardia que levante el rastrillo del valle', at: npc('guardia') });
      if (open && (h('alch_done') || ing2 > 0)) out.push({ id: 'caldero', title: 'Lo que falta en el caldero', done: h('alq_une'), text: ing2 < 2 ? `Ingredientes del valle: ${ing2}/2 (${Object.entries(VALLEY_INGREDIENTS).filter(([k]) => !h('ing_' + k)).map(([, v]) => `${v.name.toLowerCase()}, en ${v.where}`).join('; ')})` : 'Lleva la raíz y el musgo al Alquimista', at: ing2 < 2 ? near(this.g.props.of('ingredient').filter((p) => !p.on && p.def.id in VALLEY_INGREDIENTS)) : npc('alquimista') });
      if (h('q_campana') || h('campana')) out.push({ id: 'campana', title: 'La campana de Valdecuervo', done: h('campana_puesta'), text: h('campana') ? 'Devuelve la campana a Elvira' : h('arena:cuartel') ? 'Recoge la campana' : 'La campana está en la Fortaleza orca, al otro lado del barranco: vence al Caudillo', at: h('campana') ? npc('elvira') : pr('relic', 'campana') });
      if (h('alq_une')) out.push({ id: 'velo', title: 'Los que no descansan', done: h('gate:cripta'), text: 'Cruza el velo de ánimas de las catacumbas con la piel etérea del Alquimista', at: pr('veil', 'cripta') });
      if (h('campana_puesta')) out.push({ id: 'castillo', title: 'Un reloj que se atrasa', done: h('gate:castillo'), text: 'Desde que suena la campana de Elvira, las luces del castillo parpadean a cada toque. Acércate a sus puertas, al este del valle', at: pr('keepdoor', 'castillo') });
      if (h('gate:castillo')) { const n = this.clocks, left = CLOCKS.filter((c) => !h('reloj:' + c.id) && c.id !== 'trono'); out.push({ id: 'relojes', title: 'Siete relojes y un segundo', done: h('relojero_une'), text: left.length ? `Relojes del castillo en hora: ${n}/${CLOCKS.length} (falta${left.length > 1 ? 'n' : ''} ${left.map((c) => c.name.replace(/^Reloj /, '')).join(', ')})` : h('arena:conde') ? 'Pon en hora el último reloj, detrás del trono' : 'El salón del trono está abierto, en el corredor superior. Algo hace guardia dentro', at: left.length ? near(left.filter((c) => !c.needs || h(c.needs) || left.every((k) => k.needs && !h(k.needs))).map((c) => this.g.props.get('clock', c.id)!)) : h('arena:conde') ? pr('clock', 'trono') : this.arenaSpot('conde') }); }
      if (h('relojero_une')) out.push({ id: 'abono', title: 'El palco vacío', done: h('gate:teatro'), text: !h('abono') ? 'El Conde quiere contarte algo. Está en su salón del trono' : 'Cruza la verja de los carruajes, al norte de las puertas del castillo, y sigue la avenida hasta la taquilla del teatro', at: !h('abono') ? npc('conde') : npc('pizpireta') });
      if (h('teatro_visto')) { const cord = (id: keyof typeof ROPES) => pr('tramoya', id), k = ACTS.findIndex((a) => !h('arena:' + a.id)), up = k === 0 || k > 0 && h('tramoya:' + ACTS[k].set); out.push({ id: 'funcion', title: 'La función que no termina', done: h('titiritero_une'), text: k >= 0 ? up ? `Sube al escenario y representa el ${ACTS[k].name}` : k === 1 ? 'Suelta la cuerda del mar: por bastidores, arriba, pasados los camerinos' : 'Baja por el escotillón del escenario y suelta la cuerda de la luna, en el sótano' : !h('tramoya:final') ? 'Sube por los telares (la puerta está en los camerinos, al fondo) y suelta la última cuerda' : 'El Títere Gigante espera en el escenario', at: k >= 0 ? up ? this.arenaSpot(ACTS[k].id) : cord(ACTS[k].set as 'mar' | 'luna') : !h('tramoya:final') ? cord('final') : this.arenaSpot('titere') }); }
      if (h('q_cartel')) { const n = this.count('cartel:'), all = Object.keys(POSTER).length; out.push({ id: 'cartel', title: 'Cinco trozos de un cartel', done: h('cartel_fin'), text: n >= all ? 'Llévale el cartel a Pizpireta, la taquillera' : `Trozos del cartel: ${n}/${all} (falta${all - n > 1 ? 'n' : ''} ${Object.entries(POSTER).filter(([q]) => !h('cartel:' + q)).map(([, v]) => v.where).join('; ')})`, at: n >= all ? npc('pizpireta') : near(this.g.props.of('cartel').filter((q) => !q.on)) }); }
    }
    // --- Claro de las hadas ---
    if (h('equipo')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null, n = this.count('farol:'), S = this.g.seeds;
      out.push({ id: 'claro', title: 'La senda del claro', done: h('gate:claro'), text: 'Acércate al velo de luz que cierra la senda, al este del Bosque mágico', at: pr('mist', 'claro') });
      if (h('q_luz') || n > 0) {
        const next = this.g.props.of('lantern').filter((l) => !l.on), c = S.carry, goal = c ? pr('lantern', c.def.id) : near(next.map((l) => this.g.props.get('seed', l.def.id)!)), id = c?.def.id ?? this.g.props.of('seed').find((s) => s.pos === goal)?.def.id;
        out.push({ id: 'luz', title: 'La luz que se apaga', done: h('claro_luz'), at: n >= 3 ? npc('reina') : id === 'luna' && !c && !h('arena:crisalida') ? this.arenaSpot('crisalida') : goal,
          text: n >= 3 ? 'Los tres faroles arden. Vuelve con la Reina de las hadas' : c ? `Lleva la semilla hasta ${LANTERNS[c.def.id].name} antes de que se apague` : id === 'luna' && !h('arena:crisalida') ? `Faroles encendidos: ${n}/3. La última semilla la guarda la Crisálida` : `Faroles encendidos: ${n}/3 (faltan ${next.map((l) => LANTERNS[l.def.id].name).join(', ')})` });
      }
      const r = this.count('racer:'); if (h('q_corro') || r > 0) out.push({ id: 'corro', title: 'Tres que no quieren volver', done: h('corro_fin'), text: r >= 3 ? 'Las tres están en casa. Cuéntaselo a Lila' : `Alcanza a las hadas que juegan al corro: ${r}/3 (${RACES.filter((k) => !h('racer:' + k.id)).map((k) => k.name).join(', ')})`, at: r >= 3 ? npc('lila') : near(this.g.props.of('racer').filter((k) => !h('racer:' + k.def.id))) });
      if (h('q_duelo')) out.push({ id: 'duelo', title: 'Un asalto amistoso', done: h('arena:duelo'), text: h('duelo_si') ? 'Entra en el círculo de piedra cuando estés listo' : 'El Esgrimista espera junto al sendero de las zarzas', at: h('duelo_si') ? this.arenaSpot('duelo') : npc('esgrimista') });
    }
    // --- Pantano ---
    if (h('equipo')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null, n = this.count('pieza:'), left = this.g.props.of('piece').filter((p) => !p.on);
      out.push({ id: 'puente', title: 'El puente que se tragó el barro', done: h('gate:pantano'), text: 'Saca el puente hundido con la cadena del Artificiero, al este del Claro', at: h('gate:claro') ? pr('mudbridge', 'pantano') : pr('mist', 'claro') });
      if (h('q_rosa') || n > 0) {
        const open = near(left.filter((p) => !p.def.needs || h(p.def.needs))), shut = left.find((p) => p.def.needs && !h(p.def.needs)), goal = open ?? (shut?.def.id === 'olla' ? this.arenaSpot('olla') : shut?.pos ?? null);
        out.push({ id: 'rosa', title: 'Seis pedazos', done: h('rosa_une'), at: n >= 6 ? pr('pond', 'mangle') : goal, text: n >= 6 ? 'Lleva los pedazos al estanque, bajo las raíces del Abuelo Mangle' : `Pedazos de slime rosa: ${n}/6${open ? '' : shut?.def.id === 'olla' ? '. El último está en La Olla de los goblins' : '. El último lo guarda el coro de ranas'}` });
      }
      if (h('q_pertiga') || h('pertiga')) out.push({ id: 'pertiga', title: 'La barquera sin pértiga', done: h('barca'), text: h('pertiga') ? 'Devuelve la pértiga a Juncia' : h('camp:p2') ? 'Recoge la pértiga del campamento' : 'Los goblins remueven la sopa con la pértiga de Juncia: despeja su campamento', at: h('pertiga') ? npc('juncia') : pr('relic', 'pertiga') });
      if (h('q_coro')) out.push({ id: 'coro', title: 'El coro de la ciénaga', done: h('coro:pantano'), text: 'Repite la melodía de las cuatro ranas, tres rondas seguidas', at: pr('inspect', 'atril') });
      if (h('rosa_une')) out.push({ id: 'taller', title: 'Una voz detrás del portón', done: h('metal_habla'), text: 'Acércate con la Slime Rosa al portón del taller, al fondo del pantano', at: pr('inspect', 'taller') });
    }
    // --- Asentamiento slime ---
    if (h('rosa_une') && h('metal_habla')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null, n = this.count('bobina:'), left = this.g.props.of('coil').filter((c) => !c.on);
      out.push({ id: 'porton', title: 'Seis pedazos, a propósito', done: h('gate:taller-puerta'), text: 'La Slime Rosa tiene una idea para abrir el portón del taller, al fondo del pantano', at: pr('inspect', 'taller') });
      if (h('gate:taller-puerta')) {
        out.push({ id: 'bobinas', title: 'Tres bobinas', done: n >= 3, text: `Rompe las bobinas que alimentan la valla del taller: ${n}/3 (falta${left.length > 1 ? 'n' : ''} ${left.map((c) => COILS[c.def.id].name).join(', ')}). Sigue los cables`, at: near(left.map((c) => c)) });
        if (n >= 3) out.push({ id: 'metal', title: 'La pila que cuenta chistes', done: h('metal_une'), text: h('arena:mecha') ? 'Saca al Slime Metálico del frasco' : 'Entra en el taller y vence al Mecha Goblin', at: h('arena:mecha') ? npc('metal') : this.arenaSpot('mecha') });
        const q = this.count('pagina:'); if (h('q_paginas') || q > 0) out.push({ id: 'paginas', title: 'El libro que se bebieron', done: h('paginas_fin'), text: q >= PAGES ? 'Lleva las páginas al Profesor Gelatino' : `Páginas arrancadas: ${q}/${PAGES}. Están en sitios altos o difíciles, donde nadie las lamería`, at: q >= PAGES ? npc('profesor') : near(this.g.props.of('page').filter((p) => !p.on && (!p.def.needs || h(p.def.needs)))) ?? pr('page', 'cuarzo') });
        if (h('q_vuelta')) out.push({ id: 'vuelta', title: 'El circuito de Gelatinito', done: h('vuelta:circuito'), text: `Da una vuelta entera al circuito amarillo en menos de ${LAP.time} segundos, montado`, at: pr('hoops', 'circuito') });
      }
    }
    // --- Bosque espinoso ---
    if (h('claro_luz') || h('gate:bosque')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null, n = this.count('raiz:'), left = this.g.props.of('root').filter((c) => !c.on);
      out.push({ id: 'zarzas', title: 'Zarzas con oídos', done: h('gate:bosque'), text: h('arena:duelo') ? 'El Esgrimista cree saber cómo abrir el sendero de las zarzas' : h('q_duelo') ? 'El Esgrimista no abrirá el sendero con quien no ha visto pelear: bátete con él' : 'Alguien discute con las zarzas al norte del Claro', at: npc('esgrimista') });
      if (h('gate:bosque')) {
        out.push({ id: 'raices', title: 'Tres corazones de zarza', done: n >= 3, text: `Quema los corazones que sujetan la puerta de la cima: ${n}/3 (falta${left.length > 1 ? 'n' : ''} ${left.map((c) => ROOTS[c.def.id].name).join(', ')}). Golpea una rosa de brasa y deja que el fuego corra por las zarzas`, at: near(left.map((c) => c)) });
        const late = h('esgrimista_une'), door = { x: COTTAGE.x, y: COTTAGE.y, z: COTTAGE.z - 5 };
        if (n >= 3 && (!late || h('q_guarida'))) { const k = this.remedies, inn = shrunk(this.g.player.pos), left3 = Object.keys(REMEDY).filter((q) => !h(REMEDY_FLAG + q)), next = left3.find((q) => q !== 'lagrima' || h('sartenes')); out.push({ id: 'guarida', title: 'La casa que encoge', done: h('guarida_fin'), text: !h('guarida_dentro') ? 'La bruja está en su casa, al fondo del claro de la cima. Entra' : !h('raton_cartero') && !k ? 'Llega al agujero del zócalo, en la pared este de la cocina, y habla con el cartero' : h('olla') ? 'Planta cara al Gato sobre la alfombra' : k >= 3 ? 'Echa los tres ingredientes en el gran caldero: se sube por las piedras del hogar' : `Ingredientes para deshacer el hechizo: ${k}/3. ${next ? `${REMEDY[next].name}, ${REMEDY[next].where}` : ''}`, at: !inn ? door : !h('raton_cartero') && !k ? npc('raton_cartero') : h('olla') ? fromLair(RUG.x, 0, RUG.z) : k >= 3 ? pr('olla', 'casa') : next ? pr('remedio', next) : null }); }
        if (n >= 3 && (h('guarida_fin') || late)) out.push({ id: 'bruja', title: 'La bruja del bosque espinoso', done: late, text: 'Ha salido de su casa con la jaula. Hazle frente en el claro de la cima', at: this.arenaSpot('bruja') });
        if (h('esgrimista_une')) out.push({ id: 'rosas', title: 'El Pueblo de las Rosas', done: h('rosas_visto'), text: 'El camino está abierto, en el Zarzal alto. Habla con la Maestra Espina', at: npc('espina') });
        const q = this.count('recuerdo:'); if (h('q_lino') || q > 0) out.push({ id: 'lino', title: 'El jardín vacío', done: h('lino_fin'), text: q >= MEMORIES ? 'Deja los recuerdos en la lápida pequeña, junto a la casa vacía' : `Recuerdos de Lino: ${q}/${MEMORIES}. Alguien los dejó por el bosque, donde él solía jugar`, at: q >= MEMORIES ? pr('tomb', 'lino') : near(this.g.props.of('memory').filter((p) => !p.on)) });
      }
    }
    // --- Fragua enana y Volcán ---
    if (h('equipo')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null, n = this.count('cria:'), k = Object.keys(HATCH).length;
      out.push({ id: 'fragua', title: 'El camino de la fragua', done: h('gate:fragua'), text: 'Vuela el desprendimiento del oeste de Brisaclara con una bomba del Artificiero', at: pr('rubble', 'fragua') });
      if (h('gate:fragua')) out.push({ id: 'mina', title: 'La montaña no contesta', done: h('gate:mina'), text: 'Habla con Maese Brok, en la plaza de la Fragua enana', at: npc('brok') });
      if (h('gate:mina')) out.push({ id: 'magma', title: 'Las botas del abuelo', done: h('amulet_magma'), text: 'Sube por la Galería superior y cruza el pasillo de los gólems hasta la Cámara del amuleto', at: pr('amulet', 'magma') });
      if (h('amulet_magma')) out.push({ id: 'lagarto', title: 'Gordo como un barril', done: h('lobo_une'), text: h('gate:lagarto') ? 'Entra en la Cámara del magma y vence al Gran Lagarto de fuego' : 'Enfría el tapón de magma de las cuevas del oeste, al fondo de la Galería inferior', at: h('gate:lagarto') ? this.arenaSpot('lagarto') : pr('plug', 'lagarto') });
      if (h('lobo_une')) out.push({ id: 'yunque', title: 'El fuego vuelve a casa', done: h('fragua_viva'), text: 'Cuéntale a Maese Brok que la vena está libre', at: npc('brok') });
      if (h('q_crias') || n > 0) out.push({ id: 'crias', title: 'Cuatro que no son malas', done: h('crias_fin'), text: n >= k ? 'Lleva las crías a Runa' : `Crías de lagarto: ${n}/${k} (falta${k - n > 1 ? 'n' : ''} ${Object.entries(HATCH).filter(([i]) => !h('cria:' + i)).map(([, v]) => `${v.name}, ${v.where}`).join('; ')})`, at: n >= k ? npc('runa') : near(this.g.props.of('cria').filter((p) => !p.on)) });
      if (h('q_vagoneta')) out.push({ id: 'vagoneta', title: 'Inspección de faroles', done: h('vagoneta_fin'), text: h('vagoneta_5') ? 'Cuéntale a Tolva que los cinco faroles siguen en su sitio' : `Golpea los ${LAMPS.length} faroles en un solo viaje de vagoneta. Sale de la Boca del volcán`, at: h('vagoneta_5') ? npc('picapedrero') : pr('cart', 'mina') });
      // --- Páramo rocoso ---
      const shells = this.count('caracola:'), total = Object.keys(SHELLS).length;
      if (h('gate:brecha')) out.push({ id: 'grieta', title: 'La grieta que huele a sal', done: h('paramo_visto'), text: 'Al caer, el Gran Lagarto abrió una grieta en la Galería inferior del volcán. Sal por ella hacia el sur', at: pr('breach', 'brecha') });
      if (h('paramo_visto')) out.push({ id: 'rueda', title: 'Una rueda de menos', done: h('rueda_puesta'), text: h('rueda') ? 'Devuélvele la rueda a Salmuera, en la Parada de la sal' : h('q_rueda') ? 'Los trolls tienen la rueda en lo alto de su tarima. Despeja el Campamento troll y cógela' : 'Hay humo de hoguera en la Ladera del volcán. Acércate a la Parada de la sal', at: h('q_rueda') && !h('rueda') ? pr('relic', 'rueda') : npc('salmuera') });
      if (h('q_rueda') || h('arena:escorpion')) out.push({ id: 'escorpion', title: 'La duna que ronca', done: h('amulet_arena'), text: h('arena:escorpion') ? 'Coge el amuleto, al fondo del Nido' : 'Baja al Nido del escorpión, bajo las dunas, y despierta a lo que duerme', at: h('arena:escorpion') ? pr('amulet', 'arena') : this.arenaSpot('escorpion') });
      if (h('amulet_arena')) out.push({ id: 'costa', title: 'Donde se fue el mar', done: h('costa_vista'), text: h('gate:costa') ? 'Sube al Mirador del mar, al otro lado de la muralla de roca' : 'Una duna tapa el desfiladero del sur. Bárrela con la explosión de arena', at: h('gate:costa') ? pr('inspect', 'mirador-mar') : pr('drift', 'costa') });
      if (h('q_caracolas') || shells > 0) out.push({ id: 'caracolas', title: 'Esta tierra fue un mar', done: h('caracolas_fin'), text: shells >= total ? 'Cuéntale a Caliza lo que guardan las caracolas' : `Caracolas fósiles: ${shells}/${total} (falta${total - shells > 1 ? 'n' : ''} ${Object.entries(SHELLS).filter(([i]) => !h('caracola:' + i)).map(([, v]) => `${v.name}, ${v.where}`).join('; ')})`, at: shells >= total ? npc('caliza') : near(this.g.props.of('shell').filter((p) => !p.on)) });
      if (h('q_bolos')) out.push({ id: 'bolos', title: 'Diez huesos', done: h('bolos_fin'), text: h('bolos_10') ? 'Los diez al suelo. Díselo a Grum' : 'Golpea a Canto en la bolera de Grum y tumba los diez huesos en dos tiradas', at: h('bolos_10') ? npc('grum') : pr('pins', 'bolera') });
      // --- Puerto Salitre ---
      const free = this.harborFree, cl = this.clues, bt = this.count('botella:'), bn = Object.keys(BOTTLES).length;
      if (h('costa_vista')) out.push({ id: 'arco', title: 'Donde la niebla empuja', done: h('gate:puerto'), text: 'Al sur de la costa hay un arco con un farol apagado. Mira si alguien puede encenderlo', at: L.props.find((q) => q.kind === 'mist' && q.id === 'puerto' && !!q.name) ?? null });
      if (h('gate:puerto')) out.push({ id: 'fiesta', title: 'La fiesta que no acaba', done: h('q_puerto'), text: 'Busca a la alcaldesa Marea en el refugio, nada más pasar la Puerta de tierra', at: npc('marea') });
      if (h('q_puerto')) { const left = Object.keys(CLUES).filter((k) => !h(k)); out.push({ id: 'capitan', title: 'Vestidos de capitán', done: h('diario'), text: h('gate:aduana') ? 'Lee el diario del capitán, dentro de la Aduana' : cl >= 3 ? 'Preséntate ante el loro, en la puerta de la Aduana' : `Reúne lo que siempre llevaba el capitán: ${cl}/3 (falta${left.length > 1 ? 'n' : ''} ${left.map((k) => `${CLUES[k].name}, ${CLUES[k].where}`).join('; ')})`, at: h('gate:aduana') ? pr('diary', 'capitan') : cl >= 3 ? npc('loro') : near(this.g.props.of('relic').filter((o) => left.includes(o.def.id))) }); }
      if (h('diario')) out.push({ id: 'faro', title: 'La llave de marcapáginas', done: h('faro'), text: 'Sube al faro, en el cabo del oeste, y enciende la linterna', at: pr('beacon', 'faro') });
      if (h('faro')) out.push({ id: 'tiburon', title: 'El que doma tiburones', done: free, text: 'La niebla se ha abierto. Cruza los pontones, al final del muelle nuevo, y planta cara al capitán en el viejo muelle', at: this.arenaSpot('tiburon') });
      if (free) out.push({ id: 'mareas', title: 'Algo que le pertenece al mar', done: h('amulet_mareas'), text: 'Habla con la alcaldesa Marea, en la plaza', at: npc('marea2') });
      if (h('amulet_mareas')) out.push({ id: 'arca', title: 'El arca de Puerto Salitre', done: h('banquete'), text: h('arca') ? 'Lleva el arca a la alcaldesa, en la plaza' : 'Camina por el mar hasta el galeón y bucea: el arca está en el fondo, justo debajo', at: h('arca') ? npc('marea2') : pr('relic', 'arca') });
      if (h('banquete')) out.push({ id: 'galeon', title: 'Tres cañonazos', done: h('sunny_une'), text: h('sunny_vista') ? 'Vuelve a la cubierta del galeón: Sunny te espera, espada en mano' : h('gate:reja') ? 'Sube a la cubierta del galeón' : h('mecha') ? 'Pon la mecha al cañón que apunta a la reja, en la cubierta de cañones' : h('porta_vista') ? 'Una reja cierra la escalera de cubierta. Busca en la bodega con qué encender el cañón que la apunta' : 'Alguien ha disparado los cañones del galeón. Sube por la plancha desde la balsa de popa y entra por la porta', at: h('gate:reja') ? this.arenaSpot('sunny') : h('mecha') ? pr('shipgun', 'reja') : h('porta_vista') ? pr('relic', 'mecha') : pr('inspect', 'galeon') });
      if (h('q_botellas') || bt > 0) out.push({ id: 'botellas', title: 'Más papel que peces', done: h('botellas_fin'), text: bt >= bn ? 'Llévale las botellas a Bruno' : `Botellas con recado: ${bt}/${bn} (falta${bn - bt > 1 ? 'n' : ''} ${Object.entries(BOTTLES).filter(([i]) => !h('botella:' + i)).map(([, v]) => v.name).join(', ')})`, at: bt >= bn ? npc(free ? 'bruno2' : 'bruno') : near(this.g.props.of('bottle').filter((o) => !o.on && (o.def.id !== 'arrecife' || h('amulet_mareas')))) });
      if (h('q_regata')) out.push({ id: 'regata', title: 'La regata de Lía', done: h('regata_fin'), text: h('regata') ? 'Cuéntale a Lía que has dado la vuelta entera' : `Pasa por las ${BUOYS.length} boyas de la bahía en menos de ${RACE.time} segundos, montado sobre el mar`, at: h('regata') ? npc('lia2') : { x: BUOYS[0][0], y: 0, z: BUOYS[0][1] } });
    }
    return out;
  }
  private arenaSpot(id: string): V3 | null { const a = this.g.level.arenas.find((k) => k.id === id); return a ? { x: a.x, y: a.y, z: a.z } : null; }
  /** La misión que se sigue: la elegida; si no hay, la de la tierra que pisas antes que otra a un kilómetro. */
  tracked(): Quest | null { const l = this.quests().filter((q) => !q.done), L = this.g.level, o = this.g.player.pos, here = L.region(o.x, o.z); if (this.g.seeds.carry) return l.find((q) => q.id === 'luz') ?? null; return this.data.track === 'none' ? null : l.find((q) => q.id === this.data.track) ?? l.find((q) => q.at && here && L.region(q.at.x, q.at.z) === here) ?? l[0] ?? null; }
  private checkQuests(): void {
    for (const q of this.quests()) {
      if (q.done && this.known.delete(q.id)) this.g.emit('quest', this.g.player.center, { text: q.title, kind: 'done' });
      else if (!q.done && !this.known.has(q.id)) { this.known.add(q.id); this.g.emit('quest', this.g.player.center, { text: q.title, kind: 'new' }); }
    }
  }

  // --- Motor de escenas ---
  play(s: Scene): void { if (this.scene) return; this.scene = s; this.g.player.halt(this.g); this.next(); }
  private next(): void {
    const r = this.scene!.next();
    if (r.done) { this.scene = this.step = null; this.dialog = null; this.partner = null; this.shot = null; this.token = null; this.checkQuests(); this.save(); } else this.step = r.value;
  }
  update(dt: number, f: InputFrame): void {
    this.data.time += dt;
    if (this.wolfHere) this.wolfT += dt; if (this.sunnyHere) { this.sunnyT += dt; if (!this.scene && this.g.enemies.some((e) => e.type === 'sunny' && !e.dead)) this.sunnyHere = false; } if (this.scene) { if (this.step!(dt, f)) this.next(); this.stage.update(dt, this.g, this); return; } this.stage.update(dt, this.g, this);
    if (this.due && this.dueT > 0) { this.dueT -= dt; if (this.dueT <= 0 && !this.g.inDanger() && !this.g.player.dead && this.g.player.onGround) { const t = this.due; this.due = ''; this.play(this.stare(t)); return; } if (this.dueT <= 0) this.dueT = 0.5; } else this.dueT = 6;
    this.updateNear(); this.pick(); this.wake2(); this.crossing(dt);
    this.fogT -= dt; if (this.fogT <= 0) { this.fogT = 0.5; this.reveal(this.g.player.pos, 24); }
  }
  private landNow = ''; private warnT = 0; private warnIn = 0;
  /** Al pisar una tierra protegida sin su amuleto, se nota (un poco después del nombre del sitio, para no pisarlo). */
  private crossing(dt: number): void {
    this.warnT -= dt; const p = this.g.player, r = this.g.level.region(p.pos.x, p.pos.z); if (!r || p.dead) return; const b = LAND_AMULETS[r.id as Land], bare = !!b && !this.has(b.flag);
    if (r.id !== this.landNow) { this.landNow = r.id; this.warnIn = bare && this.warnT <= 0 ? 3.6 : 0; } if (this.warnIn <= 0 || (this.warnIn -= dt) > 0 || !bare) return;
    this.warnT = 60; this.g.emit('omen', p.center); this.say('banner', `El Ojo os ve|${r.name}: sin el ${b!.name}, aquí todo aguanta y pega mucho más`); this.tip('mirada');
  }
  private line(who: string, text: string, voice = 'villager', npc: string | null = null): Step {
    let start = true;
    return (dt, f) => {
      if (start) { start = false; this.dialog = { who, text, voice, npc, shown: 0, sel: 0 }; this.g.emit('talk', this.g.player.center); return false; }
      const d = this.dialog!; d.shown += dt * TEXT_SPEED;
      if (!(f.pressed.jump || f.pressed.attack || f.pressed.item)) return false;
      if (d.shown < text.length) { d.shown = text.length; return false; }
      this.g.emit('next', this.g.player.center); return true;
    };
  }
  private ask(who: string, text: string, options: string[], voice: string, npc: string | null): Step {
    let start = true;
    return (dt, f) => {
      if (start) { start = false; this.dialog = { who, text, voice, npc, shown: 0, options, sel: 0 }; return false; }
      const d = this.dialog!; d.shown += dt * TEXT_SPEED;
      const mv = (f.pressed.right || f.pressed.down ? 1 : 0) - (f.pressed.left || f.pressed.up ? 1 : 0); if (mv) d.sel = (d.sel + mv + options.length) % options.length;
      if (!(f.pressed.jump || f.pressed.attack || f.pressed.item)) return false;
      if (d.shown < text.length) { d.shown = text.length; return false; }
      this.choice = d.sel; return true;
    };
  }
  private wait(s: number): Step { let t = 0; return (dt) => { this.dialog = null; return (t += dt) >= s; }; }
  private hero = (text: string) => this.line('Espadachín', text, 'swordsman', 'heroe');
  private mage = (text: string) => this.line('Maga', text, 'mage', 'maga');
  private smith = (text: string) => this.line('Artificiero', text, 'artificer', 'artificiero');
  private alch = (text: string) => this.line('Alquimista', text, 'alchemist', 'alquimista');
  private narr = (text: string) => this.line('', text, 'narrator');

  // --- Escenas ---
  begin(): void { if (!this.has('intro')) this.play(this.introScene()); }
  private *introScene(): Scene {
    this.intro = { i: 0, t: 0, s: 0 };
    yield (dt, f) => {
      const it = this.intro!; it.t += dt; it.s += dt;
      if (f.pressed.pause || f.pressed.menu) { this.intro = null; return true; }
      if ((f.pressed.jump || f.pressed.attack || f.pressed.item) && it.t > 0.4) {
        if (it.t * TEXT_SPEED < INTRO[it.i][0].length) it.t = 99;
        else if (++it.i >= INTRO.length) { this.intro = null; return true; } else { it.t = it.s = 0; this.g.emit('next', this.g.player.center); }
      }
      return false;
    };
    this.flag('intro');
    yield this.wait(0.5);
    yield this.hero('Hoy me marcho. El Ojo lleva demasiado tiempo abierto y alguien tiene que hacer algo.');
    yield this.hero('Los demás me esperan en la taberna. No pienso irme sin despedirme… ni sin ellos.');
    this.tip('hablar');
  }
  private *friends(): Scene {
    yield this.mage('Llegas tarde. Pensábamos que te habías echado atrás.');
    yield this.smith('Cadena engrasada y bombas de sobra. ¿Por dónde empezamos?');
    yield this.hero('Por donde más se necesite. Llegan malas noticias del bosque, del valle y del volcán.');
    yield this.mage('La peor es la del bosque. El agua se ha callado. Bajo él hay raíces de luz que llevaban siglos encendidas, y el Ojo las ha apagado.');
    yield this.mage('Son tres. Si despiertan, la Gran sala volverá a abrirse. Dentro duerme algo que el Ojo no debería encontrar antes que nosotros.');
    yield this.smith('Ve tú delante. Nosotros cerramos aquí lo que queda: víveres, mapas y un par de despedidas.');
    yield this.mage('Busca los cristales azules del camino y despiértalos: a su lado no se acerca nada malo. La puerta de la taberna te llevará a cualquiera.');
    this.flag('friends'); this.tip('mapa');
  }
  private *friendsHint(): Scene {
    if (this.has('friends2') && !this.has('equipo')) { yield this.mage('Ya está todo listo. Nos vamos contigo.'); yield* this.join(); return; }
    if (this.has('friends2')) { yield this.mage('Ya casi está todo listo. Aprovecha para despedirte de quien haga falta.'); yield this.smith('Y si te sobra tiempo, el bosque aún esconde cosas. Yo no dejaría un cofre cerrado a mi espalda.'); return; }
    const c = this.g.props.of('crystal').filter((k) => !k.on).map((k) => CRYSTALS[k.def.id]);
    if (this.has('sala')) { yield this.mage('Las tres raíces arden. He sentido abrirse la Gran sala desde aquí. Baja con cuidado.'); return; }
    yield this.mage(c.length === 3 ? 'Busca tres raíces de luz: el hueco del Montículo, las copas del Gran Árbol y el interior del tronco caído.' : `Te falta poco. Busca en ${c.join(' y en ')}.`);
    yield this.smith('Un buen golpe las despierta. Como a mí por las mañanas.');
  }
  private *friendsReturn(): Scene {
    yield this.mage('El agua ha vuelto a hablar. La hemos oído desde aquí. ¿Qué había en la Gran sala?');
    yield this.hero('Esto. Estaba enjaulado entre las raíces, como si el bosque lo protegiera.');
    yield this.mage('El amuleto de agua… Entonces los cuentos eran ciertos. El bosque es «el que recuerda», y te ha elegido a ti para que no se olvide.');
    yield this.smith('Muy bonito. ¿Y pega fuerte?');
    yield this.hero('Pega fuerte.');
    yield this.smith('Entonces nos vamos contigo. Valle, volcán, lo que venga.');
    this.flag('friends2'); this.data.coins += 60;
    yield* this.stare('Sobre el bosque, el cielo se rasga. Por primera vez, el Ojo mira hacia aquí.');
    yield* this.join();
  }
  /** Presagio: la cámara sube al cielo y la Calamidad devuelve la mirada. */
  private *stare(text: string): Scene {
    const g = this.g, p = g.player.pos, y = Math.max(p.y, g.level.height(p.x, p.z)) + 17; this.partner = null; g.emit('omen', g.player.center);
    this.shot = { pos: { x: p.x - EYE[0] * 6, y, z: p.z - EYE[2] * 6 }, look: { x: p.x + EYE[0] * 90, y: y + 24, z: p.z + EYE[2] * 90 }, cut: true };
    yield this.wait(2); yield this.narr(text); yield this.wait(0.7); this.shot = null;
  }
  /** Presagio pendiente: espera a que no haya peligro ni otra escena. */
  private due = ''; private dueT = 6;
  /** Cuánto se ha fijado en vosotros la Calamidad, de 0 a 1. */
  get gaze(): number { return Math.min(1, (this.has('friends2') ? 0.25 : 0) + ['fase3', 'claro_fin'].filter(this.has).length * 0.1 + ['valle_fin', 'pantano_fin', 'slimes_fin', 'espinoso_fin', 'fragua_fin', 'paramo_fin', 'puerto_fin'].filter(this.has).length * 0.11); }
  /** Parte de las criaturas que la mirada ha alcanzado ya. */
  get dread(): number { return Math.min(C.possessed.max, this.count('arena:') * C.possessed.perArena); }
  /** La Maga y el Artificiero se unen: a partir de aquí, relevo. */
  private *join(): Scene {
    yield this.smith('Bueno, jefe. Tú dirás quién va delante.');
    this.flag('equipo'); const p = this.g.player; p.team = this.roster.slice(0, 3); this.g.emit('swap', p.center, { kind: 'equipo' });
    this.say('banner', 'Equipo completo|La Maga y el Artificiero se unen a la expedición'); yield this.wait(0.8);
    yield this.mage('En la aldea hay gente que necesita ayuda. El Panadero mira al molino como si fuera un enfermo, y la Guardia no pega ojo por la cantera.');
    this.tip('relevo');
  }
  private *alchemist(): Scene {
    const n = this.ing(INGREDIENTS);
    if (this.has('alch_done')) { if (this.ing(VALLEY_INGREDIENTS) >= 2) { yield* this.alchemistJoins(); return; } yield this.alch(this.has('gate:valle') ? 'Mandrágora y musgo. La raíz crece donde se entierra a la gente; el musgo, donde ya no corre el agua. Las catacumbas del cementerio y el acueducto, para entendernos.' : 'El caldero ya huele a esperanza. O a azufre. Me faltan la raíz de mandrágora y el musgo del acueducto: el valle, cuando abran el paso.'); return; }
    if (!this.has('q_alquimista')) {
      yield this.alch('Viajero. Bien. Estoy a un caldero de un remedio contra la mirada del Ojo… o de algo parecido.');
      yield this.alch('Me faltan cinco ingredientes. Dos crecen en el valle, así que tendrán que esperar. Los otros tres están en el bosque: seta luminosa, flor de hada y baya dorada.');
      yield this.ask('Alquimista', 'La seta, en un hueco húmedo; la flor, muy arriba; la baya, muy abajo. ¿Me los traerás?', ['Cuenta con ello', 'Ahora no'], 'alchemist', 'alquimista');
      if (this.choice === 1) { yield this.alch('Lo entiendo. El caldero no se va a ningún sitio.'); return; }
      this.flag('q_alquimista'); yield this.alch('Entonces no pises nada que brille. Salvo que brille en dorado.');
      if (this.ing(INGREDIENTS) < 3) return;
    } else if (n < 3) { yield this.alch(`Llevas ${n} de 3. Te faltan: ${Object.entries(INGREDIENTS).filter(([k]) => !this.has('ing_' + k)).map(([, v]) => `${v.name.toLowerCase()} (${v.where})`).join(', ')}.`); return; }
    yield this.alch('Seta, flor y baya. Déjame… una pizca de esto… y…');
    this.g.emit('explosion', { ...this.g.level.npcs.find((k) => k.id === 'alquimista')!, y: this.g.player.pos.y + 1 }, { r: 2, kind: 'verde' }); yield this.wait(0.8);
    yield this.alch('Funciona. A medias, como todo lo bueno. Toma: con esto tu cuerpo aguantará mejor la mirada.');
    this.flag('alch_done'); this.data.shards = Math.min(C.shop.shardMax, this.data.shards + 2); this.data.coins += 50; this.apply(); this.g.player.hp = this.g.player.maxHp; this.g.player.potions = C.potion.max;
    this.say('banner', `Vida máxima +${2 * C.shop.shardHp}|Pociones llenas y 50 monedas de plata`);
  }
  /** Con los cinco ingredientes, el Alquimista deja el caldero y se une. */
  private *alchemistJoins(): Scene {
    yield this.alch('Raíz… y musgo. No esperaba volver a olerlos juntos. Apartaos un poco.');
    this.g.emit('explosion', { ...this.g.level.npcs.find((k) => k.id === 'alquimista')!, y: this.g.player.pos.y + 1 }, { r: 2, kind: 'verde' }); yield this.wait(0.9);
    yield this.alch('Ya está. No cierra la mirada del Ojo, pero quien lo beba no se perderá en ella. Lo repartiré por la aldea esta noche.');
    yield this.hero('¿Y tú?');
    yield this.alch('Yo tuve un taller en Valdecuervo. Salí a comprar azogue y, cuando volví, no quedaba nadie a quien contárselo.');
    yield this.alch('Una promesa es una promesa. Viajaré con vosotros. Mis frascos deshacen el óxido, y sé una forma de cruzar ciertas puertas que no están hechas para los vivos.');
    this.flag('alq_une'); this.g.emit('swap', this.g.player.center, { kind: 'alquimista' }); this.say('banner', 'El Alquimista se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8);
    this.tip('equipo'); this.finishValley();
  }
  private elvira = (text: string) => this.line('Elvira, la campanera', text, 'villager', 'elvira');
  /** Amuleto que se está enseñando: lo dibuja la vista, flotando ante quien lo recibe. */ token: { land: Land; at: V3; t: number } | null = null;
  /** Alguien de una tierra protegida te da su amuleto: se ve de cerca y se queda en el cinturón. */
  private *hang(land: Land): Scene {
    const A = LAND_AMULETS[land]!, g = this.g, p = g.player, a = p.yaw + 0.7, s = Math.sin(a), c = Math.cos(a), y = p.pos.y + 1.02; this.partner = null; const spot = (f: number, r: number, up: number): V3 => ({ x: p.pos.x + s * f + c * r, y: y + up, z: p.pos.z + c * f - s * r }), at = spot(0.6, 0.36, 0);
    this.shot = { pos: spot(2.05, 0.12, 0.42), look: spot(0, 0.14, 0.4), cut: true }; this.token = { land, at, t: g.time }; g.temper(); g.emit('pickup', at, { kind: 'amulet' }); yield this.wait(0.7);
    this.say('banner', `${A.name}|${A.thing}`); yield this.wait(2.6); this.token = null; this.shot = null; this.tip('amuleto_tierra'); this.save();
  }
  /** Un vecino de una tierra a la que aún no te han invitado. */
  private *stranger(n: NpcDef, land: string): Scene { for (const t of STRANGERS[land as Land] ?? ['…']) yield this.line(n.name, t, n.voice, n.id); }
  /** La Guardia levanta el rastrillo. */
  /** Tierra que la escena va a enseñar de lejos: el dibujo la va preparando mientras se habla. */ ahead: Land | null = null;
  private *guard(n: NpcDef): Scene {
    this.ahead = 'valle';
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), G = this.g.props.get('portcullis', 'valle')!;
    yield say('Así que sois vosotros los del bosque. Dicen que habéis devuelto el agua. Y que vais juntos.');
    yield say('Tengo orden de no dejar pasar a nadie. La firmó un capitán que cruzó ese paso hace un mes y no ha vuelto.');
    yield this.smith('Entonces es una orden sin capitán.');
    yield say('Al otro lado está Valdecuervo. O lo que quede. Y encima, el Ojo, mirando sin pestañear. Lo que mira se vuelve el doble de malo.'); yield say('Llevad este amuleto: una pluma de cuervo. A los cuervos no los ve nadie. Con ella encima, a vosotros tampoco. Si encontráis a alguien, decidle que el paso está abierto.');
    this.partner = null; const p = G.pos; this.shot = { pos: { x: p.x - 13, y: p.y + 4.5, z: p.z + 6 }, look: { x: p.x, y: p.y + 4, z: p.z }, cut: true }; yield this.wait(0.7);
    this.g.props.open(G, this.g); this.flag('gate:valle'); this.g.emit('door', p, { kind: 'raices' }); yield this.wait(2.6); this.shot = null;
    yield* this.hang('valle'); this.say('banner', 'El paso del valle está abierto|Al norte espera el Valle del castillo'); if (!this.has('q_cantera')) this.flag('q_cantera');
  }
  private *poster(name: string, text: string, n: number, all: number): Scene { this.partner = null; yield this.narr(`${name}. ${text}`); this.say('toast', n >= all ? 'El cartel está completo: llévaselo a la taquillera' : `Trozos del cartel: ${n}/${all}`); this.checkQuests(); this.save(); }
  private *bellringer(): Scene {
    const h = this.has;
    if (h('relojero_une')) { yield this.elvira('El Conde ha bajado a verme. Venía a pie, de día, y saludaba a las gallinas. Me ha pedido perdón por el silencio.'); yield this.elvira('Le he dicho que no era él. Me ha contestado que ya, pero que alguien tenía que decirlo.'); return; }
    if (h('campana_puesta')) { yield this.elvira(h('gate:cripta') ? 'Anoche no oí voces en el cementerio. Solo el viento. Había olvidado cómo suena solo.' : 'Toca tres veces al anochecer. Una por los que se fueron, otra por los que se quedaron y otra por si alguien la oye y quiere volver.'); return; }
    if (h('campana')) {
      yield this.elvira('Esa sombra que cargáis… No. No me digáis que es ella.');
      yield this.smith('Pesa como un buey. ¿Dónde la ponemos?');
      yield this.elvira('Donde siempre ha estado. Yo tiraré de la cuerda. Llevo dos inviernos sin hacerlo y aún me duelen las manos por la costumbre.');
      const b = this.g.props.get('townbell', 'valdecuervo')!, p = b.pos; this.partner = null; yield this.wait(0.5); this.shot = { pos: { x: p.x + 15, y: p.y - 5, z: p.z + 17 }, look: { x: p.x, y: p.y - 1, z: p.z }, cut: true };
      this.flag('campana_puesta'); b.since = 0; for (let i = 0; i < 3; i++) { this.g.emit('toll', p, { r: 26, a: i }); yield this.wait(1.9); }
      for (const e of this.g.enemies) if (e.spawn.unless === 'campana_puesta' && !e.dead) { e.dead = e.lost = true; this.g.emit('fizzle', e.center, { color: '#bfe4ff' }); }
      this.shot = null; this.partner = this.g.level.npcs.find((n) => n.id === 'elvira')!;
      yield this.elvira('¿Lo oís? No hay ecos. Se han callado para escucharla.');
      yield this.elvira('Tomad. Era para arreglar el campanario. Ya no hace falta: está entero desde hace un momento.');
      this.data.coins += 120; this.data.shards = Math.min(C.shop.shardMax, this.data.shards + 1); this.apply(); this.g.player.hp = this.g.player.maxHp; this.say('banner', `Valdecuervo respira|120 monedas y vida máxima +${C.shop.shardHp}`); this.finishValley(); return;
    }
    if (h('q_campana')) { yield this.elvira(h('arena:cuartel') ? 'He oído caer algo muy grande al otro lado del barranco. Decidme que era el Caudillo.' : 'La fortaleza está cruzando el barranco. El puente cayó, pero hay una bajada al este y otra subida enfrente. O volad, si sabéis.'); return; }
    yield this.elvira('Quietos ahí. Si sois ánimas, os advierto que ya no me queda nada que podáis llevaros.');
    yield this.hero('Venimos de Brisaclara. El paso está abierto.');
    yield this.elvira('De Brisaclara… Entonces sois lo primero vivo que cruza ese camino en dos inviernos.');
    yield this.elvira('Soy Elvira, la campanera. Aquí la campana se tocaba al caer el sol, para que los del cementerio supieran que era hora de dormir. Los orcos la bajaron para fundirla.');
    yield this.elvira('Desde entonces no duerme nadie. Ni ellos, ni yo. Los vecinos aguantaron una semana.');
    yield this.ask('Elvira, la campanera', 'Está en la fortaleza, al otro lado del barranco. No la han fundido: al Caudillo le gusta golpearla. ¿Me la traeríais?', ['La traeremos', 'Ahora no'], 'villager', 'elvira');
    if (this.choice === 1) { yield this.elvira('Lo entiendo. Yo tampoco iría.'); return; }
    this.flag('q_campana'); yield this.elvira('Bajad al barranco por el camino del este. Y si el suelo tiembla, saltad.');
  }
  private *takeBell(o: Prop): Scene {
    o.set(true); this.flag('campana'); this.g.emit('relic', { ...o.pos, y: o.pos.y + 1.4 }); yield this.wait(1); this.say('banner', 'La campana de Valdecuervo|Tiene marcas de hacha, pero el bronce aguanta');
    yield this.hero('Está fría. Y vibra, como si alguien acabara de tocarla.'); this.flag('q_campana');
  }
  /** El bioma queda cerrado cuando hay campana, compañero y paz en la cripta. */
  private finishValley(): void {
    if (!(this.has('campana_puesta') && this.has('alq_une') && this.has('gate:cripta')) || !this.flag('valle_fin')) return;
    this.say('banner', 'Valle del castillo: en paz|En lo alto, las luces del castillo siguen encendidas. Alguien os ha visto.'); this.due = 'Durante un instante, las ruedas se detienen. El Ojo ha contado cuántos sois.'; this.save();
  }
  // --- El castillo del vampiro ---
  private conde_ = (text: string) => this.line('El Conde', text, 'count', 'conde');
  private clk = (text: string) => this.line('Relojero', text, 'clockmaker', 'relojero');
  /** Relojes ya en hora. */ get clocks(): number { return this.count('reloj:'); }
  /** La campana del pueblo suena abajo y el reloj de dentro pierde el compás. */
  private *keepGates(o: Prop): Scene {
    const g = this.g, p = g.player, d = o.pos; p.halt(g); yield this.narr('Las puertas no tienen cerradura. Dentro suena un reloj, muy despacio: siempre el mismo tic, sin su tac.'); this.shot = { pos: { x: d.x - 9, y: d.y + 3, z: d.z - 17 }, look: { x: d.x, y: d.y + 9, z: d.z }, cut: true }; yield this.wait(0.5); for (let i = 0; i < 3; i++) { g.emit('toll', { x: d.x, y: d.y + 40, z: d.z }, { r: 14, a: i, kind: 'lejos' }); yield this.wait(1.1); }
    this.shot = null; yield this.mage('¿Oís eso? Es la campana de Elvira. Llega hasta aquí arriba.'); yield this.smith('El de dentro también la oye. Se ha callado para escucharla… y ha perdido el compás.'); this.shot = { pos: { x: d.x + 7, y: d.y + 3.4, z: d.z - 13 }, look: { x: d.x, y: d.y + 3, z: d.z }, cut: true }; yield this.wait(0.4); g.props.open(o, g); this.flag('gate:castillo'); g.emit('door', d, { kind: 'raices' }); g.emit('quake', d, { r: 3 }); yield this.wait(2.4); this.shot = null;
    yield this.hero('Nos deja pasar.'); yield this.mage('O se le ha escapado.'); this.say('banner', 'Castillo del vampiro|El Conde pidió silencio. Hace mucho que nadie sabe nada de él');
  }
  private *foyer(): Scene {
    const g = this.g; g.player.halt(g); yield this.wait(0.3); const a = fromKeep(-5, 5.4, 18.4), b = fromKeep(1.6, 2.2, 11); this.shot = { pos: a, look: b, cut: true }; yield this.wait(0.8); yield this.narr('Dentro no se mueve nada. Ni el polvo: cuelga en el aire, quieto, como si esperara permiso.'); this.shot = null;
    yield this.smith('Esa vela está encendida y la llama no tiembla. La he soplado. Nada.'); yield this.mage('No es un hechizo de sueño. Es un segundo. Uno solo, y muy largo.'); yield this.hero('Todos los relojes marcan las cinco.'); yield this.smith('Entonces a alguien se le olvidó darles cuerda. Dejadme a mí.'); this.tip('relojes');
  }
  /** Dar cuerda a un reloj: su ala vuelve a tener tiempo. */
  private wind(o: Prop): void {
    const d = o.def, g = this.g; if (d.needs && !this.has(d.needs)) { g.emit('denied', { ...o.pos, y: o.pos.y + 2 }, { text: d.id === 'trono' ? 'El Conde no te deja acercarte' : 'Primero, los que lo guardan' }); return; } this.play(d.id === 'trono' ? this.lastClock(o) : this.setClock(o));
  }
  private *setClock(o: Prop): Scene {
    const g = this.g, p = g.player, d = o.def, near = (x: number, y: number, z: number) => fromKeep(x, y, z), q = toKeep(o.pos); p.halt(g); p.yaw = yawOf(o.pos.x - p.pos.x, o.pos.z - p.pos.z); g.emit('tick', { ...o.pos, y: o.pos.y + 2 }, { kind: 'cuerda' }); yield this.wait(0.5); o.set(true); yield this.wait(1.5); this.flag('reloj:' + d.id); const n = this.clocks; g.emit('toll', { ...o.pos, y: o.pos.y + 3 }, { r: 9, a: n }); g.emit('text', { ...o.pos, y: o.pos.y + 3.6 }, { text: `¡Tic, tac! ${n}/${CLOCKS.length}`, color: '#ffe9a8' }); void q;
    const gate = (id: string) => { const k = g.props.get('keepdoor', id); if (k && !k.on) { g.props.open(k, g); this.flag('gate:' + id); g.emit('door', k.pos, { kind: 'raices' }); } };
    if (d.id === 'vestibulo') { this.shot = { pos: near(-6, 3.4, 18.6), look: near(0, 3.4, 10), cut: true }; yield this.wait(0.5); gate('salon'); yield this.wait(1.9); this.shot = null; yield this.smith('Tic, tac. ¿Lo oís? El polvo ha caído de golpe. Y la reja se ha acordado de subir.'); yield this.mage('Cada reloj sujeta su ala. Ponlos todos en hora y el castillo volverá a tener tardes.'); }
    else if (d.id === 'salon') { this.shot = { pos: near(10, 9.8, 7.6), look: near(-1, 3.6, -5), cut: true }; yield this.wait(0.6); g.emit('quake', near(0, 2, -3), { r: 4 }); yield this.wait(2); this.shot = { pos: near(4, 2.6, 2.5), look: near(12.4, 2.4, -4), cut: true }; yield this.wait(0.3); gate('torre'); yield this.wait(1.5); this.shot = null; yield this.hero('La escalera ha vuelto a su sitio. Como si nunca se hubiera caído.'); }
    else yield this.wait(0.8);
    const left = CLOCKS.length - 1 - n; if (left > 0) this.say('banner', `${d.name}, en hora|${left === 1 ? 'Queda uno' : `Quedan ${left}`} para abrir el salón del trono`); else { this.shot = { pos: near(-5, 16.4, 18.4), look: near(0, 16, 10), cut: true }; yield this.wait(0.7); gate('trono'); g.emit('quake', near(0, LV.noble, 10), { r: 3 }); yield this.wait(2.2); this.shot = null; this.say('banner', 'El salón del trono está abierto|Las seis esferas brillan. Detrás de la puerta, algo se pone en pie'); }
  }
  /** No se vence al Conde: se le suelta. La pupila se raja y de la armadura cae él. */
  private *condeFalls(): Scene {
    const g = this.g, p = g.player, near = (x: number, y: number, z: number) => fromKeep(x, y, z), n = g.level.npcs.find((k) => k.id === 'conde')!, c = { x: n.x, y: n.y + 1, z: n.z }; p.halt(g); g.projectiles = []; this.condeDown = true; yield this.wait(0.8);
    p.toss({ x: 0, y: 0, z: 0 }); p.pos = near(-2, LV.noble + 0.05, -5.6); p.yaw = yawOf(n.x - p.pos.x, n.z - p.pos.z); this.shot = { pos: near(-0.2, LV.noble + 2.3, -4.6), look: near(-3, LV.noble + 0.8, -8.6), cut: true }; g.emit('fizzle', { ...c, y: c.y + 1.2 }, { kind: 'velo', color: '#ff5ac8' }); g.emit('fizzle', c, { color: '#2a1030' }); g.emit('clank', c); yield this.wait(1.1);
    yield this.narr('La pupila que flotaba sobre el yelmo se raja como un cristal. La armadura se abre, se deshace en óxido y de dentro cae un hombre mucho más pequeño que ella.'); this.shot = null; g.snapCamera = true; this.partner = n;
    yield this.conde_('Se ha… callado. Ahí dentro. Por fin se ha callado.'); yield this.hero('¿Quién?'); yield this.conde_('Lo que hay detrás del Ojo. Una noche miré al cielo y me devolvió la mirada. Desde entonces lo he visto todo por la rendija de un yelmo: mi mano, mi espada… y nunca era yo.'); yield this.mage('La Calamidad. No pudo parar el castillo entero, así que empezó por su dueño.');
    this.condeDown = false; yield this.conde_('Cerré las puertas para que no saliera de aquí. Pedí silencio al valle para que no lo oyera respirar. Fue lo último que hice yo.'); yield this.smith('Lo último no. Cada vez que se le paraba la cuerda, era usted quien nos pedía que pegáramos más fuerte.'); yield this.conde_('Y qué bien obedecéis. Gracias. De verdad.');
    yield this.conde_('Queda un reloj, detrás del trono. Dentro hay un amigo al que le dije que volvía en un segundo.'); this.partner = null; this.say('banner', 'El Conde es libre|La Calamidad ya no mira por sus ojos. Queda un reloj detrás del trono'); this.save();
  }
  private *lastClock(o: Prop): Scene {
    const g = this.g, p = g.player, near = (x: number, y: number, z: number) => fromKeep(x, y, z); p.halt(g); this.partner = null; p.yaw = yawOf(o.pos.x - p.pos.x, o.pos.z - p.pos.z); g.emit('tick', { ...o.pos, y: o.pos.y + 2 }, { kind: 'cuerda' }); yield this.wait(0.5); o.set(true); yield this.wait(1.4); this.flag('reloj:trono'); this.shot = { pos: near(5, 17.4, -3), look: near(0, 17.6, -13), cut: true }; for (let i = 0; i < 5; i++) { g.emit('toll', near(0, 19, -12), { r: 8, a: i }); yield this.wait(0.7); }
    p.toss({ x: 0, y: 0, z: 0 }); p.pos = near(-0.6, LV.noble + 0.05, -6.6); p.yaw = 0; this.clockHere = true; const n = g.level.npcs.find((k) => k.id === 'relojero')!; g.emit('timebubble', { x: n.x, y: n.y + 1, z: n.z }, { r: 3, kind: 'entrada' }); g.emit('tick', { x: n.x, y: n.y + 1.2, z: n.z }, { kind: 'eco', r: 1.6 }); p.yaw = yawOf(n.x - p.pos.x, n.z - p.pos.z); yield this.wait(1); this.shot = null; g.snapCamera = true;
    yield this.clk('Las cinco en punto… y un segundo. ¿Quién ha puesto en hora mis relojes?'); yield this.clk('Llevo atrapado en el mismo segundo desde que el Ojo miró este castillo. Tic… y nunca tac. ¿Y el Conde? Me dijo: «Vuelvo en un segundo».'); yield this.conde_('He tardado un poco.'); yield this.clk('Señor. Llega usted un segundo tarde.'); yield this.conde_('Descuéntamelo del sueldo.'); yield this.clk('El sueldo me lo paga usted a mí, señor.'); yield this.conde_('Entonces te debo muchísimo.');
    yield this.smith('¿Has construido tú todo esto? Los engranajes de la torre, las arañas que suben solas…'); yield this.clk('Cada diente. Y vosotros habéis dado cuerda al revés a dos de ellos, pero no diré a cuáles.'); yield this.conde_('Ve con ellos. Yo tengo unas ventanas que abrir y un valle al que pedir perdón.');
    yield this.clk('Al Ojo se le puede mirar si se tiene un segundo de ventaja. Yo tengo unos cuantos ahorrados. Os acompaño: a él ya le ha robado bastante.');
    this.clockHere = false; this.flag('relojero_une'); this.data.coins += 80; g.emit('coin', p.center, { a: 80 }); g.emit('swap', p.center, { kind: 'relojero' }); this.say('banner', 'El Relojero se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('relojero'); this.due = 'Al Ojo le falta un segundo. Lo busca por todo el valle, y ya no está donde lo dejó.';
  }
  /** Lo que pasa dentro del castillo sin que nadie lo pida. */
  private wakeKeep(): void {
    const g = this.g, p = g.player; if (!this.has('gate:castillo') || p.dead || dist2(p.pos, KEEP) > 60) return; const w = wingAt(p.pos); if (w === 'vestibulo' && p.onGround && toKeep(p.pos).z < 18 && !this.has('castillo_visto') && !g.inDanger()) { this.flag('castillo_visto'); this.play(this.foyer()); return; }
    if (this.has('gate:trono') && !this.has('arena:conde') && !this.has('conde_listo') && !g.arenas.active && dist2(p.pos, fromKeep(THRONE.x, 0, THRONE.z)) > THRONE.r - 0.6) this.flag('conde_listo');
  }
  // --- El Gran Teatro de Marionetas ---
  /** La primera vez que el Titiritero se alimenta de un capullo. */
  fed(): void { if (this.has('titi_come') || this.scene) return; this.flag('titi_come'); this.play((function* (S: Story): Scene { S.partner = null; yield S.wait(0.7); yield S.mage('¿Eso es… comer?'); yield S.titi('Es la parte del pacto que no se cuenta en el teatro.'); })(this)); }
  /** Y la primera araña que ata: una línea suelta. */
  weaver(type: string): void { if (type !== 'spider' && type !== 'spiderling' || this.has('titi_primas')) return; this.flag('titi_primas'); const c = this.g.player.center; this.g.emit('text', { ...c, y: c.y + 1.4 }, { text: 'Primas lejanas. Muy lejanas.', color: '#ffb3dc' }); }
  private titi = (text: string) => this.line('Titiritero', text, 'puppeteer', 'titiritero');
  /** La misma voz, por el tubo de latón del apuntador. */ private tube = (text: string) => this.line('Voz del tubo', text, 'puppeteer');
  private open2(id: string, sound = true): void { const o = this.g.props.get('stagedoor', id); if (!o || o.on) return; for (const q of this.g.props.of('stagedoor')) if (q === o || q.def.group === id) this.g.props.open(q, this.g); this.flag('gate:' + id); if (sound) this.g.emit('door', o.pos, { kind: 'raices' }); }
  /** El Conde tenía palco. */
  private *invite(n: NpcDef): Scene {
    this.ahead = 'teatro';
    const g = this.g; yield this.conde_('¿Os gusta el teatro? Yo tenía palco. Al norte, pasadas las montañas. Un carruaje, veinte minutos, y ni una vez llegué a tiempo al primer acto.'); yield this.mage('¿Y qué ponían?'); yield this.conde_('«El niño que miró arriba». La última vez no llegó a terminar. Me fui en el descanso, porque ya no me gustaba cómo miraba el protagonista.');
    yield this.conde_('El hombre que la escribió es amigo mío. Desde aquella noche no ha contestado a mis cartas. Y por las noches, con el viento del norte, todavía se oye la música.'); yield this.hero('Entonces la función sigue.'); yield this.conde_('Desde hace cien años. Tomad mi abono, y este amuleto: el sello de mi palco. El Ojo no mira a quien ya tiene sitio. La verja de los carruajes está junto a la entrada, al norte. Decidle… que esta vez me quedo hasta el final.');
    this.flag('abono'); this.flag('conde_charla'); g.emit('pickup', g.player.center, { kind: 'page' }); this.open2('cochera'); yield this.wait(0.8); yield* this.hang('teatro'); this.say('banner', 'Abono del palco|La verja del norte, junto a las puertas del castillo, está abierta'); this.checkQuests(); this.save(); void n;
  }
  private *ticket(n: NpcDef): Scene {
    const g = this.g, say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, bits = this.count('cartel:'), all = Object.keys(POSTER).length;
    if (!h('entrada')) {
      yield say('¡Buenas tardes, buenas noches, buenos días! Bienvenidos a la última función. Quedan… todas las entradas.'); yield this.smith('Es una marioneta.'); yield say('Soy la taquillera. Lo de marioneta es por las tardes. ¿Cuántos van a ser?');
      if (h('abono')) { yield this.hero('Tenemos un abono. Es del Conde.'); yield say('¿Del palco? ¡Ay! Le guardo el sitio desde hace treinta y seis mil quinientas noches. La manta está doblada y todo.'); } else yield this.hero('Tres. ¿Ha empezado ya?');
      yield say('Empezó hace cien años. Va por el primer acto. No me dejan entrar a decir que se ha acabado, porque no se ha acabado.'); yield say('Si veis al autor, decidle que Pizpireta sigue vendiendo entradas. Hoy, tres. ¡Es el mejor día del siglo!'); this.flag('entrada'); g.emit('pickup', g.player.center, { kind: 'page' }); this.open2('teatro'); yield this.wait(0.7); this.say('banner', 'Tres entradas|Las puertas del Gran Teatro están abiertas'); this.flag('q_cartel'); this.checkQuests(); this.save(); return;
    }
    if (bits >= all && !h('cartel_fin')) {
      yield say('¡Mi cartel! ¡Los cinco trozos! Se lo llevó el viento la noche del estreno y no me dejan salir de la garita. Bueno, no me dejo yo.'); yield this.mage('Falta el nombre del protagonista. Está arrancado.'); yield say('Eso no lo arrancó el viento. Se lo arrancó él. Decía que si no tenía nombre, no podían decirle que ya estaba.');
      this.flag('cartel_fin'); this.data.coins += 80; this.treasure('heart', 'cartel'); yield this.wait(0.5); yield say('Tomad, de la caja fuerte. Es la recaudación de un siglo: nada, y esto que late.'); this.save(); return;
    }
    if (h('titiritero_une')) { yield say('He colgado el cartel de «NO HAY FUNCIÓN». Llevaba cien años en el cajón, envuelto y todo. Es el más bonito que tenemos.'); yield say('El Conde ha venido a ver el teatro vacío. Se ha sentado en su palco, se ha tapado con la manta y ha aplaudido él solo. Yo también, desde aquí.'); return; }
    if (!h('teatro_visto')) { yield say('Adelante, adelante. Apaguen las linternas, no den de comer a los actores y, si alguien les pide que se queden… no se queden.'); return; }
    yield say(bits ? `Lleváis ${bits} ${bits === 1 ? 'trozo' : 'trozos'} de mi cartel. Faltan ${all - bits}. No corre prisa: la función tampoco la tiene.` : 'Si encontráis trozos de papel por la avenida, son míos. Eran un cartel precioso. Cinco trozos.'); yield say('¿Que si no me aburro? Cuento a la gente que entra. Uno, dos, tres. ¡Ya he terminado!');
  }
  /** Primera vez en el patio: se enciende todo y el público se vuelve a mirar. */
  private *overture(): Scene {
    const g = this.g, p = g.player, at = fromTheater, c = at(0, TL.stage + 0.6, -4.4); p.halt(g); this.partner = null; g.projectiles = []; g.setLock(null); for (const e of g.enemies) if (!e.spawn.arena && dist2(e.pos, p.pos) < 40) e.sendHome(g); p.pos = at(0, 0.05, 14.8); p.yaw = STAGEHOUSE.yaw + Math.PI; yield this.narr('Todas las butacas están ocupadas. Nadie tose, nadie habla. Cuando la puerta se cierra detrás de vosotros, cien cabezas de madera se giran a la vez.'); this.shot = { pos: at(-3.4, 8.6, 12.6), look: at(0.6, 4.4, -7), cut: true }; g.emit('scene', c, { kind: 'luces' }); yield this.wait(1.4); this.flag('teatro_visto'); g.emit('scene', at(0, 6, -6), { kind: 'telon' }); yield this.wait(2.6); this.shot = null;
    this.stage.voice = c; yield this.tube('¡Público! ¡Hay público! No, no, no os sentéis. Sobre todo, no os sentéis.'); yield this.hero('¿Quién habla?'); yield this.tube('El autor. Estoy encerrado entre bastidores, al otro lado de este tubo. Mi protagonista me metió aquí la noche del estreno. Dice que la obra no se acaba si nadie escribe el final.'); yield this.smith('¿Su protagonista, el muñeco?');
    yield this.tube('El Ojo lo miró por la claraboya y se puso a andar solo. Al principio me hizo ilusión. Escuchad: la obra tiene tres actos. Si alguien los representa de verdad, hasta el final, tendrá que bajar a escena. Lo pone el libreto, y a él le importa mucho el libreto.'); yield this.mage('¿Y nosotros qué papel tenemos?'); yield this.tube('El de los que sobreviven. Es un papel pequeño, pero muy agradecido. ¡Arriba! ¡Al escenario!'); this.checkQuests(); this.save();
  }
  /** Un acto superado: sube el decorado y se abre otro trozo de teatro. */
  private *actWon(i: number): Scene {
    const g = this.g, A = ACTS[i], at = fromTheater, p = g.player; p.halt(g); this.partner = null; this.stage.voice = at(0, TL.stage + 0.6, -4.4); g.emit('clap', at(0, 3, 6), { a: 1 }); yield this.wait(1.2);
    if (i === 0) { yield this.tube('¡Aplauden! ¿Los oís? Hacía cien años que no aplaudían. Bueno, crujen, pero crujen con cariño.'); yield this.tube('El segundo acto es en el mar, y el mar está recogido. La cuerda que lo baja está arriba, pasados los camerinos. Os abro la puerta de bastidores, por el pasillo del oeste.'); this.shot = { pos: at(-18, 3.2, 11), look: at(-19.3, 2, 2), cut: true }; }
    else if (i === 1) { yield this.tube('Precioso. El naufragio, sobre todo. Muy sentido.'); yield this.tube('Ahora toca la luna, y la luna la guardo en el sótano, que se me oxida. Hay un camino corto. ¿Veis el escotillón, en el centro? Apartaos un poco.'); if (dist2(p.pos, at(0, 0, -17)) < 4.4) p.pos = at(0, TL.stage + 0.05, -10.4); this.shot = { pos: at(5, TL.stage + 5, -9), look: at(0, TL.stage, -17), cut: true }; }
    else { yield this.tube('Tercer acto. No había llegado nunca hasta aquí. Se me han saltado las virutas.'); yield this.tube('Queda la última cuerda. Es la suya. Está en lo más alto, en el peine de los telares. Cuando la soltéis, bajará. No va a estar contento.'); this.shot = { pos: at(-6, TL.box + 4, -19), look: at(-15, TL.box + 1.6, -25), cut: true }; }
    yield this.wait(0.5); this.open2(A.opens); g.emit('quake', this.shot!.look, { r: 2 }); yield this.wait(1.9); this.shot = null; this.say('banner', `${A.name.split(' · ')[0]}, terminado|${A.door} está ${i === 1 ? 'abierto' : 'abierta'}`); this.checkQuests(); this.save();
  }
  /** Soltar una cuerda de la tramoya (o la palanca del tiovivo). */
  private *pull(o: Prop): Scene {
    const g = this.g, p = g.player, at = fromTheater, id = o.def.id; p.halt(g); this.partner = null; p.yaw = yawOf(o.pos.x - p.pos.x, o.pos.z - p.pos.z); g.emit('snap', { ...o.pos, y: o.pos.y + 1.6 }, { kind: 'tensa' }); yield this.wait(0.7); o.set(true); g.emit('trap', o.pos, { kind: 'abre' });
    if (id === 'feria') { this.flag('feria_viva'); yield this.wait(0.8); const c = g.lifts.list.find((l) => l.def.id === 'tiovivo')!.pos; this.shot = { pos: { x: c.x + 13, y: c.y + 6, z: c.z - 12 }, look: { x: c.x, y: c.y + 2.6, z: c.z }, cut: true }; g.emit('scene', c, { kind: 'feria' }); yield this.wait(3); this.shot = null; yield this.mage('Ha empezado a girar. Y la música… va un poco tarde.'); yield this.smith('Engrasado estaría mejor. Pero mira qué caballos.'); this.unlock('camp:w5', 'El tiovivo vuelve a dar vueltas'); this.save(); return; }
    yield this.wait(0.7); this.stage.voice = at(0, TL.stage + 0.6, -4.4);
    if (id === 'mar') { this.flag('tramoya:mar'); this.shot = { pos: at(8, 7.4, 8), look: at(0, TL.stage + 3, -17), cut: true }; yield this.wait(3); this.shot = null; yield this.tube('¡El mar! Cuidado al pisarlo, que es tela. Por los palcos se vuelve antes: está abierta la puertecita de costura.'); this.say('banner', 'El mar está en su sitio|Vuelve al escenario para el segundo acto'); }
    else if (id === 'luna') { this.flag('tramoya:luna'); const h = g.props.get('stagedoor', 'escotillon')!; delete this.data.flags['gate:escotillon']; g.props.shut(h, g); this.open2('utileria', false); this.shot = { pos: at(-8, 7.4, 8), look: at(0, TL.stage + 4, -19), cut: true }; yield this.wait(3); this.shot = null; yield this.tube('La luna, colgada. Un poco torcida, como la de verdad. La puerta de utilería se abre desde dentro: subid por la escalera del oeste.'); this.say('banner', 'La luna está colgada|Vuelve al escenario para el tercer acto'); }
    else { this.flag('tramoya:final'); yield* this.descend(); return; } this.checkQuests(); this.save();
  }
  /** La primera vez que despierta se ve de cerca: los hilos se tensan, levanta la cabeza de golpe y se le encienden los ojos. */
  giantWakes(e: Puppet): void { if (!this.scene && !this.g.player.dead && this.flag('titere_visto')) this.play(this.awaken(e)); }
  private *awaken(e: Puppet): Scene {
    const g = this.g, p = g.player, f = { x: Math.sin(e.yaw), z: Math.cos(e.yaw) }, o = e.pos, near = (k: number, s: number, y: number) => ({ x: o.x + f.x * k + f.z * s, y: o.y + y, z: o.z + f.z * k - f.x * s }); p.halt(g); g.setLock(null); this.partner = null; p.yaw = yawOf(o.x - p.pos.x, o.z - p.pos.z); if (dist2(p.pos, o) < 4.4) p.pos = { ...near(4.8, 0, 0.05) };
    this.shot = { pos: near(5.8, 1.7, 1.1), look: near(1.2, 0, 2.9), cut: true }; yield (dt) => { this.dialog = null; e.stir(dt, g); return e.rise >= 0.7 || e.state !== 'wake'; }; this.shot = { pos: near(5.3, 0.5, 3.1), look: near(1.6, 0, 4.7), cut: true }; yield (dt) => { e.stir(dt, g); return e.rise >= 0.86 || e.state !== 'wake'; };
    this.shot = { pos: near(9.4, -1.8, 1.1), look: near(0, 0, 4), cut: true }; yield (dt) => { e.stir(dt, g); return e.state !== 'wake'; }; yield (dt) => { e.stir(dt, g); return e.mouth <= 0.4; }; this.shot = null; g.snapCamera = true; this.save();
  }
  /** Se corta la última cuerda: el Títere Gigante baja a escena. */
  private *descend(): Scene {
    const g = this.g, p = g.player, at = fromTheater; g.emit('snap', at(-12, TL.comb + 2, -15.4)); this.shot = { pos: at(9, TL.comb - 3, -8), look: at(0, TL.comb + 3, -17), cut: true }; yield this.wait(1.2); g.emit('scene', at(0, TL.comb + 4, -17), { kind: 'ojo' }); yield this.wait(1.6); yield this.narr('Arriba, tras el cristal de la claraboya, se abre un ojo. Todos los hilos del teatro se tensan a la vez. Abajo, el público deja de crujir.');
    p.toss({ x: 0, y: 0, z: 0 }); p.pos = at(0, TL.stage + 0.05, -8.4); p.yaw = STAGEHOUSE.yaw + Math.PI; p.refreshAir(); g.snapCamera = true; this.shot = { pos: at(6.4, TL.stage + 2.4, -7.6), look: at(0, TL.stage + 7, -19), cut: true }; g.emit('dread', at(0, TL.stage + 9, -17), { kind: 'cruje' }); yield this.wait(1.4); this.stage.voice = at(0, TL.stage + 0.6, -4.4); this.shot = null; yield this.tube('Se han apagado las candilejas. Yo no he sido.'); yield this.tube('Lo tallé para que los niños se rieran. Le puse una sonrisa. Le puse demasiados dientes.'); yield this.tube('Cuando baje parecerá que está muerto. No lo está. Está esperando a que os acerquéis.'); p.yaw = STAGEHOUSE.yaw + Math.PI; g.snapCamera = true; this.flag('titere_listo'); this.save();
  }
  /** El final de la obra: el títere queda en el suelo, cae el telón y el Titiritero sale por fin. */
  private *curtainCall(): Scene {
    const g = this.g, p = g.player, at = fromTheater, n = g.level.npcs.find((k) => k.id === 'titiritero')!; p.halt(g); this.partner = null; g.projectiles = []; yield this.wait(0.8); { const e = g.enemies.find((q) => q.type === 'titere') as Puppet | undefined, s = e?.stray?.pos; if (e && s) { const a = yawOf(p.pos.x - s.x, p.pos.z - s.z) + 0.35; this.shot = { pos: { x: s.x + Math.sin(a) * 3.4, y: s.y + 0.35, z: s.z + Math.cos(a) * 3.4 }, look: { x: lerp(s.x, e.pos.x, 0.18), y: s.y - 0.5, z: lerp(s.z, e.pos.z, 0.18) }, cut: true }; } } yield this.narr('El último hilo se rompe y el Títere Gigante cae entero, como caen los muebles. En lo alto, el Ojo se cierra muy despacio. La cabeza sigue sonriendo en el suelo: no sabe hacer otra cosa.');
    this.shot = { pos: at(0, 4.6, 9), look: at(0, 5, -10), cut: true }; g.emit('clap', at(0, 3, 6), { a: 2 }); yield this.wait(1); this.curtain = 0; g.emit('scene', at(0, 6, -6), { kind: 'telon' }); yield this.wait(2.8); for (const e of g.enemies) if (e.type === 'titere') { e.dead = e.lost = true; g.props.drop(g, e.center, C.drops.titere[0]); } p.toss({ x: 0, y: 0, z: 0 }); p.pos = at(0.4, TL.stage + 0.05, -8); p.yaw = STAGEHOUSE.yaw + Math.PI; this.titiHere = true; yield this.wait(0.5); this.curtain = 1; g.emit('scene', at(0, 6, -6), { kind: 'telon' }); yield this.wait(2); this.shot = null; g.snapCamera = true; this.partner = n;
    yield this.titi('Bravo. Un final digno… aunque el protagonista era mi mejor títere.'); yield this.hero('¿Seguro que no se levanta?'); yield this.titi('He guardado la cabeza en un baúl con tres candados. Por las noches se la oye castañetear. Es la madera, que trabaja. Eso me digo.'); yield this.titi('Lo tallé yo mismo. Lo encordé con mi propia seda. El Ojo solo tuvo que tirar.'); yield this.mage('¿Tu propia… seda?');
    yield this.titi('Mi familia hizo un pacto con algo más antiguo que el Ojo: la Tejedora. Atrapa, pero no posee. Es una diferencia importante, sobre todo para el atrapado.'); yield this.smith('Tiene más brazos que yo.'); yield this.titi('Y los he tenido cien años cruzados.');
    yield this.hero('El Conde pregunta por usted. Dice que esta vez se queda hasta el final.'); yield this.titi('¡El Conde! Dormía en todas las funciones. Roncaba con muchísima educación.'); yield this.titi('Ahora no me quedan títeres. Solo hilos. ¿Hay sitio en la compañía para alguien que teje?'); yield this.hero('Siempre falta uno.');
    this.titiHere = false; this.curtain = null; this.flag('titiritero_une'); this.data.coins += 100; g.emit('coin', p.center, { a: 100 }); g.emit('swap', p.center, { kind: 'titiritero' }); this.say('banner', 'El Titiritero se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('titiritero'); this.due = 'Se ha quedado sin protagonista. Ahora busca otro, y el mundo está lleno de gente que mira hacia arriba.'; this.checkQuests(); this.save();
  }
  /** Lo que pasa en el teatro sin que nadie lo pida: la primera vez en el patio y los permisos de cada acto. */
  private wakeTheater(): void {
    const g = this.g, p = g.player, h = this.has; if (p.dead || dist2(p.pos, STAGEHOUSE) > 60) return; const r = roomAt(p.pos); if ((r === 'patio' && p.onGround || r === 'escenario') && !h('teatro_visto')) { this.play(this.overture()); return; } if (!h('teatro_visto') || g.arenas.active) return; const away = dist2(p.pos, fromTheater(BOARDS.x, 0, BOARDS.z)) > BOARDS.r - 1.4 || p.pos.y < STAGEHOUSE.y || p.pos.y > STAGEHOUSE.y + 8;
    for (const [i, a] of ACTS.entries()) if (!h('arena:' + a.id) && (i === 0 || h('tramoya:' + ACTS[i].set)) && !h(a.needs) && away) this.flag(a.needs); if (h('tramoya:final') && !h('arena:titere') && !h('titere_listo') && away) this.flag('titere_listo');
  }
  // --- La casa de la bruja ---
  private get remedies(): number { return this.count(REMEDY_FLAG); }
  /** La bruja, desde el tubo de la chimenea. */ private flue = (text: string) => this.line('Bruja', text, 'witch', null);
  /** Cardo, desde la jaula. Encogidos, se le entiende. */ private squeak = (text: string) => this.line('Cardo', text, 'villager', null);
  private inHouse(at: V3, yaw: number): void { const p = this.g.player; p.toss({ x: 0, y: 0, z: 0 }); p.pos = at; p.yaw = yaw; p.refreshAir(); p.setSafe(); this.g.snapCamera = true; this.g.projectiles = []; this.g.setLock(null); }
  /** Primera vez en el claro: la casa os estaba esperando. */
  private *lairIntro(): Scene {
    const g = this.g, p = g.player, H = COTTAGE; p.halt(g); this.partner = null; this.stage.voice = { x: H.x, y: H.y + 5, z: H.z - 3 }; this.shot = { pos: { x: H.x - 7, y: H.y + 3.2, z: H.z - 17 }, look: { x: H.x, y: H.y + 3.6, z: H.z }, cut: true }; yield this.wait(1.1);
    yield this.narr('No hay nadie en el claro. Hay una casa. Es pequeña, está torcida y echa humo, y la puerta se abre sola en cuanto la miráis.'); yield this.flue('¡Pasad, pasad! Limpiaos los pies. No os va a servir de nada, pero limpiáoslos.'); yield this.smith('Es una trampa.'); yield this.flue('¡Claro que es una trampa! ¿Pasáis o no?'); this.shot = null; yield this.hero('Pasamos.'); this.checkQuests(); this.save();
  }
  /** Entrar: la casa encoge a las visitas. */
  private *enterHouse(): Scene {
    const g = this.g, p = g.player, at = fromLair, first = this.flag('guarida_dentro'); p.halt(g); this.partner = null; g.emit('door', p.pos, { kind: 'raices' }); g.emit('fizzle', p.center, { kind: 'vapor', color: '#b06aff', r: 3 }); g.emit('brew', p.center, { r: 2, color: '#b06aff' }); yield this.wait(0.8); this.inHouse(at(0, 0.05, -14.6), 0); g.emit('fizzle', p.center, { kind: 'vapor', color: '#b06aff', r: 3 }); if (!first) { yield this.wait(0.3); return; }
    this.shot = { pos: at(-5, 2.2, -19), look: at(1, 7, 6), cut: true }; yield this.wait(1.4); yield this.narr('Un paso dentro, y el techo se va. Las paredes echan a correr. Cuando todo se para, el felpudo os llega por la cintura.'); this.shot = null; yield this.smith('La silla es un campanario.'); yield this.mage('La silla es una silla. Somos nosotros.'); yield this.hero('¿Eso que tienes en la cabeza son orejas?'); yield this.mage('No pienso hablar de mis orejas.');
    if (this.has('esgrimista_une')) { this.flag('q_guarida'); yield this.fencer('La casa sigue haciendo lo que le dijeron. Nadie le ha contado que ya no hace falta.'); yield this.hero('Pues habrá que decírselo.'); this.say('banner', 'La casa que encoge|Un ratón os hace señas desde un agujero, al este'); this.checkQuests(); this.save(); return; }
    this.stage.voice = at(CAGE.x, CAGE.y - 1, CAGE.z); this.shot = { pos: at(9.6, 12.4, -11.6), look: at(CAGE.x, CAGE.y + 1.4, CAGE.z), cut: true }; yield this.squeak('¡Eh! ¡Los de abajo! ¡No gritéis!'); yield this.hero('¿Quién grita?'); yield this.squeak('Cardo. El de la jaula. Llevo un año diciéndolo y es la primera vez que alguien me entiende.'); const cat = g.enemies.find((e) => e.type === 'gato' && !e.dead); if (cat) { this.shot = { pos: { x: cat.pos.x + 7, y: cat.pos.y + 1.6, z: cat.pos.z - 9 }, look: { x: cat.pos.x, y: cat.pos.y + 1.4, z: cat.pos.z }, cut: true }; yield this.wait(1.2); } yield this.squeak('Eso de la alfombra no es una colina. Si corréis, se despierta.'); this.shot = { pos: at(16, 3, 6), look: at(26, 1.4, 12.2), cut: true }; yield this.squeak('Id al agujero del zócalo. Despacio. Y si se despierta… entonces deprisa.'); this.shot = null; g.snapCamera = true;
    this.flag('q_guarida'); this.say('banner', 'La casa que encoge|Llega al agujero del zócalo sin despertar al Gato'); this.checkQuests(); this.save();
  }
  private *leaveHouse(): Scene { const g = this.g, p = g.player; p.halt(g); this.partner = null; yield this.wait(0.3); g.emit('fizzle', p.center, { kind: 'vapor', color: '#b06aff', r: 2 }); yield this.wait(0.5); this.inHouse({ x: COTTAGE.x, y: COTTAGE.y + 0.05, z: COTTAGE.z - 7.4 }, Math.PI); g.emit('fizzle', p.center, { kind: 'vapor', color: '#b06aff', r: 3 }); yield this.wait(0.4); if (this.flag('guarida_fuera')) { yield this.mage('Fuera, normales. Dentro, así. La que encoge es la casa.'); yield this.smith('Menos mal. Ya me veía pidiendo la cerveza en un dedal.'); } }
  private *cardoCage(): Scene {
    const h = this.has; this.partner = null; this.stage.voice = fromLair(CAGE.x, CAGE.y - 1, CAGE.z); if (h('esgrimista_une')) { yield this.narr('La jaula está abierta y vacía. Dentro queda una tira de tela azul, trenzada con mucha paciencia y muy poca maña.'); return; }
    if (this.flag('cardo_jaula')) { yield this.squeak('¡Habéis subido! ¿Está mi hermano fuera? ¿Sigue haciendo lo de limpiar la espada cuando está nervioso?'); yield this.hero('Está en la puerta. Limpiándola.'); yield this.squeak('Bien. No le digáis que he llorado. Fue por el queso. Está malísimo.'); yield this.squeak('El candado es del tamaño de una persona. Para abrirlo hay que volver a ser grandes. Lo pone en el recetario, ahí al lado: tres cosas y a la olla.'); return; }
    yield this.squeak(this.remedies >= 3 ? '¡Las tres! ¡A la olla! Por las piedras del hogar se sube. Y que no os oiga el gato.' : 'Desde aquí se ve todo. El gato no mira hacia arriba. Es su único defecto, y yo vivo de él.');
  }
  private *mail(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, k = this.remedies; if (h('guarida_fin')) { yield say('Ya puedo salir cuando quiera. Estoy esperando a acordarme de cómo se hace.'); return; }
    if (this.flag('raton_cartero')) {
      yield say('¡Deprisa, dentro, dentro! Aquí no llega. Bueno, llega la zarpa. No os pongáis delante del agujero.'); yield this.hero('¿Sois ratones?'); yield say('Soy cartero. Lo de ratón es provisional; llevo cuarenta años diciéndolo.'); yield say('Le traje una carta. Era de su hijo, o eso ponía. No quiso abrirla. Yo le dije que las cartas no muerden, y ella me dijo que los ratones sí.');
      yield this.mage('¿Y cómo se vuelve a crecer?'); yield say('Está en su recetario, encima de la mesa: raíz de crecer, polvo de luna vieja y una lágrima de verdad. Todo a la olla. Nunca lo hizo, porque entonces nos iríamos.'); yield say('La raíz está en el semillero, por el agujero del sur. El polvo, en la botica, por el del norte. La lágrima… arriba. En el cuarto al que no entra nadie.'); this.flag('q_guarida'); this.checkQuests(); this.save(); return;
    }
    yield say(k >= 3 ? 'Las tres cosas. En cuarenta años no había visto las tres juntas. Id al hogar, subid por las piedras y echadlas. Yo miro desde aquí. Alguien tiene que quedarse para contarlo.' : h('sartenes') ? 'Las sartenes están bajadas: de la mesa al aparador, y del aparador a su cuarto. Pisad en el centro, que bailan.' : k ? 'Una ya la tenéis. Desde que falta algo en la despensa, el gato no se vuelve a dormir. Id pegados a los muebles.' : 'Al sur, el semillero. Al norte, la botica. Y en medio, nosotros, haciendo como que no estamos.');
  }
  private *seamstress(n: NpcDef): Scene { const say = (t: string) => this.line(n.name, t, n.voice, n.id); if (this.has('guarida_fin')) { yield say('Yo me quedo. Hay más clientes de este tamaño de los que os imagináis, y ninguno me regatea el bajo.'); return; } if (this.flag('raton_costurera')) { yield say('Le cosí un vestido negro para un entierro sin muerto. Se lo entregué, y dijo que le quedaba grande. Luego dijo que la grande era yo.'); yield say('Vendo de todo. Un dedal de esto, medio dedal de lo otro. Pagad en monedas; pero rodando, que pesan.'); } else yield say('Si volvéis a ser grandes, acordaos de mirar al suelo al andar. Es lo único que pido.'); }
  private *ranger(n: NpcDef): Scene { const say = (t: string) => this.line(n.name, t, n.voice, n.id); if (this.has('guarida_fin')) { yield say('He salido a mirar los árboles. Los he visto por arriba. Casi me caigo.'); return; } if (this.flag('raton_guarda')) { yield say('Entré a decirle que las zarzas habían pasado la linde. Me preguntó cuánto medía la linde. Ahora me lo pregunto yo.'); yield say('Los frascos con patas son suyos: los rojos arden y los verdes envenenan. Dadles un buen golpe y volarán. Los rojos queman las telarañas de la botica. Yo lo he visto. Desde muy lejos.'); yield say('Y el gato no era así. Antes me dejaba rascarle la oreja. Una noche miró por la ventana, hacia el Ojo, y al día siguiente tenía las pupilas en rombo.'); } else yield say('Al gato no se le gana corriendo. Se le gana metiéndose debajo de algo, o subiéndose a algo. Nunca mira hacia arriba.'); }
  private *takeRemedy(o: Prop): Scene {
    const g = this.g, id = o.def.id, R = REMEDY[id]; o.set(true); this.flag(REMEDY_FLAG + id); this.partner = null; g.emit('relic', { ...o.pos, y: o.pos.y + 1 }); yield this.wait(0.9); yield this.narr(R.text);
    if (id === 'raiz') { yield this.smith('Pesa como una viga. Y me ha dado una patada.'); yield this.hero('Ahí hay una tabla suelta. Por ahí se vuelve a la cocina.'); } else if (id === 'polvo') { yield this.mage('«Usar con pena». No es una dosis muy científica.'); yield this.smith('Hay un ladrillo suelto junto al suelo. Sale al hogar.'); }
    else { if (this.has('lino_fin')) yield this.hero('Es de Rosaura. Venía aquí.'); else yield this.hero('Es un cuarto de niño. Todo está limpio.'); yield this.mage('Cuarenta años cambiando las sábanas de una cama vacía.'); yield this.smith('…No me gusta que me dé pena. Me distrae.'); }
    const n = this.remedies; this.say('banner', `${R.name}|${n} de 3`); if (n >= 2 && this.has(REMEDY_FLAG + 'raiz') && this.has(REMEDY_FLAG + 'polvo') && !this.has('sartenes')) yield* this.pansDown(); this.checkQuests(); this.save();
  }
  /** Los ratones sueltan la cuerda de las sartenes. */
  private *pansDown(): Scene { const g = this.g, at = fromLair; yield this.wait(0.4); this.stage.voice = at(30, 2, 12); this.shot = { pos: at(20, 5.4, 12), look: at(-6, 13, -6), cut: true }; yield this.line('El cartero', '¡A la de tres! ¡Una, dos…! ¡Tres! ¡Soltad la cuerda!', 'villager', null); this.flag('sartenes'); g.emit('clonk', g.player.center); yield this.wait(2.4); this.shot = null; g.snapCamera = true; yield this.narr('Al otro lado de la pared, cinco sartenes bajan del techo con un estruendo de campanas. De la mesa al aparador ya hay camino.'); }
  private *cook(): Scene {
    const g = this.g, p = g.player, at = fromLair, h = this.has; p.halt(g); this.partner = null; if (this.remedies < 3) { yield this.narr('Un caldero en el que cabría una aldea. Dentro burbujea algo morado, sin prisa. Falta echarle lo que dice el recetario.'); return; } if (h('olla')) { yield this.narr('Ya está todo dentro. La espuma sube, pero el Gato está mirando.'); return; }
    this.shot = { pos: at(-9.4, 11, 19), look: at(0, 7.4, 26), cut: true }; for (const [i, c] of ['#8fe05a', '#d8d4ff', '#a8e4ff'].entries()) { g.emit('brew', at(Math.sin(i * 2) * 2, 7.8, 26 + Math.cos(i * 2) * 2), { r: 2.6, color: c }); yield this.wait(0.75); } this.shot = null; yield this.narr('Primero, la raíz. Luego, el polvo. La lágrima cae la última y no hace ruido. El caldo se queda quieto, como quien escucha.');
    this.stage.voice = at(0, 14, 27); if (!h('esgrimista_une')) { yield this.flue('¿Quién está cocinando? ¿Quién está usando MI olla?'); yield this.flue('Esa receta no. Esa no. Si la casa los suelta, se irán. Se van todos.'); yield this.hero('Eso es lo que hace la gente cuando puede, señora.'); yield this.flue('Gato. La cena.'); } else yield this.narr('Entonces algo se mueve encima del aparador. Dos rombos se encienden en la sombra. Nadie se acordó de decirle al Gato que su dueña ya no estaba.');
    this.flag('olla'); g.emit('dread', at(-22, 14, 0), { kind: 'maullido' }); this.shot = { pos: at(-6, 2.4, -14), look: at(-22, 15, 2), cut: true }; yield this.wait(1.5); this.shot = null; g.snapCamera = true; this.say('banner', 'El Gato ha despertado del todo|Espera en la alfombra, delante del hogar'); this.checkQuests(); this.save();
  }
  /** El Gato cae sobre la alfombra: la primera vez se le mira a los ojos. */
  catWakes(e: Cat): void { if (!this.scene && !this.g.player.dead && this.flag('gato_visto')) this.play(this.catStare(e)); }
  private *catStare(e: Cat): Scene { const g = this.g, p = g.player, o = e.pos, near = (k: number, s: number, y: number) => { const a = Math.sin(e.yaw), b = Math.cos(e.yaw); return { x: o.x + a * k + b * s, y: o.y + y, z: o.z + b * k - a * s }; }; p.halt(g); g.setLock(null); this.partner = null; p.yaw = yawOf(o.x - p.pos.x, o.z - p.pos.z); this.shot = { pos: near(9, 1.4, 1), look: near(1.4, 0, 3.6), cut: true }; g.emit('dread', e.center, { kind: 'bufido' }); yield this.wait(1.5); this.shot = { pos: near(5.8, 0.3, 3.4), look: near(2.4, 0, 3.7), cut: true }; yield this.wait(1.3); this.shot = null; g.snapCamera = true; this.tip('gatojefe'); this.save(); }
  /** Se le caen los rombos de los ojos. */
  private *catFree(): Scene {
    const g = this.g, p = g.player, at = fromLair, e = g.enemies.find((q): q is Cat => q.type === 'gato' && !!q.spawn.arena); p.halt(g); this.partner = null; g.projectiles = []; if (e) { const o = e.pos, a = e.yaw; this.shot = { pos: { x: o.x + Math.sin(a) * 7 + Math.cos(a) * 2, y: o.y + 2, z: o.z + Math.cos(a) * 7 - Math.sin(a) * 2 }, look: { x: o.x + Math.sin(a) * 1.6, y: o.y + 2.8, z: o.z + Math.cos(a) * 1.6 }, cut: true }; } yield (dt) => { this.dialog = null; if (e) e.free = Math.min(1, e.free + dt * 0.7); return !e || e.free >= 1; }; g.emit('scene', at(0, 12, 0), { kind: 'ojo' });
    yield this.narr('Los rombos se le deshacen en los ojos, como tinta en agua. Debajo hay dos pupilas redondas, enormes y un poco avergonzadas.'); g.emit('dread', e?.center ?? p.center, { kind: 'ronroneo' }); yield this.narr('El Gato se sienta. Se lame una pata del tamaño de una barca. Después, muy despacio, le da un empujón con la frente al Espadachín, y lo tira al suelo.'); yield this.smith('¿Eso ha sido un ataque?'); yield this.mage('Eso ha sido un «perdón».'); if (e) { e.dead = e.lost = true; g.props.drop(g, e.center, C.drops.gato[0]); } this.shot = null; yield* this.regrow();
  }
  /** El hechizo se deshace: todos a su tamaño, y la bruja, fuera. */
  private *regrow(): Scene {
    const g = this.g, p = g.player, at = fromLair, late = this.has('esgrimista_une'), H = COTTAGE; this.shot = { pos: at(-12, 9, 12), look: at(0, 9, 26), cut: true }; for (let i = 0; i < 5; i++) { g.emit('brew', at(Math.sin(i * 2.4) * 2.4, 8, 26 + Math.cos(i * 2.4) * 2.4), { r: 3, color: i % 2 ? '#d8d4ff' : '#b06aff' }); yield this.wait(0.3); } yield this.narr('La olla rebosa. La espuma baja por las piedras, cruza la alfombra y toca las paredes. Y la casa, por fin, suelta el aire.'); g.emit('quake', p.pos, { r: 6 }); yield this.wait(0.6); this.flag('guarida_fin'); this.inHouse({ x: H.x, y: H.y + 0.05, z: H.z - (late ? 8 : 6) }, Math.PI); g.emit('fizzle', p.center, { kind: 'vapor', color: '#b06aff', r: 6 }); g.emit('quake', p.pos, { r: 6 }); this.shot = null; yield this.wait(0.8);
    if (late) { yield this.hero('Las orejas. Ya no están.'); yield this.mage('No pienso hablar de mis orejas.'); yield this.smith('Han salido dos detrás. El cartero corre muy bien para tener cuarenta años de menos.'); this.say('banner', 'La casa ya no encoge a nadie|El cartero y el guardabosques han vuelto al Pueblo de las Rosas'); this.data.coins += 80; g.emit('coin', p.center, { a: 80 }); this.checkQuests(); this.save(); return; }
    this.stage.voice = { x: H.x, y: H.y + 8, z: H.z - 6 }; yield this.fencer('¡Habéis vuelto! Y del tamaño bueno.'); yield this.flue('¡Mi olla! ¡Mi casa! ¡Mis ratones!'); yield this.fencer('Sale por la chimenea. Con la jaula. Atentos.'); yield this.hero('Ahora sí. Los cuatro.'); this.flag('bruja_lista'); this.say('banner', 'La casa ha soltado a todos|La bruja ha salido al claro, y no está contenta'); this.checkQuests(); this.save();
  }
  private *petCat(): Scene { this.partner = null; this.g.emit('dread', this.g.player.center, { kind: 'ronroneo' }); yield this.narr('El Gato abre un ojo, te reconoce y lo vuelve a cerrar. El ronroneo se nota en las suelas.'); if (this.flag('gato_caricia')) yield this.smith('Yo a este no le debo nada. …Bueno. Una rascada.'); }
  /** Lo que pasa en la Guarida sin que nadie lo pida. */
  private wakeLair(): void {
    const g = this.g, p = g.player, h = this.has; if (p.dead || g.arenas.active) return;
    if (!shrunk(p.pos)) { if (h('gate:cima') && !h('esgrimista_une') && !h('guarida_visto') && p.onGround && dist2(p.pos, LAIRHOUSE) < 24 && Math.abs(p.pos.y - 46) < 3) { this.flag('guarida_visto'); this.play(this.lairIntro()); } return; }
    if (h('olla') && !h('arena:gato') && !h('gato_listo') && dist2(p.pos, fromLair(RUG.x, 0, RUG.z)) > RUG.r + 0.4) this.flag('gato_listo');
  }
  // --- Claro de las hadas ---
  private lila = (text: string) => this.line('Hada Lila', text, 'fairy', 'lila');
  private queen = (text: string) => this.line('Reina de las hadas', text, 'fairy', 'reina');
  private fencer = (text: string) => this.line('Esgrimista', text, 'fencer', 'esgrimista');
  /** Lila se asoma por el velo y deja pasar al equipo. */
  private *mistScene(o: Prop): Scene {
    this.stage.voice = { x: o.pos.x, y: o.pos.y + 0.7, z: o.pos.z }; yield this.narr('El velo tiembla. Algo muy pequeño se asoma por un pliegue de la luz.');
    yield this.lila('¡Shhh! Respiráis muy fuerte. Nos van a oír.');
    yield this.smith('¿Quién nos va a oír?');
    yield this.lila('Las polillas. Se beben la luz. Han vaciado tres faroles en tres noches, y cuando se apague la fuente ya no habrá claro que esconder.');
    yield this.mage('En los cuentos, las hadas nunca pedían ayuda a nadie.');
    yield this.lila('Los cuentos los escribimos nosotras. Pasad. Deprisa, antes de que la Reina cambie de idea. O antes de que se entere.');
    const p = o.pos; this.shot = { pos: { x: p.x + 5, y: p.y + 4, z: p.z - 13 }, look: { x: p.x, y: p.y + 3.4, z: p.z + 4 }, cut: true }; yield this.wait(0.6);
    this.g.props.open(o, this.g); this.flag('gate:claro'); this.g.emit('fizzle', { ...p, y: p.y + 2.5 }, { kind: 'velo', color: '#ffe0f4' }); this.g.emit('omen', p); yield this.wait(1.9); this.shot = null;
    this.say('banner', 'La senda del claro está abierta|Al otro lado, siempre es de noche');
  }
  private *reina(): Scene {
    const h = this.has, n = this.count('farol:');
    if (h('claro_luz')) {
      yield this.queen(h('gate:cripta') ? 'También callasteis a las voces del valle. Desde aquí se notó como cuando alguien deja de llorar en otra habitación.' : 'La fuente despierta el poder de la magia y de los frascos. Echadle plata y veréis.');
      yield this.queen('Al este está el pantano. Los goblins han capturado a alguien; de noche le oímos contar chistes para no tener miedo.'); return;
    }
    if (n >= 3) { yield* this.lightBack(); return; }
    if (h('q_luz')) { const left = Object.entries(LANTERNS).filter(([k]) => !h('farol:' + k)).map(([, v]) => v.name); yield this.queen(n ? `Arde${n > 1 ? 'n' : ''} ${n} de tres, y ya se respira distinto. Falta${left.length > 1 ? 'n' : ''} ${left.join(' y ')}.` : 'La semilla del lago duerme entre los árboles, al otro lado del agua. La del Setario, donde empiezan las setas. La última se la llevó la Crisálida.'); yield this.queen('Caminad de flor en flor. Mientras una os alumbre, la semilla no se cansa.'); return; }
    yield this.queen('Bienvenido, joven espadachín. Y bienvenidos los que te guardan la espalda. Aquí la mirada de La Calamidad no llega: nuestra luz la ciega.');
    yield this.queen('O la cegaba. Tres faroles sostenían esta noche: el del lago, el del Setario y el del mirador. Las polillas los han vaciado.');
    yield this.mage('Una luz no se vacía. Se apaga.');
    yield this.queen('La nuestra sí, maga. Está hecha de lo que recordamos. Cada vez que cae un farol, hay un nombre que ya ninguna sabe decir.');
    yield this.ask('Reina de las hadas', 'Quedan tres semillas de luz, lejos de sus faroles. Fuera del nido duran muy poco. ¿Las llevaríais vosotros?', ['Las llevaremos', 'Ahora no'], 'fairy', 'reina');
    if (this.choice === 1) { yield this.queen('No os lo reprocho. Pero no tardéis: anoche olvidé una canción.'); return; }
    this.flag('q_luz'); yield this.queen('Las flores de luna del camino las alimentan. No os alejéis de ellas, y no dejéis que os alcancen: a las polillas no les importáis… hasta que brilláis.'); this.tip('semilla');
  }
  /** Los tres faroles arden: la fuente despierta. */
  private *lightBack(): Scene {
    yield this.queen('Los tres. Dejad que lo diga en voz alta, hacía mucho que no podía: Alba. Rocío. Nieve.');
    yield this.queen('Eran mis hermanas. Las hadas que os roban el maná en el bosque también lo fueron. El Ojo las miró una noche en que nos falló la luz.');
    yield this.hero('La próxima vez que nos crucemos con ellas… no sé si podremos no golpear.');
    yield this.queen('Golpead. Pero sabed sus nombres.');
    const f = this.g.props.get('fount', 'claro')!, p = f.pos; this.partner = null; yield this.wait(0.4); this.shot = { pos: { x: p.x + 9, y: p.y + 5, z: p.z - 12 }, look: { x: p.x, y: p.y + 3.4, z: p.z }, cut: true }; yield this.wait(0.7);
    this.flag('claro_luz'); f.since = 0; this.g.emit('lantern', { ...p, y: p.y + 2.5 }, { r: 24, kind: 'fuente' }); yield this.wait(2.8); this.shot = null; this.partner = this.g.level.npcs.find((k) => k.id === 'reina')!;
    yield this.queen('La fuente vuelve a estar llena. Despierta el poder de la magia y de los frascos: echadle monedas de plata, o una gema, y veréis.');
    this.data.coins += 120; this.data.shards = Math.min(C.shop.shardMax, this.data.shards + 1); this.apply(); this.g.player.hp = this.g.player.maxHp; this.g.player.mana = this.g.player.maxMana; this.g.player.potions = C.potion.max;
    this.say('banner', `La luz ha vuelto|120 monedas y vida máxima +${C.shop.shardHp}`); this.finishGlade();
  }
  private *lilaScene(): Scene {
    const h = this.has, n = this.count('racer:');
    if (h('corro_fin')) { yield this.lila('Cada noche hacen el corro alrededor de la fuente. Dicen que ahora la buena soy yo, porque traje a los que corren.'); yield this.lila('En el pantano hay una slime rosa que va dejando pedacitos de sí misma. No para que la encuentren. Para no olvidar por dónde ha venido.'); return; }
    if (n >= 3) {
      yield this.lila('Las tres en casa, y peleándose por quién ha tardado más en caer. Hacía semanas que no se oía a nadie pelearse. Gracias.');
      this.flag('corro_fin'); this.data.taken['gem:lila'] = true; this.g.emit('pickup', this.g.player.center, { kind: 'gem' }); yield this.wait(0.8); this.say('banner', 'Gema estelar|Paga una mejora entera en el yunque de Dura o en la fuente de luz');
      yield this.lila('La encontré el año pasado y me daba miedo contarlo. Os queda mejor a vosotros.'); this.finishGlade(); return;
    }
    if (h('q_corro')) { yield this.lila(`${n ? `Ya ha${n > 1 ? 'n' : ''} vuelto ${n}. ` : ''}Falta${3 - n > 1 ? 'n' : ''} ${RACES.filter((k) => !h('racer:' + k.id)).map((k) => k.name).join(' y ')}. Brisa da vueltas al lago; Pétalo, a la pradera, y Chispa, entre los árboles de detrás del Árbol del Rocío.`); return; }
    yield this.lila('Habéis entrado y nadie ha gritado. Va mucho mejor de lo que esperaba.');
    yield this.lila('Brisa, Pétalo y Chispa salieron a jugar al corro antes de que cayera el primer farol. No quieren volver. Dicen que solo se rinden si alguien las alcanza.');
    yield this.ask('Hada Lila', 'Yo soy de las lentas. Pero vosotros vais por ahí montados en escudos y cosas que explotan. ¿Las alcanzaríais?', ['Eso está hecho', 'Ahora no'], 'fairy', 'lila');
    if (this.choice === 1) { yield this.lila('Vale. Seguirán dando vueltas. Es lo único que saben hacer.'); return; }
    this.flag('q_corro'); yield this.lila('A pie no podréis con ellas. ¡Y si se cansan, no se lo digáis!'); this.tip('corro');
  }
  private *fencerScene(): Scene {
    const h = this.has;
    if (h('arena:duelo') && h('claro_luz')) { yield* this.openWoods(); return; }
    if (h('arena:duelo')) { yield this.fencer('He probado con acero, con fuego y con buenos modales. Las zarzas no ceden. Alguien las sujeta desde dentro.'); yield this.fencer('Aunque anoche pasó una luciérnaga y se encogieron. Un palmo. Les molesta la luz.'); yield this.fencer('Cuando se abra ese camino, quiero estar delante. Y me gustaría que vosotros estuvierais detrás.'); return; }
    if (!h('q_duelo')) {
      yield this.fencer('Un paso más y os ensarto. …Perdonad. Llevo tres noches hablando con unas zarzas y se me ha pegado su carácter.');
      yield this.fencer('Busco a una bruja. Vive ahí detrás, en el bosque espinoso. Convirtió a mi hermano Cardo en ratón por reírse de su sombrero.');
      yield this.smith('¿Y era un sombrero gracioso?');
      yield this.fencer('Muchísimo. Pero uno no se ríe de eso delante de una bruja.');
      yield this.fencer('No sé quiénes sois, y no me fío de quien no he visto pelear. Es una manía de familia.'); this.flag('q_duelo');
    } else yield this.fencer('Sigo aquí. Las zarzas también.');
    if (h('duelo_si')) { yield this.fencer('El círculo está ahí mismo. Vosotros primero.'); return; }
    yield this.ask('Esgrimista', 'Un asalto, a quien ceda antes. Nadie sale herido. Bueno, el orgullo.', ['En guardia', 'Ahora no'], 'fencer', 'esgrimista');
    if (this.choice === 1) { yield this.fencer('Como gustéis. Yo no me muevo de aquí.'); return; }
    this.flag('duelo_si'); yield this.fencer('Entrad en el círculo cuando queráis. Si me veis la punta brillar, golpead entonces. Os lo digo porque me caéis bien.'); this.tip('duelo');
  }
  /** Encuadra al Esgrimista, que vuelve a su sitio junto al sendero. */
  private frameFencer(): void { const n = this.g.level.npcs.find((k) => k.id === 'esgrimista')!, a = n.yaw + 0.35; this.shot = { pos: { x: n.x + Math.sin(a) * 2.9, y: n.y + 1.65, z: n.z + Math.cos(a) * 2.9 }, look: { x: n.x, y: n.y + 1.3, z: n.z }, cut: true }; }
  private *duelWon(): Scene {
    yield this.wait(1); this.frameFencer(); yield this.fencer('Tocado. Vaya. Hacía años que no decía eso en voz alta.'); yield this.fencer('Tomad. Mi hermano lo llevaba siempre encima «para la suerte». A él no le sirvió, pero es que a él no le sirve nada.');
    this.shot = null; this.treasure('heart', 'duelo'); yield this.wait(0.8); this.frameFencer(); yield this.fencer('Cuando esas zarzas cedan, vendré a buscaros. Mientras tanto, seguiré siendo muy educado con ellas.'); this.finishGlade();
  }
  private *duelOver(): Scene { yield this.wait(0.7); this.frameFencer(); yield this.fencer('Y ahí lo dejamos. Tenéis buen brazo y muy mala paciencia.'); yield this.fencer('No ataquéis mi guardia de frente: esperad a que me estire. Volved cuando queráis.'); }
  duelLost(): void { const p = this.g.player; p.reviveAll(0.5); p.hp = Math.max(p.hp, p.maxHp * 0.5); p.kit.cancel(this.g); this.g.emit('text', p.center, { text: '¡Tocado!', color: '#7ad8ff' }); this.play(this.duelOver()); }
  seedTaken(o: Prop): void { this.tip('semilla'); if (!this.has('q_luz')) this.flag('q_luz'); this.say('toast', `Semilla de luz: llévala hasta ${LANTERNS[o.def.id].name}`); this.checkQuests(); }
  /** Un farol arde: las polillas que lo rondaban se deshacen en polvo. */
  lanternLit(o: Prop): void {
    this.flag('farol:' + o.def.id); const n = this.count('farol:'), at = { ...o.pos, y: o.pos.y + 1.6 }; this.g.emit('lantern', at, { r: 16, kind: 'farol' }); this.g.player.mana = this.g.player.maxMana;
    for (const e of this.g.enemies) if (e.spawn.unless === 'farol:' + o.def.id && !e.dead) { e.dead = e.lost = true; this.g.emit('fizzle', e.center, { color: '#ffe9a8' }); }
    this.say('banner', n < 3 ? `Arde el farol de${LANTERNS[o.def.id].name.startsWith('el ') ? 'l ' + LANTERNS[o.def.id].name.slice(3) : ' ' + LANTERNS[o.def.id].name}|${n} de 3. La noche se aclara un poco` : 'Los tres faroles arden|Vuelve con la Reina de las hadas'); this.checkQuests(); this.save();
  }
  /** Un hada del corro se rinde. */
  caught(o: Prop): void {
    this.flag('racer:' + o.def.id); const n = this.count('racer:'), at = { ...o.pos }; this.g.emit('racer', at, { text: ['¡Vale, vale, me rindo!', '¡Trampa! …Otra vez, otra vez.', '¡Jo! Con ruedas no vale.'][n - 1] ?? '¡Me rindo!', kind: 'pillada' });
    this.g.props.drop(this.g, at, 25); this.say('toast', `${o.def.name} vuelve a casa (${n}/3)`); this.checkQuests(); this.save();
  }
  private finishGlade(): void {
    if (!(this.has('claro_luz') && this.has('corro_fin') && this.has('arena:duelo')) || !this.flag('claro_fin')) return;
    this.say('banner', 'Claro de las hadas: a salvo|Al norte, detrás de las zarzas, alguien ha dejado de reír.'); this.g.emit('omen', this.g.player.center); this.save();
  }
  // --- Pantano ---
  private juncia = (text: string) => this.line('Juncia, la barquera', text, 'villager', 'juncia');
  private pink = (text: string) => this.line('Slime Rosa', text, 'pinkslime', 'rosa');
  /** El Artificiero saca el puente del barro. */
  private *bridgeScene(o: Prop): Scene {
    yield this.hero('El puente está roto.'); yield this.smith('No está roto. Está hundido. Veo la argolla desde aquí.'); yield this.mage('¿Y eso es bueno?'); yield this.smith('Para alguien con una cadena, es buenísimo. Apartaos.');
    const p = o.pos; this.shot = { pos: { x: p.x + 4.5, y: p.y + 4.6, z: p.z - 11 }, look: { x: p.x, y: p.y + 0.6, z: p.z + 3 }, cut: true }; yield this.wait(0.6); this.g.emit('hook', this.g.player.center); yield this.wait(0.35); this.g.emit('latch', p); yield this.wait(0.5);
    this.g.props.open(o, this.g); this.flag('gate:pantano'); this.g.emit('splash', p); this.g.emit('door', p, { kind: 'raices' }); yield this.wait(2.4); this.shot = null;
    yield this.lila('¡Esperad, esperad! …Uf. Vuelo deprisa, pero no tanto. Agachaos.'); yield this.lila('Tomad, un amuleto: una gota de rocío del Árbol, en un frasquito. Colgáoslo. Donde acaba nuestra noche empieza la mirada del Ojo, y así os tomará por lluvia.'); yield* this.hang('pantano');
    yield this.hero('Huele a goma quemada. Y a sopa.'); yield this.mage('No preguntéis de qué es la sopa.'); this.say('banner', 'El camino del pantano está abierto|Al este, donde nunca deja de llover');
  }
  private *ferry(): Scene {
    const h = this.has;
    if (!h('juncia')) {
      yield this.juncia('Quietos ahí. Un paso a la derecha y os lleva el barro. Un paso a la izquierda y os lleva un mosquito.'); yield this.juncia('Soy Juncia. Llevo la barca desde que esto era un lago y no una sopa. Hace años que no cruza nadie que no sea goblin.');
      yield this.juncia('Y hace una semana que no duermo. De noche, detrás del portón del taller, alguien cuenta chistes. Son malísimos. No se ríe nadie, y sigue.'); yield this.smith('Hay que tener valor.'); yield this.juncia('O mucho miedo.');
      this.flag('juncia');
    }
    if (h('pertiga') && !h('barca')) {
      yield this.juncia('Mi pértiga. Huele a cebolla.'); yield this.juncia('No importa. Mi madre cruzó con ella a medio Brisaclara la noche que se abrió el Ojo. Con un poco de barro se le quita.');
      this.flag('barca'); this.data.coins += 60; this.say('banner', 'La barca vuelve a cruzar|60 monedas, y Juncia os lleva a cualquier orilla'); yield this.wait(0.6);
    }
    if (h('barca')) {
      yield this.ask('Juncia, la barquera', h('metal_habla') ? '¿Así que el de los chistes tiene nombre? Decidle que el del electrón no lo pillé. ¿Adónde vamos?' : '¿Adónde os llevo?', ['Al Abuelo Mangle', 'Al campamento goblin', 'Me quedo'], 'villager', 'juncia'); if (this.choice === 2) return;
      const [x, z] = this.choice === 0 ? WALKS[0][2] : WALKS[1][2]; yield* this.sail(x, z); return;
    }
    if (!h('q_rosa')) {
      yield this.juncia('Luego está lo otro. Pedazos rosas, por toda la ciénaga. Tiemblan cuando los miras. Los goblins los echan a la olla para dar color.'); yield this.mage('¿Están vivos?'); yield this.juncia('Uno me pidió perdón por mancharme el muelle.');
      yield this.ask('Juncia, la barquera', 'Bajo las raíces del Abuelo Mangle hay un estanque. Mi madre decía que esa agua recuerda la forma de las cosas. ¿Los llevaríais allí?', ['Los reuniremos', 'Ahora no'], 'villager', 'juncia'); if (this.choice === 1) { yield this.juncia('Ya. Todo el mundo tiene prisa menos el barro.'); return; } this.flag('q_rosa');
    } else yield this.juncia(h('rosa_une') ? 'Así que esa muchacha era un puñado de manchas. Las he visto más enteras y con menos educación.' : `${this.count('pieza:')} de seis. Mirad en los troncos, en el islote y donde los goblins cocinan. Y si oís cantar, prestad atención.`);
    if (!h('q_pertiga')) { this.flag('q_pertiga'); yield this.juncia('Os cruzaría en la barca, pero me quitaron la pértiga. La usan para remover. ¡Mi pértiga!'); }
  }
  /** Juncia los deja en otra orilla. */
  private *sail(x: number, z: number): Scene { const g = this.g, p = g.player; this.partner = null; g.emit('splash', p.pos); yield this.wait(0.7); const y = g.physics.ground(x, 12, z, 20)?.y ?? g.level.height(x, z); p.pos = { x, y: y + 0.05, z }; p.vel = { x: 0, y: 0, z: 0 }; p.setSafe(); g.snapCamera = true; g.emit('respawn', p.center); yield this.wait(0.4); }
  private static WORDS = ['…¿hola?…', '…perdón por el charco…', '…no era azul. Era casi azul…', '…corre, yo los entretengo…', '…a él se lo han llevado…', '…si alguien me oye, traed un cubo…'];
  private takePiece(o: Prop): void {
    o.set(true); this.flag('pieza:' + o.def.id); const n = this.count('pieza:'); if (!this.has('q_rosa')) this.flag('q_rosa'); this.g.emit('pop', { ...o.pos, y: o.pos.y + 0.7 }, { r: 0.9, kind: 'rosa' }); this.say('toast', `Pedazo de slime (${n}/6): «${Story.WORDS[n - 1]}»`); this.checkQuests(); this.save();
  }
  /** Los seis pedazos vuelven al agua. */
  private *pondScene(o: Prop): Scene {
    const p = o.pos, g = this.g; yield this.hero('El estanque. Aquí están los pedazos. Uno, dos y…'); this.shot = { pos: { x: p.x - 7.5, y: p.y + 3.4, z: p.z - 5.5 }, look: { x: p.x, y: p.y + 1, z: p.z }, cut: true };
    for (let i = 0; i < 6; i++) { const a = i * 1.05; g.emit('pop', { x: p.x + Math.sin(a) * 1.8, y: p.y + 0.5, z: p.z + Math.cos(a) * 1.8 }, { r: 0.6, kind: 'rosa' }); yield this.wait(0.22); } yield this.wait(0.6); o.set(true); g.emit('splash', { ...p, y: p.y + 0.4 }); g.emit('paint', { ...p, y: p.y + 1 }, { kind: 'arcoiris', r: 5 }); this.flag('rosa_viva'); yield this.wait(1.1); this.shot = null; this.partner = g.level.npcs.find((k) => k.id === 'rosa')!;
    yield this.pink('…Estoy entera. Creí que me quedaría hecha pedazos para siempre. Gracias.'); yield this.pink('Los goblins nos tendieron una trampa. Yo me deshice del golpe… pero a él se lo llevaron.'); yield this.mage('¿A quién?'); yield this.pink('A mi compañero, el Slime Metálico. Quieren usarlo como pila para una máquina de guerra.');
    yield this.smith('¿El de los chistes?'); yield this.pink('¿Está contando chistes?'); yield this.pink('Entonces está muerto de miedo.'); yield this.hero('Lo sacaremos de ahí.'); yield this.pink('Voy con vosotros. Pinto, y pego con la brocha. A veces a la vez. Y quepo por sitios donde vosotros ni miráis.');
    this.flag('rosa_une'); g.emit('swap', g.player.center, { kind: 'rosa' }); this.say('banner', 'La Slime Rosa se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('rosa'); this.finishBog();
  }
  private *workshop(): Scene {
    if (!this.has('rosa_une')) { yield this.narr(TEXTS.passages.work); return; }
    if (this.has('metal_habla')) { yield* this.openGate(); return; }
    { const o = this.g.props.get('workdoor', 'taller-puerta'); if (o) this.stage.voice = { ...o.pos }; } yield this.pink('Hay una rendija abajo. No quepo entera, pero quepo una oreja. …¿Plata? Soy yo.'); yield this.line('Voz tras el portón', 'Voz conocida. Probabilidad de alucinación por falta de carga: sesenta y uno por ciento.', 'metalslime', null); yield this.pink('Cuéntame uno.');
    yield this.line('Voz tras el portón', '…¿Qué le dice una pila a otra? Contigo todo me sale positivo.', 'metalslime', null); yield this.pink('Es malísimo.'); yield this.line('Voz tras el portón', 'Probabilidad de alucinación: cero.', 'metalslime', null);
    yield this.line('Voz tras el portón', 'El portón se abre desde dentro, y dentro hay una máquina que aprende. Hoy no. Traed más manos. Yo puedo aguantar: me quedan doscientos chistes.', 'metalslime', null); yield this.pink('Aguanta. Y no gastes el del pato. Ese es bueno.');
    this.flag('metal_habla'); this.finishBog();
  }
  choirDone(): void { this.unlock('coro:pantano', 'Las cuatro ranas cantan a la vez: el coro está completo'); this.flag('q_coro'); this.data.coins += 40; this.say('banner', 'El coro de la ciénaga|40 monedas, y una rana escupe algo rosa'); this.checkQuests(); this.finishBog(); }
  private finishBog(): void {
    if (!(this.has('rosa_une') && this.has('coro:pantano') && this.has('arena:olla') && this.has('metal_habla')) || !this.flag('pantano_fin')) return;
    this.say('banner', 'Pantano: aún llueve, pero menos|Detrás del portón, la máquina ha empezado a moverse.'); this.due = 'Las nubes se rompen justo encima. No es que haya dejado de llover: es que algo se ha asomado.'; this.save();
  }
  // --- Bosque espinoso ---
  private witchy = (text: string) => this.line('Bruja', text, 'witch', null);
  private kid = (text: string) => this.line('Cardo', text, 'villager', 'cardo_cima');
  private *openWoods(): Scene {
    this.ahead = 'espinoso';
    const g = this.g, o = g.props.get('thorndoor', 'bosque')!, p = o.pos;
    yield this.fencer('¿Habéis sido vosotros? Anoche se encendió el último farol y las zarzas se encogieron un palmo entero.'); yield this.hero('Un palmo no es un paso.'); yield this.fencer('No. Pero por un palmo cabe una hoja. Y dos hojas a la vez hacen más ruido que una.'); yield this.fencer('Vos por la izquierda. No las miréis: se crecen.');
    this.shot = { pos: { x: p.x - 13, y: p.y + 4.6, z: p.z + 5 }, look: { x: p.x, y: p.y + 2.6, z: p.z }, cut: true }; yield this.wait(0.7); for (let i = 0; i < 5; i++) { g.emit('phantom', { x: p.x - 1.5, y: p.y + 1.4 + (i % 3) * 0.8, z: p.z - 3 + i * 1.5 }, { r: 2.2 }); g.emit('swing', p, { kind: 'ropera' }); yield this.wait(0.16); } yield this.wait(0.3);
    g.props.open(o, g); this.flag('gate:bosque'); g.emit('spikes', p, { r: 7, kind: 'seca' }); g.emit('door', p, { kind: 'raices' }); yield this.wait(2.2); this.shot = null;
    yield this.narr('Al otro lado no se oye ninguna risa. Solo huele a rosas, tanto que da un poco de miedo.'); yield this.fencer('Tomad mi amuleto. Es una espina de la primera rosa que creció ahí dentro. Mientras la llevéis, las zarzas os toman por zarza, y el Ojo también.'); yield* this.hang('espinoso'); yield this.fencer('Se llevó a mi hermano por ahí. Va en una jaula, colgando de una escoba. Os espero en la linde.'); this.say('banner', 'El sendero está abierto|Más allá del Claro, el Bosque espinoso'); this.checkQuests();
  }
  /** El campamento del Esgrimista, en la Linde. */
  private *camp(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, 'fencer', n.id), k = this.count('raiz:');
    if (this.flag('linde')) {
      yield say('Su guarida está arriba del todo. La puerta es de zarza viva, y la sujetan tres corazones repartidos por el bosque.'); yield say('He cortado uno once veces. Rebrota mientras envaino.'); yield this.smith('¿Y si lo quemamos?'); yield say('Eso pensé. Las rosas rojas que humean son de brasa: un golpe y prenden lo que tengan cerca. El fuego pasa de zarza en zarza.');
      yield say('Solo hay que conseguir que llegue hasta el corazón. Y no estar en medio. Lo digo por experiencia.'); this.tip('brasa'); return;
    }
    yield say(k ? `${k === 1 ? 'Ha caído uno' : 'Han caído dos'}. Lo he notado en las botas: el suelo ha dejado de tirar.` : 'El primero está en el Claro de las zarzas, aquí mismo, hacia el este. Lo guardan. Todo lo que vale la pena está guardado.'); yield say('Si un rosal respira, no es un rosal. Moveos de lado cuando lance la liana. O cortadla.');
  }
  private *porch(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, 'fencer', n.id); if (this.flag('cima_habla')) { yield say('Es aquí. Llevo un año ensayando qué decirle y ahora solo me sale «hola».'); yield say('Ella está en su casa, al fondo del claro. He entrado once veces y once veces he salido por debajo de la puerta. La casa encoge a quien no le han invitado.'); yield say('Y dentro hay un gato. Conmigo ya no juega: dice que siempre hago lo mismo. Probad vosotros. Yo guardo la puerta.'); yield say('Cuando la saquéis: vuela alto, pero la jaula cuelga bajo. Si la golpeáis, mi hermano hará el resto. Sabe morder.'); return; }
    yield say(this.has('guarida_fin') ? 'Con los tres enteros y la cabeza fría. Cuando se lance en picado, su escoba brilla un instante. Ahí.' : 'Sigo aquí. Si oís ronronear, corred.');
  }
  /** Un corazón de zarza menos; con el tercero se abre la puerta de la cima. */
  rootBurnt(o: Prop): void {
    this.flag('raiz:' + o.def.id); const n = this.count('raiz:'); for (const e of this.g.enemies) if (e.spawn.unless === 'raiz:' + o.def.id && !e.dead) { e.takeDamage(1, { x: 0, z: 0 }, 0, this.g, { source: 'brasa' }); }
    this.g.player.mana = this.g.player.maxMana; this.say('banner', n < 3 ? `Un corazón de zarza, ceniza|${n} de 3. En la cima, algo se afloja` : 'Los tres corazones, ceniza|La puerta de la cima se deshace'); this.checkQuests(); this.save(); if (n >= 3) this.play(this.thornDoor());
  }
  private *thornDoor(): Scene {
    const g = this.g, o = g.props.get('thorndoor', 'cima')!, p = o.pos; yield this.wait(1.2); this.shot = { pos: { x: p.x - 5, y: p.y + 6, z: p.z - 17 }, look: { x: p.x, y: p.y + 4, z: p.z }, cut: true }; yield this.wait(1); g.props.open(o, g); this.flag('gate:cima'); g.emit('spikes', p, { r: 5, kind: 'seca' }); g.emit('door', p, { kind: 'raices' }); yield this.wait(2.2); this.shot = null;
    yield this.line('Una voz, arriba', 'Tres corazones. Tres. ¿Sabéis lo que tarda en crecer un corazón?', 'witch', null); this.say('banner', 'La guarida está abierta|El Esgrimista os espera en la puerta');
  }
  /** La bruja ha aparecido. Devuelve true si la escena se encarga de empezar la pelea. */
  witchHere(w: Witch): boolean { if (this.scene) return false; this.play(this.witchIntro(w)); return true; }
  private *witchIntro(w: Witch): Scene {
    const g = this.g, p = g.player.pos, c = w.pos, first = this.flag('bruja_vista'), a = yawOf(p.x - c.x, p.z - c.z), dx = Math.sin(a), dz = Math.cos(a); w.yaw = a; for (let i = 0; i < 40; i++) w.hang(0.05);
    this.stage.voice = { ...c }; this.shot = { pos: { x: c.x + dx * 6.4 + dz * 2.6, y: c.y - 0.6, z: c.z + dz * 6.4 - dx * 2.6 }, look: { x: c.x, y: c.y + 0.4, z: c.z }, cut: true, reply: true }; g.emit('howl', w.center, { kind: 'bruja' }); yield this.wait(0.9);
    if (first) {
      yield this.witchy('Visitas en mi rosaleda. Y el elfo otra vez. ¿No te cansas de perder?'); yield this.fencer('Devolvedme a mi hermano.'); yield this.witchy('¿Este? Chilla toda la noche y se me come las cintas. Venid a quitármelo, si podéis con mis espinas.'); yield this.fencer('Yo os cubro. Vosotros, a la jaula.'); yield this.hero('Acabemos con esto.');
    } else yield this.witchy('¿Otra vez? Acababa de barrer.');
    this.shot = null; w.begin(g, !this.has('esgrimista_une')); this.tip('bruja');
  }
  /** Sin vida, pero no vencida: el final se cuenta aquí. */
  witchDown(w: Witch): void { this.g.enemies = this.g.enemies.filter((e) => { const gone = e !== w && e !== w.cage && e.spawn.arena === w.spawn.arena; if (gone) { e.lost = true; e.thaw(); this.g.physics.remove(e.capsule); this.g.emit('fizzle', e.center, { color: '#ffb0c8' }); } return !gone; }); w.ally = null; this.g.setLock(null); if (this.g.player.dead) return; this.g.player.reviveAll(0.5); this.play(this.witchEnd(w)); }
  private *witchEnd(w: Witch): Scene {
    w.speech = null; w.flash = 0; w.lean = 0; if (w.cage) w.cage.shake = 0;
    const g = this.g, p = g.player, h = w.home, F: NonNullable<Witch['finale']> = (w.finale = { ball: 0, fallen: false, burn: 0, gone: false, cage: null, open: false }), knows = this.has('lino_fin'), G = (t: number, f: (k: number) => void): Step => { let q = 0; return (dt) => { this.dialog = null; q = Math.min(1, q + dt / t); f(q); w.t += dt; w.hang(dt); return q >= 1; }; };
    const from = { ...w.pos }, to = { x: h.x, y: h.y + 5.4, z: h.z }, a = yawOf(p.pos.x - h.x, p.pos.z - h.z), sx = Math.sin(a), sz = Math.cos(a); w.yaw = a; this.shot = { pos: { x: p.pos.x + sx * 5 + sz * 3.4, y: p.pos.y + 2.4, z: p.pos.z + sz * 5 - sx * 3.4 }, look: { x: (p.pos.x + h.x) / 2, y: h.y + 3, z: (p.pos.z + h.z) / 2 }, cut: true };
    g.emit('howl', w.center, { kind: 'bruja' }); yield G(0.9, (k) => { const s = k * k * (3 - 2 * k); for (const q of ['x', 'y', 'z'] as const) w.pos[q] = from[q] + (to[q] - from[q]) * s; }); yield this.witchy('No… Mis rosas. Mi bosque. Si caigo yo, caeréis conmigo.');
    g.emit('whip', p.center, { kind: 'liana' }); yield G(0.6, (k) => { this.bound = k; }); yield this.hero('¡No puedo moverme!'); yield this.witchy('¡Arded con vuestras espinas!'); this.shot = { pos: { x: h.x + sx * 9 + sz * 5, y: h.y + 3.2, z: h.z + sz * 9 - sx * 5 }, look: { x: h.x, y: h.y + 7, z: h.z }, cut: true };
    let puff = 0; yield G(2.2, (k) => { F.ball = 0.3 + k * 2.3; if (k > puff) { puff += 0.18; g.emit('ember', { x: w.pos.x, y: w.pos.y + 3.4, z: w.pos.z }, { a: 2 }); g.emit('fire', w.center); } });
    const f = new FencerAlly(g, { type: 'fencer', x: h.x - sz * 13, z: h.z + sx * 13, y: h.y, arena: w.spawn.arena, summoned: true, elite: true }), o = { ...f.pos }; f.witch = w; f.flying = true; f.state = 'load'; f.yaw = yawOf(h.x - o.x, h.z - o.z); g.enemies.push(f); yield this.fencer('¡Ni una chispa más!'); f.state = 'lunge'; g.emit('dash', f.center, { kind: 'enemy' });
    yield G(0.26, (k) => { f.pos.x = o.x + (w.pos.x - o.x) * k * 0.93; f.pos.z = o.z + (w.pos.z - o.z) * k * 0.93; f.pos.y = o.y + (w.pos.y - o.y) * k; }); F.ball = 0; g.emit('phantom', w.center, { r: 3.4 }); g.emit('blast', { ...w.pos, y: w.pos.y + 3 }, { r: 5, kind: 'fuego' }); g.emit('text', w.center, { text: '¡Estocada!', color: '#7ad8ff' }); yield this.wait(0.5);
    F.fallen = true; w.state = 'fallen'; F.cage = { x: h.x + sz * 2.6, y: h.y, z: h.z - sx * 2.6 }; f.state = 'recover'; const wy = w.pos.y, fy = f.pos.y; yield G(0.55, (k) => { w.pos.y = wy + (h.y - wy) * k * k; f.pos.y = fy + (h.y - fy) * k * k; }); g.emit('slam', w.pos, { r: 2.6, kind: 'suelo' }); f.state = 'chase'; f.flying = false; this.shot = { pos: { x: h.x + sx * 5.4 + sz * 2, y: h.y + 1.7, z: h.z + sz * 5.4 - sx * 2 }, look: { x: h.x, y: h.y + 0.9, z: h.z }, cut: true, reply: true }; this.stage.voice = { ...h }; yield this.wait(0.8);
    if (knows) { yield this.hero('Rosaura.'); yield this.witchy('…Hacía cuarenta años que nadie me llamaba así.'); yield this.hero('Hemos llevado el caballito a su sitio. Y la cinta, y la peonza, y la carta.'); yield this.witchy('Los dejé donde él jugaba. Para que los encontrara al volver.'); yield this.witchy('Regadlas. Por las mañanas. A él le gustaban abiertas.'); } else { yield this.witchy('No… mis… rosas…'); }
    g.emit('burn', w.center, { r: 1.4 }); yield G(1.9, (k) => { F.burn = k; }); F.gone = true; g.emit('pop', w.center, { r: 1.6, kind: 'petalos' }); const hat = g.props.get('hat', 'bruja'); if (hat) hat.set(true); yield this.wait(0.7);
    yield G(0.5, (k) => { this.bound = 1 - k; }); g.emit('spikes', p.pos, { r: 1.6, kind: 'seca' }); yield this.narr('Las zarzas del bosque se marchitan de golpe. Hasta el muro que cerraba el camino al Pueblo de las Rosas.'); const door = g.props.get('thorndoor', 'rosas')!; g.props.open(door, g); this.flag('gate:rosas');
    F.open = true; const c = F.cage!; g.emit('pop', { ...c, y: c.y + 0.8 }, { r: 1.3, kind: 'petalos' }); g.emit('fairies', c); f.dead = f.lost = true; this.reunion = true; const kid = g.level.npcs.find((n) => n.id === 'cardo_cima')!; this.shot = null; this.partner = kid; yield this.wait(0.9);
    yield this.kid('¿Hermano? Creí que se me iba a olvidar mi nombre. Llegué a contestar a «queso».'); yield this.fencer('Cardo. Estás bien. …Estás bien.'); yield this.kid('He mordido una escoba.'); yield this.fencer('Lo he visto. Ha sido una mordida excelente.'); yield this.mage('Tiene un pelo de bigote aquí.'); yield this.kid('Ese me lo quedo.');
    yield this.fencer('Os debo la vida de mi hermano. Él sabe volver a casa, y el camino ya está abierto.'); yield this.fencer('Mi espada va con vosotros. La escoba, también: se ha quedado sin dueña y no me gusta ver nada abandonado.'); yield this.hero('Bienvenido.');
    this.reunion = false; this.flag('esgrimista_une'); w.dead = true; if (w.cage) w.cage.dead = w.cage.lost = true; g.emit('swap', p.center, { kind: 'esgrimista' }); this.say('banner', 'El Esgrimista se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('esgrimista'); this.finishWoods();
  }
  /** Un recuerdo de Lino, el hijo de la bruja. */
  private *keepsake(o: Prop): Scene { o.set(true); this.flag('recuerdo:' + o.def.id); this.flag('q_lino'); const n = this.count('recuerdo:'); this.g.emit('pickup', { ...o.pos, y: o.pos.y + 0.8 }, { kind: 'page' }); for (const t of MEMORY_TEXT[o.def.id]) yield this.narr(t); this.say('toast', `Recuerdo ${n} de ${MEMORIES}`); }
  private *tomb(o: Prop): Scene {
    const n = this.count('recuerdo:'); if (this.has('lino_fin')) { yield this.narr('Los cuatro recuerdos siguen aquí, uno junto a otro. Alguien ha regado.'); return; }
    if (n < MEMORIES) { yield this.narr('«Lino. Se fue a la guerra con ocho rosas en la mochila». No hay fecha de vuelta.'); yield this.narr('La tierra está hundida delante de la losa, como si alguien se hubiera sentado ahí muchas veces.'); if (this.flag('q_lino')) yield this.hero('Falta algo. Parece un sitio hecho para dejar cosas.'); return; }
    const p = o.pos; this.shot = { pos: { x: p.x + 3.2, y: p.y + 2.1, z: p.z + 3.4 }, look: { x: p.x, y: p.y + 0.5, z: p.z }, cut: true }; yield this.wait(0.5); o.set(true); for (let i = 0; i < 4; i++) { this.g.emit('pop', { x: p.x - 0.7 + i * 0.45, y: p.y + 0.4, z: p.z + 0.7 }, { r: 0.4, kind: 'petalos' }); yield this.wait(0.35); }
    yield this.narr('El caballito, la cinta, la peonza y la carta. Durante un momento, el bosque entero deja de moverse.'); yield this.narr('La bruja no siempre fue bruja. Plantó la primera rosa para un hijo que no volvió de la guerra.'); this.shot = null; if (!this.has('arena:bruja')) yield this.hero('Rosaura. Se llamaba Rosaura.');
    this.flag('lino_fin'); this.data.taken['gem:lino'] = true; this.data.coins += 60; this.g.emit('pickup', this.g.player.center, { kind: 'gem' }); this.say('banner', 'Gema estelar|Estaba bajo la losa, envuelta en una hoja. Paga una mejora entera'); this.finishWoods();
  }
  private *rosebush(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has;
    if (!h('espina')) { yield say('Una hoja élfica no se forja: se templa con savia de rosal. Y con paciencia, que es lo que menos crece por aquí.'); yield say('El Esgrimista fue mi mejor alumno. Demasiado impaciente, pero rápido como una espina al viento.'); if (h('esgrimista_une')) yield this.fencer('Estoy aquí mismo, maestra.'); yield say('Ya lo sé. Por eso lo digo.'); this.flag('espina'); } else yield say('El rosal tiene savia de sobra. Llevaba meses sin nadie a quien templar.');
    if (this.flag('rosas_visto')) { this.checkQuests(); this.finishWoods(); } yield this.ask(n.name, '¿Templamos la ropera?', ['Mejorar', 'Ahora no'], n.voice!, n.id); if (this.choice === 0) this.request = 'temper';
  }
  private finishWoods(): void {
    if (!(this.has('esgrimista_une') && this.has('rosas_visto') && this.has('lino_fin')) || !this.flag('espinoso_fin')) return;
    this.say('banner', 'Bosque espinoso: florece|Ya sois siete. En la Rosaleda, alguien riega cada mañana.'); this.due = 'El Ojo mira hacia la cima. Por primera vez en cuarenta años, ahí arriba no hay nadie que le devuelva la mirada.'; this.save();
  }
  // --- Fragua enana y Volcán ---
  private smithDwarf = (text: string) => this.line('Maese Brok', text, 'dwarf', 'brok');
  private wolf = (text: string) => this.line('Lobo-Dragón', text, 'wolfdragon', 'lobo');
  private *brok(): Scene {
    const h = this.has, g = this.g, say = this.smithDwarf;
    if (h('fragua_viva')) { if (h('lobo_une') && this.flag('brok_lobo')) { yield say('Así que tú eres el que gritaba.'); yield this.wolf('Tenía motivos.'); yield say('No digo que no. Digo que se te oía desde la taberna.'); return; } yield say(h('crias_fin') ? 'Hoy ha encendido la fragua una de las crías de Runa. Se ha quemado la cola. Está orgullosísima.' : 'El fuego aguanta. Mi abuelo diría que le falta tiro. Mi abuelo siempre decía que le faltaba tiro.'); yield say('Si traéis algo que afilar, el yunque está ahí. Y si no, también.'); return; }
    if (h('arena:lagarto')) { yield* this.forgeLit(); return; }
    if (h('gate:mina')) { yield say(h('amulet_magma') ? 'Ese brillo. Son las botas de mi abuelo… en piedra. Con eso enfriáis cualquier tapón. Buscad la grieta del oeste, abajo del todo: donde ronca.' : 'La Cámara está arriba, al oeste. Primero la galería, luego el pasillo de los gólems. Son lentos. No os fiéis: cuando caen, estallan.'); if (h('amulet_magma')) yield say('Y si coge aire, dadle agua. Mucha y en la boca. Es lo que hacíamos cuando era pequeño y se atragantaba.'); return; }
    if (!h('q_mina')) {
      yield say('Quietos. ¿Habéis sido vosotros los del «pum»?'); yield this.smith('Mecha corta, carga hueca. Perdón por la pared.'); yield say('Tres semanas llevábamos picándola. …Buena carga.');
      yield say('Soy Brok. Esto es la Fragua enana, aunque ahora mismo solo es un sitio lleno de yunques fríos. Por ese canal bajaba lava. Ya no baja nada.'); yield say('Los lagartos de fuego eran mansos. Los criábamos para encender la fragua. Hasta que el Ojo los miró.');
      yield say('Hay uno enorme, gordo como un barril, escondido por las cuevas del oeste. Se ha tumbado encima de la vena. Cuando se enfada, embiste las paredes y se cae el techo.'); yield say('Hace tres días pasó un tipo pelirrojo con cuernos, gritando que iba a darle su merecido al lagarto gordo. No ha salido.'); this.flag('q_mina');
    } else yield say('La puerta sigue atrancada. Y vosotros seguís aquí. Una de las dos cosas tiene arreglo.');
    yield this.ask('Maese Brok', 'Puedo abriros la mina. Lo de dentro ya es cosa vuestra.', ['Abrid la puerta', 'Ahora no'], 'dwarf', 'brok'); if (this.choice === 1) { yield say('Sensato. Aquí estaré, golpeando cosas frías.'); return; }
    const d = g.props.get('minedoor', 'mina')!, p = d.pos; this.partner = null; this.shot = { pos: { x: p.x + 8, y: p.y + 3.4, z: p.z + 15 }, look: { x: p.x, y: p.y + 4, z: p.z }, cut: true }; yield this.wait(0.7); g.props.open(d, g); this.flag('gate:mina'); g.emit('door', p, { kind: 'raices' }); g.emit('quake', p, { r: 3 }); yield this.wait(2.4); this.shot = null; this.partner = g.level.npcs.find((n) => n.id === 'brok')!;
    yield say('Para llegar adonde duerme hay que enfriar magma, y eso no se hace soplando. Mi abuelo tenía un amuleto. Lo dejó en su Cámara, arriba, pasado el pasillo de los gólems.'); yield say('Era un hombre muy ordenado. Se murió con todo en su sitio.'); this.say('banner', 'La mina está abierta|Al otro lado, el volcán está hueco');
  }
  /** La vena está libre: la lava vuelve al canal y el pueblo, al trabajo. */
  private *forgeLit(): Scene {
    const g = this.g, say = this.smithDwarf, w = g.level.buildings.find((b) => b.type === 'dwarfforge')!; yield say('Lo he notado en los pies. La montaña ha tosido.'); yield this.hero('El lagarto ya no taponará nada.'); yield say('Se llamaba Tostón. De pequeño le daba carbón por la reja, y él me encendía la pipa.'); yield say('…Bueno. Callaos todos un momento.');
    this.partner = null; this.shot = { pos: { x: w.x + 24, y: w.y + 9, z: w.z + 17 }, look: { x: w.x + 7, y: w.y + 3.5, z: w.z - 8 }, cut: true }; yield this.wait(1); this.flag('fragua_viva'); g.emit('omen', w); yield this.wait(1.6); g.emit('fire', { x: w.x, y: w.y + 2, z: w.z }, { kind: 'fragua' }); g.emit('lantern', { x: w.x, y: w.y + 3, z: w.z }, { r: 14, kind: 'fuente' }); yield this.wait(1.4);
    yield this.narr('La lava baja por el canal, despacio, como quien vuelve tarde a casa y no quiere despertar a nadie. Suena un martillo. Luego, todos.'); this.shot = null; this.partner = g.level.npcs.find((n) => n.id === 'brok')!; yield say('Ha contestado.'); yield say('El yunque es vuestro cuando queráis. Espadas, ganchos, garras… lo que traigáis.');
    this.data.coins += 160; this.data.shards = Math.min(C.shop.shardMax, this.data.shards + 1); this.apply(); g.player.hp = g.player.maxHp; this.say('banner', `La Fragua vuelve a arder|160 monedas y vida máxima +${C.shop.shardHp} · Yunque de Brok disponible`); this.finishForge();
  }
  private *keeperOfLizards(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, k = Object.keys(HATCH).length, q = this.count('cria:');
    if (h('crias_fin')) { yield say(h('arena:lagarto') ? 'No me contéis cómo fue. Lo de Tostón. Decidme solo que no estaba solo.' : 'Duermen los cuatro en un montón. Humean un poco. Es que sueñan.'); yield say('El Ojo solo se lleva a los que se sienten solos. Es una teoría. A estos no los pienso dejar solos nunca.'); return; }
    if (q >= k) {
      yield say('¿Eso que se te mueve en la mochila…?'); this.partner = null; const c = spotOf(this.g, 'criadero'); this.shot = { pos: { x: c.x - 6, y: c.y + 4.2, z: c.z + 7.5 }, look: { x: c.x, y: c.y + 0.6, z: c.z }, cut: true }; this.flag('crias_fin'); for (let i = 0; i < k; i++) { this.g.emit('pop', { x: c.x - 1.8 + i * 1.2, y: c.y + 0.5, z: c.z }, { r: 0.6, kind: 'brasas' }); yield this.wait(0.45); } yield this.wait(0.8); this.shot = null; this.partner = n;
      yield say('Chispa, Tizón, Brasa, Hollín. …Y todos con los ojos redondos. Mirad. Redondos.'); yield say('Tomad. Lo guardaba para una emergencia, y se me ha acabado la emergencia.'); this.data.coins += 60; this.treasure('heart', 'crias'); this.finishForge(); return;
    }
    if (h('q_crias') || q > 0) { this.flag('q_crias'); yield say(q ? `${q} de ${k}. Os huelo el hollín desde aquí. Falta${k - q > 1 ? 'n' : ''} ${Object.entries(HATCH).filter(([i]) => !h('cria:' + i)).map(([, v]) => v.name).join(' y ')}.` : 'Les gustan los sitios calientes y que nadie grite. En este pueblo, lo segundo es difícil.'); return; }
    yield say('La noche que miró el Ojo se me escaparon cuatro. Son crías: no les ha dado tiempo a volverse malas.'); yield say('Chispa, Tizón, Brasa y Hollín. Chispa anda por la Ladera de ceniza y Tizón, por el Campo de obsidiana. Los otros dos se metieron en el volcán.'); yield say('Si los veis, no corráis. Agachaos y tended la mano. Deciden ellos.'); this.flag('q_crias'); this.tip('crias');
  }
  private *hatchling(o: Prop): Scene {
    const id = o.def.id; this.partner = null; this.g.player.yaw = yawOf(o.pos.x - this.g.player.pos.x, o.pos.z - this.g.player.pos.z); yield this.wait(0.35); this.g.emit('pop', { ...o.pos, y: o.pos.y + 0.3 }, { r: 0.4, kind: 'brasas' }); yield this.narr({ chispa: 'Chispa te huele los dedos, estornuda una brasa y se te sube a la mochila.', tizon: 'Tizón finge ser una piedra. Lo hace fatal. Cuando dejas de mirar, se te sube a la mochila.', brasa: 'Brasa decide que vales, se te enrosca en el cuello y se queda dormida.', hollin: 'Hollín llevaba un buen rato siguiéndoos. Creía que nadie se había dado cuenta.' }[id]!);
    o.set(true); this.flag('cria:' + id); this.flag('q_crias'); this.g.emit('pickup', { ...o.pos, y: o.pos.y + 0.6 }, { kind: 'page' }); const n = this.count('cria:'), k = Object.keys(HATCH).length; this.say('toast', `${HATCH[id].name} (${n}/${k})${n >= k ? ' · Llévaselas a Runa' : ''}`);
  }
  private *railman(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has;
    if (h('vagoneta_fin')) { yield say('Cinco de cinco. Lo he puesto por escrito, y eso que no sé escribir.'); yield say('Si os aburrís, la vagoneta también funciona al revés.'); return; }
    if (h('vagoneta_5')) { yield say('¿Los cinco? ¿En un viaje? ¿Y seguís teniendo todos los dedos?'); this.flag('vagoneta_fin'); this.data.taken['gem:tolva'] = true; this.g.emit('pickup', this.g.player.center, { kind: 'gem' }); yield this.wait(0.7); this.say('banner', 'Gema estelar|Tolva la usaba de pisapapeles. Paga una mejora entera'); yield say('Esto lo encontré picando. Brilla, pero no corta. A vosotros os servirá de algo.'); return; }
    if (!h('q_vagoneta')) { yield say('Esa pared la iba a terminar yo el jueves.'); yield say('Os perdono si me hacéis un favor. En la Boca del volcán está mi vagoneta. Da media vuelta al cráter, y por el camino hay cinco faroles míos. Hay que comprobar que siguen ahí.'); yield say('Se comprueba pegándoles. Faltan tres trozos de vía, pero si saltas, ni se nota.'); this.flag('q_vagoneta'); return; }
    yield say(h('gate:mina') ? 'Los cinco en el mismo viaje, ¿eh? Si no, no es una inspección: es un paseo.' : 'La vagoneta está dentro. Que Brok os abra la mina. Decidle que vais de mi parte. O mejor, no.');
  }
  private board(dir: 1 | -1): void { const p = this.g.player; p.halt(this.g); p.cart = new Cart(dir); this.g.setLock(null); this.g.emit('cart', p.pos, { kind: 'sale' }); this.tip('vagoneta'); }
  /** Fin de un viaje: cuántos faroles ha golpeado. */
  cartDone(n: number): void { if (n >= LAMPS.length && this.flag('vagoneta_5')) { this.flag('q_vagoneta'); this.say('toast', 'Los cinco faroles, en un solo viaje. Díselo a Tolva'); this.checkQuests(); this.save(); } else if (n) this.say('toast', `Faroles: ${n} de ${LAMPS.length}`); }
  /** Cae del techo, listo para la pelea… que ya ha terminado. */
  private *wolfScene(): Scene {
    const g = this.g, p = g.player, n = g.level.npcs.find((k) => k.id === 'lobo')!, a = this.arenaSpot('lagarto')!, dx = n.x - a.x, dz = n.z - a.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; p.hp = Math.max(p.hp, p.maxHp * 0.5); yield this.wait(0.8);
    this.shot = { pos: { x: n.x + uz * 7 + ux * 3, y: n.y + 2.2, z: n.z - ux * 7 + uz * 3 }, look: { x: n.x, y: n.y + 1.6, z: n.z }, cut: true }; yield this.wait(0.5); this.wolfHere = true; this.wolfT = 0; g.emit('break', { x: n.x, y: n.y + 9, z: n.z }, { r: 2, kind: 'rubble' }); yield this.wait(0.55); g.emit('slam', n, { r: 3, kind: 'suelo' }); g.emit('blast', { x: n.x, y: n.y + 0.4, z: n.z }, { r: 3, kind: 'fuego' }); yield this.wait(0.5); g.emit('howl', { x: n.x, y: n.y + 1.6, z: n.z }, { kind: 'lobodragon', text: '¡AUUUUU!' }); yield this.wait(0.9);
    yield this.wolf('¡Ahora sí vas a pagar por lo que hiciste!'); for (let i = 0; i < 3; i++) { this.g.emit('text', { x: n.x, y: n.y + 2.4, z: n.z }, { text: '¿…?', color: '#ffb35a' }); yield this.wait(0.55); } this.shot = null; this.partner = n; yield this.wolf('¿Dónde…? ¿Eso de ahí, bajo las piedras, es él?');
    yield this.smith('Ya no se levantará. Nos ha costado, pero ya no se levantará.'); yield this.wolf('Tres días siguiéndolo por estas cuevas. Quemó la aldea de mi clan antes de esconderse aquí.'); yield this.mage('No era él del todo. Lo había mirado el Ojo.'); yield this.wolf('Eso me dijeron. No ayuda tanto como la gente cree.');
    yield this.wolf('¿Ese es el amuleto de los enanos? Lo buscaba para llegar hasta la bestia. Acabé bajando por la chimenea, a garra limpia.'); yield this.wolf('En vuestras manos estará bien. Mejor que en las mías, probablemente.'); yield this.hero('Ya no hará daño a nadie más. ¿Vienes con nosotros? Hay muchos como él ahí fuera. Y uno que los mira a todos.');
    yield this.wolf('De acuerdo. El Lobo-Dragón va con vosotros… pero la próxima bestia la abato yo.'); this.wolfHere = false; this.flag('lobo_une'); g.emit('swap', p.center, { kind: 'lobodragon' }); this.say('banner', 'El Lobo-Dragón se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('lobodragon'); this.finishForge(); yield* this.crackOpens();
  }
  /** Segundos desde que cayó del techo (para dibujar la caída). */ wolfT = 0;
  /** Sunny, colgada de su loro (solo durante su escena), y desde cuándo. */ sunnyHere = false; sunnyT = 0; private lid: (() => void) | null = null; /** La escotilla de cubierta está cerrada: hay pelea arriba. */ get hatch(): boolean { return !!this.lid; } /** El barco ya es de Sunny. */ get sailed(): boolean { return this.has('sunny_une'); }
  private finishForge(): void {
    if (!(this.has('lobo_une') && this.has('fragua_viva') && this.has('crias_fin')) || !this.flag('fragua_fin')) return;
    this.say('banner', 'Fragua enana: encendida|Ya sois ocho. De noche, el volcán vuelve a dar luz y no miedo.'); this.due = 'Desde lo alto, el Ojo busca en el volcán algo que mirar. Solo encuentra ventanas encendidas.'; this.save();
  }
  // --- Páramo rocoso ---
  /** El derrumbe del Gran Lagarto ha partido la montaña por el sur. */
  private *crackOpens(): Scene {
    const g = this.g, o = g.props.get('breach', 'brecha'); if (!o || o.on) { this.flag('gate:brecha'); return; } this.partner = null; g.emit('quake', g.player.pos, { r: 6 }); yield this.wait(0.7);
    const p = o.pos; this.shot = { pos: { x: p.x + 13, y: p.y + 4.6, z: p.z - 5 }, look: { x: p.x, y: p.y + 3.4, z: p.z }, cut: true }; yield this.wait(0.8); g.props.open(o, g); this.flag('gate:brecha'); g.emit('break', { ...p, y: p.y + 3 }, { r: 5, kind: 'rubble' }); g.emit('quake', p, { r: 5 }); yield this.wait(1.7); this.shot = null;
    yield this.wolf('¿Oléis eso?'); yield this.mage('Sal. Aquí dentro no hay sal.'); yield this.smith('El lagarto ha partido la montaña de lado a lado. Hay una grieta en la galería de abajo, y al otro lado hace viento.'); this.say('toast', 'Una grieta se ha abierto en la Galería inferior');
  }
  private *saltCarter(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, g = this.g;
    if (h('rueda') && !h('rueda_puesta')) {
      yield say('Mi rueda. Tiene dientes marcados. No voy a preguntar.'); this.partner = null; const c = g.level.buildings.find((b) => b.type === 'saltcart')!; this.shot = { pos: { x: c.x + 8, y: c.y + 3.4, z: c.z + 6 }, look: { x: c.x, y: c.y + 1.2, z: c.z }, cut: true }; yield this.wait(0.7); this.flag('rueda_puesta'); g.emit('cart', { x: c.x, y: c.y + 0.6, z: c.z }, { kind: 'cae' }); yield this.wait(1.2); this.shot = null; this.partner = n;
      yield say('Ahí. Cuatro ruedas. No os hacéis idea de lo que se echa de menos la cuarta.'); this.data.coins += 90; this.say('banner', 'La salinera abre la tienda|90 monedas, y pociones en mitad del páramo'); yield this.wait(0.5); yield say(h('amulet_arena') ? 'Y el camino, libre. Sois lo mejor que me ha pasado desde que descubrí que la sal no caduca.' : 'Lo de la duna que ronca sigue en pie. En pie no: enterrado. Ya me entendéis.'); this.finishMoor(); return;
    }
    if (h('costa_vista')) { yield say('¿Habéis visto el puerto?'); yield this.hero('Había niebla. Y una luz verde que iba y venía.'); yield say('Entonces siguen ahí. Se hundieron hace un mes, en mitad de una fiesta. A la mañana siguiente volvieron a terminarla.'); yield say('No es que hagan daño a nadie. Es que no se van. Y el puerto, con ellos dentro, tampoco vuelve.'); return; }
    if (h('q_rueda')) { yield say(h('rueda_puesta') ? 'La caravana rueda. El camino, no. La duna sigue ahí, y sigue roncando.' : 'La rueda está en lo alto de la tarima de los trolls. La vi brillar desde aquí. La pulo todos los domingos.'); yield say(h('amulet_arena') ? 'Con esa piedra podéis decirle a la arena que se quite. A mí nunca me ha hecho caso.' : 'Y si bajáis a por el Escorpión: cuando se entierre, no os quedéis quietos. Nota los pasos. Y nota, sobre todo, cuando se acaban.'); return; }
    yield say('Alto. Sois… personas. Casi todos. Perdonad, llevo nueve días hablando con la sal.'); yield say('Soy Salmuera. Bajo al puerto, cargo sal, la subo a los enanos. Treinta años, y nunca se me había quedado el carro en tres ruedas.'); yield this.hero('¿Y la cuarta?');
    yield say('Arriba, en la meseta. Se la llevaron los trolls. Con un troll nunca se sabe si está comiendo o celebrando.'); yield this.mage('¿Y por qué no volvéis al puerto?'); yield say('Porque el camino lo tapó una duna. Una duna que se mueve. Y que ronca.'); yield this.smith('Las dunas no roncan.');
    yield say('Esta sí. Debajo hay un Escorpión como una casa. Nada por la arena como si todavía fuera agua.'); yield say('Duerme encima de una piedra que brilla. Dicen que esa piedra manda sobre la arena. Digo yo que por eso manda él.');
    this.flag('q_rueda'); yield this.ask(n.name, 'Traedme la rueda y abro la tienda. Traedme el camino y os invito a marisco.', ['Las dos cosas', 'Veremos'], n.voice!, n.id); yield say(this.choice === 0 ? 'Así me gusta. Con hambre.' : '«Veremos». Eso dijo el último. Era muy prudente. Se lo llevó un águila.');
  }
  private *stoneReader(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, q = this.count('caracola:'), k = Object.keys(SHELLS).length;
    if (h('caracolas_fin')) { yield say('Estoy escribiendo lo del mar. Voy por la primera frase. Es muy buena: «Se fue».'); yield say('Si lo que huye sigue vivo, lo que se fue puede volver. Apuntadlo. Eso lo he leído en una piedra, y las piedras no mienten: les da pereza.'); return; }
    if (q >= k) {
      yield say('Las cinco. Contadme. Despacio, que apunto.'); yield this.mage('Había barcos y ballenas. Alguien vio en el cielo una luna que no era la luna.'); yield this.hero('Y el mar contuvo la respiración. Y se marchó.'); yield say('Lo miró una vez, y se fue.');
      yield say('Yo creía que venía a estudiar cómo se muere un mar. Y resulta que no se murió: salió corriendo.'); yield say('Hasta algo tan grande tuvo miedo. Tranquiliza un poco, ¿verdad? No es que nosotros seamos pequeños.'); this.flag('caracolas_fin'); this.data.coins += 60; this.treasure('heart', 'caracolas'); yield this.wait(0.5); yield say('Tomad. Estaba dentro de la más vieja. Late. No me parecía bien ponerle una etiqueta.'); this.finishMoor(); return;
    }
    if (h('q_caracolas')) { yield say(q ? `${q} de ${k}. No me lo contéis a trozos: cuando estén todas.` : 'Las caracolas buenas pesan más de lo que deberían. Es el agua.'); yield say(h('gate:costa') ? 'La de la cala tiene que ser la mejor. Es la que se quedó más cerca.' : 'Una está al otro lado de la muralla, en la costa. Las demás, a este.'); return; }
    yield say('No piséis eso. Ni eso. Eso sí: es una piedra normal.'); yield say('Soy Caliza. Leo piedras. Todo esto era el fondo de un mar. Ese barco no llegó aquí por tierra.'); yield this.mage('¿Se secó?');
    yield say('Un mar que se seca deja barro y peces tristes. Aquí no hay ni uno. No se secó. Se fue. De golpe, como quien ve algo y echa a correr.'); yield this.hero('¿Qué vio?'); yield say('…Mirad para arriba y adivinad.');
    yield say('Hay caracolas que todavía lo guardan. Cinco, si no me fallan las cuentas. Acercáoslas a la oreja y contadme qué dicen.'); this.flag('q_caracolas');
  }
  /** Lo que guarda cada caracola, por orden de escucha. */
  private static SEA = ['«…olas. Y, debajo, alguien tararea una canción de puerto y se equivoca siempre en la misma nota…»', '«…olas. Una ballena pequeña llama. Una ballena muy grande contesta…»', '«…muchas voces en una cubierta. “¿Eso es la luna?”. Y otra, más bajito: “La luna está allí”…»', '«…nada. El mar entero, de punta a punta, contiene la respiración…»', '«…un ruido larguísimo hacia el sur. No es una ola que viene. Es una que se marcha…»'];
  private *listen(o: Prop): Scene { this.partner = null; this.g.player.yaw = yawOf(o.pos.x - this.g.player.pos.x, o.pos.z - this.g.player.pos.z); this.g.emit('shell', { ...o.pos, y: o.pos.y + 0.6 }); yield this.wait(0.9); const n = this.count('caracola:'); yield this.narr(Story.SEA[n]); o.set(true); this.flag('caracola:' + o.def.id); this.g.emit('pickup', { ...o.pos, y: o.pos.y + 0.6 }, { kind: 'page' }); const k = Object.keys(SHELLS).length; this.say('toast', `Caracola fósil (${n + 1}/${k})${n + 1 >= k ? ' · Cuéntaselo a Caliza' : ''}`); }
  private *skittles(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has;
    if (h('bolos_fin')) { if (h('gate:tumba') && this.flag('grum_abuelo')) { yield say('¿Tú ver al abuelo? ¿Flores bien?'); yield this.hero('Las flores están bien.'); yield say('Grum poner flores cada luna. No decir a otros. Otros decir que troll no llorar.'); yield say('Troll llorar muchísimo. Troll llorar piedras.'); return; } yield say('Canto querer otra. Canto siempre querer otra.'); return; }
    if (h('bolos_10')) { yield say('¡DIEZ! ¡DIEZ! ¡Grum contar dos veces!'); yield say('Toma. Cosa que brilla. Grum encontrar en barriga de… da igual. Grum lavar.'); this.flag('bolos_fin'); this.data.taken['gem:grum'] = true; this.g.emit('pickup', this.g.player.center, { kind: 'gem' }); yield this.wait(0.7); this.say('banner', 'Gema estelar|Estaba limpísima. Paga una mejora entera'); yield say('Volver cuando tú querer. Aquí huesos siempre de pie. Casi siempre.'); return; }
    if (h('q_bolos')) { yield say('Tú pegar a Canto. Canto hacer bola. Huesos caer. Dos tiradas. Grum volver a poner huesos.'); return; }
    yield say('¡No correr! Grum no comer gente. Grum comer cactus. Y una vez, silla.'); yield this.smith('¿Una silla entera?'); yield say('Silla muy seca.'); yield say('Otros trolls pegar. Grum jugar. Otros reírse de Grum. Huesos no reírse. Huesos caerse. Es mejor.');
    yield say('Este Canto. Amigo. Tú dar golpe a Canto, Canto hacer bola y rodar. A Canto gustar. Tirar diez huesos en dos golpes y Grum dar cosa que brilla.'); this.flag('q_bolos');
  }
  /** Fin de una tirada en la bolera. */
  bowled(fallen: number, throws: number): void { if (fallen < 10 || this.has('bolos_10')) return; if (this.has('q_bolos')) { this.flag('bolos_10'); this.say('toast', throws === 1 ? 'Los diez de un golpe. Díselo a Grum' : 'Los diez en dos tiradas. Díselo a Grum'); this.checkQuests(); this.save(); } }
  private *takeWheel(o: Prop): Scene { o.set(true); this.flag('rueda'); this.flag('q_rueda'); this.g.emit('relic', { ...o.pos, y: o.pos.y + 1.2 }); yield this.wait(0.9); this.say('banner', 'La rueda de Salmuera|Los trolls la usaban de mesa. Hay restos de cactus'); }
  /** Primera vez que se ve el mar. */
  private *seaScene(): Scene {
    const g = this.g, m = g.level.props.find((p) => p.id === 'mirador-mar')!; this.partner = null; this.flag('costa_vista'); this.shot = { pos: { x: m.x + 9, y: m.y + 4.4, z: m.z + 5 }, look: { x: m.x - 30, y: m.y - 5, z: m.z + 14 }, cut: true }; yield this.wait(1.6);
    yield this.hero('El mar.'); yield this.mage('Me lo imaginaba más azul.'); yield this.smith('Eso es niebla. Y lo que asoma, barcos. Con las velas puestas y ni una gota de viento.'); g.emit('bell', { x: m.x - 60, y: 6, z: m.z + 40 }, { a: 1 }); yield this.wait(1.1); g.emit('bell', { x: m.x - 60, y: 6, z: m.z + 40 }, { a: 1 }); yield this.wait(1.2);
    if (this.has('lobo_une')) yield this.wolf('Huele a muerto. A muerto contento.'); g.emit('quake', { x: m.x - 60, y: 0, z: m.z + 30 }, { r: 2 }); yield this.wait(0.8); yield this.mage('¿Truenos?'); yield this.smith('No. Pólvora. Mojada, además. Quien dispare ahí abajo no tiene ni idea, o tiene todo el tiempo del mundo.'); yield this.hero('Alguien sigue peleando en ese puerto. O sigue de fiesta.');
    this.shot = null; this.say('banner', 'El mar|Puerto Salitre, bajo la niebla. Todavía no se puede pasar'); this.finishMoor();
  }
  private finishMoor(): void {
    if (!(this.has('amulet_arena') && this.has('rueda_puesta') && this.has('costa_vista') && this.has('caracolas_fin')) || !this.flag('paramo_fin')) return;
    this.say('banner', 'Páramo rocoso: despierto|La caravana de la sal vuelve a rodar. El mar sigue ahí abajo, y no se mueve.'); this.due = 'El Ojo mira el mar. Hace mucho, bastó con eso para que huyera. Esta vez, el mar se queda.'; this.save();
  }
  // --- Puerto Salitre ---
  /** El farol del arco: la niebla se aparta de la luz. */
  private *archScene(o: Prop): Scene {
    const g = this.g, p = o.pos, watch = (t: string) => this.line('Voz en la niebla', t, 'villager', null); this.partner = null; this.stage.voice = { x: p.x - 3, y: p.y + 1, z: p.z };
    yield this.hero('El farol del arco está apagado.'); yield this.smith('Aceite tiene. Lo que no tiene es a nadie que lo encienda.'); yield this.mage('La niebla no se acerca a él. Fijaos: ni apagado.');
    this.shot = { pos: { x: p.x + 12, y: p.y + 3.4, z: p.z - 7 }, look: { x: p.x, y: p.y + 4, z: p.z }, cut: true }; yield this.wait(0.8); this.flag('farol_arco'); g.emit('lantern', { ...p, y: p.y + 5 }, { r: 10, kind: 'farol' }); yield this.wait(1.4);
    yield this.narr('La llama prende a la primera, como si llevara un mes esperando. La niebla se lo piensa… y da un paso atrás.'); yield watch('¡Eh! ¿Quién ha encendido eso?'); yield this.hero('Gente.'); yield watch('¿De la que respira?'); yield this.mage('Casi toda.'); yield watch('Pues pasad. Deprisa. Y sin cantar: si cantáis, contestan.');
    for (const q of g.props.list) if (q.def.kind === 'mist' && (q.def.group ?? q.def.id) === 'puerto' && !q.on) g.props.open(q, g); this.flag('gate:puerto'); g.emit('fizzle', { ...p, y: p.y + 3 }, { kind: 'niebla', color: '#dfe9ea', r: 5 }); yield this.wait(1.8); this.shot = null; this.say('banner', 'El paso del sur está abierto|Al otro lado del istmo, Puerto Salitre');
  }
  /** ¿Se han ido ya los piratas? */ get harborFree(): boolean { return this.has('arena:tiburon'); }
  /** La noche del banquete dura hasta que alguien se sienta a descansar. */ get harborNight(): boolean { return this.has('noche_puerto'); }
  private get clues(): number { return Object.keys(CLUES).filter(this.has).length; }
  private *watchman(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has;
    if (this.sailed && this.flag('vigia_sunny')) { yield say('¿Habéis visto las velas? Treinta años mirando ese mar, y es la primera vez que un barco me saluda.'); yield say('Bueno. Me ha saludado con un cañonazo. Pero con cariño.'); return; }
    if (this.harborNight) { yield say('Tres cañonazos, uno detrás de otro. Ese barco tendría que estar vacío.'); yield say('Y lo peor no son los cañones. Lo peor es que alguien se ha reído.'); return; }
    if (this.harborFree) { yield say('Ni rastro de la niebla. Hoy se ve el faro desde el páramo. Bienvenidos a Puerto Salitre, ahora sí.'); yield say('Por cierto: una chica pelirroja subió al galeón y se pasó una hora gritándole al timón. «¡Muévete!», le decía. El timón, ni caso.'); yield say('Dicen que ese barco solo obedece a quien lleve la insignia del capitán. A mí no me miréis: yo solo vigilo.'); return; }
    if (h('q_puerto')) { yield say(h('diario') ? 'Si volvéis a encender el faro, avisadme. No para nada: para llorar un rato antes de que lo vea nadie.' : 'Siguen bailando. Llevan un mes con la misma canción y se siguen equivocando en la misma nota.'); return; }
    yield say('¡Quietos! Ah… no sois piratas. Perdonad: aquí ya no se fía nadie de nadie.'); yield say('Bienvenidos a Puerto Salitre. O a lo que queda de él: tablones en las puertas y ni un barco que salga del muelle.'); yield this.smith('¿Y esa música?'); yield say('La fiesta. No piséis la plaza si no queréis que os inviten.'); yield this.hero('¿Quién la da?'); yield say('Los muertos.'); yield say('La alcaldesa os lo cuenta mejor. Está en el refugio, detrás de la barricada. Habladle bajito.');
  }
  private *mayor(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, g = this.g;
    if (this.harborFree) { if (!h('amulet_mareas')) { yield* this.tidesScene(n); return; } if (h('arca') && !h('banquete')) { yield* this.lootScene(n); return; } if (!h('arca')) { yield say('El arca está en el fondo, justo debajo del galeón. Sobre agua honda, tomad aire y para abajo.'); yield say('Bueno, tomar aire no hace falta. Es la costumbre.'); return; } if (this.sailed) { yield say('Un barco pirata con un corazón en la vela. Mi abuela no se lo creería. Y mi abuela se lo creía todo.'); yield say('Decidle a la capitana que tiene sitio en este muelle siempre que quiera.'); return; } yield say(this.harborNight ? 'Por favor, tened mucho cuidado. Si veis algo raro en el barco, volved corriendo.' : 'El arca vuelve a estar en el ayuntamiento. Este invierno nadie pasará hambre en Puerto Salitre, y eso os lo debemos.'); return; }
    if (h('q_puerto')) {
      if (h('faro')) { yield say('Lo he visto encenderse desde aquí. La niebla se ha abierto por el viejo muelle. Está ahí. Lo noto en las muelas.'); return; }
      if (h('diario')) { yield say('¿La llave del faro, de marcapáginas? Ese hombre fue mal pirata incluso vivo.'); yield say('Subid al cabo, al oeste. Con luz, la niebla no tendrá dónde esconder ese muelle.'); return; }
      const left = Object.entries(CLUES).filter(([k]) => !h(k)).map(([, v]) => `${v.name}, ${v.where}`); yield say(left.length ? `Al capitán le falta ropa, y a vosotros también. Os falta ${left.join('; ')}.` : 'Sombrero, catalejo y garfio. Dais un poco de miedo. Id a la Aduana y probad con el loro.'); return;
    }
    yield say('Hablad bajo. Si oyen gente viva, la invitan.'); yield this.hero('Salmuera nos habló de una fiesta.'); yield say('Llegó un barco con la niebla. Venían cantando, y no vieron el viejo muelle. Se hundieron en mitad de un brindis.');
    yield say('A la mañana siguiente salieron del agua, azules, y siguieron donde lo habían dejado. Nadie se atrevió a decirles que estaban muertos.'); yield this.mage('El Ojo los miró.'); yield say('Nos miró a todos, hija. Ellos ni se dieron cuenta. Es lo que tiene pasarlo bien.');
    yield say('Pero se llevaron el arca del pueblo, con todo lo ahorrado. Y su capitán es el Pirata domatiburones. Monta un tiburón enorme, y el tiburón lo odia.'); yield say('Hace días que nadie lo ve. Se quedó con la Aduana, y en la puerta hay un loro que solo deja pasar al capitán.'); yield this.smith('Pues habrá que parecerse al capitán.');
    yield say('Siempre llevaba sombrero, catalejo y garfio. Los va dejando por ahí cuando baila: la lonja, el astillero, el rompeolas…');
    yield this.ask(n.name, 'Si alguien echa a esa gente de nuestras aguas, tenemos algo que le pertenece al mar. Y se lo daríamos. ¿Lo haríais?', ['Lo haremos', 'Ahora no'], n.voice!, n.id); if (this.choice === 1) { yield say('Lo entiendo. La fiesta no se va a acabar sin vosotros.'); return; }
    this.flag('q_puerto'); yield say('Gracias. Y si os ofrecen ron, decid que conducís.'); g.emit('swap', g.player.center, { kind: 'equipo' });
  }
  private *takeClue(o: Prop): Scene {
    const id = o.def.id, L: Record<string, [string, string]> = { catalejo: ['El catalejo del capitán', 'Apunta al pueblo. Desde aquí arriba elegía qué saquear, y lo que más miraba era la taberna.'], sombrero: ['El sombrero del capitán', 'Está empapado y tiene un diente de tiburón clavado en el ala. Algo lo mordió con mucha fuerza.'], garfio: ['El garfio del capitán', 'Atado a una caña, en la punta del rompeolas. Como si alguien hubiera intentado pescar algo muy pesado.'] };
    o.set(true); this.flag(id); this.flag('q_puerto'); this.g.emit('relic', { ...o.pos, y: o.pos.y + 1.2 }); yield this.wait(0.9); yield this.hero(L[id][1]); const n = this.clues; if (n >= 3) yield this.smith('Sombrero, catalejo y garfio. Con esto pasamos por el capitán. Al menos ante un loro.'); this.say('banner', `${L[id][0]}|Cosas del capitán: ${n} de 3${n >= 3 ? '. Id a la Aduana' : ''}`);
  }
  private *parrot(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, 'parrot', n.id), h = this.has, g = this.g, o = g.props.get('customs', 'aduana')!;
    if (this.harborFree) { yield say('¡Crrr! ¡Capitán comido! ¡Capitán comido! ¡Se busca capitán!'); yield say('¡Pelirroja! ¡Grita mucho! ¡Trae galletas! ¡Crrr!'); return; }
    if (h('gate:aduana')) { yield say(h('diario') ? '¡Crrr! ¡Capitán en el muelle! ¡En el muelle viejo! ¡Tesoro, tesoro!' : '¡Crrr! ¡Pasa, capitán, pasa!'); return; }
    const k = this.clues; if (k < 3) { yield say('¡Crrr! ¡Alto! ¡Despacho del capitán! ¡Solo entra el capitán!'); yield say('¡El capitán lleva sombrero! ¡Mira por el catalejo! ¡Tiene garfio! ¡Crrr!'); yield this.hero(k ? `Llevamos ${k} de las 3 cosas del capitán. Falta el resto para colarnos.` : 'Así que para pasar hay que parecerse al capitán. Habrá que buscar sus cosas.'); this.flag('q_puerto'); return; }
    yield this.hero('Sombrero. Catalejo. Garfio. Abre: soy el capitán.'); yield say('¡Crrr! ¡Capitán! ¡Estás más bajito!'); yield this.smith('El agua encoge.'); yield say('¡Crrr! ¡Tiene sentido! ¡Pasa, pasa!');
    this.shot = { pos: { x: o.pos.x - 1.6, y: o.pos.y + 2.4, z: o.pos.z - 8 }, look: { x: o.pos.x, y: o.pos.y + 1.8, z: o.pos.z }, cut: true }; yield this.wait(0.4); g.props.open(o, g); this.flag('gate:aduana'); g.emit('door', o.pos, { kind: 'raices' }); yield this.wait(1.4); this.shot = null; this.say('toast', 'La Aduana está abierta');
  }
  private *diary(o: Prop): Scene {
    this.partner = null; const page = (t: string) => this.line('Diario del capitán', t, 'pirate', null); for (const t of DIARY) yield page(t); if (this.has('diario')) return;
    yield this.hero('Así que no está a bordo: está en el viejo muelle, buscando lo que le robó al pueblo.'); yield this.smith('Y esto es la llave del faro. Se la dejó de marcapáginas.'); yield this.mage('Con el faro encendido, la niebla no tendría dónde ponerse.'); o.set(true); this.flag('diario'); this.g.emit('pickup', { ...o.pos, y: o.pos.y + 1.4 }, { kind: 'page' }); this.say('banner', 'La llave del faro|Llevadla al cabo, al oeste del pueblo');
  }
  private *lightUp(o: Prop): Scene {
    const g = this.g, p = o.pos, f = g.level.arenas.find((a) => a.id === 'tiburon')!; this.partner = null;
    if (!this.has('diario')) { yield this.narr('Una linterna de cristal más alta que una persona. Está entera, llena de aceite y cerrada con llave. La cerradura tiene forma de calavera, que es de muy mal gusto en un faro.'); return; }
    yield this.hero('La llave entra. Gira.'); this.shot = { pos: { x: p.x + 11, y: p.y + 5, z: p.z + 12 }, look: { x: p.x, y: p.y + 2.4, z: p.z }, cut: true }; yield this.wait(0.8); o.set(true); this.flag('faro'); g.emit('beacon', { ...p, y: p.y + 2.4 }, { r: 30 }); g.emit('omen', p); yield this.wait(2.4);
    this.shot = { pos: { x: p.x + 4, y: p.y + 7, z: p.z - 9 }, look: { x: f.x, y: 1, z: f.z }, cut: true }; yield this.wait(1.4); const b = g.props.get('fogbank', 'viejo'); b?.set(true); g.emit('fizzle', { x: f.x, y: 4, z: f.z }, { kind: 'niebla', color: '#dfe9ea', r: 12 }); g.emit('howl', { x: f.x, y: 1, z: f.z }, { kind: 'lejos' }); yield this.wait(2.6); this.shot = null;
    yield this.mage('Se ve el mar entero. Y el viejo muelle. Y algo que nada debajo.'); yield this.hero('Con sombrero.'); this.say('banner', 'El faro de Salitre vuelve a arder|La niebla se abre sobre el viejo muelle');
  }
  /** Al tiburón se le acaba la paciencia. */
  sharkEnds(b: SharkPirate): void { this.play(this.sharkScene(b)); }
  private *sharkScene(b: SharkPirate): Scene {
    const g = this.g, p = g.player; this.partner = null; g.projectiles = []; for (const z of g.zones) if (z.hostile) z.dead = true; p.vel = { x: 0, y: 0, z: 0 }; if (p.swim !== null || p.diving || p.tread !== null || !p.onGround || Math.abs(p.pos.x - OLD.x) > OLD.w / 2 - 0.5 || Math.abs(p.pos.z - OLD.z) > OLD.d / 2 - 0.5) { p.toss({ x: 0, y: 0, z: 0 }); p.pos = { x: OLD.x + 4, y: OLD.y + 0.05, z: OLD.z }; } let was = '';
    yield (dt) => {
      const end = b.finale(dt, g), ph = b.ending!.phase, c = b.capt, s = Math.sign(p.pos.x - OLD.x) || 1; if (c) p.yaw = yawOf(c.pos.x - p.pos.x, c.pos.z - p.pos.z); else p.yaw = yawOf(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
      if (ph === 'buck') this.shot = { pos: { x: OLD.x - s * 1.5, y: OLD.y + 3, z: b.pos.z + 8.5 }, look: { x: b.pos.x, y: 1.6, z: b.pos.z }, cut: was !== ph }; else if (ph === 'thrown' && c) this.shot = { pos: { x: c.pose === 'fly' ? OLD.x + s * 6 : OLD.x + s * 2.6, y: OLD.y + 2.2, z: b.pos.z + (c.pose === 'fly' ? 6 : 4.4) }, look: { x: OLD.x - s * 2.8, y: OLD.y + (c.pose === 'fly' ? 1.8 : 1.3), z: b.pos.z }, cut: was !== ph + c.pose.slice(0, 0) }; else if (ph === 'jaws') this.shot = { pos: { x: OLD.x + s * 1, y: OLD.y + 2.6, z: b.home.z + (b.pos.z - b.home.z) + 11 }, look: { x: OLD.x - s * 1.6, y: OLD.y + 2.2, z: b.pos.z }, cut: was !== ph }; else this.shot = { pos: { x: OLD.x - s * 4, y: OLD.y + 6, z: b.pos.z + 5 }, look: { ...b.pos, y: 0 }, cut: was !== ph }; was = ph; return end;
    };
    b.die(g); this.shot = null; yield this.wait(0.5); yield this.hero('…El tiburón se ha cobrado lo suyo.'); yield this.smith('Un final a la altura de cómo vivió. Con el sombrero puesto.'); yield this.hero('Pero el arca del pueblo sigue en el fondo, debajo del barco. Y ahí abajo no aguantamos ni un suspiro.'); yield this.mage('La alcaldesa dijo que tenía algo que le pertenece al mar.');
  }
  /** Sin capitán, la fiesta se acaba. */
  private freeHarbor(): void {
    for (const e of this.g.enemies) if (e.spawn.unless === 'arena:tiburon' && !e.dead) { e.dead = e.lost = true; if (dist2(e.pos, this.g.player.pos) < 60) this.g.emit('fizzle', e.center, { color: '#bfe4ff' }); } for (const c of ['h1', 'h2', 'h3', 'h4', 'h5']) this.flag('camp:' + c); for (const k of Object.keys(CLUES)) this.flag(k); for (const o of this.g.props.of('relic')) if (o.def.id in CLUES) o.on = true;
    this.say('banner', 'La fiesta se ha acabado|La niebla se levanta. La alcaldesa espera en la plaza'); this.checkQuests(); this.save();
  }
  private *tidesScene(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), g = this.g;
    yield say('Sois vosotros. Los piratas se han ido y la niebla se ha levantado. ¿Qué ha pasado ahí fuera?'); yield this.hero('El capitán ya no volverá: su propio tiburón se lo ha tragado. Pero hay una mala noticia…'); yield this.hero('El arca se le cayó por la borda en una tormenta. Está en el fondo, bajo su barco.');
    yield say('Todo lo que el pueblo tenía ahorrado… Aun así, el mar se lleva cosas, y a veces las devuelve.'); yield say('Esto lo encontró mi abuela en la orilla, el día de la marea más alta del siglo. Con él se camina sobre el agua y se bucea como un pez. Es vuestro.');
    this.flag('amulet_mareas'); this.wear('mareas'); this.apply(); g.emit('pickup', g.player.center, { kind: 'amulet' }); yield this.wait(1); this.say('banner', `${AMULETS.mareas.name}|${AMULETS.mareas.text}`); yield this.wait(0.6);
    yield this.mage('No pesa. Es como llevar una ola en el bolsillo.'); yield this.smith('¿Y se puede ir montado?'); yield say('Mi abuela iba en burro.'); yield say('Tened cuidado ahí abajo: algunos ahogados siguen patrullando el fondo. No se enteraron de la fiesta, y menos de que ha terminado.'); this.tip('mareas'); this.tip('regata');
  }
  private *takeArk(o: Prop): Scene {
    o.set(true); this.flag('arca'); this.flag('insignia'); this.g.emit('relic', { ...o.pos, y: o.pos.y + 1.4 }); this.g.emit('bubble', { ...o.pos, y: o.pos.y + 1 }, { kind: 'rafaga' }); yield this.wait(1); yield this.narr('Pesa como un pueblo entero. Enredada en el asa brilla otra cosa: una insignia con un tiburón que pone mala cara.'); this.say('banner', 'El arca de Puerto Salitre|Y la insignia del capitán. Llevadla a la plaza');
  }
  private *lootScene(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), who = (id: string, t: string) => { const k = this.g.level.npcs.find((q) => q.id === id)!; return this.line(k.name, t, k.voice, null); }, g = this.g, L = g.level, sq = L.buildings.find((b) => b.type === 'anchorstone')!;
    yield say('¿Eso es…? ¡El arca de Puerto Salitre!'); yield say('Aquí estaba todo: las redes nuevas, el tejado del faro, la fiesta del verano…'); yield say('Lo hemos hablado entre todos: una parte es para quien nos la ha devuelto. Os la habéis ganado.'); this.data.coins += 200; g.emit('coin', g.player.center, { a: 200 }); this.say('toast', '+200 monedas de plata'); yield this.wait(0.7);
    yield who('lia2', 'Y la insignia es vuestra. Que la lleve alguien que no la use para robar.'); yield say('Esta noche hay banquete en la plaza. De los de verdad: con gente viva. No me digáis que no.');
    // Cae la noche y se encienden los farolillos.
    this.partner = null; this.flag('noche_puerto'); this.shot = { pos: { x: sq.x - 15, y: sq.y + 7.5, z: sq.z + 13 }, look: { x: sq.x, y: sq.y + 1.6, z: sq.z }, cut: true }; const p = g.player; p.pos = { x: sq.x - 4.4, y: sq.y + 0.05, z: sq.z + 5 }; p.yaw = yawOf(4.4, -5); yield this.wait(2.6);
    yield say('Por quienes nos devolvieron lo que era nuestro. Que no falte de nada esta noche.'); yield who('bruno2', 'Hacía un mes que no se encendían las luces del puerto. Hoy no duerme nadie.'); yield who('lia2', '¿Es verdad lo del tiburón? ¿Que se volvió contra su propio amo?'); yield this.smith('De un bocado. Con garfio y todo.'); yield who('ancla', 'Bien masticado, espero. El hierro sienta fatal.'); yield this.wait(0.8);
    const s = L.buildings.find((b) => b.type === 'galleon')!; this.shot = { pos: { x: -745, y: 9, z: sq.z - 6 }, look: { x: s.x, y: 7, z: s.z }, cut: true }; yield this.wait(0.7); for (let i = 0; i < 3; i++) { g.emit('blast', { x: s.x + 6, y: 6, z: s.z - 10 + i * 10 }, { r: 5, kind: 'canon' }); g.emit('quake', { x: s.x + 60, y: 0, z: s.z }, { r: 3 }); yield this.wait(0.62); } this.flag('banquete'); this.shot = null; this.partner = n;
    yield who('vigia', '¡Cañonazos! ¡Vienen del galeón!'); yield say('Ese barco debería estar vacío. ¿Otra tripulación? ¿O algo peor?'); if (this.has('lobo_une')) yield this.wolf('No huele a muerto. Huele a pólvora, a loro… y a naranjas.'); yield this.hero('Tranquilos. Iremos a ver qué pasa.'); this.finishHarbor();
  }
  private finishHarbor(): void {
    if (!(this.harborFree && this.has('banquete')) || !this.flag('puerto_fin')) return;
    this.say('banner', 'Puerto Salitre: libre|En el galeón, alguien ha encendido todas las luces. Y ha abierto una porta'); this.due = 'El Ojo mira el puerto. Por primera vez en un mes, allí abajo nadie le devuelve la mirada: están bailando.'; this.save();
  }
  // --- El galeón: la noche de los cañones ---
  private sun = (text: string) => this.line('Sunny', text, 'sunny', 'sunny');
  /** Lo que pasa a bordo sin que nadie hable: la porta, la noche y quién espera en cubierta. */
  private wakeShip(): void {
    const g = this.g, p = g.player, A = g.arenas.active, on = A?.def.id === 'sunny'; if (on && !this.lid) { const [x0, x1, z0, z1] = WELLS.deck, w = fromShip(SHIP_AT, (x0 + x1) / 2, (z0 + z1) / 2); this.lid = g.physics.gate({ x: w.x, y: FLOORS.deck - 0.2, z: w.z }, x1 - x0, 0.4, z1 - z0, HULL.yaw); g.physics.commit(); } else if (!on && this.lid) { this.lid(); this.lid = null; g.physics.commit(); }
    if (!this.has('banquete') || p.pos.x > -840) return; const open = (id: string) => { if (this.flag('gate:' + id)) { const o = g.props.get('shipdoor', id); if (o && !o.on) g.props.open(o, g); this.save(); } }; open('porta'); if (this.sailed) { open('camarote'); open('reja'); return; }
    const near = dist2(p.pos, SHIP_AT) < 44; if (near) this.flag('noche_puerto'); if (near && belowDecks(SHIP_AT, p.pos) && this.flag('porta_vista')) { this.say('toast', 'La escalera de cubierta está cerrada con una reja'); this.checkQuests(); this.save(); }
    if (this.scene || p.dead || !p.onGround || A || !onDeck(SHIP_AT, p.pos, 0.4) || this.has('sunny_lista')) return; { const q = toShip(SHIP_AT, p.pos), [x0, x1, z0, z1] = WELLS.deck; if (p.pos.y < FLOORS.deck - 0.2 || q.x > x0 - 0.6 && q.x < x1 + 0.6 && q.z > z0 - 0.6 && q.z < z1 + 0.6) return; } if (this.has('sunny_vista')) { this.flag('sunny_lista'); return; } this.play(this.deckScene());
  }
  private *takeFuse(o: Prop): Scene { o.set(true); this.flag('mecha'); this.g.emit('relic', { ...o.pos, y: o.pos.y + 1 }); yield this.wait(0.9); yield this.smith('Mecha lenta. Seca. Y de la buena: esto arde hasta en sueños.'); yield this.hero('Arriba hay un cañón que mira a la reja.'); yield this.smith('Lo sé. Llevo un rato sin pensar en otra cosa.'); this.say('banner', 'Mecha de artillero|Póntela en el cañón que apunta a la reja'); }
  private *fireShip(o: Prop): Scene {
    const g = this.g, r = g.props.get('shipdoor', 'reja')!; if (!this.has('mecha')) { yield this.narr('Cargado, cebado y apuntando a la reja de la escalera. Solo le falta una mecha.'); yield this.smith('Un cañón cargado sin mecha. Esto sí que es una tragedia.'); return; }
    yield this.smith('Tapaos los oídos. O no. Yo no pienso.'); const f = fromShip(SHIP_AT, -1.6, -15); this.shot = { pos: { x: f.x, y: FLOORS.guns + 2.6, z: f.z }, look: { x: r.pos.x, y: r.pos.y + 1.6, z: r.pos.z }, cut: true }; o.set(true); g.emit('fire', { ...o.pos, y: o.pos.y + 1.3 }); yield this.wait(1.1); g.emit('cannon', { ...o.pos, y: o.pos.y + 1.2 }, { to: r.pos }); yield this.wait(0.12); g.props.open(r, g); this.flag('gate:reja'); g.emit('blast', { ...r.pos, y: r.pos.y + 1.6 }, { r: 3.4, kind: 'canon' }); g.emit('break', { ...r.pos, y: r.pos.y + 1.4 }, { r: 2, kind: 'rubble' }); g.emit('quake', r.pos, { r: 5 }); yield this.wait(1.5); this.shot = null; yield this.line('Voz desde cubierta', '¡EH! ¡Que esa reja era buena!', 'sunny', null); yield this.mage('Pues ya sabe que hemos llegado.'); this.checkQuests(); this.save();
  }
  private *deckScene(): Scene {
    const g = this.g, p = g.player, n = g.level.npcs.find((k) => k.id === 'sunny')!, h = this.has; this.flag('sunny_vista'); this.flag('noche_puerto'); p.halt(g); const s = fromShip(SHIP_AT, 0, -5); if (dist2(p.pos, n) < 4 || dist2(p.pos, n) > 17) { p.pos = { x: s.x, y: FLOORS.deck + 0.05, z: s.z }; } p.yaw = yawOf(n.x - p.pos.x, n.z - p.pos.z); yield this.wait(0.5);
    const c = fromShip(SHIP_AT, -5.4, 4.4); this.shot = { pos: { x: c.x, y: FLOORS.deck + 1.3, z: c.z }, look: { x: n.x, y: FLOORS.deck + 7, z: n.z }, cut: true }; g.emit('parrot', { x: n.x, y: n.y + 14, z: n.z }, { kind: 'grito' }); yield this.wait(0.7); this.sunnyHere = true; this.sunnyT = 0; yield this.wait(1.7); g.emit('land', n, { a: 1 }); this.shot = null; this.partner = n;
    yield this.sun('¡Habéis venido! Tres cañonazos. Sabía que con dos no bastaba.'); yield this.hero('¿Has sido tú? ¿Y los piratas que había en cubierta?'); yield this.sun('¿Esos? Ya descansan. Ya estaban muertos: solo les recordé que debían quedarse quietos.');
    if (this.count('botella:') > 0) { yield this.mage('«Voy a ser capitana». Eras tú. Hemos leído tus botellas.'); yield this.sun(this.count('botella:') >= Object.keys(BOTTLES).length ? '¿TODAS? ¿La de la bota también? …Qué vergüenza. Seguid, seguid mirándome como a una pirata peligrosa.' : '¿Las habéis leído? …Eran privadas. Bueno. Eran botellas en el mar. Ya veo el fallo.'); }
    yield this.sun('Me llamo Sunny. Toda la vida soñando con un barco de verdad, y aquí está: enorme, precioso y sin capitán. Solo tiene una pega. No se mueve.'); yield this.sun('El timón obedece a quien lleva la insignia. La del tiburón con mala cara.'); yield this.smith('Ah. Esa insignia.'); yield this.sun('¡Esa! Y me ha dicho un pajarito que la lleváis vosotros. Un pajarito de verdad. Se llama Pico.');
    yield this.hero('El último que la llevó hundió un pueblo entero. No se la damos a nadie por las buenas.'); yield this.sun('Claro que no. Yo tampoco lo haría.'); if (h('lobo_une')) yield this.wolf('Huele a naranjas. No me gusta tener que pelear con alguien que huele a naranjas.'); yield this.sun('Entonces habrá que ganársela. ¡AL ABORDAJE!'); this.partner = null; this.flag('sunny_lista'); this.checkQuests(); this.save();
  }
  /** Sin fuerzas y con la espada en el suelo. */
  sunnyYields(b: SunnyBoss): void { this.play(this.sunnyScene(b)); }
  private *sunnyScene(b: SunnyBoss): Scene {
    const g = this.g, p = g.player; p.halt(g); this.partner = null; g.projectiles = []; for (const z of g.zones) if (z.hostile) z.dead = true; p.hp = Math.max(p.hp, p.maxHp * 0.5); g.arenas.active?.settle(g); yield this.wait(0.6);
    // Los dos, cruzados en mitad de la cubierta: ahí ningún palo tapa a nadie
    { const q = toShip(SHIP_AT, b.pos), k = q.x > toShip(SHIP_AT, p.pos).x ? 1 : -1, m = fromShip(SHIP_AT, k * 1.9, 8), f = fromShip(SHIP_AT, k * -1.7, 8); b.pos = { x: m.x, y: FLOORS.deck + 0.02, z: m.z }; p.toss({ x: 0, y: 0, z: 0 }); p.pos = { x: f.x, y: FLOORS.deck + 0.05, z: f.z }; } p.yaw = yawOf(b.pos.x - p.pos.x, b.pos.z - p.pos.z); b.yaw = yawOf(p.pos.x - b.pos.x, p.pos.z - b.pos.z); g.snapCamera = true;
    yield this.sun('Basta… Basta. Me rindo. Peleáis mejor de lo que pensaba, y yo pensaba muy bien de vosotros.'); yield this.sun('La ley del mar es clara: el más fuerte se queda el barco. Es vuestro. Con insignia, con cañones… y con goteras.'); yield this.smith('Yo me mareo en la bañera.'); yield this.hero('No somos marineros. Tenemos un Ojo que cerrar.'); yield this.mage('Y tú sabes el nombre de todas las cuerdas. Te hemos oído gritarles.');
    yield this.hero('Toma la insignia. El barco es tuyo, capitana Sunny.'); this.flag('insignia_dada'); g.emit('relic', { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z }); yield this.wait(1.1); yield this.sun('¿Lo decís en serio?'); yield this.wait(0.6); yield this.sun('…Gracias. No sabéis lo que significa. Bueno, igual sí: habéis leído las botellas.');
    // Amanece, caen las calaveras y suben las velas nuevas
    const e = fromShip(SHIP_AT, 34, 30); this.shot = { pos: { x: e.x, y: 13, z: e.z }, look: { x: SHIP_AT.x, y: 17, z: SHIP_AT.z }, cut: true }; yield this.wait(0.9); g.emit('quake', { x: SHIP_AT.x, y: FLOORS.deck, z: SHIP_AT.z }, { r: 3 }); this.flag('sunny_une'); delete this.data.flags.noche_puerto; this.wakeShip(); g.emit('toll', { x: SHIP_AT.x, y: 14, z: SHIP_AT.z }); for (let i = 0; i < 3; i++) { const w = fromShip(SHIP_AT, 9, -8 + i * 8); g.emit('blast', { x: w.x, y: 9, z: w.z }, { r: 3, kind: 'canon' }); yield this.wait(0.5); } yield this.wait(2.6); this.shot = null;
    yield this.sun('Fuera calaveras. Velas nuevas. Y un nombre como es debido: «El Corazón del Mar».'); yield this.sun('Cuando necesitéis cruzar la bahía, mi barco os lleva. Palabra de capitana. Ay, qué bien suena eso.'); yield this.hero('¿Y tú? ¿Adónde irás primero?'); yield this.sun('Con vosotros. Os debo una, y ahí arriba hay un Ojo que me cae fatal. El barco se queda en buenas manos: Lampa lleva treinta años esperando a que alguien le pida que sea contramaestre.'); yield this.line('Pico', '¡Crrr! ¡Capitana! ¡Galleta! ¡Capitana!', 'parrot', null);
    b.lost = true; b.dead = true; g.releaseToken(b); { const s = fromShip(SHIP_AT, 2.4, 9); p.pos = { x: s.x, y: FLOORS.deck + 0.05, z: s.z }; p.yaw = HULL.yaw; g.snapCamera = true; } this.data.coins += 60; g.emit('coin', p.center, { a: 60 }); g.emit('swap', p.center, { kind: 'sunny' }); for (const x of g.enemies) if (x.spawn.unless === 'arena:sunny' && !x.dead) x.dead = x.lost = true; for (const c of ['b1', 'b2']) this.flag('camp:' + c); this.say('banner', 'Sunny se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('sunny'); this.due = 'El Ojo mira el mar. Donde había un barco que daba miedo, ahora hay uno con un corazón pintado. Tarda mucho en apartar la vista.'; this.checkQuests(); this.save();
  }
  /** Al timón: adónde os lleva. */
  private *setSail(): Scene {
    const g = this.g, p = g.player, to = SAILS; yield this.ask('Contramaestre Lampa', '¿Adónde ponemos la proa?', [...to.map((k) => k.name), 'Nos quedamos'], 'villager', 'contramaestre'); const d = to[this.choice]; if (!d) return; yield this.line('Contramaestre Lampa', d.text, 'villager', 'contramaestre'); this.partner = null;
    const e = fromShip(SHIP_AT, 30, 38); this.shot = { pos: { x: e.x, y: 9, z: e.z }, look: { x: SHIP_AT.x, y: 15, z: SHIP_AT.z }, cut: true }; g.emit('toll', { x: SHIP_AT.x, y: 14, z: SHIP_AT.z }); yield this.wait(2.2); p.halt(g); const y = g.physics.ground(d.x, 40, d.z, 60)?.y ?? g.level.height(d.x, d.z); p.pos = { x: d.x, y: y + 0.05, z: d.z }; p.yaw = d.yaw; p.refreshAir(); p.setSafe(); g.snapCamera = true; g.setLock(null); this.shot = null; this.say('banner', `${d.name}|El Corazón del Mar vuelve a la bahía`); this.save();
  }
  private *bosun(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id); if (this.flag('lampa_visto')) { yield say('Contramaestre Lampa, a la orden. Treinta años limpiando barcos de otros, y hoy llevo este.'); yield say('La capitana me ha dejado tres instrucciones: que no se hunda, que no se aburra nadie y que haya naranjas.'); yield say('Si queréis ir a algún sitio, tocad el timón. Ahora se deja.'); return; }
    if (this.g.player.team.includes('sunny') && this.flag('lampa_sunny')) { yield say('¡Capitana! Sin novedad. Hemos pintado encima de las calaveras. Se nota un poco: ahora las flores tienen dientes.'); yield this.sun('Me encantan. Que se queden con dientes.'); return; } yield say('Todo en orden a bordo. El loro viejo del capitán ha pedido trabajo. Le hemos dicho que ya lo llamaremos.');
  }
  private *fisher(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has, q = this.count('botella:'), k = Object.keys(BOTTLES).length;
    if (h('botellas_fin')) { yield say(this.harborNight ? 'He visto una sombra en la cofa del palo mayor justo antes de los cañonazos. Una sola. Y no parecía un pirata.' : 'Desde que las leí, cuando pesco una bota me hace menos gracia.'); return; }
    if (q >= k) { yield say('¿Las cinco? A ver, a ver… «Voy a ser capitana». Ja.'); yield say('Esta chica va a hacer algo grande, o una tontería. En el mar suele ser lo mismo.'); this.flag('botellas_fin'); this.data.coins += 60; this.treasure('heart', 'botellas'); yield this.wait(0.5); yield say('Tomad. Venía dentro de un pez espada. Vosotros le daréis mejor uso que él.'); this.checkQuests(); return; }
    if (h('q_botellas')) { yield say(q ? `${q} de ${k}. No me las contéis: las quiero leer en orden.` : 'Brillan con el sol. Buscadlas donde el agua deja las cosas.'); const left = Object.entries(BOTTLES).filter(([i]) => !h('botella:' + i)).map(([, v]) => `${v.name}, ${v.where}`); yield say(`Falta${left.length > 1 ? 'n' : ''} ${left.join('; ')}.`); return; }
    yield say(this.harborFree ? 'Se han ido casi todas las pirañas. Las que quedan se esconden bajo el galeón.' : 'Desde que llegaron, el agua está llena de pirañas. En el mar. Saltan a morderte en cuanto te asomas.'); yield say('Llevo treinta años pescando aquí, y este mes he sacado más papel que peces. Botellas. Con recados.'); yield say('Firma una ese muy redonda, con un sol al lado. No van para nadie. O van para cualquiera, que es peor.'); yield this.hero('Encontramos una en la cala del páramo.'); yield say('Entonces llegan lejos. Quedan cinco por ahí. Si las veis, traédmelas. Me da no sé qué que nadie las lea.'); this.flag('q_botellas');
  }
  private *readBottle(o: Prop): Scene { this.partner = null; o.set(true); this.g.emit('pickup', { ...o.pos, y: o.pos.y + 0.6 }, { kind: 'page' }); yield this.wait(0.4); const n = this.count('botella:'), k = Object.keys(BOTTLES).length; yield this.narr(LETTERS[n]); this.flag('botella:' + o.def.id); this.say('toast', `Botella con recado (${n + 1}/${k})${n + 1 >= k ? ' · Llévaselas a Bruno' : ''}`); }
  private *cabinGirl(n: NpcDef): Scene {
    const say = (t: string) => this.line(n.name, t, n.voice, n.id), h = this.has;
    if (!this.harborFree) { yield say('Shh. Estoy vigilando. De mayor quiero ser capitana.'); yield say('Los piratas se deshacen si caen al agua. Lo he visto. Por eso no se acercan a la orilla.'); yield say('Y los cañoneros mueven el cañón muy despacio. Si te pones detrás, no les da tiempo a girarlo.'); yield this.mage('Has aprendido mucho.'); yield say('He tenido un mes.'); return; }
    if (h('regata_fin')) { yield say(this.harborNight ? 'No tengo miedo. …Bueno, un poco. Me quedo aquí con los demás.' : 'Voy a poner la novena boya. Todavía no sé dónde. En algún sitio donde os dé rabia.'); return; }
    if (h('regata')) { yield say('¡Habéis dado la vuelta entera! ¡Por encima del agua! ¡Como mi bisabuela, pero sin burro!'); this.flag('regata_fin'); this.data.taken['gem:lia'] = true; this.g.emit('pickup', this.g.player.center, { kind: 'gem' }); yield this.wait(0.7); this.say('banner', 'Gema estelar|Estaba de premio desde antes de los piratas. Paga una mejora entera'); yield say('Es el premio de la regata. No se la había llevado nadie, porque no se podía ganar.'); this.checkQuests(); return; }
    yield say('Cuando sea mayor quiero ser capitana. Pero de las que protegen el puerto, no de las que lo saquean.'); if (!h('amulet_mareas')) return; yield say('¿Eso es el amuleto de la alcaldesa? ¡Entonces podéis correr la regata! He puesto ocho boyas por la bahía.'); yield say('Hay que ir montado y volver a la primera antes de que se acabe el tiempo. En barca no le da tiempo a nadie.'); this.flag('q_regata'); this.tip('regata');
  }
  private *grinder(n: NpcDef): Scene { const say = (t: string) => this.line(n.name, t, n.voice, n.id); if (this.flag('ancla_hola')) { yield say('Llevo cincuenta años engrasando cañones y afilando alfanjes en este muelle.'); yield say('La sal se come el acero. Por eso cobro: aceite, piedra de afilar y pólvora seca no crecen en las palmeras.'); } yield this.ask(n.name, '¿Os miro el filo?', ['Mejorar armas', 'Ahora no'], n.voice!, n.id); if (this.choice === 0) this.request = 'anvil'; }
  /** Regata: todas las boyas a tiempo. */
  private raceDone(t: number): void { const first = this.flag('regata'); this.flag('q_regata'); this.say('banner', `Regata completa: ${t.toFixed(1).replace('.', ',')} segundos|${first ? 'Lía está saltando en el muelle' : 'Lía ya está moviendo una boya'}`); this.checkQuests(); this.save(); }
  /** Quién está en el puerto según cómo vaya la historia. */
  private port(id: string): boolean { switch (id) { case 'marea': case 'bruno': case 'lia': return !this.harborFree; case 'marea2': case 'bruno2': case 'lia2': case 'ancla': return this.harborFree; default: return true; } }
  // --- Asentamiento slime ---
  private metal = (text: string) => this.line('Slime Metálico', text, 'metalslime', 'metal');
  private boss = (text: string) => this.line('Goblin jefe', text, 'villager', null);
  /** La Slime Rosa se parte en seis otra vez: ahora, porque quiere. */
  private *openGate(): Scene {
    const g = this.g, o = g.props.get('workdoor', 'taller-puerta')!, p = o.pos;
    yield this.pink('He estado pensando. Por la rendija no quepo entera.'); yield this.pink('Pero en seis pedazos, sí.'); yield this.hero('No tienes por qué hacerlo. Buscaremos otra forma.'); yield this.pink('La otra vez no fue idea mía. Y no había nadie esperando al otro lado.'); yield this.smith('Traigo un cubo. Por si acaso.');
    this.shot = { pos: { x: p.x + 3.2, y: p.y + 2, z: p.z - 9 }, look: { x: p.x, y: p.y + 1.6, z: p.z }, cut: true }; yield this.wait(0.5);
    for (let i = 0; i < 6; i++) { g.emit('pop', { x: p.x - 2 + i * 0.8, y: p.y + 0.5, z: p.z - 2.4 + i * 0.3 }, { r: 0.6, kind: 'rosa' }); yield this.wait(0.2); } yield this.wait(0.8); yield this.line('Voz tras el portón', 'Seis impactos blandos. Ella nunca llama antes de entrar.', 'metalslime', null); yield this.line('Voz tras el portón', '…Se me llevan. Está al otro lado del valle. Seguid los ca…', 'metalslime', null);
    g.props.open(o, g); this.flag('gate:taller-puerta'); g.emit('door', p, { kind: 'raices' }); yield this.wait(2.6); this.shot = null;
    yield this.pink('Uno, dos… cinco, seis. Estoy. Me ha sobrado una oreja, pero creo que era mía.'); yield this.mage('¿Oís eso?'); yield this.hero('No oigo nada.'); yield this.mage('Justo. Ha dejado de llover.'); yield this.pink('Antes de salir, tomad. Es un trozo mío. De los que me sobran. No es asqueroso: es un amuleto. Bueno, es un poco las dos cosas.'); yield* this.hang('slimes');
    this.say('banner', 'El portón está abierto|Al otro lado, escampa'); this.checkQuests();
  }
  /** Una bobina menos; con la tercera cae la valla. */
  coilBroken(o: Prop): void {
    this.flag('bobina:' + o.def.id); const n = this.count('bobina:'); this.g.player.mana = this.g.player.maxMana; this.say('banner', n < 3 ? `Bobina rota|${n} de 3. Un tendido de cables se apaga` : 'Las tres bobinas, rotas|La valla del taller parpadea'); this.checkQuests(); this.save(); if (n >= 3) this.play(this.fence());
  }
  private *fence(): Scene {
    const g = this.g, o = g.props.get('arc', 'taller')!, p = o.pos; yield this.wait(1); this.shot = { pos: { x: p.x + 9, y: p.y + 5.5, z: p.z - 19 }, look: { x: p.x, y: p.y + 3.5, z: p.z }, cut: true }; yield this.wait(1); for (let i = 0; i < 4; i++) { g.emit('zap', { x: p.x - 6, y: p.y + 2 + i, z: p.z }, { to: { x: p.x + 6, y: p.y + 5 - i, z: p.z } }); yield this.wait(0.22); }
    g.props.open(o, g); this.flag('gate:taller'); g.emit('fizzle', { ...p, y: p.y + 3 }, { color: '#ffe23a' }); yield this.wait(1.3); this.shot = null; yield this.pink('Se ha apagado. Plata, aguanta un poco más.'); this.say('banner', 'El taller está abierto|Entrad los tres con la vida llena');
  }
  /** El jefe despierta al pisar el taller. */
  private *bossScene(): Scene {
    const g = this.g, m = g.props.get('mecha', 'taller')!.pos, first = this.flag('mecha_visto'); this.stage.voice = { ...m }; this.shot = { pos: { x: m.x + 5, y: m.y + 2.6, z: m.z - 9.5 }, look: { x: m.x, y: m.y + 2.4, z: m.z }, cut: true, reply: true }; yield this.wait(0.7);
    if (first) {
      yield this.boss('¿Quién anda ahí? Fuera de mi taller. Este mecha funciona como nunca desde que le puse esa pila plateada.'); yield this.pink('Esa «pila» es mi compañero. Suéltalo. Ahora.'); yield this.line('Slime Metálico', 'Probabilidad de que lo suelte por las buenas: cero. Me alegro mucho de verte.', 'metalslime', null); yield this.boss('Venid a quitármelo. ¡Arranca!');
    } else yield this.boss('¿Otra vez? ¡Con lo bien que me estaba quedando el pulido!');
    g.emit('howl', { ...m, y: m.y + 2 }); g.emit('quake', m, { r: 6 }); yield this.wait(0.6); this.shot = null; this.flag('mecha_listo');
  }
  private *rescue(): Scene {
    const g = this.g, o = g.props.get('mecha', 'taller')!, m = o.pos, at = { x: m.x + 0.6, y: m.y + 2.2, z: m.z + 1.6 }; o.set(true); this.flag('gate:taller'); yield this.wait(1.4); this.shot = { pos: { x: m.x - 5.5, y: m.y + 3, z: m.z + 6.5 }, look: { x: m.x, y: m.y + 1.9, z: m.z + 0.6 }, cut: true }; yield this.wait(0.5);
    yield this.pink('Aguanta, ya te saco. Esta tapa… ya está.'); o.back = true; g.emit('latch', at); yield this.wait(0.5); g.emit('zap', at, { to: { x: at.x - 2, y: at.y + 2, z: at.z } }); g.emit('burst', at); this.flag('metal_libre'); const n = g.level.npcs.find((k) => k.id === 'metal')!; g.emit('pop', { ...n, y: n.y + 0.8 }, { r: 1.2, kind: 'metal' }); yield this.wait(1); this.shot = null; this.partner = n;
    yield this.metal('Libre… Técnicamente no respiro, pero se agradece. Me estaban drenando hasta la última chispa.'); yield this.pink('Estás entero. Y sigues hablando como un libro.'); yield this.metal('Calculé un 3 % de probabilidades de rescate. Nunca me había alegrado tanto de equivocarme.'); yield this.smith('¿Tú eres el de los chistes?'); yield this.metal('Me quedaban once. Y el del pato.'); yield this.pink('Cuéntales el del pato.');
    yield this.metal('Es que… solo le hace gracia a ella.'); yield this.metal('Gracias a todos. Si vais a seguir ayudando a la gente, contad con mis chispas.'); this.flag('metal_une'); g.emit('swap', g.player.center, { kind: 'metal' }); this.say('banner', 'El Slime Metálico se une|Elige tu equipo de tres en cualquier mesa'); yield this.wait(0.8); this.tip('metal'); this.finishSlimes();
  }
  private jelly = (n: NpcDef) => (t: string): Step => this.line(n.name, t, n.voice, n.id);
  private *keeper(n: NpcDef): Scene {
    const say = this.jelly(n), h = this.has;
    if (!h('guardiana')) { yield say('Alto. Ah, sois visitantes sólidos. Bienvenidos al asentamiento slime: aquí se piensa mucho y se habla poco.'); yield say('Antes éramos slimes verdes salvajes, como los del pantano. Un día uno se cayó en un libro… y se lo bebió entero.'); yield this.pink('Hola, Guardi.'); yield say('…¿Rosa? Te dimos por derramada.'); yield this.pink('He tenido ayuda. ¿Dónde lo tienen?'); this.flag('guardiana'); }
    if (h('metal_une')) { yield say('Anoche volvieron a encenderse las ideas en todas las cúpulas. A Membrillo se le ocurrieron tres a la vez y hubo que abrir una ventana.'); return; }
    if (this.count('bobina:') >= 3) { yield say('La valla ha caído. El que lleva la máquina se fija en lo que hacéis, así que no hagáis siempre lo mismo.'); return; }
    yield say('En el taller, al este. Los goblins levantaron una valla de rayos y tres bobinas para alimentarla: en el farallón, en la isla y en la Trituradora.'); yield say('Seguid los cables. Y no toquéis nada que chisporrotee: esperad a que se calle.');
  }
  private *professor(n: NpcDef): Scene {
    const say = this.jelly(n), h = this.has, q = this.count('pagina:');
    if (h('paginas_fin')) { yield* this.chat(n); return; }
    if (q >= PAGES) {
      yield say('Las cuatro. Y secas. No sabéis lo raro que es eso aquí.'); yield say('Dejadme ver… «Lo que puede volver a juntarse no está roto».'); yield this.pink('¿Eso pone?'); yield say('Eso pone. Lo escribió alguien sólido, además.'); this.flag('paginas_fin'); this.data.taken['gem:profesor'] = true; this.data.coins += 60; this.g.emit('pickup', this.g.player.center, { kind: 'gem' }); yield this.wait(0.7); this.say('banner', 'Gema estelar|Y 60 monedas. Paga una mejora entera en cualquier taller'); yield say('Se la llevaré a Membrillo. Lleva diez años haciéndose la pregunta equivocada.'); this.finishSlimes(); return;
    }
    if (h('q_paginas')) { yield say(q ? `Lleváis ${q}. Quedan ${PAGES - q}. Buscad donde un slime no llegaría rodando.` : 'Una en la boca del matraz, otra sobre el propio libro, otra en el farallón y otra entre los cuarzos. Eso dice mi memoria, que es de gelatina.'); return; }
    yield say('Este es el libro. Los que nos lo bebimos nos quedamos con las palabras, pero no con el orden.'); yield say('Le faltan cuatro páginas. Las que hablan del Ojo. Alguien las escondió arriba, muy arriba, para que nadie las lamiera.'); yield this.ask(n.name, '¿Me las traeríais? A ser posible, sin chupar.', ['Las buscaremos', 'Ahora no'], n.voice!, n.id); if (this.choice === 1) { yield say('Sin prisa. Las palabras no caducan; los slimes, un poco.'); return; } this.flag('q_paginas');
  }
  private *dean(n: NpcDef): Scene {
    const say = this.jelly(n); if (!this.has('sabia')) { yield say('Soy la decana del laboratorio gelatinoso. El matraz grande reordena vuestra masa para que golpee con más densidad.'); yield say('Solo trabajo con slimes, compréndelo: con un sólido el experimento sería… crujiente.'); this.flag('sabia'); } else yield say(this.has('metal_une') ? 'Los dos a la vez. El matraz no había burbujeado así desde la graduación.' : 'La Rosa puede probar cuando quiera. Del Metálico guardamos su taza. Está fría desde entonces.');
    yield this.ask(n.name, '¿Encendemos el matraz?', ['Mejorar', 'Ahora no'], n.voice!, n.id); if (this.choice === 0) this.request = 'flask';
  }
  private *racerKid(n: NpcDef): Scene {
    const say = this.jelly(n), h = this.has;
    if (h('vuelta:circuito')) { yield say('¡Habéis dado una vuelta ENTERA! Yo tardo un día. Cuesta abajo.'); yield say(h('metal_une') ? 'El Slime Metálico me ha dicho que las chispas no se aprenden, que se entrenan. ¡Voy a entrenar!' : 'Algún día quiero ser como el Slime Metálico. Él no le tiene miedo a nada.'); return; }
    if (!h('q_vuelta')) { yield say('Cuando un slime se parte en dos, luego tiene que ponerse de acuerdo consigo mismo. No siempre lo consigue.'); yield say('Yo una vez me partí para hacer una carrera contra mí. Empatamos.'); yield say(`Este circuito lo hice yo. Es de gelatina amarilla, de la que corre. Si lo dais entero en menos de ${LAP.time} segundos, os doy lo que hay en mi cofre.`); this.flag('q_vuelta'); } else yield say('¡Por el primer aro y sin parar! Y montados, que a pie es trampa… pero de las malas.');
    this.tip('circuito');
  }
  lapDone(t: number, id = 'circuito'): void { if (id === 'bahia') { this.raceDone(t); return; } const first = !this.has('vuelta:circuito'), s = t.toFixed(1).replace('.', ','); this.unlock('vuelta:circuito', 'El cofre de Gelatinito se abre'); this.flag('q_vuelta'); this.say('banner', `Vuelta completa: ${s} segundos|${first ? 'Gelatinito está dando botes' : 'Gelatinito quiere otra'}`); if (first) this.data.coins += 40; this.checkQuests(); this.finishSlimes(); this.save(); }
  private takePage(o: Prop): Scene { return (function* (s: Story): Scene { o.set(true); s.flag('pagina:' + o.def.id); s.flag('q_paginas'); s.g.emit('pickup', { ...o.pos, y: o.pos.y + 0.8 }, { kind: 'page' }); yield s.narr(PAGES_TEXT[o.def.id]); s.say('toast', `Página ${s.count('pagina:')} de ${PAGES}`); })(this); }
  private finishSlimes(): void {
    if (!(this.has('metal_une') && this.has('paginas_fin') && this.has('vuelta:circuito')) || !this.flag('slimes_fin')) return;
    this.say('banner', 'Asentamiento slime: todos enteros|Ya sois seis. En el arco viejo de Brisaclara se ha encendido otro hueco.'); this.due = 'Sobre el arcoíris, el Ojo se detiene. Mira el pueblo de arriba abajo, dos veces, como quien busca algo y no lo encuentra.'; this.save();
  }
  private *takePole(o: Prop): Scene { o.set(true); this.flag('pertiga'); this.flag('q_pertiga'); this.g.emit('relic', { ...o.pos, y: o.pos.y + 1.4 }); yield this.wait(0.9); this.say('banner', 'La pértiga de Juncia|Tiene restos de sopa y muescas de tres generaciones'); }
  private *chat(n: NpcDef): Scene {
    const l = VILLAGERS[n.id].find(([ok]) => ok(this.has))![1];
    for (const t of l) yield this.line(n.name, t, n.voice, n.id);
    if (n.id === 'conde' && this.has('relojero_une')) this.flag('conde_charla'); if (n.id === 'panadero' && this.has('equipo')) this.flag('q_molino'); if (n.id === 'guardia' && this.has('equipo')) this.flag('q_cantera');
  }
  private dura = (text: string) => this.line('Dura la minera', text, 'dwarf', 'dura');
  private *smithy(): Scene {
    if (!this.has('dura')) {
      yield this.dura('¡Por mis barbas! ¿Eso ha sido una bomba o un suspiro del volcán? Llevamos cuatro días comiendo piedra.');
      yield this.smith('Una bomba. Mezcla propia.');
      yield this.dura('Me gustas. Soy Dura. Vinimos a por hierro y nos encontramos con la Forja fría: ahí abajo hay algo que no quiere que nadie encienda un fuego.');
      yield this.dura('Los míos se han vuelto a la fragua, pero yo no me voy sin mi yunque. Tráeme plata y te dejo las armas como deben estar.');
      this.flag('dura'); this.tip('yunque');
    } else if (this.has('amulet_fuego')) yield this.dura('Has encendido la Forja. Un fuego así solo lo había visto en el volcán… Cuídalo, y que él te cuide a ti.');
    else yield this.dura('La Forja fría está al fondo de la cantera. Cuando entras, se cierra. Yo que tú llevaría a los tres con la tripa llena.');
    yield this.ask('Dura la minera', '¿Le damos al yunque?', ['Mejorar armas', 'Ahora no'], 'dwarf', 'dura'); if (this.choice === 0) this.request = 'anvil';
  }
  private *inspect(text: string): Scene { yield this.narr(text); }
  private *hall(): Scene {
    const a = this.g.props.get('amulet', 'agua')!.pos;
    yield this.wait(0.9);
    this.shot = { pos: { x: a.x - 9, y: a.y + 7, z: a.z - 11 }, look: { x: a.x, y: a.y + 1.6, z: a.z }, cut: true };
    yield this.wait(0.5); this.flag('sala'); this.g.emit('door', a, { kind: 'raices' }); yield this.wait(1.6);
    yield this.narr('En lo hondo del bosque, las raíces de la Gran sala se retiran. Algo respira debajo.');
  }
  private *takeAmulet(p: Prop): Scene {
    const id = p.def.id as AmuletId;
    if (id !== 'agua') {
      p.set(true); this.flag('amulet_' + id); this.wear(id); this.apply(); this.g.emit('pickup', { ...p.pos, y: p.pos.y + 1.4 }, { kind: 'amulet' }); yield this.wait(1.2); this.say('banner', `${AMULETS[id].name}|${AMULETS[id].text}`);
      if (id === 'viento') { yield this.narr('Abajo, el molino cruje, protesta… y empieza a girar.'); yield this.mage('Lo noto en la ropa. Con esto, hasta vosotros aprenderéis a caer con elegancia.'); }
      if (id === 'fuego') { yield this.smith('Calentito. Por fin alguien del equipo que me entiende.'); yield this.hero('Hay telarañas en el bosque que no se cortan. Quizá ardan.'); }
      if (id === 'tierra') { yield this.hero('Pesa. Como si el suelo tirase de mí.'); yield this.mage('El Alquimista habló de huecos bajo el bosque. Si caes con esa fuerza encima, puede que el suelo no aguante.'); }
      if (id === 'espinas') { yield this.hero('Pincha.'); yield this.mage('Ponte el escudo y deja que piquen ellos. Es un amuleto muy educado: solo contesta.'); }
      if (id === 'magma') { yield this.hero('Quema. Y, a la vez, enfría.'); yield this.mage('Es una piedra que se acuerda de cuando era lava. Y al revés.'); this.g.emit('howl', this.g.player.center, { kind: 'lejos' }); this.g.emit('quake', this.g.player.pos, { r: 6 }); yield this.wait(1); yield this.narr('Un rugido retumba en las cuevas del oeste. Y una voz responde, desafiante: «¡Sal de ahí!».'); yield this.smith('¿Eso segundo era una persona?'); }
      if (id === 'arena') { yield this.hero('Pesa como un puñado de playa.'); yield this.mage('Es más vieja que el páramo. Se acuerda de cuando la arena estaba debajo del agua y hacía caso.'); yield this.smith('Salmuera habló de una duna que tapa el desfiladero del sur. Vamos a darle una orden.'); }
      if (id === 'lodo') { yield this.smith('Pringa.'); yield this.mage('Es exactamente lo que hace. Pringar. Pero con intención.'); }
      this.tip(id); return;
    }
    p.set(true); this.flag('amulet_agua'); this.apply(); this.g.player.mana = this.g.player.maxMana;
    this.g.emit('pickup', { ...p.pos, y: p.pos.y + 1.4 }, { kind: 'amulet' }); yield this.wait(1.2);
    this.say('banner', 'Amuleto de agua|Tu magia cargada se vuelve agua: mucho más daño, y aturde a los treants');
    yield this.hero('Está frío. Y se oye… como si recordara una canción.');
    this.tip('agua');
  }

  // --- Interacción ---
  private talk(n: NpcDef): void {
    const p = this.g.player; this.partner = n; p.yaw = yawOf(n.x - p.pos.x, n.z - p.pos.z); p.faceYaw = null;
    { const land = this.g.level.region(n.x, n.z)?.id ?? ''; if (!this.began(land)) { this.play(this.stranger(n, land)); return; } }
    const friend = n.id === 'maga' || n.id === 'artificiero';
    this.play(friend ? (!this.has('friends') ? this.friends() : this.has('amulet_agua') && !this.has('friends2') ? this.friendsReturn() : this.friendsHint()) : n.id === 'alquimista' ? this.alchemist() : n.id === 'dura' ? this.smithy() : n.id === 'conde' && this.has('relojero_une') && !this.has('abono') ? this.invite(n) : n.id === 'pizpireta' ? this.ticket(n) : n.id === 'raton_cartero' ? this.mail(n) : n.id === 'raton_costurera' ? this.seamstress(n) : n.id === 'raton_guarda' ? this.ranger(n) : n.id === 'elvira' ? this.bellringer() : n.id === 'reina' ? this.reina() : n.id === 'juncia' ? this.ferry() : n.id === 'lila' ? this.lilaScene() : n.id === 'esgrimista' ? this.fencerScene() : n.id === 'esgri_linde' ? this.camp(n) : n.id === 'brok' ? this.brok() : n.id === 'runa' ? this.keeperOfLizards(n) : n.id === 'picapedrero' ? this.railman(n) : n.id === 'salmuera' ? this.saltCarter(n) : n.id === 'caliza' ? this.stoneReader(n) : n.id === 'grum' ? this.skittles(n) : n.id === 'contramaestre' ? this.bosun(n) : n.id === 'vigia' ? this.watchman(n) : n.id === 'marea' || n.id === 'marea2' ? this.mayor(n) : n.id === 'loro' ? this.parrot(n) : n.id === 'bruno' || n.id === 'bruno2' ? this.fisher(n) : n.id === 'lia' || n.id === 'lia2' ? this.cabinGirl(n) : n.id === 'ancla' ? this.grinder(n) : n.id === 'esgri_cima' ? this.porch(n) : n.id === 'espina' ? this.rosebush(n) : n.id === 'guardiana' ? this.keeper(n) : n.id === 'profesor' ? this.professor(n) : n.id === 'sabia' ? this.dean(n) : n.id === 'gelatinito' ? this.racerKid(n) : n.id === 'metal' ? this.rescue() : n.id === 'nela' && this.has('friends') && !this.has('brujula') ? this.gift(n) : n.id === 'guardia' && this.has('equipo') && !this.has('gate:valle') ? this.guard(n) : this.chat(n));
  }
  private updateNear(): void {
    const g = this.g, p = g.player; this.near = null;
    if (p.dead || p.resting || !p.onGround && !p.diving) return;
    let best = 1; const offer = (pos: V3, r: number, n: Omit<Near, 'pos'>) => { const k = dist2(pos, p.pos) / r; if (k < best && Math.abs(pos.y - p.pos.y) < 2.4) { best = k; this.near = { ...n, pos }; } };
    if (p.who === 'titiritero' && p.onGround) { const K = p.kits.titiritero as Puppeteer, c = K.nearest(1.7); if (c) offer(c.pos, 3.4, { label: 'Alimentarse', name: 'Capullo de seda', act: () => K.feed(c, g) }); }
    for (const n of g.level.npcs) if (this.present(n)) offer(n, 2.7, { label: 'Hablar', name: n.name, act: () => this.talk(n) });
    for (const t of g.level.tables) { offer(t, 2.6, { label: 'Sentarse a descansar', name: t.name, table: t, act: () => {} }); const c = t.crystal; if (c && c.kind !== 'arbol' && !this.data.rests.includes(t.name)) offer({ x: c.x, y: c.y, z: c.z }, c.kind === 'torre' ? 4.2 : c.kind === 'altar' ? 1.7 : 3.4, { label: 'Despertar', name: 'Cristal de protección', act: () => (c.kind === 'altar' ? this.wakeCrystal(t) : this.play(this.rouse(t))) }); }
    const shut = !this.beganAt(p.pos);
    for (const o of g.props.list) {
      const d = o.def; if (shut && (!ANYTIME.has(d.kind) || d.id === 'atril')) continue;
      if (d.kind === 'chest' && !o.on && (p.diving || !d.id.startsWith('hundido'))) offer(o.pos, 2.1, { label: 'Abrir', name: 'Cofre', act: () => this.openChest(o) });
      else if (d.kind === 'inspect' && (d.id === 'taller' && this.has('gate:taller-puerta') || d.id === 'paso-zarzas' && this.has('gate:bosque') || d.id === 'paso-west' && this.has('gate:fragua') || d.id === 'paso-puerto' && this.has('gate:puerto') || d.id === 'galeon' && this.has('gate:porta'))) continue;
      else if (d.kind === 'inspect') offer(o.pos, d.r ?? 2.5, { label: 'Examinar', name: d.name!, act: () => { if (d.id === 'atril') this.flag('q_coro'); this.play(d.id === 'taller' ? this.workshop() : d.id === 'casa-cesta' && this.has('arena:gato') ? this.petCat() : this.inspect(d.text!)); if (d.id === 'casa-recetario' && this.flag('q_guarida')) this.checkQuests(); } });
      else if (d.kind === 'shipdoor' && !o.on) offer(o.pos, 2.6, { label: 'Examinar', name: d.id === 'porta' ? 'Porta de estribor' : d.id === 'reja' ? 'Reja de la escalera' : 'Camarote del capitán', act: () => this.play(this.inspect(d.id === 'reja' ? 'Barrotes gruesos, atrancados desde arriba. Entre ellos se cuelan luz de luna y un acordeón. Detrás de vosotros, un cañón apunta justo aquí. Alguien tuvo la misma idea y se quedó sin mecha.' : d.id === 'porta' ? 'Cerrada y calafateada desde dentro.' : 'Cerrado. Un cartel clavado con un cuchillo dice «OCUPADO». Debajo, más pequeño: «ensayando mi discurso de capitana».')) });
      else if (d.kind === 'keepdoor' && !o.on) offer(o.pos, d.r! + 2, { label: d.id === 'castillo' && this.has('campana_puesta') ? 'Escuchar' : 'Examinar', name: d.id === 'castillo' ? 'Puertas del castillo' : d.id === 'trono' ? 'Puerta del trono' : 'Reja parada', act: () => this.play(d.id === 'castillo' && this.has('campana_puesta') && this.has('equipo') ? this.keepGates(o) : this.inspect(d.id === 'castillo' ? TEXTS.castle : d.id === 'trono' ? `Seis esferas de reloj, una por cada ala del castillo. ${this.clocks ? `${this.clocks === 1 ? 'Una brilla' : `${this.clocks} brillan`}. Las demás siguen en las cinco en punto.` : 'Todas marcan las cinco en punto.'}` : d.id === 'salon' ? 'La reja se quedó a medio bajar y a medio subir. Pesa como el castillo entero. Hay un reloj parado junto a ella.' : 'Ruedas y cadenas quietas. La reja depende del reloj del gran salón.')) });
      else if (d.kind === 'clock' && !o.on) offer(o.pos, d.r!, { label: 'Dar cuerda', name: d.name!, act: () => this.wind(o) });
      else if (d.kind === 'stagedoor' && !o.on && d.id !== 'escotillon') offer(o.pos, d.r! + 2, { label: 'Examinar', name: { cochera: 'Verja de los carruajes', teatro: 'Puertas del teatro', bastidores: 'Puerta de bastidores', utileria: 'Puerta de utilería', telares: 'Puerta de los telares', bambalinas: 'Puerta de los actores', costura: 'Puertecita de costura' }[d.id] ?? 'Puerta', act: () => this.play(this.inspect(TEXTS['stage_' + (d.group ?? d.id) as keyof typeof TEXTS] as string)) });
      else if (d.kind === 'tramoya' && !o.on) offer(o.pos, d.r!, d.needs && !this.has(d.needs) ? { label: 'Examinar', name: d.name!, act: () => this.play(this.inspect(TEXTS.rope_shut)) } : { label: d.id === 'feria' ? 'Accionar' : 'Soltar', name: d.name!, act: () => this.play(this.pull(o)) });
      else if (d.kind === 'cartel' && !o.on) offer(o.pos, 2.2, { label: 'Coger', name: 'Trozo de cartel', act: () => { const c = POSTER[d.id], n = this.count('cartel:') + 1, all = Object.keys(POSTER).length; o.set(true); this.flag('cartel:' + d.id); this.flag('q_cartel'); g.emit('pickup', { ...o.pos, y: o.pos.y + 0.8 }, { kind: 'page' }); this.play(this.poster(c.name, c.text, n, all)); } });
      else if (d.kind === 'casita') { if (g.arenas.active) continue; if (d.id === 'salir') offer(o.pos, d.r!, { label: 'Salir', name: d.name!, act: () => this.play(this.leaveHouse()) }); else if (this.has('gate:cima')) offer(o.pos, d.r!, { label: 'Entrar', name: d.name!, act: () => this.play(this.enterHouse()) }); }
      else if (d.kind === 'remedio' && !o.on) offer(o.pos, 2.4, { label: 'Coger', name: d.name!, act: () => this.play(this.takeRemedy(o)) });
      else if (d.kind === 'olla') offer(o.pos, d.r!, { label: this.remedies >= 3 && !this.has('olla') ? 'Echar los ingredientes' : 'Examinar', name: d.name!, act: () => this.play(this.cook()) });
      else if (d.kind === 'jaula') offer(o.pos, d.r!, { label: this.has('esgrimista_une') ? 'Examinar' : 'Hablar', name: this.has('esgrimista_une') ? 'Jaula vacía' : 'Cardo', act: () => this.play(this.cardoCage()) });
      else if (d.kind === 'zocalo' && !o.on) { const mine = p.pos.x > o.pos.x; offer({ ...o.pos, x: o.pos.x + (mine ? 1.2 : -1.2) }, 3, mine ? { label: 'Empujar', name: d.name!, act: () => { g.props.open(o, g); this.flag('gate:' + d.id); g.emit('door', o.pos, { kind: 'raices' }); this.say('toast', 'Paso abierto: la cocina queda al otro lado'); this.save(); } } : { label: 'Examinar', name: d.name!, act: () => this.play(this.inspect('Se mueve un poco, pero solo cede desde el otro lado.')) }); }
      else if (d.kind === 'grifo' && !o.on) offer(o.pos, d.r!, { label: 'Abrir el agua', name: d.name!, act: () => { o.set(true); this.flag('brote:' + d.id); g.emit('splash', { ...o.pos, y: o.pos.y + 1.4 }); this.say('toast', 'La tierra bebe. Algo empieza a crecer'); this.tip('brote'); this.save(); } });
      else if (d.kind === 'cerrojo' && !o.on) offer(o.pos, 3, { label: 'Examinar', name: 'Puerta con cerrojo por dentro', act: () => this.play(this.inspect(TEXTS.cerrojo)) });
      else if (d.kind === 'tictac' && !o.on) offer(o.pos, 3, { label: 'Examinar', name: 'Mecanismo desbocado', act: () => this.play(this.inspect(TEXTS.tictac)) });
      else if (d.kind === 'shipgun' && !o.on) offer(o.pos, d.r ?? 2.4, { label: this.has('mecha') ? 'Poner la mecha' : 'Examinar', name: 'Cañón cargado', act: () => this.play(this.fireShip(o)) });
      else if (d.kind === 'helm') offer(o.pos, d.r ?? 2.4, { label: this.sailed ? 'Zarpar' : 'Examinar', name: 'Timón', act: () => this.play(this.sailed ? this.setSail() : this.inspect(this.has('banquete') ? 'No se mueve ni un dedo. En la madera hay marcas recientes: una patada, dos patadas y un mordisco.' : 'Un timón enorme, duro como una piedra. En el centro hay un hueco con forma de tiburón.')) });
      else if (d.kind === 'magicDoor' && d.needs && !this.has(d.needs)) continue;
      else if (d.kind === 'magicDoor') offer(o.pos, 2.3, { label: 'Viajar', name: 'Puerta mágica', act: () => { g.emit('door', o.pos); this.request = 'map'; } });
      else if (d.kind === 'shop' && d.needs && !this.has(d.needs)) continue;
      else if (d.kind === 'shop') offer(o.pos, d.r ?? 2.4, { label: 'Comprar', name: 'Tienda', act: () => { this.request = 'shop'; } });
      else if (d.kind === 'rubble' && !o.on) offer(o.pos, d.r! + 1.6, { label: 'Examinar', name: 'Derrumbe', act: () => this.play(this.inspect(TEXTS.rubble)) });
      else if (d.kind === 'web' && !o.on) offer(o.pos, d.r! + 1.6, { label: 'Examinar', name: 'Telaraña gruesa', act: () => this.play(this.inspect(TEXTS.nest)) });
      else if (d.kind === 'slab' && !o.on) offer(o.pos, 3, { label: 'Examinar', name: 'Suelo agrietado', act: () => this.play(this.inspect(TEXTS.cracked)) });
      else if (d.kind === 'rust' && !o.on) offer(o.pos, 2.6, { label: 'Examinar', name: 'Reja oxidada', act: () => this.play(this.inspect(TEXTS.rust)) });
      else if (d.kind === 'veil' && !o.on) offer(o.pos, 2.8, { label: 'Examinar', name: 'Velo de ánimas', act: () => this.play(this.inspect(TEXTS.veil)) });
      else if (d.kind === 'portcullis' && !o.on) offer(o.pos, 4.5, { label: 'Examinar', name: 'Rastrillo', act: () => this.play(this.inspect(TEXTS.portcullis)) });
      else if (d.kind === 'mist' && (d.group ?? d.id) === 'puerto') { if (!o.on && d.name) offer(o.pos, 5, { label: 'Encender el farol', name: d.name, act: () => this.play(this.archScene(o)) }); }
      else if (d.kind === 'customs' && !o.on) offer(o.pos, 2.6, { label: 'Examinar', name: 'Puerta de la Aduana', act: () => this.play(this.inspect(TEXTS.customs)) });
      else if (d.kind === 'diary' && this.has('gate:aduana')) offer(o.pos, 2.6, { label: 'Leer', name: 'Diario del capitán', act: () => this.play(this.diary(o)) });
      else if (d.kind === 'bottle' && !o.on) offer(o.pos, 2.2, { label: 'Leer', name: 'Botella con un papel', act: () => this.play(this.readBottle(o)) });
      else if (d.kind === 'beacon' && !o.on) offer(o.pos, 3.4, { label: this.has('diario') ? 'Encender el faro' : 'Examinar', name: 'Gran linterna', act: () => this.play(this.lightUp(o)) });
      else if (d.kind === 'mist' && !o.on) offer(o.pos, 5, { label: 'Examinar', name: 'Velo de luz', act: () => this.play(this.has('equipo') ? this.mistScene(o) : this.inspect(TEXTS.mist)) });
      else if (d.kind === 'mudbridge' && !o.on) offer({ ...o.pos, z: o.pos.z - 2 }, 5, { label: 'Examinar', name: 'Puente hundido', act: () => this.play(this.has('equipo') ? this.bridgeScene(o) : this.inspect(TEXTS.bridge)) });
      else if (d.kind === 'crack' && !o.on) offer(o.pos, 2.8, { label: 'Examinar', name: 'Rendija', act: () => this.play(this.inspect(TEXTS.crack)) });
      else if (d.kind === 'volt' && !o.on) offer(o.pos, 2.8, { label: 'Examinar', name: 'Puerta galvánica', act: () => this.play(this.inspect(TEXTS.volt)) });
      else if (d.kind === 'arc' && !o.on) offer({ ...o.pos, z: o.pos.z - 2 }, 5, { label: 'Examinar', name: 'Valla de rayos', act: () => this.play(this.inspect(TEXTS.arc)) });
      else if (d.kind === 'coil' && !o.on) offer(o.pos, 3.6, { label: 'Examinar', name: 'Bobina goblin', act: () => this.play(this.inspect(TEXTS.coil)) });
      else if (d.kind === 'mecha' && o.on && this.has('metal_une')) offer(o.pos, 4.4, { label: 'Examinar', name: 'Mecha apagado', act: () => this.play(this.inspect(TEXTS.mecha)) });
      else if (d.kind === 'flask') offer(o.pos, d.r!, { label: 'Mejorar slimes', name: 'Matraz grande', act: () => { this.request = 'flask'; } });
      else if (d.kind === 'pond' && !o.on) offer(o.pos, 6, this.count('pieza:') >= 6 ? { label: 'Devolver los pedazos', name: 'Estanque', act: () => this.play(this.pondScene(o)) } : { label: 'Examinar', name: 'Estanque', act: () => this.play(this.inspect(TEXTS.pond)) });
      else if (d.kind === 'thornlock' && !o.on) offer(o.pos, 2.8, { label: 'Examinar', name: 'Cerradura de espino', act: () => this.play(this.inspect(TEXTS.thornlock)) });
      else if (d.kind === 'thorndoor' && !o.on && d.id !== 'bosque') offer(o.pos, d.r! + 1, { label: 'Examinar', name: 'Muro de zarzas', act: () => this.play(this.inspect(d.id === 'cima' ? TEXTS.thornTop : TEXTS.thornTown)) });
      else if (d.kind === 'root' && !o.on) offer(o.pos, 3.4, { label: 'Examinar', name: 'Corazón de zarza', act: () => this.play(this.inspect(TEXTS.root)) });
      else if (d.kind === 'ember' && !o.on && d.name) offer(o.pos, 1.9, { label: 'Examinar', name: d.name, act: () => this.play(this.inspect('Un frasco rojo, tibio y nervioso. Un golpe y revienta: lo que tenga cerca, arde.')) });
      else if (d.kind === 'ember' && !o.on) offer(o.pos, 1.9, { label: 'Examinar', name: 'Rosa de brasa', act: () => this.play(this.inspect(TEXTS.ember)) });
      else if (d.kind === 'tomb') offer(o.pos, d.r!, this.count('recuerdo:') >= MEMORIES && !o.on ? { label: 'Dejar los recuerdos', name: d.name!, act: () => this.play(this.tomb(o)) } : { label: 'Examinar', name: d.name!, act: () => this.play(this.tomb(o)) });
      else if (d.kind === 'temper') offer(o.pos, d.r!, { label: 'Templar armas', name: 'Rosal templador', act: () => { this.request = 'temper'; } });
      else if (d.kind === 'minedoor' && !o.on && p.pos.z < o.pos.z) offer({ ...o.pos, z: o.pos.z - 1.5 }, 4, { label: 'Levantar la tranca', name: 'Portón de la mina', act: () => { g.props.open(o, g); this.flag('gate:mina'); this.flag('q_mina'); g.emit('door', o.pos, { kind: 'raices' }); this.say('toast', 'Por dentro solo estaba atrancado'); this.save(); this.checkQuests(); } });
      else if (d.kind === 'minedoor' && !o.on) offer({ ...o.pos, z: o.pos.z + 1.5 }, 4, { label: 'Examinar', name: 'Portón de la mina', act: () => this.play(this.inspect(TEXTS.minedoor)) });
      else if (d.kind === 'plug' && !o.on) offer(o.pos, d.r! + 2.4, { label: 'Examinar', name: 'Tapón de magma', act: () => this.play(this.inspect(TEXTS.plug)) });
      else if (d.kind === 'breach' && !o.on) offer(o.pos, d.r! + 2, { label: 'Examinar', name: 'Pared cuarteada', act: () => this.play(this.inspect(TEXTS.breach)) });
      else if (d.kind === 'bonegate' && !o.on && p.pos.x < o.pos.x) offer({ ...o.pos, x: o.pos.x - 1.8 }, 5, { label: 'Quitar la tranca', name: 'Portón de huesos', act: () => { g.props.open(o, g); this.flag('gate:huesos'); g.emit('door', o.pos, { kind: 'raices' }); this.say('toast', 'Paso abierto: del Páramo a la Fragua sin bajarse de la montura'); this.save(); this.checkQuests(); } });
      else if (d.kind === 'bonegate' && !o.on) offer({ ...o.pos, x: o.pos.x + 1.8 }, 5, { label: 'Examinar', name: 'Portón de huesos', act: () => this.play(this.inspect(TEXTS.bonegate)) });
      else if (d.kind === 'boulder' && !o.on) offer(o.pos, d.r! + 1.9, { label: 'Examinar', name: 'Peñasco encajado', act: () => this.play(this.inspect(TEXTS.boulder)) });
      else if (d.kind === 'drift' && !o.on) offer(o.pos, d.r! + 2.2, { label: 'Examinar', name: 'Duna obstinada', act: () => this.play(this.inspect(TEXTS.drift)) });
      else if (d.kind === 'shell' && !o.on) offer(o.pos, 2.2, { label: 'Escuchar', name: 'Caracola fósil', act: () => this.play(this.listen(o)) });
      else if (d.kind === 'clawwall' && !this.has('lobo_une')) offer(o.pos, 2.2, { label: 'Examinar', name: 'Pared arañada', act: () => this.play(this.inspect(TEXTS.clawwall)) });
      else if (d.kind === 'cria' && !o.on) offer(o.pos, 2.3, { label: 'Tender la mano', name: HATCH[d.id].name, act: () => this.play(this.hatchling(o)) });
      else if (d.kind === 'cart' || d.kind === 'cartstop') offer(o.pos, 3.4, { label: 'Subir', name: 'Vagoneta', act: () => this.board(d.kind === 'cart' ? 1 : -1) });
      else if (d.kind === 'hat' && o.on) offer(o.pos, d.r!, { label: 'Examinar', name: 'Un sombrero', act: () => this.play(this.inspect(this.has('lino_fin') ? TEXTS.hatKnown : TEXTS.hat)) });
      else if (d.kind === 'fount') offer(o.pos, 4.2, this.has('claro_luz') ? { label: 'Despertar su poder', name: 'Fuente de luz', act: () => { this.request = 'fount'; } } : { label: 'Examinar', name: 'Fuente de luz', act: () => this.play(this.inspect('Apenas queda un dedo de luz en el fondo. Se mueve despacio, como si también tuviera sueño.')) });
      else if (d.kind === 'anvil' && d.id === 'brok') offer(o.pos, 2.4, this.has('fragua_viva') ? { label: 'Mejorar armas', name: 'Yunque de Brok', act: () => { this.request = 'anvil'; } } : { label: 'Examinar', name: 'Yunque frío', act: () => this.play(this.inspect(TEXTS.coldanvil)) });
      else if (d.kind === 'anvil' && d.id === 'puerto') { if (this.harborFree) offer(o.pos, 2.4, { label: 'Mejorar armas', name: 'Banco de Vieja Ancla', act: () => { this.request = 'anvil'; } }); }
      else if (d.kind === 'anvil' && this.has('dura')) offer(o.pos, 2.4, { label: 'Mejorar armas', name: 'Yunque de Dura', act: () => { this.request = 'anvil'; } });
      else if (d.kind === 'amulet' && d.id === 'agua' && !o.on && !this.has('sala')) offer(o.pos, 3, { label: 'Examinar', name: 'Jaula de raíces', act: () => this.play(this.inspect(`Las raíces se cierran alrededor de algo que late. ${3 - this.count('crystal_') === 1 ? 'Falta una raíz de luz' : `Faltan ${3 - this.count('crystal_')} raíces de luz`} por despertar.`)) });
    }
  }
  /** El Mecha Goblin despierta en cuanto alguien pisa su taller. */
  private wake2(): void { this.wakeShip(); if (this.scene) return; this.wakeKeep(); if (this.scene) return; this.wakeTheater(); if (this.scene) return; this.wakeLair(); if (this.scene) return; const p = this.g.player; if (!this.scene && !p.dead && p.onGround && this.g.level.region(p.pos.x, p.pos.z)?.id === 'paramo') { if (this.flag('paramo_visto')) { this.flag('gate:brecha'); this.checkQuests(); this.save(); } if (!this.has('costa_vista') && this.has('gate:costa') && Math.hypot(p.pos.x - MP.look[0], p.pos.z - MP.look[1]) < 8 && p.pos.y > 27 && !this.g.inDanger()) { this.play(this.seaScene()); return; } } if (p.pos.x < -590 && !p.dead) { if (this.flag('puerto_visto')) this.save(); if (this.has('faro') && this.has('diario') && !this.harborFree && !this.has('tiburon_listo') && this.g.arenas.active === null && Math.hypot(p.pos.x - OLD.x, p.pos.z - OLD.z) > 20) this.flag('tiburon_listo'); }
    if (this.has('gate:lagarto') && !this.has('arena:lagarto') && !this.has('lagarto_listo') && !p.dead && this.g.arenas.active === null) { const a = this.g.level.arenas.find((k) => k.id === 'lagarto')!; if (dist2(p.pos, a) > a.r + 1) this.flag('lagarto_listo'); } if (this.has('guarida_fin') && this.has('gate:cima') && !this.has('arena:bruja') && !this.has('bruja_lista') && !p.dead && this.g.arenas.active === null) { const a = this.g.level.arenas.find((k) => k.id === 'bruja')!; if (dist2(p.pos, a) > a.r + 2) this.flag('bruja_lista'); } if (this.scene || this.has('arena:mecha') || this.has('mecha_listo') || !this.has('gate:taller') || p.dead || !p.onGround) return; const a = this.g.level.arenas.find((k) => k.id === 'mecha')!; if (dist2(p.pos, a) < a.r - 3 && Math.abs(p.pos.y - a.y) < 4) this.play(this.bossScene()); }
  /** Tecla de usar. Devuelve true si aquí se ha hecho algo. */
  use(): boolean { if (!this.near || this.near.table) return false; this.near.act(); return true; }

  private openChest(o: Prop): void {
    const d = o.def, g = this.g;
    if (d.lock && !this.has(d.lock)) {
      const k = d.lock.split(':')[0]; g.emit('denied', o.pos, { text: k === 'camp' ? 'Cerrado: vence a los enemigos que lo guardan' : k === 'bell' ? 'Cerrado: las tres campanas deben sonar juntas' : k === 'arena' ? 'Cerrado: supera antes la sala' : k === 'vuelta' ? 'Cerrado: antes, una vuelta al circuito' : 'Cerrado: una luz perdida lo abriría' }); return;
    }
    o.set(true); this.data.taken['chest:' + d.id] = true; g.emit('chest', o.pos, { kind: 'open' });
    if (d.coins) g.props.drop(g, { x: o.pos.x, y: o.pos.y + 0.9, z: o.pos.z }, d.coins);
    if (d.gives) this.treasure(d.gives, d.id);
    this.save();
  }
  private treasure(kind: 'heart' | 'mana', id: string): void {
    const p = this.g.player, was = p.maxHp; this.data.taken[`${kind}:${id}`] = true; this.apply();
    const n = Object.keys(this.data.taken).filter((k) => k.startsWith('heart:')).length;
    if (kind === 'mana') { p.mana = p.maxMana; this.say('banner', 'Fragmento de maná|Una casilla más de maná'); }
    else { if (p.maxHp > was) p.hp = p.maxHp; this.say('banner', p.maxHp > was ? 'Corazón completo|Vida máxima +10' : `Fragmento de corazón|${n % 4} de 4: al reunir cuatro sube la vida máxima`); }
  }
  /** Lo que se recoge al tocarlo. */
  private pick(): void {
    const g = this.g, p = g.player; if (p.dead) return; const shut = !this.beganAt(p.pos);
    for (const o of g.props.list) {
      const k = o.def.kind; if (o.on || shut && k !== 'heart' && k !== 'mana' && k !== 'gem' || (k !== 'heart' && k !== 'mana' && k !== 'score' && k !== 'ingredient' && k !== 'amulet' && k !== 'gem' && k !== 'relic' && k !== 'piece' && k !== 'page' && k !== 'memory')) continue;
      if (dist3(p.center, { ...o.pos, y: o.pos.y + 0.9 }) > (k === 'amulet' || k === 'relic' ? 1.7 : 1.35)) continue;
      if (k === 'relic') { if (this.has(o.def.needs ?? 'intro')) { this.play(o.def.id in CLUES ? this.takeClue(o) : o.def.id === 'arca' ? this.takeArk(o) : o.def.id === 'pertiga' ? this.takePole(o) : o.def.id === 'mecha' ? this.takeFuse(o) : o.def.id === 'rueda' ? this.takeWheel(o) : this.takeBell(o)); return; } continue; }
      if (k === 'piece') { if (!o.def.needs || this.has(o.def.needs)) this.takePiece(o); continue; }
      if (k === 'page') { if (!o.def.needs || this.has(o.def.needs)) { this.play(this.takePage(o)); return; } continue; }
      if (k === 'memory') { this.play(this.keepsake(o)); return; }
      if (k === 'gem' && o.def.needs && !this.has(o.def.needs)) continue;
      if (k === 'amulet') { if (this.has(o.def.id === 'agua' ? 'sala' : o.def.needs ?? 'intro')) { this.play(this.takeAmulet(o)); return; } continue; }
      o.set(true); g.emit('pickup', { ...o.pos, y: o.pos.y + 0.8 }, { kind: k });
      if (k === 'ingredient') { this.flag('ing_' + o.def.id); const L = o.def.id in INGREDIENTS ? INGREDIENTS : VALLEY_INGREDIENTS, n = this.ing(L), m = Object.keys(L).length; this.say('toast', `${L[o.def.id].name} (${n}/${m})${n >= m ? ' · Están todos' : ''}`); }
      else if (k === 'score') { this.data.taken['score:' + o.def.id] = true; this.play(this.readScore(o.def.id)); }
      else if (k === 'gem') { this.data.taken['gem:' + o.def.id] = true; this.say('banner', 'Gema estelar|Paga una mejora entera en el yunque de Dura'); }
      else this.treasure(k, o.def.id);
      this.save(); if (this.scene) return;
    }
  }
  private *readScore(id: string): Scene { const s = id === 'valle' ? TEXTS.scoreValley : id === 'claro' ? TEXTS.scoreGlade : id === 'pantano' ? TEXTS.scoreBog : id === 'slimes' ? TEXTS.scoreSlimes : id === 'espinas' ? TEXTS.scoreThorn : id === 'volcan' ? TEXTS.scoreForge : id === 'paramo' ? TEXTS.scoreMoor : id === 'puerto' ? TEXTS.scoreHarbor : id === 'castillo' ? TEXTS.scoreCastle : id === 'teatro' ? TEXTS.scoreTheater : id === 'guarida' ? TEXTS.scoreLair : TEXTS.score; yield this.narr(`Partitura: «${s[0]}».`); yield this.narr(s[1]); }
  wake(c: Prop): void {
    c.set(true); this.flag('crystal_' + c.def.id); this.g.emit('crystal', { ...c.pos, y: c.pos.y + 1 }); const n = this.count('crystal_');
    this.g.player.mana = this.g.player.maxMana;
    this.say('toast', n < 3 ? `Raíz de luz despierta (${n}/3)` : 'Las tres raíces de luz arden'); this.save(); this.checkQuests();
    if (n >= 3) this.play(this.hall());
  }

  // --- Mesas, viaje y mapa ---
  private toTable(t: Table): void {
    const p = this.g.player, at = this.g.standBy(t); p.pos = at; p.vel = { x: 0, y: 0, z: 0 }; p.yaw = yawOf(t.x - at.x, t.z - at.z);
    p.checkpoint = { pos: { ...at }, yaw: p.yaw, name: t.name }; p.setSafe(); this.g.snapCamera = true;
  }
  /** Plano corto mientras despierta: en una torre, desde abajo no se ve. */
  private *rouse(t: Table): Scene {
    const c = t.crystal!, p = this.g.player, a = Math.atan2(p.pos.x - c.x, p.pos.z - c.z) + 0.35, D = 3.4 + c.s * 3.4, y = c.y + c.cy; p.yaw = a + Math.PI - 0.35; this.partner = null;
    const x = c.x + Math.sin(a) * D, z = c.z + Math.cos(a) * D; this.shot = { pos: { x, y: Math.max(y - D * 0.16, this.g.level.height(x, z) + 1.2), z }, look: { x: c.x, y: y - 0.1, z: c.z }, cut: true }; yield this.wait(0.45); this.wakeCrystal(t); yield this.wait(1.5);
  }
  /** Un cristal despierta: destello amarillo, y los monstruos que hubiera cerca salen despedidos. */
  wakeCrystal(t: Table): void {
    if (this.data.rests.includes(t.name)) return; const c = t.crystal, g = this.g; this.data.rests.push(t.name); g.light(); this.reveal(t, 78);
    if (c) { const at = { x: c.x, y: c.y + c.cy, z: c.z }; g.emit('wake', at, { r: c.r, color: '#ffd84a' }); for (const e of g.enemies) if (!e.dead && !e.boss && !e.spawn.arena && !e.flying && dist2(e.pos, c) < c.r && Math.abs(e.pos.y - c.y) < 12) { const d = dist2(e.pos, c) || 1; e.vel.x += (e.pos.x - c.x) / d * 16; e.vel.z += (e.pos.z - c.z) / d * 16; e.vel.y = 7; e.onGround = false; e.stun = Math.max(e.stun, 0.8); } }
    this.say('toast', `${t.name}: cristal despierto. Ya puedes viajar hasta aquí`); this.tip('cristal'); this.save();
  }
  rested(t: Table): void {
    if (!this.has('banquete') || this.sailed) delete this.data.flags.noche_puerto; if (!this.data.rests.includes(t.name)) this.wakeCrystal(t); else this.say('toast', `${t.name}: partida guardada`);
    this.data.last = t.name; this.save();
  }
  travel(name: string): boolean {
    const t = this.g.level.tables.find((k) => k.name === name);
    if (!t || !this.data.rests.includes(name) || this.g.inDanger()) return false;
    this.g.player.halt(this.g); this.g.setLock(null); this.g.projectiles = []; this.toTable(t); this.data.last = name; this.g.emit('respawn', this.g.player.center); this.save(); return true;
  }
  fogOf(id: string): string { return id === 'brisaclara' ? this.data.fog : this.data.fogs[id] ?? '0'.repeat(FOG * FOG); }
  /** ¿Se ha pisado ya esta región? */
  visited(id: string): boolean { return this.fogOf(id).includes('1'); }
  private reveal(at: { x: number; z: number }, r: number): void {
    for (const q of this.g.level.regions) {
      const S = q.size, c = S / FOG;
      if (Math.max(Math.abs(at.x - q.cx), Math.abs(at.z - q.cz)) > S / 2 + r) continue; const f = [...this.fogOf(q.id)]; let ch = false;
      for (let i = 0; i < FOG; i++) for (let j = 0; j < FOG; j++) if (f[i * FOG + j] === '0' && Math.hypot((i + 0.5) * c - S / 2 + q.cx - at.x, (j + 0.5) * c - S / 2 + q.cz - at.z) < r) { f[i * FOG + j] = '1'; ch = true; }
      if (!ch) continue; if (q.id === 'brisaclara') this.data.fog = f.join(''); else this.data.fogs[q.id] = f.join('');
    }
  }
  buy(what: 'potion' | 'shard'): string | null {
    const why = this.cannotBuy(what); if (why) return why;
    this.data.coins -= C.shop[what];
    if (what === 'potion') this.g.player.potions++; else { this.data.shards++; this.apply(); this.g.player.hp = Math.min(this.g.player.maxHp, this.g.player.hp + C.shop.shardHp); }
    this.g.emit('buy', this.g.player.center); this.save(); return null;
  }
  cannotBuy(what: 'potion' | 'shard'): string | null {
    if (what === 'potion' ? this.g.player.potions >= C.potion.max : this.data.shards >= C.shop.shardMax) return what === 'potion' ? 'No te caben más' : 'No quedan a la venta';
    const m = C.shop[what] - this.data.coins; return m > 0 ? `Te faltan ${m} monedas` : null;
  }
  gateOpened(p: Prop): void {
    this.flag('gate:' + p.def.id); this.say('toast', ({ rubble: 'El derrumbe salta por los aires', web: 'La telaraña arde', rust: 'El ácido se come la reja', veil: 'El velo se deshace a tu paso', crack: 'La Slime Rosa se cuela y ensancha el hueco desde dentro', volt: 'El Slime Metálico saluda a la puerta, y la puerta se abre', thornlock: 'La ropera entra hasta la cazoleta. Dentro, algo hace clic', plug: 'El magma cruje, se vuelve piedra y se cae a trozos', boulder: '¡Pleno! El peñasco salta en pedazos', drift: 'La duna se levanta, da media vuelta y se va', tictac: 'Tic… Las ruedas se quedan quietas, y ya no arrancan', cerrojo: 'Un hilo de seda se cuela por la rendija y descorre el cerrojo desde dentro' } as Record<string, string>)[p.def.kind] ?? 'El suelo se hunde'); if (p.def.id === 'fragua') this.say('banner', 'El camino de la fragua está abierto|Al oeste, los enanos han dejado de picar'); this.finishValley(); this.save(); this.checkQuests();
    if (p.def.kind === 'slab' && this.count('gate:hondo') >= 2 && this.flag('fase3')) { this.checkQuests(); this.say('banner', 'Brisaclara y su bosque, sin secretos|O casi. El Ojo sigue abierto.'); this.due = 'Algo ha crujido bajo la tierra, y algo lo ha oído desde arriba.'; this.save(); }
  }
  arenaWon(d: ArenaDef): void { this.unlock('arena:' + d.id, `${d.name}: superada`); this.g.player.reviveAll(0.5); this.checkQuests(); this.finishBog(); if (d.id === 'tiburon') { this.freeHarbor(); return; } if (d.id === 'sunny') return; if (d.id === 'conde') { this.play(this.condeFalls()); return; } { const i = ACTS.findIndex((a) => a.id === d.id); if (i >= 0) { this.play(this.actWon(i)); return; } } if (d.id === 'titere') { this.play(this.curtainCall()); return; } if (d.id === 'gato') { this.play(this.catFree()); return; } if (d.id === 'mecha') { this.play(this.rescue()); return; } if (d.id === 'lagarto') { this.play(this.wolfScene()); return; } if (d.id === 'bruja' && !this.has('esgrimista_une')) this.flag('esgrimista_une'); if (d.id === 'duelo') { const p = this.g.player; p.hp = Math.max(p.hp, p.maxHp * 0.5); this.play(this.duelWon()); } }
  /** Consejo de cada personaje la primera vez que entra. */
  swapped(id: CharId): void { if (id !== 'espadachin') this.tip(id); if (id === 'rosa') this.tip('rendija'); if (id === 'metal') { this.tip('volt'); if (this.g.player.team.includes('rosa')) this.tip('pintura'); } if (id === 'esgrimista') this.tip('espino'); if (id === 'lobodragon') this.tip('trepar'); }
  /** Campamento limpio: no vuelve y su cofre se abre. */
  campCleared(id: string): void { this.unlock('camp:' + id, 'Campamento despejado: el cofre se abre'); this.checkQuests(); }
}
