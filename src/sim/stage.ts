// Puesta en escena de los diálogos. Decide quién está de pie en la conversación
// y desde dónde se mira a cada uno. Dos reglas la sostienen:
//  · Quien habla, está. Si un compañero toma la palabra, aparece junto al
//    protagonista; la cámara nunca encuadra a alguien que no se ve.
//  · La cámara no cruza la línea que une a los dos bandos: todos los planos se
//    toman desde el mismo lado, y de uno a otro se corta en vez de volar.
// No depende del render: devuelve posiciones y las pruebas las comprueban.
import { wrap, yawOf, type V3 } from '../core/math.ts';
import type { CharId } from '../data/characters.ts';
import { stature } from '../data/looks.ts';
import type { Game } from './game.ts';
import { hazardAt } from './level.ts';
import type { Dialog, Story } from './story.ts';

/** Plano: dónde está la cámara, a qué mira y si se llega de un corte. */
export interface Frame { pos: V3; look: V3; cut: boolean }
/** Alguien del equipo que se ve además del protagonista (o en su lugar, a la mesa). `k`: 0 recién llegado … 1. */
export interface Extra { who: CharId; pos: V3; yaw: number; act: 'stand' | 'talk' | 'sit' | 'walk' | 'show' | 'clap'; kind: number; t: number; k: number }
/** Quien está en escena: pies, altura de los ojos, grosor y hasta dónde llega con el sombrero. */
interface Body { id: string; x: number; y: number; z: number; h: number; r: number; top: number; party: boolean }
/** Lo que el sombrero (o el pelo) añade sobre los ojos. */
const HATS: Record<string, number> = { maga: 0.62, juncia: 0.55, 'gel:guardiana': 1.1, 'gel:sabia': 0.95, reina: 0.4, relojero: 0.5, pizpireta: 0.3, cocinero: 0.4, lobodragon: 0.4, grum: 0.55 };
const hat = (look: string): number => HATS[look] ?? 0.24;

/** Voz de cada personaje jugable y su aspecto cuando aún es un vecino. */
const CAST: Record<string, CharId> = { heroe: 'espadachin', maga: 'maga', artificiero: 'artificiero', alquimista: 'alquimista', rosa: 'rosa', metal: 'metal', esgrimista: 'esgrimista', lobo: 'lobodragon', sunny: 'sunny', relojero: 'relojero', titiritero: 'titiritero' };
const EYES = 1.5, NEAR = 14, mate = (who: CharId, p: V3): Body => ({ id: who, x: p.x, y: p.y, z: p.z, h: EYES, r: 0.3, top: EYES + hat(who), party: true });
/** Sitios junto al protagonista: hacia un lado (+: el que no ve la cámara) y hacia delante. */
const SLOTS = [[0.95, -0.2], [1.8, 0.1], [-0.95, -0.5], [1.05, -1.15], [-1.7, -0.1], [0, -1.2], [2.6, 0.3], [-1.1, -1.4]] as const;
const side = (a: number, u: number, f: number) => ({ x: Math.cos(a) * u + Math.sin(a) * f, z: -Math.sin(a) * u + Math.cos(a) * f });

export class Stage {
  /** Compañeros de pie en la conversación. */ cast: Extra[] = [];
  /** Plano actual; null: manda la cámara de siempre. */ frame: Frame | null = null;
  /** Quien habla y dónde tiene la cara: los demás lo miran. */ talker: { id: string; char: CharId | null; x: number; y: number; z: number } | null = null;
  /** De dónde sale una voz sin cuerpo (tras una puerta, en lo alto). */ voice: V3 | null = null;
  /** Hacia dónde mira la cámara normal y si la imagen es estrecha: lo dice quien dibuja. */ camYaw = 0; narrow = false;
  private axis = 0; private hand = 1; private at: V3 | null = null; private who = ''; private key = ''; private base: Frame | null = null; private t = 0;

  close(g: Game): void { for (const c of this.cast) g.emit('mate', { x: c.pos.x, y: c.pos.y + 1, z: c.pos.z }, { kind: c.who }); this.cast = []; this.frame = this.base = this.talker = this.voice = this.at = null; this.key = ''; }
  update(dt: number, g: Game, s: Story): void {
    if (!s.busy || s.intro) { if (this.at || this.cast.length || this.frame) this.close(g); return; }
    const d = s.dialog, p = g.player; this.t += dt; for (const c of this.cast) { c.t += dt; c.k = Math.min(1, c.k + dt * 5); c.act = 'stand'; }
    if (!d && !s.partner) { this.frame = this.base = null; this.key = ''; return; }
    if (d) {
      if (!this.at || this.who !== (s.partner?.id ?? '') || Math.hypot(this.at.x - p.pos.x, this.at.z - p.pos.z) > 0.5) this.open(g, s, d);
      const B = this.speaker(g, s, d); this.talker = B ? { id: d.npc ?? '', char: d.npc ? CAST[d.npc] ?? null : null, x: B.x, y: B.y + B.h, z: B.z } : null;
      const c = B?.party ? this.cast.find((q) => q.who === B.id) : null; if (c && d.shown < d.text.length) c.act = 'talk';
      if (s.shot && !(s.shot.reply && B?.party)) { this.frame = this.base = null; this.key = ''; return; }
      // Quien narra, o quien no está, no mueve la cámara
      if (B) { const key = B.id + (this.narrow ? '|' : ''); if (key !== this.key) { const f = this.shoot(g, s, B); if (this.base) { const a = Math.abs(wrap(yawOf(this.base.pos.x - this.base.look.x, this.base.pos.z - this.base.look.z) - yawOf(f.pos.x - f.look.x, f.pos.z - f.look.z))); f.cut = a > 0.5 || Math.hypot(f.pos.x - this.base.pos.x, f.pos.y - this.base.pos.y, f.pos.z - this.base.pos.z) > 2.2; } this.base = f; this.key = key; this.t = 0; } }
    } else if (s.shot) { this.frame = this.base = null; this.key = ''; return; }
    // Mientras dura el plano, se acerca casi sin que se note
    const f = this.base; if (f) { const k = Math.min(0.07, this.t * 0.011); this.frame = { cut: f.cut, look: f.look, pos: { x: f.pos.x + (f.look.x - f.pos.x) * k, y: f.pos.y + (f.look.y - f.pos.y) * k, z: f.pos.z + (f.look.z - f.pos.z) * k } }; }
  }

  /** Empieza una conversación, o cambia el interlocutor: fija la línea entre los dos bandos y el lado de la cámara. */
  private open(g: Game, s: Story, d: Dialog): void {
    const p = g.player, n = s.partner ?? this.neighbour(g, s, d), o = n ?? this.voice; this.at = { ...p.pos }; this.who = s.partner?.id ?? ''; this.key = ''; if (this.cast.length) this.base = null;
    this.axis = o && Math.hypot(o.x - p.pos.x, o.z - p.pos.z) > 0.4 ? yawOf(o.x - p.pos.x, o.z - p.pos.z) : p.yaw; if (o) p.yaw = this.axis;
    let best = -1e9; const L = this.leader(g), N = n ? this.villager(n) : null;
    for (const h of [1, -1]) { this.hand = h; const v = (N ? this.compose(g, s, N, L, true).score : 0) + this.compose(g, s, L, N, false).score + (Math.sin(this.camYaw - this.axis) * h > 0 ? 0.25 : 0); if (v > best) { best = v; this.side0 = h; } } this.hand = this.side0;
    const old = this.cast; this.cast = []; for (const c of old) this.place(g, s, c.who, c);
  }
  private side0 = 1;

  private leader(g: Game): Body { const p = g.player; return mate(p.who, p.pos); }
  private villager(n: { id: string; x: number; y: number; z: number; look: string }): Body { return { id: n.id, x: n.x, y: n.y, z: n.z, h: stature(n.look), r: n.look.startsWith('gel:') ? 0.62 : n.look === 'grum' ? 0.8 : 0.3, top: stature(n.look) + hat(n.look), party: false }; }
  /** El vecino que pone la voz, si está a la vista. */
  private neighbour(g: Game, s: Story, d: Dialog) { const c = d.npc ? CAST[d.npc] : null, p = g.player.pos; if (!d.npc) return null; return g.level.npcs.filter((n) => (n.id === d.npc || c && n.look === (c === 'espadachin' ? '' : c)) && s.present(n) && Math.hypot(n.x - p.x, n.z - p.z) < NEAR && Math.abs(n.y - p.y) < 6).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null; }
  private speaker(g: Game, s: Story, d: Dialog): Body | null {
    const n = this.neighbour(g, s, d); if (n) return this.villager(n);
    const c = d.npc ? CAST[d.npc] : null, foe = g.enemies.find((e) => !e.dead && (e.boss && e.boss === d.who || c === 'esgrimista' && e.type === 'fencer' || c === 'sunny' && e.type === 'sunny')); if (foe) return { id: 'foe' + foe.id, x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, h: foe.height * foe.scale * 0.85, r: foe.radius, top: foe.height * foe.scale, party: false };
    if (!c) return this.voice && d.voice !== 'narrator' ? { id: 'voz', x: this.voice.x, y: this.voice.y, z: this.voice.z, h: 1.5, r: 0, top: 0, party: false } : null;
    if (c === g.player.who) return this.leader(g); const e = this.cast.find((q) => q.who === c) ?? this.place(g, s, c, null); return e ? mate(e.who, e.pos) : this.leader(g);
  }
  /** Todos los que ocupan sitio en la escena. */
  private bodies(g: Game, s: Story): Body[] { const p = g.player.pos; return [this.leader(g), ...this.cast.map((c) => mate(c.who, c.pos)), ...g.level.npcs.filter((n) => Math.abs(n.x - p.x) < 8 && Math.abs(n.z - p.z) < 8 && s.present(n)).map((n) => this.villager(n))]; }

  /** Un compañero entra en escena: en su sitio de vecino si acaba de unirse, o al lado del protagonista. */
  private place(g: Game, s: Story, who: CharId, old: Extra | null): Extra | null {
    const p = g.player.pos, all = this.bodies(g, s), free = (x: number, z: number): V3 | null => {
      const y = g.physics.ground(x, p.y + 1.2, z, 2.2)?.y; if (y === undefined || Math.abs(y - p.y) > 0.5 || hazardAt(g.level, { x, y, z })) return null; const c = { x: p.x, y: p.y + 0.9, z: p.z }, q = { x, y: y + 0.9, z }; if (!g.physics.sees(c, q)) return null;
      for (let i = 0; i < 6; i++) if (g.physics.cast(q, Math.sin(i * 1.047), 0, Math.cos(i * 1.047), 0.34)) return null; if (all.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.42)) return null; if (g.level.tables.some((t) => Math.hypot(t.x - x, t.z - z) < 1.15)) return null; return { x, y, z };
    };
    const was = old ? null : g.level.npcs.find((n) => n.look === who && !s.present(n) && Math.hypot(n.x - p.x, n.z - p.z) < 4.5 && Math.abs(n.y - p.y) < 0.6); let at: V3 | null = was ? { x: was.x, y: was.y, z: was.z } : null;
    if (!at) for (const [u, f] of SLOTS) { const o = side(this.axis, u * this.hand, f); if ((at = free(p.x + o.x, p.z + o.z))) break; } if (!at) return null;
    const T = s.partner ?? this.voice, yaw = T ? yawOf(T.x - at.x, T.z - at.z) : was ? yawOf(p.x - at.x, p.z - at.z) : this.axis, e: Extra = { who, pos: at, yaw, act: 'stand', kind: 0, t: 0, k: old?.k ?? 0 }; this.cast.push(e); return e;
  }

  private shoot(g: Game, s: Story, B: Body): Frame {
    const far = !B.party; let O: Body | null; if (far) O = this.leader(g); else { const n = s.partner ?? null; O = n ? this.villager(n) : null; }
    return this.compose(g, s, B, O, far).frame;
  }
  /** Plano de tres cuartos de `B` con `O` de espaldas al borde. Prueba varios encuadres y se queda con el que mejor lo enseña. */
  private compose(g: Game, s: Story, B: Body, O: Body | null, far: boolean): { frame: Frame; score: number } {
    const D = O ? Math.hypot(O.x - B.x, O.z - B.z) : 0, unseen = B.id === 'voz', w = unseen ? 0.5 : this.narrow ? 0.06 : O && D > 0.1 ? Math.min(0.25, 0.6 / D) : 0, all = this.bodies(g, s), head = { x: B.x, y: B.y + B.h, z: B.z };
    const look = { x: B.x + (O ? O.x - B.x : 0) * w, y: B.y + B.h * (this.narrow ? 0.7 : 0.79), z: B.z + (O ? O.z - B.z : 0) * w }, axis = far && O && D > 0.5 ? yawOf(B.x - O.x, B.z - O.z) : this.axis, line = Math.abs(wrap(axis - this.axis)) < 1.25 ? this.axis : axis;
    // A quien abulta el doble (Grum) se le mira desde más atrás.
    const near = B.r > 0.7 ? this.narrow ? 5 : 3.9 : 2.95, P = s.partner ? g.player.pos : null; let best = -1e9, frame: Frame = { pos: { ...look, y: look.y + 1 }, look, cut: true };
    for (const reach of unseen ? [5.6, 4.4] : [near, near * 0.78]) for (const dy of [0, 0.2, -0.2, 0.42, -0.42, 0.75, 1.1]) for (const up of [0.24, 0.44, 0.08]) {
      const a = far ? line + Math.PI + this.hand * (0.6 + dy) : line - this.hand * (0.6 + dy), l = Math.hypot(1, up), x = Math.sin(a) / l, y = up / l, z = Math.cos(a) / l, h = g.physics.cast(look, x, y, z, reach + 0.3, true), r = h ? Math.max(0.7, h.dist - 0.3) : reach;
      const pos = { x: look.x + x * r, y: look.y + y * r, z: look.z + z * r }, hx = pos.x - head.x, hy = pos.y - head.y, hz = pos.z - head.z, hl = Math.hypot(hx, hy, hz); let v = (r / (unseen ? 5.6 : near)) * 2 - Math.abs(dy) * 0.6 - Math.abs(up - 0.24) * 0.9 - (r < 1.7 ? (1.7 - r) * 1.6 : 0);
      if (g.physics.cast(head, hx, hy, hz, hl - 0.05, true)) v -= 2.5;
      // Nunca al otro lado de la línea, aunque el que habla esté apartado
      if (P && ((pos.x - P.x) * Math.cos(line) - (pos.z - P.z) * Math.sin(line)) * this.hand > -0.12) v -= 2;
      for (const b of all) if (b.id !== B.id) {
        // ¿Se interpone entre la cámara y la cara? ¿O está pegado al objetivo?
        const k = Math.max(0, Math.min(1, ((b.x - pos.x) * -hx + (b.z - pos.z) * -hz) / (hx * hx + hz * hz || 1))), q = Math.hypot(pos.x - hx * k - b.x, pos.z - hz * k - b.z), low = pos.y - hy * k - (b.y + b.top); if (k > 0.03 && k < 0.95 && low < 0) v -= Math.max(0, 1 - q / (b.r + 0.12)) * 2.4; const c = Math.hypot(pos.x - b.x, pos.z - b.z); if (c < 0.85 && pos.y < b.y + b.top + 0.15) v -= (0.85 - c) * 2.2;
      }
      if (v > best) { best = v; frame = { pos, look, cut: true }; }
    }
    return { frame, score: best };
  }
}
