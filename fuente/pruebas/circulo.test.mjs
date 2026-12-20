import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const out = new URL('../../react/', import.meta.url);
const leer = (f) => readFileSync(new URL(f, out), 'utf8');
const png = (f) => {
  const b = readFileSync(new URL(f, out));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test('Cada pantalla de iPhone y iPad tiene su imagen de arranque con el tamaño exacto', () => {
  const html = leer('index.html');
  assert.doesNotMatch(html, /apple-touch-startup-image/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes"/);
  const pantallas = JSON.parse(readFileSync('scripts/pantallas.json', 'utf8'));
  assert.equal(pantallas.length, 23);
  for (const [w, h, escala] of pantallas) {
    for (const [a,b] of [[w,h],[h,w]]) {
      const imagen = 'arranque-blanco-' + a * escala + 'x' + b * escala + '.png';
      assert.deepEqual(png(imagen), [a * escala, b * escala]);
    }
  }
  for (const [w, h] of [[1179, 2556], [1206, 2622], [1320, 2868], [1260, 2736], [1125, 2436]])
    assert.ok(existsSync(new URL(`arranque-blanco-${w}x${h}.png`, out)));
});

test('El logotipo se pinta antes de que cargue la app y el icono es blanco', () => {
  const html = leer('index.html');
  assert.match(html, /<div id="apertura"/);
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="azul-180.png"/);
  assert.match(html, /prefers-color-scheme: dark/);
  assert.match(html, /apagar-identidad 150ms/);
  assert.match(html, /opacity 135ms ease-in-out 150ms/);
  assert.doesNotMatch(html, /html\[data-(?:abriendo|mostrando)\]/);
  assert.match(html, /<circle cx="50" cy="50" r="38"/);
  assert.ok(html.indexOf('id="apertura"') < html.indexOf('id="root"'));
  for (const n of [180, 192, 512]) {
    assert.deepEqual(png(`azul-${n}.png`), [n, n]);
    assert.deepEqual(readFileSync(new URL(`azul-${n}.png`, out)), readFileSync(new URL(`../icono-circulo-${n}.png`, out)));
  }
  const man = JSON.parse(leer('manifest.webmanifest'));
  assert.equal(man.background_color, '#ffffff');
  assert.equal(man.display, 'standalone');
  for (const { src } of man.icons) assert.ok(existsSync(new URL(src, out)), src);
  const b = readFileSync(new URL('azul-180.png', out));
  assert.equal(b[25], 2, 'icono sin transparencia (RGB)');
});

test('El texto del guion está completo', () => {
  const js = readdirSync(new URL('assets/', out)).filter((f) => f.endsWith('.js')).map((f) => leer('assets/' + f)).join('');
  for (const t of [
    'Veni, Sancte Spíritus, reple tuórum corda fidélium',
    'Confíteor Deo omnipoténti',
    'tibi, pater',
    'Misereátur vestri omnípotens Deus',
    'A vínculis peccatórum nostrórum',
    'Curso de retiro espiritual.',
    'por estas culpas pido perdón y penitencia',
  ])
    assert.ok(js.includes(t), t);
});

test('El servicio sin conexión guarda la app y mantiene la versión elegida y renueva el arranque', () => {
  const sw = leer('sw.js');
  assert.doesNotMatch(sw, /__HASH__|__FILES__/);
  const lista = JSON.parse(sw.match(/const files = (\[.*\]);/)[1]);
  assert.ok(lista.includes('./') && lista.includes('manifest.webmanifest'));
  for (const f of lista.filter((f) => f !== './')) assert.ok(existsSync(new URL(f, out)), f);
  assert.ok(!lista.some((f) => f.startsWith('arranque-')));
  assert.match(sw, /const fresca = !!portada;/);
  assert.match(sw, /versiones\.elegida\(\)/);
});
