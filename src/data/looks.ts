import type { Look } from '../render/humanoid.ts';
import { FAMILIES } from '../render/skeleton.ts';

export const LOOKS = {
  // Colores del Espadachín de RE·IMAGE.
  espadachin: {
    face: { jaw: 0.95, chin: 1.1, cheek: 0.75, eye: { tilt: 0.2, h: 1.04, w: 1.04 }, brow: { thick: 1.12, tilt: 0.27, color: '#141830' }, mouth: { curve: 0.0002, smirk: 0.6 }, lips: 0.25 },
    family: FAMILIES.media, skin: '#f2d3b1', hair: '#1d2340', hairLight: '#2c3566', eyes: '#3b6fd4',
    torso: '#3b4a8a', trim: '#d9b25f', belt: '#2b3770', pants: '#232a4d', boots: '#4a3526', cuff: '#6b4f33', glove: '#f2d3b1',
    cape: '#c23a4a', capeIn: '#7a1c33', scarf: '#ff5a5f', hairStyle: 'spiky',
  },
  tirador: {
    family: FAMILIES.menuda, skin: '#2a2030', hair: '#2a2030', hairLight: '#2a2030', eyes: '#ffc95c',
    torso: '#5b3f78', trim: '#c5a059', belt: '#33234a', pants: '#2c2340', boots: '#241a30', cuff: '#c5a059', glove: '#2a2030', hood: '#46305f', hairStyle: 'hood',
  },
  // --- Compañeros (colores de RE·IMAGE) ---
  maga: {
    face: { jaw: 0.86, chin: 0.7, cheek: 0.35, long: 0.97, nose: 0.68, noseW: 0.8, lips: 1, eye: { tilt: 0.16, h: 1.3, w: 1.1 }, brow: { thick: 0.66, tilt: 0.16, arch: 0.008, color: '#8f86c0' }, mouth: { w: 0.88, curve: 0.0022 }, marks: ['colorete'] },
    family: { ...FAMILIES.media, height: 0.97, shoulder: 0.15, girth: 0.88 }, skin: '#f6dcc0', hair: '#d9d2ff', hairLight: '#f0ebff', eyes: '#8a5cf0', lashes: true,
    torso: '#4a3a9a', trim: '#a98bff', belt: '#ffd27a', pants: '#2a1f4a', boots: '#2a1f4a', cuff: '#4a3a9a', glove: '#f6dcc0', hairStyle: 'long', robe: 1, hat: { kind: 'witch', color: '#2e2a6a', band: '#ffd27a' },
  },
  artificiero: {
    face: { jaw: 1.09, chin: 1.35, cheek: 1.2, nose: 1.06, noseW: 1.14, eye: { tilt: 0.12, h: 0.86 }, brow: { thick: 1.5, tilt: 0.2, arch: 0.003 }, mouth: { w: 1.18, curve: 0.0014, smirk: 1.5 }, lips: 0.3, marks: ['cicatriz', 'barba'] },
    family: FAMILIES.robusta, skin: '#e8c09a', hair: '#8a3a1a', hairLight: '#b0522a', eyes: '#c9822a',
    torso: '#7a4a2a', trim: '#ff8a3a', belt: '#2a1a10', pants: '#4a3a34', boots: '#2a2a30', cuff: '#5a3a22', glove: '#3a2a24', hairStyle: 'messy', goggles: '#c9a227', scarf: '#ff8a3a', strap: '#4a2a16',
  },
  alquimista: {
    face: { jaw: 0.86, chin: 1.05, long: 1.05, cheek: 1.25, nose: 1.24, noseW: 0.88, eye: { tilt: 0.1, h: 0.84, w: 1.02 }, brow: { thick: 0.78, tilt: 0.1, arch: 0.007 }, mouth: { w: 1, curve: -0.0004, smirk: -0.8 }, lips: 0.3, marks: ['pecas'] },
    family: FAMILIES.media, skin: '#efd0ac', hair: '#5a4632', hairLight: '#7a6246', eyes: '#3fae5a',
    torso: '#2f6b4a', trim: '#c9a24a', belt: '#1f4a34', pants: '#3a332c', boots: '#3a2a20', cuff: '#1f4a34', glove: '#5a4430', hairStyle: 'messy', goggles: '#c98a3a', robe: 0.35, strap: '#5a3a22',
  },
  dura: {
    face: { jaw: 1.14, chin: 0.6, long: 0.92, nose: 1.1, noseW: 1.4, eye: { tilt: 0.05, h: 0.96 }, brow: { thick: 1.4, tilt: 0.1 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.robusta, height: 0.76, girth: 1.42, head: 1.16, shoulder: 0.205 }, skin: '#eab98e', hair: '#8a4a2a', hairLight: '#a85f38', eyes: '#5a7a4a',
    torso: '#4a6a8a', trim: '#c9a227', belt: '#3a2a20', pants: '#4a3a30', boots: '#3a2a24', cuff: '#6a4a34', glove: '#eab98e', hairStyle: 'long', beard: '#8a4a2a', hat: { kind: 'guard', color: '#c9a227', band: '#7a5a1a' }, apron: '#6a4a34',
  },
  orco: {
    face: { jaw: 1.24, chin: 1.5, cheek: 1.5, nose: 0.85, noseW: 1.75, eye: { tilt: 0.24, h: 0.68 }, brow: { thick: 1.7, tilt: 0.36, arch: 0 }, mouth: { w: 1.4, curve: -0.003 }, lips: 0.4 },
    family: { ...FAMILIES.robusta, height: 1.12, girth: 1.5, head: 1.04, shoulder: 0.225 }, skin: '#8fae78', hair: '#2f2a26', hairLight: '#4a403a', eyes: '#c23a2a',
    torso: '#6a4a34', trim: '#a08a6a', belt: '#2f221a', pants: '#4a3a2c', boots: '#33261e', cuff: '#8a7a68', glove: '#8fae78', hairStyle: 'short', vest: '#4f3726', strap: '#2f221a',
  },
  caudillo: {
    face: { jaw: 1.28, chin: 1.4, cheek: 1.6, nose: 0.95, noseW: 1.75, eye: { tilt: 0.28, h: 0.64 }, brow: { thick: 2, tilt: 0.42, arch: 0 }, mouth: { w: 1.4, curve: -0.003 }, marks: ['cicatriz'] },
    family: { ...FAMILIES.robusta, height: 1.12, girth: 1.62, head: 1, shoulder: 0.245 }, skin: '#7a9a6a', hair: '#8a2a22', hairLight: '#b04430', eyes: '#ffb03a',
    torso: '#3f3a44', trim: '#c9a227', belt: '#2a1a14', pants: '#3f2f2a', boots: '#2a2024', cuff: '#c9a227', glove: '#7a9a6a', hairStyle: 'messy', vest: '#55505c', cape: '#7a1c1c', capeIn: '#4a1010', beard: '#8a2a22',
  },
  elvira: {
    face: { jaw: 0.9, chin: 1, long: 1.05, cheek: 1.4, nose: 1.15, eye: { tilt: 0.06, h: 0.82 }, brow: { thick: 0.7, tilt: 0.02, arch: 0.007 }, mouth: { curve: -0.001 }, lips: 0.55, marks: ['arrugas'] },
    family: { ...FAMILIES.alta, girth: 0.94 }, skin: '#ecc8a8', hair: '#8a8088', hairLight: '#c8c0c4', eyes: '#7a6a9a', old: true, lashes: true,
    torso: '#5a5470', trim: '#c9b48a', belt: '#7a5a3a', pants: '#3a3448', boots: '#3a2c28', cuff: '#5a5470', glove: '#ecc8a8', hairStyle: 'bun', robe: 0.85, scarf: '#a8586a',
  },
  // --- Vecinos de Brisaclara ---
  nela: {
    face: { jaw: 0.98, chin: 0.9, cheek: 1.3, nose: 1.05, noseW: 1.15, eye: { tilt: -0.02, h: 0.8 }, brow: { thick: 0.75, tilt: -0.06, arch: 0.007, color: '#a8a8b4' }, mouth: { curve: 0.003 }, lips: 0.4, marks: ['arrugas', 'colorete'] },
    family: { ...FAMILIES.menuda, height: 0.88 }, skin: '#eccbaa', hair: '#d8d8e0', hairLight: '#f2f2f6', eyes: '#6a7a9a', old: true,
    torso: '#a86a8a', trim: '#f2e2c8', belt: '#7a4a64', pants: '#6a5a6a', boots: '#5a4636', cuff: '#a86a8a', glove: '#eccbaa', hairStyle: 'bun', robe: 0.9, apron: '#f2e8d8',
  },
  panadero: {
    face: { jaw: 1.16, chin: 0.8, cheek: 1.2, noseW: 1.4, eye: { tilt: 0.02, h: 0.9 }, brow: { thick: 1.4, tilt: 0.02, arch: 0.006 }, mouth: { w: 1.2, curve: 0.003 }, marks: ['colorete'] },
    family: { ...FAMILIES.robusta, girth: 1.34 }, skin: '#f0c8a0', hair: '#7a4a2a', hairLight: '#8a5a34', eyes: '#6a4a2a',
    torso: '#c86a4a', trim: '#f6ecd8', belt: '#8a4a34', pants: '#6a5a4a', boots: '#4a3526', cuff: '#f0c8a0', glove: '#f0c8a0', hairStyle: 'short', beard: '#7a4a2a', apron: '#fbf6ea', hat: { kind: 'baker', color: '#ffffff', band: '#f2eee2' },
  },
  guardia: {
    face: { jaw: 1.06, chin: 1.3, nose: 1.15, eye: { tilt: 0.12, h: 0.8 }, brow: { thick: 1.25, tilt: 0.22, arch: 0.002 }, mouth: { curve: -0.0014 }, lips: 0.25, marks: ['barba'] },
    family: { ...FAMILIES.alta, girth: 1.08, shoulder: 0.185 }, skin: '#e6bd96', hair: '#4a3a34', hairLight: '#5a4a40', eyes: '#4a7a9a',
    torso: '#5a6a8a', trim: '#c5a059', belt: '#3a2a24', pants: '#3a4256', boots: '#2f2a2e', cuff: '#8a96a8', glove: '#5a4a40', hairStyle: 'short', vest: '#8a96a8', hat: { kind: 'guard', color: '#8a96a8', band: '#7a1c33' }, cape: '#7a1c33', capeIn: '#5a1426',
  },
  lenadora: {
    face: { jaw: 0.93, chin: 0.8, cheek: 0.45, nose: 0.75, noseW: 0.9, lips: 0.75, eye: { tilt: 0.15, h: 1.02 }, brow: { thick: 0.95, tilt: 0.16 }, mouth: { w: 1.05, curve: 0.0022 }, marks: ['pecas'] },
    family: { ...FAMILIES.media, shoulder: 0.175, girth: 1.04 }, skin: '#e2b48c', hair: '#8a4a2a', hairLight: '#b0683c', eyes: '#4a9a5a', lashes: true,
    torso: '#4a8a5a', trim: '#e8d8b0', belt: '#5a3a24', pants: '#5a4a3a', boots: '#4a3526', cuff: '#5a3a24', glove: '#7a5a3a', hairStyle: 'long', vest: '#7a5236',
  },
} satisfies Record<string, Look>;
