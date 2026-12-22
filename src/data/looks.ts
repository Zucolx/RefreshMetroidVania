import type { Look } from '../render/humanoid.ts';
import { FAMILIES } from '../render/skeleton.ts';

export const LOOKS = {
  // Colores del Espadachín de RE·IMAGE.
  espadachin: {
    family: FAMILIES.media, skin: '#f2d3b1', hair: '#1d2340', hairLight: '#2c3566', eyes: '#3b6fd4',
    torso: '#3b4a8a', trim: '#d9b25f', belt: '#2b3770', pants: '#232a4d', boots: '#4a3526', cuff: '#6b4f33', glove: '#f2d3b1',
    cape: '#c23a4a', capeIn: '#7a1c33', scarf: '#ff5a5f', hairStyle: 'spiky',
  },
  tirador: {
    family: FAMILIES.menuda, skin: '#2a2030', hair: '#2a2030', hairLight: '#2a2030', eyes: '#ffc95c',
    torso: '#5b3f78', trim: '#c5a059', belt: '#33234a', pants: '#2c2340', boots: '#241a30', cuff: '#c5a059', glove: '#2a2030', hood: '#46305f', hairStyle: 'hood',
  },
} satisfies Record<string, Look>;
