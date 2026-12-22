// Cámara automática en tercera persona. Con las dos manos en el teclado nadie
// la mueve, así que ella decide: sigue por detrás, encuadra al enemigo fijado,
// esquiva paredes y mira hacia abajo en las caídas. El ratón, el stick derecho
// y las teclas de cámara mandan cuando se usan. No depende del render.
import { CONFIG as C } from '../data/config.ts';
import { clamp, damp, dampAngle, dist3, lerp, wrap, yawOf, type V3 } from './math.ts';

export interface CameraSubject {
  pos: V3; vel: V3; yaw: number; grounded: boolean;
  /** Centro del enemigo fijado. */
  target: V3 | null;
  busy: boolean;
}
export type CastFn = (from: V3, dx: number, dy: number, dz: number, max: number) => { dist: number } | null;

export class FollowCamera {
  yaw = 0;
  pitch = C.camera.pitch;
  pos: V3 = { x: 0, y: 0, z: 0 };
  look: V3 = { x: 0, y: 0, z: 0 };
  private pivot: V3 = { x: 0, y: 0, z: 0 };
  private zoom = 1;
  private dist = C.camera.distance;
  private clip = C.camera.distance;
  private manual = 0;
  private recentering = 0;
  private shakeT = 0;
  private shakeA = 0;
  private t = 0;

  snap(s: CameraSubject): void {
    this.yaw = s.yaw; this.pitch = C.camera.pitch; this.manual = 0;
    this.pivot = { x: s.pos.x, y: s.pos.y + C.camera.height, z: s.pos.z };
    this.dist = this.clip = C.camera.distance * this.zoom;
    this.place(0, () => null);
  }
  recenter(): void { this.recentering = 0.5; this.manual = 0; }
  shake(a: number): void { this.shakeA = Math.max(this.shakeA * (this.shakeT > 0 ? 1 : 0), a); this.shakeT = 0.3; }

  update(dt: number, s: CameraSubject, look: { x: number; y: number }, zoom: number, cast: CastFn): void {
    const K = C.camera;
    this.t += dt;
    if (zoom) this.zoom = clamp(this.zoom * (1 + zoom * 0.1), 0.55, 1.8);
    let dist = K.distance * this.zoom, pitch = K.pitch;
    let px = s.pos.x, py = s.pos.y + K.height, pz = s.pos.z;

    if (look.x || look.y) {
      this.yaw -= look.x * K.sensitivity;
      this.pitch += look.y * K.sensitivity * (K.invertY ? -1 : 1);
      this.manual = K.manualHold; this.recentering = 0;
    }
    this.manual = Math.max(0, this.manual - dt);

    if (s.target) {
      // Enemigo fijado: los dos en plano, con el jugador un poco a un lado.
      const dx = s.target.x - s.pos.x, dz = s.target.z - s.pos.z, d = Math.hypot(dx, dz);
      // De cerca, más de lado y desde más arriba: el personaje no tapa al enemigo.
      const near = clamp(1 - (d - 1.5) / 5, 0, 1);
      if (this.manual <= 0 && d > 0.8) this.yaw = dampAngle(this.yaw, yawOf(dx, dz) + 0.2 + near * 0.4, K.lockFollow, dt);
      const k = Math.min(0.35, 3.5 / Math.max(d, 1));
      px += dx * k; pz += dz * k; py += clamp(s.target.y - py, -2, 4) * 0.35;
      dist += Math.min(d, 18) * 0.28;
      pitch = K.pitch + 0.04 + near * 0.16;
    } else if (this.recentering > 0) {
      this.recentering -= dt;
      this.yaw = dampAngle(this.yaw, s.yaw, K.recenter, dt);
    } else if (this.manual <= 0) {
      // Sigue el rumbo: gira más al ir de lado y nada al venir hacia la cámara.
      const sp = Math.hypot(s.vel.x, s.vel.z);
      if (sp > 1) {
        const d = wrap(yawOf(s.vel.x, s.vel.z) - this.yaw), a = Math.abs(d);
        const side = a < 2.5 ? Math.sin(Math.min(a, Math.PI / 2)) : 0;
        this.yaw += Math.sign(d) * side * K.follow * Math.min(1, sp / C.player.runSpeed) * dt * (s.busy ? 0.3 : 1);
      }
    }
    if (!s.grounded && s.vel.y < -14) pitch += clamp((-s.vel.y - 14) / 26, 0, 1) * 0.5;
    if (this.manual <= 0) this.pitch = damp(this.pitch, pitch, 2.5, dt);
    this.pitch = clamp(this.pitch, -0.45, 1.35);
    this.yaw = wrap(this.yaw);

    // El pivote sigue rápido en el plano y con calma en vertical: los saltos
    // no hacen botar la imagen, pero nunca pierde de vista al personaje.
    this.pivot.x = damp(this.pivot.x, px, 16, dt);
    this.pivot.z = damp(this.pivot.z, pz, 16, dt);
    const gap = Math.abs(py - this.pivot.y);
    this.pivot.y = damp(this.pivot.y, py, (s.grounded ? 9 : 3.5) + clamp(gap - 1.5, 0, 4) * 5, dt);
    this.dist = damp(this.dist, dist, 5, dt);
    this.place(dt, cast);
  }

  private place(dt: number, cast: CastFn): void {
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp;
    const p = this.pivot;
    // Cinco rayos (centro y esquinas) para que la imagen no atraviese esquinas.
    let free = this.dist;
    const rx = Math.cos(this.yaw) * 0.28, rz = -Math.sin(this.yaw) * 0.28;
    for (const [a, b] of [[0, 0], [1, 0.2], [-1, 0.2], [0, 0.28], [0, -0.28]]) {
      const h = cast({ x: p.x, y: p.y, z: p.z }, dx * this.dist + rx * a, dy * this.dist + b, dz * this.dist + rz * a, this.dist);
      if (h) free = Math.min(free, Math.max(0.6, h.dist - 0.25));
    }
    // Se acerca al instante y se aleja despacio.
    this.clip = free < this.clip ? free : lerp(this.clip, free, 1 - Math.exp(-3.5 * dt));
    const d = this.clip;
    this.pos = { x: p.x + dx * d, y: p.y + dy * d, z: p.z + dz * d };
    this.look = { ...p };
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
