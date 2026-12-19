import { zonaValida, comprobar } from './zona.js';

// Los identificadores son estables. El nombre visible se puede corregir
// sin mover el fichero ni aceptar rutas escritas por el administrador.
export function idValido(id) {
  return typeof id === 'string' && /^[a-f0-9]{16}$/.test(id);
}
export function nuevoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  );
}
export function fichero(id) {
  if (!idValido(id)) throw Error('formato');
  return 'centros/' + id + '.json';
}
export function zonaDe(c) {
  return { lat: c.latitud, lon: c.longitud, radio: c.radioMetros };
}
export function validarCentro(dato, id) {
  if (
    !idValido(id) ||
    !dato ||
    Array.isArray(dato) ||
    dato.version !== 1 ||
    dato.id !== id ||
    typeof dato.activo !== 'boolean' ||
    typeof dato.nombre !== 'string' ||
    !dato.nombre.trim() ||
    dato.nombre.length > 70 ||
    /[\u0000-\u001f\u007f]/.test(dato.nombre) ||
    !zonaValida(zonaDe(dato))
  )
    throw Error('formato');
  return {
    version: 1,
    id,
    nombre: dato.nombre.trim(),
    activo: dato.activo,
    latitud: dato.latitud,
    longitud: dato.longitud,
    radioMetros: dato.radioMetros,
  };
}
export function serializarCentro(c) {
  return JSON.stringify(validarCentro(c, c?.id), null, 2) + '\n';
}

// Se comprueban todos los radios. El punto más cercano no siempre es el
// que permite entrar, porque los radios y la precisión pueden ser distintos.
export function comprobarCentros(centros, punto) {
  let mejor = { estado: 'error' };
  const orden = { dentro: 3, imprecisa: 2, fuera: 1, error: 0 };
  for (const centro of centros) {
    if (centro.activo !== true) continue;
    const r = comprobar(zonaDe(centro), punto);
    if (
      orden[r.estado] > orden[mejor.estado] ||
      (r.estado === mejor.estado && r.distancia < mejor.distancia)
    ) {
      mejor = { ...r, centro };
    }
  }
  return mejor;
}
