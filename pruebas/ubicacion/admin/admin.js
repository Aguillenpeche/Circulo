import { posicion, numero } from '../zona.js';
import { validarCentro, serializarCentro, nuevoId, fichero } from '../centros.js';
import { leerConfiguracion, leerAjustes, leerCentro, serializar } from '../directorio.js';
import { editorGitHub, verificarOriginal } from './github.js';

const $ = (id) => document.getElementById(id);
const radios = [...document.querySelectorAll('[data-radio]')];
const editar = $('formulario');
const revision = $('revision');
const normal = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
let general,
  original,
  cambio,
  idFormulario,
  lectura = 0,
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
function pagina(id, titulo) {
  ++operacion;
  clearTimeout(espera);
  fin = 0;
  detenerGPS();
  if (id !== 'revision') {
    $('editor').removeAttribute('href');
    $('json').value = '';
  }
  for (const elem of ['inicio', 'formulario', 'revision', 'exito']) $(elem).hidden = elem !== id;
  $('titulo').textContent = titulo;
  window.scrollTo(0, 0);
  $('titulo').focus({ preventScroll: true });
}

function lista() {
  const patron = normal($('buscar').value);
  const visibles = general.centros.filter((c) => normal(c.nombre).includes(patron));
  $('lista').replaceChildren();
  for (const c of visibles) {
    const fila = document.createElement('div');
    fila.setAttribute('role', 'listitem');
    const b = document.createElement('button');
    b.type = 'button';
    if (c.activo) b.className = 'disponible';
    b.innerHTML =
      '<span class="medallon"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><path d="M12 6v8M9 9h6"/></svg></span>';
    const rotulo = document.createElement('span');
    rotulo.textContent = c.nombre;
    const info = document.createElement('small');
    info.textContent = (c.activo ? 'Activo' : 'Inactivo') + ' · ' + c.radioMetros + ' m';
    rotulo.append(info);
    b.append(rotulo);
    b.onclick = () => ficha(c);
    fila.append(b);
    $('lista').append(fila);
  }
  decir(
    'vacio',
    visibles.length
      ? ''
      : patron
        ? 'No hay centros con ese nombre.'
        : 'Añade el primer centro para configurar el acceso.',
  );
}
function inicio() {
  pagina('inicio', 'Administración');
  $('activa').checked = general.activa;
  const n = general.centros.filter((c) => c.activo).length;
  decir(
    'actual',
    !general.activa
      ? 'Acceso libre. Los radios solo se aplicarán cuando actives la restricción.'
      : n
        ? 'Se puede entrar desde cualquiera de los centros activos.'
        : 'El acceso está bloqueado. Activa algún centro.',
    general.activa && !n,
  );
  $('total').textContent = 'Activos · ' + n + '/' + general.centros.length;
  $('filtro').hidden = general.centros.length < 5;
  $('buscar').value = '';
  lista();
}
async function cargar() {
  pagina('', 'Administración');
  const op = operacion;
  $('recargar').hidden = true;
  decir('carga', 'Consultando los centros…');
  try {
    const datos = await leerConfiguracion({ admin: true });
    if (op !== operacion) return;
    general = datos;
    general.centros.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
    decir('carga');
    inicio();
  } catch (e) {
    if (op !== operacion) return;
    decir(
      'carga',
      e.message === 'formato'
        ? 'Revisa el formato de los archivos de los centros en GitHub.'
        : e.message === 'ausente'
          ? 'GitHub todavía no ha publicado todos los archivos. Vuelve a consultarlos en unos instantes.'
          : 'No se han podido consultar los centros. Comprueba la conexión y vuelve a intentarlo.',
      true,
    );
    $('recargar').hidden = false;
  }
}
$('buscar').oninput = lista;
$('recargar').onclick = $('otra').onclick = cargar;
$('nuevo').onclick = () => ficha(null);
$('cancelar').onclick = inicio;
$('activa').onchange = () => {
  const ajuste = { version: 2, activa: $('activa').checked };
  $('activa').checked = general.activa;
  revisar(ajuste, general);
};
function ficha(c) {
  original = c;
  idFormulario = c?.id || nuevoId();
  pagina('formulario', c ? 'Editar centro' : 'Añadir centro');
  $('activo').checked = c?.activo ?? true;
  $('nombre').value = c?.nombre || '';
  $('lat').value = c?.latitud ?? '';
  $('lon').value = c?.longitud ?? '';
  $('metros').value = c?.radioMetros ?? 50;
  gps = null;
  decir('precision');
  actualizarPanel();
}
function actualizarPanel() {
  const radio = Number($('metros').value);
  for (const b of radios) b.setAttribute('aria-pressed', String(Number(b.dataset.radio) === radio));
  decir(
    'uso',
    !$('activo').checked
      ? 'Se conservará la ficha sin autorizar entradas.'
      : general.activa
        ? 'Se podrá entrar desde este centro dentro de su radio.'
        : 'Su radio se aplicará cuando actives la restricción general.',
  );
  if (gps)
    decir(
      'precision',
      'Precisión estimada de ±' +
        Math.ceil(gps.precision) +
        ' m.' +
        (gps.precision > radio ? ' Vuelve a intentarlo con mejor señal.' : ''),
      gps.precision > radio,
    );
  decir('aviso');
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
  const nombre = $('nombre').value.trim();
  const radioMetros = Number($('metros').value);
  if (!nombre) return decir('aviso', 'Escribe el nombre del centro.', true);
  if (general.centros.some((c) => c.id !== idFormulario && normal(c.nombre) === normal(nombre)))
    return decir(
      'aviso',
      'Ya hay un centro con ese nombre. Puedes distinguirlo añadiendo la localidad.',
      true,
    );
  if (!/^\d{1,5}$/.test($('metros').value.trim()) || radioMetros < 1 || radioMetros > 10000)
    return decir('aviso', 'Elige un radio de 1 a 10.000 metros sin decimales.', true);
  if (gps && gps.precision > radioMetros)
    return decir('aviso', 'La señal es demasiado imprecisa para ese radio.', true);
  let c;
  try {
    c = validarCentro(
      {
        version: 1,
        id: idFormulario,
        activo: $('activo').checked,
        nombre,
        latitud: numero($('lat').value),
        longitud: numero($('lon').value),
        radioMetros,
      },
      idFormulario,
    );
  } catch {
    return decir('aviso', 'Usa tu ubicación actual o comprueba la latitud y la longitud.', true);
  }
  if (original && serializarCentro(original) === serializarCentro(c))
    return decir('aviso', 'No hay cambios que publicar.');
  revisar(c, original);
};
function revisar(dato, previo) {
  const id = dato.id ?? null;
  const alta = !previo;
  const convertir = id === null ? serializar : serializarCentro;
  const texto = convertir(dato);
  const n = general.centros.filter((c) => c.activo && c.id !== id).length;
  cambio = { id, dato, alta, convertir, texto, previo: previo ? convertir(previo) : null };
  pagina('revision', 'Revisar cambios');
  const op = operacion;
  $('estado').textContent = id
    ? dato.nombre
    : dato.activa
      ? 'Restringir por ubicación'
      : 'Permitir el acceso libre';
  $('descripcion').textContent = id
    ? (dato.activo ? 'Activo' : 'Inactivo') +
      ' · ' +
      dato.radioMetros +
      ' m · ' +
      dato.latitud +
      ', ' +
      dato.longitud
    : dato.activa
      ? 'Solo se podrá entrar desde los centros activos.'
      : 'Se podrá entrar desde cualquier lugar sin consultar la ubicación.';
  const bloqueado = id ? general.activa && !dato.activo && !n : dato.activa && !n;
  decir(
    'efecto',
    bloqueado
      ? 'No quedará ningún centro activo. La entrada quedará bloqueada.'
      : id
        ? 'El nombre, las coordenadas y el radio serán públicos en GitHub.' +
          (!general.activa ? ' La restricción general seguirá apagada.' : '')
        : 'Las fichas y los radios se mantendrán.',
    bloqueado,
  );
  $('editar').textContent = id ? 'Volver a editar' : 'Cancelar';
  $('archivo').textContent = 'pruebas/ubicacion/' + (id ? fichero(id) : 'ubicacion.json');
  $('json').value = texto;
  $('vistaJson').open = false;
  decir('copiado');
  decir('resultado');
  $('pasos').textContent = alta
    ? 'Revisa el nombre del archivo y los datos en GitHub. Confirma los cambios en la rama main. Si el editor aparece vacío, pega el contenido copiado.'
    : 'En GitHub, selecciona todo el contenido del archivo y pega el nuevo. Revisa los datos y confirma los cambios en la rama main.';
  const enlace = $('editor');
  enlace.removeAttribute('href');
  enlace.textContent = 'Comprobando la versión…';
  enlace.setAttribute('aria-disabled', 'true');
  function permitir() {
    if (operacion !== op) return;
    enlace.textContent = alta ? 'Crear archivo en GitHub ↗' : 'Copiar y abrir GitHub ↗';
    enlace.href = alta ? '#crear' : editorGitHub(id, false);
    enlace.removeAttribute('aria-disabled');
  }
  if (alta) return permitir();
  verificarOriginal(id, cambio.previo, convertir)
    .then(permitir)
    .catch((e) => {
      if (operacion !== op) return;
      enlace.textContent = 'Edición pendiente';
      decir(
        'resultado',
        e.message === 'conflicto'
          ? 'El archivo ha cambiado en GitHub. Vuelve a los centros y carga la última versión.'
          : 'No se pudo contrastar el archivo con GitHub. Vuelve a editar y revisa de nuevo.',
        true,
      );
    });
}
$('editar').onclick = () => {
  if (!cambio.id) return inicio();
  pagina('formulario', original ? 'Editar centro' : 'Añadir centro');
  actualizarPanel();
};
$('descartar').onclick = cargar;
async function copiar() {
  const texto = cambio.texto;
  try {
    await navigator.clipboard.writeText(texto);
    if (cambio.texto === texto) decir('copiado', 'Contenido copiado.');
  } catch {
    if (cambio.texto !== texto) return;
    $('vistaJson').open = true;
    $('json').select();
    decir('copiado', 'Copia el texto seleccionado para pegarlo en GitHub.', true);
  }
}
$('copiar').onclick = copiar;
$('editor').onclick = (e) => {
  if (revision.hidden || $('editor').hasAttribute('aria-disabled')) return e.preventDefault();
  const { id, alta, texto } = cambio;
  // No construir la URL con los datos del alta hasta que se pulse el botón.
  $('editor').href = editorGitHub(id, alta, texto);
  if (alta)
    setTimeout(() => {
      $('editor').href = '#crear';
    }, 0);
  copiar();
  fin = Date.now() + 180000;
  decir('resultado', 'Al volver comprobaremos si se ha publicado el cambio.');
  clearTimeout(espera);
  espera = setTimeout(verificar, 6000);
};
let turno = 0;
async function verificar() {
  if (revision.hidden || document.hidden) return;
  clearTimeout(espera);
  const solicitud = ++turno;
  const actual = cambio;
  decir('resultado', 'Comprobando la publicación…');
  let dato;
  try {
    dato = actual.id ? await leerCentro(actual.id) : await leerAjustes();
  } catch {}
  if (solicitud !== turno || revision.hidden || actual !== cambio) return;
  if (dato && actual.convertir(dato) === actual.texto) {
    pagina('exito', 'Administración');
    $('confirmacion').textContent = actual.id
      ? dato.nombre +
        ' · ' +
        (dato.activo ? 'Activo' : 'Inactivo') +
        ' · ' +
        dato.radioMetros +
        ' m.' +
        (!general.activa ? ' Recuerda que la restricción general está apagada.' : '')
      : dato.activa
        ? 'La prueba exige estar en un centro activo.'
        : 'La prueba permite entrar desde cualquier lugar.';
    return;
  }
  if (dato && actual.convertir(dato) !== actual.previo) {
    decir(
      'resultado',
      'El archivo publicado tiene otros datos. Vuelve a consultar los centros antes de editarlo.',
      true,
    );
    return;
  }
  decir(
    'resultado',
    'El cambio aún no se ha podido confirmar. Comprueba que lo has guardado en GitHub y espera unos instantes.',
  );
  if (Date.now() < fin && !document.hidden) espera = setTimeout(verificar, 10000);
}
$('comprobar').onclick = verificar;
window.addEventListener('pagehide', detenerGPS);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !revision.hidden && fin) verificar();
});
cargar();
