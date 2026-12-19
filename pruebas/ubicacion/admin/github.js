import { fichero, validarCentro } from '../centros.js';
import { validar, identificar } from '../directorio.js';
import { prepararCambio } from './cambios.js';

const repositorio = 'Aguillenpeche/Circulo';
const api = 'https://api.github.com/repos/' + repositorio;
const prefijo = 'pruebas/ubicacion/';
const directorio = prefijo + 'centros';

function codificar(texto) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(texto)));
}

function decodificar(f) {
  if (f?.type !== 'file' || !/^[0-9a-f]{40}$/.test(f.sha) || f.encoding !== 'base64' ||
      typeof f.content !== 'string' || f.content.length > 8192) throw Error('formato');
  try {
    const bytes = Uint8Array.from(atob(f.content), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch { throw Error('formato'); }
}

async function consultar(permiso, ruta, metodo = 'GET', cuerpo) {
  if (!permiso || typeof permiso !== 'string' || /\s/.test(permiso)) throw Error('permiso');
  if (ruta && ruta !== prefijo + 'ubicacion.json' && ruta !== directorio &&
      !/^pruebas\/ubicacion\/centros\/[0-9a-f]{16}\.json$/.test(ruta)) throw Error('formato');
  const lectura = metodo === 'GET';
  const url = ruta ? api + '/contents/' + ruta + (lectura ? '?ref=main' : '') : api;
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), 18000);
  try {
    const r = await fetch(url, {
      method: metodo, cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: control.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + permiso,
        ...(!lectura ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(lectura ? {} : {body: JSON.stringify(cuerpo)}),
    });
    if (r.status === 401) throw Error('permiso');
    if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) throw Error('limite');
    if (r.status === 403) throw Error('escritura');
    if (r.status === 404) throw Error(lectura ? 'ausente' : 'escritura');
    if (r.status === 409 || r.status === 422) throw Error('conflicto');
    if (!r.ok) throw Error(lectura ? 'red' : 'incierto');
    return await r.json();
  } catch (e) {
    if (control.signal.aborted || ['TypeError', 'SyntaxError', 'AbortError'].includes(e.name))
      throw Error(lectura ? 'red' : 'incierto');
    throw e;
  } finally {
    clearTimeout(temporizador);
  }
}

export async function validarPermiso(permiso) {
  const repo = await consultar(permiso, '');
  if (repo?.full_name?.toLowerCase() !== repositorio.toLowerCase() || repo.archived ||
      repo.permissions?.push !== true) throw Error('escritura');
}

async function leerArchivo(permiso, ruta) {
  const f = await consultar(permiso, ruta);
  if (!f || f.path !== ruta) throw Error('formato');
  const dato = decodificar(f);
  if (!dato || typeof dato !== 'object' || Array.isArray(dato)) throw Error('formato');
  return { dato, sha: f.sha };
}

// El panel lee la rama directamente. La página de entrada conserva la última
// versión publicada hasta que GitHub Pages complete su actualización.
export async function leerAdministracion(permiso) {
  const [ajuste, entradas] = await Promise.all([
    leerArchivo(permiso, prefijo + 'ubicacion.json'),
    consultar(permiso, directorio),
  ]);
  const ids = identificar(entradas);
  const centros = [];
  for (let i = 0; i < ids.length; i += 6)
    centros.push(...await Promise.all(ids.slice(i, i + 6).map(async (id) => {
      const f = await leerArchivo(permiso, prefijo + fichero(id));
      return validarCentro(f.dato, id);
    })));
  return { ...validar(ajuste.dato), centros };
}

export async function guardarCambio(permiso, propuesta) {
  const cambio = prepararCambio(propuesta);
  let visto = null;
  try {
    visto = await leerArchivo(permiso, cambio.ruta);
  } catch (e) {
    if (e.message !== 'ausente') throw e;
  }
  cambio.comprobar(visto?.dato ?? null);
  const borrar = cambio.accion === 'borrar';
  const solicitud = {
    branch: 'main',
    message: 'Círculo · ' + cambio.etiqueta,
    ...(visto ? { sha: visto.sha } : {}),
    ...(!borrar ? { content: codificar(cambio.texto) } : {}),
  };
  const respuesta = await consultar(permiso, cambio.ruta, borrar ? 'DELETE' : 'PUT', solicitud);
  if (!/^[0-9a-f]{40}$/.test(respuesta?.commit?.sha) ||
      (borrar ? respuesta.content !== null : respuesta.content?.path !== cambio.ruta)) throw Error('incierto');
  return cambio;
}
