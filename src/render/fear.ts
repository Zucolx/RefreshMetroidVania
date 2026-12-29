// Los bordes negros del duelo con el Títere Gigante: se cierran al bajar, laten en
// rojo sin cabeza y dejan solo un túnel cuando te arrastra. Es un único rectángulo
// dibujado con la escena: como capa de la página frenaba los equipos modestos.
import * as THREE from 'three';
import { damp } from '../core/math.ts';
import type { Cat } from '../sim/enemies/lair.ts';
import type { Puppet } from '../sim/enemies/theater.ts';
import type { Game } from '../sim/game.ts';

const P = new THREE.Vector3();
export class FearView {
  private m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private k = 0; private red = 0; private pipe = 0;
  constructor(scene: THREE.Scene) {
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 }, red: { value: 0 }, pipe: { value: 0 }, c: { value: new THREE.Vector2() }, ratio: { value: 1.7 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'varying vec2 p; uniform float k, red, pipe, ratio; uniform vec2 c; void main(){ float e = length(p * vec2(0.72, 0.78)); float a = smoothstep(0.42, 1.12, e) * 0.86 * k; vec3 col = vec3(0.02, 0.0, 0.012); float r = smoothstep(0.5, 1.15, e) * 0.5 * red; col = mix(col, vec3(0.42, 0.0, 0.03), r); a = max(a, r); float d = length((p - c) * vec2(ratio, 1.0)); float t = smoothstep(0.38, 1.35, d) * 0.93 * pipe; a = 1.0 - (1.0 - a) * (1.0 - t); gl_FragColor = vec4(col, a); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 9999; this.m.visible = false; scene.add(this.m);
  }
  update(dt: number, t: number, g: Game, cam: THREE.PerspectiveCamera): void {
    const e = g.enemies.find((q) => q.type === 'titere') as Puppet | undefined, p = g.player, busy = !!g.story?.busy, held = !p.dead && !!e && p.captured?.by === e; const cat = g.enemies.find((q) => q.type === 'gato' && !!q.spawn.arena && !q.dead) as Cat | undefined; this.k = damp(this.k, busy ? 0 : e ? e.gloom : cat ? 0.25 + cat.dark * 0.75 : 0, 4, dt); this.red = damp(this.red, e && e.headless && e.state !== 'ending' && !busy ? 1 : held ? 0.8 : 0, 4, dt); this.pipe = damp(this.pipe, held ? 1 : 0, 7, dt); this.m.visible = this.k > 0.02 || this.pipe > 0.02; if (!this.m.visible) return;
    const u = this.m.material.uniforms; u.k.value = this.k; u.red.value = this.red * (0.7 + 0.3 * Math.sin(t * (held ? 9 : 4))); u.pipe.value = this.pipe; u.ratio.value = cam.aspect; P.set(p.pos.x, p.pos.y + 1, p.pos.z).project(cam); (u.c.value as THREE.Vector2).set(P.x, P.y);
  }
}
