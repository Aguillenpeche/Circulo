// Solo se guarda el programa. Cada aplicación elige su propia versión.
const base = self.registration.scope;
const prefijo = 'circulo-ubicacion:' + base + ':';
const publicada = prefijo + 'cd2d4441a583e596';
const archivos = ["index.html","admin.js","admin.css","cambios.js","github.js","permiso.js","manifest.webmanifest","admin-32.png","admin-180.png","admin-192.png","admin-512.png","admin-simbolo.svg","../apertura.js","../apertura.css","../actualizaciones.js","../actualizaciones.css","../zona.css","../avisos.js","../notificar.js","../directorio.js","../centros.js","../zona.js","../app/borde-ios.css","../app/borde-ios.js","../app/manrope.woff2","../app/signos.woff","../app/style.css"].map(r => new URL(r, base).href);
const integridad = ["sha256-Z7LUwxEGmIXr6YnpL2JVkZ7Oev5IP0F7zOM58THgsGg=","sha256-nd1cWXCIKNaLbX1LY/mFuZYn/3gPaq7m9dBFbXgQPmU=","sha256-0wRVet27VEPO3/jUxMuleu2v8PJ38m4C/V6ApgRam+A=","sha256-yiyx/jy8h9MQZn8ZfY50TJZeObM3Ke6hxOuUoERhAcw=","sha256-CmvsQ5kkapYFM4rSu/F8fmfW9UwCk7ad0vjGS9kLaQo=","sha256-+HHYab3F7pOfeXFrNBDgU27tt7XXyLoqMD4GRkVqd9c=","sha256-YvkgssQnV0qTMx6/DY4gH51tfqIOpc0ENDBozBosPXU=","sha256-1GOVF9WH5eWLYOzQLtmaDsdhRUtQ1GIrjwyf8CvEAkU=","sha256-P87SjJhazKAchQS5Fx398cc22wA9+xTy79B0QNqTZVE=","sha256-cJZTPhjXeE4sz+bXUDPuxlJZCq92nOOVg6w9jT7kvjM=","sha256-FvAzX593AdG4Ddo7qyyigY/DTXvZuo8V4YZFQ2NzdiA=","sha256-nDQIjBunQ4T6eo4aw46kaq+RG9WV0hEbTPbbXsopsyo=","sha256-4hdT7dUPA5/f9NoRcpJSDnD5wCh+1YYCN1iMhW0eEEA=","sha256-row0fJRymZiuOYgfLFtwY6/2tCwU8wZgUb9+0191+BQ=","sha256-McXMySlVIHs6UQz3TWKZavnt1S/M4oPCAd0o7wbIKlk=","sha256-HpvbaxVJ7KZDywxcLfeTcqazWXAn0YhAY0g+5xopOig=","sha256-V6/ZQ00I9ZlgjcqxFy+w2ndhrDPUwPc/iyb7JYDd3hM=","sha256-6xZZWYnAoglqeeWUUO9v/FlslIxVHWTjzx1Qm38vqdc=","sha256-p/bzPJlOoNCpf5SSMZE2LOtmE4R4t6685nyYOLmHyaw=","sha256-QpbYTShvRVGiAdkScMtlVwiuKyAZxo0grKZUaoiqVb8=","sha256-OZSifwIM05TzEpJBdG9I2fZznTLg1UWY6Ms4+wtu8Yk=","sha256-2m2H4ppkrBmctOXWcIS8PBBQRZ78RcBQWbXJXF7xmv8=","sha256-fs+QGRXLG8WuxKZrb2c4Y29RmD20USf3NrnKE3900a0=","sha256-7MuBNBBjX65qqyKcr87ruqHkzt7TePh/do6RTlFGoBI=","sha256-jC3vAkwb8xqs82JK48TXASabTsPcdlwEgwg58NNrLZ4=","sha256-B6pHnNEyii9Y3LcRhghvI3sX4wEguKT48ZoZSTN3U0E=","sha256-lFh9JN7SrHs6XLG7IRfXg60Tipz0plp6skKq4xKB2DY="];
const registro = prefijo + 'seleccion';
const clave = base + '__version-local__';

async function elegir(nombre) {
  const cache = await caches.open(registro);
  await cache.put(clave, new Response(nombre));
  return nombre;
}
async function seleccionada() {
  const cache = await caches.open(registro);
  const respuesta = await cache.match(clave);
  const nombre = respuesta && await respuesta.text();
  if (nombre?.startsWith(prefijo) && nombre !== registro && await caches.has(nombre)) return nombre;
  // Primer uso o almacenamiento eliminado por el dispositivo.
  return elegir(publicada);
}

self.addEventListener('install', e => e.waitUntil((async () => {
  // Si el servidor mezcla dos publicaciones, se conserva la instalación anterior.
  const cache = await caches.open(publicada);
  await cache.addAll(archivos.map((url, i) => new Request(url, {
    cache: 'reload', credentials: 'omit', integrity: integridad[i],
  })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // Activar el servicio no equivale a aceptar la actualización de la pantalla.
  const conservar = [registro, publicada, await seleccionada()];
  const viejas = (await caches.keys()).filter(n => n.startsWith(prefijo) && !conservar.includes(n));
  await Promise.all(viejas.map(n => caches.delete(n)));
  await self.clients.claim();
})()));

async function responder(datos) {
  const instalar = datos.tipo === 'instalar-version';
  if (!instalar && await seleccionada() === publicada) return {};
  if (instalar && datos.version !== publicada) return { ok: false };
  const cache = await caches.open(publicada);
  const disponibles = new Set((await cache.keys()).map(r => r.url));
  if (!archivos.every(url => disponibles.has(url))) return { ok: false };
  if (!instalar) return { version: publicada };
  await elegir(publicada);
  return { ok: true };
}

self.addEventListener('message', e => {
  if (!e.ports[0] || !['consultar-version', 'instalar-version'].includes(e.data?.tipo)) return;
  e.waitUntil(responder(e.data).catch(() => ({ ok: false })).then(r => e.ports[0].postMessage(r)));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  url.hash = '';
  url.search = '';
  const recurso = url.href === base ? base + 'index.html' : url.href;
  if (!archivos.includes(recurso)) return;
  e.respondWith((async () => {
    // Hasta que se registre su propio servicio, el panel puede estar bajo el de Círculo.
    if (e.clientId && !base.endsWith('/admin/')) {
      const cliente = await self.clients.get(e.clientId);
      if (cliente?.url.startsWith(base + 'admin/')) return fetch(e.request);
    }
    const cache = await caches.open(await seleccionada());
    return await cache.match(recurso) || fetch(e.request);
  })());
});
