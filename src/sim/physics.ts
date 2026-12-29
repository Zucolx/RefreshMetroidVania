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

/** Lo más empinado que se pisa: unos 54°. */
const TREAD = 0.585, FEET = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;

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
  gate(c: V3, w: number, h: number, d: number, yaw = 0, round = false, /** La cámara la atraviesa. */ clear = false): () => void {
    const col = this.world.createCollider((round ? RAPIER.ColliderDesc.cylinder(h / 2, w / 2) : RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)).setTranslation(c.x, c.y, c.z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(clear ? THIN : STATIC));
    return () => { this.world.removeCollider(col, false); this.commit(); };
  }
  /** Pieza móvil: devuelve cómo recolocarla. `y` es la cara que se pisa. Hace falta `commit` después. */
  mover(d: { w: number; h: number; d: number; pitch?: number; round?: boolean }): (p: V3, yaw: number) => void {
    const c = this.world.createCollider((d.round ? RAPIER.ColliderDesc.cylinder(d.h / 2, d.w / 2) : RAPIER.ColliderDesc.cuboid(d.w / 2, d.h / 2, d.d / 2)).setCollisionGroups(STATIC)), sp = Math.sin((d.pitch ?? 0) / 2), cp = Math.cos((d.pitch ?? 0) / 2);
    return (p, yaw) => { const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2); c.setTranslation({ x: p.x, y: p.y - d.h / 2, z: p.z }); c.setRotation({ x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp }); };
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
  /** Suelo justo debajo. Un rayo a plomo que caiga exacto en la junta de dos casillas del terreno se cuela: por eso va corrido un milímetro. */
  ground(x: number, y: number, z: number, max = 60): Hit | null { return this.cast({ x: x + 0.0013, y, z: z + 0.0017 }, 0, -1, 0, max); }
  /**
   * ¿Está apoyado en una cuesta que no se puede pisar? El controlador da por buenas las aristas del
   * terreno aunque la pared sea casi vertical. Devuelve hacia dónde resbala, o null si hay suelo de verdad.
   */
  steep(p: V3, r: number): { x: number; z: number } | null {
    let n: Hit | null = null; for (const [a, b] of FEET) { const h = this.ground(p.x + a * r * 0.85, p.y + 0.5, p.z + b * r * 0.85, 1); if (!h) continue; if (h.ny >= TREAD && h.y > p.y - 0.45) return null; if (h.ny > 0.02 && h.ny < TREAD) n ??= h; }
    // Nada debajo: cuelga de la pared por un costado. La normal sale del punto más cercano.
    if (!n) { let best = 1.1; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, h = this.cast({ x: p.x, y: p.y + 0.35, z: p.z }, Math.sin(a), 0, Math.cos(a), best); if (h && h.ny < TREAD && Math.hypot(h.nx, h.nz) > 0.1) { best = h.dist; n = h; } } }
    if (!n) return null; const l = Math.hypot(n.nx, n.nz) || 1, d = { x: n.nx / l, z: n.nz / l }, low = this.ground(p.x + d.x * 0.65, p.y + 0.5, p.z + d.z * 0.65, 1.2);
    return low && low.y > p.y - 0.35 ? null : d; // en una grieta o al pie de la pared sí se sostiene
  }
  sees(a: V3, b: V3): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    return l < 0.2 || !this.cast({ x: a.x + 0.0013, y: a.y, z: a.z + 0.0017 }, dx + 0.0007, dy, dz + 0.0011, l - 0.1); // corrido un pelo, como en ground()
  }
}
