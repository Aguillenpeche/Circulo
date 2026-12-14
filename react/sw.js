'use strict';
// Servicio sin conexión del Círculo de estudios.
const base = self.registration.scope;
const prefix = 'circulo-react:' + base + ':';
const name = prefix + '13dbfec841d94103';
const files = ["assets/index-BBRGSKOV.css","assets/index-BjtcUyyX.js","assets/manrope-B6Sd7_ZV.woff2","assets/signos-EX4kCn_V.woff","icono-180.png","icono-192.png","icono-512.png","icono-maskable-512.png","./","manifest.webmanifest"];
const urls = files.map((f) => new URL(f, base).href);
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(prefix) && k !== name).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base)) return;
  const url = new URL(event.request.url);
  url.hash = '';
  url.search = '';
  const href = url.href === base + 'index.html' ? base : url.href;
  const portada = /^arranque-blanco-\d+x\d+\.png$/.test(href.slice(base.length));
  if (!portada && !urls.includes(href)) return;
  // La página y las imágenes de arranque se piden primero a la red (hasta 3,5 s):
  // iOS guarda la imagen al añadir la app y debe recibir siempre la publicada.
  const fresca = portada || href === base;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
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
