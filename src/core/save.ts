// Partida y ajustes. Clave propia: no lee ni pisa lo guardado por RE·IMAGE.
import { CONFIG, overrides, setPath } from '../data/config.ts';
import { controls, loadControls } from './controls.ts';
import { packExtras, readExtras, type Extra } from '../data/extras.ts';
import { readProgress, type Progress } from '../sim/progress.ts';
// @ts-ignore — módulo JS heredado del laboratorio (Web / Android / Steam).
import { platform } from './platform.js';

const KEY = 'reimage3d.v1', GAME = 'reimage3d.partida', EDITOR = 'reimage3d.editor';

/** `slot`: partida de prueba de un bioma. Sin él, la partida de verdad. */
const key = (slot?: string): string => (slot ? `reimage3d.prueba.${slot}` : GAME);
export const loadProgress = (slot?: string): Progress | null => readProgress(platform.storage.getItem(key(slot)));
export const saveProgress = (p: Progress, slot?: string): void => { platform.storage.setItem(key(slot), JSON.stringify(p)); };
export const clearProgress = (slot?: string): void => { platform.storage.removeItem(key(slot)); };

export const loadExtras = (): Extra[] => readExtras(platform.storage.getItem(EDITOR));
export const saveExtras = (l: Extra[]): void => { platform.storage.setItem(EDITOR, JSON.stringify(packExtras(l))); };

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
    CONFIG.render.auto = d.auto !== false;
    CONFIG.camera.invertY = !!d.invertY; CONFIG.lock.auto = d.autoFocus !== false;
    if (['no', 'fijo', 'gira'].includes(d.map)) CONFIG.map.mode = d.map;
  } catch { /* dato roto: se empieza con los valores por defecto */ }
}

export function saveSettings(): void {
  const { volume, music, sfx, voice, muted } = CONFIG.audio;
  platform.storage.setItem(KEY, JSON.stringify({
    controls: { scheme: controls.scheme, keys: controls.keys, pad: controls.pad }, autoFocus: CONFIG.lock.auto, lab: overrides(),
    audio: { volume, music, sfx, voice, muted }, quality: CONFIG.render.quality, auto: CONFIG.render.auto, invertY: CONFIG.camera.invertY, map: CONFIG.map.mode,
  }));
}
