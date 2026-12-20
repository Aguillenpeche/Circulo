// La caché solo guarda el programa. Nunca guarda la configuración ni una admisión.
const base = self.registration.scope
const prefijo = 'circulo-ubicacion:' + base + ':'
const nombre = prefijo + 'b02a274e6cf52dbf'
const archivos = ["index.html","zona.css","acceso.js","avisos.js","notificar.js","directorio.js","centros.js","zona.js","manifest.webmanifest","simbolo.svg","icono-180.png","icono-192.png","icono-512.png","app/borde-ios.css","app/borde-ios.js","app/circulo.js","app/manrope.woff2","app/signos.woff","app/style.css"].map(r => new URL(r, base).href)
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
  const migrar = ['ae4e86e82081e82c', 'bb595b88ab53cd0f', '2c5647e5b4b2192e', 'ee892409c42f2f85', '78fb4bbb6d9192eb', '385a7af2c22cec40'].some(id => anteriores.includes(prefijo + id))
  await self.clients.claim()
  if(migrar){
    const paginas = await self.clients.matchAll({type:'window'})
    for(const cliente of paginas){
      const url = new URL(cliente.url)
      if(url.hash && url.hash!=='#inicio') continue
      // Con #inicio, navegar al mismo fragmento conserva el documento antiguo.
      url.hash=''
      const destino=url.href
      url.search=''
      // La nueva navegación depende de que termine activate. No esperarla dentro de waitUntil.
      if(url.href===base || url.href===base+'index.html') void cliente.navigate(destino).catch(()=>{})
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
