import test from 'node:test';
import assert from 'node:assert/strict';
import { extraerEvangelio, descargarEvangelio, evangelioGuardado } from '../../evangelio.js';

const texto = { tipo: 'Evangelio', cita: 'Lc 1', texto: ['Uno\nDos'], fin: 'Palabra del Señor.' };
const dia = {
  lecturas: [{ ...texto, cita: 'Alternativa' }],
  mcd: { lecturas: [{ ...texto, tipo: 'Salmo' }, texto] },
};
test('Se toma solo el Evangelio y se prefiere Misa de cada día', () => {
  assert.deepEqual(extraerEvangelio(dia), {
    cita: 'Lc 1', texto: ['Uno', 'Dos'], fin: texto.fin, edicion: 'Misa de cada día',
  });
  assert.equal(extraerEvangelio({ ...dia, mcd: { lecturas: [{ ...texto, texto: [null] }] } }).cita, 'Alternativa');
  assert.equal(extraerEvangelio({ lecturas: [{ ...texto, tipo: 'Salmo' }] }), null);
  assert.equal(extraerEvangelio(null), null);
});

test('Guarda cada día por separado y no envía ni reemplaza las notas', async (t) => {
  const copia = new Map([['circulo-notas-1', 'nota de prueba']]);
  const clave = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k) => copia.get(k), setItem: (k, v) => copia.set(k, v),
  } });
  t.after(() => clave ? Object.defineProperty(globalThis, 'localStorage', clave) : delete globalThis.localStorage);
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url, '/MisalRomano/lecturas.json');
    assert.equal(new URL(url, 'https://antonio-guillen-peche.github.io/Circulo/react/').origin,
      'https://antonio-guillen-peche.github.io');
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.referrerPolicy, 'no-referrer');
    assert.equal(opts.body, undefined);
    return Response.json({ dias: { '2026-12-15': dia } });
  });
  assert.equal(await descargarEvangelio('2026-12-14'), null);
  assert.equal(evangelioGuardado('2026-12-15').cita, 'Lc 1');
  assert.equal(evangelioGuardado('2026-12-14'), null);
  assert.equal(copia.get('circulo-notas-1'), 'nota de prueba');
});
