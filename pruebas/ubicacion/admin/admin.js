import { posicion, numero } from '../zona.js';
import { validar, leerConfiguracion, serializar } from '../configuracion.js';
import { guardarEnGitHub } from './github.js';

const $ = (id) => document.getElementById(id);
const radios = [...document.querySelectorAll('[data-radio]')];
const editar = $('formulario');
const revision = $('revision');
let original,
  borrador,
  lectura = 0,
  guardando = false,
  operacion = 0,
  espera,
  fin = 0,
  gps = null;
if (window.top !== window.self) {
  document.body.textContent = 'Abre Administración en una ventana independiente.';
  throw Error('Vista integrada no disponible');
}
if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.tema = 'noche';

function decir(id, texto = '', fallo = false) {
  const el = $(id);
  el.textContent = texto;
  el.hidden = !texto;
  el.classList.toggle('fallo', fallo);
}
function guardarControles(bloquear) {
  guardando = bloquear;
  for (const id of ['editar', 'guardar', 'comprobar', 'copiar', 'permiso']) $(id).disabled = bloquear;
  $('guardar').textContent = bloquear ? 'Guardando…' : 'Guardar en GitHub';
  $('editor').hidden = bloquear;
}
function cambiarPagina(pagina, titulo) {
  ++operacion;
  clearTimeout(espera);
  fin = 0;
  $('permiso').value = '';
  for (const id of ['formulario', 'revision', 'exito']) $(id).hidden = id !== pagina;
  $('titulo').textContent = titulo;
  window.scrollTo(0, 0);
  $('titulo').focus({ preventScroll: true });
}
function resumen(c) {
  const quien = c.nombre || 'Centro';
  const donde =
    c.latitud === null
      ? 'Sin ubicación guardada'
      : quien + ' · ' + c.latitud + ', ' + c.longitud + ' · ' + c.radioMetros + ' m';
  return donde + (c.activa ? '' : ' · Acceso sin restricción');
}
function actualizarPanel() {
  const activa = $('activa').checked;
  const radio = Number($('metros').value);
  for (const b of radios) b.setAttribute('aria-pressed', String(Number(b.dataset.radio) === radio));
  decir(
    'actual',
    activa
      ? 'Solo podrán entrar quienes estén dentro del radio elegido.'
      : 'Se podrá entrar desde cualquier lugar sin pedir la ubicación.',
  );
  if (gps)
    decir(
      'precision',
      'Precisión estimada de ±' +
        Math.ceil(gps.precision) +
        ' m.' +
        (gps.precision > radio ? ' Vuelve a localizar el centro con mejor señal.' : ''),
      gps.precision > radio,
    );
  decir('aviso');
}
function rellenar(c) {
  $('activa').checked = c.activa;
  $('nombre').value = c.nombre;
  $('lat').value = c.latitud ?? '';
  $('lon').value = c.longitud ?? '';
  $('metros').value = c.radioMetros;
  gps = null;
  decir('precision');
  actualizarPanel();
}
async function cargar() {
  cambiarPagina('', 'Administración');
  $('recargar').hidden = true;
  decir('carga', 'Consultando la zona publicada…');
  try {
    original = await leerConfiguracion();
    rellenar(original);
    decir('carga');
    editar.hidden = false;
  } catch (e) {
    decir(
      'carga',
      e.message === 'formato'
        ? 'El archivo publicado no tiene el formato esperado. Revisa ubicacion.json en GitHub.'
        : 'No se pudo consultar la ubicación publicada. Comprueba la conexión.',
      true,
    );
    $('recargar').hidden = false;
  }
}
function detenerGPS() {
  lectura++;
  $('localizar').disabled = false;
  $('revisar').disabled = false;
  $('localizar').querySelector('span').textContent = 'Usar mi ubicación actual';
}
$('localizar').onclick = () => {
  if (!window.isSecureContext || !navigator.geolocation)
    return decir('precision', 'Activa la localización o introduce las coordenadas.', true);
  const solicitud = ++lectura;
  $('localizar').disabled = $('revisar').disabled = true;
  $('localizar').querySelector('span').textContent = 'Localizando…';
  decir('precision');
  const error = (e) => {
    if (solicitud !== lectura) return;
    detenerGPS();
    decir(
      'precision',
      e?.code === 1
        ? 'Permite la ubicación en el navegador o introduce las coordenadas.'
        : 'No se pudo obtener una ubicación reciente. Vuelve a intentarlo.',
      true,
    );
  };
  try {
    navigator.geolocation.getCurrentPosition(
      (dato) => {
        if (solicitud !== lectura) return;
        const p = posicion(dato);
        if (!p) return error();
        detenerGPS();
        gps = p;
        $('lat').value = String(+p.lat.toFixed(6));
        $('lon').value = String(+p.lon.toFixed(6));
        actualizarPanel();
      },
      error,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 14000 },
    );
  } catch {
    error();
  }
};
editar.addEventListener('input', (e) => {
  if (['lat', 'lon'].includes(e.target.id)) {
    detenerGPS();
    gps = null;
    decir('precision');
  }
  actualizarPanel();
});
for (const boton of radios)
  boton.onclick = () => {
    $('metros').value = boton.dataset.radio;
    actualizarPanel();
  };
editar.onsubmit = (e) => {
  e.preventDefault();
  if ($('revisar').disabled) return;
  const vacio = !$('lat').value.trim() && !$('lon').value.trim();
  const activa = $('activa').checked;
  const radioMetros = Number($('metros').value);
  if (!/^\d{1,5}$/.test($('metros').value.trim()) || radioMetros < 1 || radioMetros > 10000)
    return decir('aviso', 'Elige un radio de 1 a 10.000 metros sin decimales.', true);
  if (activa && vacio) return decir('aviso', 'Fija el centro con el móvil o introduce sus coordenadas.', true);
  if (activa && gps && gps.precision > radioMetros)
    return decir(
      'aviso',
      'La señal es demasiado imprecisa para ese radio. Obtén una ubicación más precisa.',
      true,
    );
  try {
    borrador = validar({
      version: 1,
      activa,
      nombre: $('nombre').value.trim(),
      latitud: vacio ? null : numero($('lat').value),
      longitud: vacio ? null : numero($('lon').value),
      radioMetros,
    });
  } catch {
    return decir('aviso', 'Revisa la latitud (−90 a 90) y la longitud (−180 a 180).', true);
  }
  if (serializar(borrador) === serializar(original)) return decir('aviso', 'La configuración ya está publicada.');
  cambiarPagina('revision', 'Revisar cambios');
  $('estado').textContent = activa ? 'Acceso limitado a ' + radioMetros + ' m' : 'Acceso desde cualquier lugar';
  $('descripcion').textContent = resumen(borrador) + '. Estos datos serán públicos en GitHub.';
  $('json').value = serializar(borrador);
  $('vistaJson').open = $('directo').open = false;
  $('publicar').hidden = $('directo').hidden = false;
  decir('copiado');
  decir('resultado');
};
$('copiar').onclick = async () => {
  try {
    await navigator.clipboard.writeText(serializar(borrador));
    decir('copiado', 'JSON copiado. Falta pegarlo y confirmar en GitHub.');
  } catch {
    $('vistaJson').open = true;
    $('json').focus();
    $('json').select();
    decir('copiado', 'Copia el texto seleccionado y pégalo en el editor de GitHub.');
  }
};
$('editor').addEventListener('click', () => {
  fin = Date.now() + 150000;
  decir('resultado', 'Al volver comprobaremos si la zona ya se ha publicado.');
});
$('editar').onclick = () => {
  if (!guardando) cambiarPagina('formulario', 'Administración');
};
$('recargar').onclick = $('otra').onclick = cargar;
$('directo').ontoggle = () => {
  if (!$('directo').open) $('permiso').value = '';
};
window.addEventListener('pagehide', () => {
  $('permiso').value = '';
  detenerGPS();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) $('permiso').value = '';
  else if (!revision.hidden && !guardando && fin) verificar();
});
$('guardar').onclick = async () => {
  if (guardando || !borrador || revision.hidden || $('directo').hidden) return;
  if (!$('permiso').value.trim())
    return decir('resultado', 'Usa un token de acceso específico o la opción de copiar el JSON.', true);
  guardarControles(true);
  ++operacion;
  clearTimeout(espera);
  fin = 0;
  decir('resultado', 'Comprobando la versión de GitHub…');
  try {
    const solicitud = guardarEnGitHub($('permiso').value.trim(), original, borrador);
    $('permiso').value = '';
    await solicitud;
    $('directo').open = false;
    $('directo').hidden = $('publicar').hidden = true;
    fin = Date.now() + 150000;
    decir('resultado', 'El archivo está en GitHub. Esperando la publicación de la prueba…');
    espera = setTimeout(verificar, 5000);
  } catch (e) {
    const errores = {
      token: 'Usa un token de acceso específico de GitHub para Circulo.',
      conflicto:
        'El archivo ha cambiado en GitHub. Recarga la página antes de volver a editar para evitar sobrescribir cambios.',
      acceso: 'GitHub no ha autorizado el cambio. Revisa el permiso de escritura o usa el editor de GitHub.',
    };
    decir(
      'resultado',
      errores[e.message] || 'No se pudo confirmar el guardado. Comprueba la publicación antes de reintentar.',
      true,
    );
  } finally {
    $('permiso').value = '';
    guardarControles(false);
  }
};
async function verificar() {
  if (guardando || revision.hidden) return;
  const turno = ++operacion;
  clearTimeout(espera);
  decir('resultado', 'Comprobando la publicación…');
  let leida;
  try {
    leida = await leerConfiguracion();
  } catch {}
  if (turno !== operacion || revision.hidden) return;
  if (leida && serializar(leida) === serializar(borrador)) {
    original = leida;
    cambiarPagina('exito', 'Administración');
    $('confirmacion').textContent = resumen(leida) + '. La prueba ya usa esta configuración.';
    return;
  }
  decir(
    'resultado',
    leida ? 'La nueva configuración todavía no está publicada.' : 'No se pudo comprobar la publicación.',
    !leida,
  );
  if (Date.now() < fin && !document.hidden) espera = setTimeout(verificar, 10000);
}
$('comprobar').onclick = verificar;
cargar();
