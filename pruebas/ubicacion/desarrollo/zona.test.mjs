import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { numero, zonaValida, posicion, distancia, comprobar } from '../zona.js';
const centro = { lat: 0, lon: 0, radio: 50 };
const aMetros = (m, precision = 5) => ({ lat: (180 * m) / (Math.PI * 6371000), lon: 0, precision });
test('Dentro, fuera y precisión que se solapa con el borde', () => {
  assert.equal(comprobar(centro, aMetros(40)).estado, 'dentro');
  assert.equal(comprobar(centro, aMetros(48)).estado, 'imprecisa');
  assert.equal(comprobar(centro, aMetros(51)).estado, 'imprecisa');
  assert.equal(comprobar(centro, aMetros(56)).estado, 'fuera');
  assert.equal(comprobar(centro, aMetros(0, 51)).estado, 'imprecisa');
  assert.equal(comprobar(centro, aMetros(0, 50)).estado, 'dentro');
  assert.equal(comprobar(centro, aMetros(0, NaN)).estado, 'error');
  assert.ok(Math.abs(distancia(centro, aMetros(500)) - 500) < 1e-6);
  assert.ok(distancia({ lat: 0, lon: 179.9999 }, { lat: 0, lon: -179.9999 }) < 23);
});
test('Coordenadas decimales y límites', () => {
  assert.equal(numero(' −1,234 '), -1.234);
  for (const mal of ['', ' ', '0x1', '12,2,3', '5 grados']) assert.ok(Number.isNaN(numero(mal)));
  for (const mal of [
    { lat: 91 },
    { lon: 181 },
    { lat: NaN },
    { radio: 10001 },
    { radio: 0 },
    { radio: 1.5 },
    { radio: '50' },
  ])
    assert.ok(!zonaValida({ ...centro, ...mal }));
});
test('Descartar lecturas inválidas y antiguas', () => {
  const ahora = Date.now();
  const dato = { coords: { latitude: 0, longitude: 0, accuracy: 3 }, timestamp: ahora };
  assert.ok(posicion(dato, ahora));
  assert.equal(posicion({ ...dato, timestamp: ahora * 1000 }, ahora).fecha, ahora);
  for (const t of [NaN, ahora + 16000, ahora - 16000, (ahora - 16000) * 1000])
    assert.equal(posicion({ ...dato, timestamp: t }, ahora), null);
  for (const accuracy of [-1, 0, Infinity, NaN, null])
    assert.equal(posicion({ ...dato, coords: { ...dato.coords, accuracy } }, ahora), null);
});
test('Aplicación y almacenamiento independientes', () => {
  const app = readFileSync(new URL('../app/circulo.js', import.meta.url), 'utf8');
  for (const clave of [
    'estudios-1',
    'notas-1',
    'examen-personal-1',
    'examen-publicado-1',
    'evangelios-1',
    'fecha',
    'sesion',
    'preces-lengua',
  ]) {
    assert.ok(app.includes('prueba-geo-circulo-' + clave));
    assert.ok(!app.includes('"circulo-' + clave + '"'));
  }
  assert.ok(!app.includes('serviceWorker.register('));
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  for (const k of ['id', 'start_url', 'scope']) assert.equal(manifest[k], './');
});
