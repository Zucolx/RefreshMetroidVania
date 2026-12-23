// Equipo en pantalla, amuletos, yunque y técnicas de cada personaje.
import { AMULET_IDS, AMULETS, CHARS, SLOTS, type CharId } from '../data/characters.ts';
import { CONFIG as C } from '../data/config.ts';
import type { GameView } from '../render/view.ts';
import type { Game } from '../sim/game.ts';
import type { Artificer } from '../sim/kits/artificer.ts';
import { gemsLeft } from '../sim/progress.ts';
import { FIND_NAMES, SORTS, type Sort } from '../sim/compass.ts';
import { button, el } from './dom.ts';

/** Esfera de la brújula (la aguja gira con CSS). */
export const DIAL = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#1e1e1e"/><circle cx="32" cy="32" r="26.5" fill="#f4f5f7" stroke="#c5a059" stroke-width="4"/><g stroke="#7a1c33" stroke-width="2" stroke-linecap="round"><path d="M32 10v4M32 50v4M10 32h4M50 32h4"/></g><g class="aguja"><path d="M32 9 L38 32 L32 29 L26 32Z" fill="#7a1c33"/><path d="M32 51 L36.5 33 L32 35.5 L27.5 33Z" fill="#c5a059"/></g><circle cx="32" cy="32" r="3.2" fill="#1e1e1e"/></svg>';

const FACE: Record<CharId, string> = {
  espadachin: '<path d="M6 17 L4 9 L9 11 L10 4 L15 9 L20 3 L21 10 L27 8 L25 17Z" fill="#1d2340"/><path d="M8 15h16v6q-1 7-8 7t-8-7z" fill="#f2d3b1"/><path d="M8 15l4 3 4-3 4 3 4-3v-3H8z" fill="#1d2340"/><path d="M12 20v3M20 20v3" stroke="#3b6fd4" stroke-width="2.6"/><path d="M7 28q9 5 18 0v4H7z" fill="#ff5a5f"/>',
  maga: '<path d="M7 14q-3 9 0 16l5-2V14zM25 14q3 9 0 16l-5-2V14z" fill="#d9d2ff"/><path d="M9 14h14v7q-1 7-7 7t-7-7z" fill="#f6dcc0"/><path d="M12 19v3M20 19v3" stroke="#8a5cf0" stroke-width="2.6"/><path d="M2 14q14-5 28 0-14 4-28 0z" fill="#2e2a6a"/><path d="M8 13Q11 3 21 1q-2 5 3 12z" fill="#2e2a6a"/><path d="M9 11.5q7-2 14 0" stroke="#ffd27a" stroke-width="2" fill="none"/>',
  alquimista: '<path d="M6 15 L3 9 L8 10 L9 3 L14 7 L18 2 L21 8 L28 7 L25 15Z" fill="#5a4632"/><path d="M8 13h16v8q-1 7-8 7t-8-7z" fill="#efd0ac"/><path d="M6 11h20" stroke="#2a2420" stroke-width="2.4"/><circle cx="12" cy="10.5" r="3.4" fill="#c98a3a"/><circle cx="20" cy="10.5" r="3.4" fill="#c98a3a"/><circle cx="12" cy="10.5" r="1.9" fill="#7aff8a"/><circle cx="20" cy="10.5" r="1.9" fill="#7aff8a"/><path d="M12 18v3M20 18v3" stroke="#3fae5a" stroke-width="2.6"/><path d="M7 28q9 5 18 0v4H7z" fill="#2f6b4a"/>',
  rosa: '<path d="M7 13q-4 10 1 17h16q5-7 1-17z" fill="#7a4a2a"/><path d="M8 13h16v8q-1 7-8 7t-8-7z" fill="#ff9ecb"/><path d="M7 15Q8 5 16 5t9 10l-4-4-3 3-3-3-3 4-2-3z" fill="#7a4a2a"/><path d="M12 18v3.4M20 18v3.4" stroke="#c0307a" stroke-width="2.8"/><path d="M13 24.4q3 2 6 0" stroke="#c0307a" stroke-width="1.4" fill="none"/><path d="M7 29q9 5 18 0v4H7z" fill="#3f6fb0"/><circle cx="23.6" cy="8" r="2.2" fill="#ffd23a"/><circle cx="26.6" cy="11.6" r="1.5" fill="#4ad0ff"/>',
  artificiero: '<path d="M5 14 L7 5 L12 9 L16 2 L20 8 L26 5 L27 14Z" fill="#8a3a1a"/><path d="M8 13h16v8q-1 7-8 7t-8-7z" fill="#e8c09a"/><path d="M6 12h20" stroke="#3a2a24" stroke-width="3"/><circle cx="12" cy="12" r="3.6" fill="#c9a227"/><circle cx="20" cy="12" r="3.6" fill="#c9a227"/><circle cx="12" cy="12" r="2" fill="#9fe8ff"/><circle cx="20" cy="12" r="2" fill="#9fe8ff"/><path d="M12 19v3M20 19v3" stroke="#5a3a1a" stroke-width="2.6"/><path d="M7 28q9 5 18 0v4H7z" fill="#ff8a3a"/>',
};
export const portrait = (id: CharId) => `<svg viewBox="0 0 32 32" aria-hidden="true">${FACE[id]}</svg>`;
export const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

const COMMON: [string, string][] = [
  ['Moverse y saltar', '{move} · {jump} · {jump} otra vez en el aire'], ['Dash y sprint', '{dash}; sigue con la dirección pulsada para esprintar'], ['Salto alto', '{focus} + mantén {jump} y suelta; a plena carga suelta una onda'],
  ['Magia', '{magic}; mantén para cargarla'], ['Escudo mágico', '{focus} + {magic}: protege y devuelve proyectiles'], ['Ataque en picado', 'atacar en el aire con un enemigo justo debajo (esquema 3D)'], ['Explosión', '{boom}; suelta de las telarañas'],
  ['Relevo', '{swap} siguiente · {focus} + {swap} anterior · {char1} {char2} {char3} directo'], ['Modo apuntado', 'se activa al atacar, usar magia o la habilidad cerca de un enemigo, o tras cuatro segundos a su lado; un aura rodea al apuntado'], ['Fijar enemigo', 'toque de {focus}; {camLeft} y {camRight} cambian de objetivo'], ['Centrar la cámara', 'toque de {focus} sin enemigos cerca; con el gancho, mira a la anilla'], ['Usar, hablar o poción', '{item}'], ['Meditar', 'quédate quieto tres segundos'],
];
export const TECHS: Record<CharId, [string, string][]> = {
  espadachin: [['Combo de tres', '{attack} {attack} {attack}'], ['Media luna', 'mantén {attack} y suelta al brillar'], ['Golpe alto', '{focus} + {attack} en el suelo'], ['Golpe abajo (rebota)', '{focus} + {attack} en el aire'], ['Parry', '{attack} justo cuando el enemigo brilla'], ['Escudo estelar', 'mantén {special}; con 1 s o más, al soltar se lanza y rebota'], ['Patineta de escudo', 'esprinta a tope y pulsa {dash}; dura mientras mantengas la dirección']],
  maga: [['Chispas', '{attack} {attack} {attack}: la tercera atraviesa'], ['Mariposas', 'mantén {attack} y suelta al brillar'], ['Corriente de aire', '{focus} + {attack} en el suelo: aparta y levanta'], ['Viento bajo los pies', '{focus} + {attack} en el aire, sobre un enemigo, pinchos o un proyectil'], ['Planeo', 'mantén {jump} después del doble salto'], ['Dos hadas', '{special}: una cura y otra ataca durante 20 s, juegue quien juegue'], ['Levitación', 'esprinta a tope y pulsa {dash}: flota sobre suelo y agua mientras mantengas la dirección; puede atacar, y las mariposas paran proyectiles']],
  alquimista: [['Frascos en arco', '{attack} {attack} {attack}: el tercero, más grande. Alguno azul encanta al enemigo'], ['Ácido', 'mantén {attack} y suelta: deja un charco y disuelve rejas oxidadas'], ['Nube corrosiva', '{focus} + {attack} en el suelo: aparta y frena'], ['Frasco inestable', '{focus} + {attack} en el aire: te impulsa'], ['Piel de piedra', '{special}: recibes la mitad de daño'], ['Piel etérea', 'mantén {special}: los golpes te atraviesan, haces más daño y cruzas velos de ánimas'], ['Ola de poción', 'esprinta a tope y pulsa {dash}: se desliza dejando vapores mientras mantengas la dirección']],
  rosa: [['Brochazos', '{attack} {attack} {attack}: cada uno salpica gotas de pintura'], ['Baldazo arcoíris', 'mantén {attack} y suelta: cae sobre el enemigo apuntado y salpica alrededor'], ['Brochazo alto', '{focus} + {attack} en el suelo'], ['Brochazo abajo (rebota)', '{focus} + {attack} en el aire'], ['Parry', '{attack} justo cuando el enemigo brilla'], ['Onda de pintura', 'mantén {special} y suelta en el color que quieras: rojo explota, verde deja veneno y azul hiela al enemigo en un cubo que se pisa'], ['Puente de hielo', 'la onda azul sobre el agua deja placas durante nueve segundos'], ['Cuerpo blando', 'se cuela por las rendijas estrechas y las abre para el equipo'], ['Patinaje', 'esprinta a tope y pulsa {dash}: deja bolas de slime que se pegan a los enemigos']],
  artificiero: [['Cadena', '{attack} {attack} {attack}: larga y sin parry'], ['Bomba rebotadora', 'mantén {attack} y suelta'], ['Lazo', '{focus} + {attack} en el suelo: levanta alrededor'], ['Bomba abajo', '{focus} + {attack} en el aire: te impulsa'], ['Gancho', '{special} a una anilla: balancéate y suéltate con {jump}'], ['Gancho a enemigos', '{special}: atrae a los ligeros y los lanza contra el enemigo u obstáculo más cercano (o contra el suelo); vuela hacia los pesados'], ['Apuntar el gancho', 'mantén {special}, apunta y suelta; {attack} lo cancela'], ['Carrera cohete', 'esprinta a tope y pulsa {dash}; dura mientras mantengas la dirección y puedes saltar']],
};

const ROLE: Record<CharId, string> = { espadachin: 'Cuerpo a cuerpo. Escudo que para y se lanza.', maga: 'A distancia. Planea y sus hadas curan.', artificiero: 'Media distancia. Gancho para llegar a todas partes y bombas para derrumbes.', alquimista: 'A distancia y en arco. Ácido para rejas oxidadas y piel etérea para velos.', rosa: 'Cuerpo a cuerpo que salpica. Tres colores: explotar, envenenar o helar. Cabe por las rendijas.' };
export class PartyUI {
  private g: Game; private box: HTMLElement; private rows = new Map<CharId, { e: HTMLElement; bar: HTMLElement; w: string }>(); private key = ''; private aim: HTMLElement; private sight: HTMLElement; private face: HTMLElement; private cd: HTMLElement; private arena: HTMLElement; private last = '';
  constructor(root: HTMLElement, face: HTMLElement, g: Game) { this.g = g; this.face = face; this.box = el('div', 'party', '', root); this.aim = el('div', 'aim hide', '<i></i>', root); this.sight = el('div', 'sight hide', '<i></i><b></b>', root); this.cd = el('div', 'swapcd', '', this.box); this.arena = el('div', 'arena hide', '', root); }
  get root(): HTMLElement { return this.box; }
  update(v: GameView, hidden: boolean): void {
    const p = this.g.player, others = p.team.filter((id) => id !== p.who), k = p.who + p.team.length + others.join() + JSON.stringify(p.stars);
    if (k !== this.key) {
      this.key = k; this.face.innerHTML = portrait(p.who); this.face.style.background = CHARS[p.who].color; this.box.innerHTML = ''; this.rows.clear();
      for (const id of p.team) { const e = el('div', 'mate' + (id === p.who ? ' on' : ''), `<div class="pic" style="background:${CHARS[id].color}">${portrait(id)}</div><div><b>${CHARS[id].name}</b><small>${starText(p.stars[id] ?? 1)}</small><div class="mini"><i></i></div></div>`, this.box); this.rows.set(id, { e, bar: e.querySelector('i')!, w: '' }); }
      if (p.team.length > 1) this.box.append(this.cd); this.box.classList.toggle('solo', p.team.length < 2);
    }
    for (const [id, r] of this.rows) { const hp = id === p.who ? p.hp : p.ko.has(id) ? 0 : p.bench[id] ?? p.maxHpOf(id), w = `${Math.round((hp / p.maxHpOf(id)) * 100)}%`; if (w !== r.w) { r.w = w; r.bar.style.width = w; } r.e.classList.toggle('ko', p.ko.has(id)); }
    const c = p.swapCd > 0 ? `${(1 - p.swapCd / C.swap.cooldown) * 100}%` : '100%'; if (c !== this.last) { this.last = c; this.cd.style.width = c; this.cd.classList.toggle('ready', p.swapCd <= 0); }
    // Apuntando a mano: mira en el centro y qué pasaría al soltar
    const aiming = !hidden && p.kit.sighting !== null, art = p.kit as Artificer, hit = aiming ? art.sight(this.g) : null; this.sight.classList.toggle('hide', !aiming); if (aiming) { this.sight.classList.toggle('ok', !!hit); const T = !hit ? 'Fuera de alcance' : hit.anchor ? 'Balancearse' : hit.enemy ? (hit.enemy.heavy ? 'Asaltar' : 'Atraer y lanzar') : 'Trepar', b = this.sight.lastElementChild!; if (b.textContent !== T) b.textContent = T; }
    // Dónde se clavaría el gancho
    let at: { x: number; y: number } | null = hit ? v.project(hit.to.x, hit.to.y, hit.to.z) : null; if (aiming) this.aim.classList.toggle('ring', !!hit?.anchor); else if (!hidden && p.who === 'artificiero' && !p.dead) { const h = p.kit.hook; if (!h || h.phase === 'swing' || h.phase === 'hang') { const t = (p.kit as Artificer).aim(this.g); if (t && !(t.enemy && t.enemy === this.g.lock)) { at = v.project(t.to.x, t.to.y, t.to.z); this.aim.classList.toggle('ring', t.anchor); } } }
    this.aim.classList.toggle('hide', !at); if (at) this.aim.style.transform = `translate(${at.x}px, ${at.y}px)`;
    const a = this.g.arenas.active, t = a ? a.def.name + (a.def.waves.length > 1 ? ` · oleada ${Math.max(1, a.wave + 1)} de ${a.def.waves.length}` : '') : ''; this.arena.classList.toggle('hide', !a || hidden); if (this.arena.textContent !== t) this.arena.textContent = t;
  }

  // --- Pestañas ---
  techs(sec: HTMLElement, keys: (s: string) => string, who: CharId, pick: (id: CharId) => void): void {
    el('h3', '', 'Técnicas', sec); const p = this.g.player, s = el('div', 'seg picks', '', sec); if (p.team.length > 1) for (const id of p.team) { const b = button(CHARS[id].name, 'btn' + (id === who ? ' on' : ''), () => pick(id), s); b.setAttribute('aria-pressed', String(id === who)); }
    for (const [a, b] of TECHS[who]) el('div', 'row two', `<b>${a}</b><span>${keys(b)}</span>`, sec); el('h4', '', 'Comunes a todos', sec); for (const [a, b] of COMMON) if (a !== 'Relevo' || p.team.length > 1) el('div', 'row two', `<b>${a}</b><span>${keys(b)}</span>`, sec);
  }
  /** La Brújula Destinofortuna: qué busca y qué ha encontrado. */
  private compassCard(sec: HTMLElement, again: () => void): void {
    const s = this.g.story!; el('h4', '', 'Objetos', sec); if (!s.has('brujula')) { el('p', '', 'Aún no llevas ningún objeto especial.', sec); return; }
    const c = this.g.compass, sort = s.data.compass; c.update(9, this.g); const t = c.target, r = el('div', 'card brujula' + (sort ? ' on' : ''), `<div class="dial big">${DIAL}</div><div><b>Brújula Destinofortuna</b><p>Señala lo que alguien dejó atrás. ${sort ? (t ? `Ahora busca: <em>${FIND_NAMES[c.find].toLowerCase()}, a unos ${Math.round(c.dist / 5) * 5} m.</em>${c.hint ? ` ${c.hint}.` : ''}` : '<em>Ya no queda nada de eso por aquí.</em>') : '<em>Está guardada.</em>'}</p></div>`, sec), g = el('div', 'seg', '', r);
    for (const k of Object.keys(SORTS) as Sort[]) { const b = button(SORTS[k].name, 'btn' + (sort === k ? ' on' : ''), () => { s.setCompass(k); again(); }, g); b.title = SORTS[k].text; b.setAttribute('aria-pressed', String(sort === k)); } if (sort) button('Guardar', 'btn', () => { s.setCompass(''); again(); }, g);
  }
  amulets(sec: HTMLElement, again: () => void): void {
    const s = this.g.story!, own = s.owned; el('h3', '', 'Amuletos', sec); const w = el('div', 'flower', '', sec), info = el('div', 'petals', '', sec);
    for (const slot of Object.keys(SLOTS) as (keyof typeof SLOTS)[]) { const id = own.find((a) => AMULETS[a].slot === slot && this.g.player.amulets.has(a)), e = el('div', `petal ${slot}${id ? ' full' : ''}`, id ? `<i style="background:${AMULETS[id].color};box-shadow:0 0 14px ${AMULETS[id].glow}"></i>` : '', w); e.title = SLOTS[slot]; }
    if (!own.length) el('p', '', 'Aún no tienes amuletos. El bosque guarda el primero.', info);
    for (const id of AMULET_IDS) { if (!own.includes(id)) continue; const a = AMULETS[id], on = this.g.player.amulets.has(id), r = el('div', 'card' + (on ? ' on' : ''), `<i class="gem" style="background:${a.color}"></i><div><b>${a.name}</b> <small>${SLOTS[a.slot]}</small><p>${a.text}${a.opens ? ` <em>${a.opens}</em>` : ''}</p></div>`, info); button(on ? 'Quitar' : 'Equipar', 'btn', () => { s.toggleAmulet(id); again(); }, r); }
    const left = AMULET_IDS.length - own.length; if (left) el('p', '', `${left === 1 ? 'Queda uno' : `Quedan ${left}`} por encontrar.`, info); this.compassCard(sec, again);
  }
  /** Quién viaja: tres puestos, en el orden de las teclas 1, 2 y 3. */
  roster(sec: HTMLElement, again: () => void): void {
    const s = this.g.story!, p = this.g.player, all = s.roster, can = s.canPick && all.length > 3; el('h3', '', 'Equipo', sec); el('p', '', all.length < 4 ? 'Cuando seáis más de tres podrás elegir quién viaja contigo.' : can ? 'Viajan tres. Pulsa en un compañero para meterlo en el puesto marcado.' : 'Siéntate en una mesa de descanso para cambiar el equipo.', sec);
    const seats = el('div', 'seats', '', sec), slot = Math.min(this.slot, p.team.length - 1);
    p.team.forEach((id, i) => { const b = button(`<kbd>${i + 1}</kbd><div class="pic" style="background:${CHARS[id].color}">${portrait(id)}</div><b>${CHARS[id].name}</b>`, 'btn seat' + (can && i === slot ? ' on' : ''), () => { this.slot = i; again(); }, seats); b.disabled = !can; b.setAttribute('aria-pressed', String(can && i === slot)); });
    for (const id of all) { const at = p.team.indexOf(id), hp = id === p.who ? p.hp : p.ko.has(id) ? 0 : p.bench[id] ?? p.maxHpOf(id), r = el('div', 'card' + (at >= 0 ? ' on' : ''), `<div class="pic" style="background:${CHARS[id].color}">${portrait(id)}</div><div><b>${CHARS[id].name}</b> <span class="stars">${starText(s.starsOf(id))}</span><p>${ROLE[id]}</p><p>Vida ${Math.round(hp)} de ${p.maxHpOf(id)}</p></div>`, sec); if (all.length > 3) { const b = button(at === slot ? 'En este puesto' : at >= 0 ? 'Cambiar puesto' : 'Llevar', 'btn' + (at < 0 && can ? ' pri' : ''), () => { const t = [...p.team]; if (at >= 0) t[at] = t[slot]; t[slot] = id; s.pickTeam(t); again(); }, r); b.disabled = !can || at === slot; } }
  }
  private slot = 2;
  /** `only`: quién puede mejorar aquí (la fuente del Claro solo entiende de magia y frascos). */
  anvil(sec: HTMLElement, again: () => void, name = 'Yunque de Dura', only?: CharId[]): void {
    const s = this.g.story!, gems = gemsLeft(s.data); el('h3', '', name, sec); el('p', '', `Llevas <b>${s.data.coins}</b> monedas de plata${gems ? ` y <b>${gems}</b> ${gems > 1 ? 'gemas estelares: cada una paga' : 'gema estelar: paga'} una mejora entera` : ''}.`, sec);
    for (const id of s.roster.filter((k) => !only || only.includes(k))) { const n = s.starsOf(id), why = s.cannotForge(id), pc = (k: number) => `+${Math.round((C.stars.damage[k - 1] - 1) * 100)} %`, r = el('div', 'card', `<div class="pic" style="background:${CHARS[id].color}">${portrait(id)}</div><div><b>${CHARS[id].name}</b> <span class="stars">${starText(n)}</span><p>${n >= 3 ? `Daño ${pc(3)} y ataques más rápidos: no se puede mejorar más.` : `Daño ${n > 1 ? pc(n) : 'normal'} → ${pc(n + 1)}, y ataques un poco más rápidos.`}</p></div>`, sec), b = button(why ?? (gems ? 'Usar gema' : `${C.stars.cost[n - 1]} monedas`), 'btn' + (why ? '' : ' pri'), () => { s.forge(id); again(); }, r); b.disabled = !!why; }
  }
}
