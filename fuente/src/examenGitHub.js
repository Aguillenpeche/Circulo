import { validarExamen } from '../../examen.js';

// Destino fijo. Ni la URL, ni la rama, ni el mensaje proceden del formulario.
const archivo = 'https://api.github.com/repos/Aguillenpeche/Circulo/contents/examen.json';
export const crearAcceso = 'https://github.com/settings/personal-access-tokens/new?name=Circulo+de+estudios&target_name=Aguillenpeche&expires_in=30&contents=write';

export function modificarPreguntas(lista, { id, texto, posicion, borrar }, nuevoId = Date.now()) {
  const nueva = id === null;
  if (!nueva && !lista.some((p) => p.id === id)) throw Error('Esa pregunta ya no está en el examen.');
  const siguiente = lista.filter((p) => p.id !== id);
  if (borrar) {
    if (nueva) throw Error('Selecciona la pregunta que quieres borrar.');
    return siguiente;
  }
  if (!texto.trim()) throw Error('Escribe el texto de la pregunta.');
  if (!Number.isInteger(posicion) || posicion < 1 || posicion > siguiente.length + 1)
    throw Error('Revisa la posición de la pregunta.');
  // Al borrar la última pregunta no se debe reutilizar su id ni heredar sus comentarios.
  while (lista.some((p) => p.id === nuevoId)) nuevoId++;
  siguiente.splice(posicion - 1, 0, { id: id ?? nuevoId, texto: texto.trim() });
  return validarExamen(siguiente);
}

function codificar(lista) {
  const json = '[\n' + lista.map(({ id, texto }) => '  ' + JSON.stringify({ id, texto })).join(',\n') + '\n]\n';
  const bytes = new TextEncoder().encode(json);
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

async function github(token, datos) {
  if (!/^github_pat_[A-Za-z0-9_]+$/.test(token))
    throw Error('Usa un token de acceso específico de GitHub para Circulo. No introduzcas tu contraseña.');
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 18000);
  try {
    const res = await fetch(archivo + (datos ? '' : '?ref=main'), {
      method: datos ? 'PUT' : 'GET',
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: control.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + token,
        ...(datos ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(datos ? { body: JSON.stringify(datos) } : {}),
    });
    if (res.status === 401) throw Error('El token no es válido o ha caducado. Comprueba el acceso de GitHub.');
    if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0'))
      throw Error('GitHub ha limitado temporalmente las solicitudes. Vuelve a intentarlo más tarde.');
    if (res.status === 403 || res.status === 404)
      throw Error('Revisa que el token tenga acceso a Circulo y permiso de lectura y escritura en Contents.');
    if (res.status === 409 || res.status === 422)
      throw Error('GitHub rechazó el cambio. Vuelve a intentarlo para comprobar la última versión.');
    if (!res.ok) throw Error('GitHub no ha confirmado el cambio. Vuelve a intentarlo.');
    return await res.json();
  } catch (e) {
    if (e instanceof TypeError || e.name === 'AbortError' || e instanceof SyntaxError)
      throw Error('No se pudo confirmar la operación con GitHub. Comprueba la conexión y vuelve a intentarlo.');
    throw e;
  } finally {
    clearTimeout(limite);
  }
}

async function leer(token) {
  const dato = await github(token);
  try {
    if (dato.encoding !== 'base64' || !/^[0-9a-f]{40}$/.test(dato.sha)) throw Error();
    const bytes = Uint8Array.from(atob(dato.content), (c) => c.charCodeAt(0));
    const bruto = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    const preguntas = validarExamen(bruto);
    if (bruto.some((p) => Object.keys(p).length !== 2)) throw Error();
    return { sha: dato.sha, preguntas };
  } catch {
    throw Error('Revisa el formato de examen.json en GitHub. El archivo se ha conservado intacto.');
  }
}

// Comprobar la lista leída y usar su SHA en la escritura para cubrir también
// una edición concurrente durante el intervalo entre GET y PUT.
export async function publicarExamen(token, base, propuesta) {
  const preguntas = validarExamen(propuesta);
  if (preguntas.some(({ texto }) => /github_pat_|gh[pousr]_[A-Za-z0-9]{20,}/.test(texto)))
    throw Error('Parece que hay un token en el texto de una pregunta. Retíralo antes de publicar.');
  const origen = await leer(token);
  const remoto = JSON.stringify(origen.preguntas);
  if (remoto === JSON.stringify(preguntas)) return { preguntas };
  if (remoto !== JSON.stringify(validarExamen(base))) return { conflicto: origen.preguntas };
  const resultado = await github(token, {
    message: 'Círculo de estudios · Actualizar las preguntas del examen',
    branch: 'main', sha: origen.sha, content: codificar(preguntas),
  });
  if (resultado.content?.path !== 'examen.json' || !resultado.content.sha)
    throw Error('No se ha podido confirmar la publicación. Comprueba el examen antes de repetir el cambio.');
  return { preguntas };
}
