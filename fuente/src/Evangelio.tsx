import { useEffect, useState } from 'react';
import { evangelioGuardado, seguirEvangelio } from '../../evangelio.js';

type Estado = 'cargando' | 'listo' | 'sin-fecha' | 'sin-red';

export function Evangelio({ fecha, rotulo }: { fecha: string; rotulo: string }) {
  const [lectura, setLectura] = useState(() => evangelioGuardado(fecha));
  const [estado, setEstado] = useState<Estado>('cargando');
  const [intento, repetir] = useState(0);
  useEffect(() => seguirEvangelio(fecha, (texto: typeof lectura, situacion: Estado) => {
    setLectura(texto);
    setEstado(situacion);
  }), [fecha, intento]);

  return (
    <section className="evangelio" aria-label="Evangelio del día">
      <time dateTime={fecha}>{rotulo}</time>
      {lectura ? (
        <details open>
          <summary>
            <span>{lectura.cita || 'Evangelio del día'}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="pasaje">
            {lectura.texto.map((parrafo, i) => <p className="tx" key={i}>{parrafo}</p>)}
            {lectura.fin && <p className="tx conclusion">{lectura.fin}</p>}
            <small>{lectura.edicion} · Leccionario © CEE</small>
          </div>
        </details>
      ) : (
        <div className="estado-evangelio">
          <p role="status">{estado === 'cargando' ? 'Cargando el Evangelio…'
            : estado === 'sin-fecha' ? 'No hay Evangelio disponible para esta fecha.'
            : 'No se ha podido cargar el Evangelio. Puedes seguir tomando notas.'}</p>
          {estado !== 'cargando' && <button type="button" onClick={() => repetir((i) => i + 1)}>Reintentar</button>}
        </div>
      )}
    </section>
  );
}
