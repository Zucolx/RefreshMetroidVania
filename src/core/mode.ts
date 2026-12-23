// En qué modo arranca el juego: historia, campo de pruebas, editor o la prueba
// de un bioma. Se recuerda en la pestaña y se recarga: así funciona también
// donde la dirección no se puede cambiar (dentro de otra página, por ejemplo).
const KEY = 'reimage3d.modo';

/** Pasa a otro modo ('' = la historia). */
export function goMode(mode: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify([mode, location.search])); } catch { location.search = mode; return; }
  location.reload();
}
/** El modo de esta carga. Si escribes otra dirección a mano, manda la dirección. */
export function readMode(): URLSearchParams {
  try { const d = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); if (Array.isArray(d) && typeof d[0] === 'string' && d[1] === location.search) return new URLSearchParams(d[0]); } catch { /* sin memoria: vale la dirección */ }
  return new URLSearchParams(location.search);
}
