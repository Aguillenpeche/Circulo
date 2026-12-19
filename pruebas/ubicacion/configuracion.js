import { zonaValida } from './zona.js';

export function centro(datos) {
  if (datos.latitud === null && datos.longitud === null) return null;
  return { lat: datos.latitud, lon: datos.longitud, radio: datos.radioMetros };
}

// Ningún valor ausente, nulo, mal escrito o de otro tipo desactiva la restricción.
// Para abrir sin GPS es necesario publicar expresamente el booleano false.
export function validar(datos) {
  const erronea = () => {
    throw new Error('formato');
  };
  if (
    !datos ||
    typeof datos !== 'object' ||
    Array.isArray(datos) ||
    datos.version !== 1 ||
    typeof datos.activa !== 'boolean' ||
    typeof datos.nombre !== 'string' ||
    datos.nombre.length > 70 ||
    /[\u0000-\u001f]/.test(datos.nombre) ||
    !Object.hasOwn(datos, 'latitud') ||
    !Object.hasOwn(datos, 'longitud') ||
    !Number.isInteger(datos.radioMetros) ||
    datos.radioMetros < 1 ||
    datos.radioMetros > 10000
  )
    erronea();
  const punto = centro(datos);
  if (punto && !zonaValida(punto)) erronea();
  return {
    version: 1,
    activa: datos.activa,
    nombre: datos.nombre.trim(),
    latitud: datos.latitud,
    longitud: datos.longitud,
    radioMetros: datos.radioMetros,
  };
}

export function serializar(datos) {
  return JSON.stringify(validar(datos), null, 2) + '\n';
}

export async function leerConfiguracion() {
  const url = new URL('./ubicacion.json', import.meta.url);
  // Evitar la caché del navegador y del CDN. Se lee siempre el fichero publicado.
  url.searchParams.set('v', Date.now().toString());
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
    if (!respuesta.ok) throw Error('red');
    const contenido = await respuesta.text();
    if (contenido.length > 4096) throw Error('formato');
    let datos;
    try {
      datos = JSON.parse(contenido);
    } catch {
      throw Error('formato');
    }
    return validar(datos);
  } finally {
    clearTimeout(tiempo);
  }
}
