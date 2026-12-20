import { posicion } from './zona.js';
import { comprobarCentros } from './centros.js';
import { leerConfiguracion, sigueVigente } from './directorio.js?v=8';
import { escucharCambios } from './avisos.js';

const $ = (id) => document.getElementById(id);
const app = $('root'),
  acceso = $('acceso'),
  formulario = $('formulario');
const opciones = { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 };
const titulo = 'Círculo de estudios';
const metros = (n) => Math.ceil(n) + ' m';
let sesion = null,
  config = null,
  generacion = 0,
  renovarConfig = 0;
let reanudar = false,
  montada = false,
  desplazamiento = 0,
  tituloAnterior = '',
  bloqueada = false;

// No usar nunca la zona de la primera maqueta, ni siquiera si se pierde la red.
try {
  localStorage.removeItem('prueba-geo-circulo-zona-1');
} catch {}
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
}
function mensaje(estado, encabezado, detalle, medidas = '') {
  acceso.dataset.estado = estado;
  $('titulo').textContent = encabezado;
  $('detalle').textContent = detalle;
  $('medidas').hidden = !medidas;
  $('medidas').textContent = medidas;
}
function botones(texto, espera = false) {
  formulario.hidden = false;
  $('accion').textContent = texto;
  $('entrar').disabled = espera;
  $('cancelar').hidden = !espera;
}
function detener() {
  const s = sesion;
  sesion = null;
  delete document.documentElement.dataset.centro;
  if (!s) return;
  clearTimeout(s.plazo);
  clearTimeout(s.renovar);
  clearTimeout(s.reintento);
  if (s.id != null) navigator.geolocation.clearWatch(s.id);
}
function cubrir() {
  if (!app.hidden) {
    desplazamiento = window.scrollY;
    tituloAnterior = document.title;
    if (app.contains(document.activeElement)) document.activeElement.blur();
    app.inert = true;
    app.hidden = true;
    acceso.hidden = false;
    window.scrollTo(0, 0);
  }
  document.title = titulo;
}
function invalidar() {
  generacion++;
  clearTimeout(renovarConfig);
  detener();
  cubrir();
}
function mostrarEntrada() {
  if (!config) {
    mensaje(
      'red',
      'No se puede comprobar el acceso',
      'Necesitas conexión para consultar los centros. Comprueba la red y vuelve a intentarlo.',
    );
    botones('Volver a intentar');
  } else if (!config.activa) {
    mensaje('libre', 'Círculo de estudios', 'La restricción por ubicación está desactivada.');
    botones('Entrar en el Círculo');
  } else if (!config.centros.length) {
    mensaje(
      'pendiente',
      'Acceso restringido',
      'No hay centros activos. Ahora no puedes entrar en el Círculo.',
    );
    botones('Volver a comprobar');
  } else {
    mensaje(
      'cerrado',
      'Acceso al Círculo',
      'Puedes entrar desde cualquiera de los centros activos. El móvil reconocerá el centro automáticamente.',
    );
    botones('Comprobar ubicación');
  }
}
function cerrar(estado = '', lectura = null) {
  invalidar();
  reanudar = false;
  mostrarEntrada();
  const datos =
    lectura && Number.isFinite(lectura.distancia)
      ? 'Distancia aprox. ' +
        metros(lectura.distancia) +
        ' · Radio ' +
        metros(lectura.centro.radioMetros) +
        ' · Precisión ±' +
        metros(lectura.precision)
      : '';
  const errores = {
    fuera: ['Estás fuera de la zona', 'Acércate a uno de los centros activos y vuelve a intentarlo.'],
    imprecisa: [
      'Falta precisión',
      'No podemos confirmar que estás dentro. Activa la ubicación precisa o acércate a una ventana y vuelve a intentarlo.',
    ],
    denegada: [
      'Ubicación desactivada',
      'Permite el acceso a la ubicación de este sitio en los ajustes del navegador y vuelve a intentarlo.',
    ],
    error: ['No hay ubicación fiable', 'Comprueba que la localización esté activada y vuelve a intentarlo.'],
    tiempo: [
      'No llega la ubicación',
      'El móvil ha tardado demasiado en localizarte. Acércate a una ventana o sal al exterior y vuelve a intentarlo.',
    ],
    carga: ['No se ha podido abrir', 'Comprueba la conexión y vuelve a abrir el Círculo.'],
    soporte: [
      'Ubicación no disponible',
      'Abre el Círculo con HTTPS en un navegador que permita consultar la ubicación.',
    ],
    limite: [
      'Acceso pendiente de verificar',
      'Se han agotado temporalmente las consultas de esta red. Inténtalo más tarde.',
    ],
    formato: [
      'Configuración no válida',
      'El administrador debe revisar los centros publicados. El acceso sigue bloqueado.',
    ],
  };
  if (errores[estado]) {
    mensaje(estado, ...errores[estado], datos);
    botones(estado === 'carga' ? 'Volver a abrir' : 'Volver a comprobar');
  }
  if (!document.hidden) $('titulo').focus({ preventScroll: true });
}
async function abrir(s) {
  if (s.abriendo || !app.hidden) return;
  s.abriendo = true;
  botones('Abriendo el Círculo…', true);
  try {
    const modulo = montada ? null : await import('./app/circulo.js');
    if (s !== sesion || document.hidden || s.recuperando || !app.hidden) return;
    if (config.activa && Date.now() - s.ultima > 15000) return cerrar('tiempo');
    acceso.hidden = true;
    app.hidden = false;
    app.inert = false;
    if (!montada) {
      modulo.montar();
      montada = true;
    } else {
      document.title = tituloAnterior || titulo;
      window.scrollTo(0, desplazamiento);
    }
  } catch {
    if (s === sesion) cerrar('carga');
  }
}
function fallo(s, e) {
  if (s !== sesion || document.hidden) return;
  if (e.code === 2) {
    // Si cambia el proveedor, la primera notificación puede ser «sin posición».
    // Cubrir de inmediato y esperar brevemente por una lectura nueva.
    if (s.recuperando) return;
    s.recuperando = true;
    s.abriendo = false;
    cubrir();
    clearTimeout(s.plazo);
    clearTimeout(s.renovar);
    mensaje(
      'espera',
      'Buscando señal',
      'La ubicación no está disponible. Esperamos unos segundos para volver a comprobarla.',
    );
    botones('Comprobando ubicación…', true);
    s.plazo = setTimeout(() => {
      if (s === sesion) cerrar('error');
    }, 8000);
    s.reintento = setTimeout(() => {
      if (s !== sesion || document.hidden || !s.recuperando) return;
      try {
        navigator.geolocation.getCurrentPosition(
          dato => { if (s.recuperando) recibir(s, dato); },
          error => { if (s.recuperando && error.code === 1) fallo(s, error); },
          opciones,
        );
      } catch {}
    }, 550);
    return;
  }
  cerrar(e.code === 1 ? 'denegada' : e.code === 3 ? 'tiempo' : 'error');
}
function recibir(s, lectura) {
  if (s !== sesion || document.hidden) return;
  const p = posicion(lectura);
  // El móvil puede empezar por una lectura anterior a la consulta de red.
  // Mantener la pantalla tapada mientras se obtiene una posición reciente.
  if (!p) return fallo(s, { code: 2 });
  if (p.fecha < s.ultima) return;
  s.recuperando = false;
  clearTimeout(s.reintento);
  const resultado = comprobarCentros(config.centros, p);
  if (resultado.estado !== 'dentro') {
    // Una primera medida en interiores puede ser muy aproximada. No mostramos
    // el guion mientras el dispositivo intenta dar una medida más precisa.
    if (resultado.estado === 'imprecisa' && !s.ultima) {
      s.dudosa = resultado;
      mensaje(
        'imprecisa',
        'Afinando la ubicación',
        'La primera lectura es imprecisa. Esperamos unos segundos para comprobar si estás dentro.',
        'Precisión ±' + metros(p.precision) + ' · Radio ' + metros(resultado.centro.radioMetros),
      );
      return;
    }
    return cerrar(resultado.estado, resultado);
  }
  document.documentElement.dataset.centro = resultado.centro.nombre;
  const actual = document.querySelector('.zona-activa .con-zona');
  if (actual) actual.textContent = resultado.centro.nombre;
  s.ultima = p.fecha;
  clearTimeout(s.plazo);
  clearTimeout(s.renovar);
  // watchPosition no tiene por qué informar si el móvil está quieto.
  // Solicitamos otra posición si lleva 30 s sin una nueva lectura.
  s.renovar = setTimeout(() => {
    if (s !== sesion || document.hidden) return;
    const ultima = s.ultima;
    s.plazo = setTimeout(() => {
      if (s === sesion) cerrar('tiempo');
    }, 14000);
    try {
      navigator.geolocation.getCurrentPosition(
        (dato) => {
          if (ultima === s.ultima) recibir(s, dato);
        },
        (e) => {
          if (ultima === s.ultima) fallo(s, e);
        },
        opciones,
      );
    } catch {
      cerrar('error');
    }
  }, 30000);
  abrir(s);
}
function comprobarAhora() {
  detener();
  if (document.hidden || !config) return;
  if (config.activa && !config.centros.length) return cerrar();
  const s = { ultima: 0 };
  sesion = s;
  if (!config.activa) return abrir(s);
  if (!window.isSecureContext || !navigator.geolocation) return cerrar('soporte');
  botones('Comprobando ubicación…', true);
  mensaje(
    'espera',
    'Comprobando tu posición',
    'Si el móvil te pide permiso, activa la ubicación precisa.',
  );
  s.plazo = setTimeout(() => {
    if (s === sesion) cerrar(s.dudosa ? 'imprecisa' : 'tiempo', s.dudosa);
  }, 16000);
  try {
    s.id = navigator.geolocation.watchPosition(
      (p) => recibir(s, p),
      (e) => fallo(s, e),
      { enableHighAccuracy: true, maximumAge: 0 },
    );
  } catch {
    cerrar('error');
  }
}

// Un sondeo no debe dejar pasar una respuesta antigua tras salir, cambiar
// de pestaña o recibir un aviso del panel. Solo hay un sondeo en curso.
const intervalo = 4000;
function programar(turno, transcurrido = 0) {
  clearTimeout(renovarConfig);
  renovarConfig = setTimeout(async () => {
    if (turno !== generacion || document.hidden) return;
    const inicio = Date.now();
    let vigente = false;
    try { vigente = await sigueVigente(config); } catch {}
    if (turno !== generacion || document.hidden) return;
    if (!vigente) return revisarAcceso();
    programar(turno, Date.now() - inicio);
  }, sesion ? Math.max(1000, intervalo - transcurrido) : 30000);
}
function revisarAcceso() {
  if (document.hidden || suspendida) return;
  const entrar = !bloqueada && !!sesion;
  // Ocultar antes de iniciar la lectura, incluso si la red tarda en contestar.
  actualizar({ entrar });
}
async function actualizar({ entrar = false } = {}) {
  if (document.hidden) return;
  invalidar();
  reanudar = false;
  mensaje('consulta', 'Acceso al Círculo', 'Comprobando el acceso…');
  botones('Comprobando…', true);
  const turno = generacion;
  let actual;
  try {
    actual = await leerConfiguracion({ anterior: config });
  } catch (error) {
    if (turno !== generacion || document.hidden) return;
    config = null;
    return cerrar(['formato', 'limite'].includes(error.message) ? error.message : 'red');
  }
  if (turno !== generacion || document.hidden) return;
  config = actual;
  document.documentElement.dataset.restriccion = config.activa ? 'activa' : 'abierta';
  mostrarEntrada();
  if (!bloqueada && (!config.activa || config.centros.length)) {
    if (entrar || !config.activa) comprobarAhora();
    else if (navigator.permissions?.query) {
      // No forzar el diálogo al abrir el enlace por primera vez.
      try {
        const permiso = await navigator.permissions.query({ name: 'geolocation' });
        if (turno === generacion && !document.hidden && permiso.state === 'granted') comprobarAhora();
      } catch {}
    }
  }
  if (turno === generacion && !document.hidden) programar(turno);
}
formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  if (sesion || $('entrar').disabled) return;
  if (acceso.dataset.estado === 'carga') return location.reload();
  bloqueada = false;
  actualizar({ entrar: true });
});
function bloquear() {
  bloqueada = true;
  cerrar();
}
$('cancelar').onclick = bloquear;
window.addEventListener('zona-cerrar', bloquear);
let suspendida = false;
function suspender() {
  if (suspendida) return;
  suspendida = true;
  reanudar = !app.hidden;
  invalidar();
  mostrarEntrada();
}
function volver() {
  if (document.hidden || !suspendida) return;
  suspendida = false;
  actualizar({ entrar: reanudar });
}
document.addEventListener('visibilitychange', () => (document.hidden ? suspender() : volver()));
window.addEventListener('pagehide', suspender);
window.addEventListener('pageshow', (e) => {
  if (suspendida) volver();
  else if (e.persisted) revisarAcceso();
});
window.addEventListener('focus', () => {
  if (!app.hidden) revisarAcceso();
});
escucharCambios(revisarAcceso);
window.addEventListener('offline', () => {
  config = null;
  cerrar('red');
});
window.addEventListener('online', () => {
  if (!document.hidden && !sesion) actualizar();
});
if (document.hidden) suspendida = true;
else actualizar();
