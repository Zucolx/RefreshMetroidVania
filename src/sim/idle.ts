// Descansar: quieto y a salvo, cada personaje se entretiene a su manera; a la
// mesa se sienta el equipo entero, se levantan por turnos y los demás aplauden.
import { yawOf, type V3 } from '../core/math.ts';
import type { CharId } from '../data/characters.ts';
import { CHEERS, DANCE_BASS, DUO, DUO_WITH, IDLE_NAMES, LYRE, MATH, MUNCH, OCARINA, PINK_SONG, TOYBOX, REST_TIME as R, SEATS, SEAT_R } from '../data/idles.ts';
import type { InputFrame } from '../core/input.ts';
import type { Game } from './game.ts';
import type { Table } from './level.ts';
import type { Extra } from './stage.ts';

/** Quien se sienta a la mesa: su sitio y el hueco donde actúa. */
interface Seat { e: Extra; seat: V3; spot: V3; face: number; hidden: boolean }
const NOTE = ['#ff7ab8', '#ffd23a', '#7ae08a', '#7ac8ff', '#c08bff'];

export class Idle {
  /** Animación de pie en curso (o null) y el compañero de baile, si lo hay. */ solo: Extra | null = null; mate: Extra | null = null;
  /** Equipo sentado. */ seats: Seat[] = [];
  /** Quién actúa a la mesa. */ show: { i: number; t: number } | null = null;
  /** La camiseta del Lobo-Dragón sigue rota hasta que la cose. */ torn = false;
  private calm = 0; private seed: Partial<Record<CharId, number>> = {}; private table: Table | null = null; private wait = 0; private turn = 0; private cheer = 0; private munch = 2; private who: CharId | null = null; private key = '';

  /** Cómo está ahora alguien del equipo (null: como siempre). */
  of(id: CharId): Extra | null { return this.solo?.who === id ? this.solo : this.seats.find((s) => s.e.who === id)?.e ?? null; }
  /** Todos menos el protagonista, para dibujarlos. */
  others(id: CharId): Extra[] { const l = this.seats.filter((s) => s.e.who !== id && !s.hidden).map((s) => s.e); if (this.mate) l.push(this.mate); return l; }

  update(dt: number, g: Game, f: InputFrame): void {
    const p = g.player; if (p.resting) { this.solo = null; this.sitting(dt, g, p.resting); return; } if (this.table) this.rise();
    if (this.who !== p.who) { this.stop(); this.who = p.who; this.calm = 0; }
    const k = p.kit, touch = Math.hypot(f.mx, f.my) > 0.2 || Object.values(f.pressed).some(Boolean);
    if (touch || !p.onGround || p.speed > 0.3 || p.dead || p.meditating || p.swim !== null || p.cart || p.hurtT > 0 || p.entryT > 0 || p.potionCd > 0.5 || k.atk || k.charging || k.guarding || k.riding || k.hook || k.sighting !== null || g.lock || g.aimT > 0 || g.seeds.carry || g.combatT > 0 || g.arenas.active || g.story?.busy || g.inDanger()) { this.stop(); this.calm = 0; return; }
    const was = this.calm; this.calm += dt; const n = this.kinds(g, p.who), T = (this.calm - R.delay) % (R.time + R.gap); if (this.calm < R.delay) return;
    if (T < R.time) {
      if (!this.solo) { const kind = (this.seed[p.who] ?? 0) % n; this.seed[p.who] = kind + 1; this.solo = { who: p.who, pos: p.pos, yaw: p.yaw, act: 'show', kind, t: 0, k: 1 }; g.emit('idle', { x: p.pos.x, y: p.pos.y + 1.98, z: p.pos.z }, { kind: 'nombre', text: IDLE_NAMES[p.who][kind] }); if (kind === DUO && DUO_WITH[p.who]) this.mate = this.partner(g, p.pos, p.yaw, DUO_WITH[p.who]!); }
      const e = this.solo, t0 = e.t; e.t = T; e.pos = p.pos; e.yaw = p.yaw; if (this.mate) this.mate.t = T; this.beat(g, e, was < R.delay ? 0 : t0, T);
    } else this.stop();
  }
  private stop(): void { this.solo = this.mate = null; }
  private rise(): void { this.mate = null; this.table = null; this.seats = []; this.show = null; this.key = ''; }
  /** Cuántas animaciones tiene: con los dos slimes en el equipo, también el baile. */
  private kinds(g: Game, id: CharId): number { const o = DUO_WITH[id], p = g.player; return o && p.team.includes(o) && !p.ko.has(o) ? 3 : 2; }
  /** El otro slime sale a bailar enfrente. */
  private partner(g: Game, pos: V3, yaw: number, who: CharId): Extra { const x = pos.x + Math.sin(yaw + 1.1) * 1.5, z = pos.z + Math.cos(yaw + 1.1) * 1.5, y = g.physics.ground(x, pos.y + 1, z, 2)?.y ?? pos.y; g.emit('mate', { x, y: y + 1, z }, { kind: who }); return { who, pos: { x, y, z }, yaw: yaw - 0.35, act: 'show', kind: DUO, t: 0, k: 1 }; }

  // --- A la mesa ---
  private sit(g: Game, t: Table): void {
    const p = g.player, first = this.table !== t; this.table = t; this.key = p.team.join() + p.who; this.show = null; this.mate = null; this.wait = 0; this.cheer = 0;
    const at = (a: number, r: number): V3 => { const x = t.x + Math.sin(a + t.yaw) * r, z = t.z + Math.cos(a + t.yaw) * r; return { x, y: g.physics.ground(x, t.y + 1, z, 4)?.y ?? t.y, z }; };
    // El protagonista, en su taburete; los demás, en los que quedan
    const mine = [...SEATS].sort((a, b) => { const A = at(a, SEAT_R), B = at(b, SEAT_R); return Math.hypot(A.x - p.pos.x, A.z - p.pos.z) - Math.hypot(B.x - p.pos.x, B.z - p.pos.z); }), crew = [p.who, ...p.team.filter((c) => c !== p.who)];
    this.seats = crew.slice(0, SEATS.length).map((who, i) => {
      const a = mine[i], seat = at(a, SEAT_R), c = { x: t.x, y: t.y + 1, z: t.z }; let spot = seat;
      // Actúa un paso por detrás de su taburete, si ahí se cabe
      for (const [da, r] of [[0, 2.15], [0.35, 2.1], [-0.35, 2.1], [0.6, 1.9], [-0.6, 1.9]]) { const q = at(a + da, r), e = { ...q, y: q.y + 1 }; if (Math.abs(q.y - t.y) < 0.45 && g.physics.sees(c, e) && ![0, 1, 2, 3, 4, 5].some((k) => g.physics.cast(e, Math.sin(k * 1.047), 0, Math.cos(k * 1.047), 0.4))) { spot = q; break; } }
      const yaw = yawOf(t.x - seat.x, t.z - seat.z); return { e: { who, pos: { ...seat }, yaw, act: 'sit', kind: 0, t: i * 2.3, k: 1 }, seat, spot, face: yawOf(t.x - spot.x, t.z - spot.z), hidden: false };
    }); if (first) for (const s of this.seats) if (s.e.who !== p.who) g.emit('mate', { ...s.seat, y: s.seat.y + 1 }, { kind: s.e.who });
  }
  private sitting(dt: number, g: Game, t: Table): void {
    if (this.table !== t || this.key !== g.player.team.join() + g.player.who) this.sit(g, t); const S = this.seats; if (this.cheer > 0 && (this.cheer -= dt) <= 0) for (const s of S) if (s.e.act === 'clap') s.e.act = 'sit'; for (const s of S) if (s.e.act === 'sit' || s.e.act === 'clap') s.e.t += dt;
    if (this.show) {
      const { i } = this.show, s = S[i], T = (this.show.t += dt), e = s.e, rise = R.rise, up = Math.min(1, T / rise), down = Math.max(0, Math.min(1, (T - rise - R.time) / rise)), k = (up * up * (3 - 2 * up)) * (1 - down * down * (3 - 2 * down)), mate = S.find((q) => q.hidden);
      for (const a of ['x', 'y', 'z'] as const) e.pos[a] = s.seat[a] + (s.spot[a] - s.seat[a]) * k;
      if (T < rise) { e.act = 'walk'; e.t = T; e.yaw = s.face; } else if (T < rise + R.time) { const t0 = e.act === 'show' ? e.t : 0; if (e.act !== 'show') { g.emit('idle', { ...e.pos, y: e.pos.y + 2.05 }, { kind: 'nombre', text: IDLE_NAMES[e.who][e.kind] }); if (e.kind === DUO && mate) this.mate = this.partner(g, e.pos, e.yaw, mate.e.who); } e.act = 'show'; e.t = T - rise; if (this.mate) this.mate.t = e.t; this.beat(g, e, t0, e.t); }
      else { this.mate = null; if (mate) mate.hidden = false; if (e.act === 'show') this.applaud(g, i, mate ? S.indexOf(mate) : -1); e.act = 'walk'; e.t = T; if (down >= 1) { e.act = 'sit'; e.yaw = yawOf(t.x - s.seat.x, t.z - s.seat.z); e.t = 1; this.show = null; this.wait = 0; } }
      return;
    }
    this.munch -= dt; if (this.munch <= 0) { this.munch = 2.6 + g.rng.range(0, 2.4); const s = S[Math.floor(g.rng.range(0, S.length - 0.01))]; if (s?.e.act === 'sit') g.emit('idle', { ...s.e.pos, y: s.e.pos.y + 1.5 }, { kind: 'come', text: MUNCH[Math.floor(g.rng.range(0, MUNCH.length - 0.01))] }); }
    this.wait += dt; if (this.wait < R.table || this.cheer > 0) return;
    let i = this.turn++ % S.length; const o = DUO_WITH[S[i].e.who], j = o ? S.findIndex((s) => s.e.who === o) : -1; if (j >= 0 && S[j].e.who === g.player.who) i = j; const e = S[i].e; if (j >= 0) { e.kind = DUO; S.find((s) => s.e.who === DUO_WITH[e.who])!.hidden = true; } else { e.kind = (this.seed[e.who] ?? 0) % 2; this.seed[e.who] = e.kind + 1; } this.show = { i, t: 0 };
  }
  private applaud(g: Game, i: number, j: number): void { this.cheer = R.cheer; this.seats.forEach((s, n) => { if (n === i || n === j) return; s.e.act = 'clap'; s.e.t = -n * 0.12; g.emit('idle', { ...s.e.pos, y: s.e.pos.y + 1.7 + n * 0.12 }, { kind: 'aplauso', text: CHEERS[Math.floor(g.rng.range(0, CHEERS.length - 0.01))] }); }); }

  /** Lo que suena y chispea entre los segundos `a` y `b` de una animación. */
  private beat(g: Game, e: Extra, a: number, b: number): void {
    const s = Math.sin(e.yaw), c = Math.cos(e.yaw), at = (x: number, y: number, z: number): V3 => ({ x: e.pos.x + c * x + s * z, y: e.pos.y + y, z: e.pos.z - s * x + c * z }), hit = (t: number) => a < t && b >= t, every = (n: number) => Math.floor(a * n) !== Math.floor(b * n), say = (kind: string, p: V3, o: object = {}) => g.emit('idle', p, { kind, ...o }), text = (p: V3, t: string, color: string) => g.emit('text', p, { text: t, color });
    if (e.kind === DUO) { const n = Math.floor(b * 2); if (every(2) && b < 5.5) say('xilo', at(0, 1, 0), { a: DANCE_BASS[n % 8] }); if (hit(5.02)) for (const q of [5, 9, 12]) say('xilo', at(0, 1, 0), { a: q }); return; }
    const first = e.kind === 0; switch (e.who) {
      case 'espadachin': if (first) { if (Math.sign(Math.sin(a * 4)) !== Math.sign(Math.sin(b * 4)) || hit(0.5)) say('piedra', at(0.2 + Math.abs(Math.cos(b * 2)) * 0.4, 0.62, 0.42)); } else for (const [t, n, d] of OCARINA) if (hit(t)) { say('ocarina', at(0, 1.5, 0.3), { a: n, r: d }); text(at(0.2, 1.95, 0.2), n % 2 ? '♪' : '♫', '#bfe8ff'); } break;
      case 'maga': if (first) { for (const t of [0.8, 2.3, 3.8, 5.3]) if (hit(t)) say('pagina', at(0, 1.2, 0.5)); if (every(5)) say('mota', at(0, 1.2, 0.5)); } else for (const [t, n] of LYRE) if (hit(t)) say('lira', at(0.3, 1.8, 0.3), { a: n }); break;
      case 'artificiero': if (first) { for (const t of [0.6, 1, 1.8, 2.2, 4.8, 5.2]) if (hit(t)) say('tornillo', at(0, 1.1, 0.4)); if (b > 3.4 && b < 4.3 && every(16)) say('mecha', at(0.06, 1.42, 0.38)); if (hit(3.4)) text(at(0, 1.9, 0), '¡!', '#ff6a2a'); if (hit(4.3)) { say('uf', at(0.06, 1.42, 0.38)); text(at(0, 1.9, 0), '¡Uf!', '#ffd27a'); } } else if (every(1.6)) say('giro', at(0, 2.2, 0)); break;
      case 'alquimista': if (first) { if (every(5)) say('burbuja', at(0.12, 1.12, 0.36), { a: Math.floor(b / 2) % 3 }); if (hit(5.2)) { say('eureka', at(0.12, 1.2, 0.36)); text(at(0, 1.95, 0), '¡Eureka!', '#c8ffb0'); } } else if (every(4.8)) say('frasco', at(0, 1.2, 0.3)); break;
      case 'rosa': if (first) { if (b < 5.2 && b > 0.4 && every(2.5)) say('brocha', at(0.55, 1.2, 0.25)); if (hit(5.3)) { say('obra', at(0.7, 1.5, 0.2)); text(at(0.3, 2, 0), '¡Obra maestra!', '#ffd0e6'); } } else { if (hit(0.15) || hit(5.5)) say('derrite', at(0, 0.6, 0)); PINK_SONG.forEach(([t, n], i) => { if (hit(t)) { say('xilo', at(0, 0.8, 0.3), { a: n }); text(at(-0.3 + (i % 3) * 0.3, 1.5, 0.1), '♪', NOTE[i % NOTE.length]); } }); } break;
      case 'metal': if (first) { if (every(1.6) && b < 5.6) say('chispa', at(0, 1.2, 0.3)); } else { if (hit(0.15) || hit(5.5)) say('derrite', at(0, 0.6, 0), { a: 1 }); if (b > 0.7 && b < 5 && every(1.6)) text(at(-0.4 + (Math.floor(b * 1.6) % 3) * 0.4, 1.6 + (Math.floor(b * 1.6) % 2) * 0.25, 0), MATH[Math.floor(b * 1.6) % MATH.length], Math.floor(b * 1.6) % 2 ? '#ffe23a' : '#dfe8ff'); if (hit(5.1)) { say('idea', at(0, 1.7, 0)); text(at(0, 1.95, 0), '∴ ¡Lo tengo!', '#fff7b0'); } } break;
      case 'esgrimista': if (first) { for (const t of [0.15, 1.6, 3.2, 4.4]) if (hit(t)) say('hoja', at(0, 1.3, 0.4)); } else for (const t of [0.6, 2.27, 3.94]) if (hit(t)) say('filo', at(0.1, 1.2, 0.5)); break;
      case 'titiritero': if (first) { if (hit(0.3)) say('rasga', at(0, 2.4, 0)); for (const [t, n] of [[1.2, 0], [2.4, 4], [3.6, 2], [4.8, 7]] as const) if (hit(t)) say('lira', at(0, 1.2, 0.3), { a: n }); if (every(1.5) && b > 0.8 && b < 5) say('puntada', at(0, 1.2, 0.3)); } else { for (const [t, n] of TOYBOX) if (hit(t)) { say('xilo', at(0, 1.2, 0.4), { a: n }); } if (hit(4.75)) text(at(0, 1.95, 0), '…', '#e4e7f0'); } break;
      case 'relojero': if (first) { for (const t of [0.6, 1.6, 2.6, 3.6]) if (hit(t)) say('tornillo', at(0.05, 1.3, 0.3)); if (hit(4.6)) text(at(0, 1.98, 0), '¡En hora!', '#ffe9a8'); } else for (let t = 0.7; t < 5; t += 0.5) if (hit(t)) { say('tornillo', at(0, 1.05, 0.34)); if (t > 4.4) text(at(0, 1.98, 0), 'Clic.', '#ffe9a8'); } break;
      case 'sunny': if (first) { for (const t of [0.5, 0.8, 5.3]) if (hit(t)) say('hoja', at(0, 1.5, 0.3)); if (hit(3.6)) text(at(0, 1.95, 0), '¡Tierra a la vista!', '#ffd84a'); } else { for (const [t, n] of [[0.35, 9], [0.55, 11]] as const) if (hit(t)) { say('ocarina', at(0, 1.5, 0.3), { a: n, r: 0.2 }); text(at(0.15, 1.95, 0.1), '♪', '#ffd84a'); } if (hit(1.9)) say('uf', at(0.3, 1.5, 0.3)); if (hit(3.2)) text(at(0.4, 2, 0.2), '¡Crrr!', '#a8ff9a'); } break;
      case 'lobodragon': if (first) { if (hit(1.25)) { this.torn = true; say('rasga', at(0, 1.1, 0.2)); } if (hit(1.75)) { say('aullido', at(0, 1.7, 0.2)); text(at(0, 2.15, 0), '¡Auuu, mi Omega!', '#ffb35a'); } } else { if (b > 0.7 && b < 5 && every(2.5)) say('puntada', at(0, 0.6, 0.4)); if (hit(5)) { this.torn = false; say('nueva', at(0, 0.8, 0.3)); text(at(0, 1.5, 0), '¡Como nueva!', '#c8ffb0'); } } break;
    }
  }
}
