import { fichero, idValido, serializarCentro, validarCentro } from '../centros.js';
import { validar, serializar } from '../directorio.js';

const acciones = ['alta', 'editar', 'borrar', 'acceso'];
function exigir(condicion, razon = 'formato') {
  if (!condicion) throw Error(razon);
}

function formato(dato, id) {
  exigir(dato && typeof dato === 'object' && !Array.isArray(dato));
  const copia = id === null ? validar(dato) : validarCentro(dato, id);
  exigir(Object.keys(dato).length === Object.keys(copia).length);
  return copia;
}

// La aplicación solo propone datos. La ruta, el tipo de escritura y el texto
// publicado se calculan aquí a partir de los campos autorizados.
export function prepararCambio(p) {
  exigir(p && typeof p === 'object' && !Array.isArray(p));
  exigir(Object.keys(p).sort().join(',') === 'accion,antes,despues,id');
  const { accion, id } = p;
  exigir(acciones.includes(accion));
  const general = accion === 'acceso';
  exigir(general ? id === null : idValido(id));
  exigir((accion === 'alta') === (p.antes === null));
  exigir((accion === 'borrar') === (p.despues === null));
  const antes = p.antes === null ? null : formato(p.antes, id);
  const despues = p.despues === null ? null : formato(p.despues, id);
  const convertir = general ? serializar : serializarCentro;
  const previo = antes && convertir(antes);
  const texto = despues && convertir(despues);
  exigir(previo !== texto, 'sin-cambios');
  const nombre = (despues || antes).nombre;
  const etiqueta = {
    alta: 'Añadir centro',
    editar: 'Modificar centro',
    borrar: 'Borrar centro',
    acceso: despues?.activa ? 'Restringir por ubicación' : 'Permitir acceso libre',
  }[accion];
  return {
    accion, id, antes, despues, previo, texto,
    ruta: 'pruebas/ubicacion/' + (general ? 'ubicacion.json' : fichero(id)),
    etiqueta, nombre,
    comprobar(actual) {
      if (actual === null) exigir(antes === null, 'conflicto');
      else exigir(antes && convertir(formato(actual, id)) === previo, 'conflicto');
    },
  };
}

export function describir(cambio) {
  const { accion, antes, despues } = cambio;
  if (accion === 'acceso') return [despues.activa ? 'Solo en los centros activos' : 'Desde cualquier ubicación'];
  const centro = despues || antes;
  const lineas = [];
  if (accion !== 'editar' || antes.nombre !== despues.nombre)
    lineas.push(accion === 'editar' ? antes.nombre + ' → ' + despues.nombre : centro.nombre);
  if (accion !== 'editar' || antes.activo !== despues.activo)
    lineas.push(centro.activo ? 'Centro activo' : 'Centro inactivo');
  if (accion !== 'editar' || antes.radioMetros !== despues.radioMetros)
    lineas.push('Radio de ' + (accion === 'editar' ? antes.radioMetros + ' a ' : '') + centro.radioMetros + ' m');
  if (accion !== 'editar' || antes.latitud !== despues.latitud || antes.longitud !== despues.longitud)
    lineas.push((accion === 'editar' ? 'Nueva ubicación · ' : 'Ubicación · ') + centro.latitud + ', ' + centro.longitud);
  return lineas;
}
