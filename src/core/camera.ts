// Cámara automática en tercera persona. Con las dos manos en el teclado nadie
// la mueve, así que ella decide: sigue por detrás, encuadra al enemigo fijado,
// esquiva paredes y mira hacia abajo en las caídas. En combate se aleja y se
// inclina para enseñar a los que rodean; al explorar con el gancho, busca la
// anilla. El ratón, el stick derecho y las teclas de cámara mandan cuando se
// usan. No depende del render.
import { CONFIG as C } from '../data/config.ts';
import { clamp, damp, dampAngle, dist3, lerp, wrap, yawOf, type V3 } from './math.ts';

export interface CameraSubject {
  pos: V3; vel: V3; yaw: number; grounded: boolean;
  /** Centro del enemigo fijado. */
  target: V3 | null;
  busy: boolean;
  /** Hay combate, enemigo que importa y todos los que participan. */
  combat?: boolean; focus?: V3 | null; foes?: V3[];
  /** Punto que interesa al explorar (la anilla a la que iría el gancho). */
  interest?: V3 | null;
  /** Apuntando a mano: cámara cerca, sobre el hombro. */
  aim?: boolean;
  /** Radio del enemigo que importa: a los grandes se les mira desde más lejos. */
  size?: number; /** Lo alto que es. */ tall?: number; /** Un coloso: hay que verle la cara entera, despierto o no. `up`: está colgado en lo alto. */ giant?: { x: number; y: number; z: number; h: number; up: boolean; /** Ancho de la pantalla: 1 apaisada, menos en vertical. */ wide: number } | null;
  /** En la vagoneta: siempre por detrás, mirando la vía. */
  rail?: boolean;
  /** El jugador lleva la cámara con el ratón: la automática solo acompaña. */
  free?: boolean;
}
export type CastFn = (from: V3, dx: number, dy: number, dz: number, max: number) => { dist: number } | null;

const RAYS = [[0, 0], [1, 0.2], [-1, 0.2], [0, 0.28], [0, -0.28]] as const;
export class FollowCamera {
  yaw = 0;
  pitch = C.camera.pitch;
  pos: V3 = { x: 0, y: 0, z: 0 };
  look: V3 = { x: 0, y: 0, z: 0 };
  private pivot: V3 = { x: 0, y: 0, z: 0 };
  private zoom = 1;
  private dist = C.camera.distance;
  private clip = C.camera.distance; /** Cuánto se respeta el encuadre de grupo: baja con la cámara encajonada. */ private tight = 1;
  private manual = 0;
  private recentering = 0; private goal: number | null = null;
  /** Cuánto pesa el encuadre de combate (0…1). */
  fight = 0; private seek = 0; private shoulder = 0; private off: V3 = { x: 0, y: 0, z: 0 };
  /** Lo que ha subido de más porque detrás no cabía (radianes). */
  lift = 0; private blocked = false; /** Hay alguien volando por encima (0…1): entonces no se sube por la pared, se acerca. */ private high = 0; private loom = 0;
  /** Acorralado: cuánto se abre a un lado para ver la pelea de perfil (radianes; 0 = por detrás). */ private side = 0; private sideT = 0;
  /** El pecho del personaje. */ private who: V3 | null = null;
  private shakeT = 0;
  private shakeA = 0;
  private t = 0;

  snap(s: CameraSubject): void {
    this.yaw = s.yaw; this.pitch = C.camera.pitch; this.manual = 0; this.lift = this.high = 0; this.blocked = false; this.fight = this.seek = this.side = this.sideT = 0; this.off = { x: 0, y: 0, z: 0 };
    this.pivot = { x: s.pos.x, y: s.pos.y + C.camera.height, z: s.pos.z };
    this.who = { x: s.pos.x, y: s.pos.y + 1, z: s.pos.z };
    this.dist = this.clip = C.camera.distance * this.zoom;
    this.place(0, () => null);
  }
  /** Vuelve detrás del personaje, o mira hacia `yaw`. */
  recenter(yaw: number | null = null): void { this.recentering = 0.5; this.goal = yaw; this.manual = 0; }
  shake(a: number): void { this.shakeA = Math.max(this.shakeA * (this.shakeT > 0 ? 1 : 0), a); this.shakeT = 0.3; }

  update(dt: number, s: CameraSubject, look: { x: number; y: number }, zoom: number, cast: CastFn): void {
    const K = C.camera;
    this.t += dt;
    this.who = { x: s.pos.x, y: s.pos.y + 1, z: s.pos.z };
    if (zoom) this.zoom = clamp(this.zoom * (1 + zoom * 0.1), 0.55, 1.8);
    let dist = K.distance * this.zoom, pitch = K.pitch;
    let px = s.pos.x, py = s.pos.y + K.height, pz = s.pos.z;

    if (look.x || look.y) {
      this.yaw -= look.x * K.sensitivity;
      this.pitch += look.y * K.sensitivity * (K.invertY ? -1 : 1);
      this.manual = K.manualHold * (s.free ? 1.6 : 1); this.recentering = 0;
    }
    this.manual = Math.max(0, this.manual - dt);

    // Encuadre de combate: entra rápido y sale con calma.
    const foes = s.foes ?? [], fighting = !!s.combat || !!s.target; this.fight = damp(this.fight, fighting ? 1 : 0, fighting ? K.combatIn : K.combatOut, dt);
    this.seek = damp(this.seek, s.interest && !fighting ? 1 : 0, 2.5, dt);
    let ox = 0, oy = 0, oz = 0, spread = 0;
    if (fighting && foes.length) {
      // Centro del grupo, con más peso para los cercanos y para el enfocado.
      let w = 0; for (const f of foes) { const d = Math.hypot(f.x - s.pos.x, f.z - s.pos.z), k = (f === s.focus ? 1.6 : 1) * clamp(1.5 - d / 16, 0.1, 1.2); ox += (f.x - s.pos.x) * k; oz += (f.z - s.pos.z) * k; w += k; spread = Math.max(spread, Math.min(d, 15)); }
      ox /= w; oz /= w; const l = Math.hypot(ox, oz), m = Math.min(l * 0.32, 2.8) / (l || 1); ox *= m; oz *= m;
    }
    dist = lerp(dist, K.combatDistance * this.zoom + clamp((spread - 5) / 10, 0, 1) * K.combatSpread + clamp((s.size ?? 0) - 1, 0, 2) * 1.3, this.fight); pitch = lerp(pitch, K.combatPitch, this.fight);
    // Un gigante no cabe desde arriba: la cámara se aleja, baja y sube la mirada.
    { const T = clamp(((s.tall ?? 0) - 3) / 2.4, 0, 1) * this.fight; if (T > 0.01 && !s.aim) { dist += 4 * T; pitch = lerp(pitch, 0.13, T); oy = Math.max(oy, 1.7 * T); } }
    // A quien vuela alto (la bruja, la gran polilla) se le mira desde más abajo, para que no se salga por arriba.
    let high = 0; for (const f of s.aim ? [] : foes) { const d = Math.hypot(f.x - s.pos.x, f.z - s.pos.z), dy = f.y - py, k = d < 26 ? clamp((dy - 2) / 2, 0, 1) : 0; if (k > high) { high = k; oy = k * clamp(dy * 0.22, 0, 1.6); pitch = lerp(pitch, clamp(0.16 - (Math.atan2(dy, Math.max(d, 2)) - 0.3) * 0.35, -0.14, 0.2), k); } } this.high = damp(this.high, high, 4, dt);
    if (s.interest && this.seek > 0.01) {
      // La anilla entra por arriba: la cámara baja, mira hacia ella y se aleja un poco.
      const dx = s.interest.x - s.pos.x, dy = s.interest.y - py, dz = s.interest.z - s.pos.z, d = Math.hypot(dx, dz), el = Math.atan2(dy, Math.max(d, 2)), m = Math.min(d * 0.2, 2.6) / (d || 1); ox += dx * m; oz += dz * m; oy = clamp(dy * 0.3, -1, 3.4);
      pitch = lerp(pitch, clamp(K.pitch - el * 0.42, -0.2, 0.42), this.seek); dist += 1.8 * this.seek;
    }

    this.flank(dt, s, fighting && !s.aim && !s.rail && this.manual <= 0 ? s.target ?? s.focus ?? null : null, cast);
    if (s.rail) { dist += 1.6; pitch = 0.34; }
    this.shoulder = damp(this.shoulder, s.aim ? 1 : 0, s.aim ? 9 : 6, dt); if (s.aim) { this.manual = Math.max(this.manual, 0.3); this.fight = damp(this.fight, 0, 6, dt); ox = oy = oz = 0; }
    if (s.target) {
      // Enemigo fijado: los dos en plano, con el jugador un poco a un lado.
      const dx = s.target.x - s.pos.x, dz = s.target.z - s.pos.z, d = Math.hypot(dx, dz);
      // De cerca, más de lado y desde más arriba: el personaje no tapa al enemigo.
      const near = clamp(1 - (d - 1.5) / 5, 0, 1);
      if (this.manual <= 0 && d > 0.8) this.yaw = dampAngle(this.yaw, yawOf(dx, dz) + (this.side || 0.2 + near * 0.4), K.lockFollow, dt);
      const k = Math.min(0.35, 3.5 / Math.max(d, 1)) * this.tight;
      px += dx * k; pz += dz * k; py += clamp(s.target.y - py, -2, 4) * 0.35;
      dist += Math.min(d, 18) * 0.12;
      pitch += near * 0.08; ox *= 0.4; oz *= 0.4;
    } else if (s.rail && this.manual <= 0) this.yaw = dampAngle(this.yaw, s.yaw, 3.2, dt);
    else if (this.recentering > 0) {
      this.recentering -= dt;
      this.yaw = dampAngle(this.yaw, this.goal ?? s.yaw, K.recenter, dt);
    } else if (this.manual <= 0 && s.combat && s.focus) {
      // Enfoque automático: solo gira si el enemigo se acerca al borde de la imagen.
      const d = wrap(yawOf(s.focus.x - s.pos.x, s.focus.z - s.pos.z) - this.yaw), a = Math.abs(d), free = s.free ? 0.95 : 0.5;
      if (this.side) this.yaw = dampAngle(this.yaw, yawOf(s.focus.x - s.pos.x, s.focus.z - s.pos.z) + this.side, K.combatFollow * 1.4, dt);
      else if (a > free) this.yaw += Math.sign(d) * (a - free) * (1 - Math.exp(-K.combatFollow * (s.free ? 0.55 : 1) * dt));
    } else if (this.manual <= 0 && s.interest && !fighting) {
      const d = wrap(yawOf(s.interest.x - s.pos.x, s.interest.z - s.pos.z) - this.yaw), a = Math.abs(d); if (a > 0.12) this.yaw += Math.sign(d) * (a - 0.12) * (1 - Math.exp(-K.hookFollow * (s.free ? 0.5 : 1) * dt));
    } else if (this.manual <= 0) {
      // Sigue el rumbo: gira más al ir de lado y nada al venir hacia la cámara.
      const sp = Math.hypot(s.vel.x, s.vel.z);
      if (sp > 1) {
        const d = wrap(yawOf(s.vel.x, s.vel.z) - this.yaw), a = Math.abs(d);
        const side = a < 2.5 ? Math.sin(Math.min(a, Math.PI / 2)) : 0;
        this.yaw += Math.sign(d) * side * K.follow * (s.free ? 0.3 : 1) * Math.min(1, sp / C.player.runSpeed) * dt * (s.busy ? 0.3 : 1);
      }
    }
    // Ante un coloso, la cámara baja casi al suelo y mira hacia arriba: su cabeza queda por debajo de la barra de vida.
    this.loom = damp(this.loom, s.giant && !s.aim ? 1 : 0, s.giant ? 4 : 1.5, dt); if (s.giant && !s.aim && this.loom > 0.01) {
      const G = s.giant, dx = G.x - s.pos.x, dz = G.z - s.pos.z, d = Math.hypot(dx, dz), far = 9.6 * this.zoom, e = Math.atan2(G.y + G.h - (s.pos.y + 1.4), far + d); dist = lerp(dist, far, this.loom); pitch = lerp(pitch, G.up ? 0.2 : clamp(0.29 - e, -0.15, 0.2), this.loom); oy = lerp(oy, 0.35, this.loom); ox = ox * 0.4 - Math.cos(this.yaw) * 1.5 * G.wide * this.loom; oz = oz * 0.4 + Math.sin(this.yaw) * 1.5 * G.wide * this.loom;
      if (this.manual <= 0 && d > 1) { const w = wrap(yawOf(dx, dz) + 0.2 * G.wide - this.yaw), a = Math.abs(w), free = s.free ? 0.5 : 0.14; if (a > free) this.yaw += Math.sign(w) * (a - free) * (1 - Math.exp(-3 * dt)); }
    }
    if (!s.grounded && s.vel.y < -14) pitch += clamp((-s.vel.y - 14) / 26, 0, 1) * 0.5;
    // Con el ratón, la inclinación que elijas dura; en combate la cámara vuelve a subir.
    if (this.manual <= 0) this.pitch = damp(this.pitch, pitch, s.free && !fighting && !s.interest ? 0.5 : 2.5, dt);
    for (const [k, v] of [['x', ox], ['y', oy], ['z', oz]] as const) this.off[k] = damp(this.off[k], v, 3, dt);
    // Con poco sitio detrás, el encuadre de grupo cede: lo primero es no perder al personaje.
    { const t = clamp((this.clip - 1.6) / 3.6, 0, 1); this.tight = damp(this.tight, t, t < this.tight ? 9 : 2, dt); } const w = this.tight; px += this.off.x * w; py += this.off.y * w; pz += this.off.z * w;
    this.pitch = clamp(this.pitch, -0.45, 1.35);
    this.yaw = wrap(this.yaw);

    // El pivote sigue rápido en el plano y con calma en vertical: los saltos
    // no hacen botar la imagen, pero nunca pierde de vista al personaje.
    this.pivot.x = damp(this.pivot.x, px, 16, dt);
    this.pivot.z = damp(this.pivot.z, pz, 16, dt);
    const gap = Math.abs(py - this.pivot.y);
    this.pivot.y = damp(this.pivot.y, py, (s.grounded ? 9 : 3.5) + clamp(gap - 1.5, 0, 4) * 5, dt);
    if (this.shoulder > 0.01) dist = lerp(dist, 3.5, this.shoulder);
    this.dist = damp(this.dist, dist, s.aim ? 9 : 5, dt);
    this.place(dt, cast);
  }

  /** Con una pared detrás y el enemigo delante, subir no basta: el enemigo taparía al personaje. Se va al lado con más sitio. */
  private flank(dt: number, s: CameraSubject, foe: V3 | null, cast: CastFn): void {
    this.sideT -= dt; if (!foe) { if (this.sideT <= 0) this.side = 0; return; } if (this.sideT > 0) return; this.sideT = 0.2;
    const at = yawOf(foe.x - s.pos.x, foe.z - s.pos.z), keep = this.yaw, full = this.dist, p = { x: s.pos.x, y: s.pos.y + C.camera.height, z: s.pos.z }, free = (o: number): number => { this.yaw = at + o; return this.room(p, Math.min(this.pitch, 0.5), cast, 3); };
    const back = free(0.2); let best = 0, score = back + (this.side ? 0 : 1.5); if (back < full * (this.side ? 0.85 : 0.62)) for (const o of [0.7, 1.1, 1.5]) for (const d of [o, -o]) { const v = free(d) - (o - 0.7) * 1.4 + (Math.abs(d - this.side) < 0.5 ? 1.6 : 0); if (v > score) { score = v; best = d; } }
    this.yaw = keep; if (best && !this.side) this.sideT = 0.9; this.side = best;
  }
  /** Metros libres hacia atrás con esta inclinación. Cinco rayos (centro y esquinas) para que la imagen no atraviese esquinas. */
  private room(p: V3, pitch: number, cast: CastFn, rays = 5): number {
    const cp = Math.cos(pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(this.yaw) * cp, rx = Math.cos(this.yaw) * 0.28, rz = -Math.sin(this.yaw) * 0.28; let free = this.dist;
    for (const [a, b] of RAYS.slice(0, rays)) { const h = cast({ x: p.x, y: p.y, z: p.z }, dx * this.dist + rx * a, dy * this.dist + b, dz * this.dist + rz * a, this.dist); if (h) free = Math.min(free, Math.max(0.6, h.dist - 0.25)); }
    return free;
  }
  /** Con una pared a la espalda no se pega al personaje: sube por ella y mira desde arriba. */
  private climb(dt: number, p: V3, cast: CastFn): void {
    const base = this.room(p, this.pitch, cast, 3), full = this.dist; this.blocked = this.shoulder < 0.3 && base < full * (this.blocked ? 0.78 : 0.6); let goal = 0;
    if (this.blocked) { let best = base; for (const e of [0.2, 0.4, 0.6, 0.78]) { const q = this.pitch + e; if (q > 1.2) break; const v = Math.min(this.room(p, q, cast, 3), full * 0.85) - e * 1.5; if (v > best + 0.25) { best = v; goal = e; } } } goal *= 1 - this.high;
    this.lift = damp(this.lift, goal, goal > this.lift ? 6 : 2.2, dt);
  }

  /** Último seguro: con la cámara encima (paredes, techos bajos, saltos), la mirada gira lo justo para no perder al personaje. */
  private leash(q: V3): void {
    const fx = this.look.x - this.pos.x, fy = this.look.y - this.pos.y, fz = this.look.z - this.pos.z, gx = q.x - this.pos.x, gy = q.y - this.pos.y, gz = q.z - this.pos.z, fh = Math.hypot(fx, fz), gh = Math.hypot(gx, gz), len = Math.hypot(fh, fy) || 1;
    if (gh < 0.05 && Math.abs(gy) < 0.05) return; const e0 = Math.atan2(fy, fh), y0 = Math.atan2(fx, fz), de = Math.atan2(gy, gh) - e0, dy = gh > 0.3 ? wrap(Math.atan2(gx, gz) - y0) : 0, e = clamp(e0 + (de - clamp(de, -0.36, 0.36)), -1.5, 1.5), y = y0 + (dy - clamp(dy, -0.5, 0.5));
    if (e !== e0 || y !== y0) this.look = { x: this.pos.x + Math.sin(y) * Math.cos(e) * len, y: this.pos.y + Math.sin(e) * len, z: this.pos.z + Math.cos(y) * Math.cos(e) * len };
  }

  private place(dt: number, cast: CastFn): void {
    const k = this.shoulder * 0.85, p = { x: this.pivot.x - Math.cos(this.yaw) * k, y: this.pivot.y + this.shoulder * 0.25, z: this.pivot.z + Math.sin(this.yaw) * k };
    if (dt > 0) this.climb(dt, p, cast); const pitch = this.pitch + this.lift, cp = Math.cos(pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(this.yaw) * cp;
    const free = this.room(p, pitch, cast);
    // Se acerca al instante y se aleja despacio.
    this.clip = free < this.clip ? free : lerp(this.clip, free, 1 - Math.exp(-3.5 * dt));
    const d = this.clip;
    this.pos = { x: p.x + dx * d, y: p.y + dy * d, z: p.z + dz * d };
    // Subida a una pared mira un poco más allá del personaje: si no, solo se vería suelo.
    // El personaje nunca baja de 21° por debajo del centro: de cerca, el encuadre de combate cede.
    const s0 = Math.sin(this.yaw), c0 = Math.cos(this.yaw), ahead = (this.off.x * s0 + this.off.z * c0) * this.tight, v = dy * d, h = d * cp, low = Math.atan2(v, h - ahead) - 0.37, most = low > 0.04 ? v / Math.tan(low) - h : 99;
    const far = Math.max(-Math.max(0, ahead) - 0.5, Math.min(this.lift * 4.6, most)); this.look = { x: p.x + s0 * far, y: p.y, z: p.z + c0 * far };
    if (this.who && this.shoulder < 0.3) this.leash(this.who);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeA * C.camera.shake * Math.max(0, this.shakeT / 0.3);
      const s = Math.sin(this.t * 71) * a, c = Math.cos(this.t * 83) * a;
      this.pos.x += s; this.pos.y += c; this.look.x += s; this.look.y += c;
    }
  }
  /** Distancia real de la cámara al personaje (para volverlo transparente si está encima). */
  get closeness(): number { return dist3(this.pos, this.pivot); }
}
