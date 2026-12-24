// Partículas, anillos, destellos y proyectiles. Todo en reservas fijas.
import * as THREE from 'three';
import type { GameEvent } from '../sim/events.ts';
import type { Game } from '../sim/game.ts';
import type { Projectile } from '../sim/projectile.ts';
import type { Bolts } from './metal-view.ts';
import { Butterfly, WING_COLORS } from './pals.ts';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; g: number; drag: number; c: THREE.Color; grow: number; shape: number }
const MAX = 700;
/** Líquidos del Alquimista: verde, violeta, ámbar, azul que encanta y ácido. */
const LIQUID = ['#7aff8a', '#c08bff', '#ffb35a', '#5fb8ff', '#a8ff5a'];
const CHAR: Record<string, string> = { alquimista: '#7aff8a', espadachin: '#ff5a5f', maga: '#c08bff', artificiero: '#ffb35a', rosa: '#ff8ac0', metal: '#ffe23a', esgrimista: '#4fb8e8', lobodragon: '#ff6a2a' };
/** Colores de pintura: gotas y salpicones. */
const PAINT = ['#ff5a7a', '#ffd23a', '#4ad0ff', '#7aff8a', '#c08bff', '#ff9a3a'], FROGS = ['#ff8a5a', '#ffd04a', '#6fd878', '#6ab0ff'];
/** Charcos: borde claro y fondo de cada tipo. */
const PUDDLE: Record<string, [string, string, string]> = { acido: ['#5cd94d', '#b8ff80', '#c8ffb0'], veneno: ['#4ad06a', '#d8ff7a', '#b8ff9a'], baba: ['#ff7ab8', '#ffd0e6', '#ffb0d8'], lodo: ['#6a5234', '#a8b85a', '#c8d88a'], brebaje: ['#3f9a4a', '#a8f08a', '#c8ffb0'], espinos: ['#3f2a34', '#8a4a5e', '#ff9ab8'] };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Effects {
  private ps: P[] = [];
  private geo = new THREE.InstancedBufferGeometry(); private pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private ext = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private rings: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; life: number; r: number }[] = [];
  private sparks: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; life: number; s: number }[] = [];
  private shots = new Map<Projectile, THREE.Group>(); private flutter = new Map<Projectile, Butterfly>();
  private bubble: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private scene: THREE.Scene; private bolts: Bolts;
  private t = 0;

  constructor(scene: THREE.Scene, bolts: Bolts) {
    this.scene = scene; this.bolts = bolts;
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('ip', this.pos); this.geo.setAttribute('ic', this.col); this.geo.setAttribute('ie', this.ext); this.geo.instanceCount = 0;
    const m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      // Las chispas se estiran en la dirección en que vuelan; el humo mira a la cámara.
      vertexShader: `attribute vec4 ip, ic, ie; varying vec4 vc; varying vec2 q; varying float sh; void main(){ vc = ic; q = position.xy; sh = ie.w; vec4 c = viewMatrix * vec4(ip.xyz, 1.0); vec3 v = (viewMatrix * vec4(ie.xyz, 0.0)).xyz; float l = length(v.xy); vec2 d = l > 0.01 ? v.xy / l : vec2(1.0, 0.0);
        vec2 o = sh > 0.5 ? d * position.x * ip.w * (1.0 + l * 0.12) + vec2(-d.y, d.x) * position.y * ip.w * 0.32 : position.xy * ip.w; c.xy += o; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `varying vec4 vc; varying vec2 q; varying float sh; void main(){ float a = sh > 0.5 ? step(abs(q.x) + abs(q.y), 1.0) : step(length(q), 1.0); if (a * vc.a < 0.02) discard; vec3 c = vc.rgb; if (sh > 0.5) c = mix(c, vec3(1.0), smoothstep(0.7, 0.1, abs(q.x) + abs(q.y))); gl_FragColor = vec4(c, vc.a);
        #include <colorspace_fragment>
      }`,
    })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
    for (let i = 0; i < 14; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.001, 1, 48, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } },
        vertexShader: 'varying float r; void main(){ r = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying float r; uniform float k; uniform vec3 c; void main(){ float w = mix(0.4, 0.03, k); float a = smoothstep(1.0 - w, 1.0 - w * 0.4, r) * (1.0 - k) + 0.12 * (1.0 - k) * r; gl_FragColor = vec4(mix(c, vec3(1.0), smoothstep(1.0 - w * 0.5, 1.0, r) * 0.6), a);\n#include <colorspace_fragment>\n}' }));
      r.visible = false; r.renderOrder = 4; scene.add(r); this.rings.push({ m: r, t: 9, life: 1, r: 1 });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() }, a: { value: 0 } },
        vertexShader: 'varying vec2 q; uniform float a; void main(){ q = position.xy; float s = length(modelMatrix[0].xyz); vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; c.xy += p * s; gl_Position = projectionMatrix * c; }',
        fragmentShader: 'varying vec2 q; uniform float k; uniform vec3 c; void main(){ vec2 p = abs(q); float s = 0.055 * (1.0 - k) / (0.05 + p.y) * step(p.x, 1.0) * (1.0 - p.x); float l = (1.0 - p.x) * 0.16 * (1.0 - k) - p.y; float m = (1.0 - p.y * 1.7) * 0.1 * (1.0 - k) - p.x; float e = max(l, m); if (e < 0.0) discard; gl_FragColor = vec4(mix(c, vec3(1.0), smoothstep(0.0, 0.05, e)), 1.0);\n#include <colorspace_fragment>\n}' }));
      s.visible = false; s.renderOrder = 6; scene.add(s); this.sparks.push({ m: s, t: 9, life: 1, s: 1 });
    }
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 } },
      vertexShader: 'varying vec3 n, v, p; void main(){ p = position; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); v = -m.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec3 n, v, p; uniform float t, a; void main(){ float f = 1.0 - abs(dot(normalize(n), normalize(v))); float h = step(0.93, sin(atan(p.x, p.z) * 9.0 + p.y * 9.0 + t)) + step(0.93, sin(atan(p.x, p.z) * 9.0 - p.y * 9.0 - t)); gl_FragColor = vec4(mix(vec3(0.35, 0.62, 1.0), vec3(1.0), f * 0.5), (0.1 + smoothstep(0.5, 1.0, f) * 0.6 + h * 0.18) * a);\n#include <colorspace_fragment>\n}' }));
    this.bubble.visible = false; scene.add(this.bubble);
  }

  private add(x: number, y: number, z: number, o: Partial<P> & { color: string }): void {
    if (this.ps.length >= MAX) this.ps.shift();
    this.ps.push({ x, y, z, vx: 0, vy: 0, vz: 0, t: 0, life: 0.4, size: 0.1, g: 0, drag: 2, grow: 0, shape: 0, ...o, c: new THREE.Color(o.color) });
  }
  burst(e: { x: number; y: number; z: number }, n: number, color: string | string[], o: { speed?: number; up?: number; size?: number; life?: number; g?: number; shape?: number; flat?: boolean; grow?: number; spread?: number; drag?: number } = {}): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = o.flat ? 0 : rnd(-0.6, 1), h = Math.sqrt(1 - u * u), s = (o.speed ?? 5) * rnd(0.4, 1), sp = o.spread ?? 0.1;
      this.add(e.x + rnd(-sp, sp), e.y + rnd(-sp, sp), e.z + rnd(-sp, sp), { vx: Math.sin(a) * h * s, vy: u * s + (o.up ?? 0), vz: Math.cos(a) * h * s, size: (o.size ?? 0.1) * rnd(0.6, 1.2), life: (o.life ?? 0.4) * rnd(0.6, 1.1), g: o.g ?? 0, shape: o.shape ?? 0, grow: o.grow ?? 0, drag: o.drag ?? 2.5, color: Array.isArray(color) ? color[i % color.length] : color });
    }
  }
  puff(x: number, y: number, z: number): void { this.add(x, y, z, { vx: rnd(-0.4, 0.4), vy: rnd(1.4, 2.4), vz: rnd(-0.4, 0.4), size: rnd(0.22, 0.4), life: rnd(0.8, 1.3), grow: 1, drag: 0.8, color: Math.random() < 0.5 ? '#6a666e' : '#8f8a94' }); }
  ring(x: number, y: number, z: number, r: number, color: string, life = 0.4): void { const k = this.rings.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); k.t = 0; k.life = life; k.r = r; k.m.position.set(x, y + 0.06, z); k.m.material.uniforms.c.value.set(color); }
  spark(x: number, y: number, z: number, s: number, color: string, life = 0.16): void { const k = this.sparks.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); k.t = 0; k.life = life; k.s = s; k.m.position.set(x, y, z); k.m.material.uniforms.c.value.set(color); k.m.material.uniforms.a.value = rnd(-1, 1); }

  on(e: GameEvent): void {
    const dust = (n: number, s = 3, size = 0.16) => this.burst({ x: e.x, y: e.y + 0.08, z: e.z }, n, ['#ffffff', '#eceef2'], { speed: s, flat: true, up: 0.7, size, life: 0.5, grow: 1.2, drag: 5, spread: 0.18 });
    switch (e.type) {
      case 'jump': dust(6); break;
      case 'doubleJump': this.ring(e.x, e.y, e.z, 1.1, '#c5a059', 0.3); this.burst(e, 7, '#fff3d0', { speed: 3, flat: true, size: 0.09, shape: 1 }); break;
      case 'highJump': dust(16, 7, 0.24); this.ring(e.x, e.y, e.z, 2.4, '#c5a059', 0.4); break;
      case 'land': dust(Math.round(4 + (e.a ?? 0) * 14), 2.5 + (e.a ?? 0) * 4, 0.14 + (e.a ?? 0) * 0.12); break;
      case 'step': if ((e.a ?? 0) > 0.8) dust(3, 1.5, 0.13); else dust(1, 1, 0.09); break;
      case 'dash': this.burst(e, 9, ['#ffffff', '#dfe6ff'], { speed: 4, size: 0.12, shape: 1, life: 0.3, spread: 0.35 }); break;
      case 'skate': this.ring(e.x, e.y, e.z, 1.6, '#b8203a', 0.35); dust(10, 5); break;
      case 'crash': this.ring(e.x, e.y, e.z, e.r ?? 5, '#b8203a', 0.5); this.ring(e.x, e.y, e.z, (e.r ?? 5) * 0.6, '#ffffff', 0.35); dust(20, 9, 0.28); this.burst({ ...e, y: e.y + 0.6 }, 18, ['#ffd76a', '#ffffff'], { speed: 11, size: 0.16, shape: 1, g: 14 }); this.spark(e.x, e.y + 0.8, e.z, 2.4, '#ffd76a', 0.22); break;
      case 'hit': { const big = (e.a ?? 0) >= 20; this.spark(e.x, e.y, e.z, big ? 1.5 : 1, e.color ?? '#fff0c0', big ? 0.2 : 0.15); this.burst(e, big ? 14 : 8, ['#ffffff', '#ffe2a0'], { speed: big ? 11 : 8, size: 0.14, shape: 1, g: 12, life: 0.35 }); break; }
      case 'parry': this.spark(e.x, e.y, e.z, 2.6, '#ffd24a', 0.28); this.ring(e.x, e.y, e.z, 2.6, '#ffd24a', 0.35); this.burst(e, 22, ['#ffe9a0', '#ffffff', '#ffb02e'], { speed: 13, size: 0.16, shape: 1, g: 10, life: 0.5 }); break;
      case 'cut': case 'block': this.spark(e.x, e.y, e.z, 1.1, '#cfe0ff'); this.burst(e, 9, ['#ffffff', '#9fc4ff'], { speed: 8, size: 0.11, shape: 1, g: 10 }); break;
      case 'shieldBounce': this.spark(e.x, e.y, e.z, 1.3, '#ff9aa8'); break;
      case 'catch': this.ring(e.x, e.y - 0.5, e.z, 1.2, '#2350a8', 0.25); break;
      case 'pogo': this.ring(e.x, e.y, e.z, 1.5, '#ffffff', 0.3); this.burst(e, 9, '#ffffff', { speed: 6, size: 0.12, shape: 1 }); break;
      case 'kill': this.burst(e, 18, ['#ffffff', '#c9ccd3', '#7a1c33'], { speed: 6, size: 0.3, life: 0.6, grow: -0.2, spread: 0.3 }); this.ring(e.x, e.y - 0.5, e.z, 2.2, '#7a1c33', 0.4); this.burst(e, 9, ['#c5a059', '#ffe2a0'], { speed: 7, up: 4, size: 0.13, shape: 1, g: 14, life: 0.7 }); break;
      case 'charged': this.spark(e.x, e.y, e.z, 1.7, '#9fc4ff', 0.2); break;
      case 'chargeReady': this.ring(e.x, e.y - 0.6, e.z, 1.7, e.color ?? '#ffffff', 0.35); this.burst(e, 10, [e.color ?? '#ffffff', '#ffffff'], { speed: 5, size: 0.12, shape: 1 }); break;
      case 'bolt': case 'boltCharged': this.burst(e, e.type === 'bolt' ? 5 : 12, ['#7fc6ff', '#ffffff'], { speed: 5, size: 0.11, shape: 1 }); break;
      case 'fizzle': this.burst(e, 8, [e.color ?? '#9fd8ff', '#ffffff'], { speed: 5, size: 0.11, shape: 1 }); break;
      case 'reflect': this.spark(e.x, e.y, e.z, 1.6, '#7fc6ff'); this.ring(e.x, e.y, e.z, 1.2, '#7fc6ff', 0.25); break;
      case 'magicShield': this.ring(e.x, e.y - 0.8, e.z, 2, '#5a9dff', 0.4); break;
      case 'explosion': if (e.kind === 'arena') { this.ring(e.x, e.y - 0.8, e.z, e.r ?? 7, '#f2c878', 0.55); this.ring(e.x, e.y, e.z, (e.r ?? 7) * 0.7, '#fff2cc', 0.4); this.burst(e, 60, ['#e8bf80', '#fbe0ac', '#c8945a', '#fff6dc'], { speed: 17, up: 2, size: 0.22, life: 0.6, drag: 3 }); for (let i = 0; i < 14; i++) { const a = i * 0.45; this.add(e.x + Math.sin(a) * 3, e.y - 0.5, e.z + Math.cos(a) * 3, { vy: rnd(0.6, 2), size: rnd(0.7, 1.3), life: 0.9, grow: 1, color: '#ecc890' }); } break; } if (e.kind === 'verde') { this.burst(e, 40, ['#7aff8a', '#d8ffe0', '#3fc060'], { speed: 5, up: 4, size: 0.24, life: 0.9 }); this.ring(e.x, e.y - 0.8, e.z, 3, '#7aff8a', 0.5); break; } this.ring(e.x, e.y - 0.8, e.z, e.r ?? 7, '#5a9dff', 0.55); this.ring(e.x, e.y, e.z, (e.r ?? 7) * 0.75, '#ffffff', 0.4); this.spark(e.x, e.y, e.z, 2.6, '#9fd8ff', 0.25); this.burst(e, 46, ['#7fc6ff', '#ffffff', '#5a78ff'], { speed: 19, size: 0.24, shape: 1, life: 0.5, drag: 3 }); this.burst(e, 22, ['#dbeaff', '#ffffff'], { speed: 9, size: 0.5, life: 0.5 }); break;
      case 'shockwave': this.ring(e.x, e.y, e.z, e.r ?? 7, '#c5a059', 0.5); dust(24, 11, 0.3); break;
      case 'hurt': this.spark(e.x, e.y, e.z, 1.7, '#ff5a5f', 0.22); this.burst(e, 12, ['#ff5a5f', '#ffffff'], { speed: 8, size: 0.13, shape: 1, g: 12 }); break;
      case 'hazard': this.burst(e, 24, e.kind === 'lava' ? ['#ffb02e', '#f2611a', '#ffe27a'] : ['#ffffff', '#ff5a5f'], { speed: 8, up: 5, size: 0.16, g: 18, life: 0.6 }); break;
      case 'respawn': this.ring(e.x, e.y - 0.8, e.z, 2, '#c5a059', 0.5); this.burst(e, 16, ['#fff3d0', '#c5a059'], { speed: 2, up: 3, size: 0.1, life: 0.8, spread: 0.5, shape: 1 }); break;
      case 'potion': case 'rest': case 'recovered': if (e.kind === 'hada') { this.burst(e, 6, ['#9fffb0', '#ffffff'], { speed: 1, up: 2, size: 0.09, life: 0.6, spread: 0.4, shape: 1 }); break; } this.burst(e, 20, e.type === 'potion' ? ['#ff8a95', '#ffffff'] : ['#ffe2a0', '#ffffff', '#c5a059'], { speed: 1.6, up: 2.6, size: 0.1, life: 0.9, spread: 0.6, shape: 1 }); this.ring(e.x, e.y - 0.8, e.z, 1.6, e.type === 'potion' ? '#ff5a5f' : '#c5a059', 0.5); break;
      // Bosque espinoso
      case 'ember': if (e.a) this.burst(e, 12, ['#ff8a3a', '#ffd76a', '#5a4a40'], { speed: 3, up: 2, size: 0.12, shape: 1, g: 3, life: 0.6 }); else { this.ring(e.x, e.y - 0.5, e.z, 2.6, '#ff7a2a', 0.45); this.burst(e, 26, ['#ffd76a', '#ff7a2a', '#ff4a1a', '#ffffff'], { speed: 7, up: 2, size: 0.2, shape: 1, g: 5, life: 0.6 }); for (let i = 0; i < 9; i++) this.add(e.x + rnd(-0.5, 0.5), e.y + rnd(0, 0.6), e.z + rnd(-0.5, 0.5), { vy: rnd(1.5, 4), size: rnd(0.25, 0.5), life: 0.7, g: -2, grow: -0.4, color: i % 2 ? '#ff7a2a' : '#ffd76a' }); } break;
      case 'phantom': { const r = e.r ?? 1.4, a = rnd(0, 6.28); this.spark(e.x, e.y, e.z, r * 1.5, '#9fe6ff', 0.2); for (let i = -5; i <= 5; i++) this.add(e.x + Math.cos(a) * i * 0.18 * r, e.y + Math.sin(a) * i * 0.18 * r, e.z + Math.sin(a) * i * 0.05, { vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, size: 0.22 - Math.abs(i) * 0.025, life: 0.22, shape: 1, color: i % 2 ? '#ffffff' : '#9fe6ff' }); break; }
      case 'spikes': { const dry = e.kind === 'seca', c = dry ? ['#8a7a68', '#5a4a40', '#c8b89a'] : ['#ff7a9a', '#5a8a4a', '#e8dcc0', '#7a5a4a']; if (!dry) this.ring(e.x, e.y, e.z, (e.r ?? 1.6) * 1.2, e.kind === 'aliadas' ? '#ff8aac' : '#ff4a7a', 0.35); this.burst({ x: e.x, y: e.y + 0.3, z: e.z }, dry ? 26 : 20, c, { speed: dry ? 4 : 7, up: dry ? 1 : 4, size: 0.17, shape: dry ? 0 : 1, g: 12, life: 0.7, spread: (e.r ?? 1.5) * 0.7 }); break; }
      case 'brew': { const c = (e as { color?: string }).color ?? '#6ad46a'; this.ring(e.x, e.y, e.z, e.r ?? 2, c, 0.45); this.burst(e, 24, [c, '#ffffff', c], { speed: 7, up: 3, size: 0.2, g: 12, life: 0.6 }); this.burst(e, 8, ['#e8f6ff'], { speed: 5, size: 0.1, shape: 1, g: 14 }); for (let i = 0; i < 7; i++) this.add(e.x + rnd(-1, 1), e.y + rnd(0, 0.7), e.z + rnd(-1, 1), { vy: rnd(0.6, 1.6), size: rnd(0.4, 0.8), life: 1, grow: 0.7, color: c }); break; }
      case 'howl': this.ring(e.x, e.y, e.z, 4, '#ff5a5f', 0.6); break;
      case 'aim': this.spark(e.x, e.y + 0.3, e.z, 0.9, '#c77dff', 0.3); break;
      case 'shoot': this.burst(e, 8, ['#c77dff', '#ffffff'], { speed: 5, size: 0.11, shape: 1 }); break;
      case 'web': this.burst(e, 14, ['#ffffff', '#dcd6f0'], { speed: 4, size: 0.14, life: 0.5, spread: 0.4 }); this.spark(e.x, e.y, e.z, 1.2, '#f2eeff', 0.2); break;
      case 'pop': { if (e.kind === 'petalos') { const s = e.r ?? 1; for (let i = 0; i < 18 + s * 8; i++) { const a = rnd(0, 6.28), v = rnd(1.5, 5) * s; this.add(e.x, e.y + rnd(-0.2, 0.5), e.z, { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rnd(1, 5), g: 5, drag: 1.6, size: rnd(0.12, 0.2), life: rnd(0.7, 1.3), color: ['#d8305a', '#ff7f9f', '#ffd6e0', '#5f9a58'][i % 4] }); } break; } const y = e.kind === 'huevo' ? ['#e8dcff', '#a27ac0'] : e.kind === 'rosa' ? ['#ff8ac0', '#ffd0e6', '#ffffff'] : e.kind === 'metal' ? ['#b4c0d2', '#ffffff', '#ffe23a'] : ['#ffd02a', '#ff9a2a', '#ffffff'], s = e.r ?? 1; this.ring(e.x, e.y - 0.2, e.z, s * 1.5, y[0], 0.3); this.burst(e, Math.round(10 + s * 8), y, { speed: 6 * s, size: 0.18, shape: 1, g: 14, life: 0.5 }); this.burst(e, 7, ['#ffffff', y[0]], { speed: 3, size: 0.32 * s, life: 0.4 }); break; }
      case 'reveal': this.burst(e, 22, ['#5a9a4a', '#a8d06a', '#3f7f4a'], { speed: 6, up: 3, size: 0.17, shape: 1, g: 12, life: 0.7, spread: 0.6 }); break;
      case 'sonic': this.ring(e.x, e.y, e.z, 1.6, '#7a9aff', 0.4); break;
      case 'coin': this.burst(e, (e.a ?? 1) >= 5 ? 7 : 4, ['#ffffff', '#cfd8e6'], { speed: 3, size: 0.08, shape: 1, life: 0.3 }); break;
      case 'pickup': { const c = e.kind === 'heart' ? '#ff7a9a' : e.kind === 'mana' || e.kind === 'amulet' ? '#7ac0ff' : '#ffe08a', b = e.kind === 'amulet'; this.ring(e.x, e.y - 0.6, e.z, b ? 6 : 2.6, c, b ? 1 : 0.5); this.burst(e, b ? 60 : 26, [c, '#ffffff'], { speed: b ? 9 : 5, up: 2, size: 0.15, shape: 1, life: b ? 1.2 : 0.8, drag: 2 }); this.spark(e.x, e.y, e.z, b ? 3.5 : 1.8, c, 0.35); break; }
      case 'chest': if (e.kind === 'open') { this.burst({ ...e, y: e.y + 0.7 }, 30, ['#ffe2a0', '#ffffff', '#c5a059'], { speed: 4, up: 5, size: 0.12, shape: 1, g: 9, life: 0.9 }); this.ring(e.x, e.y, e.z, 2, '#ffe2a0', 0.5); } break;
      case 'crystal': this.ring(e.x, e.y - 0.9, e.z, 9, '#7ffff0', 1); this.ring(e.x, e.y - 0.9, e.z, 5, '#ffffff', 0.7); this.spark(e.x, e.y + 0.3, e.z, 3.4, '#a8fff4', 0.4); this.burst(e, 60, ['#7ffff0', '#ffffff', '#5ad8ff'], { speed: 9, up: 4, size: 0.18, shape: 1, life: 1.3, drag: 1.6 }); break;
      case 'bell': this.ring(e.x, e.y, e.z, 2.6, '#ffe08a', 0.5); this.spark(e.x, e.y, e.z, 1.5, '#ffe08a', 0.2); break;
      case 'bounce': this.ring(e.x, e.y + 0.8, e.z, 2.6, '#ffd06a', 0.4); this.burst({ ...e, y: e.y + 0.9 }, 18, ['#ffe9a8', '#ffd06a', '#ffffff'], { speed: 6, up: 5, size: 0.13, g: 9, life: 0.8 }); break;
      case 'wind': this.burst(e, 5, ['#e8fffb', '#ffffff'], { speed: 1.5, up: 9, size: 0.1, shape: 1, life: 0.6, spread: 1.2 }); break;
      case 'wisp': this.burst(e, 10, ['#9fd8ff', '#ffffff'], { speed: 3, size: 0.1, shape: 1, life: 0.6 }); break;
      case 'swim': this.ring(e.x, e.y + 0.04, e.z, e.a ? 1.15 : 0.95, '#e8fbff', e.a ? 0.9 : 1.3); if (e.a) this.burst({ ...e, y: e.y + 0.05 }, 4, ['#ffffff', '#c8f0f8'], { speed: 1.6, up: 1.8, size: 0.08, g: 12, life: 0.4 }); break;
      case 'splash': this.ring(e.x, e.y + 1.04, e.z, 1.4 + 1.2 * (e.a ?? 1), '#d8f6ff', 0.5); this.burst({ ...e, y: e.y + 1.04 }, Math.round(30 * (e.a ?? 1)), ['#ffffff', '#a8e6f2', '#6cc4dc'], { speed: 5, up: 7, size: 0.18, g: 20, life: 0.7 }); break;
      case 'door': if (e.kind === 'raices') this.burst({ ...e, y: e.y + 2 }, 40, ['#7a5a68', '#a8d06a', '#7ffff0'], { speed: 7, up: 3, size: 0.2, g: 9, life: 1.1, spread: 1.4 }); break;
      case 'buy': this.burst(e, 14, ['#ffe2a0', '#ffffff'], { speed: 3, up: 2, size: 0.1, shape: 1, life: 0.6 }); break;
      case 'mate': this.burst(e, 9, [CHAR[e.kind ?? ''] ?? '#ffffff', '#ffffff'], { speed: 3, size: 0.09, shape: 1, life: 0.4, spread: 0.35 }); break;
      // Descanso: lo que salta, brilla o burbujea en cada animación
      case 'idle': switch (e.kind) {
        case 'piedra': this.burst(e, 5, ['#ffe9a8', '#ffb347', '#ffffff'], { speed: 2.6, up: 1.4, size: 0.05, g: 9, life: 0.35, shape: 1, spread: 0.03 }); break;
        case 'mota': this.burst(e, 1, ['#e0c8ff', '#ffffff'], { speed: 0.4, up: 0.7, size: 0.06, life: 1, shape: 1, spread: 0.16, drag: 1 }); break;
        case 'mecha': this.burst(e, 3, ['#ffd27a', '#ff6a2a', '#fff3c0'], { speed: 2, up: 1.6, size: 0.06, g: 7, life: 0.35, shape: 1, spread: 0.02 }); break;
        case 'uf': for (let i = 0; i < 5; i++) this.add(e.x, e.y, e.z, { vx: rnd(-0.3, 0.3), vy: rnd(0.5, 1), vz: rnd(-0.3, 0.3), size: rnd(0.08, 0.14), life: rnd(0.6, 1), grow: 1, drag: 1, color: '#b8b8c0' }); break;
        case 'burbuja': this.burst(e, 1, ['#7aff8a', '#c08bff', '#ffd27a'][e.a ?? 0], { speed: 0.3, up: 1, size: 0.07, life: 0.8, spread: 0.04, drag: 0.8 }); break;
        case 'eureka': this.ring(e.x, e.y - 0.2, e.z, 0.9, '#c08bff', 0.5); this.burst(e, 18, ['#c08bff', '#c8ffb0', '#ffffff'], { speed: 2.4, up: 2.4, size: 0.12, life: 0.8, spread: 0.08 }); break;
        case 'brocha': this.burst(e, 1, ['#ff5a7a', '#4ad0ff', '#ffd23a', '#7aff8a'][Math.floor(rnd(0, 4))], { speed: 0.9, up: 0.6, size: 0.05, g: 6, life: 0.5, spread: 0.05 }); break;
        case 'obra': this.burst(e, 24, ['#ff4a4a', '#ff9a3a', '#ffe23a', '#5ae86a', '#4aa8ff', '#a86aff'], { speed: 3, up: 2, size: 0.09, shape: 1, g: 3, life: 0.9 }); break;
        case 'derrite': { const c = e.a ? ['#b4c0d2', '#f2f8ff', '#7f8ca6'] : ['#ff8ac0', '#ffc4de', '#ff5a9a']; this.ring(e.x, e.y - 0.55, e.z, 1.2, c[1], 0.4); this.burst(e, 14, c, { speed: 3, up: 2.4, size: 0.13, g: 12, life: 0.5, spread: 0.25 }); break; }
        case 'idea': this.spark(e.x, e.y + 0.2, e.z, 1.1, '#fff7b0', 0.25); this.burst(e, 12, ['#ffe23a', '#fff7b0'], { speed: 3.4, size: 0.08, shape: 1, life: 0.4 }); break;
        case 'filo': this.spark(e.x, e.y, e.z, 0.5, '#dff4ff', 0.18); break;
        case 'rasga': this.spark(e.x, e.y, e.z, 1, '#ffb35a', 0.18); this.burst(e, 20, ['#1f1a22', '#2c2530', '#ff7a3a'], { speed: 5, up: 3, size: 0.11, g: 12, life: 0.9, spread: 0.12 }); break;
        case 'aullido': this.ring(e.x, e.y, e.z, 1.8, '#ffb35a', 0.6); this.ring(e.x, e.y, e.z, 1, '#fff0d0', 0.45); break;
        case 'nueva': this.burst(e, 10, ['#ffffff', '#ffe9c8'], { speed: 1.6, up: 1, size: 0.09, shape: 1, life: 0.5, spread: 0.2 }); break;
      } break;
      case 'swap': this.burst(e, 16, [CHAR[e.kind ?? ''] ?? '#ffffff', '#ffffff'], { speed: 6, size: 0.14, shape: 1, life: 0.45 }); this.ring(e.x, e.y - 0.8, e.z, 2, CHAR[e.kind ?? ''] ?? '#ffe2a0', 0.4); break;
      case 'quake': this.ring(e.x, e.y, e.z, e.r ?? 6, '#c9a35a', 0.55); this.ring(e.x, e.y, e.z, (e.r ?? 6) * 0.6, '#ffffff', 0.35); dust(26, 12, 0.32); this.burst({ ...e, y: e.y + 0.3 }, 20, ['#a08860', '#7a6a50', '#d8c8a0'], { speed: 8, up: 7, size: 0.18, g: 24, life: 0.8 }); break;
      case 'spark': this.spark(e.x, e.y, e.z, 0.7, ['#7fd8ff', '#c08bff', '#ffe23a'][e.a ?? 0], 0.12); this.burst(e, 5, ['#d8c8ff', '#ffffff'], { speed: 4, size: 0.09, shape: 1, life: 0.25 }); break;
      case 'burst': this.spark(e.x, e.y, e.z, 1.6, '#e0c8ff', 0.2); this.burst(e, 20, ['#e0c8ff', '#7fd8ff', '#ffffff'], { speed: 8, size: 0.13, shape: 1, life: 0.5 }); break;
      case 'gust': { const big = e.kind === 'tornado', r = e.r ?? 3; this.ring(e.x, e.y, e.z, r, '#dff6ff', 0.45); this.ring(e.x, e.y + 0.5, e.z, r * 0.7, '#ffffff', 0.35); for (let i = 0; i < (big ? 70 : 26); i++) { const a = rnd(0, 6.28), q = rnd(0.2, 1) * (big ? 1.6 : 1.1), v = big ? 9 : 7; this.add(e.x + Math.sin(a) * q, e.y + rnd(0.1, big ? 2.8 : 0.7), e.z + Math.cos(a) * q, { vx: Math.cos(a) * v + Math.sin(a) * v * 0.5, vz: -Math.sin(a) * v + Math.cos(a) * v * 0.5, vy: rnd(1, big ? 7 : 3), size: rnd(0.08, 0.16), life: rnd(0.3, 0.7), drag: 1.5, shape: 1, color: i % 3 ? '#dff6ff' : '#ffffff' }); } break; }
      case 'glide': this.burst(e, 8, ['#e0fff4', '#ffffff'], { speed: 3, size: 0.09, shape: 1, life: 0.5, spread: 0.5 }); break;
      case 'fairies': this.ring(e.x, e.y, e.z, 2, '#fff2a8', 0.5); this.burst(e, 26, ['#9fffb0', '#fff2a8', '#ffffff'], { speed: 5, up: 2, size: 0.11, shape: 1, life: 0.8 }); break;
      case 'bomb': this.burst(e, 5, ['#ffd27a', '#ff8a3a'], { speed: 3, size: 0.09, shape: 1, life: 0.3 }); break;
      case 'skin': { const s = e.kind === 'piedra', c = s ? ['#9a9aa2', '#c8c8d0', '#6c6c74'] : e.kind === 'etereo' ? ['#7fffe0', '#ffffff', '#bfffee'] : ['#7aff8a', '#ffffff', '#7aff8a']; this.ring(e.x, e.y - 0.8, e.z, 2, c[0], 0.45); this.burst(e, e.kind === 'fin' ? 10 : 26, c, { speed: 5, up: s ? 0 : 3, size: 0.15, shape: s ? 0 : 1, g: s ? 20 : -2, life: 0.6, spread: 0.4 }); break; }
      case 'charm': this.burst(e, 24, ['#5fb8ff', '#e8f6ff', '#ff9ad8'], { speed: 3, up: 4, size: 0.14, shape: 1, life: 0.9 }); this.ring(e.x, e.y, e.z, 1.8, '#5fb8ff', 0.5); break;
      case 'puddle': this.burst({ ...e, y: e.y + 0.2 }, 22, ['#7aff8a', '#c8ffb0', '#3fc060'], { speed: 4, up: 4, size: 0.15, g: 18, life: 0.6, spread: (e.r ?? 2) * 0.4 }); break;
      case 'hover': if (e.kind === 'escoba') { this.ring(e.x, e.y + 0.1, e.z, 2.2, '#9fe6ff', 0.45); dust(12, 6, 0.22); this.burst({ ...e, y: e.y + 0.6 }, 16, ['#c8a050', '#e8c878', '#9fe6ff'], { speed: 6, up: 1, size: 0.13, shape: 1, g: 6, life: 0.6 }); break; } this.ring(e.x, e.y + 0.1, e.z, 2.4, '#c9a8ff', 0.5); this.ring(e.x, e.y + 0.1, e.z, 1.5, '#8fe8ff', 0.4); this.burst({ ...e, y: e.y + 0.3 }, 22, ['#c9a8ff', '#ffffff', '#8fe8ff'], { speed: 5, up: 1, size: 0.13, shape: 1, life: 0.6 }); break;
      case 'surf': this.ring(e.x, e.y + 0.1, e.z, 2.2, e.kind === 'metal' ? '#dfe8f8' : '#7aff8a', 0.4); this.burst({ ...e, y: e.y + 0.3 }, 26, e.kind === 'metal' ? ['#b4c0d2', '#ffffff', '#ffe23a'] : ['#7aff8a', '#c8ffb0', '#3fc060'], { speed: 5, up: 4, size: 0.18, g: 16, life: 0.6 }); break;
      case 'slam': if (e.kind === 'chispas') { const r = e.r ?? 2; this.ring(e.x, e.y + 0.1, e.z, r, '#ffe23a', 0.35); this.burst({ ...e, y: e.y + 0.3 }, 16, ['#ffe23a', '#ffffff', '#b4c0d2'], { speed: 7, up: 3, size: 0.13, shape: 1, g: 14, life: 0.45 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd(0, 1); this.bolts.add({ x: e.x, y: e.y + 0.3, z: e.z }, { x: e.x + Math.sin(a) * r, y: e.y + 0.15, z: e.z + Math.cos(a) * r }, { life: 0.18, w: 0.045 }); } break; } this.ring(e.x, e.y + 0.1, e.z, e.r ?? 2, '#ffe2a0', 0.35); this.spark(e.x, e.y + 0.3, e.z, 2, '#ffffff', 0.14); this.burst({ ...e, y: e.y + 0.3 }, e.kind === 'suelo' ? 30 : 18, ['#a08a6c', '#d8c6a4', '#ffffff'], { speed: 8, up: 4, size: 0.2, g: 20, life: 0.6 }); break;
      case 'hurl': this.burst(e, 12, ['#ffd76a', '#ffffff'], { speed: 6, size: 0.12, shape: 1, life: 0.35 }); break;
      case 'compass': this.ring(e.x, e.y + 0.2, e.z, 1 + (e.a ?? 0) * 1.4, '#ffe2a0', 0.7); this.burst({ ...e, y: e.y + 0.6 }, 4 + Math.round((e.a ?? 0) * 8), ['#ffe2a0', '#ffffff'], { speed: 1.6, up: 2, size: 0.09, shape: 1, life: 0.8 }); break;
      case 'relic': this.ring(e.x, e.y - 1, e.z, 4, '#ffd98a', 0.9); this.burst(e, 40, ['#ffd98a', '#ffffff', '#c98f3a'], { speed: 5, up: 3, size: 0.14, shape: 1, life: 1.1 }); break;
      case 'paint': {
        const r = e.r ?? 3, hue = { rojo: ['#ff4a4a', '#ffb0a0', '#ff8a3a'], verde: ['#5ae86a', '#c8ffb0', '#2fae5a'], azul: ['#4ab8ff', '#e0f6ff', '#a8e4ff'], arcoiris: PAINT }[e.kind ?? ''];
        if (hue) { this.spark(e.x, e.y, e.z, r * 0.8, hue[0], 0.2); this.ring(e.x, e.y - 0.5, e.z, r, hue[0], 0.45); this.burst(e, Math.round(14 + r * 7), hue, { speed: 4 + r * 2, up: 4, size: 0.2, g: 20, life: 0.8 }); this.burst(e, 10, [...hue, '#ffffff'], { speed: 3, up: 1, size: 0.55, life: 0.6, grow: 0.5 }); if (e.kind === 'azul') this.burst(e, 22, ['#ffffff', '#c8f0ff'], { speed: 8, up: 2, size: 0.16, shape: 1, life: 0.9, drag: 2 }); }
        else if (e.kind === 'deshielo') this.burst(e, 20, ['#ffffff', '#b8e8ff', '#8fd4ff'], { speed: 6, up: 2, size: 0.17, shape: 1, g: 14, life: 0.7, spread: 0.4 }); else if (e.kind === 'onda') { this.ring(e.x, e.y - 0.8, e.z, 1.8, ['#ff4a4a', '#5ae86a', '#4ab8ff'][e.a ?? 0], 0.3); this.burst(e, 14, ['#ff4a4a', '#5ae86a', '#4ab8ff'][e.a ?? 0], { speed: 6, up: 2, size: 0.16, g: 16, life: 0.5 }); }
        else this.burst({ x: e.x, y: e.y + 0.4, z: e.z }, 5, ['#ff4a4a', '#5ae86a', '#4ab8ff'][e.a ?? 0], { speed: 2, size: 0.12, life: 0.35 }); break;
      }
      case 'zap': { if (!e.to) break; const loose = e.kind === 'suelto', n = loose ? 1 : 2; for (let i = 0; i < n; i++) this.bolts.add(e, e.to, { life: loose ? 0.12 : 0.2, w: loose ? 0.035 : 0.06 - i * 0.02 }); if (loose) break; this.spark(e.to.x, e.to.y, e.to.z, 0.95, '#ffe23a', 0.14); this.burst(e.to, 6, ['#fff7b0', '#ffe23a', '#ffffff'], { speed: 6, size: 0.1, shape: 1, g: 10, life: 0.3 }); break; }
      case 'hoop': { const c = e.kind === 'falla' ? '#ff6a5a' : '#ffd23a'; this.ring(e.x, e.y + 0.1, e.z, e.kind === 'meta' ? 8 : 4, c, 0.5); this.burst({ ...e, y: e.y + 1.4 }, e.kind === 'meta' ? 60 : 20, [c, '#ffffff', '#8fd8ff'], { speed: e.kind === 'meta' ? 10 : 6, up: 3, size: 0.14, shape: 1, g: 6, life: 0.8 }); break; }
      case 'bubble': this.ring(e.x, e.y, e.z, e.kind === 'pop' ? 1.8 : 1.2, '#d8f6ff', 0.3); this.burst(e, e.kind === 'pop' ? 20 : 8, ['#e8fbff', '#a8ecff', '#ffd8f0'], { speed: e.kind === 'pop' ? 6 : 3, size: 0.11, g: 5, life: 0.5, spread: 0.6 }); break;
      case 'croak': { const c = FROGS[e.a ?? 0]; this.ring(e.x, e.y - 0.6, e.z, 3, c, 0.6); this.burst(e, 12, [c, '#ffffff'], { speed: 3.4, up: 2.4, size: 0.13, shape: 1, life: 0.9, drag: 1.6 }); break; }
      case 'seed': { const come = e.kind === 'come'; this.ring(e.x, e.y, e.z, come ? 1.4 : 2.6, '#ffe9a0', 0.5); this.burst(e, come ? 10 : 24, ['#ffe9a0', '#ffffff', '#ffd76a'], { speed: come ? 3 : 5, up: 2, size: 0.1, shape: 1, life: 0.8, drag: 2 }); break; }
      case 'lantern': for (let i = 0; i < 3; i++) this.ring(e.x, e.y - 1.2, e.z, (e.r ?? 16) * (0.35 + i * 0.32), i ? '#ffe9a0' : '#ffffff', 0.9 + i * 0.4); this.spark(e.x, e.y, e.z, 5, '#fff3c0', 0.5); this.burst(e, 80, ['#ffe9a0', '#ffffff', '#8ff5e6'], { speed: 9, up: 6, size: 0.16, shape: 1, life: 1.8, drag: 1.3 }); break;
      case 'racer': this.ring(e.x, e.y, e.z, e.kind === 'pillada' ? 3 : 1.6, '#ffffff', 0.4); this.burst(e, e.kind === 'pillada' ? 36 : 14, ['#ffd9f4', '#c9f5ff', '#ffe9a0'], { speed: 7, up: 2, size: 0.12, shape: 1, life: 0.9, drag: 2 }); break;
      case 'toll': for (let i = 0; i < 3; i++) this.ring(e.x, e.y - 1 - i * 0.02, e.z, (e.r ?? 20) * (0.4 + i * 0.3), '#ffe2a0', 1.2 + i * 0.4); this.burst(e, 30, ['#ffe2a0', '#ffffff'], { speed: 10, size: 0.16, shape: 1, life: 1.2 }); break;
      case 'blast': { if (e.kind === 'frasco') { const c = LIQUID[e.a ?? 0] ?? LIQUID[0], r = e.r ?? 2; this.spark(e.x, e.y + 0.1, e.z, r * 0.6, c, 0.16); this.ring(e.x, e.y - 0.1, e.z, r, c, 0.32); this.burst(e, Math.round(8 + r * 5), [c, '#ffffff', c], { speed: 3 + r * 1.8, up: 2, size: 0.14, g: 16, life: 0.45 }); this.burst(e, Math.round(3 + r * 2.4), [c, c, '#e8ffe8'], { speed: 1 + r * 0.6, up: 1.4, size: 0.42, life: 0.8, grow: 0.7, spread: r * 0.25 }); break; } const r = e.r ?? 3, hot = ['#ffd76a', '#ff8a2a', '#ffffff', '#ff5a1a']; this.spark(e.x, e.y + 0.3, e.z, r * 0.75, '#ffb84a', 0.22); this.ring(e.x, e.y - 0.2, e.z, r, '#ff9a3a', 0.4); this.burst(e, Math.round(14 + r * 5), hot, { speed: 4 + r * 2.4, up: 2, size: 0.2, shape: 1, g: 12, life: 0.55 }); this.burst(e, Math.round(6 + r * 3), ['#6a6068', '#8a8088', '#4a4248'], { speed: 1 + r * 0.8, up: 1.6, size: 0.55, life: 0.9, grow: 0.8, spread: r * 0.2 }); break; }
      case 'cart': if (e.kind === 'farol') { this.spark(e.x, e.y, e.z, 1.8, '#ffd76a', 0.22); this.ring(e.x, e.y, e.z, 1.6, '#ffb35a', 0.35); this.burst(e, 18, ['#ffe9a0', '#ffb02e', '#ffffff'], { speed: 7, size: 0.13, shape: 1, g: 9, life: 0.5 }); } else if (e.kind === 'traca' || e.kind === 'cae') this.burst({ x: e.x, y: e.y - 0.3, z: e.z }, e.kind === 'cae' ? 14 : 3, ['#ffd76a', '#ff8a3a'], { speed: 5, up: 1, size: 0.08, shape: 1, g: 14, life: 0.35, spread: 0.5 }); break;
      case 'clonk': this.spark(e.x, e.y, e.z, 1.3, '#fff2c8', 0.16); this.burst(e, 9, ['#ffe9a0', '#f2e6c8'], { speed: 7, size: 0.1, shape: 1, g: 12, life: 0.35 }); break;
      case 'bowl': if (e.kind === 'sale') { this.ring(e.x, e.y, e.z, 1.8, '#ffe9a0', 0.3); this.burst(e, 14, ['#ffe9a0', '#ffffff', '#e8c088'], { speed: 9, size: 0.14, shape: 1, life: 0.4 }); dust(8, 4, 0.3); } else if (e.kind === 'pleno' || e.kind === 'gana') { this.ring(e.x, e.y, e.z, 2.6, '#ffd76a', 0.4); this.burst(e, 26, ['#ffd76a', '#ffffff', '#ff8a5a'], { speed: 10, up: 4, size: 0.16, shape: 1, g: 12, life: 0.7 }); } else if (e.kind === 'hueso') this.burst(e, 5, ['#fffaf0', '#e8d8b8'], { speed: 5, up: 3, size: 0.09, g: 16, life: 0.4 }); else if (e.kind !== 'cuenta') dust(6, 3, 0.26); break;
      case 'sandburst': { const R = e.r ?? 2; this.ring(e.x, e.y + 0.1, e.z, R * 1.2, '#f2d08e', 0.5); this.burst({ x: e.x, y: e.y + 0.3, z: e.z }, Math.round(12 + R * 8), ['#e8bf80', '#fbe0ac', '#c8945a'], { speed: 4 + R * 1.4, up: 6 + R * 1.3, size: 0.24, g: 20, life: 0.9, spread: 0.6 }); for (let i = 0; i < 5 + R * 2; i++) this.add(e.x + rnd(-R, R) * 0.6, e.y + rnd(0.1, 0.8), e.z + rnd(-R, R) * 0.6, { vy: rnd(0.8, 2.4), size: rnd(0.5, 1.1), life: 1.1, grow: 0.9, color: '#ecc890' }); break; }
      case 'furrow': this.burst({ x: e.x, y: e.y + 0.25, z: e.z }, 5, ['#e8bf80', '#fbe0ac', '#c8945a'], { speed: 3, up: 5, size: 0.2, g: 18, life: 0.6, spread: 0.9 }); this.add(e.x, e.y + 0.3, e.z, { vy: 0.7, size: 0.9, life: 0.8, grow: 0.8, color: '#ecc890' }); break;
      case 'shell': this.ring(e.x, e.y, e.z, 2.4, '#bff4ff', 0.8); this.burst(e, 12, ['#bff4ff', '#ffffff', '#ffd8c8'], { speed: 2, up: 1.4, size: 0.12, life: 1.1 }); break;
      case 'geyser': if (e.kind === 'aviso') this.burst(e, 8, ['#ffb35a', '#8a7a74'], { speed: 1.6, up: 2, size: 0.16, life: 0.7, spread: e.r ?? 1.2, grow: 0.6 }); else { this.ring(e.x, e.y, e.z, (e.r ?? 1.5) * 1.8, '#ff9a4a', 0.4); this.burst(e, 26, ['#ffffff', '#ffe0b8', '#ff8a3a'], { speed: 3, up: 13, size: 0.3, life: 0.8, spread: 0.7, grow: 0.8, g: 6 }); } break;
      case 'basalt': this.burst(e, 5, ['#e8e4e4', '#a89a98'], { speed: 1.2, up: 1.8, size: 0.2, life: 0.8, spread: 0.7, grow: 0.8 }); this.burst(e, 4, ['#ff8a3a', '#ffd76a'], { speed: 3, up: 2, size: 0.07, shape: 1, g: 9, life: 0.4 }); break;
      case 'fire': if (e.kind === 'soplo' || e.kind === 'llamarada' || e.kind === 'lanzallamas') { this.burst(e, 8, ['#ffd76a', '#ff7a2a'], { speed: 4, size: 0.12, shape: 1, life: 0.3 }); break; } this.ring(e.x, e.y - 0.6, e.z, 2.4, '#ff8a2a', 0.35); this.burst(e, 22, ['#ffd76a', '#ff7a2a', '#ffffff'], { speed: 7, up: 2, size: 0.16, shape: 1, life: 0.5 }); break;
      case 'latch': this.spark(e.x, e.y, e.z, 0.9, '#ffe2a0', 0.14); this.burst(e, 8, ['#ffe2a0', '#ffffff'], { speed: 6, size: 0.1, shape: 1, g: 10, life: 0.35 }); break;
      case 'rocket': this.ring(e.x, e.y, e.z, 2.4, '#ff8a2a', 0.35); this.burst({ ...e, y: e.y + 0.5 }, 24, ['#ffd76a', '#ff6a2a', '#8a8088'], { speed: 8, size: 0.26, life: 0.5 }); break;
      case 'burn': for (let i = 0; i < (e.kind === 'zarza' ? 26 : 90); i++) { const a = rnd(-1, 1) * (e.r ?? 4); this.add(e.x + a * 0.2, e.y + rnd(-1.5, 4), e.z + a, { vy: rnd(1, 6), vx: rnd(-1, 1), vz: rnd(-1, 1), size: rnd(0.15, 0.45), life: rnd(0.5, 1.5), g: -3, color: ['#ffd76a', '#ff7a2a', '#ff4a1a', '#ffffff'][i % 4], grow: -0.4 }); } break;
      case 'break': { if (e.kind === 'mecha' || e.kind === 'bobina') { const q = { ...e, y: e.y }; this.ring(e.x, e.y - 0.8, e.z, 4, '#ffb04a', 0.5); this.spark(e.x, e.y, e.z, 2.6, '#ffe23a', 0.25); this.burst(q, 34, ['#8a96a8', '#a8643a', '#3e4656'], { speed: 9, up: 5, size: 0.2, g: 24, life: 0.9 }); this.burst(q, 20, ['#ffe23a', '#ffffff'], { speed: 11, size: 0.13, shape: 1, g: 10, life: 0.5 }); this.burst(q, 12, ['#6a6068', '#8a8088'], { speed: 2, up: 2, size: 0.6, life: 1.1, grow: 0.8 }); break; } const s = e.kind === 'slab'; this.ring(e.x, e.y, e.z, 9, '#c9a35a', 0.6); this.burst(e, 70, s ? ['#8a9a5a', '#a08860', '#6a5a48'] : ['#8a8690', '#a3a0a8', '#6f6b76'], { speed: 13, up: s ? 3 : 8, size: 0.42, g: 26, life: 1.1, spread: (e.r ?? 4) * 0.6 }); this.burst(e, 34, ['#d8d0c4', '#ffffff'], { speed: 6, up: 2, size: 1, life: 1.2, grow: 0.8, spread: (e.r ?? 4) * 0.6 }); break; }
      case 'morph': this.burst(e, 24, ['#b8ff9a', '#ffffff', '#e0c8ff'], { speed: 4, up: 2, size: 0.3, life: 0.6, grow: 0.4 }); break;
      case 'arena': this.ring(e.x, e.y, e.z, e.r ?? 12, e.kind === 'abre' ? '#ffe2a0' : '#b06aff', 0.9); break;
      case 'wave': this.ring(e.x, e.y, e.z, e.r ?? 2.6, '#b06aff', e.r ? 0.75 : 0.6); this.burst(e, 24, ['#b06aff', '#5a2a8a', '#ffffff'], { speed: 5, up: 3, size: 0.2, shape: 1, life: 0.7 }); break;
      case 'star': this.ring(e.x, e.y - 0.8, e.z, 3, '#ffd65a', 0.7); this.burst(e, 46, ['#ffd65a', '#ffffff', '#ff9a3a'], { speed: 6, up: 5, size: 0.15, shape: 1, g: 7, life: 1.1 }); break;
      case 'enemySpawn': this.burst(e, 14, ['#ffffff', '#d9dce3'], { speed: 3, size: 0.25, life: 0.5, spread: 0.3 }); break;
    }
  }

  private pools: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private pool(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const m = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { t: { value: 0 }, a: { value: 1 }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 u; uniform float t, a; uniform vec3 c1, c2; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } void main(){ float r = length(u), q = atan(u.y, u.x), e = 0.86 + 0.07 * sin(q * 5.0 + t) + 0.05 * sin(q * 9.0 - t * 1.3); if (r > e) discard; vec3 c = mix(c1, c2, smoothstep(e - 0.16, e - 0.06, r)); vec2 g = u * 5.0, i = floor(g); float s = h(i), k = fract(t * (0.5 + s) + s * 7.0); float b = length(fract(g) - 0.5 - (vec2(h(i + 3.0), h(i + 9.0)) - 0.5) * 0.5); c += vec3(0.25) * smoothstep(0.05, 0.0, abs(b - k * 0.28)) * (1.0 - k) * step(0.45, s); gl_FragColor = vec4(c, 0.8 * a); }' })); m.renderOrder = 2; this.scene.add(m); this.pools.push(m); return m;
  }
  /** Un modelo por tipo de proyectil; cada disparo es una copia que comparte geometría y material. */
  private molds = new Map<string, THREE.Group>();
  private shot(p: Projectile): THREE.Group {
    if (p.kind === 'butterfly') { const g = this.build(p); this.scene.add(g); return g; }
    const k = [p.kind, p.owner, p.o.tint ?? '', p.water ? 'a' : '', p.radius.toFixed(2)].join('|'); let m = this.molds.get(k); if (!m) this.molds.set(k, (m = this.build(p))); const g = m.clone(); this.scene.add(g); return g;
  }
  /** Una muestra de cada proyectil, para preparar sus sombreadores al cargar. */
  samples(): THREE.Group {
    if (!this.pools.length) this.pool().visible = false; const g = new THREE.Group(); for (const kind of ['seed', 'brew', 'bolt', 'charged', 'crescent', 'web', 'egg', 'berry', 'sonic', 'spark', 'butterfly', 'star', 'bomb', 'fire', 'flask', 'rock', 'paint', 'bucket', 'missile'] as const) { const p = { kind, owner: 'player', o: {}, radius: 0.4, damage: 9, water: false } as unknown as Projectile; g.add(this.build(p)); this.flutter.delete(p); } return g;
  }
  private build(p: Projectile): THREE.Group {
    const g = new THREE.Group(), mat = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
    if (p.kind === 'crescent') {
      const s = new THREE.Shape(); s.absarc(0, 0, 1.45, -1.25, 1.25, false); s.quadraticCurveTo(0.75, 0, Math.cos(-1.25) * 1.45, Math.sin(-1.25) * 1.45);
      const geo = new THREE.ShapeGeometry(s, 24).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
      const a = new THREE.Mesh(geo, mat('#7fb2ff', 0.55)), b = new THREE.Mesh(geo, mat('#ffffff', 0.95)); a.scale.setScalar(1.12); b.scale.set(0.96, 1, 0.98); for (const m of [a, b]) m.material.side = THREE.DoubleSide; g.add(a, b); g.rotation.z = 0.2;
    } else if (p.kind === 'web') {
      const pts: number[] = []; for (let i = 0; i < 9; i++) { const a = i * 0.698, b = a + 0.698; pts.push(0, 0, 0.1, Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0); for (const q of [0.2, 0.38, 0.55]) pts.push(Math.sin(a) * q, Math.cos(a) * q, 0.06, Math.sin(b) * q, Math.cos(b) * q, 0.06); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#ffffff' })), new THREE.Mesh(new THREE.CircleGeometry(0.6, 9), new THREE.MeshBasicMaterial({ color: '#e8e4ff', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })));
    } else if (p.kind === 'egg') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10).scale(0.8, 1.1, 0.8), mat('#efe6ff')); g.add(m); }
    else if (p.kind === 'berry') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), mat('#ffc22a')), new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8).translate(0.08, 0.14, 0.12), mat('#fff0a8')), new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), mat('#ff8a1a', 0.3))); }
    else if (p.kind === 'spark') { const c = ['#7fd8ff', '#c08bff', '#ffffff', '#ffe23a'][p.o.tint ?? 0], r = p.radius * 0.62; g.add(new THREE.Mesh(new THREE.OctahedronGeometry(r).scale(0.8, 0.8, 1.9), mat('#ffffff')), new THREE.Mesh(new THREE.OctahedronGeometry(r * 1.7).scale(0.8, 0.8, 1.9), mat(c, 0.5))); }
    else if (p.kind === 'butterfly') { const b = new Butterfly(WING_COLORS[(p.o.tint ?? 0) % WING_COLORS.length], p.damage > 12 ? 1.5 : 1.1); this.flutter.set(p, b); g.add(b.g); }
    else if (p.kind === 'star') { const c = p.o.tint ? '#9fffb0' : '#ffe14a'; g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.13), mat('#ffffff')), new THREE.Mesh(new THREE.OctahedronGeometry(0.24), mat(c, 0.55))); }
    else if (p.kind === 'bomb' || p.kind === 'bouncer') { const r = p.kind === 'bomb' ? 0.24 : 0.3; g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat('#26222c')), new THREE.Mesh(new THREE.SphereGeometry(r * 0.35, 8, 6).translate(-r * 0.4, r * 0.45, r * 0.55), mat('#8a8896')), new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.16, 6, 18), mat('#ff8a3a')), new THREE.Mesh(new THREE.OctahedronGeometry(0.12).translate(0, r + 0.12, 0), mat('#ffe27a'))); }
    else if (p.kind === 'flask') { const c = LIQUID[p.o.tint ?? 0], r = p.radius * 0.8; g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat(c)), new THREE.Mesh(new THREE.SphereGeometry(r * 1.22, 14, 10), mat('#eaffff', 0.35)), new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.4, r * 0.9, 8).translate(0, r * 1.45, 0), mat('#eaffff', 0.6)), new THREE.Mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.36, r * 0.34, 8).translate(0, r * 2, 0), mat('#8a5a34'))); }
    else if (p.kind === 'paint') { const c = PAINT[(p.o.tint ?? 0) % 6]; g.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8).scale(0.8, 0.8, 1.7), mat(c)), new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 5).translate(0.03, 0.05, 0.08), mat('#ffffff'))); }
    else if (p.kind === 'bucket') for (let i = 0; i < 6; i++) { const a = i * 1.05; g.add(new THREE.Mesh(new THREE.SphereGeometry(0.3 - i * 0.018, 14, 10).scale(1, 0.85, 1.25).translate(Math.sin(a) * 0.17, Math.cos(a) * 0.17, -i * 0.12), mat(PAINT[i]))); }
    else if (p.kind === 'missile') { const X = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 10).rotateX(Math.PI / 2), mat('#8a96a8')), n = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 10).rotateX(Math.PI / 2).translate(0, 0, 0.46), mat('#ff5a3a')), f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.58), mat('#ffd76a')); g.add(X, n, f); for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.2).translate(0, 0.18, -0.22), mat('#3e4656')); w.rotation.z = i * Math.PI / 2; g.add(w); } }
    else if (p.kind === 'rock') g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(p.radius * 1.1), mat('#8a8278')), new THREE.Mesh(new THREE.DodecahedronGeometry(p.radius * 0.8).translate(p.radius * 0.2, p.radius * 0.4, 0), mat('#a39a8c')));
    else if (p.kind === 'seed') { const v = !!p.o.tint, b = new THREE.Mesh(new THREE.SphereGeometry(p.radius * 0.95, 12, 9).scale(0.85, 0.85, 1.25), mat(p.radius > 0.2 ? '#7a3a5a' : '#8a8478')); g.add(b, new THREE.Mesh(new THREE.SphereGeometry(p.radius * 0.45, 8, 6).translate(p.radius * 0.3, p.radius * 0.4, p.radius * 0.3), mat('#ffd0de'))); if (p.radius > 0.2 || v) for (let i = 0; i < 7; i++) { const a = i * 2.4, u = 1 - i * 0.28, h = Math.sqrt(Math.max(0, 1 - u * u)), d = new THREE.Vector3(Math.sin(a) * h, u, Math.cos(a) * h), m = new THREE.Mesh(new THREE.ConeGeometry(p.radius * 0.22, p.radius * 0.9, 5).translate(0, p.radius * 1.1, 0), mat('#e8dcc0')); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); g.add(m); } g.add(new THREE.Mesh(new THREE.ConeGeometry(p.radius * 0.7, p.radius * 5, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -p.radius * 2.6), mat('#ff8aac', 0.3))); }
    else if (p.kind === 'brew') { const c = ['#6ad46a', '#ff4a3a', '#b06aff'][p.o.tint ?? 0]; g.add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mat(c)), new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10), mat('#e8f6ff', 0.35)), new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 9).translate(0, 0.33, 0), mat('#e8f6ff', 0.7)), new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 9).translate(0, 0.48, 0), mat('#8a5a34')), new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), mat(c, 0.14))); }
    else if (p.kind === 'fire') g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), mat('#fff2a8')), new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat('#ff8a1a', 0.55)), new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.5, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.7), mat('#ff5a1a', 0.4)));
    else if (p.kind === 'sonic') { for (const q of [0.35, 0.6, 0.85]) { const m = new THREE.Mesh(new THREE.TorusGeometry(q * 0.75, 0.05, 6, 22), mat('#8aa8ff', 0.8)); m.position.z = -q * 0.7; g.add(m); } }
    else {
      const c = p.owner === 'enemy' ? '#a34ee0' : p.water ? '#1fb4e8' : '#4aa3ff', r = p.radius * (p.water ? 1.35 : 1);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 14, 10), mat('#ffffff')), new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(c, 0.55)));
      const tail = new THREE.Mesh(new THREE.ConeGeometry(r * 0.75, r * 4.5, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -r * 2.2), mat(c, 0.35)); g.add(tail);
    }
    return g;
  }

  update(dt: number, g: Game): void {
    this.t += dt;
    for (const [p, m] of this.shots) if (p.dead || !g.projectiles.includes(p)) { this.scene.remove(m); this.shots.delete(p); this.flutter.delete(p); }
    for (const p of g.projectiles) {
      let m = this.shots.get(p); if (!m) this.shots.set(p, (m = this.shot(p)));
      m.position.set(p.pos.x, p.pos.y, p.pos.z); m.rotation.y = Math.atan2(p.vel.x, p.vel.z); this.flutter.get(p)?.flap(this.t + p.t); if (p.kind === 'berry' || p.kind === 'bouncer' || p.kind === 'flask' || p.kind === 'brew' || p.kind === 'rock') m.rotation.x = p.t * 9; else if (p.kind !== 'crescent') m.rotation.x = -Math.atan2(p.vel.y, Math.hypot(p.vel.x, p.vel.z)); m.rotation.order = 'YXZ';
      if (Math.random() < dt * 50) this.add(p.pos.x + rnd(-0.1, 0.1) * (p.kind === 'crescent' ? 10 : 1), p.pos.y + rnd(-0.1, 0.1), p.pos.z + rnd(-0.1, 0.1) * (p.kind === 'crescent' ? 10 : 1), { size: 0.08, life: 0.3, color: p.kind === 'paint' ? PAINT[(p.o.tint ?? 0) % 6] : p.kind === 'bucket' ? PAINT[Math.floor(rnd(0, 5.99))] : p.kind === 'flask' ? LIQUID[p.o.tint ?? 0] : p.kind === 'brew' ? ['#6ad46a', '#ff4a3a', '#b06aff'][p.o.tint ?? 0] : p.kind === 'seed' ? '#ff9ab8' : p.kind === 'rock' ? '#a39a8c' : p.kind === 'berry' || p.kind === 'bouncer' || p.kind === 'bomb' ? '#ffd76a' : p.kind === 'fire' ? (Math.random() < 0.5 ? '#ff8a2a' : '#ffd76a') : p.kind === 'missile' ? (Math.random() < 0.5 ? '#ffb04a' : '#8a8088') : p.kind === 'spark' && p.o.tint === 3 ? '#ffe23a' : p.kind === 'spark' || p.kind === 'butterfly' ? '#d8c0ff' : p.kind === 'star' ? '#fff2a8' : p.kind === 'web' || p.kind === 'egg' ? '#ffffff' : p.owner === 'enemy' ? '#c77dff' : '#9fd8ff', vx: p.vel.x * 0.1, vy: p.vel.y * 0.1, vz: p.vel.z * 0.1 });
    }
    // Charcos de ácido y vapores
    let q = 0; for (const z of g.zones) { if (z.kind === 'fuego') continue; if (z.kind === 'arena') { if (Math.random() < dt * 26) { const a = Math.random() * 6.28; this.add(z.pos.x + Math.sin(a) * z.r, z.pos.y + rnd(0.1, 1.8), z.pos.z + Math.cos(a) * z.r, { vx: Math.cos(a) * 9, vz: -Math.sin(a) * 9, vy: rnd(0.2, 1.4), size: rnd(0.12, 0.3), life: 0.45, color: Math.random() < 0.5 ? '#fbe0ac' : '#d8a868' }); } continue; }
      if (z.kind === 'vapor') { const lo = g.player.kit.surf ? 0.35 : 1; if (Math.random() < dt * 9) this.add(z.pos.x + rnd(-0.7, 0.7) * z.r, z.pos.y + rnd(0.1, 0.8) * lo, z.pos.z + rnd(-0.7, 0.7) * z.r, { vy: rnd(0.3, 1) * lo, size: rnd(0.3, 0.6) * lo, life: 0.9, grow: 0.5 * lo, color: Math.random() < 0.5 ? '#9aff9a' : '#c8ffb0' }); continue; }
      const m = this.pools[q] ?? this.pool(); q++; m.visible = true; m.position.set(z.pos.x, z.pos.y + 0.03, z.pos.z); const k = Math.min(1, (z.total - z.life) * 5, z.life * 1.6); m.scale.setScalar(z.r * (0.4 + 0.6 * k)); m.material.uniforms.t.value = this.t; m.material.uniforms.a.value = k; const T = PUDDLE[z.kind] ?? PUDDLE.acido; m.material.uniforms.c1.value.set(T[0]); m.material.uniforms.c2.value.set(T[1]);
      if (z.kind === 'veneno' && Math.random() < dt * 14) this.add(z.pos.x + rnd(-0.7, 0.7) * z.r, z.pos.y + rnd(0.2, 1.2), z.pos.z + rnd(-0.7, 0.7) * z.r, { vy: rnd(0.3, 0.9), size: rnd(0.35, 0.7), life: 1.1, grow: 0.5, color: Math.random() < 0.5 ? '#8af07a' : '#c8ff8a' });
      if (z.kind !== 'baba' && Math.random() < dt * 8) this.add(z.pos.x + rnd(-0.6, 0.6) * z.r, z.pos.y + 0.1, z.pos.z + rnd(-0.6, 0.6) * z.r, { vy: rnd(1, 2.4), size: 0.1, life: 0.6, color: T[2] });
    }
    for (; q < this.pools.length; q++) this.pools[q].visible = false;
    for (const e of g.enemies) if (e.paintT > 0 && !e.dead && Math.random() < dt * 16) this.add(e.pos.x + rnd(-0.6, 0.6) * e.radius, e.pos.y + rnd(0.2, 1) * e.height * e.scale, e.pos.z + rnd(-0.6, 0.6) * e.radius, { vy: -0.4, g: 7, size: rnd(0.09, 0.17), life: 0.7, color: PAINT[Math.floor(rnd(0, 5.99))] });
    for (const e of g.enemies) if (e.charmT > 0 && Math.random() < dt * 10) this.add(e.pos.x + rnd(-0.5, 0.5), e.pos.y + e.height * e.scale + 0.3, e.pos.z + rnd(-0.5, 0.5), { vy: 1.4, size: 0.12, life: 0.6, shape: 1, color: Math.random() < 0.5 ? '#5fb8ff' : '#ff9ad8' });
    const p = g.player, c = p.center;
    if (p.kit.skin && Math.random() < dt * 16) this.add(c.x + rnd(-0.5, 0.5), c.y + rnd(-0.8, 0.8), c.z + rnd(-0.5, 0.5), { vy: 1.2, size: 0.08, life: 0.5, shape: 1, color: p.kit.skin.kind === 'piedra' ? '#c8c8d0' : '#7fffe0' });
    if (p.webT > 0 && Math.random() < dt * 40) { const a = rnd(0, 6.28); this.add(c.x + Math.sin(a) * 0.4, c.y + rnd(-0.8, 0.7), c.z + Math.cos(a) * 0.4, { size: 0.13, life: 0.35, shape: 1, color: '#f4f0ff', vx: rnd(-1, 1), vz: rnd(-1, 1), vy: rnd(-1, 1) }); }
    for (const e of g.enemies) if (e.type === 'fairy' && e.state === 'chase' && p.drainT > 0 && p.mana >= 1 && Math.random() < dt * 16) { const f = e.center; this.add(c.x, c.y + 0.3, c.z, { vx: (f.x - c.x) * 1.9, vy: (f.y - c.y) * 1.9, vz: (f.z - c.z) * 1.9, size: 0.09, life: 0.5, drag: 0, shape: 1, color: '#7fc6ff' }); }
    this.bubble.visible = p.shieldT > 0; if (this.bubble.visible) { this.bubble.position.set(c.x, c.y, c.z); this.bubble.scale.setScalar(1.35 + Math.sin(this.t * 5) * 0.02); this.bubble.material.uniforms.t.value = this.t * 1.5; this.bubble.material.uniforms.a.value = p.shieldT < 1 ? 0.5 + 0.5 * Math.sin(this.t * 24) : 1; }
    if (p.meditating && Math.random() < dt * 22) { const a = rnd(0, 6.28), r = rnd(0.5, 1); this.add(p.pos.x + Math.sin(a) * r, p.pos.y + 0.05, p.pos.z + Math.cos(a) * r, { vy: rnd(0.8, 1.8), size: 0.06, life: 1, drag: 0, color: Math.random() < 0.5 ? '#ffe2a0' : '#7fc6ff', shape: 1 }); }
    if ((p.kit.charging || (p.magicT ?? 0) > 0.12 || (p.highT ?? 0) > 0.15) && Math.random() < dt * 45) { const a = rnd(0, 6.28), q = rnd(-0.6, 1), r = 1.1; this.add(c.x + Math.sin(a) * r, c.y + q, c.z + Math.cos(a) * r, { vx: -Math.sin(a) * 4, vz: -Math.cos(a) * 4, vy: -q * 3, size: 0.08, life: 0.24, drag: 0, shape: 1, color: p.magicT !== null ? '#7fc6ff' : p.highT !== null ? '#c5a059' : '#cfe0ff' }); }
    if (p.kit.rocket) for (let i = 0; i < 2; i++) this.add(p.pos.x + rnd(-0.2, 0.2), p.pos.y + rnd(0.05, 0.5), p.pos.z + rnd(-0.2, 0.2), { vx: -p.vel.x * 0.2 + rnd(-1, 1), vy: rnd(0, 2), vz: -p.vel.z * 0.2 + rnd(-1, 1), size: rnd(0.16, 0.34), life: 0.35, grow: -0.3, color: ['#ffd76a', '#ff7a2a', '#ff4a1a', '#ffffff'][Math.floor(rnd(0, 4))] });
    if (p.kit.hover) for (let i = 0; i < 2; i++) if (Math.random() < dt * 55) { const a = rnd(0, 6.28); this.add(p.pos.x + Math.sin(a) * 0.6, p.pos.y - rnd(0.1, 0.8), p.pos.z + Math.cos(a) * 0.6, { vx: -p.vel.x * 0.12 + rnd(-1, 1), vy: rnd(-1.5, 0.3), vz: -p.vel.z * 0.12 + rnd(-1, 1), size: rnd(0.07, 0.15), life: 0.6, shape: 1, color: ['#c9a8ff', '#8fe8ff', '#ffffff', '#ffe9a8'][Math.floor(rnd(0, 4))] }); }
    if (p.kit.surf && Math.random() < dt * 110) { const s = Math.random() < 0.5 ? 1 : -1, q = Math.cos(p.yaw), w = Math.sin(p.yaw); this.add(p.pos.x + q * s * 0.45 + w * rnd(-0.6, 0.6), p.pos.y + 0.12, p.pos.z - w * s * 0.45 + q * rnd(-0.6, 0.6), { vx: q * s * rnd(1.5, 4) - p.vel.x * 0.1, vy: rnd(1.5, 4.5), vz: -w * s * rnd(1.5, 4) - p.vel.z * 0.1, g: 15, size: rnd(0.08, 0.2), life: 0.5, color: ['#7aff8a', '#c8ffb0', '#3fc060'][Math.floor(rnd(0, 3))] }); }
    if (p.kit.slip && p.onGround && Math.random() < dt * 80) this.add(p.pos.x + rnd(-0.3, 0.3), p.pos.y + 0.1, p.pos.z + rnd(-0.3, 0.3), { vx: -p.vel.x * 0.15 + rnd(-2, 2), vy: rnd(1.5, 4.5), vz: -p.vel.z * 0.15 + rnd(-2, 2), g: 15, size: rnd(0.08, 0.17), life: 0.5, color: ['#ff8ac0', '#ffd0e6', ...PAINT][Math.floor(rnd(0, 7.99))] });
    if (p.leech && Math.random() < dt * 14) this.add(c.x + rnd(-0.3, 0.3), c.y + rnd(0, 0.5), c.z + rnd(-0.3, 0.3), { vy: 1.4, size: 0.1, life: 0.5, color: '#ff6a5a' });
    if (p.gliding && Math.random() < dt * 24) this.add(c.x + rnd(-0.9, 0.9), c.y + rnd(-0.2, 0.8), c.z + rnd(-0.9, 0.9), { vx: -p.vel.x * 0.15, vy: 1.5, vz: -p.vel.z * 0.15, size: 0.08, life: 0.5, shape: 1, color: '#e8fffb' });
    if (p.kit.skate && p.onGround && Math.random() < dt * 90) this.add(p.pos.x + rnd(-0.3, 0.3), p.pos.y + 0.05, p.pos.z + rnd(-0.3, 0.3), { vx: -p.vel.x * 0.25 + rnd(-2, 2), vy: rnd(1, 4), vz: -p.vel.z * 0.25 + rnd(-2, 2), g: 12, size: 0.1, life: 0.35, shape: 1, color: '#ffd76a' });
    if ((p.sprinting || p.dashT > 0) && p.speed > 11 && Math.random() < dt * 28) this.add(c.x + rnd(-0.5, 0.5), c.y + rnd(-0.7, 0.7), c.z + rnd(-0.5, 0.5), { vx: -p.vel.x * 0.12, vz: -p.vel.z * 0.12, size: 0.08, life: 0.22, shape: 1, color: '#ffffff' });

    let n = 0;
    this.ps = this.ps.filter((q) => (q.t += dt) < q.life);
    for (const q of this.ps) {
      const k = Math.exp(-q.drag * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const u = q.t / q.life, s = q.size * (1 + q.grow * u) * (q.shape ? 1 - u * 0.7 : Math.sin(Math.min(1, u * 4) * 1.57) * (1 - u * u));
      this.pos.setXYZW(n, q.x, q.y, q.z, Math.max(0.001, s)); this.col.setXYZW(n, q.c.r, q.c.g, q.c.b, q.shape ? 1 : 0.5 * (1 - u)); this.ext.setXYZW(n, q.vx, q.vy, q.vz, q.shape); n++;
    }
    this.geo.instanceCount = n; this.pos.needsUpdate = this.col.needsUpdate = this.ext.needsUpdate = true;
    for (const r of this.rings) { r.t += dt; const k = r.t / r.life; r.m.visible = k < 1; if (k < 1) { r.m.scale.setScalar(Math.max(0.01, r.r * (1 - (1 - k) ** 3))); r.m.material.uniforms.k.value = k; } }
    for (const s of this.sparks) { s.t += dt; const k = s.t / s.life; s.m.visible = k < 1; if (k < 1) { s.m.scale.setScalar(s.s * (0.7 + 0.5 * k)); s.m.material.uniforms.k.value = k; } }
  }
}
