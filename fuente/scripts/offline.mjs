// Completa el servicio sin conexión con la lista de archivos publicados y una versión
// que cambia con su contenido.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const out = '../react/';
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => (x.parentPath + '/' + x.name).replaceAll('\\', '/').slice(out.length).replace(/^\//, ''))
  .filter((f) => f !== 'sw.js' && !f.startsWith('arranque-'))
  .sort();
const sw = readFileSync('scripts/sw.js', 'utf8');
const sha = createHash('sha256').update(sw);
for (const f of readdirSync(out).filter((f) => f.startsWith('arranque-')).sort().concat(files))
  sha.update(f).update(readFileSync(out + f));
writeFileSync(
  out + 'sw.js',
  sw
    .replace('__HASH__', sha.digest('hex').slice(0, 16))
    .replace('__FILES__', JSON.stringify(files.map((f) => (f === 'index.html' ? './' : f)))),
);
console.log('Círculo preparado en react/ ·', files.length, 'archivos sin conexión');
