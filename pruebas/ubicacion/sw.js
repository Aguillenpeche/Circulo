// La caché solo guarda el programa. Nunca guarda la configuración ni una admisión.
const base = self.registration.scope
const prefijo = 'circulo-ubicacion:' + base + ':'
const nombre = prefijo + '2c5647e5b4b2192e'
const archivos = ["index.html","zona.css","acceso.js","directorio.js","centros.js","zona.js","manifest.webmanifest","simbolo.svg","icono-180.png","icono-192.png","icono-512.png","app/circulo.js","app/manrope.woff2","app/signos.woff","app/style.css"].map(r => new URL(r, base).href)
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(nombre)
    await cache.addAll(archivos.map(url => new Request(url, {cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', e => e.waitUntil((async () => {
  const anteriores = (await caches.keys()).filter(n => n.startsWith(prefijo) && n !== nombre)
  // Migrar las pantallas de acceso antiguas. No recargar notas ni formularios abiertos.
  const migrar = ['ae4e86e82081e82c', 'bb595b88ab53cd0f'].some(id => anteriores.includes(prefijo + id))
  await self.clients.claim()
  if(migrar){
    const paginas = await self.clients.matchAll({type:'window'})
    for(const cliente of paginas){
      const url = new URL(cliente.url)
      url.search=''
      if(url.hash) continue
      // La nueva navegación depende de que termine activate. No esperarla dentro de waitUntil.
      if(url.href===base || url.href===base+'index.html') void cliente.navigate(cliente.url).catch(()=>{})
    }
  }
  for(const n of anteriores) await caches.delete(n)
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
