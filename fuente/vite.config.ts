import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// iOS elige la imagen de arranque por tamaño en puntos, escala y orientación,
// y solo la guarda al añadir la app a la pantalla de inicio.
const pantallas: [number, number, number][] = JSON.parse(readFileSync('scripts/pantallas.json', 'utf8'));
const enlaces = pantallas
  .flatMap(([ancho, alto, escala]) =>
    (['portrait', 'landscape'] as const).map((orientacion) => {
      const [w, h] = orientacion === 'portrait' ? [ancho, alto] : [alto, ancho];
      const media = `screen and (device-width:${ancho}px) and (device-height:${alto}px) and (-webkit-device-pixel-ratio:${escala}) and (orientation:${orientacion})`;
      return `<link rel="apple-touch-startup-image" media="${media}" href="arranque-blanco-${w * escala}x${h * escala}.png">`;
    }),
  )
  .join('\n    ');
// El mismo logotipo se pinta en la página mientras carga la app.
const logotipo = readFileSync('scripts/logotipo.svg', 'utf8').trim()
  .replace('../../simbolo.svg', 'data:image/svg+xml;base64,' + readFileSync('../simbolo.svg').toString('base64'));

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'arranque-ios',
      transformIndexHtml: {
        order: 'post',
        handler: (html) =>
          html.replace('<!-- arranque-ios -->', enlaces).replace('<!-- logotipo -->', logotipo),
      },
    },
  ],
  build: {
    outDir: '../react',
    emptyOutDir: true,
    target: ['es2022', 'safari16'],
    assetsInlineLimit: 0,
  },
});
