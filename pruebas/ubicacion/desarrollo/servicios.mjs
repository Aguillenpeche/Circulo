// Desde la raíz, tras modificar HTML, JS o CSS sin recompilar la app:
// node pruebas/ubicacion/desarrollo/servicios.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const dir = fileURLToPath(new URL('../', import.meta.url));
// Lista cerrada de recursos públicos del programa. Los datos se consultan siempre en la red.
const comunes = [
  'apertura.js', 'apertura.css',
  'actualizaciones.js', 'actualizaciones.css', 'zona.css', 'avisos.js', 'notificar.js',
  'directorio.js', 'centros.js', 'zona.js',
];
const estilos = [
  'app/borde-ios.css', 'app/borde-ios.js',
  'app/manrope.woff2', 'app/signos.woff', 'app/style.css',
];

export function servicios() {
  const modelo = readFileSync(resolve(dir, 'desarrollo/servicio.txt'), 'utf8');
  function generar(carpeta, archivos) {
    const integridad = archivos.map(f => 'sha256-' + createHash('sha256')
      .update(readFileSync(resolve(dir, carpeta, f))).digest('base64'));
    const programa = modelo
      .replace('__ARCHIVOS__', JSON.stringify(archivos))
      .replace('__INTEGRIDAD__', JSON.stringify(integridad));
    return programa.replace('__VERSION__', createHash('sha256').update(programa).digest('hex').slice(0, 16));
  }
  return {
    'sw.js': generar('.', [
      'index.html', 'acceso.js', 'manifest.webmanifest', 'simbolo.svg', 'icono-180.png',
      'icono-512.png', 'app/circulo.js', ...comunes, 'icono-192.png', ...estilos,
    ]),
    'admin/sw.js': generar('admin', [
      'index.html', 'admin.js', 'admin.css', 'cambios.js', 'github.js', 'permiso.js',
      'manifest.webmanifest', 'admin-32.png', 'admin-180.png', 'admin-192.png', 'admin-512.png', 'admin-simbolo.svg',
      ...[...comunes, ...estilos].map(f => '../' + f),
    ]),
  };
}

export function generarServicios() {
  for (const [ruta, contenido] of Object.entries(servicios())) writeFileSync(resolve(dir, ruta), contenido);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) generarServicios();
