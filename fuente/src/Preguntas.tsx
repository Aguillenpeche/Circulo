import { useEffect, useRef, useState, type FormEvent } from 'react';
import { confirmarPublicacion } from '../../examen.js';
import { crearAcceso, modificarPreguntas, publicarExamen } from './examenGitHub.js';
import './preguntas.css';

type Lista = { id: number; texto: string }[];
type Props = { ruta: string; preguntas: Lista; actualizar: (lista: Lista) => void };

function Acceso({ conectado, salir }: { conectado: boolean; salir: () => void }) {
  if (conectado) return (
    <div className="sesion-github">
      <span>GitHub conectado</span><button type="button" onClick={salir}>Desconectar</button>
    </div>
  );
  return (
    <div className="acceso-github">
      <label htmlFor="acceso-examen">Token de GitHub</label>
      <input id="acceso-examen" type="password" autoComplete="off" autoCapitalize="none"
        spellCheck={false} required placeholder="Pega tu token de acceso" />
      <details>
        <summary>Cómo obtener el token</summary>
        <ol>
          <li><a href={crearAcceso} target="_blank" rel="noopener noreferrer">Crear un token en GitHub</a> con la cuenta propietaria.</li>
          <li>En <b>Only select repositories</b> selecciona solo <b>Circulo</b>.</li>
          <li>Comprueba el permiso <b>Contents → Read and write</b>. Pulsa <b>Generate token</b> y pégalo aquí.</li>
        </ol>
        <p>La app solo lo envía a GitHub y lo olvida al salir de esta sección.</p>
      </details>
    </div>
  );
}

export function Preguntas({ ruta, preguntas, actualizar }: Props) {
  const [buscar, setBuscar] = useState('');
  const [aviso, setAviso] = useState('');
  const [conectado, setConectado] = useState(false);
  const credencial = useRef('');
  const enPagina = useRef(true);
  function desconectar() {
    credencial.current = '';
    setConectado(false);
  }
  useEffect(() => {
    enPagina.current = true;
    const limpiar = () => {
      desconectar();
      const campo = document.getElementById('acceso-examen') as HTMLInputElement | null;
      if (campo) campo.value = '';
    };
    window.addEventListener('pagehide', limpiar);
    return () => {
      enPagina.current = false;
      credencial.current = '';
      window.removeEventListener('pagehide', limpiar);
    };
  }, []);

  const estilo = 'parte gestionar-examen';
  if (ruta !== 'preguntas') {
    const id = ruta === 'preguntas/nueva' ? null : Number(ruta.split('/')[1]);
    return (
      <section className={estilo}>
        <Ficha key={ruta} id={id} preguntas={preguntas} conectado={conectado} salir={desconectar}
          enviar={async (base, propuesta, token) => {
            const permiso = credencial.current || token;
            let resultado;
            try {
              resultado = await publicarExamen(permiso, base, propuesta);
            } catch (e) {
              if (enPagina.current && conectado) desconectar();
              throw e;
            }
            const lista = resultado.conflicto ?? resultado.preguntas!;
            confirmarPublicacion(lista);
            actualizar(lista);
            if (!enPagina.current || location.hash !== '#' + ruta) return;
            if (resultado.conflicto) return resultado.conflicto;
            credencial.current = permiso;
            setConectado(true);
            setBuscar('');
            setAviso(propuesta.length < base.length ? 'Pregunta borrada en GitHub.' :
              propuesta.length > base.length ? 'Pregunta añadida en GitHub.' : 'Pregunta actualizada en GitHub.');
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
      <p className="alcance">Los cambios que guardes en GitHub se publicarán para todos.</p>
      {aviso && <p className="resultado" role="status">{aviso}</p>}
      <a className="btn gold ancho" href="#preguntas/nueva" onClick={() => setAviso('')}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
        Añadir pregunta
      </a>
      {conectado && <Acceso conectado salir={desconectar} />}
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

type Enviar = (base: Lista, propuesta: Lista, token: string) => Promise<Lista | undefined>;
function Ficha({ id, preguntas, conectado, salir, enviar }: {
  id: number | null; preguntas: Lista; conectado: boolean; salir: () => void; enviar: Enviar;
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
  const [revisar, setRevisar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const ocupado = useRef(false);
  const nuevoId = useRef(Date.now());
  const sinCambios = !nueva && texto.trim() === inicial && Number(posicion) === indice + 1;
  const ausente = !nueva && indice < 0;

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (ocupado.current || ausente) return;
    const token = e.currentTarget.querySelector<HTMLInputElement>('#acceso-examen')?.value.trim() || '';
    ocupado.current = true;
    setGuardando(true);
    setError('');
    try {
      const propuesta = modificarPreguntas(base, { id, texto, posicion: Number(posicion), borrar }, nuevoId.current);
      const actual = await enviar(base, propuesta, token);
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
    <form onSubmit={guardar} autoComplete="off">
      <h1>{borrar ? '¿Borrar la pregunta?' : nueva ? 'Añadir pregunta' : 'Editar pregunta'}</h1>
      <p className="alcance">{borrar ? 'Se quitará del examen de todos los usuarios.' : 'El cambio se publicará para todos en examen.json.'}</p>
      {ausente ? (
        <div role="alert" className="nota">Esta pregunta ya no está en GitHub.
          {texto && <p>{texto}</p>}<a href="#preguntas">Volver a la lista</a>
        </div>
      ) : (
        <fieldset disabled={guardando}>
          {revisar && <div role="alert" className="nota">
            <strong>El examen ha cambiado en GitHub.</strong>Se ha conservado tu texto. Revisa la versión actual y la posición antes de confirmar.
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
          <Acceso conectado={conectado} salir={salir} />
          {error && <p className="error-examen" role="alert">{error}</p>}
          <button type="submit" className={'btn ancho ' + (borrar ? 'peligro' : 'gold')}
            disabled={guardando || (!borrar && (sinCambios || !texto.trim()))}>
            {guardando ? 'Guardando…' : borrar ? 'Sí, borrar en GitHub' : 'Guardar en GitHub'}
          </button>
          {!guardando && <div className="acciones-examen">
            {borrar ? <button type="button" onClick={() => { setBorrar(false); setError(''); }}>Cancelar</button> :
              <>
                <a href="#preguntas">Cancelar</a>
                {!nueva && <button className="borrar-examen" type="button" onClick={() => {
                  setError(''); setBorrar(true); setRevisar(false);
                }}>Borrar pregunta</button>}
              </>
            }
          </div>}
        </fieldset>
      )}
    </form>
  );
}
