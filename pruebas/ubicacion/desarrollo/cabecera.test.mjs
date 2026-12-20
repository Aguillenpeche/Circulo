import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (nombre) => readFileSync(new URL('../' + nombre, import.meta.url), 'utf8');
const inicio = leer('index.html');
const admin = leer('admin/index.html');

test('El borde de iOS se carga antes del acceso, también en Administración', () => {
  for (const html of [inicio, admin]) {
    assert.match(html, /id="color-estado" aria-hidden="true"/);
    assert.match(html, /rel="stylesheet" href="\.\.?\/app\/borde-ios\.css"/);
    assert.match(html, /type="module" src="\.\.?\/app\/borde-ios\.js"/);
    assert.ok(html.indexOf('borde-ios.js') < html.indexOf('<body>'));
  }
  assert.equal(leer('app/borde-ios.js'), leer('../../fuente/src/borde-ios.js'));
  const sinEspacios = (s) => s.replace(/\s+/g, '');
  assert.ok(sinEspacios(leer('../../fuente/index.html')).includes(sinEspacios(leer('app/borde-ios.css'))));
  assert.doesNotMatch(leer('app/circulo.js'), /getElementById\(["']color-estado["']\)/);
  assert.match(leer('sw.js'), /"app\/borde-ios.css","app\/borde-ios.js"/);
});

test('El aviso de acceso es breve y las etiquetas internas no forman parte del nombre', () => {
  const aviso = inicio.match(/<div class="privacidad">[\s\S]*?<p>([^<]+)<\/p>/)?.[1];
  assert.ok(aviso);
  assert.doesNotMatch(aviso, /github|env[ií]/i);
  assert.doesNotMatch(admin.match(/<p class="pie">([^<]+)<\/p>/)?.[1] || '', /github|env[ií]/i);
  for (const pagina of [inicio, admin, leer('admin/admin.js'), leer('acceso.js'), leer('manifest.webmanifest')]) {
    assert.doesNotMatch(pagina.replaceAll('prueba-geo-circulo-', ''), /\bprueba\b/i);
  }
  assert.doesNotMatch(leer('app/circulo.js'), /Prueba ·|Prueba de centros|Círculo · Prueba/);
});

test('Administración tiene acceso directo e iconos propios, independientes de Círculo', () => {
  const panel = new URL('https://ejemplo.test/Circulo/pruebas/ubicacion/admin/');
  const ruta = new URL(admin.match(/rel="manifest" href="([^"]+)"/)[1], panel);
  assert.equal(ruta.href, panel + 'manifest.webmanifest');
  const app = JSON.parse(leer('admin/manifest.webmanifest'));
  assert.equal(new URL(app.id, panel.origin).href, panel.href);
  for (const campo of ['start_url', 'scope']) assert.equal(new URL(app[campo], ruta).href, panel.href);
  assert.equal(app.display, 'standalone');
  assert.equal(admin.match(/name="apple-mobile-web-app-title" content="([^"]+)"/)[1], app.short_name);
  const iconos = [...admin.matchAll(/rel="(?:apple-touch-icon|icon)"[^>]+sizes="([^"]+)" href="([^"]+)"/g)]
    .map(([, sizes, src]) => ({ sizes, src })).concat(app.icons);
  const servicio = leer('admin/sw.js');
  assert.match(servicio, /"manifest\.webmanifest"/);
  assert.match(admin, /rel="apple-touch-icon" sizes="180x180"/);
  for (const lado of [32, 180, 192, 512]) {
    const { src } = iconos.find(i => i.sizes === lado + 'x' + lado);
    const archivo = src.split('?')[0];
    assert.equal(new URL(archivo, ruta).href, panel + 'admin-' + lado + '.png');
    const png = readFileSync(new URL('../admin/' + archivo, import.meta.url));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), lado);
    assert.equal(png.readUInt32BE(20), lado);
    assert.ok(servicio.includes('"' + archivo.slice(2) + '"'));
  }
  // En la cabecera va el símbolo sin fondo; el icono con fondo es para la pantalla de inicio.
  assert.match(admin, /<a class="marca" href="\.\.\/"><img src="\.\/admin-simbolo\.svg(\?v=\d+)?"/);
  assert.ok(servicio.includes('"admin-simbolo.svg"'));
});
