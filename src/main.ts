import { CLOCKS, indoors } from './data/castle.ts';
import { roomAt } from './data/theater.ts';
import { HP } from './data/harbor.ts';
import { controls } from './core/controls.ts';
import { goMode, readMode } from './core/mode.ts';
import { emptyFrame, Input } from './core/input.ts';
import { lerp, type V3 } from './core/math.ts';
import { clearProgress, loadExtras, loadProgress, loadSettings, saveProgress } from './core/save.ts';
import { buildWorld } from './data/world.ts';
import { applyExtras } from './data/extras.ts';
import { trialOf, trialProgress } from './data/trials.ts';
import { newProgress } from './sim/progress.ts';
import { CONFIG as C } from './data/config.ts';
import { EYE, INTRO } from './data/story.ts';
import { GameView } from './render/view.ts';
import { Game, STEP } from './sim/game.ts';
import { initPhysics } from './sim/physics.ts';
import { playEvents, setGround } from './audio/sounds.ts';
import { UI } from './ui/ui.ts';
// @ts-ignore — módulos JS.
import { applyVolume } from './audio/audio.js';
// @ts-ignore
import { muffleMusic, playMusic, setAmbience } from './audio/music.js';
// @ts-ignore
import { pitchOf, playMotif, Speech } from './audio/voices.js';
import { OpenWorld } from './render/open-world.ts';
import { BP } from './data/bog.ts';
import { VP } from './data/valley.ts';
import { TP } from './data/thorn.ts';
import { lairAt } from './data/lair.ts';
import { LAIR, TUNNEL, VC } from './data/forge.ts';
import { BURROW, burrowAt, NEST } from './data/moor.ts';
import { PLACES } from './data/world.ts';
import { AMULET_IDS, CHAR_IDS, CHARS } from './data/characters.ts';
// @ts-ignore
import { platform } from './core/platform.js';

async function boot(): Promise<void> {
  loadSettings();
  await initPhysics();
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const q = readMode(), campo = q.has('campo'), probar = q.has('probar'), trial = trialOf(q.get('bioma'));
  if (q.has('editor')) { const { Editor } = await import('./editor/editor.ts'); new Editor(canvas); document.getElementById('carga')?.remove(); return; }
  const progress = campo ? null : trial ? loadProgress(trial.id) ?? trialProgress(trial) : loadProgress() ?? newProgress();
  // Prueba desde el editor: equipo completo y sin tocar la partida guardada.
  if (probar && progress) for (const f of ['intro', 'friends', 'friends2', 'equipo', 'amulet_viento', 'gate:valle', 'alq_une', 'rosa_une', 'gate:claro', 'gate:pantano', 'brujula', 'metal_habla', 'gate:taller-puerta', 'metal_une', 'gate:bosque', 'esgrimista_une', 'gate:fragua', 'gate:mina', 'lobo_une']) progress.flags[f] = true;
  const game = new Game(progress ? { level: applyExtras(buildWorld(), loadExtras()), seed: Date.now() % 1e6, progress } : { seed: Date.now() % 1e6 }), input = new Input(), view = new GameView(canvas, game), ui = new UI(game, input, trial);
  input.attach(canvas); applyVolume(); platform.setupNative();

  const S = game.story, home = S ? 'mapa' as const : 'tecnicas' as const;
  if (S) { (view.world as OpenWorld).awake = (n) => S.data.rests.includes(n); (view.world as OpenWorld).soon = () => S.busy ? S.ahead : null; (view.world as OpenWorld).lit = (id) => S.has('farol:' + id); (view.world as OpenWorld).opened = () => S.has('gate:taller-puerta'); (view.world as OpenWorld).freed = () => S.has('arena:bruja'); (view.world as OpenWorld).sailed = () => S.sailed; (view.world as OpenWorld).hatch = () => S.hatch; (view.world as OpenWorld).ticking = (w) => S.has('reloj:' + (w === 'estudio' ? 'vestibulo' : w)); (view.world as OpenWorld).lights = () => S.has('teatro_visto'); (view.world as OpenWorld).dread = () => { const e = game.enemies.find((q) => q.type === 'titere') as { gloom?: number } | undefined; return e?.gloom ?? (S.has('tramoya:final') && !S.has('arena:titere') ? 0.6 : 0); }; (view.world as OpenWorld).chimes = () => CLOCKS.map((c) => S.has('reloj:' + c.id)); (view.world as OpenWorld).forged = () => S.has('fragua_viva'); (view.world as OpenWorld).wheeled = () => S.has('rueda_puesta'); (view.world as OpenWorld).harbor = () => S.harborNight ? 'noche' : S.harborFree ? 'libre' : 'tomado'; (view.world as OpenWorld).house = () => { const e = game.enemies.find((q) => q.type === 'gato' && !!q.spawn.arena && !q.dead) as { dark?: number } | undefined; return { calm: S.has('guarida_fin'), free: S.has('esgrimista_une'), dark: e?.dark ?? 0, tick: !S.has('gate:reloj-casa') }; }; (view.world as OpenWorld).broken = (id) => S.has('bobina:' + id); if (!probar) S.onSave = (p) => saveProgress(p, trial?.id); const O = view.world as OpenWorld, art = ui.story!.art; art.ready = (id) => O.regions.find((r) => r.region.id === id)!.ready; art.source = (id) => { const m = (view.world as OpenWorld).finish(id).ground.map.image; return { data: m.data as unknown as Uint8Array, size: m.width }; }; }
  ui.onNew = () => { if (S) S.onSave = () => {}; clearProgress(trial?.id); sessionStorage.setItem('reimage3d.empezar', '1'); location.reload(); };
  ui.onStart = () => { game.player.endSprint(); ui.resetZone(); if (S) { S.save(); S.begin(); } else playMusic('lab'); };
  ui.onTitle = () => { playMusic('title'); };
  const travel = (x: number, z: number, y?: number) => { const p = game.player; p.pos = { x, y: y ?? game.level.height(x, z) + 0.05, z }; p.vel = { x: 0, y: 0, z: 0 }; p.kit.cancel(game); p.kit.stopRide(); p.refreshAir(); game.setLock(null); game.snapCamera = true; ui.resetZone(); };
  ui.onTravel = travel;
  ui.onRestart = () => { const p = game.player; p.respawn(game); p.hp = p.maxHp; p.mana = C.magic.maxMana; p.potions = C.potion.max; travel(game.level.start.x, game.level.start.z); p.yaw = game.level.start.yaw; };
  playMusic('title');
  platform.onLifecycle((s: string) => { input.clear(); if (s === 'hidden' && ui.screen === 'play' && !S?.busy) ui.openMenu(home); if (s === 'hidden') S?.save(); });

  // Música y ambiente según el lugar; voz de quien habla.
  let speech: { update(n: number): void } | null = null, said = '';
  const sound = () => {
    if (!S || ui.screen === 'title') return; const p = game.player.pos;
    const land = game.level.region(p.x, p.z)?.id, port = land === 'puerto', under = game.player.diving, aboard = port && !under && Math.hypot(p.x - HP.ship[0], p.z - HP.ship[1]) < 38, free = S.harborFree, feast = port && !free && !under && (Math.hypot(p.x - HP.plaza[0], p.z - HP.plaza[1]) < 24 || Math.hypot(p.x - HP.market[0], p.z - HP.market[1]) < 20 || Math.hypot(p.x - HP.ship[0], p.z - HP.ship[1]) < 34), moor = land === 'paramo', coast = moor && p.x < -492, cave = moor && (Math.hypot(p.x - NEST.x, p.z - NEST.z) < 23 && p.y < 20 || p.x < BURROW.from && p.x > BURROW.to && p.y < 23 && burrowAt(p.x, p.z).d < 5), west = land === 'fragua', crater = west && (Math.hypot(p.x - VC.x, p.z - VC.z) < 86 && p.y < 60 || Math.hypot(p.x - LAIR.x, p.z - LAIR.z) < 27 || Math.abs(p.x) < 6 && p.z < TUNNEL.from - 4 && p.y < 26), thorn = land === 'espinoso', roses = thorn && Math.hypot(p.x - TP.pueblo[0], p.z - TP.pueblo[1]) < 58, jelly = land === 'slimes', marsh = land === 'pantano', glade = land === 'claro', valley = land === 'valle' || land === 'teatro', crypt = valley && p.y < 7 && Math.hypot(p.x - VP.crypt[0], p.z - VP.crypt[1]) < 20, near = Math.hypot(p.x - VP.castle[0], p.z - VP.castle[1]) < 70;
    playMusic(S.intro ? 'intro' : game.arenas.active ? (game.enemies.some((e) => (e as { asleep?: boolean }).asleep) ? null : 'boss') : game.player.resting ? 'rest' : lairAt(p) ? (lairAt(p) === 'lino' ? 'intro' : lairAt(p) === 'ratonera' ? 'town' : 'castle') : port ? (feast ? 'pirates' : free ? (aboard && !S.sailed ? 'pirates' : 'coast') : 'coastGloom') : moor ? (coast ? 'coastGloom' : 'wasteland') : crater ? 'volcano' : west ? 'dwarf' : roses ? 'roses' : thorn ? 'thorn' : jelly ? 'slimes' : marsh ? 'swamp' : glade ? 'fairy' : valley ? (land === 'teatro' ? 'theater' : near || crypt ? 'castle' : 'valley') : p.z < -24 ? 'town' : 'forest'); const roof = marsh && (Math.hypot(p.x - BP.caves[0], p.z - BP.caves[1]) < 13 || p.y < 13 && Math.hypot(p.x - BP.mangrove[0], p.z - BP.mangrove[1]) < 11);
    setAmbience(lairAt(p) ? 'castle' : under ? 'deep' : port ? (free ? (aboard ? 'sunnyShip' : 'coast') : feast ? 'pirate' : 'coastGloom') : cave ? 'castle' : coast ? 'coastGloom' : moor ? 'wasteland' : crater ? 'volcano' : west ? 'dwarf' : roses ? 'roses' : thorn ? 'thorn' : jelly ? 'slimeland' : marsh ? (roof ? 'bogIn' : 'bog') : glade ? 'fairy' : valley ? (roomAt(p) ? 'theater' : crypt || indoors(p) ? 'castle' : 'valley') : p.z < -24 ? 'town' : p.y < 0 && Math.hypot(p.x - PLACES.hall[0], p.z - PLACES.hall[1]) < 27 ? 'fairy' : 'forest');
    const g = game.level.paint(p.x, p.z), over = p.y - game.level.height(p.x, p.z) > 0.4; setGround(over ? 'wood' : g.path > 0.5 || g.stone > 0.5 ? 'stone' : 'grass');
    const d = S.dialog, it = S.intro, key = d ? d.who + d.text : it ? 'intro' + it.i : ''; if (key !== said) { said = key; speech = d ? new Speech(d.voice, d.text, d.voice === 'villager' ? pitchOf(d.who) : 0) : it ? new Speech('narrator', INTRO[it.i][0]) : null; }
    speech?.update(d ? d.shown : it ? it.t * 42 : 0);
  };

  // Entre dos pasos fijos se dibuja la posición intermedia: suave a 120 o 144 Hz.
  const prev = new Map<object, V3>();
  const awake = game.level.style === 'mundo' ? C.world.sleep : 1e9, movers = () => { const p = game.player.pos; return [game.player, ...game.enemies.filter((e) => Math.abs(e.pos.x - p.x) < awake && Math.abs(e.pos.z - p.z) < awake), ...game.projectiles]; };
  const remember = () => { prev.clear(); for (const m of movers()) prev.set(m, { ...m.pos }); };
  const between = (k: number, draw: () => void) => {
    const real: [{ pos: V3 }, V3][] = [];
    for (const m of movers()) { const a = prev.get(m); if (!a || Math.hypot(a.x - m.pos.x, a.y - m.pos.y, a.z - m.pos.z) > 2) continue; real.push([m, m.pos]); m.pos = { x: lerp(a.x, m.pos.x, k), y: lerp(a.y, m.pos.y, k), z: lerp(a.z, m.pos.z, k) }; }
    draw();
    for (const [m, p] of real) m.pos = p;
  };

  // Prueba de un bioma: hasta que te sientas en una mesa, se empieza en su entrada.
  if (trial && !progress!.last) { travel(trial.at[0], trial.at[1], trial.at[3]); game.player.yaw = trial.at[2]; }
  if (campo) { game.player.team = CHAR_IDS.slice(0, 3); game.player.amulets = new Set(AMULET_IDS); }
  // Asienta al personaje antes de la portada.
  for (let i = 0; i < 40; i++) game.step(STEP, emptyFrame(), 0);
  game.takeEvents();

  if (sessionStorage.getItem('reimage3d.empezar')) { sessionStorage.removeItem('reimage3d.empezar'); ui.play(); }
  if (probar) {
    const p = JSON.parse(sessionStorage.getItem('reimage3d.probar') ?? 'null'); if (p && [p.x, p.y, p.z].every(Number.isFinite)) travel(p.x, p.z, p.y); ui.play();
    const b = document.createElement('button'); b.className = 'btn pri volver'; b.textContent = 'Volver al editor'; b.onclick = () => goMode('editor'); document.getElementById('ui')!.append(b);
  }
  if (!q.has('rapido')) { await view.warm(game); const R = game.level.region(game.player.pos.x, game.player.pos.z); if (S && R) ui.story!.art.get(R); }
  let flick = 0, flickT = 0, lostAt = -1e4;
  // El ratón se suelta con Esc: eso también es una pausa.
  input.onLost = () => { lostAt = performance.now(); if (ui.screen === 'play' && !S?.busy) ui.openMenu('opciones'); };
  let acc = 0, last = performance.now(), orbit = 0;
  const step = () => {
    const f = input.step();
    if (f.held.camLeft) input.look.x -= 2.6 * STEP; if (f.held.camRight) input.look.x += 2.6 * STEP;
    if (game.lock && (f.pressed.camLeft || f.pressed.camRight)) game.switchLock(f.pressed.camRight ? 1 : -1);
    // Con un enemigo fijado, un tirón del ratón pasa al siguiente.
    if (game.lock) { flick = Math.abs(input.look.x) > 1e-4 ? flick * 0.86 + input.look.x : flick * 0.8; flickT -= STEP; if (Math.abs(flick) > 0.42 && flickT <= 0) { game.switchLock(flick > 0 ? 1 : -1); flick = 0; flickT = 0.35; } input.look.x = 0; } else flick = 0;
    if (f.pressed.respawn && !S?.busy) game.player.respawn(game);
    // Apuntando el gancho sin ratón ni stick derecho, la palanca mueve la mira.
    if (game.player.kit.sighting !== null && !view.mouse && input.device !== 'gamepad') { input.look.x += f.mx * 1.9 * STEP; input.look.y -= f.my * 1.2 * STEP; f.mx = f.my = 0; }
    const P = view.cam.pos, L = view.cam.look, d = Math.hypot(L.x - P.x, L.y - P.y, L.z - P.z) || 1; game.sight = { from: { ...P }, dir: { x: (L.x - P.x) / d, y: (L.y - P.y) / d, z: (L.z - P.z) / d } };
    remember();
    game.step(STEP, f, view.cam.yaw);
  };
  const flush = () => { const e = game.takeEvents(); for (const k of e) if (k.type === 'swap' && k.kind && k.kind in CHARS) playMotif(CHARS[k.kind as keyof typeof CHARS].voice, { gap: 0.07 }); view.events(e, game); ui.events(e); playEvents(e, game.player.pos.x, game.player.pos.z); };

  let facing: number | null = null;
  const frame = (dt: number) => {
    input.poll(dt);
    if (ui.screen !== 'title' && facing !== null && !(ui.screen === 'menu' && view.titleShot !== null)) { game.player.yaw = facing; facing = null; game.snapCamera = true; if (S) (view.world as OpenWorld).stage = null; }
    if (input.consume('fullscreen')) platform.toggleFullscreen();
    const mouse = controls.scheme === 'raton' && !platform.coarse && input.device !== 'touch', on = ui.screen === 'play';
    input.mouseOn = on; input.grab(on && mouse && !ui.lab && !input.holding('cursor') && !S?.dialog?.options && !game.player.dead); view.mouse = mouse && input.device === 'keyboard'; ui.click(on && !S?.busy && input.needsClick);
    // El mismo Esc que soltó el ratón no debe cerrar el menú que acaba de abrir.
    if (performance.now() - lostAt < 250) input.consume('pause');
    if (ui.screen === 'play') {
      if (!S?.busy) { if (input.consume('pause')) ui.openMenu('opciones'); else if (input.consume('menu')) ui.openMenu(home); else if (S && input.consume('quests')) ui.openMenu('misiones'); else if (S && input.consume('mapMode')) ui.story!.mini.toggle(); else if (input.consume('gear')) ui.openMenu(S ? 'amuletos' : 'tecnicas'); }
      if (input.consume('lab')) ui.toggleLab();
      if (S?.request) { const r = S.request; S.request = null; ui.openMenu(r === 'shop' ? 'tienda' : r === 'anvil' ? 'yunque' : r === 'fount' ? 'fuente' : r === 'flask' ? 'matraz' : r === 'temper' ? 'rosal' : r === 'team' ? 'equipo' : 'mapa'); }
    }
    const playing = ui.screen === 'play';
    muffleMusic(ui.screen === 'menu' && !game.player.dead || playing && game.player.diving);
    if (playing) {
      acc += dt; let n = 0;
      while (acc >= STEP && n++ < 5) { step(); acc -= STEP; }
      if (acc > STEP) acc = 0;
      flush(); if (S) (view.world as OpenWorld).gaze = S.gaze, (view.world as OpenWorld).windy = S.has('amulet_viento') ? 1 : 0;
    } else ui.menuInput();
    if (ui.screen === 'title') {
      // Portada: el personaje a la derecha y, detrás, el Ojo asomado entre las nubes.
      orbit += dt; const p = game.player, eye = Math.atan2(EYE[0], EYE[2]), a = eye + 0.3 + Math.sin(orbit * 0.15) * 0.1;
      facing ??= p.yaw; p.yaw = a + Math.PI - 0.5; if (S) (view.world as OpenWorld).stage = { reveal: 0.62, doom: 0.3, open: 1.05, size: 0.105, look: [Math.sin(orbit * 0.2) * 0.4, -0.55] };
      view.cam.yaw = a; view.cam.pitch = 0.06; view.titleShot = a;
    } else view.titleShot = null;
    between(playing ? acc / STEP : 1, () => view.update(dt, playing || ui.screen === 'title' ? dt : 0, game, input.look, input.zoom));
    input.look.x = input.look.y = input.zoom = 0;
    ui.update(playing ? dt : 0, view); sound();
  };
  const loop = (now: number) => {
    // El primer cuadro puede traer una hora anterior a la del arranque: nunca un paso negativo
    const ms = Math.max(0, now - last); last = now;
    if (!hook.manual) { frame(Math.min(0.1, ms / 1000)); ui.frame(ms, view); }
    requestAnimationFrame(loop);
  };
  // Gancho para capturas y pruebas automáticas.
  const hook = { game, view, ui, input, C, manual: false, travel, advance(s: number) { for (let i = 0; i < Math.round(s * 60); i++) frame(1 / 60); } };
  (window as unknown as { __game: typeof hook }).__game = hook;
  requestAnimationFrame(loop);
  const load = document.getElementById('carga'); if (load) { load.style.opacity = '0'; load.style.pointerEvents = 'none'; setTimeout(() => load.remove(), 500); }
}
boot().catch((e) => {
  document.getElementById('carga')?.remove();
  console.error(e);
  document.getElementById('ui')!.innerHTML = `<div class="tip">No se pudo iniciar el juego: ${String(e?.message ?? e).replace(/</g, '&lt;')}<br>Comprueba que el navegador tenga WebGL activado.</div>`;
});
