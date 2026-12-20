import { posicion } from './zona.js';
import { comprobarCentros } from './centros.js';
import { leerConfiguracion, sigueVigente } from './directorio.js?v=8';
import { escucharCambios } from './avisos.js';

const $ = (id) => document.getElementById(id);
const app = $('root'),
  acceso = $('acceso'),
  reanudando = $('reanudando'),
  formulario = $('formulario');
const opciones = { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 };
const intervaloPosicion = 30000;
const limitePosicion = intervaloPosicion + 14000;
const titulo = 'Círculo de estudios';
const metros = (n) => Math.ceil(n) + ' m';
let sesion = null,
  config = null,
  generacion = 0,
  renovarConfig = 0;
let montada = false,
  desplazamiento = 0,
  tituloAnterior = '',
  edicion = null,
  bloqueada = false;

// No usar nunca la zona de la primera maqueta, ni siquiera si se pierde la red.
try {
  localStorage.removeItem('prueba-geo-circulo-zona-1');
} catch {}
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
    const foco = document.activeElement;
    if (app.contains(foco)) {
      if (foco.matches('textarea')) {
        edicion = { foco, inicio: foco.selectionStart, fin: foco.selectionEnd, ruta: location.hash };
      }
      foco.blur();
    }
    // Impedir la lectura y la interacción desde el instante de salir.
    // El formulario permanece oculto hasta que haya que pedir acceso de nuevo.
    app.inert = true;
    app.hidden = true;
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
  edicion = null;
  reanudando.hidden = true;
  acceso.hidden = false;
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
    reanudando.hidden = true;
    if (!acceso.hidden) acceso.hidden = true;
    app.hidden = false;
    app.inert = false;
    if (!montada) {
      modulo.montar();
      montada = true;
    } else {
      document.title = tituloAnterior || titulo;
      const nota = edicion;
      edicion = null;
      if (nota && nota.ruta === location.hash && app.contains(nota.foco)) {
        nota.foco.focus({ preventScroll: true });
        nota.foco.setSelectionRange(nota.inicio, nota.fin);
      }
      window.scrollTo(0, desplazamiento);
    }
  } catch {
    if (s === sesion) cerrar('carga');
  }
}
function fallo(s, e, dudosa = null) {
  if (s !== sesion || document.hidden) return;
  const dentro = !app.hidden && s.ultima > 0;
  if (e.code === 2 || (dentro && e.code === 3)) {
    // Un fallo transitorio nunca concede acceso ni prolonga la última posición.
    // El observador sigue activo por si llega una salida o se revoca el permiso.
    if (s.recuperando) return;
    const restante = dentro ? s.ultima + limitePosicion - Date.now() : 8000;
    if (restante <= 0) return cerrar('tiempo');
    s.recuperando = true;
    clearTimeout(s.plazo);
    clearTimeout(s.renovar);
    if (!dentro) {
      s.abriendo = false;
      mensaje(
        'espera',
        'Buscando señal',
        'La ubicación no está disponible. Esperamos unos segundos para volver a comprobarla.',
      );
      botones('Comprobando ubicación…', true);
    }
    s.plazo = setTimeout(() => {
      if (s === sesion) cerrar(dudosa ? 'imprecisa' : e.code === 3 ? 'tiempo' : 'error', dudosa);
    }, Math.min(8000, restante));
    s.reintento = setTimeout(() => {
      if (s !== sesion || document.hidden || !s.recuperando) return;
      try {
        navigator.geolocation.getCurrentPosition(
          dato => { if (s.recuperando) recibir(s, dato); },
          error => { if (error.code === 1) fallo(s, error); },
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
  // El móvil puede entregar una lectura anterior a la consulta de red.
  if (!p) return fallo(s, { code: 2 });
  if (p.fecha < s.ultima) return;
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
    if (resultado.estado === 'imprecisa' && !app.hidden &&
        resultado.distancia <= resultado.centro.radioMetros) {
      return fallo(s, { code: 2 }, resultado);
    }
    return cerrar(resultado.estado, resultado);
  }
  if (p.fecha === s.ultima) return;
  s.recuperando = false;
  clearTimeout(s.reintento);
  s.centro = resultado.centro;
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
    }, Math.max(0, ultima + limitePosicion - Date.now()));
    try {
      navigator.geolocation.getCurrentPosition(
        (dato) => {
          if (ultima === s.ultima) recibir(s, dato);
        },
        (e) => {
          if (e.code === 1 || ultima === s.ultima) fallo(s, e);
        },
        opciones,
      );
    } catch {
      fallo(s, { code: 2 });
    }
  }, Math.max(0, s.ultima + intervaloPosicion - Date.now()));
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
    if (!vigente) return actualizar(!app.hidden);
    programar(turno, Date.now() - inicio);
  }, sesion ? Math.max(1000, intervalo - transcurrido) : 30000);
}
// Un aviso de publicación puede ser antiguo o afectar solo a otros centros.
// La sesión solo continúa si la fuente confirma las mismas reglas aplicables.
function conservaAcceso(actual, s) {
  if (actual.activa !== config.activa) return false;
  if (!actual.activa) return true;
  const centro = s.centro;
  return centro && actual.centros.some(c => c.activo && c.id === centro.id &&
    c.latitud === centro.latitud && c.longitud === centro.longitud &&
    c.radioMetros === centro.radioMetros && c.nombre === centro.nombre);
}
function mostrarConsulta() {
  if (acceso.hidden) {
    reanudando.hidden = suspendida || document.hidden;
    return;
  }
  mensaje('consulta', 'Acceso al Círculo', 'Comprobando el acceso…');
  botones('Comprobando…', true);
}
async function actualizar(sondeo = false) {
  if (document.hidden || suspendida) return;
  const abierta = sondeo && !app.hidden && sesion;
  if (!abierta) {
    invalidar();
    mostrarConsulta();
  }
  const turno = generacion;
  // Si la confirmación tarda, bloquear mientras llega. Una lectura tardía
  // nunca puede reabrir tras salir, suspender o recibir un aviso del panel.
  const limite = abierta && setTimeout(() => {
    if (turno !== generacion || sesion !== abierta) return;
    detener();
    cubrir();
    mostrarConsulta();
  }, 2000);
  let actual;
  try {
    actual = await leerConfiguracion({ anterior: config });
  } catch (error) {
    if (turno !== generacion || document.hidden) return;
    config = null;
    return cerrar(['formato', 'limite'].includes(error.message) ? error.message : 'red');
  } finally {
    clearTimeout(limite);
  }
  if (turno !== generacion || document.hidden) return;
  if (abierta && sesion === abierta) {
    if (conservaAcceso(actual, abierta)) {
      config = actual;
      return programar(turno);
    }
    detener();
    cubrir();
    mostrarConsulta();
  }
  config = actual;
  document.documentElement.dataset.restriccion = config.activa ? 'activa' : 'abierta';
  // El navegador pide permiso al iniciar la localización si aún lo necesita.
  // Respetar siempre una cancelación o un bloqueo manual.
  if (bloqueada || (config.activa && !config.centros.length)) mostrarEntrada();
  else comprobarAhora();
  if (turno === generacion && !document.hidden) programar(turno);
}
formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  if (sesion || $('entrar').disabled) return;
  if (acceso.dataset.estado === 'carga') return location.reload();
  bloqueada = false;
  actualizar();
});
function bloquear() {
  bloqueada = true;
  cerrar();
}
$('cancelar').onclick = bloquear;
$('cancelar-vuelta').onclick = bloquear;
window.addEventListener('zona-cerrar', bloquear);
let suspendida = false;
function suspender() {
  if (suspendida) return;
  suspendida = true;
  invalidar();
  if (bloqueada) mostrarEntrada();
  else mostrarConsulta();
}
function volver() {
  if (document.hidden || !suspendida) return;
  suspendida = false;
  actualizar();
}
document.addEventListener('visibilitychange', () => (document.hidden ? suspender() : volver()));
window.addEventListener('pagehide', suspender);
window.addEventListener('pageshow', (e) => {
  if (suspendida) volver();
  else if (e.persisted && !app.hidden) actualizar();
});
// Recuperar el foco con la página visible no es volver de segundo plano.
// En primer plano ya se vigilan tanto la posición como los cambios de acceso.
window.addEventListener('focus', volver);
escucharCambios(() => actualizar());
window.addEventListener('offline', () => {
  config = null;
  if (!suspendida && !document.hidden) cerrar('red');
});
window.addEventListener('online', () => {
  if (!document.hidden && !sesion) actualizar();
});
if (document.hidden) suspendida = true;
else actualizar();
