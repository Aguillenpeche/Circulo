import { ultimaVersion } from './notificar.js';
import { fichero, idValido, validarCentro } from './centros.js';

const base = 'pruebas/ubicacion/';
const carpeta = base + 'centros';
const api = 'https://api.github.com/repos/Antonio-Guillen-Peche/Circulo/';
const repositorio = 'https://raw.githubusercontent.com/Antonio-Guillen-Peche/Circulo/';
let ultimaMarca, avisoPrevio;
let proximaMarca = 0;
let proximoContraste = 0;
let quedanConsultas = false;
const esRevision = (s) => typeof s === 'string' && /^[a-f0-9]{40}$/.test(s);

export function validar(dato) {
  if (!dato || dato.version !== 2 || typeof dato.activa !== 'boolean') throw Error('formato');
  return { version: 2, activa: dato.activa };
}

export function serializar(dato) {
  return JSON.stringify(validar(dato), null, 2) + '\n';
}

async function json(url, limite = 4096, marca = false) {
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
      signal: cancelar.signal,
    });
    if (respuesta.status === 403 || respuesta.status === 429) throw Error('limite');
    if (!respuesta.ok) throw Error(respuesta.status === 404 ? 'ausente' : 'red');
    if (destino.origin === 'https://api.github.com') {
      const restantes = respuesta.headers.get('x-ratelimit-remaining');
      quedanConsultas = restantes !== null && Number(restantes) > 30;
    }
    const contenido = await respuesta.text();
    if (contenido.length > limite) throw Error('formato');
    try {
      const dato = JSON.parse(contenido);
      return marca ? [respuesta.headers.get('last-modified'), respuesta.headers.get('etag'), validar(dato).activa].join('|') : dato;
    } catch {
      throw Error('formato');
    }
  } finally {
    clearTimeout(tiempo);
  }
}

// La consulta a main devuelve una instantánea completa. No se mezclan el
// interruptor de una revisión y los centros de otra, aunque se esté editando.
async function instantanea() {
  const indice = await json(api + 'git/trees/main?recursive=1', 3500000);
  if (!esRevision(indice?.sha) || indice.truncated !== false || !Array.isArray(indice.tree))
    throw Error('formato');
  const entradas = [];
  let ajuste;
  for (const f of indice.tree) {
    if (typeof f?.path !== 'string') throw Error('formato');
    if (f.path === base + 'ubicacion.json') {
      if (ajuste || f.type !== 'blob' || f.mode !== '100644') throw Error('formato');
      ajuste = f;
    }
    if (!f.path.startsWith(carpeta + '/') || !/\.json$/i.test(f.path)) continue;
    if (f.type !== 'blob' || f.mode !== '100644') throw Error('formato');
    entradas.push({ name: f.path.slice(carpeta.length + 1), type: 'file', path: f.path });
  }
  if (!ajuste) throw Error('ausente');
  return { revision: indice.sha, ids: identificar(entradas), ajuste: ajuste.sha };
}

// La URL incluye la revisión concreta, no una copia mutable de main ni Pages.
export async function leerConfiguracion({ admin = false, anterior = null } = {}) {
  if (!admin && ultimaMarca === undefined) {
    // Marcar el despliegue actual en paralelo. Su respuesta no retrasa la entrada.
    marcaPublicada().then(m => { ultimaMarca ??= m; }).catch(() => {});
  }
  const { revision, ids, ajuste } = await instantanea();
  // Solo reutilizar las reglas en memoria si GitHub acaba de confirmar la misma
  // revisión. El permiso de acceso y la posición se comprueban de nuevo.
  if (!admin && anterior?.revision === revision) return anterior;
  const origen = repositorio + revision + '/' + base;
  // Identificadores de Git de las dos salidas exactas de serializar(). Así
  // basta con leer el índice para conocer el interruptor. Si cambia el
  // formato, se valida el archivo de la misma revisión antes de decidir.
  const general = ajuste === 'ad424b00c4d1348876364e60e58b4e065553eaea'
    ? { version: 2, activa: true }
    : ajuste === '49c32741bf683af755e79b6408f45dafa77e446a'
      ? { version: 2, activa: false }
      : validar(await json(origen + 'ubicacion.json'));
  const centros = [];
  if (admin || general.activa) {
    for (let i = 0; i < ids.length; i += 8) {
      const lote = await Promise.all(ids.slice(i, i + 8).map(async (id) =>
        validarCentro(await json(origen + fichero(id)), id)));
      centros.push(...lote.filter(c => admin || c.activo));
    }
  }
  return { ...general, centros, revision };
}

// La fecha de publicación de Pages solo es una señal de cambio. Ni una
// respuesta de Pages ni el aviso de otra pestaña pueden conceder acceso.
async function marcaPublicada() {
  return json(new URL('./ubicacion.json', import.meta.url), 4096, true);
}

export async function sigueVigente(config) {
  // Los avisos son solo invalidaciones. Un fallo del servicio auxiliar
  // deja disponibles las comprobaciones directas de la rama y de Pages.
  try {
    const revision = await ultimaVersion();
    const anterior = avisoPrevio;
    avisoPrevio = revision;
    if (revision && revision !== config.revision && revision !== anterior) return false;
    // También detectar un cambio hecho sin el panel o con un aviso perdido.
    if (revision && Date.now() < proximaMarca) return true;
    proximaMarca = Date.now() + 20000;
  } catch {}
  // Se reserva la cuota de consultas de la red para las entradas. Un contraste
  // temprano y espaciado detecta también cambios que aún no ha publicado Pages.
  if (quedanConsultas && Date.now() >= proximoContraste) {
    proximoContraste = Date.now() + 180000;
    const actual = await instantanea();
    if (config.revision !== actual.revision) return false;
  }
  const marca = await marcaPublicada();
  const anterior = ultimaMarca;
  ultimaMarca = marca;
  if (anterior === undefined) return marca.endsWith('|' + config.activa);
  return marca === anterior;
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
