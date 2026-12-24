import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { avisarCambio, ultimaVersion } from '../notificar.js';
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
    if (u.protocol === 'file:') return Response.json({ version: 2, activa });
    if (u.hostname === 'api.github.com') {
      assert.ok(u.pathname.endsWith('/git/trees/main'));
      assert.equal(u.searchParams.get('recursive'), '1');
      return Response.json({sha: '2'.repeat(40), truncated: false, tree:
        [{path: dir + 'ubicacion.json'}, ...indice].map(f => ({path:f.path, type:'blob', mode:'100644'}))});
    }
    assert.equal(u.hostname, 'raw.githubusercontent.com');
    assert.ok(u.pathname.startsWith('/Antonio-Guillen-Peche/Circulo/' + '2'.repeat(40) + '/' + dir));
    if (u.pathname.endsWith('/ubicacion.json')) return Response.json({version:2, activa});
    if (u.pathname.endsWith('/' + fichero(a.id))) return Response.json(a);
    if (u.pathname.endsWith('/' + fichero(b.id)))
      return fallar ? new Response(null, { status: 503 }) : Response.json(corrupto ? {} : b);
    throw Error('destino inesperado');
  });
  assert.deepEqual((await leerConfiguracion()).centros, []);
  assert.equal(consultas.filter(u => u.protocol === 'https:').length, 2);
  assert.deepEqual((await leerConfiguracion({ admin: true })).centros, [a, b]);
  activa = true;
  assert.deepEqual((await leerConfiguracion()).centros, [a]);
  corrupto = true;
  await assert.rejects(leerConfiguracion(), /formato/);
  fallar = true;
  await assert.rejects(leerConfiguracion(), /red/);
});
test('Un despliegue señala un cambio incluso si el interruptor no varía. Nunca concede acceso', async t => {
  const urls = new Set();
  let activa = false, etiqueta = '1';
  t.mock.method(globalThis, 'fetch', async (uri, op) => {
    const url = new URL(uri);
    if (url.hostname === 'circulo-avisos-agp.netlify.app') throw Error('sin aviso');
    assert.ok(url.pathname.endsWith('/ubicacion.json'));
    assert.equal(op.cache, 'no-store');
    assert.ok(!op.headers?.Authorization && !op.body);
    assert.ok(!urls.has(url.href));
    urls.add(url.href);
    return Response.json({version: 2, activa}, {headers:{ETag:etiqueta}});
  });
  const libre = { activa: false, centros: [] }, restringido = { activa: true, centros: [a] };
  await sigueVigente(libre);
  assert.equal(await sigueVigente(libre), true);
  activa = true;
  assert.equal(await sigueVigente(libre), false);
  assert.equal(await sigueVigente(restringido), true);
  etiqueta = '2';
  assert.equal(await sigueVigente(restringido), false);
  assert.equal(await sigueVigente(restringido), true);
});
test('La versión de Netlify solo fuerza una nueva lectura. No se envían fichas ni claves', async t => {
  const revision = 'd'.repeat(40);
  const metodos = [];
  t.mock.method(globalThis, 'fetch', async (uri, op) => {
    assert.equal(String(uri), 'https://circulo-avisos-agp.netlify.app/api/version');
    assert.equal(op.credentials, 'omit');
    assert.equal(op.cache, 'no-store');
    assert.equal(op.referrerPolicy, 'no-referrer');
    assert.equal(op.redirect, 'error');
    assert.ok(!op.body && !op.headers);
    metodos.push(op.method);
    return Response.json({revision});
  });
  assert.equal(await avisarCambio(revision), true);
  assert.equal(await ultimaVersion(), revision);
  assert.equal(await sigueVigente({ revision:'c'.repeat(40), activa:false, centros:[] }), false);
  assert.deepEqual(metodos, ['POST','GET','GET']);
});
test('Las dos posiciones del interruptor corresponden al contenido que guarda Administración', async t => {
  let activa = false;
  t.mock.method(globalThis, 'fetch', async uri => {
    assert.equal(new URL(uri).hostname, 'api.github.com');
    const sha = execFileSync('git',['hash-object','--stdin'],{
      input:serializar({version:2, activa}), encoding:'utf8'
    }).trim();
    return Response.json({sha:'9'.repeat(40),truncated:false,tree:[
      {path:dir+'ubicacion.json', type:'blob',mode:'100644',sha}
    ]});
  });
  for (activa of [false,true]) assert.equal((await leerConfiguracion({admin:true})).activa,activa);
});
test('Al volver se vuelve a consultar main y nunca se mezclan las fichas de dos revisiones', async t => {
  let n=0, sha='6'.repeat(40);
  t.mock.method(globalThis, 'fetch', async (uri, op) => {
    const u = new URL(uri);
    if(u.hostname==='api.github.com'){
      n++;
      return Response.json({sha,truncated:false,tree:
        [{path:dir+'ubicacion.json'}, archivo(a)].map(f=>({path:f.path,type:'blob',mode:'100644'}))});
    }
    assert.ok(u.pathname.startsWith('/Antonio-Guillen-Peche/Circulo/'+sha+'/'+dir));
    if(u.pathname.endsWith('ubicacion.json')) return Response.json({version:2,activa:n>2});
    return Response.json({...a, activo:n===3});
  });
  const primera = await leerConfiguracion();
  assert.equal(primera.activa,false);
  assert.equal(await leerConfiguracion({anterior:primera}),primera);
  assert.equal(n,2);
  sha='7'.repeat(40);
  const actual = await leerConfiguracion({anterior:primera});
  assert.equal(actual.activa,true);
  assert.deepEqual(actual.centros,[a]);
  sha='8'.repeat(40);
  assert.deepEqual((await leerConfiguracion({anterior:actual})).centros,[]);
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

test('Un límite de consultas, un índice incompleto o una revisión inválida nunca dan acceso libre', async t => {
  let respuesta;
  t.mock.method(globalThis, 'fetch', async () => respuesta);
  for (respuesta of [
    new Response(null, {status:429}), new Response(null, {status:403}),
    Response.json({sha:'a'.repeat(40), truncated:true, tree:[]}),
    Response.json({sha:'main', truncated:false, tree:[]}),
    Response.json({sha:'a'.repeat(40), truncated:false, tree:[]})
  ]) await assert.rejects(leerConfiguracion(), /limite|formato|ausente/);
});
