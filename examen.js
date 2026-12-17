// Los identificadores se conservan aunque cambien el orden y el número de preguntas.
// La copia de lectura contiene exclusivamente el texto público del examen.
const CLAVE = 'circulo-examen-publicado-1';
// Una versión antigua abierta en otra pestaña solo puede actualizar su caché de lectura.
export const CLAVE_EXAMEN = 'circulo-examen-personal-1';

export function idValido(n) {
  return Number.isSafeInteger(n) && n > 0;
}

/** @returns {{ id: number, texto: string }[]} */
export function validarExamen(datos) {
  if (!Array.isArray(datos)) throw new Error('El examen debe ser una lista.');
  const usados = new Set();
  return datos.map((pregunta, i) => {
    const { id, texto } = pregunta ?? {};
    if (!idValido(id) || usados.has(id) || typeof texto !== 'string' || !texto.trim())
      throw new Error(`Revisa el id y el texto de la pregunta ${i + 1}.`);
    usados.add(id);
    return { id, texto: texto.trim() };
  });
}

// Para editar y para las copias se distingue una lista vacía de una lectura fallida.
export function leerPersonal() {
  const texto = localStorage.getItem(CLAVE_EXAMEN);
  return texto === null ? null : validarExamen(JSON.parse(texto));
}

export function examenLocal(respaldo) {
  try {
    return leerPersonal() ?? validarExamen(JSON.parse(localStorage.getItem(CLAVE)));
  } catch {
    return respaldo;
  }
}

export function subtituloExamen(preguntas) {
  const numero = preguntas.length;
  return (numero === 1 ? '1 pregunta' : numero + ' preguntas') + ' · Confíteor · acto penitencial';
}

/** @param {{ id: number, texto: string }[]} preguntas @param {number[]} omitir */
export function preguntasActivas(preguntas, omitir) {
  const omitidas = new Set(omitir);
  return preguntas.map((p, i) => ({ ...p, numero: i + 1 })).filter((p) => !omitidas.has(p.id));
}

// La app instalable incorpora las preguntas iniciales en el paquete. Solo la
// portada clásica necesita leer el JSON estático mientras no haya una edición propia.
export async function descargarExamen(ruta, signal) {
  let personal;
  try { personal = leerPersonal(); } catch {}
  if (personal) return personal;
  const respuesta = await fetch(ruta, { signal, cache: 'no-cache', credentials: 'omit' });
  if (!respuesta.ok) throw new Error('Examen no disponible.');
  const preguntas = validarExamen(await respuesta.json());
  try {
    // Una edición local puede haberse guardado mientras se recibía el archivo.
    personal = leerPersonal();
    if (personal) return personal;
    localStorage.setItem(CLAVE, JSON.stringify(preguntas));
  } catch {}
  return preguntas;
}

export function observarExamen(mostrar) {
  function actualizar() {
    try {
      const lista = leerPersonal();
      if (lista) mostrar(lista);
    } catch {}
  }
  function cambio(evento) {
    if (evento.key === CLAVE_EXAMEN) actualizar();
  }
  function volver(evento) {
    if (evento.persisted) actualizar();
  }
  window.addEventListener('storage', cambio);
  window.addEventListener('pageshow', volver);
  return () => {
    window.removeEventListener('storage', cambio);
    window.removeEventListener('pageshow', volver);
  };
}

// Consultar al abrir la app o volver a la portada. Si se está escribiendo o leyendo
// una pregunta, esperar al siguiente cambio de pantalla para mover la lista.
export function seguirExamen(ruta, mostrar) {
  let peticion, pendiente;
  function aplicar(lista) {
    if (document.activeElement?.matches('textarea, input') || document.querySelector('.preg.on')) {
      if (pendiente) window.removeEventListener('hashchange', pendiente);
      pendiente = () => mostrar(examenLocal(lista));
      window.addEventListener('hashchange', pendiente, { once: true });
    } else mostrar(lista);
  }
  async function consultar() {
    if (peticion) return;
    const control = new AbortController();
    peticion = control;
    const limite = setTimeout(() => control.abort(), 6500);
    const datos = await descargarExamen(ruta, control.signal).catch(() => null);
    clearTimeout(limite);
    if (peticion !== control) return;
    peticion = null;
    aplicar(datos);
  }
  function volver() {
    if (!document.hidden && (!location.hash || location.hash === '#inicio')) consultar();
  }
  const dejar = observarExamen(aplicar);
  consultar();
  document.addEventListener('visibilitychange', volver);
  return () => {
    dejar();
    peticion?.abort();
    peticion = null;
    document.removeEventListener('visibilitychange', volver);
    if (pendiente) window.removeEventListener('hashchange', pendiente);
  };
}
