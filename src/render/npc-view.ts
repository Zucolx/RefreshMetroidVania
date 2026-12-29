// Vecinos y compañeros: el esqueleto común con poses propias, mirada al jugador
// y gestos al hablar.
import { CLOCK_IDLE, clockKey } from './clock-view.ts';
import { SILK_IDLE, WeaverParts } from './silk-view.ts';
import { WOOD_STAND, WoodBody } from './theater-enemies.ts';
import { ArrivingSunny } from './sunny-view.ts';
import * as THREE from 'three';
import { LOOKS } from '../data/looks.ts';
import { clamp, dampAngle, wrap, yawOf } from '../core/math.ts';
import type { Game } from '../sim/game.ts';
import type { NpcDef } from '../sim/level.ts';
import { buildHumanoid, type HumanoidModel } from './humanoid.ts';
import { applyPose, KEYS, REST, type Pose } from './pose.ts';
import { detail } from './detail.ts';
import { halo } from './props-view.ts';
import { elfEars, rapier } from './glade-view.ts';
import { GelView } from './slime-props.ts';
import { shrunk } from '../data/lair.ts';
import { MouseParts } from './lair-props.ts';
import { GrumView } from './moor-props.ts';
import { ParrotView } from './harbor-view.ts';
import { Chain } from './springs.ts';
import { StaticKit } from './static-kit.ts';
import { toon, withOutline } from './toon.ts';
import { dressWolf, type WolfParts } from './wolf-view.ts';

/** Postura de espera de cada uno. */
const IDLE: Record<string, Partial<Pose>> = {
  maga: { Rx: -0.2, Ry: -0.2, Rz: 0.22, Re: 0.5, bx: 0, by: 1, bz: 0.1, Lx: 0.02, Ly: -0.38, Lz: 0.12, hRoll: 0.03, sRoll: -0.03 },
  artificiero: { Lx: 0.13, Ly: -0.36, Lz: 0.02, Le: 1, Rx: -0.13, Ry: -0.36, Rz: 0.02, Re: 1, lx: 0.16, rx: -0.16, sPitch: -0.03, bx: 0.5, by: -0.4, bz: 0.4 },
  alquimista: { Lx: -0.12, Ly: -0.2, Lz: 0.24, Le: 0.8, Rx: 0.04, Ry: -0.04, Rz: 0.22, Re: 0.7, nPitch: 0.12, by: 1, bz: 0.2, bx: 0 },
  nela: { Lx: -0.13, Ly: -0.3, Lz: 0.27, Le: 0.6, Rx: 0.03, Ry: -0.29, Rz: 0.28, Re: 0.6, sPitch: 0.24, nPitch: -0.16, hy: -0.04, bx: 0.02, by: 1, bz: -0.12 },
  panadero: { Lx: 0.1, Ly: -0.27, Lz: 0.24, Rx: -0.1, Ry: -0.27, Rz: 0.24, sPitch: -0.05, lx: 0.15, rx: -0.15, bx: 0.3, by: 0, bz: 0.7 },
  guardia: { Rx: -0.2, Ry: -0.13, Rz: 0.18, Re: 0.8, bx: 0, by: 1, bz: 0, Lx: 0.12, Ly: -0.44, Lz: 0.02, sPitch: -0.02, lx: 0.13, rx: -0.13 },
  dura: { Rx: -0.14, Ry: -0.2, Rz: 0.2, Re: 0.8, bx: 0.2, by: 0.9, bz: 0.3, Lx: 0.13, Ly: -0.34, Lz: 0.02, Le: 1, lx: 0.14, rx: -0.14 },
  elvira: { Lx: -0.1, Ly: -0.1, Lz: 0.2, Le: 0.8, Rx: 0.1, Ry: -0.12, Rz: 0.2, Re: 0.8, sPitch: 0.06, nPitch: 0.08, hy: -0.02, bx: 0, by: 1, bz: 0 },
  juncia: { Lx: 0.13, Ly: -0.36, Lz: 0.02, Le: 1, Rx: -0.06, Ry: -0.12, Rz: 0.19, Re: 0.8, sPitch: 0.09, nPitch: -0.04, hy: -0.03, bx: 0, by: 1, bz: 0.05 },
  rosa: { Lx: 0.04, Ly: -0.14, Lz: 0.17, Rx: -0.04, Ry: -0.14, Rz: 0.17, Le: 0.8, Re: 0.8, nPitch: 0.08, sPitch: 0.05 },
  metal: { sPitch: 0.03, nPitch: 0.02, Lx: 0.07, Ly: -0.2, Lz: 0.25, Le: 0.8, Rx: -0.07, Ry: -0.2, Rz: 0.25, Re: 0.8 },
  reina: { Lx: -0.06, Ly: -0.3, Lz: 0.16, Rx: 0.06, Ry: -0.3, Rz: 0.17, Le: 0.9, Re: 0.9, nPitch: 0.06, ly: -0.05, ry: -0.08, lp: 1, rp: 1.1 },
  lila: { Lx: 0.04, Ly: -0.1, Lz: 0.17, Rx: -0.04, Ry: -0.12, Rz: 0.17, Le: 0.9, Re: 0.9, sPitch: 0.1, nPitch: -0.1, ry: 0.1, rz: -0.2, lp: 1, rp: 1.2 },
  menta: { Lx: 0.15, Ly: -0.42, Lz: 0.02, Rx: -0.02, Ry: -0.2, Rz: 0.2, Re: 0.8, lp: 1, rp: 1, ry: 0.05, rz: -0.12 },
  esgrimista: { Lx: 0.13, Ly: -0.36, Lz: 0.02, Le: 1, Rx: -0.17, Ry: -0.26, Rz: 0.16, Re: 0.5, bx: 0.05, by: -1, bz: 0.12, sPitch: -0.03, lx: 0.12, rx: -0.1, hRoll: 0.03, hYaw: 0.15 },
  zarzamora: { Lx: -0.1, Ly: -0.22, Lz: 0.22, Le: 0.8, Rx: 0.07, Ry: -0.2, Rz: 0.23, Re: 0.8, sPitch: 0.1, nPitch: -0.02, hy: -0.02 },
  espina: { Lx: 0.13, Ly: -0.36, Lz: 0.02, Le: 1, Rx: -0.13, Ry: -0.36, Rz: 0.02, Re: 1, hRoll: 0.05, sRoll: -0.04, lx: 0.14, lt: 0.35, rx: -0.12, rt: -0.3 },
  jardinero: { Rx: -0.14, Ry: -0.16, Rz: 0.2, Re: 0.8, bx: 0.05, by: 1, bz: 0.08, Lx: 0.12, Ly: -0.4, Lz: 0.08, sPitch: 0.05 },
  cardo: { Lx: 0.15, Ly: -0.28, Lz: 0.14, Le: 0.9, Rx: -0.12, Ry: -0.12, Rz: 0.2, Re: 0.7, bx: -0.2, by: 0.8, bz: 0.6, sPitch: -0.03, lx: 0.13, rx: -0.12 },
  relojero: CLOCK_IDLE, titiritero: SILK_IDLE,
  conde: { Rx: -0.15, Ry: -0.25, Rz: 0.22, Re: 0.7, bx: -0.15, by: 0.9, bz: 0.4, Lx: 0.15, Ly: -0.44, Lz: 0.01, nPitch: 0.06, sPitch: 0.02, lx: 0.1, rx: -0.1 },
  sunny: { hx: 0.02, hRoll: 0.05, hYaw: -0.1, sRoll: -0.05, nYaw: 0.08, Lx: 0.14, Ly: -0.34, Lz: 0, Le: 1, Rx: -0.13, Ry: -0.3, Rz: 0.14, Re: 0.5, bx: -0.2, by: 0.7, bz: 0.6, lx: 0.09, lz: 0.02, rx: -0.15, rz: 0.03, rt: -0.45 },
  lampa: { Lx: 0.12, Ly: -0.35, Lz: 0.02, Le: 1, Rx: -0.12, Ry: -0.35, Rz: 0.02, Re: 1, lx: 0.15, rx: -0.15, sPitch: -0.04 },
  lobodragon: { hy: -0.1, sPitch: 0.36, nPitch: -0.34, lx: 0.17, lz: 0.08, lt: 0.35, rx: -0.17, rz: -0.08, rt: -0.4, Lx: 0.17, Ly: -0.4, Lz: 0.12, Le: 0.85, Rx: -0.17, Ry: -0.4, Rz: 0.12, Re: 0.85, bx: 0, by: -0.6, bz: 0.8 },
  brok: { Rx: -0.2, Ry: -0.4, Rz: 0.2, Re: 0.5, bx: -0.06, by: -0.98, bz: 0.1, Lx: 0.14, Ly: -0.33, Lz: 0.02, Le: 1, lx: 0.16, rx: -0.16, sPitch: -0.02 },
  runa: { Lx: 0.04, Ly: -0.24, Lz: 0.2, Rx: -0.04, Ry: -0.24, Rz: 0.2, Le: 0.9, Re: 0.9, sPitch: 0.05, nPitch: 0.04, hRoll: 0.03, lx: 0.13, rx: -0.13 },
  tolva: { Rx: -0.06, Ry: -0.14, Rz: 0.18, Re: 0.7, bx: -0.1, by: 0.66, bz: -0.74, Lx: 0.14, Ly: -0.34, Lz: 0.02, Le: 1, lx: 0.15, rx: -0.14, hYaw: -0.15 },
  cocinero: { Lx: 0.1, Ly: -0.28, Lz: 0.22, Rx: -0.11, Ry: -0.12, Rz: 0.22, Re: 0.8, sPitch: -0.06, lx: 0.15, rx: -0.15, bx: 0.1, by: 0.95, bz: 0.2 },
  salmuera: { Lx: 0.13, Ly: -0.36, Lz: 0.02, Le: 1, Rx: -0.08, Ry: -0.2, Rz: 0.2, Re: 0.7, lx: 0.14, rx: -0.13, sPitch: -0.02, hRoll: 0.03, bx: 0.1, by: 0.9, bz: 0.3 },
  caliza: { Lx: 0.03, Ly: -0.16, Lz: 0.2, Le: 0.7, Rx: -0.17, Ry: -0.27, Rz: 0.2, Re: 0.7, sPitch: 0.1, nPitch: 0.06, hy: -0.02, bx: -0.45, by: 0.62, bz: 0.62 },
  vigia: { Rx: -0.2, Ry: -0.2, Rz: 0.2, Re: 0.6, bx: 0, by: -1, bz: 0.05, Lx: 0.12, Ly: -0.36, Lz: 0.06, Le: 0.9, lx: 0.12, rx: -0.12, nPitch: -0.04 },
  marea: { Rx: -0.2, Ry: -0.16, Rz: 0.18, Re: 0.7, bx: 0, by: 1, bz: 0, Lx: 0.03, Ly: -0.24, Lz: 0.2, Le: 0.8, sPitch: -0.02, nPitch: 0.03 },
  bruno: { Rx: -0.17, Ry: -0.24, Rz: 0.18, Re: 0.6, bx: -0.12, by: 0.96, bz: 0.2, Lx: 0.13, Ly: -0.34, Lz: 0.04, Le: 1, sPitch: 0.06, lx: 0.15, rx: -0.15 },
  lia: { Lx: 0.14, Ly: -0.36, Lz: 0.02, Le: 1, Rx: -0.14, Ry: -0.36, Rz: 0.02, Re: 1, lx: 0.14, rx: -0.14, sPitch: -0.05, hRoll: 0.03 },
  ancla: { Rx: -0.06, Ry: -0.16, Rz: 0.2, Re: 0.8, bx: 0.3, by: 0.75, bz: 0.55, Lx: 0.04, Ly: -0.24, Lz: 0.22, Le: 0.8, sPitch: 0.1, lx: 0.15, rx: -0.15 },
  lenadora: { Rx: -0.05, Ry: -0.17, Rz: 0.2, Re: 0.6, bx: -0.12, by: 0.62, bz: -0.78, Lx: 0.13, Ly: -0.36, Lz: 0.02, Le: 1, hYaw: -0.2, lx: 0.13, lz: 0.1 },
};
/** Lo que llevan en la mano. */
export function held(id: string): THREE.Object3D | null {
  if (id === 'esgrimista') return rapier(); if (id === 'sunny') return null; if (id === 'relojero') return clockKey(); if (id === 'titiritero') return null;
  const k = new StaticKit();
  if (id === 'maga') { k.cyl(0.022, 0.028, 1.75, '#7a5a3a', [0, 0.1, 0], undefined, 8); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.add(new THREE.TorusGeometry(0.1, 0.014, 5, 10, 2), '#c5a059', [Math.sin(a) * 0.02, 1.08, Math.cos(a) * 0.02], [0, a, 0.4]); } }
  else if (id === 'guardia') { k.cyl(0.022, 0.022, 2.3, '#6b4a35', [0, 0.25, 0], undefined, 8); const s = new THREE.Shape(); s.moveTo(0, 0.42); s.lineTo(0.09, 0.08); s.lineTo(0, 0); s.lineTo(-0.09, 0.08); s.closePath(); k.add(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), '#cfd6e2', [0, 1.38, -0.01]); k.box(0.2, 0.05, 0.05, '#c5a059', [0, 1.38, 0]); }
  else if (id === 'lenadora') { k.cyl(0.022, 0.026, 0.95, '#8a6243', [0, 0.2, 0], undefined, 8); const s = new THREE.Shape(); s.moveTo(-0.04, 0.09); s.lineTo(0.12, 0.13); s.quadraticCurveTo(0.2, 0, 0.12, -0.13); s.lineTo(-0.04, -0.07); s.closePath(); k.add(new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }), '#b8c2d0', [0.02, 0.6, -0.017]); }
  else if (id === 'dura') { k.cyl(0.024, 0.028, 0.8, '#8a6243', [0, 0.12, 0], undefined, 8); k.box(0.36, 0.17, 0.17, '#8f98a8', [0, 0.52, 0]); k.box(0.05, 0.19, 0.19, '#c9a227', [0.13, 0.52, 0]); k.box(0.05, 0.19, 0.19, '#c9a227', [-0.13, 0.52, 0]); }
  else if (id === 'brok') { k.cyl(0.028, 0.034, 1.03, '#6b4630', [0, 0.2, 0], undefined, 8); k.box(0.46, 0.22, 0.22, '#5c6474', [0, 0.71, 0], undefined, { top: '#9aa0b0' }); for (const x of [-0.16, 0.16]) k.box(0.05, 0.25, 0.25, '#c9a227', [x, 0.71, 0]); }
  else if (id === 'tolva') { k.cyl(0.024, 0.028, 0.95, '#8a6243', [0, 0.18, 0], undefined, 8); k.add(new THREE.TorusGeometry(0.42, 0.035, 6, 12, 1.5).rotateZ(PIC), '#8f98a8', [0, 0.24, 0]); }
  else if (id === 'salmuera') { k.cyl(0.02, 0.024, 1.1, '#8a6243', [0, 0.12, 0], undefined, 8); k.box(0.26, 0.3, 0.03, '#a8b0bc', [0, 0.78, 0.02], [0.2, 0, 0]); k.box(0.2, 0.05, 0.16, '#f6f2ea', [0, 0.72, 0.09], [0.2, 0, 0]); }
  else if (id === 'conde') { k.cyl(0.05, 0.05, 0.018, '#c5a059', [0, 0.05, 0.03], [Math.PI / 2, 0, 0], 18); k.cyl(0.041, 0.041, 0.022, '#fff4dc', [0, 0.05, 0.03], [Math.PI / 2, 0, 0], 18); k.add(new THREE.TorusGeometry(0.014, 0.004, 5, 10), '#c5a059', [0, 0.112, 0.03]); k.box(0.004, 0.03, 0.026, '#2a2430', [0, 0.062, 0.03]); k.box(0.02, 0.004, 0.026, '#2a2430', [0.008, 0.05, 0.03]); }
  else if (id === 'caliza') { k.cyl(0.016, 0.018, 0.3, '#8a6243', [0, 0, 0], undefined, 7); k.add(new THREE.TorusGeometry(0.13, 0.018, 7, 20), '#c5a059', [0, 0.3, 0]); k.cyl(0.12, 0.12, 0.012, '#cfeef4', [0, 0.3, 0], [Math.PI / 2, 0, 0], 18); }
  else if (id === 'cocinero') { k.cyl(0.018, 0.02, 0.62, '#8a6243', [0, 0.18, 0], undefined, 7); k.ball(0.08, '#b98c5e', [0, 0.52, 0.02], [1, 0.9, 0.5], 10); }
  else if (id === 'alquimista') { k.cyl(0.02, 0.02, 0.09, '#e8f6ff', [0, 0.12, 0], undefined, 8); k.ball(0.065, '#7aff8a', [0, 0.03, 0], [1, 1, 1], 12, { top: '#c8ffd0' }); k.cyl(0.024, 0.024, 0.03, '#8a5a34', [0, 0.18, 0], undefined, 8); }
  else if (id === 'juncia') { k.cyl(0.02, 0.022, 0.9, '#7a5a3a', [0, 0.1, 0], undefined, 7); k.add(new THREE.CylinderGeometry(0.05, 0.035, 0.09, 8), '#5a4a3a', [0.03, 0.58, 0], [0, 0, -0.5]); }
  // Puerto: farol del vigía, bastón de la alcaldesa, arpón de Bruno y el martillo de la Vieja Ancla
  else if (id === 'vigia') { k.add(new THREE.TorusGeometry(0.05, 0.008, 5, 12), '#3a3e46', [0, 0.04, 0]); k.add(new THREE.ConeGeometry(0.075, 0.06, 8), '#3a3e46', [0, 0.1, 0], [Math.PI, 0, 0]); k.cyl(0.05, 0.05, 0.13, '#ffe0a0', [0, 0.2, 0], undefined, 9); for (let i = 0; i < 4; i++) k.box(0.01, 0.15, 0.01, '#3a3e46', [Math.sin(i * 1.571 + 0.78) * 0.058, 0.2, Math.cos(i * 1.571 + 0.78) * 0.058]); k.cyl(0.07, 0.07, 0.025, '#3a3e46', [0, 0.28, 0], undefined, 9); }
  else if (id === 'marea') { k.cyl(0.016, 0.022, 1.35, '#7a5a3a', [0, -0.12, 0], undefined, 8); for (let i = 0; i < 14; i++) { const u = i / 14, a = u * 9; k.ball(0.045 * (1 - u) + 0.012, i % 3 ? '#f4ecd8' : '#e8b898', [Math.sin(a) * 0.05 * (1 - u), 0.58 + u * 0.13, Math.cos(a) * 0.05 * (1 - u)], [1, 1, 1], 7); } k.add(new THREE.TorusGeometry(0.024, 0.008, 5, 10), '#c5a059', [0, 0.54, 0], [Math.PI / 2, 0, 0]); }
  else if (id === 'bruno') { k.cyl(0.018, 0.02, 1.7, '#8a6243', [0, 0.1, 0], undefined, 8); for (const x of [-0.06, 0, 0.06]) { k.cyl(0.007, 0.009, 0.24, '#a8b0bc', [x, 1.08, 0], undefined, 5); k.add(new THREE.ConeGeometry(0.018, 0.06, 5), '#d8dee8', [x, 1.22, 0]); } k.box(0.15, 0.02, 0.02, '#a8b0bc', [0, 0.96, 0]); }
  else if (id === 'ancla') { k.cyl(0.018, 0.022, 0.46, '#8a6243', [0, 0.08, 0], undefined, 8); k.box(0.2, 0.09, 0.09, '#6e747e', [0, 0.32, 0], undefined, { top: '#a8aeb8' }); }
  // El jardinero, su rastrillo; Cardo, una espada de palo
  else if (id === 'jardinero') { k.cyl(0.02, 0.024, 1.7, '#8a6243', [0, 0.05, 0], undefined, 8); k.box(0.42, 0.04, 0.05, '#7f8aa0', [0, 0.92, 0]); for (let i = 0; i < 6; i++) k.cyl(0.01, 0.014, 0.13, '#7f8aa0', [-0.19 + i * 0.076, 0.92, 0.07], [Math.PI / 2, 0, 0], 5); }
  else if (id === 'cardo') { k.box(0.045, 0.62, 0.02, '#c8a070', [0, 0.38, 0]); k.box(0.2, 0.035, 0.035, '#a87a4a', [0, 0.08, 0]); k.cyl(0.016, 0.016, 0.16, '#8a5a34', [0, 0, 0], undefined, 6); }
  else if (id === 'nela') { k.cyl(0.02, 0.026, 1.0, '#7a5a3a', [0, -0.36, 0], undefined, 7); k.add(new THREE.TorusGeometry(0.06, 0.02, 6, 12, 3.3), '#7a5a3a', [0.06, 0.13, 0]); }
  else return null;
  const m = withOutline(new THREE.Mesh(k.build(), toon({ vertexColors: true, rim: 0.4 })), 0.6); m.castShadow = true; const g = new THREE.Group(), w = new THREE.Group(); g.add(m);
  if (id === 'maga') { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.075).scale(0.8, 1.5, 0.8), new THREE.MeshBasicMaterial({ color: '#9fe8ff' })); c.position.y = 1.12; g.add(c, halo('#9fe8ff', 0.9, 0.7)); g.children[2].position.y = 1.12; }
  // La dirección «hoja» de la mano es +z: el objeto se levanta sobre ese eje.
  g.rotation.x = Math.PI / 2; g.position.set(0, -0.07, 0.02); w.add(g); return w;
}

const PIC = Math.PI / 2 - 0.75;
const fairyWing = (s: number) => { const p = new THREE.Shape(); p.moveTo(0, 0); p.bezierCurveTo(0.12, 0.42, 0.62, 0.62, 0.74, 0.4); p.bezierCurveTo(0.76, 0.16, 0.4, -0.02, 0, 0); return new THREE.ShapeGeometry(p, 10).scale(s, 1, 1); };
const ELVES = new Set(['esgrimista', 'zarzamora', 'espina', 'jardinero', 'cardo']);
class NpcView {
  /** Los que la bruja convirtió en ratón. */ private mouse: MouseParts | null = null;
  private weaver: WeaverParts | null = null; readonly m: HumanoidModel; private pose: Pose = { ...REST }; private chains: Chain[] = []; private yaw: number; private t = Math.random() * 9; private blinkT = 2; private look = 0; readonly d: NpcDef; private wings: THREE.Mesh[] = []; private beast: WolfParts | null = null; private pirate: ArrivingSunny | null = null;
  constructor(d: NpcDef) {
    this.d = d; this.m = buildHumanoid(LOOKS[d.look as keyof typeof LOOKS]); this.yaw = d.yaw; const o = { gravity: 26, drag: 2.3, back: 0.12, flutter: 1 }, r = this.m.rig, L = this.m.look;
    this.m.group.scale.setScalar(L.family.height); const h = held(d.look); if (h) r.bones.handR.add(h);
    if (L.cape) this.chains.push(new Chain(r, ['capeL1', 'capeL2', 'capeL3', 'capeL4'], o), new Chain(r, ['capeR1', 'capeR2', 'capeR3', 'capeR4'], o)); if (L.scarf) this.chains.push(new Chain(r, ['scarfL1', 'scarfL2', 'scarfL3'], o), new Chain(r, ['scarfR1', 'scarfR2', 'scarfR3'], o));
    this.m.group.position.set(d.x, d.y, d.z);
    // Alas de hada: cuatro láminas finas que casi no paran quietas
    if (L.wings) { const wm = new THREE.MeshBasicMaterial({ color: L.wings, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }); for (const s of [1, -1]) for (const [q, y, a] of [[0.95, 0.06, 0.35], [0.66, -0.06, -0.55]] as const) { const w = new THREE.Mesh(fairyWing(s), wm); w.scale.setScalar(q); w.position.set(s * 0.03, y, -0.11); w.rotation.z = s * a; this.wings.push(w); r.bones.chest.add(w); } const h = halo(L.wings, 2.6, 0.13); h.position.y = 1; this.m.group.add(h); }
    if (d.look === 'titiritero') this.weaver = new WeaverParts(this.m);
    if (L.beast) this.beast = dressWolf(this.m); if (d.id === 'sunny') this.pirate = new ArrivingSunny(this.m);
    if (shrunk(d)) { this.mouse = new MouseParts('#a8928a', 0.235, 0.105); this.mouse.set(true); r.bones.head.add(this.mouse.ears); this.mouse.tail.position.set(0, 0.02, -0.13); r.bones.hips.add(this.mouse.tail); }
    if (L.wings || ELVES.has(d.look)) r.bones.head.add(elfEars(L.skin, d.look === 'reina' ? L.trim : undefined));
  }
  update(dt: number, g: Game): void {
    const t = (this.t += dt), p = g.player.pos, d = Math.hypot(p.x - this.d.x, p.z - this.d.z), s = g.story, D = s?.dialog, talking = !!D && D.shown < D.text.length && (D.npc === this.d.id || D.npc === 'esgrimista' && this.d.look === 'esgrimista'), inTalk = s?.partner?.id === this.d.id || (!!s?.partner && (this.d.id === 'maga' || this.d.id === 'artificiero') && (s.partner.id === 'maga' || s.partner.id === 'artificiero'));
    const to = yawOf(p.x - this.d.x, p.z - this.d.z); this.yaw = dampAngle(this.yaw, inTalk ? to : this.d.yaw, 5, dt);
    // Escucha a quien habla, no siempre al protagonista
    const K = inTalk || s?.busy && d < 7 ? s!.stage.talker : null, eye = K && !talking && Math.hypot(K.x - this.d.x, K.z - this.d.z) > 0.6 ? yawOf(K.x - this.d.x, K.z - this.d.z) : to;
    this.look += ((d < 7 ? clamp(wrap(eye - this.yaw), -1.1, 1.1) : 0) - this.look) * Math.min(1, dt * 5);
    const T: Pose = { ...REST, ...IDLE[this.d.look] }, br = Math.sin(t * 1.8); T.hy += br * 0.006; T.sPitch += br * 0.012; T.nYaw += this.look; T.Ly += br * 0.005; T.nRoll = Math.sin(t * 0.5) * 0.03;
    // El Conde, recién caído de la armadura: una rodilla en el suelo
    if (this.d.id === 'conde' && s?.condeDown) Object.assign(T, { hy: -0.42, sPitch: 0.42, nPitch: 0.28, lx: 0.12, lz: 0.3, ly: 0.02, rx: -0.12, rz: -0.34, ry: 0.04, Lx: 0.14, Ly: -0.34, Lz: 0.3, Le: 0.6, Rx: -0.14, Ry: -0.52, Rz: 0.26, Re: 0.6 });
    else if (talking) { const q = Math.sin(t * 5), w = Math.sin(t * 2.3); T.nPitch += q * 0.05; T.Lx = 0.06 + w * 0.05; T.Ly = -0.2 + q * 0.04; T.Lz = 0.27; T.Le = 0.6; T.sYaw += w * 0.08; }
    if (this.d.id === 'alquimista' && !inTalk) { T.Rx = 0.02 + Math.sin(t * 2) * 0.08; T.Rz = 0.26 + Math.cos(t * 2) * 0.05; T.nPitch = 0.3; }
    const f = 1 - Math.exp(-8 * dt); for (const k of KEYS) this.pose[k] += (T[k] - this.pose[k]) * f;
    this.m.group.rotation.y = this.yaw; applyPose(this.m.rig, this.pose); this.m.group.updateMatrixWorld(true); for (const c of this.chains) c.update(dt, t);
    if (this.wings.length) { this.m.group.position.y = this.d.y + 0.34 + Math.sin(t * 1.9) * 0.07; this.wings.forEach((w, i) => { w.rotation.y = (i < 2 ? 1 : -1) * (0.3 + Math.abs(Math.sin(t * 13 + (i % 2) * 0.5)) * 0.6); }); }
    // El Lobo-Dragón cae del techo, y al rugir abre la boca
    if (this.beast) { const w = s?.wolfT ?? 9, k = clamp(1 - w / 0.55, 0, 1); this.m.group.position.y = this.d.y + k * 11; this.beast.update(dt, t, { glow: 0.25, fury: w < 2.4 ? 1 : 0, wings: 0, flap: 0, speed: 0, turn: 0, up: 0, gape: w > 0.9 && w < 2 ? 1 : talking ? Math.max(0, Math.sin(t * 13)) * 0.5 : 0, prone: 0 }); }
    this.weaver?.update(dt, t, talking && s!.dialog!.text.includes('Tejedora') ? 1 : 0, talking ? 0.6 : 0.15, 'teje');
    if (this.pirate) this.m.group.position.y = this.d.y + this.pirate.update(dt, t, s?.sunnyT ?? 9, this.d, this.yaw, this.pose);
    this.mouse?.update(t, talking ? 0.3 : 0); this.blinkT -= dt; if (this.blinkT < -0.13) this.blinkT = 2 + Math.random() * 3; this.m.blink(this.blinkT < 0 ? 1 : 0);
  }
}
/** Pizpireta: una marioneta que se mueve sola, a saltitos, y saluda a todo el que pasa. */
class WoodNpc {
  readonly m = { group: new THREE.Group() }; readonly d: NpcDef; private mats: THREE.MeshToonMaterial[] = []; private b: WoodBody; private t = 0; private yaw: number; private held: Record<string, number> = {}; private tick = 0;
  constructor(d: NpcDef) { this.d = d; this.yaw = d.yaw; this.b = new WoodBody(this.m.group, this.mats, 'pizpireta'); this.m.group.position.set(d.x, d.y, d.z); this.m.group.scale.setScalar(0.92); }
  update(dt: number, g: Game): void {
    const t = (this.t += dt), p = g.player.pos, d = Math.hypot(p.x - this.d.x, p.z - this.d.z), D = g.story?.dialog, talk = !!D && D.npc === this.d.id && D.shown < D.text.length, near = d < 9; this.yaw = dampAngle(this.yaw, near ? yawOf(p.x - this.d.x, p.z - this.d.z) : this.d.yaw, 6, dt); this.m.group.rotation.y = this.yaw; const q: Record<string, number> = { ...WOOD_STAND, nr: Math.sin(t * 1.6) * 0.16, y: Math.abs(Math.sin(t * 2.2)) * 0.03, Lx: -0.4, Le: -1.3, Rx: -0.4, Re: -1.3 };
    if (talk) { const s = Math.sin(t * 8); q.Lx = -1.1 + s * 0.5; q.Lz = 0.5; q.Rx = -1.1 - s * 0.5; q.Rz = -0.5; q.np = Math.sin(t * 11) * 0.12; q.y = Math.abs(Math.sin(t * 7)) * 0.07; } else if (near && d > 3) { q.Rx = -2.6; q.Rz = -0.4; q.Re = -0.3 + Math.sin(t * 9) * 0.4; } if ((this.tick -= dt) <= 0) { this.tick = 0.08; this.held = q; } this.b.pose(this.held, 22, dt); for (const e of this.b.eyes) e.scale.y = t % 3.4 < 0.12 ? 0.12 : 1.35;
  }
}
export class NpcsView {
  private list: (NpcView | GelView | GrumView | ParrotView | WoodNpc)[];
  constructor(scene: THREE.Scene, g: Game) { this.list = g.level.npcs.map((d) => (d.look === 'grum' ? new GrumView(d) : d.look === 'loro' ? new ParrotView(d) : d.look === 'pizpireta' ? new WoodNpc(d) : d.look.startsWith('gel:') ? new GelView(d) : new NpcView(d))); for (const n of this.list) scene.add(n.m.group); }
  private frame = 0; private owed = new Map<NpcView | GelView | GrumView | ParrotView | WoodNpc, number>();
  update(dt: number, g: Game, sight?: (p: { x: number; y: number; z: number }, r: number, d: number) => boolean): void { this.frame++; for (const [i, n] of this.list.entries()) { const here = !g.story || g.story.present(n.d), d = here ? Math.hypot(n.d.x - g.player.pos.x, n.d.z - g.player.pos.z) : 999; const see = d < 60 && (!sight || sight(n.m.group.position, 2, d)); n.m.group.visible = see; if (!see) continue; detail(n.m.group, d);
    const every = d > 40 ? 4 : d > 22 ? 2 : 1, o = (this.owed.get(n) ?? 0) + dt; if ((this.frame + i) % every) { this.owed.set(n, o); continue; } this.owed.set(n, 0); n.update(o, g); } }
}
