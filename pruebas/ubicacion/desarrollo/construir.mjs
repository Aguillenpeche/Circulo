// Desde la raíz: npm ci --prefix fuente && node pruebas/ubicacion/desarrollo/construir.mjs
// Se compila directamente desde las fuentes del Círculo. Nunca se ejecuta la
// configuración de producción, porque esa escribe en react/ y vacía la carpeta.
import { build } from '../../../fuente/node_modules/vite/dist/node/index.js';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { resolve, relative } from 'node:path';

const dir = fileURLToPath(new URL('../', import.meta.url));
const repo = resolve(dir, '../..');
const fuente = resolve(repo, 'fuente');
const destino = resolve(dir, 'app');
const entrada = resolve(fuente, 'src/main.tsx');
const sustituir = (texto, antes, despues) => {
  if (!texto.includes(antes)) throw Error('Ha cambiado el código original. Revisar ' + antes);
  return texto.replace(antes, despues);
};
const aviso = `<div className="zona-activa" role="status">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>
<span><span className="con-zona">{document.documentElement.dataset.centro || 'Dentro de la zona'}</span><span className="sin-zona">Acceso libre</span></span></div>`;
const cerrar = `<button className="ir-copias zona-bloquear" type="button" onClick={()=>{setPanel(false);window.dispatchEvent(new Event('zona-cerrar'))}}>Bloquear Círculo <span aria-hidden="true">›</span></button>`;

await build({
  configFile: false,
  root: fuente,
  publicDir: false,
  base: './',
  plugins: [
    {
      name: 'circulo-pruebas',
      enforce: 'pre',
      transform(texto, id) {
        const ruta = relative(repo, id).replaceAll('\\', '/');
        if (!/^(?:examen\.js|evangelio\.js|fuente\/src\/[^/]+\.[jt]sx?)$/.test(ruta)) return;
        // Incluye el nombre de la base de copias, las descargas, las claves de sesión y los eventos.
        texto = texto.replaceAll('circulo-', 'prueba-geo-circulo-');
        if (id === entrada) {
          const inicio = texto.indexOf('// Funcionamiento sin conexión.');
          if (inicio < 0) throw Error('Revisar el registro de la PWA');
          texto = texto.slice(0, inicio);
          texto = sustituir(
            texto,
            '<small>{fechaLarga(hoy())}</small>',
            aviso + '<small>{fechaLarga(hoy())}</small>',
          );
          texto = sustituir(
            texto,
            '<small className="version-app">Versión',
            cerrar + '<small className="version-app">Versión',
          );
          // El borde se inicializa desde el HTML antes de pedir la ubicación.
          texto = sustituir(texto, "import './borde-ios.js';", '');
          // El menú Aa intercepta el primer toque fuera del panel durante su animación.
          // Si el guion está bloqueado, los gestos pertenecen a la pantalla de acceso.
          texto = sustituir(
            texto,
            'if (!panel || (e.target',
            "if (document.getElementById('root')?.hidden || !panel || (e.target",
          );
          texto = sustituir(
            texto,
            'if (!tragar.current) return;',
            "if (document.getElementById('root')?.hidden || !tragar.current) return;",
          );
          texto = sustituir(
            texto,
            'if (actual < 0 ||',
            "if (document.getElementById('root')?.hidden || actual < 0 ||",
          );
          texto = sustituir(
            texto,
            "const raiz = document.getElementById('root')!;",
            "export function montar(){const raiz = document.getElementById('root')!;",
          );
          texto += '\n}\n';
        }
        return { code: texto, map: null };
      },
    },
  ],
  build: {
    outDir: destino,
    emptyOutDir: true,
    target: ['es2022', 'safari16'],
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    rollupOptions: {
      input: entrada,
      preserveEntrySignatures: 'strict',
      output: {
        entryFileNames: 'circulo.js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
// Reutilizar la protección de iOS de la app habitual en las tres pantallas.
// El HTML de acceso y el de Administración cargan estos recursos antes de React.
const htmlBase = readFileSync(resolve(fuente, 'index.html'), 'utf8');
const borde = Array.from(htmlBase.matchAll(/<style>([\s\S]*?)<\/style>/g))
  .map((bloque) => bloque[1])
  .find((regla) => regla.includes('#color-estado'));
if (!borde || !borde.includes('display-mode: standalone')) throw Error('Revisar el borde superior de iOS');
writeFileSync(resolve(destino, 'borde-ios.css'), borde.replace(/^      /gm, '').trim() + '\n');
writeFileSync(resolve(destino, 'borde-ios.js'), readFileSync(resolve(fuente, 'src/borde-ios.js')));

// El servicio de la prueba tiene alcance, caché y lista de ficheros propios.
const ficheros = [
  'index.html',
  'zona.css',
  'acceso.js',
  'avisos.js',
  'notificar.js',
  'directorio.js',
  'centros.js',
  'zona.js',
  'manifest.webmanifest',
  'simbolo.svg',
  'icono-180.png',
  'icono-192.png',
  'icono-512.png',
  ...readdirSync(destino)
    .sort()
    .map((f) => 'app/' + f),
];
const servicio = readFileSync(resolve(dir, 'desarrollo/servicio.txt'), 'utf8');
if (
  ficheros.every((f) => {
    try {
      readFileSync(resolve(dir, f));
      return true;
    } catch {
      return false;
    }
  })
) {
  const huella = createHash('sha256').update(servicio);
  for (const f of ficheros) huella.update(f).update(readFileSync(resolve(dir, f)));
  writeFileSync(
    resolve(dir, 'sw.js'),
    servicio
      .replace('__ARCHIVOS__', JSON.stringify(ficheros))
      .replace('__VERSION__', huella.digest('hex').slice(0, 16)),
  );
} else throw Error('Faltan archivos de la prueba');
