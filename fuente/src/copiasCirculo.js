import { idValido } from '../../examen.js';
import { copiasPersonales, escribirConjunto } from './personales.js';

export function validarCirculo({ prep, notas }) {
  const mapa = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const textos = (v, clave) =>
    mapa(v) && Object.entries(v).every(([k, t]) => clave.test(k) && typeof t === 'string');
  const { sacerdote, omitir, comentarios, tema, fs } = prep;
  if (
    typeof sacerdote !== 'boolean' ||
    !Array.isArray(omitir) ||
    !omitir.every(idValido) ||
    !textos(comentarios, /^[1-9]\d*$/) ||
    !Object.keys(comentarios).every((id) => idValido(Number(id))) ||
    !textos(prep.notas, /^(evangelio|norma|lectura|asuntos)$/) ||
    !['blanco', 'claro', 'noche'].includes(tema) ||
    ![15.5, 17.28, 20, 23].includes(fs) ||
    !mapa(notas)
  )
    throw Error();
  for (const [dia, partes] of Object.entries(notas)) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(dia) ||
      new Date(dia + 'T12:00:00Z').toISOString().slice(0, 10) !== dia ||
      !mapa(partes) ||
      !Object.entries(partes).every(([k, t]) =>
        k === 'cambiado' ? Number.isSafeInteger(t) : /^[1-8]$/.test(k) && typeof t === 'string',
      )
    )
      throw Error();
  }
  return { prep: { sacerdote, omitir, comentarios, notas: prep.notas, fs, tema }, notas };
}

export function copiasCirculo(clave, claveNotas, leerPrep, actualizar) {
  return copiasPersonales({
    clave,
    nombre: 'circulo-estudios',
    validar: validarCirculo,
    leer() {
      // Un fallo de lectura no debe producir una copia vacía.
      JSON.parse(localStorage.getItem(clave) ?? '{}');
      return { prep: leerPrep(), notas: JSON.parse(localStorage.getItem(claveNotas) ?? '{}') };
    },
    describir(d) {
      const n = Object.values(d.notas)
        .flatMap((dia) => Object.values(dia))
        .filter((t) => typeof t === 'string' && t.trim()).length;
      return n === 1 ? '1 nota' : n + ' notas';
    },
    aplicar(d) {
      escribirConjunto(localStorage, { [clave]: d.prep, [claveNotas]: d.notas });
      actualizar(d);
    },
    exportar: (datos, fecha) => ({ app: 'circulo-estudios', version: 1, fecha, datos }),
    importar: (copia) => {
      if (copia.app !== 'circulo-estudios' || copia.version !== 1) throw Error();
      return copia;
    },
  });
}
