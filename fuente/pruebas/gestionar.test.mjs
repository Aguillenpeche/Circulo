import test from 'node:test';
import assert from 'node:assert/strict';
import { modificarPreguntas } from '../src/editarExamen.js';

const base = [{ id: 2, texto: '¿Uno?' }, { id: 7, texto: '¿Dos?' }];
const alta = { id: null, posicion: 2, texto: ' ¿Cómo va la oración? 🕊 ' };
const lista = modificarPreguntas(base, alta, 1000);
test('Alta, edición, orden y baja conservan los ids sin modificar el original', () => {
  assert.deepEqual(lista.map((p) => p.id), [2, 1000, 7]);
  const cambio = modificarPreguntas(lista, { id: 7, posicion: 1, texto: '¿Editada?' });
  assert.deepEqual(cambio[0], { id: 7, texto: '¿Editada?' });
  assert.deepEqual(modificarPreguntas(lista, { id: 1000, borrar: true }), base);
  assert.throws(() => modificarPreguntas(base, { ...alta, texto: '  ' }));
  assert.throws(() => modificarPreguntas(base, { ...alta, posicion: 0 }));
  assert.throws(() => modificarPreguntas(base, { id: 5, borrar: true }));
});

test('Una posición inválida o una clave pegada por error dejan el examen intacto', () => {
  const copia = structuredClone(base);
  for (const posicion of [0, NaN, 1.5, 4])
    assert.throws(() => modificarPreguntas(base, { ...alta, posicion }), /posición/);
  assert.throws(() => modificarPreguntas(base, { ...alta, texto: 'github_' + 'pat_' + 'EJEMPLO' }), /clave/);
  assert.deepEqual(base, copia);
});

import { guardarPreguntas } from '../src/editarExamen.js';
import { CLAVE_EXAMEN, descargarExamen, examenLocal } from '../../examen.js';
import { copiasCirculo, validarCirculo } from '../src/copiasCirculo.js';

function dispositivo(t) {
  const estado = new Map();
  const previo = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k) => estado.get(k) ?? null,
    setItem: (k, v) => estado.set(k, v),
    removeItem: (k) => estado.delete(k),
  } });
  t.after(() => {
    if (previo) Object.defineProperty(globalThis, 'localStorage', previo);
    else delete globalThis.localStorage;
  });
  return estado;
}

test('El examen personal se guarda sin red, sobrevive a los cambios del original y admite una lista vacía', async (t) => {
  const estado = dispositivo(t);
  const red = t.mock.method(globalThis, 'fetch', () => { throw Error('Sin conexión'); });
  estado.set('circulo-examen-publicado-1', JSON.stringify(base));
  assert.deepEqual(examenLocal([]), base);
  assert.deepEqual(await guardarPreguntas(base, lista), { preguntas: lista });
  estado.set('circulo-examen-publicado-1', JSON.stringify([]));
  assert.deepEqual(examenLocal(base), lista);
  assert.deepEqual(await descargarExamen('./examen.json'), lista);
  await guardarPreguntas(lista, []);
  assert.deepEqual(examenLocal(base), []);
  assert.deepEqual(await descargarExamen('./examen.json'), []);
  assert.equal(red.mock.callCount(), 0);
});

test('El editor no sobrescribe otra ventana, no duplica el alta al reintentar y avisa si falta espacio', async (t) => {
  dispositivo(t);
  await guardarPreguntas(base, lista);
  assert.deepEqual(await guardarPreguntas(base, lista), { preguntas: lista });
  assert.deepEqual(await guardarPreguntas(base, []), { conflicto: lista });
  assert.deepEqual(examenLocal(base), lista);
  localStorage.setItem = () => { throw Error('Sin espacio'); };
  await assert.rejects(guardarPreguntas(lista, []), /espacio/);
  assert.deepEqual(examenLocal(base), lista);
});

test('Si la portada clásica está cargando, una edición local tiene prioridad al llegar la respuesta', async (t) => {
  dispositivo(t);
  let devolver;
  t.mock.method(globalThis, 'fetch', () => new Promise(resolve => { devolver = resolve; }));
  const descarga = descargarExamen('./examen.json');
  await guardarPreguntas(base, lista);
  devolver(Response.json(base));
  assert.deepEqual(await descarga, lista);
  assert.deepEqual(examenLocal([]), lista);
});

test('Las copias de Círculo incluyen preguntas y orden. Se admiten copias anteriores sin preguntas', async (t) => {
  const estado = dispositivo(t);
  const prep = { sacerdote: false, omitir: [2], comentarios: { 7: 'Privado' }, notas: {}, fs: 17.28, tema: 'blanco' };
  const copias = copiasCirculo('p', 'n', () => prep, () => {}, base);
  assert.deepEqual(copias.descargar().datos.datos.preguntas, base);
  await guardarPreguntas(base, lista);
  const copia = copias.descargar().datos;
  assert.equal(copia.version, 2);
  assert.deepEqual(copia.datos.preguntas, lista);
  const abrir = obj => copias.archivo(new Blob([JSON.stringify(obj)]));
  const vieja = await abrir({ ...copia, version: 1, datos: { prep, notas: {} } });
  assert.equal(vieja.datos.preguntas, undefined);
  assert.deepEqual((await abrir(copia)).datos.preguntas, lista);
  await assert.rejects(abrir({ ...copia, datos: { prep, notas: {} } }));
  assert.throws(() => validarCirculo({ ...copia.datos, preguntas: [lista[0], lista[0]] }));
  estado.set(CLAVE_EXAMEN, 'incompleto');
  assert.throws(() => copias.descargar());
  await assert.rejects(guardarPreguntas(lista, []), /leer/);
  assert.equal(estado.get(CLAVE_EXAMEN), 'incompleto');
});
