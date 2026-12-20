import { posicion, numero } from '../zona.js';
import { validarCentro, serializarCentro, nuevoId } from '../centros.js';
import { leerConfiguracion, validar } from '../directorio.js?v=8';
import { prepararCambio, describir } from './cambios.js';
import { guardarCambio, leerAdministracion, validarPermiso } from './github.js?v=8';
import { guardarPermiso, conPermiso, olvidarPermiso } from './permiso.js';
import { avisarCambio } from '../notificar.js?v=8';

const $ = (id) => document.getElementById(id);
const radios = [...document.querySelectorAll('[data-radio]')];
const editar = $('formulario');
const permiso = $('permiso');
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
  repetirGPS = 0,
  limiteGPS = 0,
  operacion = 0,
  conectado = false,
  guardadoLocal = false,
  guardando = false,
  volverA = 'inicio',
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
  detenerGPS();
  $('credencial').value = '';
  $('recargar').hidden = $('ajustarAcceso').hidden = true;
  decir('carga');
  for (const elem of ['inicio', 'formulario', 'revision', 'permiso']) $(elem).hidden = elem !== id;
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
    b.className = c.activo ? 'editarCentro disponible' : 'editarCentro';
    b.setAttribute('aria-label', 'Editar ' + c.nombre);
    b.innerHTML =
      '<span class="medallon"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><path d="M12 6v8M9 9h6"/></svg></span>';
    const rotulo = document.createElement('span');
    rotulo.textContent = c.nombre;
    const info = document.createElement('small');
    info.textContent = (c.activo ? 'Activo' : 'Inactivo') + ' · ' + c.radioMetros + ' m';
    rotulo.append(info);
    const accion = document.createElement('span');
    accion.className = 'accionCentro';
    accion.textContent = 'Editar';
    b.append(rotulo, accion);
    b.onclick = () => ficha(c);
    const borrar = document.createElement('button');
    borrar.type = 'button';
    borrar.className = 'borrarCentro';
    borrar.setAttribute('aria-label', 'Borrar ' + c.nombre);
    borrar.textContent = 'Borrar';
    borrar.onclick = () => revisar(c, c, true);
    fila.append(b, borrar);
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
function inicio(mensaje = '', fallo = false) {
  pagina('inicio', 'Administración');
  cambio = null;
  general.centros.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  $('activa').checked = general.activa;
  $('estadoPermiso').textContent = conectado ? 'Conectado en este dispositivo' : 'Pendiente de configurar';
  $('estadoPermiso').classList.toggle('activo', conectado);
  $('gestionar').textContent = conectado ? 'Gestionar' : 'Configurar';
  decir('avisoGuardado', mensaje, fallo);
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
function explicar(e) {
  const errores = {
    formato: 'Hay una ficha con un formato incorrecto. Revisa sus datos.',
    ausente: 'No se ha encontrado la configuración de los centros.',
    conflicto: 'Esta ficha ha cambiado en otro dispositivo. Actualiza la lista antes de volver a editarla.',
    permiso: 'El token ha caducado o no es válido. Introduce otro para continuar.',
    escritura: 'Revisa que el token tenga acceso a Circulo y permiso de escritura en Contents.',
    limite: 'Se ha alcanzado el límite de consultas. Espera unos minutos y vuelve a intentarlo.',
    almacen: 'No se pudo acceder al almacenamiento de este navegador. Comprueba los permisos del sitio.',
    incierto: 'No se pudo confirmar el cambio. Actualiza la lista antes de repetirlo.',
    red: 'No se pudo conectar. Comprueba la conexión e inténtalo de nuevo.',
    'sin-cambios': 'No hay cambios que guardar.',
  };
  return errores[e?.message] || 'No se pudo completar la operación. Inténtalo otra vez.';
}

async function cargar() {
  if (guardando) return;
  pagina('', 'Administración');
  const op = operacion;
  decir('carga', 'Consultando los centros…');
  try {
    let aviso = '';
    try {
      general = await conPermiso(leerAdministracion);
      guardadoLocal = conectado = true;
    } catch (e) {
      conectado = false;
      guardadoLocal = e.message !== 'pendiente';
      if (e.message !== 'pendiente') aviso = explicar(e);
      general = await leerConfiguracion({ admin: true });
    }
    if (op !== operacion) return;
    decir('carga');
    inicio(aviso, !!aviso);
  } catch (e) {
    if (op !== operacion) return;
    decir('carga', explicar(e), true);
    $('recargar').hidden = $('ajustarAcceso').hidden = false;
  }
}
$('buscar').oninput = lista;
$('actualizar').onclick = $('recargar').onclick = cargar;
$('nuevo').onclick = () => ficha(null);
$('cancelar').onclick = () => inicio();
$('gestionar').onclick = () => configurar('inicio');
$('ajustarAcceso').onclick = () => configurar('carga');
$('activa').onchange = () => {
  const ajuste = { version: 2, activa: $('activa').checked };
  $('activa').checked = general.activa;
  revisar(ajuste, validar(general));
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
  clearTimeout(repetirGPS);
  clearTimeout(limiteGPS);
  $('localizar').disabled = false;
  $('revisar').disabled = false;
  $('localizar').querySelector('span').textContent = 'Usar mi ubicación actual';
}
$('localizar').onclick = () => {
  if (!window.isSecureContext || !navigator.geolocation)
    return decir('precision', 'Activa la localización o introduce las coordenadas.', true);
  const solicitud = ++lectura;
  const fin = Date.now() + 18000;
  let intentos = 0, mejor = null;
  $('localizar').disabled = $('revisar').disabled = true;
  $('localizar').querySelector('span').textContent = 'Localizando…';
  decir('precision');
  const terminar = (denegada = false) => {
    if (solicitud !== lectura) return;
    detenerGPS();
    if (!denegada && mejor && Date.now() - mejor.fecha <= 15000) {
      gps = mejor;
      $('lat').value = String(+gps.lat.toFixed(6));
      $('lon').value = String(+gps.lon.toFixed(6));
      actualizarPanel();
      return;
    }
    decir(
      'precision',
      denegada
        ? 'Permite la ubicación en el navegador o introduce las coordenadas.'
        : 'No se pudo obtener una ubicación reciente. Vuelve a intentarlo.',
      true,
    );
  };
  function repetir(e) {
    if (solicitud !== lectura) return;
    if (e?.code === 1) return terminar(true);
    if (intentos >= 4 || fin - Date.now() < 1300) return terminar();
    decir('precision', mejor ? 'Afinando la ubicación…' : 'Esperando una señal reciente…');
    repetirGPS = setTimeout(pedir, intentos * 550);
  }
  function pedir() {
    if (solicitud !== lectura) return;
    intentos++;
    try {
      navigator.geolocation.getCurrentPosition(
        (dato) => {
          if (solicitud !== lectura) return;
          const p = posicion(dato);
          if (!p) return repetir();
          if (!mejor || Date.now() - mejor.fecha > 15000 || p.precision < mejor.precision) mejor = p;
          if (mejor.precision > Number($('metros').value)) return repetir();
          terminar();
        },
        repetir,
        { enableHighAccuracy: true, maximumAge: 0, timeout: Math.min(7500, Math.max(0, fin - Date.now())) },
      );
    } catch (e) {
      repetir(e);
    }
  }
  // La primera medición puede llegar sin posición o ser la última conocida
  // antes de conceder el permiso. Nunca reintentar un permiso denegado.
  limiteGPS = setTimeout(() => terminar(), 18000);
  pedir();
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
    return decir('aviso', 'No hay cambios que guardar.');
  revisar(c, original);
};
function revisar(dato, previo, borrar = false) {
  if (guardando) return;
  const id = dato.id ?? null;
  const accion = borrar ? 'borrar' : id === null ? 'acceso' : previo ? 'editar' : 'alta';
  cambio = { accion, id, antes: previo, despues: borrar ? null : dato };
  const n = general.centros.filter((c) => c.activo && c.id !== id).length;
  const bloqueado = id ? general.activa && (borrar || !dato.activo) && !n : dato.activa && !n;
  // Los cambios corrientes se guardan desde la ficha. Las bajas y los cambios
  // que afectan a todo el grupo se confirman antes de enviar nada.
  if (!borrar && id && !bloqueado) return guardar('formulario');
  const resumen = prepararCambio(cambio);
  pagina('revision', borrar ? 'Borrar centro' : 'Confirmar cambio');
  $('estado').textContent = id ? dato.nombre : resumen.etiqueta;
  $('descripcion').textContent = id && borrar
    ? 'Se eliminará la ficha de este centro.'
    : describir(resumen).join('\n');
  decir('efecto', bloqueado ? 'No quedará ningún centro activo. La entrada quedará bloqueada.'
    : borrar ? 'Puedes desactivar el centro desde Editar si quieres conservar su ficha.'
    : dato.activa ? 'Se comprobará la ubicación para entrar.' : 'Se podrá entrar sin comprobar la ubicación.',
    bloqueado);
  $('confirmar').textContent = borrar ? 'Borrar centro' : 'Guardar';
  $('confirmar').classList.toggle('peligro', borrar);
  decir('errorRevision');
}
function volver(destino) {
  if (destino === 'inicio') return inicio();
  if (destino === 'carga') return cargar();
  pagina(destino, destino === 'revision'
    ? cambio.accion === 'borrar' ? 'Borrar centro' : 'Confirmar cambio'
    : original ? 'Editar centro' : 'Añadir centro');
  if (destino === 'formulario') actualizarPanel();
}
$('confirmar').onclick = () => guardar('revision');
$('descartar').onclick = () => volver(cambio.accion === 'editar' ? 'formulario' : 'inicio');

function configurar(origen, aviso = '') {
  volverA = origen;
  pagina('permiso', 'Acceso');
  const pendiente = origen === 'formulario' || origen === 'revision';
  $('tituloPermiso').textContent = conectado ? 'Cambiar token' : 'Conectar con GitHub';
  $('enlazar').textContent = pendiente
    ? cambio.accion === 'borrar' ? 'Conectar y borrar centro' : 'Conectar y guardar'
    : 'Guardar acceso';
  $('enlazar').classList.toggle('peligro', pendiente && cambio.accion === 'borrar');
  $('olvidar').hidden = pendiente || !guardadoLocal;
  decir('errorPermiso', aviso, !!aviso);
}
$('volver').onclick = () => volver(volverA);

function ocupar(id, texto) {
  guardando = true;
  const boton = $(id);
  const contenido = boton.textContent;
  boton.textContent = texto;
  const pagina = boton.closest('form, #revision');
  const controles = [...pagina.querySelectorAll('button:enabled,input:enabled')];
  pagina.setAttribute('aria-busy', 'true');
  for (const control of controles) control.disabled = true;
  return () => {
    guardando = false;
    pagina.removeAttribute('aria-busy');
    for (const control of controles) control.disabled = false;
    boton.textContent = contenido;
  };
}

permiso.onsubmit = async (e) => {
  e.preventDefault();
  if (guardando) return;
  const valor = $('credencial').value.trim();
  if (!valor || /\s/.test(valor)) return decir('errorPermiso', 'Introduce el token de GitHub.', true);
  $('credencial').value = '';
  decir('errorPermiso');
  const terminar = ocupar('enlazar', 'Comprobando…');
  try {
    await validarPermiso(valor);
    const datos = ['inicio', 'carga'].includes(volverA) ? await leerAdministracion(valor) : null;
    await guardarPermiso(valor);
    guardadoLocal = conectado = true;
    if (datos) general = datos;
  } catch (e) {
    decir('errorPermiso', explicar(e), true);
    return;
  } finally { terminar(); }
  if (['inicio', 'carga'].includes(volverA)) return inicio('Acceso guardado en este dispositivo.');
  volver(volverA);
  await guardar(volverA);
};
$('olvidar').onclick = async () => {
  if (guardando) return;
  const terminar = ocupar('olvidar', 'Quitando acceso…');
  try {
    await olvidarPermiso();
    guardadoLocal = conectado = false;
  } catch (e) {
    decir('errorPermiso', explicar(e), true);
    return;
  } finally { terminar(); }
  if (volverA === 'carga') return cargar();
  inicio('Acceso eliminado de este dispositivo. Las fichas siguen guardadas.');
};

async function guardar(origen) {
  if (guardando) return;
  if (!conectado) return configurar(origen);
  const aviso = origen === 'formulario' ? 'aviso' : 'errorRevision';
  decir(aviso);
  const terminar = ocupar(origen === 'formulario' ? 'revisar' : 'confirmar',
    cambio.accion === 'borrar' ? 'Borrando…' : 'Guardando…');
  try {
    const guardado = await conPermiso((valor) => guardarCambio(valor, cambio));
    const avisoRemoto = avisarCambio(guardado.revision);
    if (guardado.id === null) general.activa = guardado.despues.activa;
    else {
      general.centros = general.centros.filter((c) => c.id !== guardado.id);
      if (guardado.despues) general.centros.push(guardado.despues);
    }
    const mensaje = guardado.accion === 'borrar' ? 'Centro eliminado.'
      : guardado.id === null ? 'Acceso actualizado.' : 'Centro guardado.';
    inicio(mensaje);
    const op = operacion;
    avisoRemoto.then(confirmado => {
      if (!confirmado && operacion === op)
        decir('avisoGuardado', mensaje + ' No se ha podido confirmar el aviso inmediato. Al volver a entrar se comprobará el cambio.', true);
    });
  } catch (e) {
    if (['permiso', 'escritura', 'pendiente', 'almacen'].includes(e.message)) {
      conectado = false;
      guardadoLocal = e.message !== 'pendiente';
      configurar(origen, e.message === 'pendiente' ? '' : explicar(e));
    } else decir(aviso, explicar(e), true);
  } finally { terminar(); }
}
window.addEventListener('pagehide', () => {
  detenerGPS();
  $('credencial').value = '';
});
cargar();
