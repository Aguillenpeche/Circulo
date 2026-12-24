// Un solo valor público y ningún dato de las fichas. GitHub decide cuál es
// la revisión de main. Un visitante no puede elegir el valor almacenado.
const permitido = 'https://antonio-guillen-peche.github.io';
const referencia = 'https://api.github.com/repos/Antonio-Guillen-Peche/Circulo/git/ref/heads/main';
const valida = id => typeof id === 'string' && /^[a-f0-9]{40}$/.test(id);
const cabeceras = {
  'Access-Control-Allow-Origin': permitido,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Vary': 'Origin'
};
const estado = status => new Response(null, {status, headers:cabeceras});
const aviso = revision => Response.json({revision}, {headers:cabeceras});

export async function responder(req, abrir, consultar = fetch) {
  if (new URL(req.url).search || req.headers.get('authorization') || req.headers.get('cookie'))
    return estado(400);
  const origen = req.headers.get('origin');
  if (origen !== permitido && (origen || req.method !== 'GET')) return estado(403);
  if (req.method === 'OPTIONS') return estado(204);
  if (!['GET','POST'].includes(req.method)) return estado(405);
  if (req.method === 'POST' && (req.headers.get('content-type') ||
      Number(req.headers.get('content-length') || 0) !== 0)) return estado(400);
  try {
    const store = abrir();
    if (req.method === 'GET') {
      const revision = await store.get('main');
      return revision === null || valida(revision) ? aviso(revision) : estado(503);
    }
    const antes = await store.getWithMetadata('main');
    const r = await consultar(referencia + '?v=' + Date.now(), {
      headers: {Accept:'application/vnd.github+json','User-Agent':'Circulo-Avisos'},
      cache:'no-store', credentials:'omit', redirect:'error', signal: AbortSignal.timeout(4500)
    });
    if (!r.ok) return estado(503);
    const ref = await r.json();
    const id = ref?.object?.sha;
    if (ref.ref !== 'refs/heads/main' || ref.object?.type !== 'commit' || !valida(id))
      return estado(503);
    if (antes?.data !== id) {
      const resultado = await store.set('main', id, antes ? {onlyIfMatch:antes.etag} : {onlyIfNew:true});
      if (!resultado.modified) return estado(409);
    }
    return aviso(id);
  } catch {
    return estado(503);
  }
}
