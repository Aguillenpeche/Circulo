import { fichero, idValido, validarCentro } from './centros.js';

const carpeta = 'pruebas/ubicacion/centros';
const directorio = 'https://api.github.com/repos/Aguillenpeche/Circulo/contents/' + carpeta + '?ref=main';
const listaLocal = 'prueba-geo-circulo-ficheros-2';

export function validar(dato) {
  if (!dato || dato.version !== 2 || typeof dato.activa !== 'boolean') throw Error('formato');
  return { version: 2, activa: dato.activa };
}

export function serializar(dato) {
  return JSON.stringify(validar(dato), null, 2) + '\n';
}

async function json(url, limite = 4096) {
  const cancelar = new AbortController();
  const tiempo = setTimeout(() => cancelar.abort(), 12000);
  try {
    const respuesta = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: cancelar.signal,
    });
    if (!respuesta.ok) throw Error(respuesta.status === 404 ? 'ausente' : 'red');
    const contenido = await respuesta.text();
    if (contenido.length > limite) throw Error('formato');
    try {
      return JSON.parse(contenido);
    } catch {
      throw Error('formato');
    }
  } finally {
    clearTimeout(tiempo);
  }
}

// Solo se consultan los nombres en el API público. Las reglas se leen siempre
// del despliegue de Pages, sin caché, tanto al entrar como al volver a la app.
function publicada(ruta) {
  const url = new URL('./' + ruta, import.meta.url);
  url.searchParams.set('v', Date.now().toString());
  return json(url);
}
export async function leerAjustes() {
  return validar(await publicada('ubicacion.json'));
}
export async function leerCentro(id) {
  return validarCentro(await publicada(fichero(id)), id);
}
export function identificar(entradas) {
  if (!Array.isArray(entradas) || entradas.length >= 1000) throw Error('formato');
  const ids = [];
  for (const f of entradas) {
    if (typeof f?.name !== 'string') throw Error('formato');
    if (!/\.json$/i.test(f.name)) continue;
    const id = f.name.slice(0, -5);
    if (
      !idValido(id) ||
      f.name !== id + '.json' ||
      f.type !== 'file' ||
      f.path !== carpeta + '/' + f.name ||
      ids.includes(id)
    )
      throw Error('formato');
    ids.push(id);
  }
  return ids.sort();
}

// Se reutiliza solo el índice de nombres para no agotar el límite por IP de
// GitHub en una red compartida. Nunca se persisten coordenadas ni permisos.
async function listar(forzar) {
  let anterior;
  if (!forzar) {
    try {
      const dato = JSON.parse(localStorage.getItem(listaLocal));
      const edad = Date.now() - dato.fecha;
      if (
        edad >= 0 &&
        edad < 3600000 &&
        Array.isArray(dato.ids) &&
        dato.ids.length < 1000 &&
        dato.ids.every(idValido) &&
        new Set(dato.ids).size === dato.ids.length
      ) {
        anterior = dato.ids;
        if (edad < 600000 && anterior.length) return anterior;
      }
    } catch {}
  }
  let entradas;
  try {
    entradas = await json(directorio, 2500000);
  } catch (e) {
    if (anterior?.length && e.message !== 'formato') return anterior;
    throw e;
  }
  const ids = identificar(entradas);
  try {
    localStorage.setItem(listaLocal, JSON.stringify({ fecha: Date.now(), ids }));
  } catch {}
  return ids;
}

// No dejar que un directorio con muchos centros genere centenares de
// conexiones simultáneas. Mientras no se haya verificado la lista no se entra.
async function cargarCentros(forzar) {
  const ids = await listar(forzar);
  const datos = [];
  for (let i = 0; i < ids.length; i += 8)
    datos.push(...(await Promise.all(ids.slice(i, i + 8).map(leerCentro))));
  return datos;
}

export async function leerConfiguracion({ admin = false, renovar = false } = {}) {
  const general = await leerAjustes();
  if (!admin && !general.activa) return { ...general, centros: [] };
  let centros;
  try {
    centros = await cargarCentros(admin || renovar);
  } catch (e) {
    if (e.message !== 'ausente' || admin || renovar) throw e;
    centros = await cargarCentros(true);
  }
  return { ...general, centros: admin ? centros : centros.filter((c) => c.activo) };
}
