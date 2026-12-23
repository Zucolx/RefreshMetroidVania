// Física: Rapier para el escenario y un controlador de cápsulas para personajes.
import RAPIER from '@dimforge/rapier3d-compat';
import type { V3 } from '../core/math.ts';

let ready: Promise<void> | null = null;
export const initPhysics = () => (ready ??= RAPIER.init());

// Grupos (pertenece << 16 | choca con). Los personajes solo chocan con el escenario.
// Los troncos y objetos finos llevan grupo propio: la cámara los ignora.
const STATIC = (0x0001 << 16) | 0xffff;
const THIN = (0x0004 << 16) | 0xffff;
const ACTOR = (0x0002 << 16) | 0x0005;
const QUERY = (0xffff << 16) | 0x0005;
const CAMERA = (0xffff << 16) | 0x0001;

export interface MoveResult { x: number; y: number; z: number; grounded: boolean; ceiling: boolean; wall: { x: number; z: number } | null }
export interface Hit { dist: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }

export class Capsule {
  collider: RAPIER.Collider;
  half: number;
  constructor(ph: Physics, public_: { radius: number; height: number }) {
    this.half = public_.height / 2;
    this.collider = ph.world.createCollider(
      RAPIER.ColliderDesc.capsule(Math.max(0.01, this.half - public_.radius), public_.radius).setCollisionGroups(ACTOR));
  }
}

export class Physics {
  world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  private ctrl = this.world.createCharacterController(0.03);
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

  constructor() {
    this.ctrl.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.ctrl.setMinSlopeSlideAngle((52 * Math.PI) / 180);
    this.ctrl.enableAutostep(0.45, 0.2, false);
  }

  /** heights[ix][iz] sobre una rejilla de n × n celdas que ocupa size × size metros. */
  heightfield(n: number, size: number, h: (ix: number, iz: number) => number, cx = 0, cz = 0): void {
    const a = new Float32Array((n + 1) ** 2);
    for (let ix = 0; ix <= n; ix++) for (let iz = 0; iz <= n; iz++) a[ix * (n + 1) + iz] = h(ix, iz);
    this.world.createCollider(RAPIER.ColliderDesc.heightfield(n, n, a, { x: size, y: 1, z: size }).setTranslation(cx, 0, cz).setCollisionGroups(STATIC));
  }
  box(c: V3, w: number, h: number, d: number, yaw = 0, pitch = 0, roll = 0): void {
    // Giro: ladeo (eje z), inclinación (eje x) y rumbo (eje y), en ese orden.
    const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2), sp = Math.sin(pitch / 2), cp = Math.cos(pitch / 2), sr = Math.sin(roll / 2), cr = Math.cos(roll / 2);
    const x = cy * sp, y = sy * cp, z = -sy * sp, w2 = cy * cp;
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(c.x, c.y, c.z)
      .setRotation({ x: x * cr + y * sr, y: y * cr - x * sr, z: z * cr + w2 * sr, w: w2 * cr - z * sr }).setCollisionGroups(STATIC));
  }
  cylinder(c: V3, r: number, h: number, thin = false): void {
    this.world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(c.x, c.y, c.z).setCollisionGroups(thin ? THIN : STATIC));
  }
  /** Tapón que se puede quitar (barreras, jaulas). */
  gate(c: V3, w: number, h: number, d: number, yaw = 0, round = false): () => void {
    const col = this.world.createCollider((round ? RAPIER.ColliderDesc.cylinder(h / 2, w / 2) : RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)).setTranslation(c.x, c.y, c.z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(STATIC));
    return () => { this.world.removeCollider(col, false); this.commit(); };
  }
  /** Deja listo el escenario para las consultas. */
  commit(): void { this.world.step(); }
  remove(c: Capsule): void { this.world.removeCollider(c.collider, false); }

  /** Mueve una cápsula (pos = pies) deslizando por el escenario. `snap`: pegarse al suelo al bajar. */
  move(c: Capsule, pos: V3, dx: number, dy: number, dz: number, snap: boolean): MoveResult {
    c.collider.setTranslation({ x: pos.x, y: pos.y + c.half, z: pos.z });
    if (snap) this.ctrl.enableSnapToGround(0.4); else this.ctrl.disableSnapToGround();
    this.ctrl.computeColliderMovement(c.collider, { x: dx, y: dy, z: dz }, undefined, QUERY);
    const m = this.ctrl.computedMovement();
    let wall: MoveResult['wall'] = null, ceiling = false;
    for (let i = 0; i < this.ctrl.numComputedCollisions(); i++) {
      const n = this.ctrl.computedCollision(i)?.normal1;
      if (!n) continue;
      if (n.y < -0.5) ceiling = true;
      else if (Math.abs(n.y) < 0.5) { const l = Math.hypot(n.x, n.z) || 1; wall = { x: n.x / l, z: n.z / l }; }
    }
    return { x: m.x, y: m.y, z: m.z, grounded: this.ctrl.computedGrounded(), ceiling: ceiling && dy > 0, wall };
  }

  cast(from: V3, dx: number, dy: number, dz: number, max: number, camera = false): Hit | null {
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-6) return null;
    this.ray.origin = from; this.ray.dir = { x: dx / l, y: dy / l, z: dz / l };
    const h = this.world.castRayAndGetNormal(this.ray, max, true, undefined, camera ? CAMERA : QUERY);
    if (!h) return null;
    const t = h.timeOfImpact, d = this.ray.dir;
    return { dist: t, x: from.x + d.x * t, y: from.y + d.y * t, z: from.z + d.z * t, nx: h.normal.x, ny: h.normal.y, nz: h.normal.z };
  }
  /** Suelo bajo un punto, o null. */
  ground(x: number, y: number, z: number, max = 60): Hit | null { return this.cast({ x, y, z }, 0, -1, 0, max); }
  sees(a: V3, b: V3): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    return l < 0.2 || !this.cast(a, dx, dy, dz, l - 0.1);
  }
}
