// El resto del equipo cuando se le ve: sentado a la mesa, actuando, aplaudiendo
// o de pie junto al protagonista en una conversación.
import { clamp, damp, wrap, yawOf } from '../core/math.ts';
import type { CharId } from '../data/characters.ts';
import type { Game } from '../sim/game.ts';
import type { Extra } from '../sim/stage.ts';
import { actPose } from './idle-pose.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';
import { STAND, type PlayerView } from './player-view.ts';

export class Crew {
  private pv: PlayerView; private seen = new Map<CharId, { spin: number; look: number; blink: number }>();
  constructor(pv: PlayerView) { this.pv = pv; }
  update(dt: number, t: number, g: Game): void {
    const st = g.story?.stage, list: Extra[] = [...(st?.cast ?? []), ...g.idle.others(g.player.who)], on = new Set(list.map((e) => e.who)); on.delete(g.player.who);
    for (const id of this.seen.keys()) if (!on.has(id)) { if (id !== g.player.who) this.pv.body(id).model.group.visible = false; this.pv.props(id).hide(); this.seen.delete(id); }
    for (const e of list) if (e.who !== g.player.who) this.draw(dt, t, g, e);
  }
  private draw(dt: number, t: number, g: Game, a: Extra): void {
    const b = this.pv.body(a.who), m = b.model, fresh = !this.seen.has(a.who), s = this.seen.get(a.who) ?? { spin: 0, look: 0, blink: 1 + Math.random() * 3 }; this.seen.set(a.who, s);
    const T: Pose = { ...REST, ...STAND[a.who] }, o = actPose(a.who, a, t + a.who.length, (q) => Object.assign(T, q)), talker = a.act === 'stand' ? g.story?.stage.talker : null;
    // Los que escuchan miran a quien habla
    s.look = damp(s.look, talker && talker.char !== a.who ? clamp(wrap(yawOf(talker.x - a.pos.x, talker.z - a.pos.z) - a.yaw), -1, 1) : 0, 5, dt); T.nYaw += s.look;
    const f = fresh ? 1 : 1 - Math.exp(-o.rate * dt); for (const k of KEYS) b.pose[k] += (T[k] - b.pose[k]) * f;
    const { group, tilt, rig } = m; group.visible = o.goo < 0.85; group.position.set(a.pos.x, a.pos.y, a.pos.z); group.rotation.y = a.yaw + o.spin; group.scale.setScalar(1); { const h = o.hang > 0 ? 0.95 : 0; tilt.rotation.set(o.hang * Math.PI, 0, 0); tilt.position.set(0, h + o.hang * 0.75, 0); rig.root.position.y = -h; } tilt.scale.set(1 + o.goo * 0.4, 1 - o.goo * 0.8, 1 + o.goo * 0.4);
    const at = (x: number, z: number): number => { const c = Math.cos(a.yaw), w = Math.sin(a.yaw), h = g.physics.ground(a.pos.x + x * c + z * w, a.pos.y + 0.5, a.pos.z - x * w + z * c, 1); return h ? clamp(h.y - a.pos.y, -0.3, 0.3) : 0; };
    applyPose(rig, b.pose, a.act === 'show' ? { l: 0, r: 0 } : { l: at(b.pose.lx, b.pose.lz), r: at(b.pose.rx, b.pose.rz) }); group.updateMatrixWorld(true); if (fresh) for (const c of b.chains) c.reset(); for (const c of b.chains) c.update(dt, t);
    this.pv.arm(a.who, o.armed && o.goo < 0.1); this.pv.dress(a.who, dt, t, { gape: o.gape, torn: g.idle.torn, hang: o.hang, sewn: a.act === 'show' && a.kind === 1 ? Math.floor((a.t - 0.7) * 1.4) : 0 }); this.pv.props(a.who).update(dt, t, a, o);
    s.blink -= dt; if (s.blink < -0.13) s.blink = 2 + Math.random() * 3; m.blink(o.shut || s.blink < 0 ? 1 : 0); m.expression(o.mood); for (const q of m.materials) { q.color.set('#ffffff'); if (a.who !== 'lobodragon') q.emissive.setRGB(0, 0, 0); }
  }
}
