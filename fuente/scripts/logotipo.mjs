// Desde fuente/, ejecutar «node scripts/logotipo.mjs» al cambiar el símbolo.
// El símbolo vectorial y la tipografía trazada se usan también en el primer dibujo de la app.
import { readFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const marca = readFileSync('scripts/logotipo.svg', 'utf8')
  .replace('../../simbolo.svg', 'data:image/svg+xml;base64,' + readFileSync('../simbolo.svg').toString('base64'));
const [, ancho, alto] = marca.match(/viewBox="0 0 (\d+) (\d+)"/);
function exportar(nombre, w, h, escala) {
  const a = Math.min(w, h) * escala;
  const b = a * alto / ancho;
  const contenido = marca.replace('<svg ', `<svg x="${(w-a)/2}" y="${(h-b)/2}" width="${a}" height="${b}" `);
  const input = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${contenido}</svg>`;
  execFileSync('inkscape', ['--pipe', '--export-area-page', '--export-background=white',
    '--export-background-opacity=1', '--export-png-color-mode=RGB_8', '--export-filename=public/' + nombre], { input });
}
for (const n of [180, 192, 512, 'maskable']) {
  const lado = n === 'maskable' ? 512 : n;
  const nombre = n === 'maskable' ? 'icono-maskable-512.png' : `icono-${n}.png`;
  exportar(nombre, lado, lado, n === 'maskable' ? 0.62 : 0.76);
  copyFileSync('public/' + nombre, `../icono-circulo-${n}.png`);
}
for (const [a, b, e] of JSON.parse(readFileSync('scripts/pantallas.json', 'utf8'))) {
  for (const [w, h] of [[a * e, b * e], [b * e, a * e]]) {
    exportar(`arranque-blanco-${w}x${h}.png`, w, h, 0.5);
  }
}
