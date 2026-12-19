// Credencial del administrador de este navegador. La base está separada de las
// fichas y de los datos de las demás apps. El límite de confianza es el origen.
const base = 'circulo-ubicacion-admin-1';
const contexto = new TextEncoder().encode('Aguillenpeche/Circulo/pruebas/ubicacion/admin/v1');

async function registro(modo, tarea) {
  try {
    return await new Promise((ok, mal) => {
      const peticion = indexedDB.open(base, 1);
      let cerrada = false, transaccion;
      function fallo() {
        if (cerrada) return;
        cerrada = true;
        clearTimeout(limite);
        try { transaccion?.abort(); } catch {}
        mal(Error('almacen'));
      }
      const limite = setTimeout(fallo, 6000);
      peticion.onupgradeneeded = () => {
        if (cerrada) peticion.transaction.abort();
        else peticion.result.createObjectStore('acceso');
      };
      peticion.onerror = peticion.onblocked = fallo;
      peticion.onsuccess = () => {
        const db = peticion.result;
        if (cerrada) return db.close();
        try {
          transaccion = db.transaction('acceso', modo);
          const op = tarea(transaccion.objectStore('acceso'));
          transaccion.oncomplete = () => {
            if (cerrada) return;
            cerrada = true;
            clearTimeout(limite);
            ok(op.result);
          };
          transaccion.onerror = transaccion.onabort = fallo;
        } catch { fallo(); }
        finally { db.close(); }
      };
    });
  } catch { throw Error('almacen'); }
}

export function olvidarPermiso() {
  return registro('readwrite', (s) => s.clear());
}
export async function conPermiso(fn) {
  const entrada = await registro('readonly', (s) => s.get('gestion'));
  if (!entrada) throw Error('pendiente');
  let claro;
  try {
    claro = new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: entrada.iv, additionalData: contexto },
      entrada.clave, entrada.cifrado,
    ));
  } catch { throw Error('almacen'); }
  try {
    return await fn(new TextDecoder().decode(claro));
  } finally { claro.fill(0); }
}

export async function guardarPermiso(valor) {
  const claro = new TextEncoder().encode(valor);
  try {
    const clave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: contexto }, clave, claro);
    await registro('readwrite', (s) => s.put({ clave, iv, cifrado }, 'gestion'));
  } catch { throw Error('almacen'); }
  finally { claro.fill(0); }
}
