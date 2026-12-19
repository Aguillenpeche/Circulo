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
