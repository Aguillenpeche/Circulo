import { fichero, idValido, validarCentro } from './centros.js';

const base = 'pruebas/ubicacion/';
const carpeta = base + 'centros';
const api = 'https://api.github.com/repos/Aguillenpeche/Circulo/contents/' + base;
const rama = 'https://raw.githubusercontent.com/Aguillenpeche/Circulo/main/' + base;
const listaLocal = 'prueba-geo-circulo-ficheros-2';

export function validar(dato) {
  if (!dato || dato.version !== 2 || typeof dato.activa !== 'boolean') throw Error('formato');
  return { version: 2, activa: dato.activa };
}

export function serializar(dato) {
  return JSON.stringify(validar(dato), null, 2) + '\n';
}

async function json(url, limite = 4096, archivo = false) {
  const cancelar = new AbortController();
  const tiempo = setTimeout(() => cancelar.abort(), 12000);
  try {
    // URL distinta incluso al volver de segundo plano dentro del mismo segundo.
    const destino = new URL(url);
    destino.searchParams.set('v', Date.now() + '-' + Math.random().toString(36).slice(2));
    const respuesta = await fetch(destino, {
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      ...(archivo ? { headers: { Accept: 'application/vnd.github.raw+json' } } : {}),
      signal: cancelar.signal,
    });
    if (respuesta.status === 403 || respuesta.status === 429) throw Error('limite');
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

// Administración guarda en main. Pages puede seguir sirviendo la regla anterior
// hasta que acabe el despliegue. Nunca se usa esa copia para autorizar el acceso.
export async function leerAjustes() {
  try {
    return validar(await json(api + 'ubicacion.json?ref=main', 4096, true));
  } catch (e) {
    // En redes compartidas GitHub puede limitar las consultas anónimas al API.
    if (e.message !== 'limite') throw e;
    return validar(await json(rama + 'ubicacion.json'));
  }
}
export async function leerCentro(id) {
  return validarCentro(await json(rama + fichero(id)), id);
}

// Las comprobaciones frecuentes solo detectan cambios. Nunca conceden el
// acceso. Ante una diferencia se oculta la pantalla y se verifica de nuevo.
export async function sigueVigente(config) {
  const general = validar(await json(rama + 'ubicacion.json'));
  if (general.activa !== config.activa) return false;
  if (!general.activa) return true;
  for (let i = 0; i < config.centros.length; i += 8) {
    const lote = config.centros.slice(i, i + 8);
    const comparaciones = await Promise.all(lote.map(async c => {
      try {
        return JSON.stringify(await leerCentro(c.id)) === JSON.stringify(c);
      } catch (e) {
        if (e.message === 'ausente') return false;
        throw e;
      }
    }));
    if (comparaciones.includes(false)) return false;
  }
  return true;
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

// Solo se conservan nombres de fichero para el caso de cuota agotada.
// Cada ficha, incluida su activación, siempre se vuelve a leer de la rama.
async function listar(admin) {
  let entradas;
  try {
    entradas = await json(api + 'centros?ref=main', 2500000);
  } catch (e) {
    if (!admin && e.message === 'limite') {
      try {
        const dato = JSON.parse(localStorage.getItem(listaLocal));
        const edad = Date.now() - dato.fecha;
        if (edad >= 0 && edad < 3600000 && Array.isArray(dato.ids) && dato.ids.length &&
            dato.ids.length < 1000 && dato.ids.every(idValido) && new Set(dato.ids).size === dato.ids.length)
          return dato.ids;
      } catch {}
    }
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
async function cargarCentros(admin) {
  const ids = await listar(admin);
  const datos = [];
  for (let i = 0; i < ids.length; i += 8)
    datos.push(...(await Promise.all(ids.slice(i, i + 8).map(leerCentro))));
  return datos;
}

export async function leerConfiguracion({ admin = false } = {}) {
  const general = await leerAjustes();
  if (!admin && !general.activa) return { ...general, centros: [] };
  let centros;
  try {
    centros = await cargarCentros(admin);
  } catch (e) {
    if (e.message !== 'ausente' || admin) throw e;
    centros = await cargarCentros(true);
  }
  return { ...general, centros: admin ? centros : centros.filter((c) => c.activo) };
}
