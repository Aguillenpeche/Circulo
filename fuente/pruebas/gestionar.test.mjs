import test from 'node:test';
import assert from 'node:assert/strict';
import { modificarPreguntas, publicarExamen } from '../src/examenGitHub.js';
import { confirmarPublicacion, descargarExamen } from '../../examen.js';

const base = [{ id: 2, texto: '¿Uno?' }, { id: 7, texto: '¿Dos?' }];
const alta = { id: null, posicion: 2, texto: ' ¿Cómo va la oración? 🕊 ' };
const lista = modificarPreguntas(base, alta, 1000);
const acceso = 'github_pat_' + 'SIMULACION';
const ruta = 'https://api.github.com/repos/Aguillenpeche/Circulo/contents/examen.json';
const sha = 'a'.repeat(40);
function respuesta(datos) {
  return Response.json({ content: Buffer.from(JSON.stringify(datos)).toString('base64'), encoding: 'base64', sha });
}

test('Alta, edición, orden y baja conservan los ids sin modificar el original', () => {
  assert.deepEqual(lista.map((p) => p.id), [2, 1000, 7]);
  const cambio = modificarPreguntas(lista, { id: 7, posicion: 1, texto: '¿Editada?' });
  assert.deepEqual(cambio[0], { id: 7, texto: '¿Editada?' });
  assert.deepEqual(modificarPreguntas(lista, { id: 1000, borrar: true }), base);
  assert.throws(() => modificarPreguntas(base, { ...alta, texto: '  ' }));
  assert.throws(() => modificarPreguntas(base, { ...alta, posicion: 0 }));
  assert.throws(() => modificarPreguntas(base, { id: 5, borrar: true }));
});

test('Solo se escribe examen.json con su SHA, sin datos personales ni credencial en el archivo', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(opts.headers.Authorization, 'Bearer ' + acceso);
    assert.equal(opts.credentials, 'omit');
    assert.equal(opts.redirect, 'error');
    if (opts.method === 'GET') {
      assert.equal(url, ruta + '?ref=main');
      return respuesta(base);
    }
    assert.equal(opts.method, 'PUT');
    assert.equal(url, ruta);
    const dato = JSON.parse(opts.body);
    assert.equal(dato.branch, 'main');
    assert.equal(dato.sha, sha);
    assert.deepEqual(JSON.parse(Buffer.from(dato.content, 'base64').toString('utf8')), lista);
    return Response.json({ content: { path: 'examen.json', sha: 'b'.repeat(40) } });
  });
  const cambios = lista.map(p => ({ ...p, comentario: 'privado' }));
  assert.deepEqual((await publicarExamen(acceso, base, cambios)).preguntas, lista);
  assert.equal(mock.mock.callCount(), 2);
});

test('Una edición simultánea, un archivo dañado o un token pegado como pregunta impiden la escritura', async (t) => {
  const otra = [{ id: 7, texto: 'Edición paralela' }];
  const mock = t.mock.method(globalThis, 'fetch', async () => respuesta(otra));
  assert.deepEqual((await publicarExamen(acceso, base, lista)).conflicto, otra);
  assert.equal(mock.mock.callCount(), 1);
  mock.mock.mockImplementation(async () => respuesta([base[0], base[0]]));
  await assert.rejects(publicarExamen(acceso, base, lista), /formato/);
  await assert.rejects(publicarExamen(acceso, base, [{ id: 1, texto: acceso }]), /token/);
  await assert.rejects(publicarExamen('no válido', base, lista), /token/);
  assert.equal(mock.mock.callCount(), 2);
});

test('Una respuesta perdida se puede reintentar sin repetir el alta y sin duplicar la petición de escritura', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => respuesta(lista));
  assert.deepEqual((await publicarExamen(acceso, base, lista)).preguntas, lista);
  assert.equal(mock.mock.callCount(), 1);
});

test('Los fallos de permisos y los conflictos del servidor no se presentan como una publicación correcta', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 401 }));
  await assert.rejects(publicarExamen(acceso, base, lista), /caducado/);
  mock.mock.mockImplementation(async (_, opts) =>
    opts.method === 'GET' ? respuesta(base) : new Response('', { status: 409 }));
  await assert.rejects(publicarExamen(acceso, base, lista), /rechazó/);
});

test('La versión antigua de Pages no deshace una publicación recién confirmada', async (t) => {
  let publicada = base;
  t.mock.method(globalThis, 'fetch', async () => Response.json(publicada));
  confirmarPublicacion(lista);
  assert.deepEqual(await descargarExamen('../examen.json'), lista);
  publicada = lista;
  assert.deepEqual(await descargarExamen('../examen.json'), lista);
  publicada = [];
  assert.deepEqual(await descargarExamen('../examen.json'), []);
});
