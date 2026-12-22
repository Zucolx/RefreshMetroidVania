import { emptyFrame, Input } from './core/input.ts';
import { lerp, type V3 } from './core/math.ts';
import { loadSettings } from './core/save.ts';
import { CONFIG as C } from './data/config.ts';
import { GameView } from './render/view.ts';
import { Game, STEP } from './sim/game.ts';
import { initPhysics } from './sim/physics.ts';
import { playEvents } from './audio/sounds.ts';
import { UI } from './ui/ui.ts';
// @ts-ignore — módulos JS.
import { applyVolume } from './audio/audio.js';
// @ts-ignore
import { muffleMusic, playMusic } from './audio/music.js';
// @ts-ignore
import { platform } from './core/platform.js';

async function boot(): Promise<void> {
  loadSettings();
  await initPhysics();
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const game = new Game({ seed: Date.now() % 1e6 }), input = new Input(), view = new GameView(canvas, game), ui = new UI(game, input);
  input.attach(canvas); applyVolume(); platform.setupNative();

  ui.onStart = () => { game.player.endSprint(); ui.resetZone(); playMusic('lab'); };
  ui.onTitle = () => { playMusic('title'); };
  const travel = (x: number, z: number, y?: number) => { const p = game.player; p.pos = { x, y: y ?? game.level.height(x, z) + 0.05, z }; p.vel = { x: 0, y: 0, z: 0 }; p.kit.cancel(game); p.kit.skate = null; game.setLock(null); game.snapCamera = true; ui.resetZone(); };
  ui.onTravel = travel;
  ui.onRestart = () => { const p = game.player; p.respawn(game); p.hp = p.maxHp; p.mana = C.magic.maxMana; p.potions = C.potion.max; travel(game.level.start.x, game.level.start.z); p.yaw = game.level.start.yaw; };
  playMusic('title');
  platform.onLifecycle((s: string) => { input.clear(); if (s === 'hidden' && ui.screen === 'play') ui.openMenu('tecnicas'); });

  // Entre dos pasos fijos se dibuja la posición intermedia: suave a 120 o 144 Hz.
  const prev = new Map<object, V3>();
  const movers = () => [game.player, ...game.enemies, ...game.projectiles];
  const remember = () => { prev.clear(); for (const m of movers()) prev.set(m, { ...m.pos }); };
  const between = (k: number, draw: () => void) => {
    const real: [{ pos: V3 }, V3][] = [];
    for (const m of movers()) { const a = prev.get(m); if (!a || Math.hypot(a.x - m.pos.x, a.y - m.pos.y, a.z - m.pos.z) > 2) continue; real.push([m, m.pos]); m.pos = { x: lerp(a.x, m.pos.x, k), y: lerp(a.y, m.pos.y, k), z: lerp(a.z, m.pos.z, k) }; }
    draw();
    for (const [m, p] of real) m.pos = p;
  };

  // Asienta al personaje antes de la portada.
  for (let i = 0; i < 40; i++) game.step(STEP, emptyFrame(), 0);
  game.takeEvents();

  let acc = 0, last = performance.now(), orbit = 0;
  const step = () => {
    const f = input.step();
    if (f.held.camLeft) input.look.x -= 2.6 * STEP; if (f.held.camRight) input.look.x += 2.6 * STEP;
    if (game.lock && (f.pressed.camLeft || f.pressed.camRight)) game.switchLock(f.pressed.camRight ? 1 : -1);
    if (game.lock) input.look.x = 0;
    if (f.pressed.respawn) game.player.respawn(game);
    if (f.pressed.swap) ui.toast('Los demás personajes llegan en la fase 3');
    remember();
    game.step(STEP, f, view.cam.yaw);
  };
  const flush = () => { const e = game.takeEvents(); view.events(e); ui.events(e); playEvents(e, game.player.pos.x, game.player.pos.z); };

  const frame = (dt: number) => {
    input.poll(dt);
    if (input.consume('fullscreen')) platform.toggleFullscreen();
    if (ui.screen === 'play') {
      if (input.consume('pause')) ui.openMenu('opciones'); else if (input.consume('menu')) ui.openMenu('tecnicas');
      if (input.consume('lab')) ui.toggleLab();
    }
    const playing = ui.screen === 'play';
    muffleMusic(ui.screen === 'menu' && !game.player.dead);
    if (playing) {
      acc += dt; let n = 0;
      while (acc >= STEP && n++ < 5) { step(); acc -= STEP; }
      if (acc > STEP) acc = 0;
      flush();
    } else ui.menuInput();
    if (ui.screen === 'title') {
      // Portada: el personaje a la derecha y la cámara girando despacio.
      orbit += dt; const p = game.player, a = p.yaw + 2.75 + Math.sin(orbit * 0.15) * 0.35;
      view.cam.yaw = a; view.cam.pitch = 0.06; view.titleShot = a;
    } else view.titleShot = null;
    between(playing ? acc / STEP : 1, () => view.update(dt, playing || ui.screen === 'title' ? dt : 0, game, input.look, input.zoom));
    input.look.x = input.look.y = input.zoom = 0;
    ui.update(playing ? dt : 0, view);
  };
  const loop = (now: number) => {
    const ms = now - last; last = now;
    if (!hook.manual) { frame(Math.min(0.1, ms / 1000)); ui.frame(ms, view); }
    requestAnimationFrame(loop);
  };
  // Gancho para capturas y pruebas automáticas.
  const hook = { game, view, ui, input, C, manual: false, travel, advance(s: number) { for (let i = 0; i < Math.round(s * 60); i++) frame(1 / 60); } };
  (window as unknown as { __game: typeof hook }).__game = hook;
  requestAnimationFrame(loop);
}
boot().catch((e) => {
  console.error(e);
  document.getElementById('ui')!.innerHTML = `<div class="tip">No se pudo iniciar el juego: ${String(e?.message ?? e).replace(/</g, '&lt;')}<br>Comprueba que el navegador tenga WebGL activado.</div>`;
});
