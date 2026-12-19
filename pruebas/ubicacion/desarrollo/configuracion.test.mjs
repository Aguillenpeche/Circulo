import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validar, serializar, identificar, leerConfiguracion, sigueVigente } from '../directorio.js';
import { validarCentro, fichero } from '../centros.js';
import { prepararCambio } from '../admin/cambios.js';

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
    assert.ok(u.searchParams.get('v'));
    if (u.hostname === 'api.github.com') {
      assert.equal(u.searchParams.get('ref'), 'main');
      if (u.pathname.endsWith('/ubicacion.json')) {
        assert.equal(op.headers.Accept, 'application/vnd.github.raw+json');
        return Response.json({ version: 2, activa });
      }
      assert.ok(u.pathname.endsWith('/centros'));
      return Response.json(indice);
    }
    assert.equal(u.hostname, 'raw.githubusercontent.com');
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
test('Un sondeo detecta la restricción, el cambio de radio, la desactivación y la baja sin leer Pages', async t => {
  const urls = new Set();
  let activa = false, ficha = a;
  t.mock.method(globalThis, 'fetch', async (uri, op) => {
    const url = new URL(uri);
    assert.equal(url.hostname, 'raw.githubusercontent.com');
    assert.equal(op.cache, 'no-store');
    assert.ok(!op.headers?.Authorization && !op.body);
    assert.ok(!urls.has(url.href));
    urls.add(url.href);
    if (url.pathname.endsWith('/ubicacion.json')) return Response.json({version: 2, activa});
    assert.ok(url.pathname.endsWith(fichero(a.id)));
    return ficha ? Response.json(ficha) : new Response(null, {status:404});
  });
  const libre = { activa: false, centros: [] }, restringido = { activa: true, centros: [a] };
  assert.equal(await sigueVigente(libre), true);
  activa = true;
  assert.equal(await sigueVigente(libre), false);
  assert.equal(await sigueVigente(restringido), true);
  for (ficha of [{ ...a, radioMetros: 10 }, { ...a, activo: false }, null]) {
    assert.equal(await sigueVigente(restringido), false);
  }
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
  const bajar = (id) => prepararCambio({ accion: 'borrar', id, antes: b, despues: null });
  assert.equal(bajar(b.id).ruta, dir + fichero(b.id));
  for (const id of [null, '', 'ubicacion.json', '../react', a.id + '/..', a.id])
    assert.throws(() => bajar(id), /formato/);
  const conservar = { name: '.gitkeep', type: 'file', path: dir + 'centros/.gitkeep' };
  assert.deepEqual(identificar([conservar]), []);
  assert.deepEqual(identificar([conservar, archivo(b)]), [b.id]);
  assert.match(texto('admin/index.html'), /id="actualizar"/);
});
