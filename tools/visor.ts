// Visor de modelos para desarrollo: pnpm dev → /tools/visor.html
import * as THREE from 'three';
import { LOOKS } from '../src/data/looks.ts';
import { buildHumanoid, buildShield, buildSword } from '../src/render/humanoid.ts';
import { applyPose, REST, type Pose } from '../src/render/pose.ts';
import { Chain } from '../src/render/springs.ts';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe3ea');
scene.add(new THREE.HemisphereLight('#ffffff', '#b8a99a', 1.5)); const sun = new THREE.DirectionalLight('#fff4e0', 2.2); sun.position.set(2, 4, 4); scene.add(sun);
const cam = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.1, 50);
const models: { m: ReturnType<typeof buildHumanoid>; ch: Chain[] }[] = [];
function add(look: keyof typeof LOOKS, x: number, yaw: number, pose: Partial<Pose> = {}, y = 0) {
  const m = buildHumanoid(LOOKS[look]); m.group.position.set(x, y, 0); m.group.rotation.y = yaw; scene.add(m.group);
  if (look === 'espadachin') { m.rig.bones.handR.add(buildSword().group); }
  applyPose(m.rig, { ...REST, ...pose }); m.group.updateMatrixWorld(true);
  const o = { gravity: 26, drag: 2.3, back: 0.12, flutter: 1 };
  const ch = [new Chain(m.rig, ['capeL1', 'capeL2', 'capeL3', 'capeL4'], o), new Chain(m.rig, ['capeR1', 'capeR2', 'capeR3', 'capeR4'], o), new Chain(m.rig, ['scarfL1', 'scarfL2', 'scarfL3'], o), new Chain(m.rig, ['scarfR1', 'scarfR2', 'scarfR3'], o)];
  for (let i = 0; i < 90; i++) for (const c of ch) c.update(1 / 60, i / 60);
  models.push({ m, ch });
  return m;
}
const view = (x: number, y: number, z: number, tx = 0, ty = 0.9, tz = 0) => { cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); r.render(scene, cam); };
Object.assign(window, { V: { add, view, scene, THREE, clear() { for (const k of models) scene.remove(k.m.group); models.length = 0; }, shield: buildShield } });
