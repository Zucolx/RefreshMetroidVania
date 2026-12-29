import type { Look } from '../render/humanoid.ts';
import { FAMILIES } from '../render/skeleton.ts';

export const LOOKS = {
  // Colores del Espadachín de RE·IMAGE.
  espadachin: {
    face: { jaw: 1.02, chin: 1.2, eye: { tilt: 0.17 }, brow: { thick: 1.05, tilt: 0.24, color: '#141830' }, mouth: { curve: 0.0006, smirk: 0.5 }, lips: 0.1 },
    family: FAMILIES.media, skin: '#f8dcc4', hair: '#1d2340', hairLight: '#2c3566', eyes: '#3b6fd4',
    torso: '#3b4a8a', trim: '#d9b25f', belt: '#2b3770', pants: '#232a4d', boots: '#4a3526', cuff: '#6b4f33', glove: '#f8dcc4',
    cape: '#c23a4a', capeIn: '#7a1c33', scarf: '#ff5a5f', hairStyle: 'spiky',
  },
  tirador: {
    family: FAMILIES.menuda, skin: '#2a2030', hair: '#2a2030', hairLight: '#2a2030', eyes: '#ffc95c',
    torso: '#5b3f78', trim: '#c5a059', belt: '#33234a', pants: '#2c2340', boots: '#241a30', cuff: '#c5a059', glove: '#2a2030', hood: '#46305f', hairStyle: 'hood',
  },
  // --- Compañeros (colores de RE·IMAGE) ---
  maga: {
    face: { jaw: 0.9, chin: 0.7, nose: 0.75, noseW: 0.88, lips: 0.55, eye: { tilt: 0.12, h: 1.12, w: 1.06 }, brow: { thick: 0.62, tilt: 0.12, arch: 0.007, color: '#9a90cc' }, mouth: { w: 0.85, curve: 0.0024 }, marks: ['colorete'] },
    family: { ...FAMILIES.media, height: 0.97, shoulder: 0.15, girth: 0.88 }, skin: '#fce6d8', hair: '#d9d2ff', hairLight: '#f0ebff', eyes: '#8a5cf0', lashes: true,
    torso: '#4a3a9a', trim: '#a98bff', belt: '#ffd27a', pants: '#2a1f4a', boots: '#2a1f4a', cuff: '#4a3a9a', glove: '#fce6d8', hairStyle: 'long', robe: 1, hat: { kind: 'witch', color: '#2e2a6a', band: '#ffd27a' },
  },
  artificiero: {
    face: { jaw: 1.08, chin: 1.6, nose: 1.05, noseW: 1.2, eye: { tilt: 0.1, h: 0.88 }, brow: { thick: 1.45, tilt: 0.16, arch: 0.003 }, mouth: { w: 1.2, curve: 0.0018, smirk: 1.4 }, lips: 0.05, marks: ['cicatriz'] },
    family: FAMILIES.robusta, skin: '#efc8a8', hair: '#8a3a1a', hairLight: '#b0522a', eyes: '#c9822a',
    torso: '#7a4a2a', trim: '#ff8a3a', belt: '#2a1a10', pants: '#4a3a34', boots: '#2a2a30', cuff: '#5a3a22', glove: '#3a2a24', hairStyle: 'messy', goggles: '#c9a227', scarf: '#ff8a3a', strap: '#4a2a16',
  },
  alquimista: {
    face: { jaw: 0.96, long: 1.03, nose: 1.15, noseW: 0.95, eye: { tilt: 0.06, h: 0.9 }, brow: { thick: 0.85, tilt: 0.06, arch: 0.006 }, mouth: { curve: 0.0008, smirk: -0.8 }, lips: 0.1, marks: ['pecas'] },
    family: FAMILIES.media, skin: '#f5d8c0', hair: '#5a4632', hairLight: '#7a6246', eyes: '#3fae5a',
    torso: '#2f6b4a', trim: '#c9a24a', belt: '#1f4a34', pants: '#3a332c', boots: '#3a2a20', cuff: '#1f4a34', glove: '#5a4430', hairStyle: 'messy', goggles: '#c98a3a', robe: 0.35, strap: '#5a3a22',
  },
  dura: {
    face: { jaw: 1.04, chin: 0, long: 0.94, nose: 1.05, noseW: 1.5, eye: { tilt: 0.04, h: 0.95 }, brow: { thick: 1.4, tilt: 0.08 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.robusta, height: 0.76, girth: 1.42, head: 1.16, shoulder: 0.205 }, skin: '#eab98e', hair: '#8a4a2a', hairLight: '#a85f38', eyes: '#5a7a4a',
    torso: '#4a6a8a', trim: '#c9a227', belt: '#3a2a20', pants: '#4a3a30', boots: '#3a2a24', cuff: '#6a4a34', glove: '#eab98e', hairStyle: 'long', beard: '#8a4a2a', hat: { kind: 'guard', color: '#c9a227', band: '#7a5a1a' }, apron: '#6a4a34',
  },
  orco: {
    face: { jaw: 1.14, chin: 1.8, nose: 0.75, noseW: 1.9, ear: 0.6, eye: { tilt: 0.24, h: 0.62 }, brow: { thick: 1.7, tilt: 0.34, arch: 0 }, mouth: { w: 1.5, curve: -0.003 }, lips: 0.1 },
    family: { ...FAMILIES.robusta, height: 1.12, girth: 1.5, head: 1.04, shoulder: 0.225 }, skin: '#8fae78', hair: '#2f2a26', hairLight: '#4a403a', eyes: '#c23a2a',
    torso: '#6a4a34', trim: '#a08a6a', belt: '#2f221a', pants: '#4a3a2c', boots: '#33261e', cuff: '#8a7a68', glove: '#8fae78', hairStyle: 'short', vest: '#4f3726', strap: '#2f221a',
  },
  caudillo: {
    face: { jaw: 1.14, chin: 0.5, nose: 0.85, noseW: 1.9, ear: 0.6, eye: { tilt: 0.28, h: 0.58 }, brow: { thick: 2, tilt: 0.4, arch: 0 }, mouth: { w: 1.4, curve: -0.003 }, marks: ['cicatriz'] },
    family: { ...FAMILIES.robusta, height: 1.12, girth: 1.62, head: 1, shoulder: 0.245 }, skin: '#7a9a6a', hair: '#8a2a22', hairLight: '#b04430', eyes: '#ffb03a',
    torso: '#3f3a44', trim: '#c9a227', belt: '#2a1a14', pants: '#3f2f2a', boots: '#2a2024', cuff: '#c9a227', glove: '#7a9a6a', hairStyle: 'messy', vest: '#55505c', cape: '#7a1c1c', capeIn: '#4a1010', beard: '#8a2a22',
  },
  elvira: {
    face: { jaw: 0.92, long: 1.03, nose: 1.1, eye: { tilt: 0.02, h: 0.8 }, brow: { thick: 0.7, tilt: -0.02, arch: 0.007 }, mouth: { curve: 0.0006 }, lips: 0.35, marks: ['arrugas'] },
    family: { ...FAMILIES.alta, girth: 0.94 }, skin: '#ecc8a8', hair: '#8a8088', hairLight: '#c8c0c4', eyes: '#7a6a9a', old: true, lashes: true,
    torso: '#5a5470', trim: '#c9b48a', belt: '#7a5a3a', pants: '#3a3448', boots: '#3a2c28', cuff: '#5a5470', glove: '#ecc8a8', hairStyle: 'bun', robe: 0.85, scarf: '#a8586a',
  },
  // --- Pantano (colores de RE·IMAGE) ---
  rosa: {
    face: { jaw: 0.96, chin: 0.2, long: 0.95, nose: 0.42, noseW: 0.8, ear: 0.4, lips: 0.45, eye: { tilt: 0.05, h: 1.16, w: 1.12 }, brow: { thick: 0.7, tilt: 0.02, arch: 0.008, color: '#6a3a24' }, mouth: { w: 0.95, curve: 0.003 }, marks: ['colorete'] },
    family: { ...FAMILIES.media, height: 0.92, shoulder: 0.15, girth: 0.94 }, skin: '#ff9ecb', hair: '#7a4a2a', hairLight: '#a06a40', eyes: '#c0307a', lashes: true,
    torso: '#f6f3f8', trim: '#f6f3f8', belt: '#3f6fb0', pants: '#3f6fb0', boots: '#ff8ac0', cuff: '#ff9ecb', glove: '#ff9ecb', hairStyle: 'long', overalls: true,
  },
  metal: {
    face: { jaw: 1, chin: 0.7, long: 0.97, nose: 0.5, noseW: 0.9, ear: 0.4, lips: 0.12, eye: { tilt: 0.08, h: 1.08, w: 1.08 }, brow: { thick: 0.95, tilt: 0.08, arch: 0.006, color: '#1c1c24' }, mouth: { w: 1, curve: 0.0026 }, marks: ['colorete'] },
    family: { ...FAMILIES.media, height: 0.98, shoulder: 0.166 }, skin: '#b4c0d2', hair: '#1c1c24', hairLight: '#3a3a4a', eyes: '#caa41a',
    torso: '#ffd23a', trim: '#ffd23a', belt: '#3f6fb0', pants: '#3f6fb0', boots: '#b4c0d2', cuff: '#b4c0d2', glove: '#b4c0d2', hairStyle: 'messy', tee: true, vest: '#2c3a66',
  },
  juncia: {
    face: { jaw: 0.98, chin: 1, nose: 1.25, noseW: 1.15, eye: { tilt: -0.02, h: 0.7 }, brow: { thick: 0.95, tilt: 0.06, arch: 0.004, color: '#c8c8c0' }, mouth: { curve: 0.0002, smirk: 0.8 }, lips: 0.15, marks: ['arrugas', 'pecas'] },
    family: { ...FAMILIES.media, height: 0.9, girth: 1.1 }, skin: '#c89a72', hair: '#c8c8c0', hairLight: '#e8e8e0', eyes: '#4a8a7a', old: true,
    torso: '#5a7a5a', trim: '#d8c88a', belt: '#5a4430', pants: '#4a5248', boots: '#3a342a', cuff: '#4a6a4e', glove: '#c89a72', hairStyle: 'bun', robe: 0.45, scarf: '#c5a059', hat: { kind: 'witch', color: '#a8945a', band: '#7a1c33' },
  },
  goblin: {
    face: { jaw: 1.12, chin: 0, long: 0.88, nose: 0.6, noseW: 1.6, ear: 0.2, eye: { tilt: 0.22, h: 0.9, w: 1.16 }, brow: { thick: 1.1, tilt: 0.3, arch: 0, color: '#4a5a24' }, mouth: { w: 1.7, curve: 0.004 }, lips: 0.05 },
    family: { ...FAMILIES.menuda, height: 0.76, girth: 1.08, head: 1.3, shoulder: 0.15 }, skin: '#9cc254', hair: '#5a7a2c', hairLight: '#7a9a3c', eyes: '#ffc02a',
    torso: '#7a5a3e', trim: '#c8a86a', belt: '#3a2a1e', pants: '#5a4630', boots: '#7aa040', cuff: '#9cc254', glove: '#9cc254', hairStyle: 'short', bald: true, vest: '#5a4030',
  },
  // --- Claro de las hadas (colores de RE·IMAGE) ---
  esgrimista: {
    face: { jaw: 0.9, chin: 1, long: 1.04, nose: 1.05, noseW: 0.85, ear: 1.9, eye: { tilt: 0.2, h: 0.84, w: 1.02 }, brow: { thick: 0.8, tilt: 0.2, arch: 0.004 }, mouth: { curve: 0.0006, smirk: 0.9 }, lips: 0.16 },
    family: { ...FAMILIES.alta, girth: 0.92, shoulder: 0.165 }, skin: '#f0caa8', hair: '#2c2448', hairLight: '#463a6c', eyes: '#3a9ad0',
    torso: '#f2f0ee', trim: '#c5a059', belt: '#c8304a', pants: '#2f2a44', boots: '#241c34', cuff: '#c8304a', glove: '#f2f0ee', hairStyle: 'tail', scarf: '#c8304a',
  },
  // --- Fragua enana y Volcán (colores de RE·IMAGE) ---
  lobodragon: {
    face: { jaw: 1.1, chin: 0.6, long: 1.02, nose: 0.1, noseW: 1, ear: 0.1, eye: { tilt: 0.26, h: 0.94, w: 1.1, slit: true }, brow: { thick: 1.5, tilt: 0.34, arch: 0.002, color: '#8a2014' }, mouth: { w: 0.5, curve: -0.001 }, lips: 0 },
    family: FAMILIES.fiera, skin: '#eab48c', hair: '#d83a2a', hairLight: '#ea5a3e', eyes: '#ffb000',
    torso: '#3a2a30', trim: '#5a4450', belt: '#ff7a3a', pants: '#2a2026', boots: '#1a1214', cuff: '#eab48c', glove: '#eab48c', hairStyle: 'messy', beast: true,
  },
  brok: {
    face: { jaw: 1.06, chin: 0, long: 0.95, nose: 1.35, noseW: 1.7, eye: { tilt: 0.02, h: 0.82 }, brow: { thick: 1.9, tilt: 0.12, color: '#c8c2bc' }, marks: ['arrugas', 'cicatriz'] },
    family: { ...FAMILIES.robusta, height: 0.8, girth: 1.56, head: 1.16, shoulder: 0.222 }, skin: '#d89a70', hair: '#b8b0aa', hairLight: '#e0dad4', eyes: '#5a4a3a', old: true,
    torso: '#6a3a2a', trim: '#c9a227', belt: '#2a1c16', pants: '#3f332e', boots: '#2a2220', cuff: '#5a4030', glove: '#4a3a30', hairStyle: 'messy', beard: '#c8c2bc', apron: '#4a3428', goggles: '#c9a227',
  },
  runa: {
    face: { jaw: 1, chin: 0, long: 0.93, nose: 0.85, noseW: 1.35, lips: 0.4, eye: { tilt: 0.06, h: 1.08, w: 1.05 }, brow: { thick: 1, tilt: 0.02, arch: 0.007 }, mouth: { curve: 0.0028 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.robusta, height: 0.74, girth: 1.3, head: 1.18, shoulder: 0.19 }, skin: '#eebd92', hair: '#e8a23a', hairLight: '#ffc862', eyes: '#c0602a', lashes: true,
    torso: '#c85a2a', trim: '#ffd27a', belt: '#4a2a1a', pants: '#5a3a2a', boots: '#3a2620', cuff: '#8a3a1a', glove: '#7a5a3a', hairStyle: 'long', apron: '#8a6a4a', scarf: '#ffb347',
  },
  tolva: {
    face: { jaw: 1.04, chin: 0, long: 0.94, nose: 1.2, noseW: 1.5, eye: { tilt: 0.02, h: 1.05 }, brow: { thick: 1.3, tilt: -0.04 }, mouth: { w: 1.1, curve: 0.002, smirk: 1 }, marks: ['pecas'] },
    family: { ...FAMILIES.robusta, height: 0.76, girth: 1.36, head: 1.15, shoulder: 0.2 }, skin: '#e8b084', hair: '#a8481e', hairLight: '#c8683a', eyes: '#4a7a8a',
    torso: '#4a5a6a', trim: '#c9a227', belt: '#2f241c', pants: '#4a4038', boots: '#30261f', cuff: '#5a4a3a', glove: '#e8b084', hairStyle: 'short', beard: '#b8542a', hat: { kind: 'guard', color: '#d8a020', band: '#5a4a2a' }, strap: '#3f2c20',
  },
  salmuera: {
    face: { jaw: 1.02, chin: 0, long: 0.99, nose: 1.05, noseW: 1.2, lips: 0.4, eye: { tilt: 0.05, h: 0.9 }, brow: { thick: 1.3, tilt: 0.04, color: '#e8e0d0' }, mouth: { w: 1.1, smirk: 1 }, marks: ['arrugas', 'pecas'] },
    family: { ...FAMILIES.robusta, height: 0.97, girth: 1.14, head: 1.04, shoulder: 0.2 }, skin: '#b87850', hair: '#e8e0d0', hairLight: '#ffffff', eyes: '#3a8a9a', lashes: true,
    torso: '#4a8290', trim: '#f4ecd8', belt: '#5a3a26', pants: '#6a5a4a', boots: '#4a3428', cuff: '#f4ecd8', glove: '#a87850', hairStyle: 'long', apron: '#e8dcc0', scarf: '#d8704a', strap: '#5a3a26',
  },
  caliza: {
    face: { jaw: 0.96, chin: 0, long: 1.02, nose: 0.95, lips: 0.3, eye: { tilt: 0.02, h: 1.12, w: 1.06 }, brow: { thick: 1, tilt: -0.06, arch: 0.006 }, mouth: { curve: 0.002 }, marks: ['pecas'] },
    family: { ...FAMILIES.media, height: 0.93, girth: 0.92 }, skin: '#e8b890', hair: '#7a4a3a', hairLight: '#a86a50', eyes: '#5a7a4a',
    torso: '#c8a468', trim: '#7a5a3a', belt: '#5a4030', pants: '#8a7450', boots: '#5a4230', cuff: '#a88850', glove: '#8a6a48', hairStyle: 'messy', goggles: '#c5a059', scarf: '#7ab0a8', strap: '#5a4030',
  },
  cocinero: {
    face: { jaw: 1.08, chin: 0, long: 0.94, nose: 1.15, noseW: 1.8, eye: { tilt: -0.02, h: 0.9 }, brow: { thick: 1.5, tilt: -0.06, color: '#d8d8e0' }, mouth: { curve: 0.0024 }, marks: ['colorete'] },
    family: { ...FAMILIES.robusta, height: 0.75, girth: 1.66, head: 1.17, shoulder: 0.205 }, skin: '#ecb890', hair: '#d8d8e0', hairLight: '#ffffff', eyes: '#6a5a4a',
    torso: '#8a8a5a', trim: '#f0e8d4', belt: '#4a3a2a', pants: '#5a4a3a', boots: '#3a2c24', cuff: '#8a8a5a', glove: '#ecb890', hairStyle: 'short', beard: '#d8d8e0', apron: '#f4eee0', hat: { kind: 'baker', color: '#ffffff', band: '#e8e0cc' },
  },
  // --- Puerto Salitre (colores de RE·IMAGE): los ahogados, de piel azul y ojos que brillan, y los vecinos ---
  pirata: {
    face: { jaw: 1.06, chin: 1, long: 1.02, nose: 1.1, noseW: 1.2, eye: { tilt: 0.16, h: 0.86 }, brow: { thick: 1.4, tilt: 0.26, color: '#2a3048' }, mouth: { w: 1.4, curve: 0.0026, smirk: 1 }, lips: 0.05, marks: ['cicatriz'] },
    family: { ...FAMILIES.media, girth: 1.02 }, skin: '#7fb4e0', hair: '#2a3048', hairLight: '#3e4a6a', eyes: '#c8f0ff',
    torso: '#d8dce8', trim: '#a83a4a', belt: '#a83a4a', pants: '#2a3048', boots: '#3a2c2a', cuff: '#d8dce8', glove: '#7fb4e0', hairStyle: 'messy', stripes: '#3a4a78', peg: '#8a6a44', hat: { kind: 'tricornio', color: '#1a1c2a', band: '#3a4a78' },
  },
  contramaestre: {
    face: { jaw: 1.12, chin: 0.4, nose: 1.15, noseW: 1.5, eye: { tilt: 0.2, h: 0.76 }, brow: { thick: 1.8, tilt: 0.32, color: '#2a3048' }, mouth: { w: 1.4, curve: -0.001 }, marks: ['cicatriz'] },
    family: { ...FAMILIES.robusta, girth: 1.34 }, skin: '#6fa4d4', hair: '#2a3048', hairLight: '#3e4a6a', eyes: '#c8f0ff',
    torso: '#c8ccd8', trim: '#c9a227', belt: '#5a3a6a', pants: '#2a3048', boots: '#2a2226', cuff: '#c9a227', glove: '#6fa4d4', hairStyle: 'messy', stripes: '#7a2c40', beard: '#2a2c3a', patch: '#1a1c2a', vest: '#4a2a3a', peg: '#8a6a44', hat: { kind: 'tricornio', color: '#1a1c2a', band: '#c9a227' },
  },
  canonero: {
    face: { jaw: 1.12, chin: 0, nose: 1.1, noseW: 1.6, eye: { tilt: 0.1, h: 0.8 }, brow: { thick: 1.6, tilt: 0.2, color: '#2a3048' }, mouth: { w: 1.3, curve: -0.001 } },
    family: { ...FAMILIES.robusta, girth: 1.3, height: 0.98 }, skin: '#7fb4e0', hair: '#2a3048', hairLight: '#3e4a6a', eyes: '#c8f0ff',
    torso: '#c8ccd8', trim: '#5a3a6a', belt: '#5a3a6a', pants: '#2a3048', boots: '#3a2c2a', cuff: '#7fb4e0', glove: '#7fb4e0', hairStyle: 'short', hat: { kind: 'tricornio', color: '#1a1c2a', band: '#5a3a6a' },
  },
  capitan: {
    face: { jaw: 1.04, chin: 1.2, long: 1.04, nose: 1.25, noseW: 1.1, eye: { tilt: 0.2, h: 0.86 }, brow: { thick: 1.6, tilt: 0.3, color: '#2a2c3a' }, mouth: { w: 1.4, curve: 0.0024, smirk: 1.6 }, lips: 0.05, marks: ['cicatriz'] },
    family: { ...FAMILIES.alta, girth: 1.12, shoulder: 0.19 }, skin: '#7fb4e0', hair: '#2a2c3a', hairLight: '#44485e', eyes: '#c8f0ff',
    torso: '#3a2a5a', trim: '#c9a227', belt: '#c9a227', pants: '#2a3048', boots: '#241c22', cuff: '#c9a227', glove: '#7fb4e0', hairStyle: 'long', beard: '#2a2c3a', jabot: '#e8e0c8', peg: '#8a6a44', hat: { kind: 'tricornio', color: '#1a1c2a', band: '#c9a227' },
  },
  vigia: {
    face: { jaw: 1.02, chin: 0.8, nose: 1.05, noseW: 1.2, eye: { tilt: 0, h: 0.94 }, brow: { thick: 1.2, tilt: -0.12, arch: 0.005 }, mouth: { curve: -0.0012 }, lips: 0.1, marks: ['pecas'] },
    family: { ...FAMILIES.media, girth: 1.02 }, skin: '#d8a078', hair: '#2a2a3a', hairLight: '#40405a', eyes: '#3a7a9a',
    torso: '#3a5a7a', trim: '#f4ecd8', belt: '#4a3a2a', pants: '#5a5a5e', boots: '#3a2e28', cuff: '#3a5a7a', glove: '#d8a078', hairStyle: 'short', scarf: '#c8553f', hat: { kind: 'gorra', color: '#f4ecd8', band: '#2f4a66' },
  },
  marea: {
    face: { jaw: 0.95, chin: 0.4, long: 1.02, nose: 0.98, eye: { tilt: 0.04, h: 0.9 }, brow: { thick: 0.75, tilt: 0.02, arch: 0.007, color: '#a8a8b8' }, mouth: { curve: 0.0014 }, lips: 0.4, marks: ['arrugas'] },
    family: { ...FAMILIES.alta, height: 0.96, girth: 1.02 }, skin: '#e2b088', hair: '#d8d8e0', hairLight: '#ffffff', eyes: '#2a7a8a', old: true, lashes: true,
    torso: '#3a7aa8', trim: '#f4ecd8', belt: '#c5a059', pants: '#2f4a66', boots: '#4a3a34', cuff: '#f4ecd8', glove: '#e2b088', hairStyle: 'long', robe: 0.85, scarf: '#f0c8a0',
  },
  bruno: {
    face: { jaw: 1.08, chin: 0, long: 0.98, nose: 1.4, noseW: 1.6, eye: { tilt: -0.02, h: 0.74 }, brow: { thick: 1.7, tilt: 0.02, color: '#e8e4dc' }, mouth: { w: 1.1 }, marks: ['arrugas', 'colorete'] },
    family: { ...FAMILIES.robusta, height: 0.94, girth: 1.26 }, skin: '#c8865e', hair: '#e8e4dc', hairLight: '#ffffff', eyes: '#4a7a8a', old: true,
    torso: '#8a6a4a', trim: '#e8dcc0', belt: '#4a3626', pants: '#4a5a62', boots: '#e8a83a', cuff: '#8a6a4a', glove: '#c8865e', hairStyle: 'short', beard: '#f0ece4', apron: '#e8a83a', hat: { kind: 'paja', color: '#d8b878', band: '#3a7aa8' },
  },
  lia: {
    face: { jaw: 0.97, chin: 0.2, long: 0.93, nose: 0.62, noseW: 0.9, lips: 0.25, eye: { tilt: 0.04, h: 1.18, w: 1.12 }, brow: { thick: 0.85, tilt: -0.02, arch: 0.009 }, mouth: { w: 1.05, curve: 0.003, smirk: 0.6 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.menuda, height: 0.7, girth: 0.94, head: 1.16 }, skin: '#e8b088', hair: '#8a4a2a', hairLight: '#b06a40', eyes: '#3a8a6a', lashes: true,
    torso: '#fffaf0', trim: '#c84a3a', belt: '#c84a3a', pants: '#3a5a7a', boots: '#5a4030', cuff: '#fffaf0', glove: '#e8b088', hairStyle: 'tail', stripes: '#c84a3a', hat: { kind: 'panuelo', color: '#c84a3a', band: '#fffaf0' },
  },
  ancla: {
    face: { jaw: 1.04, chin: 0.4, long: 1, nose: 1.15, noseW: 1.3, lips: 0.25, eye: { tilt: 0.04, h: 0.76 }, brow: { thick: 1.1, tilt: 0.12, color: '#d8d8d8' }, mouth: { w: 1.1, smirk: 1.2 }, marks: ['arrugas', 'cicatriz'] },
    family: { ...FAMILIES.robusta, height: 0.96, girth: 1.18 }, skin: '#b87a56', hair: '#ececec', hairLight: '#ffffff', eyes: '#5a7a8a', old: true,
    torso: '#4a5a6a', trim: '#c5a059', belt: '#3a2a20', pants: '#3f444c', boots: '#2f2826', cuff: '#b87a56', glove: '#5a4434', hairStyle: 'long', apron: '#6a4a34', patch: '#241c1c', hat: { kind: 'panuelo', color: '#4a5a6a', band: '#c5a059' },
  },
  lampa: {
    face: { jaw: 1.04, chin: 0.2, long: 1, nose: 1.2, noseW: 1.35, lips: 0.3, eye: { tilt: -0.02, h: 0.82 }, brow: { thick: 1.3, tilt: -0.04, color: '#e8e4dc' }, mouth: { w: 1.15, curve: 0.003, smirk: 0.8 }, marks: ['arrugas', 'pecas'] },
    family: { ...FAMILIES.robusta, height: 0.93, girth: 1.2 }, skin: '#8a5a3e', hair: '#e8e4dc', hairLight: '#ffffff', eyes: '#3a8a7a', old: true, lashes: true,
    torso: '#fffaf0', trim: '#e8a83a', belt: '#d8443a', pants: '#2f4a66', boots: '#4a3428', cuff: '#fffaf0', glove: '#8a5a3e', hairStyle: 'bun', stripes: '#2a6ad0', vest: '#c8553f', hat: { kind: 'gorra', color: '#fffaf0', band: '#d8443a' },
  },
  /** El Relojero de RE·IMAGE: frac morado, chaleco de latón, bigote cano, monóculo y sombrero de copa con su engranaje. */
  relojero: {
    face: { jaw: 0.95, chin: 0.7, long: 1.05, nose: 1.22, noseW: 1.05, lips: 0.08, eye: { tilt: 0.02, h: 0.84 }, brow: { thick: 1.15, tilt: -0.02, arch: 0.006, color: '#c9c4bc' }, mouth: { w: 0.9, curve: 0.0016 }, marks: ['arrugas'] },
    family: { ...FAMILIES.alta, girth: 0.9 }, skin: '#efcfae', hair: '#d8d4cc', hairLight: '#f0ede8', eyes: '#5a6a8a', old: true,
    torso: '#4a3658', trim: '#c8962e', belt: '#3a2a44', pants: '#2e2838', boots: '#1a1418', cuff: '#f2f0ea', glove: '#f2f0ea', hairStyle: 'short', dandy: { vest: '#c8962e', tails: '#3a2a44', cravat: '#7a1c33' }, hat: { kind: 'copa', color: '#231c2a', band: '#c8962e' },
  },
  /** El Titiritero de RE·IMAGE, medio araña: pálido, de pelo oscuro con flequillo, levita malva desteñida y zurcida con seda, guantes negros sin dedos. */
  titiritero: {
    face: { jaw: 0.9, chin: 0.58, long: 1.07, nose: 1.02, noseW: 0.86, lips: 0.14, eye: { tilt: 0.07, h: 0.9 }, brow: { thick: 0.75, tilt: -0.1, arch: 0.008, color: '#231626' }, mouth: { w: 0.98, curve: -0.0004 }, marks: ['ojeras'] },
    family: { ...FAMILIES.alta, girth: 0.8, height: 1.01, shoulder: 0.156 }, skin: '#e6d8d4', hair: '#231626', hairLight: '#43304a', eyes: '#c22a44',
    torso: '#8e5a86', trim: '#d6dce8', belt: '#5e3458', pants: '#2a2230', boots: '#120e14', cuff: '#d9d2dc', glove: '#1c171e', hairStyle: 'messy', dandy: { vest: '#4a3a50', tails: '#5e3458', cravat: '#d9d2dc', lapel: '#5e3458', bare: true },
  },
  /** El Conde, sin la armadura: pálido, ojeroso, con el pelo gris de su retrato. Ni colmillos ni capa. */
  conde: {
    face: { jaw: 0.93, chin: 0.6, long: 1.08, nose: 1.08, noseW: 0.9, lips: 0.12, eye: { tilt: -0.05, h: 0.88 }, brow: { thick: 0.95, tilt: -0.14, arch: 0.005, color: '#a8a0b0' }, mouth: { w: 0.95, curve: 0.0004 }, marks: ['arrugas', 'ojeras'] },
    family: { ...FAMILIES.alta, girth: 0.84 }, skin: '#eadcd4', hair: '#b8b0c4', hairLight: '#dcd6e4', eyes: '#7a3a5a',
    torso: '#2e2838', trim: '#c5a059', belt: '#1e1826', pants: '#241e2e', boots: '#16121c', cuff: '#f2ece0', glove: '#eadcd4', hairStyle: 'short', dandy: { vest: '#7a1c33', tails: '#241e2e', cravat: '#f2ece0', lapel: '#4a3a5e', bare: true },
  },
  sunny: {
    face: { jaw: 0.93, chin: 0.5, long: 0.98, nose: 0.72, noseW: 0.95, lips: 0.45, eye: { tilt: 0.1, h: 1.12, w: 1.08 }, brow: { thick: 0.85, tilt: 0.06, arch: 0.007, color: '#b85a1a' }, mouth: { w: 1.15, curve: 0.0032, smirk: 1 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.media, height: 0.95, shoulder: 0.152, girth: 0.9 }, skin: '#d29a6c', hair: '#ff8a2a', hairLight: '#ffd84a', eyes: '#2a8ac0', lashes: true,
    torso: '#ffd23a', trim: '#7a4a2a', belt: '#d8443a', pants: '#3a5ab0', boots: '#7a4a2a', cuff: '#d29a6c', glove: '#d29a6c', hairStyle: 'short', crop: '#2a6ad0', hat: { kind: 'panuelo', color: '#22b8b0', band: '#1a9a94' },
  },
  // --- Bosque espinoso y Pueblo de las Rosas (colores de RE·IMAGE) ---
  bruja: {
    face: { jaw: 0.96, chin: 2.3, long: 1.06, nose: 2.1, noseW: 1.05, ear: 1.3, lips: 0.12, eye: { tilt: 0.26, h: 0.78, w: 1.1 }, brow: { thick: 1.1, tilt: 0.36, arch: 0.006, color: '#6a5a80' }, mouth: { w: 1.35, curve: 0.0036 }, marks: ['arrugas'] },
    family: { ...FAMILIES.alta, girth: 0.8, shoulder: 0.15 }, skin: '#a8c8a0', hair: '#9a8ab0', hairLight: '#c0b2d4', eyes: '#ffe14a', old: true,
    torso: '#4a2862', trim: '#8a4aa0', belt: '#c8305a', pants: '#24122e', boots: '#24122e', cuff: '#5a2a6a', glove: '#a8c8a0', hairStyle: 'long', robe: 0.8, cape: '#24122e', capeIn: '#5a1030', hat: { kind: 'witch', color: '#2a1a3a', band: '#3f7a4a' },
  },
  palido: {
    face: { jaw: 1.04, chin: 0, long: 0.9, nose: 0.5, noseW: 1.3, ear: 0.2, eye: { tilt: 0.02, h: 1.1, w: 1.16 }, brow: { thick: 0.6, tilt: -0.1, arch: 0.006, color: '#8a9a7c' }, mouth: { w: 1.1, curve: -0.002 }, lips: 0.05 },
    family: { ...FAMILIES.menuda, height: 0.72, girth: 0.92, head: 1.3, shoulder: 0.142 }, skin: '#bccdaa', hair: '#9aa88a', hairLight: '#b4c0a4', eyes: '#1a2a3a',
    torso: '#5a6a4e', trim: '#8a9a74', belt: '#3a3226', pants: '#4a4638', boots: '#a8ba96', cuff: '#bccdaa', glove: '#bccdaa', hairStyle: 'short', bald: true, cape: '#4a5a44', capeIn: '#36442f',
  },
  zarzamora: {
    face: { jaw: 0.92, chin: 0.4, nose: 0.9, noseW: 0.9, ear: 1.9, lips: 0.35, eye: { tilt: 0.02, h: 0.8 }, brow: { thick: 0.6, tilt: -0.04, arch: 0.007, color: '#b8b8c8' }, mouth: { curve: 0.0026 }, marks: ['arrugas', 'colorete'] },
    family: { ...FAMILIES.media, height: 0.93, girth: 0.92 }, skin: '#f0d0b4', hair: '#e8e8f0', hairLight: '#ffffff', eyes: '#6a4a9a', old: true, lashes: true,
    torso: '#4a7a5a', trim: '#ff9ab8', belt: '#8f1638', pants: '#3a5a48', boots: '#4a3a30', cuff: '#4a7a5a', glove: '#f0d0b4', hairStyle: 'bun', robe: 0.9, scarf: '#d8305a', apron: '#f8eef0',
  },
  espina: {
    face: { jaw: 0.9, chin: 0.9, nose: 0.85, noseW: 0.8, ear: 1.9, lips: 0.6, eye: { tilt: 0.2, h: 0.94, w: 1.04 }, brow: { thick: 0.75, tilt: 0.18, arch: 0.006 }, mouth: { w: 0.95, curve: 0.001, smirk: 0.6 }, marks: ['pecas'] },
    family: { ...FAMILIES.alta, girth: 0.86, shoulder: 0.155 }, skin: '#ecc4a0', hair: '#3a2a4a', hairLight: '#5e4676', eyes: '#d8405a', lashes: true,
    torso: '#c8305a', trim: '#f4e6d0', belt: '#4a2a3a', pants: '#3a2a3c', boots: '#2f2230', cuff: '#8f1638', glove: '#5a4430', hairStyle: 'tail', vest: '#6a2a3a',
  },
  jardinero: {
    face: { jaw: 1.02, chin: 0.8, nose: 1.1, noseW: 1.25, ear: 1.7, eye: { tilt: 0.02, h: 0.92 }, brow: { thick: 1, tilt: 0, arch: 0.006 }, mouth: { w: 1.1, curve: 0.0026 }, lips: 0.12, marks: ['colorete'] },
    family: { ...FAMILIES.media, girth: 1.1 }, skin: '#e8bf98', hair: '#7a5a2a', hairLight: '#a07c40', eyes: '#4a9a5a',
    torso: '#5a8a4a', trim: '#e8d8b0', belt: '#6a4a2a', pants: '#6a5038', boots: '#4a3526', cuff: '#5a8a4a', glove: '#c8a070', hairStyle: 'messy', apron: '#b8895a', hat: { kind: 'paja', color: '#e0c684', band: '#8f1638' },
  },
  // La gente a la que la bruja convirtió en ratón
  cartero: {
    face: { jaw: 0.98, chin: 0.55, nose: 1.15, noseW: 1.1, eye: { tilt: 0.02, h: 1.05 }, brow: { thick: 1.1, tilt: -0.1, arch: 0.009, color: '#b8a88a' }, mouth: { w: 0.9, curve: 0.0018 }, lips: 0.12, marks: ['arrugas', 'colorete'] },
    family: { ...FAMILIES.media, height: 0.93, girth: 0.92 }, skin: '#ecc49c', hair: '#c8b896', hairLight: '#e4d8bc', eyes: '#5a7a4a', old: true,
    torso: '#3a5a8a', trim: '#e6c37c', belt: '#6a4a2e', pants: '#4a4a5c', boots: '#4a3526', cuff: '#2c4468', glove: '#ecc49c', hairStyle: 'short', scarf: '#c23a4a',
  },
  costurera: {
    face: { jaw: 0.94, chin: 0.6, nose: 0.85, noseW: 0.95, lips: 0.4, eye: { tilt: 0.06, h: 0.94, w: 1.04 }, brow: { thick: 0.7, tilt: 0.02, arch: 0.008 }, mouth: { w: 0.95, curve: 0.0022 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.menuda, height: 0.92, girth: 1.04 }, skin: '#e2b088', hair: '#7a3a2a', hairLight: '#a85a3c', eyes: '#7a5230', lashes: true,
    torso: '#7a3f6a', trim: '#f2e6d0', belt: '#4a2a44', pants: '#5a3a54', boots: '#4a3040', cuff: '#7a3f6a', glove: '#e2b088', hairStyle: 'bun', robe: 0.85, apron: '#e8dcc8',
  },
  guardabosques: {
    face: { jaw: 1.06, chin: 0.9, nose: 1.05, noseW: 1.15, eye: { tilt: 0.04, h: 0.88 }, brow: { thick: 1.2, tilt: 0.06, arch: 0.005 }, mouth: { w: 1.02, curve: 0.0004 }, lips: 0.12, marks: ['cicatriz'] },
    family: { ...FAMILIES.robusta, height: 0.96 }, skin: '#d29a70', hair: '#4a3a24', hairLight: '#6e5838', eyes: '#4a7a52',
    torso: '#4f6a3e', trim: '#c8a86a', belt: '#5a3e28', pants: '#5c4a34', boots: '#3e2e20', cuff: '#3e5432', glove: '#6a4a30', hairStyle: 'messy', vest: '#6e5030',
  },
  cardo: {
    face: { jaw: 0.97, chin: 0.2, long: 0.92, nose: 0.6, noseW: 0.9, ear: 1.8, lips: 0.2, eye: { tilt: 0.04, h: 1.18, w: 1.12 }, brow: { thick: 0.75, tilt: -0.04, arch: 0.009 }, mouth: { w: 0.9, curve: 0.003 }, marks: ['colorete'] },
    family: { ...FAMILIES.menuda, height: 0.68, girth: 0.92, head: 1.18 }, skin: '#f4d0b0', hair: '#2c2448', hairLight: '#463a6c', eyes: '#3a9ad0',
    torso: '#7ad8ff', trim: '#f4f1ea', belt: '#c8304a', pants: '#4a4468', boots: '#3a2f4a', cuff: '#7ad8ff', glove: '#f4d0b0', hairStyle: 'messy',
  },
  reina: {
    face: { jaw: 0.86, chin: 0.6, nose: 0.75, noseW: 0.8, ear: 1.8, lips: 0.6, eye: { tilt: 0.1, h: 1.02, w: 1.06 }, brow: { thick: 0.55, tilt: 0.04, arch: 0.008, color: '#d8c890' }, mouth: { w: 0.85, curve: 0.0018 }, marks: ['colorete'] },
    family: { ...FAMILIES.alta, height: 0.92, girth: 0.8, shoulder: 0.142 }, skin: '#fdeee0', hair: '#fdfaf0', hairLight: '#ffffff', eyes: '#c8982a', lashes: true,
    torso: '#ffe9a8', trim: '#c5a059', belt: '#c5a059', pants: '#ffe9a8', boots: '#e8cf80', cuff: '#ffe9a8', glove: '#fdeee0', hairStyle: 'long', robe: 1, cape: '#fff6d8', capeIn: '#f0d890', wings: '#fff0b8',
  },
  lila: {
    face: { jaw: 0.96, chin: 0.3, long: 0.94, nose: 0.6, noseW: 0.8, ear: 1.7, lips: 0.3, eye: { tilt: 0.02, h: 1.2, w: 1.12 }, brow: { thick: 0.6, tilt: -0.06, arch: 0.009, color: '#8a5ac8' }, mouth: { w: 0.8, curve: 0.0024 }, marks: ['colorete', 'pecas'] },
    family: { ...FAMILIES.menuda, height: 0.68, girth: 0.86 }, skin: '#fbe6e0', hair: '#9a6ad8', hairLight: '#c8a0ff', eyes: '#7a4ad0', lashes: true,
    torso: '#c8a0ff', trim: '#fff0ff', belt: '#8a5ac8', pants: '#a880e8', boots: '#8a5ac8', cuff: '#c8a0ff', glove: '#fbe6e0', hairStyle: 'long', robe: 0.55, wings: '#e0c8ff',
  },
  menta: {
    face: { jaw: 0.94, chin: 0.4, long: 0.97, nose: 0.66, noseW: 0.85, ear: 1.7, lips: 0.25, eye: { tilt: 0.08, h: 1.02, w: 1.06 }, brow: { thick: 0.7, tilt: 0.02, arch: 0.007, color: '#3a8a6a' }, mouth: { w: 0.9, curve: 0.0016 }, marks: ['colorete'] },
    family: { ...FAMILIES.menuda, height: 0.72, girth: 0.88 }, skin: '#f4e8d8', hair: '#5ab890', hairLight: '#9fe8c0', eyes: '#2a9a6a', lashes: true,
    torso: '#9fe8c0', trim: '#fff8e0', belt: '#4a9a78', pants: '#6ac8a0', boots: '#4a9a78', cuff: '#9fe8c0', glove: '#f4e8d8', hairStyle: 'bun', robe: 0.6, apron: '#f8f4e4', wings: '#c8ffe4',
  },
  // --- Vecinos de Brisaclara ---
  nela: {
    face: { jaw: 0.98, chin: 0.7, nose: 1, noseW: 1.2, eye: { tilt: -0.04, h: 0.78 }, brow: { thick: 0.75, tilt: -0.08, arch: 0.007, color: '#a8a8b4' }, mouth: { curve: 0.003 }, lips: 0.2, marks: ['arrugas', 'colorete'] },
    family: { ...FAMILIES.menuda, height: 0.88 }, skin: '#eccbaa', hair: '#d8d8e0', hairLight: '#f2f2f6', eyes: '#6a7a9a', old: true,
    torso: '#a86a8a', trim: '#f2e2c8', belt: '#7a4a64', pants: '#6a5a6a', boots: '#5a4636', cuff: '#a86a8a', glove: '#eccbaa', hairStyle: 'bun', robe: 0.9, apron: '#f2e8d8',
  },
  panadero: {
    face: { jaw: 1.06, chin: 0, noseW: 1.5, eye: { tilt: 0, h: 0.92 }, brow: { thick: 1.35, tilt: 0, arch: 0.006 }, mouth: { w: 1.2, curve: 0.003 }, marks: ['colorete'] },
    family: { ...FAMILIES.robusta, girth: 1.34 }, skin: '#f0c8a0', hair: '#7a4a2a', hairLight: '#8a5a34', eyes: '#6a4a2a',
    torso: '#c86a4a', trim: '#f6ecd8', belt: '#8a4a34', pants: '#6a5a4a', boots: '#4a3526', cuff: '#f0c8a0', glove: '#f0c8a0', hairStyle: 'short', beard: '#7a4a2a', apron: '#fbf6ea', hat: { kind: 'baker', color: '#ffffff', band: '#f2eee2' },
  },
  guardia: {
    face: { jaw: 1.07, chin: 1.3, nose: 1.1, eye: { tilt: 0.08, h: 0.82 }, brow: { thick: 1.2, tilt: 0.16, arch: 0.002 }, mouth: { curve: -0.001 }, lips: 0.1 },
    family: { ...FAMILIES.alta, girth: 1.08, shoulder: 0.185 }, skin: '#e6bd96', hair: '#4a3a34', hairLight: '#5a4a40', eyes: '#4a7a9a',
    torso: '#5a6a8a', trim: '#c5a059', belt: '#3a2a24', pants: '#3a4256', boots: '#2f2a2e', cuff: '#8a96a8', glove: '#5a4a40', hairStyle: 'short', vest: '#8a96a8', hat: { kind: 'guard', color: '#8a96a8', band: '#7a1c33' }, cape: '#7a1c33', capeIn: '#5a1426',
  },
  lenadora: {
    face: { jaw: 0.92, nose: 0.85, lips: 0.4, eye: { tilt: 0.1 }, brow: { thick: 0.9, tilt: 0.1 }, mouth: { w: 1.05, curve: 0.0024 }, marks: ['pecas'] },
    family: { ...FAMILIES.media, shoulder: 0.175, girth: 1.04 }, skin: '#e2b48c', hair: '#8a4a2a', hairLight: '#b0683c', eyes: '#4a9a5a', lashes: true,
    torso: '#4a8a5a', trim: '#e8d8b0', belt: '#5a3a24', pants: '#5a4a3a', boots: '#4a3526', cuff: '#5a3a24', glove: '#7a5a3a', hairStyle: 'long', vest: '#7a5236',
  },
} satisfies Record<string, Look>;

/** Altura de los ojos de un vecino, en metros sobre sus pies (los slimes son una gota; las hadas flotan). */
export function stature(look: string): number {
  if (look.startsWith('gel:')) return look === 'gel:sabia' ? 0.9 : look === 'gel:gelatinito' ? 0.52 : 0.7;
  if (look === 'grum') return 1.95; if (look === 'loro') return 1.7; const l = (LOOKS as Record<string, Look>)[look]; if (!l) return 1.5; return (l.family.leg * 0.81 + 0.785) * l.family.height * 0.985 + (l.wings ? 0.34 : 0);
}
