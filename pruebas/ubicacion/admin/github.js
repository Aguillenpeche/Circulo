import { serializar } from '../configuracion.js';

// El único destino de escritura es el fichero de la prueba, en la rama main.
// Ninguna ruta, rama ni URL se obtiene de la página o del JSON editable.
const archivo = 'https://api.github.com/repos/Aguillenpeche/Circulo/contents/pruebas/ubicacion/ubicacion.json';

function aBase64(texto) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(texto)));
}
function deBase64(texto) {
  return new TextDecoder().decode(Uint8Array.from(atob(texto), (c) => c.charCodeAt(0)));
}
async function peticion(permiso, datos) {
  const cancelar = new AbortController();
  const temporizador = setTimeout(() => cancelar.abort(), 20000);
  try {
    const headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + permiso };
    if (datos) headers['Content-Type'] = 'application/json';
    const respuesta = await fetch(datos ? archivo : archivo + '?ref=main', {
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: cancelar.signal,
      method: datos ? 'PUT' : 'GET',
      headers,
      body: datos ? JSON.stringify(datos) : undefined,
    });
    if (!respuesta.ok) {
      if ([401, 403, 404].includes(respuesta.status)) throw Error('acceso');
      if ([409, 422].includes(respuesta.status)) throw Error('conflicto');
      throw Error('red');
    }
    return await respuesta.json();
  } finally {
    clearTimeout(temporizador);
  }
}

export async function guardarEnGitHub(permiso, original, borrador) {
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(permiso)) throw Error('token');
  const contenido = serializar(borrador);
  const archivoActual = await peticion(permiso);
  if (
    !/^[a-f0-9]{40}$/.test(archivoActual.sha) ||
    archivoActual.encoding !== 'base64' ||
    typeof archivoActual.content !== 'string' ||
    archivoActual.content.length > 8192
  )
    throw Error('conflicto');
  let existente;
  try {
    existente = serializar(JSON.parse(deBase64(archivoActual.content)));
  } catch {
    throw Error('conflicto');
  }
  if (existente === contenido) return;
  if (existente !== serializar(original)) throw Error('conflicto');
  // La API rechaza el cambio si alguien ha modificado el fichero entre GET y PUT.
  const cambio = await peticion(permiso, {
    message: 'Círculo de estudios · Actualizar la zona de acceso de la prueba',
    content: aBase64(contenido),
    sha: archivoActual.sha,
    branch: 'main',
  });
  if (!cambio?.commit?.sha) throw Error('red');
}
