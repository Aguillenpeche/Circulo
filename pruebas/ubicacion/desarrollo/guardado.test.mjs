import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepararCambio } from '../admin/cambios.js';
import { guardarCambio, validarPermiso, leerAdministracion } from '../admin/github.js';

const centro = {
  version: 1, id: 'a'.repeat(16), nombre: 'Santa María · Ávila', activo: true,
  latitud: 40, longitud: -4, radioMetros: 50,
};
const ajustado = { ...centro, radioMetros: 75 };
const acceso = { version: 2, activa: true };
const alta = { accion: 'alta', id: centro.id, antes: null, despues: centro };
const editar = { ...alta, accion: 'editar', antes: centro, despues: ajustado };
const baja = { ...alta, accion: 'borrar', antes: centro, despues: null };
const global = { accion: 'acceso', id: null, antes: acceso, despues: { ...acceso, activa: false } };
const permiso = 'dato-ficticio-de-test';
const api = 'https://api.github.com/repos/Antonio-Guillen-Peche/Circulo';
const dir = 'pruebas/ubicacion/';
const archivo = dir + 'centros/' + centro.id + '.json';
const ajuste = dir + 'ubicacion.json';
const sha = '1'.repeat(40);
const codificar = dato => Buffer.from(JSON.stringify(dato)).toString('base64');
const fichero = (path, dato) => Response.json({
  type: 'file', path, sha, encoding: 'base64', content: codificar(dato),
});
const respuesta = status => new Response(null, { status });

test('Solo se puede guardar una ficha con su identificador o el ajuste general', () => {
  for (const mal of [
    { ...alta, ruta: 'index.html' }, { ...alta, id: '../centros' }, { ...alta, id: 'c'.repeat(16) },
    { ...editar, antes: null }, { ...baja, id: null }, { ...global, accion: 'borrar', despues: null },
    { ...global, despues: { ...global.despues, centros: [] } }, { ...alta, despues: { ...centro, latitud: 100 } },
    { ...editar, despues: { ...ajustado, permiso } },
  ]) assert.throws(() => prepararCambio(mal), /formato/);
  assert.throws(() => prepararCambio({ ...editar, despues: centro }), /sin-cambios/);
});

for (const [propuesta, ruta] of [[alta, archivo], [editar, archivo], [baja, archivo], [global, ajuste]]) {
  test('Lectura y una sola escritura en main para ' + propuesta.accion, async t => {
    let n = 0;
    t.mock.method(globalThis, 'fetch', async (url, op) => {
      assert.equal(op.headers.Authorization, 'Bearer ' + permiso);
      assert.equal(op.cache, 'no-store');
      assert.equal(op.redirect, 'error');
      assert.equal(op.credentials, 'omit');
      assert.equal(op.referrerPolicy, 'no-referrer');
      assert.ok(!url.includes(permiso) && !(op.body || '').includes(permiso));
      const destino = api + '/contents/' + ruta;
      if (++n === 1) {
        assert.equal(op.method, 'GET');
        assert.equal(url, destino + '?ref=main');
        return propuesta.antes ? fichero(ruta, propuesta.antes) : respuesta(404);
      }
      assert.equal(url, destino);
      assert.equal(op.method, propuesta === baja ? 'DELETE' : 'PUT');
      const body = JSON.parse(op.body);
      assert.equal(body.branch, 'main');
      assert.equal(body.sha, propuesta === alta ? undefined : sha);
      if (propuesta === baja) assert.ok(!('content' in body));
      else assert.deepEqual(JSON.parse(Buffer.from(body.content, 'base64').toString('utf8')), propuesta.despues);
      return Response.json({ content: propuesta === baja ? null : { path: ruta }, commit: { sha } });
    });
    const guardado = await guardarCambio(permiso, propuesta);
    assert.equal(guardado.ruta, ruta);
    assert.equal(guardado.revision, sha);
    assert.equal(n, 2);
  });
}

test('La lista de administración se lee de main junto con las fichas y la restricción', async t => {
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    assert.equal(op.method, 'GET');
    assert.equal(op.headers.Authorization, 'Bearer ' + permiso);
    if (url === api) return Response.json({full_name:'Antonio-Guillen-Peche/Circulo',permissions:{push:true}});
    assert.ok(url.endsWith('?ref=main'));
    if (url.includes(ajuste)) return fichero(ajuste, acceso);
    if (url.includes(archivo)) return fichero(archivo, centro);
    assert.equal(url, api + '/contents/' + dir + 'centros?ref=main');
    return Response.json([{ path: archivo, type: 'file', name: centro.id + '.json' }]);
  });
  await validarPermiso(permiso);
  assert.deepEqual(await leerAdministracion(permiso), { ...acceso, centros: [centro] });
});

test('Nunca se sobrescribe una ficha modificada, desaparecida o con campos desconocidos', async t => {
  let actual;
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    assert.equal(op.method, 'GET');
    return actual === undefined ? respuesta(404) : fichero(archivo, actual);
  });
  for (const propuesta of [editar, baja]) {
    actual = undefined;
    await assert.rejects(guardarCambio(permiso, propuesta), /conflicto/);
    actual = ajustado;
    await assert.rejects(guardarCambio(permiso, propuesta), /conflicto/);
    actual = { ...centro, otro: 1 };
    await assert.rejects(guardarCambio(permiso, propuesta), /formato/);
  }
  actual = centro;
  await assert.rejects(guardarCambio(permiso, alta), /conflicto/);
  actual = null;
  await assert.rejects(guardarCambio(permiso, alta), /formato/);
});

test('Errores de permisos, conflicto o conexión sin reenvíos ni éxito simulado', async t => {
  let estado, envios;
  t.mock.method(globalThis, 'fetch', async (url, op) => {
    if (op.method === 'GET') return fichero(archivo, centro);
    envios++;
    if (estado === 200) return Response.json({});
    if (!estado) throw new TypeError('conexión interrumpida');
    return respuesta(estado);
  });
  for (const [codigo, error] of [[401,/permiso/],[403,/escritura/],[409,/conflicto/],
    [422,/conflicto/],[429,/limite/],[503,/incierto/],[200,/incierto/],[0,/incierto/]]) {
    estado = codigo;
    envios = 0;
    await assert.rejects(guardarCambio(permiso, editar), error);
    assert.equal(envios, 1);
  }
});

test('El panel no usa portapapeles, editores externos ni almacena el token en texto plano', () => {
  const leer = ruta => readFileSync(new URL('../admin/' + ruta, import.meta.url), 'utf8');
  for (const ruta of ['index.html','admin.js','permiso.js','github.js','cambios.js'])
    assert.doesNotMatch(leer(ruta), /localStorage|sessionStorage|clipboard|github_pat_|\/edit\/main|console\./);
  assert.match(leer('index.html'), /type="password"/);
  assert.match(leer('permiso.js'), /generateKey\(.*false,/);
  assert.match(leer('permiso.js'), /crypto\.subtle\.encrypt/);
  assert.match(leer('permiso.js'), /crypto\.subtle\.decrypt/);
});
