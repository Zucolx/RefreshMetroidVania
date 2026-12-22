import { ui as snd } from '../audio/sounds.ts';
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', parent?: HTMLElement): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent?.append(e); return e; };
export const button = (text: string, cls: string, on: () => void, parent: HTMLElement) => { const b = el('button', cls, text, parent); b.type = 'button'; b.onclick = () => { snd.select(); on(); }; return b; };
