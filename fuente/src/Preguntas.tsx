import { useEffect, useRef, useState, type FormEvent } from 'react';
import { guardarPreguntas, modificarPreguntas } from './editarExamen.js';
import './preguntas.css';

type Lista = { id: number; texto: string }[];
type Props = { ruta: string; preguntas: Lista; actualizar: (lista: Lista) => void };

export function Preguntas({ ruta, preguntas, actualizar }: Props) {
  const [buscar, setBuscar] = useState('');
  const [aviso, setAviso] = useState('');
  const estilo = 'parte gestionar-examen';
  if (ruta !== 'preguntas') {
    const id = ruta === 'preguntas/nueva' ? null : Number(ruta.split('/')[1]);
    return (
      <section className={estilo}>
        <Ficha key={ruta} id={id} preguntas={preguntas}
          enviar={async (base, propuesta) => {
            const resultado = await guardarPreguntas(base, propuesta);
            const lista = resultado.conflicto ?? resultado.preguntas!;
            if (!resultado.conflicto) window.dispatchEvent(new Event('circulo-guardado'));
            actualizar(lista);
            if (location.hash !== '#' + ruta) return;
            if (resultado.conflicto) return resultado.conflicto;
            setBuscar('');
            setAviso(propuesta.length < base.length ? 'Pregunta borrada.' :
              propuesta.length > base.length ? 'Pregunta añadida.' : 'Pregunta guardada.');
            location.replace('#preguntas');
          }}
        />
      </section>
    );
  }

  const normalizar = (valor: string) => valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const filtro = normalizar(buscar);
  const filas = preguntas.map((p, i) => ({ ...p, n: i + 1 }))
    .filter(({ texto, n }) => !filtro || normalizar(texto).includes(filtro) || String(n) === filtro);
  return (
    <section className={estilo}>
      <h1>Preguntas del examen</h1>
      <p className="alcance">Los cambios se guardan solo en este dispositivo.</p>
      {aviso && <p className="resultado" role="status">{aviso}</p>}
      <a className="btn gold ancho" href="#preguntas/nueva" onClick={() => setAviso('')}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
        Añadir pregunta
      </a>
      <input className="buscar" type="search" aria-label="Buscar pregunta" placeholder="Buscar por número o texto"
        value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <p className="total" aria-live="polite">
        {filas.length} {filas.length === 1 ? 'pregunta' : 'preguntas'}
      </p>
      {filas.length ? (
        <div className="list">
          {filas.map(({ id, texto, n }) => (
            <a key={id} className="row" href={'#preguntas/' + id} onClick={() => setAviso('')}>
              <span className="numero">{n}.</span>
              <span className="enunciado">{texto}</span>
              <svg role="img" aria-label="Editar" viewBox="0 0 24 24">
                <path d="M15 5l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15z" />
              </svg>
            </a>
          ))}
        </div>
      ) : <p className="om">{filtro ? 'No hay coincidencias.' : 'Aún no hay preguntas.'}</p>}
    </section>
  );
}

type Enviar = (base: Lista, propuesta: Lista) => Promise<Lista | undefined>;
function Ficha({ id, preguntas, enviar }: {
  id: number | null; preguntas: Lista; enviar: Enviar;
}) {
  const nueva = id === null;
  const [base, setBase] = useState(preguntas);
  const indice = base.findIndex((p) => p.id === id);
  const inicial = base[indice]?.texto ?? '';
  const [texto, setTexto] = useState(inicial);
  const tope = base.length + (nueva ? 1 : 0);
  const [posicion, setPosicion] = useState(String(nueva ? tope : indice + 1));
  const [borrar, setBorrar] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const mensaje = useRef<HTMLParagraphElement>(null);
  const [revisar, setRevisar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const ocupado = useRef(false);
  const nuevoId = useRef(Date.now());
  const ausente = !nueva && indice < 0;

  useEffect(() => {
    if (error || aviso) mensaje.current?.scrollIntoView({ block: 'nearest' });
  }, [error, aviso]);

  function limpiarAvisos() {
    setError('');
    setAviso('');
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado.current || ausente) return;
    // Leer los campos antes de bloquearlos. Al pegar en móvil puede que React
    // todavía no haya recibido el último cambio que se ve en pantalla.
    const form = e.currentTarget;
    const enunciado = form.querySelector<HTMLTextAreaElement>('#enunciado')?.value ?? texto;
    const orden = form.querySelector<HTMLInputElement>('#posicion')?.value ?? posicion;
    setTexto(enunciado);
    setPosicion(orden);
    ocupado.current = true;
    setGuardando(true);
    limpiarAvisos();
    try {
      if (!borrar && !nueva && enunciado.trim() === inicial && Number(orden) === indice + 1) {
        setAviso('La pregunta sigue igual. Cambia el texto o la posición para guardar.');
        return;
      }
      const propuesta = modificarPreguntas(base, { id, texto: enunciado, posicion: Number(orden), borrar }, nuevoId.current);
      const actual = await enviar(base, propuesta);
      if (actual) {
        setBase(actual);
        setPosicion(String(nueva ? actual.length + 1 : actual.findIndex((p) => p.id === id) + 1));
        setBorrar(false);
        setRevisar(true);
        window.scrollTo(0, 0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la pregunta.');
    } finally {
      ocupado.current = false;
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} onInput={limpiarAvisos} noValidate autoComplete="off">
      <h1>{borrar ? '¿Borrar la pregunta?' : nueva ? 'Añadir pregunta' : 'Editar pregunta'}</h1>
      <p className="alcance">{borrar ? 'Se quitará de tu examen en este dispositivo.' : 'El cambio se guardará solo en este dispositivo.'}</p>
      {ausente ? (
        <div role="alert" className="nota">Esta pregunta ya no está en tu examen.
          {texto && <p>{texto}</p>}<a href="#preguntas">Volver a la lista</a>
        </div>
      ) : (
        <fieldset disabled={guardando}>
          {revisar && <div role="alert" className="nota">
            <strong>El examen ha cambiado en otra ventana.</strong>Se ha conservado tu texto. Revisa la versión actual y la posición antes de confirmar.
            {!nueva && <p>{inicial}</p>}
          </div>}
          {borrar ? <blockquote>{inicial}</blockquote> : (
            <>
              <label htmlFor="enunciado">Texto de la pregunta</label>
              <textarea id="enunciado" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)}
                required placeholder="Escribe aquí la pregunta" />
              <div className="posicion-examen">
                <label htmlFor="posicion">Posición en el examen</label>
                <input id="posicion" type="number" inputMode="numeric" min="1" max={tope} required
                  value={posicion} onChange={(e) => setPosicion(e.target.value)} />
              </div>
            </>
          )}
          {error && <p ref={mensaje} className="error-examen" role="alert">{error}</p>}
          {aviso && <p ref={mensaje} className="aviso-examen" role="status">{aviso}</p>}
          <button type="submit" className={'btn ancho ' + (borrar ? 'peligro' : 'gold')}
            disabled={guardando}>
            {guardando ? 'Guardando…' : borrar ? 'Sí, borrar' : 'Guardar pregunta'}
          </button>
          {!guardando && <div className="acciones-examen">
            {borrar ? <button type="button" onClick={() => { setBorrar(false); limpiarAvisos(); }}>Cancelar</button> :
              <>
                <a href="#preguntas">Cancelar</a>
                {!nueva && <button className="borrar-examen" type="button" onClick={() => {
                  limpiarAvisos(); setBorrar(true); setRevisar(false);
                }}>Borrar pregunta</button>}
              </>
            }
          </div>}
        </fieldset>
      )}
    </form>
  );
}
