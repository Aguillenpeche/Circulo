'use strict';
// Servicio sin conexión del Círculo de estudios.
const base = self.registration.scope;
const prefix = 'circulo-react:' + base + ':';
const name = prefix + '5a527e425f3863fe';
const files = ["assets/index-9jbVzVDG.js","assets/index-BVr-EKX0.css","assets/manrope-B6Sd7_ZV.woff2","assets/signos-EX4kCn_V.woff","icono-180.png","icono-192.png","icono-512.png","icono-maskable-512.png","./","manifest.webmanifest"];
const urls = files.map((f) => new URL(f, base).href);
const versiones = gestionarVersiones(prefix, name, urls);
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (e) => e.waitUntil(versiones.activar()));
self.addEventListener('message', versiones.mensaje);
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base)) return;
  const url = new URL(event.request.url);
  url.hash = '';
  url.search = '';
  const href = url.href === base + 'index.html' ? base : url.href;
  const portada = /^arranque-blanco-\d+x\d+\.png$/.test(href.slice(base.length));
  // Los paquetes de una versión aplazada pueden tener otros nombres.
  if (!portada && !urls.includes(href) && !href.startsWith(base + 'assets/')) return;
  // Solo las imágenes de arranque de iOS se renuevan siempre desde la red.
  const fresca = !!portada;
  event.respondWith(
    (async () => {
      const cache = await caches.open((await versiones.elegida()).nombre);
      if (fresca)
        try {
          const red = await Promise.race([
            fetch(href, { cache: 'no-cache', credentials: 'omit' }),
            new Promise((_, fallo) => setTimeout(() => fallo(Error('lenta')), 3500)),
          ]);
          if (red.ok) {
            await cache.put(href, red.clone()).catch(() => {});
            return red;
          }
        } catch {}
      const guardada = await cache.match(href);
      if (guardada) return guardada;
      const res = await fetch(event.request);
      if (res.ok) await cache.put(href, res.clone()).catch(() => {});
      return res;
    })(),
  );
});

// El navegador puede activar un servicio nuevo en cuanto se cierran las ventanas.
// La versión que se abre se elige aparte, también tras cerrar la app o reiniciar iOS.
function gestionarVersiones(prefijo, nombre, archivos, lector = '') {
  const publicada = { nombre, archivos, lector };
  const registro = prefijo + 'seleccion';
  const clave = self.registration.scope + '__version-local__';
  let seleccion;

  async function guardar(version) {
    const cache = await caches.open(registro);
    await cache.put(clave, new Response(JSON.stringify(version)));
    seleccion = Promise.resolve(version);
    return version;
  }

  async function leer() {
    const cache = await caches.open(registro);
    const guardada = await cache.match(clave);
    if (guardada) {
      const datos = await guardada.json().catch(() => null);
      if (datos?.nombre?.startsWith(prefijo) && Array.isArray(datos.archivos) &&
          (await caches.keys()).includes(datos.nombre)) return datos;
    }
    // Primer uso o almacenamiento eliminado por el dispositivo.
    return guardar(publicada);
  }

  function elegida() {
    if (!seleccion) seleccion = leer().catch((error) => {
      seleccion = null;
      throw error;
    });
    return seleccion;
  }

  async function activar() {
    const anterior = await elegida();
    const conservar = [registro, nombre, lector, anterior.nombre, anterior.lector];
    const obsoletas = (await caches.keys()).filter((k) => k.startsWith(prefijo) && !conservar.includes(k));
    await Promise.all(obsoletas.map((k) => caches.delete(k)));
    await self.clients.claim();
  }

  async function completa(version) {
    const cache = await caches.open(version.nombre);
    const disponibles = new Set((await cache.keys()).map((r) => r.url));
    return version.archivos.every((url) => disponibles.has(url));
  }

  async function responder(datos) {
    const actual = await elegida();
    if (datos.tipo === 'instalar-version') {
      // Una confirmación pendiente no autoriza otra publicación posterior.
      if (datos.version !== nombre || !(await completa(publicada))) return { ok: false };
      await guardar(publicada);
      return { ok: true };
    }
    if (actual.nombre !== nombre && await completa(publicada)) return { version: nombre };
    return {};
  }

  function mensaje(e) {
    if (!['consultar-version', 'instalar-version'].includes(e.data?.tipo) || !e.ports[0]) return false;
    e.waitUntil(responder(e.data).catch(() => ({ ok: false })).then((datos) => e.ports[0].postMessage(datos)));
    return true;
  }
  return { activar, elegida, completa, mensaje };
}
