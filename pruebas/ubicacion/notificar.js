import { avisarCambio as avisoLocal } from './avisos.js';
const servicio = 'https://circulo-avisos-agp.netlify.app/api/version';

// Peticiones sin cuerpo. El servicio obtiene de GitHub el identificador público
// de main. No se le entrega ninguna ficha, posición ni clave de administración.
async function version(method) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 9000);
  try {
    const r = await fetch(servicio, {
      method, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      redirect: 'error', keepalive: method === 'POST', signal: control.signal,
    });
    if (!r.ok) throw Error('aviso');
    const dato = await r.json();
    if (dato?.revision === null && method === 'GET') return '';
    if (typeof dato?.revision !== 'string' || !/^[a-f0-9]{40}$/.test(dato.revision)) throw Error('aviso');
    return dato.revision;
  } finally { clearTimeout(reloj); }
}

export const ultimaVersion = () => version('GET');

export async function avisarCambio(revision) {
  avisoLocal();
  // Solo repetir el aviso. La escritura ya está confirmada en GitHub.
  for (let i = 0; i < 2; i++) {
    if (i) await new Promise(resolve => setTimeout(resolve, 850));
    try { if (await version('POST') === revision) return true; } catch {}
  }
  return false;
}
