import test from 'node:test';
import assert from 'node:assert/strict';
import { rotar, diaLocal } from '../src/historial.js';
import { escribirConjunto } from '../src/personales.js';

test('La rotación mantiene 12 días distintos, el cambio anterior, 12 manuales y tres de seguridad', () => {
  let filas = [];
  function crear(tipo, dia) {
    const nueva = { tipo, dia, id: (filas.at(-1)?.id || 0) + 1 };
    const { previa, borrar } = rotar(filas, nueva);
    filas = filas.filter((f) => !borrar.includes(f));
    if (previa) previa.tipo = 'anterior';
    filas.push(nueva);
  }
  for (let n = 1; n <= 16; n++) {
    const dia = diaLocal(new Date(2026, 11, n, 0, 1));
    crear('automatica', dia);
    crear('manual', dia);
    crear('automatica', dia);
    crear('seguridad', dia);
  }
  const autos = filas.filter((f) => f.tipo === 'automatica');
  assert.equal(autos.length, 12);
  assert.equal(autos[0].dia, '2026-12-05');
  assert.equal(new Set(autos.map((f) => f.dia)).size, 12);
  for (const [k, v] of Object.entries({ anterior: 1, seguridad: 3, manual: 12 }))
    assert.equal(filas.filter((f) => f.tipo === k).length, v);
});

test('Si falta espacio a mitad de una restauración se recuperan los valores previos', () => {
  const estado = new Map([
    ['a', '"anterior"'],
    ['b', '"previo"'],
  ]);
  const almacen = {
    getItem: (k) => estado.get(k) ?? null,
    setItem: (k, v) => {
      if (k === 'b') throw Error('sin espacio');
      estado.set(k, v);
    },
    removeItem: (k) => estado.delete(k),
  };
  assert.throws(() => escribirConjunto(almacen, { a: 'a', n: 5, b: 'mucho más largo' }));
  assert.deepEqual(
    [...estado],
    [
      ['a', '"anterior"'],
      ['b', '"previo"'],
    ],
  );
});

import { validarCirculo } from '../src/copiasCirculo.js';
test('La copia del Círculo conserva notas de asistencia, preparación y comentarios del examen', () => {
  const datos = {
    prep: {
      tema: 'noche',
      fs: 20,
      sacerdote: true,
      omitir: [3],
      comentarios: { 2: 'Comentario' },
      notas: { evangelio: 'Preparación' },
    },
    notas: { '2026-12-15': { 2: 'Nota personal', cambiado: 1 }, '2026-12-08': { 5: 'Examen' } },
  };
  assert.deepEqual(validarCirculo(datos), datos);
  assert.throws(() => validarCirculo({ ...datos, notas: { '2026-02-31': { 2: 'Fecha imposible' } } }));
  assert.throws(() =>
    validarCirculo({ ...datos, notas: { '2026-02-20': { 9: 'Parte que no existe' } } }),
  );
  assert.throws(() => validarCirculo({ ...datos, prep: { ...datos.prep, comentarios: { 1: {} } } }));
});
