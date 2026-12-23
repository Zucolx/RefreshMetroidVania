// Aura del enemigo apuntado: un filo nítido y un resplandor vivo alrededor de su
// silueta, del color que más contrasta con el lugar.
import * as THREE from 'three';

const time = { value: 0 }, color = { value: new THREE.Color('#ff2f78') }, power = { value: 0 };
/** `w`: grosor. `soft`: resplandor que se deshace hacia fuera; si no, filo. */
function material(w: number, soft: boolean): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide, transparent: true, depthWrite: false, fog: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: time, uC: color, uP: power, uW: { value: w } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uW, uP; varying vec3 aN, aV; varying float aY;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n float od = clamp(length((modelViewMatrix * vec4(position, 1.0)).xyz) / 8.0, 0.3, 3.4); aY = position.y;
        transformed += normalize(normal) * (uW * od * (0.35 + 0.65 * uP) * ${soft ? '(1.0 + 0.32 * sin(position.y * 11.0 - uT * 7.0 + position.x * 9.0))' : '1.0'});`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n aV = -mvPosition.xyz; vec3 an = normalize(normal);\n #ifdef USE_SKINNING\n an = (mat3(skinMatrix) * an);\n #endif\n aN = normalMatrix * an;\n // Detrás del cuerpo entero: solo asoma la silueta, no invade otras piezas.\n vec4 back = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.95, 0.0)); gl_Position.z = back.z / back.w * gl_Position.w;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT, uP; uniform vec3 uC; varying vec3 aN, aV; varying float aY;')
      .replace('#include <opaque_fragment>', soft ? 'float fz = abs(dot(normalize(aN), normalize(aV))); outgoingLight = mix(uC, vec3(1.0), 0.12 + 0.1 * sin(aY * 8.0 - uT * 6.0)); diffuseColor.a = smoothstep(0.02, 0.62, fz) * (0.62 + 0.14 * sin(uT * 5.0)) * uP;\n#include <opaque_fragment>'
        : 'outgoingLight = mix(uC, vec3(1.0), 0.55); diffuseColor.a = 0.95 * uP;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'aura' + (soft ? 's' : 'f'); return m;
}
const RIM = material(0.046, false), GLOW = material(0.15, true); RIM.name = GLOW.name = 'aura';

/** Capas de aura de un modelo: copian la malla que dibuja su contorno. */
function shells(model: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [], lines: THREE.Mesh[] = []; model.traverse((o) => { if (o.userData.line) lines.push(o as THREE.Mesh); });
  for (const l of lines) for (const m of [GLOW, RIM]) {
    const s = l as THREE.SkinnedMesh; let a: THREE.Mesh; if (s.isSkinnedMesh) { const k = new THREE.SkinnedMesh(s.geometry, m); l.parent!.add(k); k.bind(s.skeleton, s.bindMatrix); a = k; } else { a = new THREE.Mesh(l.geometry, m); l.parent!.add(a); }
    a.position.copy(l.position); a.quaternion.copy(l.quaternion); a.scale.copy(l.scale); a.frustumCulled = false; a.renderOrder = m === GLOW ? 4 : 5; a.raycast = () => {}; a.visible = false; a.userData.aura = true; out.push(a);
  }
  return out;
}

export class Aura {
  private made = new WeakMap<THREE.Object3D, THREE.Mesh[]>(); private on: THREE.Object3D | null = null; private k = 0;
  readonly tone = new THREE.Color('#ff2f78');
  /** `model`: el modelo apuntado (o null). `locked`: fijado a mano, más intenso. */
  update(dt: number, t: number, model: THREE.Object3D | null, locked: boolean, want: THREE.Color): void {
    if (model !== this.on) { this.show(false); this.on = model; this.k = 0; if (model && !this.made.has(model)) this.made.set(model, shells(model)); this.show(true); }
    this.k += ((model ? (locked ? 1 : 0.8) : 0) - this.k) * Math.min(1, dt * 10); this.tone.lerp(want, Math.min(1, dt * 3)); time.value = t; power.value = this.k * (locked ? 1 + Math.sin(t * 6) * 0.08 : 1); color.value.copy(this.tone);
  }
  private show(v: boolean): void { if (this.on) for (const m of this.made.get(this.on) ?? []) m.visible = v; }
  /** Prepara los sombreadores durante la carga (y luego los esconde). */
  warm(model: THREE.Object3D): void { const s = shells(model); this.made.set(model, s); for (const m of s) m.visible = true; }
  cool(model: THREE.Object3D): void { for (const m of this.made.get(model) ?? []) m.visible = false; }
}
