import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validar, serializar, identificar, leerConfiguracion } from '../directorio.js';
import { validarCentro, serializarCentro, fichero } from '../centros.js';
import { editorGitHub, verificarOriginal, revisarBorrado } from '../admin/github.js';

const a = {
  version: 1,
  id: '1'.repeat(16),
  nombre: 'Centro A · Ávila',
  activo: true,
  latitud: 0,
  longitud: 0,
  radioMetros: 50,
};
const b = { ...a, id: '2'.repeat(16), nombre: 'Centro B', activo: false };
const dir = 'pruebas/ubicacion/';
const archivo = (c) => ({ type: 'file', name: c.id + '.json', path: dir + fichero(c.id) });
const indice = [archivo(b), archivo(a)];
const texto = (r) => readFileSync(new URL('../' + r, import.meta.url), 'utf8');

test('El ajuste general solo se desactiva de forma explícita', () => {
  for (const activa of ['false', null, 0, undefined])
    assert.throws(() => validar({ version: 2, activa }), /formato/);
  assert.throws(() => validar({ version: 1, activa: false }), /formato/);
  assert.deepEqual(validar({ version: 2, activa: false }), { version: 2, activa: false });
  assert.ok(validar(JSON.parse(texto('ubicacion.json'))));
  for (const nombre of readdirSync(new URL('../centros', import.meta.url)).filter((s) =>
    s.endsWith('.json'),
  )) {
    assert.ok(validarCentro(JSON.parse(texto('centros/' + nombre)), nombre.slice(0, -5)));
  }
});
test('Solo se aceptan ficheros individuales de la carpeta de la prueba', () => {
  assert.deepEqual(identificar(indice), [a.id, b.id]);
  assert.deepEqual(identificar([]), []);
  for (const dato of [
    null,
    {},
    [archivo(a), archivo(a)],
    [{ ...archivo(b), type: 'dir' }],
    [{ ...archivo(a), name: '../ubicacion.json' }],
    [{ ...archivo(a), path: 'otras/' + fichero(a.id) }],
  ]) {
    assert.throws(() => identificar(dato), /formato/);
  }
});
test('Entrada y administración leen el directorio sin permisos de escritura', async (t) => {
  let activa = false,
    fallar = false,
    corrupto = false;
  const consultas = [];
  t.mock.method(globalThis, 'fetch', async (uri, op) => {
    const u = new URL(uri);
    assert.equal(op.credentials, 'omit');
    assert.equal(op.cache, 'no-store');
    assert.equal(op.method ?? 'GET', 'GET');
    assert.ok(!op.headers?.Authorization && !op.body);
    consultas.push(u);
    if (u.hostname === 'api.github.com') return Response.json(indice);
    if (u.pathname.endsWith('/ubicacion.json')) return Response.json({ version: 2, activa });
    if (u.pathname.endsWith('/' + fichero(a.id))) return Response.json(a);
    if (u.pathname.endsWith('/' + fichero(b.id)))
      return fallar ? new Response(null, { status: 503 }) : Response.json(corrupto ? {} : b);
    throw Error('destino inesperado');
  });
  assert.deepEqual((await leerConfiguracion()).centros, []);
  assert.equal(consultas.length, 1);
  assert.deepEqual((await leerConfiguracion({ admin: true })).centros, [a, b]);
  activa = true;
  assert.deepEqual((await leerConfiguracion()).centros, [a]);
  corrupto = true;
  await assert.rejects(leerConfiguracion(), /formato/);
  fallar = true;
  await assert.rejects(leerConfiguracion(), /red/);
});
test('El editor dirige exclusivamente a la prueba en main. No contiene credenciales', () => {
  const base = 'https://github.com/Aguillenpeche/Circulo/';
  const nuevo = new URL(editorGitHub(a.id, true, serializarCentro(a)));
  assert.equal(nuevo.origin + nuevo.pathname, base + 'new/main');
  assert.equal(nuevo.searchParams.get('filename'), dir + fichero(a.id));
  assert.deepEqual(JSON.parse(nuevo.searchParams.get('value')), a);
  assert.equal(editorGitHub(b.id, false), base + 'edit/main/' + dir + fichero(b.id));
  assert.equal(editorGitHub(null, false), base + 'edit/main/' + dir + 'ubicacion.json');
  assert.throws(() => editorGitHub('../react', false), /formato/);
  for (const path of ['admin/index.html', 'admin/admin.js', 'admin/github.js']) {
    assert.doesNotMatch(texto(path), /github_pat_|authorization:|bearer |type="password"|token de github/i);
  }
});
test('Se detecta un cambio de versión antes de abrir el editor', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    assert.equal(op.credentials, 'omit');
    assert.equal(op.method ?? 'GET', 'GET');
    assert.ok(url.endsWith(dir + fichero(a.id) + '?ref=main'));
    return Response.json(a);
  });
  await verificarOriginal(a.id, serializarCentro(a), serializarCentro);
  await assert.rejects(
    verificarOriginal(a.id, serializarCentro({ ...a, nombre: 'C' }), serializarCentro),
    /conflicto/,
  );
});
test('Solo el programa se incorpora a la caché, nunca los JSON de ubicación', () => {
  const sw = texto('sw.js');
  assert.ok(sw.includes('centros.js'));
  assert.ok(!sw.includes('ubicacion.json') && !sw.includes('centros/'));
  assert.ok(!texto('app/circulo.js').includes('zona-configurar'));
  assert.ok(!texto('index.html').includes('Fijar aquí'));
  assert.deepEqual(JSON.parse(serializar({ version: 2, activa: true, centros: [a] })), {
    version: 2,
    activa: true,
  });
});

test('El borrado se revisa solo para una ficha concreta. El directorio admite cero centros', () => {
  const ruta = 'https://github.com/Aguillenpeche/Circulo/delete/main/' + dir;
  assert.equal(revisarBorrado(b.id), ruta + fichero(b.id));
  for (const id of [null, '', 'ubicacion.json', '../react', a.id + '/..'])
    assert.throws(() => revisarBorrado(id), /formato/);
  const conservar = { name: '.gitkeep', type: 'file', path: dir + 'centros/.gitkeep' };
  assert.deepEqual(identificar([conservar]), []);
  assert.deepEqual(identificar([conservar, archivo(b)]), [b.id]);
  assert.match(texto('admin/index.html'), /id="actualizar"/);
});
