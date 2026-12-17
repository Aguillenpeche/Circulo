// Los identificadores se conservan aunque cambien el orden y el número de preguntas.
// La copia de lectura contiene exclusivamente el texto público del examen.
const CLAVE = 'circulo-examen-publicado-1';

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

export function examenLocal(respaldo) {
  try {
    return validarExamen(JSON.parse(localStorage.getItem(CLAVE)));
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

// GitHub Pages puede seguir sirviendo la edición anterior durante el despliegue.
// Mantener la lista confirmada por GitHub en el dispositivo que la ha publicado.
const ESPERA = CLAVE + '-publicacion';
let reciente;

function guardarLista(preguntas) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(preguntas));
  } catch {
    // Con el almacenamiento lleno aún se puede usar la lista en esta sesión.
  }
  return preguntas;
}

export function confirmarPublicacion(preguntas) {
  const hasta = Date.now() + 10 * 60 * 1000;
  reciente = { preguntas, hasta };
  guardarLista(preguntas);
  try { localStorage.setItem(ESPERA, String(hasta)); } catch {}
}

export async function descargarExamen(ruta, signal) {
  const respuesta = await fetch(ruta, { signal, cache: 'no-cache', credentials: 'omit' });
  if (!respuesta.ok) throw new Error('Examen no disponible.');
  const preguntas = validarExamen(await respuesta.json());
  let limite = 0;
  try { limite = Number(localStorage.getItem(ESPERA)); } catch {}
  const ultima = reciente?.hasta > Date.now() && reciente.hasta >= limite
    ? reciente.preguntas
    : limite > Date.now() ? examenLocal(null) : null;
  if (ultima && JSON.stringify(ultima) !== JSON.stringify(preguntas)) return ultima;
  reciente = null;
  if (limite) {
    try { localStorage.removeItem(ESPERA); } catch {}
  }
  return guardarLista(preguntas);
}

// Consultar al abrir la app o volver a la portada. Si se está escribiendo o leyendo
// una pregunta, esperar al siguiente cambio de pantalla para mover la lista.
export function seguirExamen(ruta, mostrar) {
  let peticion, pendiente;
  function aplicar(lista) {
    if (document.activeElement?.matches('textarea, input') || document.querySelector('.preg.on')) {
      pendiente = () => mostrar(reciente?.hasta > Date.now() ? reciente.preguntas : lista);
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
  consultar();
  document.addEventListener('visibilitychange', volver);
  return () => {
    peticion?.abort();
    peticion = null;
    document.removeEventListener('visibilitychange', volver);
    if (pendiente) window.removeEventListener('hashchange', pendiente);
  };
}
