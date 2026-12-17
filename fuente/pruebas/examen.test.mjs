import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  descargarExamen, examenLocal, preguntasActivas, subtituloExamen, validarExamen,
} from '../../examen.js';
import { validarCirculo } from '../src/copiasCirculo.js';

const leer = (nombre) => readFileSync(new URL('../../' + nombre, import.meta.url), 'utf8');
const inicial = JSON.parse(leer('examen.json'));

test('El JSON del guion contiene solo preguntas válidas. Las dos portadas anuncian la charla', () => {
  assert.deepEqual(validarExamen(inicial), inicial);
  for (const archivo of ['index.html', 'fuente/src/main.tsx']) {
    const texto = leer(archivo);
    assert.match(texto, /libro espiritual o charla/);
    assert.match(texto, /examen\.json/);
  }
});

test('El orden visible cambia sin desplazar las omisiones y los comentarios de la copia anterior', () => {
  const copia = {
    prep: { tema: 'blanco', fs: 17.28, sacerdote: false, notas: {}, omitir: [2, 70], comentarios: { 3: 'C', 42: 'D' } },
    notas: {},
  };
  const { prep } = validarCirculo(copia);
  const lista = validarExamen([{ id: 42, texto: 'Nueva' }, { id: 2, texto: 'Omitida' }, { id: 3, texto: 'Editada' }]);
  assert.deepEqual(preguntasActivas(lista, prep.omitir).map(({ id, numero, texto }) =>
    [numero, texto, prep.comentarios[id]]), [[1, 'Nueva', 'D'], [3, 'Editada', 'C']]);
  assert.match(subtituloExamen(lista), /^3 preguntas ·/);
  assert.match(subtituloExamen(lista.slice(1, 2)), /^1 pregunta ·/);
  assert.match(subtituloExamen(validarExamen([])), /^0 preguntas ·/);
  for (const id of [-3, 0, 1.5, '2', null, 2 ** 53]) {
    assert.throws(() => validarExamen([{ id, texto: 'A' }]));
    assert.throws(() => validarCirculo({ ...copia, prep: { ...prep, omitir: [id] } }));
  }
  for (const id of ['01', '0', '-1', '3A', '9007199254740992']) {
    assert.throws(() => validarCirculo({ ...copia, prep: { ...prep, comentarios: { [id]: 'A' } } }));
  }
});

test('Un corte o un JSON erróneo deja intacta la última lista válida, incluso si está vacía', async () => {
  const datos = new Map();
  const previo = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const red = globalThis.fetch;
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, v),
    } });
    assert.deepEqual(examenLocal(inicial), inicial);
    const enviar = (body, status = 200) => {
      globalThis.fetch = async (ruta, opciones) => {
        assert.equal(ruta, '../examen.json');
        assert.equal(opciones.credentials, 'omit');
        return new Response(body, { status });
      };
      return descargarExamen('../examen.json');
    };
    const buenas = [{ id: 45, texto: 'Texto de prueba' }];
    assert.deepEqual(await enviar(JSON.stringify(buenas)), buenas);
    for (const mal of ['{', '{}', '[null]', '[{"id":2,"texto":"   "}]', JSON.stringify([...buenas, ...buenas])]) {
      await assert.rejects(enviar(mal));
      assert.deepEqual(examenLocal(inicial), buenas);
    }
    await assert.rejects(enviar('[]', 503));
    assert.deepEqual(examenLocal(inicial), buenas);
    assert.deepEqual(await enviar('[]'), []);
    globalThis.fetch = async () => { throw Error('Sin conexión'); };
    await assert.rejects(descargarExamen('../examen.json'));
    assert.deepEqual(examenLocal(inicial), []);
    globalThis.localStorage.setItem = () => { throw Error('Sin espacio'); };
    assert.deepEqual(await enviar(JSON.stringify(buenas)), buenas);
  } finally {
    globalThis.fetch = red;
    if (previo) Object.defineProperty(globalThis, 'localStorage', previo);
    else delete globalThis.localStorage;
  }
});
