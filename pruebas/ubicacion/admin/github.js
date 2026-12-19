import { fichero } from '../centros.js';

const repo = 'https://github.com/Aguillenpeche/Circulo/';
const base = 'pruebas/ubicacion/';

// No hay credenciales en el panel. El propietario revisa y confirma el cambio
// en GitHub. Al dar de alta se prepara el fichero en su editor web.
export function editorGitHub(id, alta, contenido) {
  if (alta) {
    const ruta = base + fichero(id);
    return repo + 'new/main?filename=' + encodeURIComponent(ruta) + '&value=' + encodeURIComponent(contenido);
  }
  return repo + 'edit/main/' + base + (id === null ? 'ubicacion.json' : fichero(id));
}
// Solo se abre la revisión del archivo elegido. La confirmación es del propietario.
export function revisarBorrado(id) {
  return repo + 'delete/main/' + base + fichero(id);
}

// Verificar la rama antes de proponer una edición. Pages puede ir por detrás.
export async function verificarOriginal(id, contenido, normalizar) {
  const ruta = id === null ? 'ubicacion.json' : fichero(id);
  const api = 'https://api.github.com/repos/Aguillenpeche/Circulo/contents/' + base + ruta + '?ref=main';
  const cancelar = new AbortController();
  const tiempo = setTimeout(() => cancelar.abort(), 12000);
  try {
    const r = await fetch(api, {
      headers: { Accept: 'application/vnd.github.raw+json' },
      signal: cancelar.signal,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
    if (!r.ok) throw Error('red');
    const data = await r.json();
    if (normalizar(data) !== contenido) throw Error('conflicto');
  } finally {
    clearTimeout(tiempo);
  }
}
