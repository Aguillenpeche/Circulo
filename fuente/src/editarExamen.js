import { CLAVE_EXAMEN, leerPersonal, validarExamen } from '../../examen.js';

export function modificarPreguntas(lista, { id, texto, posicion, borrar }, nuevoId = Date.now()) {
  const nueva = id === null;
  if (!nueva && !lista.some((p) => p.id === id)) throw Error('Esa pregunta ya no está en el examen.');
  const siguiente = lista.filter((p) => p.id !== id);
  if (borrar) {
    if (nueva) throw Error('Selecciona la pregunta que quieres borrar.');
    return siguiente;
  }
  if (!texto.trim()) throw Error('Escribe el texto de la pregunta.');
  if (/github_pat_|gh[pousr]_[A-Za-z0-9]{20,}/.test(texto.replace(/[\s\u200B-\u200D\u2060]/g, '')))
    throw Error('Parece que has pegado una clave en la pregunta. Retírala antes de guardar.');
  if (!Number.isInteger(posicion) || posicion < 1 || posicion > siguiente.length + 1)
    throw Error(`Escribe una posición entre 1 y ${siguiente.length + 1}.`);
  // Al borrar la última pregunta no se debe reutilizar su id ni heredar sus comentarios.
  while (lista.some((p) => p.id === nuevoId)) nuevoId++;
  siguiente.splice(posicion - 1, 0, { id: id ?? nuevoId, texto: texto.trim() });
  return validarExamen(siguiente);
}

// Comparar antes de escribir para conservar la otra edición y el borrador
// cuando el mismo examen está abierto en dos pestañas del dispositivo.
export async function guardarPreguntas(base, propuesta) {
  const preguntas = validarExamen(propuesta);
  const contenido = JSON.stringify(preguntas);
  async function guardar() {
    let actual;
    try {
      actual = leerPersonal();
    } catch {
      throw Error('No se pudo leer el examen de este dispositivo. Tu texto sigue en el formulario.');
    }
    if (actual && JSON.stringify(actual) !== JSON.stringify(validarExamen(base))) {
      if (JSON.stringify(actual) === contenido) return { preguntas };
      return { conflicto: actual };
    }
    try {
      localStorage.setItem(CLAVE_EXAMEN, contenido);
      if (localStorage.getItem(CLAVE_EXAMEN) !== contenido) throw Error();
    } catch {
      throw Error('No se pudo guardar. Comprueba el espacio libre y el permiso de almacenamiento de este navegador.');
    }
    return { preguntas };
  }
  return globalThis.navigator?.locks?.request
    ? navigator.locks.request(CLAVE_EXAMEN, guardar)
    : guardar();
}
