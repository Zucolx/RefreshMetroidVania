// Partida y ajustes. Clave propia: no lee ni pisa lo guardado por RE·IMAGE.
import { CONFIG, overrides, setPath } from '../data/config.ts';
import { controls, loadControls } from './controls.ts';
// @ts-ignore — módulo JS heredado del laboratorio (Web / Android / Steam).
import { platform } from './platform.js';

const KEY = 'reimage3d.v1';

export function loadSettings(): void {
  try {
    const d = JSON.parse(platform.storage.getItem(KEY) || 'null');
    if (!d) return;
    loadControls(d.controls);
    for (const [p, v] of Object.entries(d.lab ?? {})) {
      const [a, b] = p.split('.');
      const g = (CONFIG as unknown as Record<string, Record<string, unknown>>)[a];
      if (typeof v === 'number' && Number.isFinite(v) && g && typeof g[b] === 'number') setPath(p, v);
    }
    for (const k of ['volume', 'music', 'sfx', 'voice'] as const) if (typeof d.audio?.[k] === 'number') CONFIG.audio[k] = d.audio[k];
    CONFIG.audio.muted = !!d.audio?.muted;
    if (['baja', 'media', 'alta'].includes(d.quality)) CONFIG.render.quality = d.quality;
    CONFIG.camera.invertY = !!d.invertY;
  } catch { /* dato roto: se empieza con los valores por defecto */ }
}

export function saveSettings(): void {
  const { volume, music, sfx, voice, muted } = CONFIG.audio;
  platform.storage.setItem(KEY, JSON.stringify({
    controls: { keys: controls.keys, pad: controls.pad }, lab: overrides(),
    audio: { volume, music, sfx, voice, muted }, quality: CONFIG.render.quality, invertY: CONFIG.camera.invertY,
  }));
}
