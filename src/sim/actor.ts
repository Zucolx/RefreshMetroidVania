import type { V3 } from '../core/math.ts';
import { Capsule, type Physics } from './physics.ts';

/** Cuerpo con cápsula: jugador y enemigos. `pos` es el punto entre los pies. */
export class Actor {
  pos: V3;
  vel: V3 = { x: 0, y: 0, z: 0 };
  yaw = 0;
  radius: number;
  height: number;
  onGround = false;
  wall: { x: number; z: number } | null = null;
  dead = false;
  capsule: Capsule;

  constructor(ph: Physics, pos: V3, radius: number, height: number) {
    this.pos = { ...pos }; this.radius = radius; this.height = height;
    this.capsule = new Capsule(ph, this);
  }
  get center(): V3 { return { x: this.pos.x, y: this.pos.y + this.height / 2, z: this.pos.z }; }
  get speed(): number { return Math.hypot(this.vel.x, this.vel.z); }

  /** Aplica la velocidad contra el escenario. Devuelve la velocidad de caída al aterrizar (0 si no). */
  integrate(dt: number, ph: Physics): number {
    const was = this.onGround, fall = -this.vel.y;
    const m = ph.move(this.capsule, this.pos, this.vel.x * dt, this.vel.y * dt, this.vel.z * dt, was && this.vel.y <= 0);
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z;
    this.onGround = m.grounded && this.vel.y <= 0;
    this.wall = m.wall;
    if (m.ceiling) this.vel.y = Math.min(this.vel.y, 0);
    if (this.onGround) { this.vel.y = 0; return was ? 0 : fall; }
    return 0;
  }

  /** ¿Toca una esfera? (distancia al eje de la cápsula) */
  touchesSphere(c: V3, r: number): boolean {
    const y = Math.max(this.pos.y + this.radius, Math.min(this.pos.y + this.height - this.radius, c.y));
    return Math.hypot(c.x - this.pos.x, c.y - y, c.z - this.pos.z) < r + this.radius;
  }
}
