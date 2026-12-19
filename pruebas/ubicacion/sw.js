// El instalador solo se invoca tras la primera entrada. La apertura sin red
// sigue exigiendo una posición nueva. La caché no guarda una autorización.
const base = self.registration.scope
const prefijo = 'circulo-ubicacion:' + base + ':'
const nombre = prefijo + 'ae4e86e82081e82c'
const archivos = ["index.html","zona.css","acceso.js","zona.js","manifest.webmanifest","simbolo.svg","icono-180.png","icono-192.png","icono-512.png","app/circulo.js","app/manrope.woff2","app/signos.woff","app/style.css"].map(r => new URL(r, base).href)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(nombre).then(c => c.addAll(archivos.map(url => new Request(url, {cache:'reload'})))))
})
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith(prefijo) && n !== nombre) await caches.delete(n)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return
  const url = new URL(e.request.url)
  url.hash = ''
  url.search = ''
  const clave = url.href === base ? base + 'index.html' : url.href
  if(!archivos.includes(clave)) return
  e.respondWith(caches.open(nombre).then(async c => await c.match(clave) || fetch(e.request)))
})
