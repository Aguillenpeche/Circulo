// Cada pantalla registra el servicio que corresponde a su propia carpeta.
const carpeta = new URL('./', location.href);
const admin = carpeta.pathname.endsWith('/admin/');
const nombre = admin ? 'Administración' : 'Círculo';
const $ = id => document.getElementById(id);

function consultar(servicio, datos) {
  return new Promise(resolve => {
    const canal = new MessageChannel();
    const terminar = valor => {
      clearTimeout(limite);
      canal.port1.close();
      resolve(valor);
    };
    const limite = setTimeout(() => terminar(null), 6000);
    canal.port1.onmessage = e => terminar(e.data);
    try {
      servicio.postMessage(datos, [canal.port2]);
    } catch {
      terminar(null);
    }
  });
}

// No interrumpir una nota, una ficha, una confirmación o la petición del GPS.
function disponible() {
  if (document.hidden || document.activeElement?.matches('input, textarea, [contenteditable=true]') ||
      document.querySelector('#ajustes, dialog[open], [role=dialog]:not([hidden]), [aria-busy=true]')) return false;
  if (admin) return (!$('inicio').hidden && !$('buscar').value) || !$('recargar').hidden;
  if (location.hash && location.hash !== '#inicio') return false;
  return $('root').hidden ? !$('entrar').disabled : !!document.querySelector('#root .round');
}

function aviso(instalar) {
  const panel = document.createElement('dialog');
  panel.id = 'actualizar-app';
  panel.setAttribute('aria-labelledby', 'actualizar-titulo');
  panel.setAttribute('aria-describedby', 'actualizar-texto');
  panel.innerHTML = `
    <strong id="actualizar-titulo" tabindex="-1" autofocus>Actualización disponible</strong>
    <p id="actualizar-texto" role="status"></p>
    <button type="button">Actualizar ahora</button>
    <button type="button">Más tarde</button>`;
  const texto = panel.querySelector('p');
  texto.textContent = nombre + ' tiene una nueva versión. ¿Quieres instalarla ahora?';
  const [ahora, despues] = panel.querySelectorAll('button');
  let aplicando = false;
  despues.onclick = () => panel.close();
  panel.oncancel = e => { if (aplicando) e.preventDefault(); };
  panel.onclose = () => panel.remove();
  ahora.onclick = async () => {
    if (aplicando) return;
    aplicando = ahora.disabled = despues.disabled = true;
    ahora.textContent = 'Actualizando…';
    if (await instalar()) {
      location.reload();
    } else {
      texto.textContent = 'No se ha podido actualizar. Puedes seguir usando la versión actual.';
      ahora.hidden = true;
      despues.textContent = 'Continuar';
      despues.disabled = aplicando = false;
      despues.focus();
    }
  };
  document.body.append(panel);
  panel.showModal();
}

function vigilar(registro) {
  let ofrecida = false;
  let turno = 0;
  // Solo observar la interfaz cuando hay una versión pendiente. Al volver al
  // inicio se consulta de nuevo por si otra ventana ya la ha instalado.
  const espera = new MutationObserver(reintentar);
  let pendiente = false;
  function reintentar() {
    if (pendiente && disponible()) comprobar();
  }
  async function comprobar() {
    if (document.hidden || ofrecida || !registro.active) return;
    const actual = registro.active;
    const consulta = ++turno;
    pendiente = false;
    espera.disconnect();
    const r = await consultar(actual, { tipo: 'consultar-version' });
    if (consulta !== turno || !r?.version || registro.active !== actual || ofrecida) return;
    if (!disponible()) {
      pendiente = true;
      espera.observe(document.body, {
        subtree: true, childList: true, attributes: true,
        attributeFilter: ['hidden', 'disabled', 'aria-busy', 'open'],
      });
      return;
    }
    ofrecida = true;
    aviso(async () => {
      if (registro.active !== actual) return false;
      const respuesta = await consultar(actual, { tipo: 'instalar-version', version: r.version });
      return respuesta?.ok === true;
    });
  }
  function buscar() {
    if (document.hidden) return;
    comprobar();
    if (navigator.onLine && !registro.installing) registro.update().catch(() => {});
  }
  function volver() {
    if (document.hidden) return;
    ofrecida = !!$('actualizar-app');
    buscar();
  }
  document.addEventListener('visibilitychange', volver);
  window.addEventListener('pageshow', e => { if (e.persisted) volver(); });
  window.addEventListener('online', buscar);
  window.addEventListener('hashchange', reintentar);
  document.addEventListener('focusout', reintentar);
  navigator.serviceWorker.addEventListener('controllerchange', comprobar);
  setInterval(buscar, 15 * 60 * 1000);
  buscar();
}

if (window.top === window.self && window.isSecureContext && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('sw.js', carpeta), { scope: carpeta.href, updateViaCache: 'none' })
    .then(vigilar).catch(() => {});
}
