import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { servicios } from './servicios.mjs';

const programas = servicios();
const base = 'https://ejemplo.test/Circulo/pruebas/ubicacion/';

test('Los dos servicios incluyen la última versión de sus recursos y ningún dato de acceso', () => {
  for (const [ruta, programa] of Object.entries(programas)) {
    assert.equal(readFileSync(new URL('../' + ruta, import.meta.url), 'utf8'), programa);
    assert.doesNotMatch(programa, /ubicacion\.json|centros\/|examen\.json|api\.github|netlify\.app/);
    assert.match(programa, /actualizaciones\.css/);
    assert.match(programa, /actualizaciones\.js/);
  }
  assert.doesNotMatch(programas['sw.js'], /admin\.js/);
  assert.doesNotMatch(programas['admin/sw.js'], /circulo\.js/);
});

function almacenamiento() {
  const tablas = new Map();
  return {
    keys: async () => [...tablas.keys()],
    has: async k => tablas.has(k),
    delete: async k => tablas.delete(k),
    async open(k) {
      if (!tablas.has(k)) tablas.set(k, new Map());
      const tabla = tablas.get(k);
      return {
        addAll: async peticiones => {
          for (const r of peticiones) {
            assert.equal(r.credentials, 'omit');
            assert.ok(r.integrity.startsWith('sha256-'));
            tabla.set(r.url, new Response(k));
          }
        },
        put: async (url, respuesta) => tabla.set(url, respuesta),
        keys: async () => [...tabla.keys()].map(url => ({ url })),
        match: async url => tabla.get(url)?.clone(),
        delete: async url => tabla.delete(url),
      };
    },
  };
}

async function iniciar(caches, ruta, codigo) {
  const scope = new URL('./', new URL(ruta, base)).href;
  const eventos = {};
  const self = {
    registration: { scope }, clients: { claim() {} }, skipWaiting() {},
    addEventListener(tipo, f) { eventos[tipo] = f; },
  };
  runInNewContext(codigo, { self, URL, Request, Response, caches });
  for (const tipo of ['install', 'activate']) {
    await new Promise(resolve => eventos[tipo]({ waitUntil: resolve }));
  }
  const mensaje = data => new Promise((resolve, reject) => {
    eventos.message({ data, ports: [{ postMessage: resolve }], waitUntil: p => p.catch(reject) });
  });
  return {
    consultar: async () => (await mensaje({ tipo: 'consultar-version' })).version,
    instalar: async version => (await mensaje({ tipo: 'instalar-version', version })).ok,
    abrir(url = scope) {
      let respuesta;
      eventos.fetch({ request: new Request(url), respondWith: p => { respuesta = p; } });
      return respuesta?.then(r => r.text());
    },
  };
}

test('Aplazar mantiene la versión elegida y actualizar una app deja la otra intacta', async () => {
  const caches = almacenamiento();
  const anterior = ruta => iniciar(caches, ruta, programas[ruta].replace(/'[a-f0-9]{16}'/, "'anterior'"));
  const viejo = await anterior('sw.js');
  const panel = await anterior('admin/sw.js');
  const v1 = await viejo.abrir();
  const p1 = await panel.abrir();
  assert.equal(await viejo.consultar(), undefined);
  const app = await iniciar(caches, 'sw.js', programas['sw.js']);
  const admin = await iniciar(caches, 'admin/sw.js', programas['admin/sw.js']);
  const v2 = await app.consultar();
  const p2 = await admin.consultar();
  assert.ok(v2 && p2 && v2 !== p2);
  assert.equal(await app.abrir(), v1);
  assert.equal(await admin.abrir(), p1);
  assert.equal(await app.instalar(p2), false);
  assert.equal(await admin.instalar(p2), true);
  assert.equal(await admin.abrir(), p2);
  assert.equal(await admin.consultar(), undefined);
  assert.equal(await app.abrir(), v1);
  assert.equal(await app.instalar(v2), true);
  assert.equal(await app.abrir(), v2);
  assert.equal(await app.consultar(), undefined);
  assert.equal(app.abrir(base + 'ubicacion.json'), undefined);
  assert.equal(admin.abrir(base + 'centros/0000000000000000.json'), undefined);
});

test('No se instala una versión incompleta ni se confirma otra posterior por error', async () => {
  const caches = almacenamiento();
  const iniciarCon = id => iniciar(caches, 'sw.js', programas['sw.js'].replace(/'[a-f0-9]{16}'/, "'" + id + "'"));
  const primera = await (await iniciarCon('uno')).abrir();
  const segunda = await (await iniciarCon('dos')).consultar();
  const ultima = await iniciarCon('tres');
  assert.equal(await ultima.instalar(segunda), false);
  const tercera = await ultima.consultar();
  await (await caches.open(tercera)).delete(base + 'acceso.js');
  assert.equal(await ultima.consultar(), undefined);
  assert.equal(await ultima.instalar(tercera), false);
  assert.equal(await ultima.abrir(), primera);
});
