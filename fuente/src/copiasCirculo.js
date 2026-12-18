import { CLAVE_EXAMEN, examenLocal, idValido, leerPersonal, validarExamen } from '../../examen.js';
import { copiasPersonales, escribirConjunto } from './personales.js';

export function validarCirculo({ prep, notas, preguntas }) {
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
    !['auto', 'blanco', 'claro', 'noche'].includes(tema) ||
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
  return {
    prep: { sacerdote, omitir, comentarios, notas: prep.notas, fs, tema },
    notas,
    ...(preguntas === undefined ? {} : { preguntas: validarExamen(preguntas) }),
  };
}

export function copiasCirculo(clave, claveNotas, leerPrep, actualizar, originales) {
  return copiasPersonales({
    clave,
    nombre: 'circulo-estudios',
    validar: validarCirculo,
    leer() {
      // Un fallo de lectura no debe producir una copia vacía.
      JSON.parse(localStorage.getItem(clave) ?? '{}');
      return {
        prep: leerPrep(),
        notas: JSON.parse(localStorage.getItem(claveNotas) ?? '{}'),
        preguntas: leerPersonal() ?? examenLocal(originales),
      };
    },
    describir(d) {
      const n = Object.values(d.notas)
        .flatMap((dia) => Object.values(dia))
        .filter((t) => typeof t === 'string' && t.trim()).length;
      const notas = n === 1 ? '1 nota' : n + ' notas';
      if (!d.preguntas) return notas + ' · Se mantienen tus preguntas actuales';
      const total = d.preguntas.length;
      return notas + ' · ' + (total === 1 ? '1 pregunta' : total + ' preguntas');
    },
    aplicar(d) {
      // Las copias anteriores a 1.3.2 no incluyen la lista. Restaurarlas conserva el examen actual.
      escribirConjunto(localStorage, {
        [clave]: d.prep,
        [claveNotas]: d.notas,
        ...(d.preguntas === undefined ? {} : { [CLAVE_EXAMEN]: d.preguntas }),
      });
      actualizar(d);
    },
    exportar: (datos, fecha) => ({ app: 'circulo-estudios', version: 2, fecha, datos }),
    importar: (copia) => {
      if (copia.app !== 'circulo-estudios' || ![1, 2].includes(copia.version)) throw Error();
      if (copia.version === 2 && !Array.isArray(copia.datos?.preguntas)) throw Error();
      return copia;
    },
  });
}
