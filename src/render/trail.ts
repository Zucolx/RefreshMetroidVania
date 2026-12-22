import * as THREE from 'three';

/** Estela de la espada: cinta entre la guarda y la punta que se apaga en décimas. */
export class Trail {
  private n = 26; private life = 0.13;
  private pts: { a: THREE.Vector3; b: THREE.Vector3; t: number; on: boolean }[] = [];
  private pos: THREE.BufferAttribute; private alpha: THREE.BufferAttribute;
  private mesh: THREE.Mesh; private mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < this.n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    g.setAttribute('position', (this.pos = new THREE.BufferAttribute(new Float32Array(this.n * 6), 3)));
    g.setAttribute('k', (this.alpha = new THREE.BufferAttribute(new Float32Array(this.n * 4), 2)));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color('#eaf2ff') } },
      vertexShader: 'attribute vec2 k; varying vec2 v; void main(){ v = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 c; varying vec2 v; void main(){ float e = smoothstep(0.0, 0.85, v.y); float edge = smoothstep(0.86, 0.95, v.y); float a = v.x * (0.18 + 0.5 * e + 0.4 * edge); gl_FragColor = vec4(mix(c, vec3(1.0), edge), a); if (a < 0.02) discard; }',
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  clear(): void { this.pts = []; }
  update(dt: number, a: THREE.Vector3, b: THREE.Vector3, on: boolean, color: string): void {
    for (const p of this.pts) p.t += dt;
    if (on) { this.pts.push({ a: a.clone(), b: b.clone(), t: 0, on }); this.mat.uniforms.c.value.set(color); }
    this.pts = this.pts.filter((p) => p.t < this.life).slice(-9);
    this.mesh.visible = this.pts.length > 1;
    if (!this.mesh.visible) return;
    // Curva suave entre muestras: con pocos fotogramas el arco no se ve quebrado.
    const m = this.pts.length, ca = new THREE.CatmullRomCurve3(this.pts.map((p) => p.a)), cb = new THREE.CatmullRomCurve3(this.pts.map((p) => p.b)), P = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const u = i / (this.n - 1), age = this.pts[Math.min(m - 1, Math.floor(u * (m - 1)))].t / this.life, al = (1 - age) * u ** 0.7;
      if (m === 2) P.lerpVectors(this.pts[0].a, this.pts[1].a, u); else ca.getPoint(u, P); this.pos.setXYZ(i * 2, P.x, P.y, P.z);
      if (m === 2) P.lerpVectors(this.pts[0].b, this.pts[1].b, u); else cb.getPoint(u, P); this.pos.setXYZ(i * 2 + 1, P.x, P.y, P.z);
      this.alpha.setXY(i * 2, al, 0); this.alpha.setXY(i * 2 + 1, al, 1);
    }
    this.pos.needsUpdate = this.alpha.needsUpdate = true;
  }
}
