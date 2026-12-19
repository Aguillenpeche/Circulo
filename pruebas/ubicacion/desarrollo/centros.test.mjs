import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comprobarCentros, nuevoId, validarCentro, fichero, serializarCentro } from '../centros.js';

const a = {
  version: 1,
  id: nuevoId(),
  nombre: 'Centro A',
  activo: true,
  latitud: 0,
  longitud: 0,
  radioMetros: 25,
};
const b = { ...a, id: nuevoId(), nombre: 'Centro B', latitud: 0.0007, radioMetros: 100 };
const p = { lat: 0, lon: 0, precision: 5 };
test('Fichero independiente y estable aunque cambie el nombre', () => {
  assert.notEqual(fichero(a.id), fichero(b.id));
  const copia = JSON.parse(serializarCentro({ ...a, nombre: 'San José' }));
  assert.equal(fichero(copia.id), fichero(a.id));
  assert.equal(copia.nombre, 'San José');
  assert.throws(() => validarCentro(a, b.id), /formato/);
  for (const id of ['../ubicacion', 'centros/b', a.id + '?x', 1, null, '', 'A'.repeat(16)]) {
    assert.throws(() => fichero(id), /formato/);
  }
  for (const cambio of [
    { nombre: ' ' },
    { activo: 'true' },
    { radioMetros: 0 },
    { latitud: null },
    { longitud: 181 },
  ]) {
    assert.throws(() => validarCentro({ ...a, ...cambio }, a.id), /formato/);
  }
});
test('Una zona inactiva nunca autoriza la entrada', () => {
  assert.equal(comprobarCentros([{ ...a, activo: false }], p).estado, 'error');
  assert.equal(comprobarCentros([{ ...a, activo: false }, b], p).centro.id, b.id);
  assert.equal(comprobarCentros([], p).estado, 'error');
});
test('Se aplica el radio individual con el margen de precisión', () => {
  assert.equal(comprobarCentros([b, a], p).centro.id, a.id);
  const borde = { ...p, lat: -0.0002 };
  assert.equal(comprobarCentros([a], borde).estado, 'imprecisa');
  const grande = { ...b, radioMetros: 130 };
  const lectura = comprobarCentros([a, grande], borde);
  assert.equal(lectura.estado, 'dentro');
  assert.equal(lectura.centro.id, grande.id);
  assert.equal(comprobarCentros([a, b], { ...p, lat: 0.01 }).estado, 'fuera');
  assert.equal(comprobarCentros([a, b], { ...p, precision: 0 }).estado, 'error');
});
