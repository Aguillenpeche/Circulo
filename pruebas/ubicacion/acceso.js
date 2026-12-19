import { claveZona, zonaValida, numero, posicion, comprobar } from './zona.js';

const $ = (id) => document.getElementById(id);
const app = $('root'),
  acceso = $('acceso'),
  formulario = $('formulario');
const opciones = { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 };
const titulo = 'Círculo de estudios · Prueba de ubicación';
let zona = leerZona(),
  vista,
  sesion,
  reanudar = false,
  montada = false,
  desplazamiento = 0;
let tituloAnterior = '';
const metros = (n) => Math.ceil(n) + ' m';

function leerZona() {
  try {
    const z = JSON.parse(localStorage.getItem(claveZona));
    if (zonaValida(z)) return { lat: z.lat, lon: z.lon, radio: z.radio };
  } catch {}
  return null;
}
function guardar(z) {
  try {
    if (!zonaValida(z)) throw Error();
    const literal = JSON.stringify({ lat: z.lat, lon: z.lon, radio: z.radio });
    localStorage.setItem(claveZona, literal);
    if (localStorage.getItem(claveZona) !== literal) throw Error();
    zona = leerZona();
    return !!zona;
  } catch {
    return false;
  }
}
function mensaje(estado, encabezado, detalle, medidas = '') {
  acceso.dataset.estado = estado;
  $('titulo').textContent = encabezado;
  $('detalle').textContent = detalle;
  $('medidas').hidden = !medidas;
  $('medidas').textContent = medidas;
}
function botones(...ids) {
  for (const b of $('enlaces').children) b.hidden = !ids.includes(b.id);
}
function aviso(texto) {
  $('aviso').hidden = !texto;
  $('aviso').textContent = texto;
}
function configurar(modo = zona ? 'entrar' : 'crear') {
  vista = modo;
  aviso('');
  $('manual').hidden = modo !== 'manual';
  $('radio').hidden = modo === 'entrar';
  $('radio').disabled = $('manual').disabled = $('entrar').disabled = false;
  formulario.hidden = false;
  switch (modo) {
    case 'crear':
      mensaje(
        'inicio',
        'Define la zona de acceso',
        'Sitúate en el centro y elige hasta qué distancia se podrá abrir el Círculo.',
      );
      $('accion').textContent = 'Fijar aquí y entrar';
      botones('escribir');
      break;
    case 'entrar':
      mensaje(
        'cerrado',
        'Acceso al Círculo',
        'Para entrar tienes que estar a un máximo de ' +
          metros(zona.radio) +
          ' del centro guardado en este dispositivo.',
      );
      $('accion').textContent = 'Comprobar ubicación';
      botones('cambiar');
      break;
    case 'editar':
      mensaje(
        'edicion',
        'Zona de prueba',
        'Ajusta el radio del centro guardado o elige otro punto. Los cambios solo se aplicarán aquí.',
      );
      $('accion').textContent = 'Guardar y comprobar';
      botones('fijar', 'escribir', 'borrar', 'volver');
      break;
    case 'manual':
      mensaje(
        'manual',
        'Coordenadas del centro',
        'Escribe el punto de referencia en grados decimales. Para entrar se comprobará la posición del móvil.',
      );
      $('lat').value = zona?.lat.toString() ?? '';
      $('lon').value = zona?.lon.toString() ?? '';
      $('accion').textContent = 'Guardar y comprobar';
      botones('volver');
  }
}
function inicio() {
  formulario.elements.metros.value = String(zona?.radio ?? 50);
  $('lat').value = $('lon').value = '';
  configurar();
}
function detener() {
  const s = sesion;
  sesion = null;
  if (!s) return;
  clearTimeout(s.plazo);
  clearTimeout(s.renovar);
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
function cerrar(estado = '', lectura = null) {
  detener();
  cubrir();
  reanudar = false;
  inicio();
  const datos =
    lectura && !zona
      ? 'Precisión ±' + metros(lectura.precision)
      : lectura && Number.isFinite(lectura.distancia)
        ? 'Distancia aprox. ' + metros(lectura.distancia) + ' · Precisión ±' + metros(lectura.precision)
        : '';
  const errores = {
    fuera: [
      'Estás fuera de la zona',
      'Solo puedes entrar a ' +
        (zona ? metros(zona.radio) : '') +
        ' o menos del centro. Acércate y vuelve a intentarlo.',
    ],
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
    carga: ['No se ha podido abrir', 'Comprueba la conexión y recarga la prueba.'],
    soporte: [
      'Ubicación no disponible',
      'Abre la prueba con HTTPS en un navegador que permita consultar la ubicación.',
    ],
    guardado: ['No se ha guardado la zona', 'Permite guardar datos de este sitio antes de volver a intentarlo.'],
    cambio: ['La zona ha cambiado', 'Vuelve a comprobar la ubicación con el nuevo ajuste.'],
  };
  if (errores[estado]) {
    mensaje(estado, ...errores[estado], datos);
    if (zona) $('accion').textContent = 'Volver a comprobar';
  }
  if (estado === 'carga') $('accion').textContent = 'Recargar la prueba';
  if (!document.hidden) $('titulo').focus({ preventScroll: true });
}
async function abrir(s) {
  if (s.abriendo || !app.hidden) return;
  s.abriendo = true;
  $('accion').textContent = 'Abriendo el Círculo…';
  try {
    const modulo = montada ? null : await import('./app/circulo.js');
    if (s !== sesion || document.hidden || s.recuperando || !app.hidden) return;
    if (Date.now() - s.ultima > 15000) return cerrar('tiempo');
    acceso.hidden = true;
    app.hidden = false;
    app.inert = false;
    if (!montada) {
      modulo.montar();
      montada = true;
    } else {
      document.title = tituloAnterior || 'Círculo · Prueba';
      window.scrollTo(0, desplazamiento);
    }
    if ('serviceWorker' in navigator && modulo) {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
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
    botones('cancelar');
    s.plazo = setTimeout(() => {
      if (s === sesion) cerrar('error');
    }, 5000);
    return;
  }
  cerrar(e.code === 1 ? 'denegada' : e.code === 3 ? 'tiempo' : 'error');
}
function recibir(s, lectura) {
  if (s !== sesion || document.hidden) return;
  const p = posicion(lectura);
  if (!p) return cerrar('error');
  if (p.fecha < s.ultima) return;
  s.recuperando = false;
  const centro = s.fijar ? { lat: p.lat, lon: p.lon, radio: s.radio } : zona;
  const resultado = comprobar(centro, p);
  if (resultado.estado !== 'dentro') {
    // Una primera medida en interiores puede ser muy aproximada. No mostramos
    // el guion mientras el dispositivo intenta dar una medida más precisa.
    if (resultado.estado === 'imprecisa' && !s.ultima) {
      s.dudosa = resultado;
      mensaje(
        'imprecisa',
        'Afinando la ubicación',
        'La primera lectura es imprecisa. Esperamos unos segundos para comprobar si estás dentro.',
        'Precisión ±' + metros(p.precision) + ' · Radio ' + metros(centro.radio),
      );
      return;
    }
    return cerrar(resultado.estado, resultado);
  }
  if (s.fijar) {
    if (!guardar(centro)) return cerrar('guardado');
    s.fijar = false;
  }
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
function comprobarAhora(fijar = false) {
  detener();
  reanudar = false;
  if (document.hidden) return;
  if (!window.isSecureContext || !navigator.geolocation) return cerrar('soporte');
  if (!zona && !fijar) return inicio();
  const s = { fijar, radio: Number(formulario.elements.metros.value), ultima: 0 };
  sesion = s;
  aviso('');
  $('manual').hidden = $('radio').hidden = true;
  $('entrar').disabled = true;
  $('accion').textContent = 'Comprobando ubicación…';
  botones('cancelar');
  mensaje(
    'espera',
    fijar ? 'Localizando el centro' : 'Comprobando tu posición',
    'Si el móvil te pide permiso, permite la ubicación precisa para esta prueba.',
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

formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  if (sesion) return;
  if (acceso.dataset.estado === 'carga') return location.reload();
  const radio = Number(formulario.elements.metros.value);
  if (vista === 'manual' || vista === 'editar') {
    const propuesta =
      vista === 'editar'
        ? { ...zona, radio }
        : { lat: numero($('lat').value), lon: numero($('lon').value), radio };
    if (!zonaValida(propuesta)) return aviso('Comprueba la latitud (−90 a 90) y la longitud (−180 a 180).');
    if (!guardar(propuesta)) return aviso('No se pudo guardar la zona en este dispositivo.');
  }
  comprobarAhora(vista === 'crear');
});
$('cancelar').onclick = () => cerrar();
$('cambiar').onclick = () => configurar('editar');
$('fijar').onclick = () => comprobarAhora(true);
$('escribir').onclick = () => configurar('manual');
$('volver').onclick = () => (vista === 'manual' && zona ? configurar('editar') : inicio());
$('borrar').onclick = () => {
  if (!confirm('¿Borrar la zona guardada para esta prueba?')) return;
  try {
    localStorage.removeItem(claveZona);
    zona = null;
    inicio();
  } catch {
    aviso('No se pudo borrar la zona.');
  }
};
window.addEventListener('zona-cerrar', () => cerrar());
window.addEventListener('zona-configurar', () => {
  cerrar();
  if (zona) configurar('editar');
});
window.addEventListener('storage', (e) => {
  if (e.key !== claveZona && e.key !== null) return;
  zona = leerZona();
  cerrar(zona ? 'cambio' : '');
});

// Evita que una respuesta tardía o la vuelta desde la caché del navegador
// vuelva a mostrar la pantalla anterior sin comprobar la posición.
function suspender() {
  if (!sesion) return;
  reanudar = !app.hidden;
  detener();
  cubrir();
  inicio();
}
function volver() {
  if (document.hidden || !reanudar) return;
  reanudar = false;
  zona = leerZona();
  inicio();
  if (zona) comprobarAhora();
}
document.addEventListener('visibilitychange', () => (document.hidden ? suspender() : volver()));
window.addEventListener('pagehide', suspender);
window.addEventListener('pageshow', volver);
inicio();
