import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validar, centro, serializar } from '../configuracion.js';
import { guardarEnGitHub } from '../admin/github.js';

const muestra = {
  version: 1,
  activa: true,
  nombre: 'Círculo de prueba',
  latitud: 0,
  longitud: 0,
  radioMetros: 75,
};
const borrador = { ...muestra, radioMetros: 150 };
test('Se distingue una zona pendiente de una desactivación explícita', () => {
  const inicio = validar({ ...muestra, latitud: null, longitud: null });
  assert.equal(centro(inicio), null);
  assert.equal(inicio.activa, true);
  assert.equal(validar({ ...inicio, activa: false }).activa, false);
  assert.deepEqual(centro(validar(muestra)), { lat: 0, lon: 0, radio: 75 });
  assert.ok(validar(JSON.parse(readFileSync(new URL('../ubicacion.json', import.meta.url), 'utf8'))));
});
test('Configuración mal formada bloqueada', () => {
  for (const mal of [
    { activa: 'false' },
    { activa: null },
    { activa: undefined },
    { version: 2 },
    { latitud: null },
    { latitud: '0' },
    { longitud: 190 },
    { radioMetros: 0 },
    { radioMetros: 1.5 },
    { radioMetros: NaN },
    { nombre: [] },
  ]) {
    assert.throws(() => validar({ ...muestra, ...mal }), /formato/);
  }
  assert.throws(() => validar({}), /formato/);
});
test('El programa no guarda el JSON en la caché ni ofrece la edición en la app', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(!sw.includes('ubicacion.json'));
  const app = readFileSync(new URL('../app/circulo.js', import.meta.url), 'utf8');
  assert.ok(!app.includes('zona-configurar'));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('Fijar aquí'));
});
test('El guardado comprueba la versión y escribe exclusivamente el JSON del piloto', async (t) => {
  const peticiones = [];
  const prueba = ['github', 'pat', 'SIMULACION'].join('_');
  const sha = '1'.repeat(40);
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    peticiones.push({ url, metodo: op.method, datos: op.body });
    if (op.method === 'GET')
      return Response.json({
        sha,
        encoding: 'base64',
        content: Buffer.from(serializar(muestra)).toString('base64'),
      });
    return Response.json({ commit: { sha: '2'.repeat(40) } });
  });
  await assert.rejects(guardarEnGitHub(prueba, { ...muestra, radioMetros: 12 }, borrador), /conflicto/);
  assert.equal(peticiones.length, 1);
  await guardarEnGitHub(prueba, muestra, borrador);
  assert.equal(peticiones.length, 3);
  assert.ok(
    peticiones.every(
      (p) =>
        p.url ===
        'https://api.github.com/repos/Aguillenpeche/Circulo/contents/pruebas/ubicacion/ubicacion.json' +
          (p.metodo === 'GET' ? '?ref=main' : ''),
    ),
  );
  const datos = JSON.parse(peticiones[2].datos);
  assert.equal(datos.branch, 'main');
  assert.equal(datos.sha, sha);
  assert.equal(Buffer.from(datos.content, 'base64').toString(), serializar(borrador));
  assert.ok(!JSON.stringify(peticiones).includes(prueba));
});
