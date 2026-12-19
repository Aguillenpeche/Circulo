const canal = 'prueba-geo-circulo-cambios-1';

// Solo se notifica una invalidación. No se envían permisos ni posiciones.
export function avisarCambio() {
  try {
    const avisos = new BroadcastChannel(canal);
    avisos.postMessage('revisar');
    avisos.close();
  } catch {}
}
export function escucharCambios(revisar) {
  try {
    const avisos = new BroadcastChannel(canal);
    avisos.onmessage = e => { if (e.data === 'revisar') revisar(); };
  } catch {}
}
