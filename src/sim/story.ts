// Historia: escenas, diálogos, misiones, vecinos, mesas y lo que se guarda.
// Una escena es un generador que entrega pasos; cada paso dura hasta que
// devuelve true. Así el guion se lee de arriba abajo.
import { CONFIG as C } from '../data/config.ts';
import type { InputFrame } from '../core/input.ts';
import { dist2, dist3, yawOf, type V3 } from '../core/math.ts';
import { CRYSTALS, INGREDIENTS, INTRO, TEXTS, TIPS, VILLAGERS } from '../data/story.ts';
import type { Game } from './game.ts';
import type { ArenaDef, NpcDef, Table } from './level.ts';
import { AMULET_IDS, AMULETS, CHAR_IDS, CHARS, type AmuletId, type CharId } from '../data/characters.ts';
import { bonusHp, FOG, gemsLeft, maxMana, type Progress } from './progress.ts';
import type { Prop } from './props.ts';

type Step = (dt: number, f: InputFrame) => boolean;
type Scene = Generator<Step, void, void>;
export interface Dialog { who: string; text: string; voice: string; npc: string | null; shown: number; options?: string[]; sel: number }
export interface Quest { id: string; title: string; text: string; at: V3 | null; done: boolean }
export interface Near { label: string; name: string; pos: V3; table?: Table; act(): void }
/** Toma de cámara impuesta por una escena. */
export interface Shot { pos: V3; look: V3; cut: boolean }
const TEXT_SPEED = 42;

export class Story {
  data: Progress;
  dialog: Dialog | null = null;
  /** Narración: ficha, segundos de texto y segundos de toma. */
  intro: { i: number; t: number; s: number } | null = null;
  shot: Shot | null = null;
  near: Near | null = null;
  /** Vecino con el que se habla (la cámara lo encuadra). */
  partner: NpcDef | null = null;
  /** Ventana que la partida pide abrir. */
  request: 'shop' | 'map' | 'anvil' | null = null;
  onSave = (_p: Progress): void => {};
  private g: Game;
  private scene: Scene | null = null; private step: Step | null = null;
  private fogT = 0; private known = new Set<string>();
  private choice = 0;

  constructor(g: Game, data: Progress) {
    this.g = g; this.data = data; if (this.has('equipo')) { g.player.team = [...CHAR_IDS]; if (data.who in CHARS) g.player.setWho(data.who as CharId); } this.apply();
    g.player.hp = g.player.maxHp; g.player.mana = g.player.maxMana; g.player.potions = data.potions;
    for (const c of g.props.of('crystal')) c.on = this.has('crystal_' + c.def.id);
    for (const b of g.props.of('bell')) b.on = this.has('bell:' + b.def.group);
    for (const k of ['chest', 'heart', 'mana', 'score', 'gem'] as const) for (const p of g.props.of(k)) p.on = !!data.taken[k + ':' + p.def.id];
    for (const p of g.props.of('ingredient')) p.on = this.has('ing_' + p.def.id);
    for (const p of g.props.of('amulet')) p.on = this.has('amulet_' + p.def.id);
    for (const q of this.quests()) if (!q.done) this.known.add(q.id);
    const last = g.level.tables.find((t) => t.name === data.last);
    if (last) this.toTable(last);
  }

  // --- Estado ---
  has = (f: string): boolean => !!this.data.flags[f];
  flag(f: string): boolean { if (this.has(f)) return false; this.data.flags[f] = true; return true; }
  count(prefix: string): number { return Object.keys(this.data.flags).filter((k) => k.startsWith(prefix)).length; }
  get busy(): boolean { return !!this.scene || !!this.intro; }
  save(): void { this.data.potions = this.g.player.potions; this.data.who = this.g.player.who; this.onSave(this.data); }
  apply(): void { const p = this.g.player; p.bonusHp = bonusHp(this.data); p.maxHp = p.maxHpOf(p.who); p.maxMana = maxMana(this.data); p.stars = { ...this.data.stars }; p.amulets = new Set(AMULET_IDS.filter((a) => this.has('amulet_' + a) && !this.data.off.includes(a))); p.hp = Math.min(p.hp, p.maxHp); }
  get owned(): AmuletId[] { return AMULET_IDS.filter((a) => this.has('amulet_' + a)); }
  /** Pone o quita un amuleto de su pétalo (cada pétalo admite uno). */
  toggleAmulet(id: AmuletId): void {
    const off = new Set(this.data.off);
    if (off.has(id)) { off.delete(id); for (const o of this.owned) if (o !== id && AMULETS[o].slot === AMULETS[id].slot) off.add(o); } else off.add(id);
    this.data.off = [...off]; this.apply(); this.save();
  }
  /** ¿Está este vecino en su sitio? Los compañeros dejan la taberna al unirse. */
  present = (n: NpcDef): boolean => !((n.id === 'maga' || n.id === 'artificiero') && this.has('equipo')) && (n.id !== 'dura' || this.has('gate:cantera') || !this.has('intro'));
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
    const out: Quest[] = [], cr = this.count('crystal_'), ing = this.count('ing_');
    out.push({ id: 'amigos', title: 'Los amigos de la taberna', text: 'Busca a la Maga y al Artificiero en la taberna', at: npc('maga'), done: h('friends') });
    if (h('friends')) {
      const dark = this.g.props.of('crystal').filter((c) => !c.on);
      out.push({ id: 'recuerda', title: 'El que recuerda', done: h('friends2'),
        text: h('amulet_agua') ? 'Vuelve a la taberna y cuéntales lo que has encontrado' : h('sala') ? 'La jaula de raíces se ha abierto: baja a la Gran sala' : `Despierta las raíces de luz del bosque: ${cr}/3 (Montículo, copas del Gran Árbol y tronco caído)`,
        at: h('amulet_agua') ? npc('maga') : h('sala') ? this.g.props.get('amulet', 'agua')?.pos ?? null : near(dark) });
    }
    if (h('q_alquimista')) out.push({ id: 'alquimista', title: 'El encargo del alquimista', done: h('alch_done'),
      text: ing >= 3 ? 'Lleva los ingredientes al Alquimista' : `Ingredientes del bosque: ${ing}/3 (${Object.entries(INGREDIENTS).filter(([k]) => !h('ing_' + k)).map(([, v]) => v.name.toLowerCase()).join(', ')})`,
      at: ing >= 3 ? npc('alquimista') : near(this.g.props.of('ingredient').filter((p) => !p.on)) });
    // --- Fase 3: con el equipo completo ---
    if (h('equipo')) {
      const pr = (kind: string, id: string) => this.g.props.list.find((p) => p.def.kind === kind && p.def.id === id)?.pos ?? null;
      if (h('q_molino') || h('amulet_viento')) out.push({ id: 'molino', title: 'La brisa dormida', done: h('amulet_viento'), text: 'Sube al Peñón del Viento con el gancho del Artificiero: está junto al molino', at: pr('amulet', 'viento') });
      if (h('q_cantera') || h('gate:cantera')) out.push({ id: 'cantera', title: 'La cantera muda', done: h('amulet_fuego'), text: !h('gate:cantera') ? 'Abre el derrumbe de la cantera con una bomba del Artificiero' : !h('arena:forja') ? 'Entra en la Forja fría y sobrevive' : 'Recoge el amuleto de fuego', at: !h('gate:cantera') ? pr('rubble', 'cantera') : pr('amulet', 'fuego') });
      if (h('amulet_fuego')) out.push({ id: 'nido', title: 'Lo que teje la oscuridad', done: h('amulet_tierra'), text: !h('gate:nido') ? 'Quema la telaraña gruesa que hay tras el tronco caído' : !h('arena:nido') ? 'Vence a la Tejedora en su nido' : 'Recoge el amuleto de tierra', at: !h('gate:nido') ? pr('web', 'nido') : pr('amulet', 'tierra') });
      if (h('amulet_tierra')) out.push({ id: 'hondo', title: 'Suelo hueco', done: h('fase3'), text: `Rompe los suelos agrietados cayendo desde muy alto: ${this.count('gate:hondo')}/2`, at: near(this.g.props.of('slab').filter((p) => !p.on)) });
    }
    return out;
  }
  tracked(): Quest | null { const l = this.quests().filter((q) => !q.done); return this.data.track === 'none' ? null : l.find((q) => q.id === this.data.track) ?? l[0] ?? null; }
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
    if (r.done) { this.scene = this.step = null; this.dialog = null; this.partner = null; this.shot = null; this.checkQuests(); this.save(); } else this.step = r.value;
  }
  update(dt: number, f: InputFrame): void {
    this.data.time += dt;
    if (this.scene) { if (this.step!(dt, f)) this.next(); return; }
    this.updateNear(); this.pick();
    this.fogT -= dt; if (this.fogT <= 0) { this.fogT = 0.5; this.reveal(this.g.player.pos, 24); }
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
    yield this.mage('Descansa en las mesas del camino. La puerta de la taberna te llevará a cualquiera en la que te hayas sentado.');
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
    this.flag('friends2'); this.data.coins += 60; this.g.emit('omen', this.g.player.center);
    yield this.wait(1.6);
    yield this.narr('Sobre el bosque, el Ojo se abre un poco más. Por primera vez, parece mirar hacia aquí.');
    yield* this.join();
  }
  /** La Maga y el Artificiero se unen: a partir de aquí, relevo. */
  private *join(): Scene {
    yield this.smith('Bueno, jefe. Tú dirás quién va delante.');
    this.flag('equipo'); const p = this.g.player; p.team = [...CHAR_IDS]; this.g.emit('swap', p.center, { kind: 'equipo' });
    this.say('banner', 'Equipo completo|La Maga y el Artificiero se unen a la expedición'); yield this.wait(0.8);
    yield this.mage('En la aldea hay gente que necesita ayuda. El Panadero mira al molino como si fuera un enfermo, y la Guardia no pega ojo por la cantera.');
    this.tip('relevo');
  }
  private *alchemist(): Scene {
    const n = this.count('ing_');
    if (this.has('alch_done')) { yield this.alch('El caldero ya huele a esperanza. O a azufre. Me faltan la raíz de mandrágora y el musgo del acueducto: el valle, cuando abran el paso.'); return; }
    if (!this.has('q_alquimista')) {
      yield this.alch('Viajero. Bien. Estoy a un caldero de un remedio contra la mirada del Ojo… o de algo parecido.');
      yield this.alch('Me faltan cinco ingredientes. Dos crecen en el valle, así que tendrán que esperar. Los otros tres están en el bosque: seta luminosa, flor de hada y baya dorada.');
      yield this.ask('Alquimista', 'La seta, en un hueco húmedo; la flor, muy arriba; la baya, muy abajo. ¿Me los traerás?', ['Cuenta con ello', 'Ahora no'], 'alchemist', 'alquimista');
      if (this.choice === 1) { yield this.alch('Lo entiendo. El caldero no se va a ningún sitio.'); return; }
      this.flag('q_alquimista'); yield this.alch('Entonces no pises nada que brille. Salvo que brille en dorado.');
      if (this.count('ing_') < 3) return;
    } else if (n < 3) { yield this.alch(`Llevas ${n} de 3. Te faltan: ${Object.entries(INGREDIENTS).filter(([k]) => !this.has('ing_' + k)).map(([, v]) => `${v.name.toLowerCase()} (${v.where})`).join(', ')}.`); return; }
    yield this.alch('Seta, flor y baya. Déjame… una pizca de esto… y…');
    this.g.emit('explosion', { ...this.g.level.npcs.find((k) => k.id === 'alquimista')!, y: this.g.player.pos.y + 1 }, { r: 2, kind: 'verde' }); yield this.wait(0.8);
    yield this.alch('Funciona. A medias, como todo lo bueno. Toma: con esto tu cuerpo aguantará mejor la mirada.');
    this.flag('alch_done'); this.data.shards = Math.min(C.shop.shardMax, this.data.shards + 2); this.data.coins += 50; this.apply(); this.g.player.hp = this.g.player.maxHp; this.g.player.potions = C.potion.max;
    this.say('banner', `Vida máxima +${2 * C.shop.shardHp}|Pociones llenas y 50 monedas de plata`);
  }
  private *chat(n: NpcDef): Scene {
    const l = VILLAGERS[n.id].find(([ok]) => ok(this.has))![1];
    for (const t of l) yield this.line(n.name, t, n.voice, n.id);
    if (n.id === 'panadero' && this.has('equipo')) this.flag('q_molino'); if (n.id === 'guardia' && this.has('equipo')) this.flag('q_cantera');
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
      p.set(true); this.flag('amulet_' + id); this.apply(); this.g.emit('pickup', { ...p.pos, y: p.pos.y + 1.4 }, { kind: 'amulet' }); yield this.wait(1.2); this.say('banner', `${AMULETS[id].name}|${AMULETS[id].text}`);
      if (id === 'viento') { yield this.narr('Abajo, el molino cruje, protesta… y empieza a girar.'); yield this.mage('Lo noto en la ropa. Con esto, hasta vosotros aprenderéis a caer con elegancia.'); }
      if (id === 'fuego') { yield this.smith('Calentito. Por fin alguien del equipo que me entiende.'); yield this.hero('Hay telarañas en el bosque que no se cortan. Quizá ardan.'); }
      if (id === 'tierra') { yield this.hero('Pesa. Como si el suelo tirase de mí.'); yield this.mage('El Alquimista habló de huecos bajo el bosque. Si caes con esa fuerza encima, puede que el suelo no aguante.'); }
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
    const friend = n.id === 'maga' || n.id === 'artificiero';
    this.play(friend ? (!this.has('friends') ? this.friends() : this.has('amulet_agua') && !this.has('friends2') ? this.friendsReturn() : this.friendsHint()) : n.id === 'alquimista' ? this.alchemist() : n.id === 'dura' ? this.smithy() : this.chat(n));
  }
  private updateNear(): void {
    const g = this.g, p = g.player; this.near = null;
    if (p.dead || p.resting || !p.onGround) return;
    let best = 1; const offer = (pos: V3, r: number, n: Omit<Near, 'pos'>) => { const k = dist2(pos, p.pos) / r; if (k < best && Math.abs(pos.y - p.pos.y) < 2.4) { best = k; this.near = { ...n, pos }; } };
    for (const n of g.level.npcs) if (this.present(n)) offer(n, 2.7, { label: 'Hablar', name: n.name, act: () => this.talk(n) });
    for (const t of g.level.tables) offer(t, 2.6, { label: 'Sentarse a descansar', name: t.name, table: t, act: () => {} });
    for (const o of g.props.list) {
      const d = o.def;
      if (d.kind === 'chest' && !o.on) offer(o.pos, 2.1, { label: 'Abrir', name: 'Cofre', act: () => this.openChest(o) });
      else if (d.kind === 'inspect') offer(o.pos, d.r ?? 2.5, { label: 'Examinar', name: d.name!, act: () => this.play(this.inspect(d.text!)) });
      else if (d.kind === 'magicDoor') offer(o.pos, 2.3, { label: 'Viajar', name: 'Puerta mágica', act: () => { g.emit('door', o.pos); this.request = 'map'; } });
      else if (d.kind === 'shop') offer(o.pos, d.r ?? 2.4, { label: 'Comprar', name: 'Tienda', act: () => { this.request = 'shop'; } });
      else if (d.kind === 'rubble' && !o.on) offer(o.pos, d.r! + 1.6, { label: 'Examinar', name: 'Derrumbe', act: () => this.play(this.inspect(TEXTS.rubble)) });
      else if (d.kind === 'web' && !o.on) offer(o.pos, d.r! + 1.6, { label: 'Examinar', name: 'Telaraña gruesa', act: () => this.play(this.inspect(TEXTS.nest)) });
      else if (d.kind === 'slab' && !o.on) offer(o.pos, 3, { label: 'Examinar', name: 'Suelo agrietado', act: () => this.play(this.inspect(TEXTS.cracked)) });
      else if (d.kind === 'anvil' && this.has('dura')) offer(o.pos, 2.4, { label: 'Mejorar armas', name: 'Yunque de Dura', act: () => { this.request = 'anvil'; } });
      else if (d.kind === 'amulet' && d.id === 'agua' && !o.on && !this.has('sala')) offer(o.pos, 3, { label: 'Examinar', name: 'Jaula de raíces', act: () => this.play(this.inspect(`Las raíces se cierran alrededor de algo que late. ${3 - this.count('crystal_') === 1 ? 'Falta una raíz de luz' : `Faltan ${3 - this.count('crystal_')} raíces de luz`} por despertar.`)) });
    }
  }
  /** Tecla de usar. Devuelve true si aquí se ha hecho algo. */
  use(): boolean { if (!this.near || this.near.table) return false; this.near.act(); return true; }

  private openChest(o: Prop): void {
    const d = o.def, g = this.g;
    if (d.lock && !this.has(d.lock)) {
      const k = d.lock.split(':')[0]; g.emit('denied', o.pos, { text: k === 'camp' ? 'Cerrado: vence a los enemigos que lo guardan' : k === 'bell' ? 'Cerrado: las tres campanas deben sonar juntas' : 'Cerrado: una luz perdida lo abriría' }); return;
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
    const g = this.g, p = g.player; if (p.dead) return;
    for (const o of g.props.list) {
      const k = o.def.kind; if (o.on || (k !== 'heart' && k !== 'mana' && k !== 'score' && k !== 'ingredient' && k !== 'amulet' && k !== 'gem')) continue;
      if (dist3(p.center, { ...o.pos, y: o.pos.y + 0.9 }) > (k === 'amulet' ? 1.7 : 1.35)) continue;
      if (k === 'amulet') { if (this.has(o.def.id === 'agua' ? 'sala' : o.def.needs ?? 'intro')) { this.play(this.takeAmulet(o)); return; } continue; }
      o.set(true); g.emit('pickup', { ...o.pos, y: o.pos.y + 0.8 }, { kind: k });
      if (k === 'ingredient') { this.flag('ing_' + o.def.id); const n = this.count('ing_'); this.say('toast', `${INGREDIENTS[o.def.id].name} (${n}/3)${n >= 3 ? ' · Están todos' : ''}`); }
      else if (k === 'score') { this.data.taken['score:' + o.def.id] = true; this.play(this.readScore()); }
      else if (k === 'gem') { this.data.taken['gem:' + o.def.id] = true; this.say('banner', 'Gema estelar|Paga una mejora entera en el yunque de Dura'); }
      else this.treasure(k, o.def.id);
      this.save(); if (this.scene) return;
    }
  }
  private *readScore(): Scene { yield this.narr(`Partitura: «${TEXTS.score[0]}».`); yield this.narr(TEXTS.score[1]); }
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
  rested(t: Table): void {
    if (!this.data.rests.includes(t.name)) { this.data.rests.push(t.name); this.reveal(t, 78); this.say('toast', `${t.name}: mapa ampliado y viaje rápido`); } else this.say('toast', `${t.name}: partida guardada`);
    this.data.last = t.name; this.save();
  }
  travel(name: string): boolean {
    const t = this.g.level.tables.find((k) => k.name === name);
    if (!t || !this.data.rests.includes(name) || this.g.inDanger()) return false;
    this.g.player.halt(this.g); this.g.setLock(null); this.g.projectiles = []; this.toTable(t); this.data.last = name; this.g.emit('respawn', this.g.player.center); this.save(); return true;
  }
  private reveal(at: { x: number; z: number }, r: number): void {
    const S = this.g.level.size, c = S / FOG, f = [...this.data.fog]; let ch = false;
    for (let i = 0; i < FOG; i++) for (let j = 0; j < FOG; j++) if (f[i * FOG + j] === '0' && Math.hypot((i + 0.5) * c - S / 2 - at.x, (j + 0.5) * c - S / 2 - at.z) < r) { f[i * FOG + j] = '1'; ch = true; }
    if (ch) this.data.fog = f.join('');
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
    this.flag('gate:' + p.def.id); this.say('toast', p.def.kind === 'rubble' ? 'El derrumbe salta por los aires' : p.def.kind === 'web' ? 'La telaraña arde' : 'El suelo se hunde'); this.save(); this.checkQuests();
    if (p.def.kind === 'slab' && this.count('gate:hondo') >= 2 && this.flag('fase3')) { this.checkQuests(); this.say('banner', 'Fin de la fase 3|El Ojo sigue abierto, pero Brisaclara y su bosque ya no guardan secretos para ti… o casi.'); this.save(); }
  }
  arenaWon(d: ArenaDef): void { this.unlock('arena:' + d.id, `${d.name}: superada`); this.g.player.reviveAll(0.5); this.checkQuests(); }
  /** Consejo de cada personaje la primera vez que entra. */
  swapped(id: CharId): void { if (id !== 'espadachin') this.tip(id); }
  /** Campamento limpio: no vuelve y su cofre se abre. */
  campCleared(id: string): void { this.unlock('camp:' + id, 'Campamento despejado: el cofre se abre'); this.checkQuests(); }
}
