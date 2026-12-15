// Las dos versiones de Círculo leen el mismo leccionario diario que el Misal.
// La petición es fija. No incluye fechas elegidas, notas ni datos del usuario.
const fuente = 'https://aguillenpeche.github.io/MisalRomano/lecturas.json';
const clave = 'circulo-evangelios-1';
const limite = 60;

/** @typedef {{ cita: string, texto: string[], fin: string, edicion: string }} Evangelio */

/** @returns {Evangelio | null} */
export function extraerEvangelio(dia) {
  for (const [datos, edicion] of [[dia?.mcd, 'Misa de cada día'], [dia, 'Ciudad Redonda']]) {
    if (!Array.isArray(datos?.lecturas)) continue;
    const lectura = datos.lecturas.find((l) =>
      typeof l?.tipo === 'string' && /^evangelio\b/i.test(l.tipo.trim()) &&
      Array.isArray(l.texto) && l.texto.length > 0 &&
      l.texto.every((p) => typeof p === 'string' && p.trim()),
    );
    if (lectura) return {
      cita: typeof lectura.cita === 'string' ? lectura.cita.trim() : '',
      texto: lectura.texto.flatMap((p) => p.split(/\r?\n/)).map((p) => p.trim()).filter(Boolean),
      fin: typeof lectura.fin === 'string' ? lectura.fin.trim() : '',
      edicion,
    };
  }
  return null;
}

/** @returns {Record<string, Evangelio>} */
function archivo() {
  try {
    const datos = JSON.parse(localStorage.getItem(clave) || '{}');
    return Object.fromEntries(Object.entries(datos).filter(([dia, e]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(dia) && typeof e?.cita === 'string' &&
      typeof e.fin === 'string' && typeof e.edicion === 'string' &&
      Array.isArray(e.texto) && e.texto.length && e.texto.every((p) => typeof p === 'string' && p.trim()),
    ));
  } catch {
    return {};
  }
}

/** @returns {Evangelio | null} */
export function evangelioGuardado(fecha) {
  return archivo()[fecha] ?? null;
}

export async function descargarEvangelio(fecha, signal) {
  const respuesta = await fetch(fuente, {
    signal, cache: 'no-cache', credentials: 'omit', referrerPolicy: 'no-referrer',
  });
  if (!respuesta.ok) throw Error('Lecturas no disponibles');
  const datos = await respuesta.json();
  if (!datos?.dias || typeof datos.dias !== 'object') throw Error('Faltan las fechas');
  const guardados = archivo();
  // Se conservan las fechas publicadas, incluido mañana, para leerlas sin red.
  for (const [dia, lecturas] of Object.entries(datos.dias)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) continue;
    const e = extraerEvangelio(lecturas);
    if (!e || (e.edicion === 'Ciudad Redonda' && guardados[dia]?.edicion === 'Misa de cada día')) continue;
    guardados[dia] = e;
  }
  const lectura = guardados[fecha] ?? null;
  for (const dia of Object.keys(guardados).sort().slice(0, -limite)) delete guardados[dia];
  try {
    localStorage.setItem(clave, JSON.stringify(guardados));
  } catch {
    // Si no queda espacio se puede seguir leyendo sin tocar las notas.
  }
  return lectura;
}

// Una respuesta tardía nunca sustituye el texto de otra fecha ni el editor.
export function seguirEvangelio(fecha, mostrar) {
  let vigente = true;
  let peticion;
  let copia = evangelioGuardado(fecha);
  async function cargar() {
    if (!vigente || peticion) return;
    if (!copia) mostrar(null, 'cargando');
    const control = new AbortController();
    peticion = control;
    const limite = setTimeout(() => control.abort(), 9000);
    try {
      copia = await descargarEvangelio(fecha, control.signal);
      if (vigente) mostrar(copia, copia ? 'listo' : 'sin-fecha');
    } catch {
      if (vigente && !copia) mostrar(null, 'sin-red');
    } finally {
      clearTimeout(limite);
      peticion = null;
    }
  }
  if (copia) mostrar(copia, 'listo');
  cargar();
  window.addEventListener('online', cargar);
  return () => {
    vigente = false;
    window.removeEventListener('online', cargar);
    peticion?.abort();
  };
}
