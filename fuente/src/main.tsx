import './borde-ios.js';
import { vigilarActualizaciones } from './actualizaciones.js';
import './estilos.css';
import './copias.css';
import { Copias } from './Copias.jsx';
import { copiasCirculo } from './copiasCirculo.js';
import { version } from '../package.json';
import { createRoot } from 'react-dom/client';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { PLAN, confiteor } from './datos';
import { examenLocal, observarExamen, preguntasActivas, subtituloExamen } from '../../examen.js';
import original from '../../examen.json';
import simbolo from '../../simbolo.svg?inline';
import { Evangelio } from './Evangelio';
import { paisaje } from './paisaje';
import { PRECES, type LineaPreces } from './preces';
import { vigilarSilabas } from './silabas.js';
import { Preguntas as GestorPreguntas } from './Preguntas';

type Preguntas = { id: number; texto: string }[];

/* ---------- Datos guardados en el móvil (mismas claves que la versión anterior) ---------- */

type Fondo = 'blanco' | 'claro' | 'noche';
type Tema = Fondo | 'auto';
type Prep = {
  sacerdote: boolean;
  omitir: number[];
  comentarios: Record<string, string>;
  notas: Record<string, string>;
  fs: number;
  tema: Tema;
  alinear?: 'justify' | 'left';
};
type Notas = Record<string, Record<string, string | number>>;

const KEY = 'circulo-estudios-1';
const KEYN = 'circulo-notas-1';
function leer<T>(clave: string, defecto: T): T {
  try {
    return { ...defecto, ...JSON.parse(localStorage.getItem(clave) || '{}') };
  } catch {
    return defecto;
  }
}
function guardar(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    window.dispatchEvent(new Event('circulo-guardado'));
    return true;
  } catch {
    return false;
  }
}
const consultaOscuro = () => window.matchMedia?.('(prefers-color-scheme: dark)');
function useOscuro() {
  const [oscuro, setOscuro] = useState(() => !!consultaOscuro()?.matches);
  useEffect(() => {
    const m = consultaOscuro();
    if (!m) return;
    const cambio = () => setOscuro(m.matches);
    m.addEventListener?.('change', cambio);
    return () => m.removeEventListener?.('change', cambio);
  }, []);
  return oscuro;
}
const inicialPrep = (): Prep => {
  const p = leer<Omit<Prep, 'tema'> & { tema: string }>(KEY, {
    sacerdote: false,
    omitir: [],
    comentarios: {},
    notas: {},
    fs: 17.28,
    tema: 'auto',
  });
  // La versión anterior guardaba '', 'dark' o 'light'.
  const tema: Tema =
    p.tema === 'auto'
      ? 'auto'
      : p.tema === 'dark' || p.tema === 'noche'
        ? 'noche'
        : p.tema === 'light' || p.tema === 'claro'
          ? 'claro'
          : 'blanco';
  // Tamaños de la versión anterior → los equivalentes actuales.
  const fs = ({ 16: 15.5, 18: 17.28, 21: 20, 24: 23 } as Record<number, number>)[p.fs] ?? p.fs;
  return { ...p, tema, fs, alinear: p.alinear === 'left' ? 'left' : 'justify' };
};

const hoy = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const fechaLarga = (f: string) =>
  new Date(f + 'T12:00:00')
    .toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    .replace(/^./, (c) => c.toUpperCase());
const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/* ---------- Partes del Círculo ---------- */

const PARTES = [
  { n: 'I', t: 'Invocación al Espíritu Santo', s: 'Veni, Sancte Spíritus · Sancta María, Spes nostra', p: 'De rodillas' },
  { n: 'II', t: 'Comentario del Evangelio', nota: 'evangelio' },
  { n: 'III', t: 'Lectura del plan de vida', s: 'La hace quien dirige', p: 'De pie' },
  { n: 'IV', t: 'Comentario de una Norma o Costumbre', s: 'O de algún aspecto del espíritu de la Obra', nota: 'norma' },
  { n: 'V', t: 'Examen' },
  { n: 'VI', t: 'Lectura y comentario', s: 'De algún libro espiritual o charla', nota: 'lectura' },
  { n: 'VII', t: 'Charla sobre asuntos de la Obra', nota: 'asuntos' },
  { n: 'VIII', t: 'Preces' },
] as { n: string; t: string; s?: string; p?: string; nota?: string }[];
// Solo se toman notas en el Evangelio (II), la Norma o Costumbre (IV), el Examen (V) y la lectura (VI).
const CON_NOTAS = [2, 4, 5, 6];

/* ---------- Pequeñas piezas ---------- */

const Cruz = () => (
  <svg className="cruz" viewBox="0 0 20 20" aria-label="cruz" role="img">
    <path d="M8.6 2h2.8l-.5 6.4 6.4-.5v2.8l-6.4-.5.5 6.4H8.6l.5-6.4-6.4.5V7.9l6.4.5z" />
  </svg>
);
const Orn = () => (
  <div className="orn" aria-hidden="true">
    <svg viewBox="0 0 20 20">
      <path d="M8.6 2h2.8l-.5 6.4 6.4-.5v2.8l-6.4-.5.5 6.4H8.6l.5-6.4-6.4.5V7.9l6.4.5z" />
    </svg>
  </div>
);
const Pie = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="4" r="2" />
    <path d="M12 7v7M8 10h8M12 14l-3 7M12 14l3 7" />
  </svg>
);
const Rodillas = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="4" r="2" />
    <path d="M11 7v6l5 1v6M11 13l-4 7h9M7 10h8" />
  </svg>
);
const Postura = ({ p }: { p: string }) => (
  <div className="postura">
    <span className="pos">
      {p === 'De pie' ? <Pie /> : <Rodillas />} {p}
    </span>
  </div>
);
function VR({ r, children }: { r?: boolean; children: ReactNode }) {
  return (
    <div className="vr">
      <span className="sig">{r ? '℟' : '℣'}</span>
      <div className="lat">{children}</div>
    </div>
  );
}
const Santiguarse = () => (
  <span className="rub" style={{ fontSize: '.85em' }}>
    (santiguarse)
  </span>
);
const Rub = ({ children }: { children: ReactNode }) => <p className="rub">{children}</p>;
const Lat = ({ children }: { children: ReactNode }) => <p className="tx lat">{children}</p>;
// El Confíteor del guion lleva <b> en la variante «tibi, pater / te, pater».
const Html = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/* ---------- Cuerpo de cada parte ---------- */

function Invocacion() {
  return (
    <>
      <Postura p="De rodillas" />
      <Rub>Estando todos de rodillas, quien dirige dice:</Rub>
      <Lat>Veni, Sancte Spíritus, reple tuórum corda fidélium: et tui amóris in eis ignem accénde.</Lat>
      <VR>Emítte Spíritum tuum, et creabúntur.</VR>
      <VR r>
        <b>Et renovábis fáciem terræ.</b>
      </VR>
      <Lat>Orémus.</Lat>
      <Lat>
        Deus, qui corda fidélium Sancti Spíritus illustratióne docuísti; da nobis in eódem Spíritu recta sápere; et de
        eius semper consolatióne gaudére. Per Christum Dóminum nostrum.
      </Lat>
      <VR r>
        <b>Amen.</b>
      </VR>
      <VR>
        In nómine Patris <Cruz /> et Fílii et Spíritus Sancti. <b>Amen.</b>
      </VR>
      <Lat>Sancta María, Spes Nostra, Sedes Sapiéntiæ.</Lat>
      <VR r>
        <b>Ora pro nobis.</b>
      </VR>
    </>
  );
}
function PlanDeVida() {
  return (
    <>
      <Postura p="De pie" />
      <Rub>Lo hace quien dirige y todos oyen esta lectura de pie.</Rub>
      <h3>Plan de vida</h3>
      <dl className="box plan">
        {PLAN.map(([k, v]) => (
          <Fragment key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </Fragment>
        ))}
      </dl>
    </>
  );
}
function NotaDirector({ clave, titulo, prep }: { clave: string; titulo: string; prep: Prep }) {
  const txt = prep.notas[clave];
  return txt ? (
    <div className="nota">
      <strong>Notas de preparación</strong>
      <p>{txt}</p>
    </div>
  ) : (
    <div className="nota">
      <strong>{titulo}</strong>Quien dirige puede preparar sus notas en <a href="#preparar">Preparar el Círculo</a> y
      aparecerán aquí.
    </div>
  );
}
function Absolucion() {
  return (
    <>
      <VR>
        A vínculis peccatórum nostrórum <Cruz /> <Santiguarse /> absólvat nos omnípotens et miséricors Dóminus.
      </VR>
      <VR r>
        <b>Amen.</b>
      </VR>
    </>
  );
}
type ConPreguntas = { prep: Prep; cambiar: (p: Partial<Prep>) => void; preguntas: Preguntas };

function Examen({ prep, cambiar, preguntas }: ConPreguntas) {
  const [marcada, setMarcada] = useState(0);
  const activas = preguntasActivas(preguntas, prep.omitir);
  const omitidas = preguntas.length - activas.length;
  return (
    <>
      <Rub>
        Teniendo en cuenta las circunstancias de los asistentes, para no alargar demasiado el Círculo, el que dirige puede
        decidir previamente si conviene omitir unas pocas preguntas, y añadir algún comentario para resaltar o explicar
        mejor alguna pregunta.
      </Rub>
      <h3>Examen</h3>
      {omitidas > 0 && (
        <p className="om">
          {omitidas === 1 ? 'Se omite 1 pregunta' : 'Se omiten ' + omitidas + ' preguntas'} ·{' '}
          <a href="#preparar">cambiar</a>
        </p>
      )}
      {!preguntas.length && <p className="om">El examen no tiene preguntas.</p>}
      {activas.length > 0 && (
        <div className="box" style={{ padding: '6px 8px' }}>
          {activas.map(({ id: n, texto, numero }) => (
            <div
              key={n}
              className={'preg' + (marcada === n ? ' on' : '')}
              tabIndex={0}
              onClick={() => setMarcada(marcada === n ? 0 : n)}
            >
              <span className="nm">{numero}.</span>
              <span>{texto}</span>
              {prep.comentarios[n] && <span className="com">{prep.comentarios[n]}</span>}
            </div>
          ))}
        </div>
      )}
      <VR>
        Adiutórium nostrum in nómine Dómini <Cruz /> <Santiguarse />
      </VR>
      <VR r>
        <b>Qui fecit coélum et terram.</b>
      </VR>
      <h3>Confíteor</h3>
      <QuienDirige prep={prep} cambiar={cambiar} largo />
      <div key={String(prep.sacerdote)} className="fundido">
      {prep.sacerdote ? (
        <>
          <Rub>Si quien dirige el Círculo es sacerdote, reza el Confíteor él:</Rub>
          <Lat>
            <Html html={confiteor(false)} />
          </Lat>
          <Rub>Después todos responden:</Rub>
          <VR>Misereátur tui omnípotens Deus, et, dimíssis peccátis tuis, perdúcat te ad vitam ætérnam.</VR>
          <VR r>
            <b>Amen.</b>
          </VR>
          <Rub>
            A continuación todos, excepto el sacerdote que dirige, rezan el Confíteor y en vez de «vobis, fratres» y «vos,
            fratres» dicen «tibi, pater» y al final «te, pater»:
          </Rub>
          <Lat>
            <Html html={confiteor(true)} />
          </Lat>
          <VR>Misereátur vestri omnípotens Deus, et, dimíssis peccátis vestris, perdúcat vos ad vitam ætérnam.</VR>
          <VR r>
            <b>Amen.</b>
          </VR>
          <Absolucion />
        </>
      ) : (
        <>
          <Rub>Si quien dirige el Círculo no es sacerdote, rezan todos juntos, una sola vez, el Confíteor:</Rub>
          <Lat>
            <Html html={confiteor(false)} />
          </Lat>
          <Rub>Después se dice:</Rub>
          <VR>Misereátur nostri omnípotens Deus, et, dimíssis peccátis nostris, perdúcat nos ad vitam ætérnam.</VR>
          <VR r>
            <b>Amen.</b>
          </VR>
          <Absolucion />
        </>
      )}
      </div>
      <h3>Acto penitencial</h3>
      <Rub>
        Luego, quien libremente y después de haberlo consultado con antelación, desee hacer un acto penitencial,
        poniéndose de rodillas, manifestará alguna falta —no pecados ni cuestiones de conciencia—, diciendo al comenzar:
      </Rub>
      <p className="tx">
        <b>«En la presencia de Dios Nuestro Señor me acuso…»</b>
      </p>
      <Rub>y al terminar:</Rub>
      <p className="tx">
        <b>«… por estas culpas pido perdón y penitencia».</b>
      </p>
      <Rub>Quien dirige sugiere una breve oración o una pequeña mortificación, según es costumbre.</Rub>
    </>
  );
}
type Idioma = 'la' | 'ambos' | 'es';
const IDIOMAS: [Idioma, string][] = [
  ['la', 'Latín'],
  ['ambos', 'Ambos'],
  ['es', 'Castellano'],
];
function Preces() {
  const [idioma, setIdioma] = useState<Idioma>(() => {
    const v = leer<string>('circulo-preces-lengua', 'la');
    return v === 'ambos' || v === 'es' ? v : 'la';
  });
  const elegir = (v: Idioma) => {
    setIdioma(v);
    guardar('circulo-preces-lengua', v);
  };
  const texto = (l: LineaPreces) =>
    idioma === 'es' ? (
      l.es
    ) : idioma === 'la' ? (
      l.la
    ) : (
      <>
        {l.la}
        <span className="trad">{l.es}</span>
      </>
    );
  return (
    <>
      <div className="tabs2 idioma-preces" role="group" aria-label="Idioma de las Preces">
        {IDIOMAS.map(([v, n]) => (
          <button key={v} type="button" aria-pressed={idioma === v} onClick={() => elegir(v)}>
            {n}
          </button>
        ))}
      </div>
      <p className="serviam">
        {idioma === 'es' ? '¡Te serviré!' : 'Sérviam!'}
        {idioma === 'ambos' && <span>¡Te serviré!</span>}
      </p>
      {PRECES.map((l, i) =>
        l.t === 'v' || l.t === 'r' ? (
          <VR key={i} r={l.t === 'r'}>
            {l.t === 'r' ? <b>{texto(l)}</b> : texto(l)}
          </VR>
        ) : l.t === 'rub' ? (
          <p key={i} className="rub">
            {texto(l)}
          </p>
        ) : (
          <p key={i} className="tx lat">
            {texto(l)}
          </p>
        ),
      )}
      <Orn />
      <p className="om">Final del Círculo</p>
      <div className="cta" style={{ marginTop: 18 }}>
        <a className="btn gold" href="#inicio">
          Volver al inicio
        </a>
      </div>
    </>
  );
}
function QuienDirige({ prep, cambiar, largo }: { prep: Prep; cambiar: (p: Partial<Prep>) => void; largo?: boolean }) {
  return (
    <div className="tabs2" role="group" aria-label="Quién dirige el Círculo">
      <button type="button" aria-pressed={!prep.sacerdote} onClick={() => cambiar({ sacerdote: false })}>
        {largo ? 'No dirige un sacerdote' : 'No es sacerdote'}
      </button>
      <button type="button" aria-pressed={prep.sacerdote} onClick={() => cambiar({ sacerdote: true })}>
        {largo ? 'Dirige un sacerdote' : 'Es sacerdote'}
      </button>
    </div>
  );
}

/* ---------- Notas personales ---------- */

const IcoNota = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
  </svg>
);
const conTexto = (c?: Record<string, string | number>) =>
  Object.keys(c || {})
    .filter((k) => k !== 'cambiado' && String(c![k]).trim())
    .sort((a, b) => +a - +b);

// El textarea conserva el desplazamiento y la selección nativos. En pantallas
// táctiles la marca sigue visible cuando el sistema oculta la barra al soltar.
function CampoNotas({ value, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const marca = useRef<HTMLSpanElement>(null);
  function actualizar() {
    const el = campo.current;
    const barra = marca.current;
    if (!el || !barra) return;
    const recorrido = el.scrollHeight - el.clientHeight;
    barra.hidden = recorrido <= 1;
    if (barra.hidden || !barra.offsetWidth) return;
    const pista = barra.parentElement!.clientHeight - 2 * barra.offsetTop;
    const alto = Math.max(22, pista * el.clientHeight / el.scrollHeight);
    const avance = Math.max(0, Math.min(1, el.scrollTop / recorrido));
    barra.style.height = alto + 'px';
    barra.style.transform = 'translateY(' + (pista - alto) * avance + 'px)';
  }
  useLayoutEffect(actualizar, [value]);
  useLayoutEffect(() => {
    const observador = new ResizeObserver(actualizar);
    observador.observe(campo.current!);
    document.fonts.ready.then(actualizar);
    return () => observador.disconnect();
  }, []);
  return (
    <label className="campo-notas">
      <textarea {...props} ref={campo} value={value} onScroll={actualizar} />
      <span className="barra-notas" ref={marca} aria-hidden="true" />
    </label>
  );
}

function CajaNotas({
  parte,
  fecha,
  setFecha,
  notas,
  escribir,
}: {
  parte: number;
  fecha: string;
  setFecha: (f: string) => void;
  notas: Notas;
  escribir: (parte: number, txt: string) => boolean;
}) {
  const [ok, setOk] = useState('');
  const t = useRef(0);
  return (
    <section className="mis" aria-label="Mis notas de esta parte">
      <h4>
        <IcoNota /> Mis notas
      </h4>
      <div className="fecha">
        <span>Círculo del</span>
        <input
          type="date"
          value={fecha}
          max={hoy()}
          aria-label="Fecha del Círculo"
          onChange={(e) => e.target.value && setFecha(e.target.value)}
        />
      </div>
      <CampoNotas
        key={fecha}
        aria-label="Mis notas"
        placeholder="Escribe aquí lo que quieras recordar de esta parte"
        value={String(notas[fecha]?.[parte] ?? '')}
        onFocus={(e) => {
          const el = e.currentTarget;
          // Espera a que se abra el teclado y deja el recuadro a la vista.
          setTimeout(() => {
            if (document.activeElement === el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          }, 350);
        }}
        onChange={(e) => {
          const bien = escribir(parte, e.target.value);
          setOk(bien ? 'Guardado' : 'No se ha podido guardar en este navegador');
          clearTimeout(t.current);
          t.current = window.setTimeout(() => setOk(''), 1500);
        }}
      />
      <p className="ok" role="status">
        {ok}
      </p>
    </section>
  );
}

function MisNotas({
  notas,
  fecha,
  abrir,
  borrar,
  empezar,
}: {
  notas: Notas;
  fecha: string;
  abrir: (f: string) => void;
  borrar: (f: string) => void;
  empezar: (f: string) => void;
}) {
  const [filtro, setFiltro] = useState('');
  const [nueva, setNueva] = useState(fecha);
  const [seguro, setSeguro] = useState('');
  const [copiado, setCopiado] = useState('');
  const fechas = Object.keys(notas)
    .filter((f) => conTexto(notas[f]).length)
    .sort()
    .reverse();
  const q = sinTildes(filtro);
  const visibles = fechas.filter(
    (f) => !q || sinTildes(fechaLarga(f) + ' ' + conTexto(notas[f]).map((k) => notas[f][k]).join(' ')).includes(q),
  );
  const texto = (f: string) =>
    ['Círculo de estudios · ' + fechaLarga(f)]
      .concat(conTexto(notas[f]).map((k) => '\n' + PARTES[+k - 1].n + '. ' + PARTES[+k - 1].t + '\n' + String(notas[f][k]).trim()))
      .join('\n');
  return (
    <section className="parte">
      <h1 style={{ marginTop: 22 }}>Mis notas</h1>
      <p className="om">Tus notas de cada Círculo, ordenadas por fecha. Se guardan solo en este móvil.</p>
      <div className="nuevo">
        <span>Tomar notas del Círculo del</span>
        <input type="date" value={nueva} max={hoy()} aria-label="Fecha del Círculo" onChange={(e) => setNueva(e.target.value)} />
        <button className="btn gold" type="button" style={{ minHeight: 42 }} onClick={() => empezar(nueva || hoy())}>
          Empezar
        </button>
      </div>
      {fechas.length > 2 && (
        <input
          className="buscar"
          type="search"
          placeholder="Buscar en mis notas"
          aria-label="Buscar en mis notas"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
        />
      )}
      {visibles.length ? (
        visibles.map((f, i) => {
          const partes = conTexto(notas[f]);
          return (
            <details className="circ" key={f} open={i === 0 || !!q}>
              <summary>
                <b>{fechaLarga(f)}</b>
                <small>{partes.length === 1 ? '1 parte' : partes.length + ' partes'}</small>
                <span className="ch">›</span>
              </summary>
              {partes.map((k) => (
                <div className="np" key={k}>
                  <span>
                    {PARTES[+k - 1].n}. {PARTES[+k - 1].t}
                  </span>
                  <p>{String(notas[f][k]).trim()}</p>
                </div>
              ))}
              <div className="acc">
                <button type="button" className="gold" onClick={() => abrir(f)}>
                  Seguir escribiendo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard?.writeText(texto(f)).then(
                      () => setCopiado(f),
                      () => setCopiado('error'),
                    )
                  }
                >
                  {copiado === f ? 'Copiado' : 'Copiar'}
                </button>
                <button
                  type="button"
                  className="rojo"
                  onClick={() => {
                    if (seguro === f) {
                      borrar(f);
                      setSeguro('');
                    } else {
                      setSeguro(f);
                      setTimeout(() => setSeguro((s) => (s === f ? '' : s)), 4000);
                    }
                  }}
                >
                  {seguro === f ? '¿Seguro? Pulsa otra vez' : 'Borrar'}
                </button>
              </div>
            </details>
          );
        })
      ) : (
        <div className="nota">
          <strong>{q ? 'Sin resultados' : 'Aún no tienes notas'}</strong>
          {q
            ? 'Prueba con otra palabra.'
            : 'Durante el Círculo, en el comentario del Evangelio, el de la Norma o Costumbre, el examen y la lectura encontrarás «Mis notas» para escribir lo que quieras recordar.'}
        </div>
      )}
    </section>
  );
}

/* ---------- Preparar ---------- */

function Preparar({ prep, cambiar, preguntas }: ConPreguntas) {
  const [aviso, setAviso] = useState('');
  const t = useRef(0);
  const avisar = () => {
    setAviso('Guardado');
    clearTimeout(t.current);
    t.current = window.setTimeout(() => setAviso(''), 1500);
  };
  return (
    <section className="parte prep">
      <h1 style={{ marginTop: 22 }}>Preparar el Círculo</h1>
      <p className="om">Tus notas y omisiones se guardan en este dispositivo.</p>
      <a className="enlace-preguntas" href="#preguntas">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 5l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15z" /></svg>
        <span>Gestionar preguntas<small>Añadir, editar y borrar en este dispositivo</small></span>
        <span aria-hidden="true">›</span>
      </a>
      <label className="f">Quién dirige</label>
      <QuienDirige prep={prep} cambiar={cambiar} />
      {(
        [
          ['evangelio', 'II. Comentario del Evangelio'],
          ['norma', 'IV. Comentario de una Norma o Costumbre', 'O de algún aspecto del espíritu de la Obra'],
          ['lectura', 'VI. Lectura y comentario', 'De algún libro espiritual o charla'],
          ['asuntos', 'VII. Charla sobre asuntos de la Obra'],
        ] as [string, string, string?][]
      ).map(([k, titulo, sub]) => (
        <Fragment key={k}>
          <label className="f" htmlFor={'n-' + k}>
            {titulo}
            {sub && <small>{sub}</small>}
          </label>
          <CampoNotas
            id={'n-' + k}
            placeholder="Ideas, citas o referencias para esta parte"
            value={prep.notas[k] || ''}
            onChange={(e) => {
              cambiar({ notas: { ...prep.notas, [k]: e.target.value } });
              avisar();
            }}
          />
        </Fragment>
      ))}
      <label className="f">
        V. Preguntas del examen
        <small>Desmarca las que vayas a omitir y añade, si quieres, un comentario para resaltar o explicar mejor alguna.</small>
      </label>
      {!preguntas.length && <p className="om">El examen no tiene preguntas.</p>}
      <div className="list" hidden={!preguntas.length}>
        {preguntas.map(({ id: n, texto }, i) => {
          const off = prep.omitir.includes(n);
          return (
            <label className={'chk' + (off ? ' off' : '')} key={n}>
              <input
                type="checkbox"
                checked={!off}
                onChange={(e) =>
                  cambiar({ omitir: e.target.checked ? prep.omitir.filter((x) => x !== n) : [...prep.omitir, n] })
                }
              />
              <span>
                <b>{i + 1}.</b> {texto}
              </span>
              {!off && (
                <input
                  className="qc"
                  placeholder="Comentario (opcional)"
                  value={prep.comentarios[n] || ''}
                  onChange={(e) => {
                    cambiar({ comentarios: { ...prep.comentarios, [n]: e.target.value } });
                    avisar();
                  }}
                />
              )}
            </label>
          );
        })}
      </div>
      <div className="cta" style={{ marginTop: 20 }}>
        <button className="btn" type="button" onClick={() => cambiar({ omitir: [] })}>
          Marcar todas
        </button>
        <button className="btn" type="button" onClick={() => cambiar({ notas: {}, comentarios: {} })}>
          Borrar notas
        </button>
      </div>
      <p className="saved" role="status">
        {aviso}
      </p>
      <div className="cta">
        <a className="btn gold" href="#parte-1">
          Empezar el Círculo
        </a>
      </div>
    </section>
  );
}

/* ---------- Portada ---------- */

function Inicio({ prep, preguntas }: { prep: Prep; preguntas: Preguntas }) {
  return (
    <>
      <section className="hero">
        <svg
          className="paisaje"
          aria-hidden="true"
          viewBox="0 0 360 170"
          preserveAspectRatio="xMidYMid slice"
          dangerouslySetInnerHTML={{ __html: paisaje }}
        />
        <small>{fechaLarga(hoy())}</small>
        <h1>Círculo de estudios</h1>
        <div className="cta">
          <a className="btn gold" href="#parte-1" data-empezar="">
            Empezar el Círculo
          </a>
          <a className="btn" href="#preparar">
            Preparar
          </a>
        </div>
      </section>
      <h2 className="lh">Partes del Círculo</h2>
      <div className="list">
        {PARTES.map((p, i) => (
          <a className="row" href={'#parte-' + (i + 1)} key={p.n} data-empezar={i === 1 ? '' : undefined}>
            <span className="n">{p.n}</span>
            <span className="t">
              {p.t}
              {p.n === 'V' ? <small>{subtituloExamen(preguntas)}</small> : p.s && <small>{p.s}</small>}
              {p.p && (
                <small className="pos" style={{ marginTop: 4 }}>
                  {p.p === 'De pie' ? <Pie /> : <Rodillas />} {p.p}
                </small>
              )}
              {p.nota && prep.notas[p.nota] && <small style={{ color: 'var(--gold)' }}>Notas preparadas</small>}
            </span>
            <span className="ch">›</span>
          </a>
        ))}
      </div>
      <p className="foot">
        Texto del guion: Apud Collegii Romani Sanctæ Crucis · Copyright © Prælatura Sanctæ Crucis et Operis Dei, 2019 (pro
        manuscripto).
      </p>
    </>
  );
}

/* ---------- Marca de la cabecera ---------- */

// En horizontal, como el Misal y Oraciones: símbolo de la pantalla de arranque y nombre.
const Marca = () => (
  <a className="marca" href="#inicio" aria-label="Círculo de estudios, portada">
    <img src={simbolo} width="36" height="36" alt="" draggable={false} />
    <span>
      Círculo <strong>de estudios</strong>
    </span>
  </a>
);

/* ---------- Aplicación ---------- */

const esGestor = (h: string) => /^preguntas(?:\/(?:nueva|[1-9]\d*))?$/.test(h);
function ordenPantalla(h: string) {
  if (esGestor(h)) return h === 'preguntas' ? 12 : 13;
  const parte = h.match(/^parte-([1-8])$/);
  return parte ? +parte[1] : h === 'notas' ? 10 : h === 'preparar' ? 11 : h === 'copias' ? 12 : 0;
}

// La transición pertenece a la navegación. Abrir Aa no debe reiniciar la animación de la lectura.
function useHash() {
  const [vista, setVista] = useState(() => ({ h: location.hash.slice(1), dir: 'aparece' }));
  useEffect(() => {
    const f = () => {
      const h = location.hash.slice(1);
      setVista((previa) => {
        const avance = ordenPantalla(h) - ordenPantalla(previa.h);
        return { h, dir: avance === 0 ? 'aparece' : avance > 0 ? 'desde-derecha' : 'desde-izquierda' };
      });
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return vista;
}

// Mismo tamaño de texto que el Misal (1,08 rem = 17,28 px) y tres grados más.
const TAM: [number, string][] = [
  [15.5, 'Letra pequeña'],
  [17.28, 'Letra normal'],
  [20, 'Letra grande'],
  [23, 'Letra muy grande'],
];
const TEMAS: [Tema, string][] = [
  ['auto', 'Auto'],
  ['blanco', 'Blanco'],
  ['claro', 'Claro'],
  ['noche', 'Noche'],
];
const COLOR: Record<Fondo, string> = { blanco: '#ffffff', claro: '#f7f3ea', noche: '#0e1a2b' };

function App() {
  const { h, dir } = useHash();
  const [prep, setPrep] = useState(inicialPrep);
  const [preguntas, setPreguntas] = useState<Preguntas>(() => examenLocal(original));
  useEffect(() => observarExamen(setPreguntas), []);
  const [notas, setNotas] = useState<Notas>(() => leer<Notas>(KEYN, {}));
  const [copias] = useState(() => copiasCirculo(KEY, KEYN, inicialPrep,
    (d: { prep: Prep; notas: Notas; preguntas?: Preguntas }) => {
      setNotas(d.notas);
      setPrep(d.prep);
      if (d.preguntas) setPreguntas(d.preguntas);
    }, original));
  useEffect(() => {
    const limpiar = copias.iniciar();
    let espera = 0;
    // Agrupar las pulsaciones de un mismo texto y completar la copia al salir.
    function completar() {
      clearTimeout(espera);
      espera = 0;
      void copias.automatica();
    }
    function alGuardar() {
      clearTimeout(espera);
      espera = window.setTimeout(completar, 550);
    }
    function alSalir() { if (espera) completar(); }
    window.addEventListener('circulo-guardado', alGuardar);
    window.addEventListener('hashchange', alSalir);
    document.addEventListener('visibilitychange', alSalir);
    return () => {
      limpiar();
      clearTimeout(espera);
      window.removeEventListener('circulo-guardado', alGuardar);
      window.removeEventListener('hashchange', alSalir);
      document.removeEventListener('visibilitychange', alSalir);
    };
  }, [copias]);
  const [fecha, setFechaS] = useState(() => {
    try {
      return sessionStorage.getItem('circulo-sesion') === hoy()
        ? sessionStorage.getItem('circulo-fecha') || hoy()
        : hoy();
    } catch {
      return hoy();
    }
  });
  const [panel, setPanelS] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  // El panel se cierra con una breve animación antes de desaparecer.
  const setPanel = (abrir: boolean) => {
    if (abrir) {
      setCerrando(false);
      setPanelS(true);
    } else if (panel) {
      setCerrando(true);
      setTimeout(() => {
        setPanelS(false);
        setCerrando(false);
      }, 170);
    }
  };
  const cabecera = useRef<HTMLElement>(null);
  const tragar = useRef(false);

  const cambiar = (p: Partial<Prep>) =>
    setPrep((viejo) => {
      const nuevo = { ...viejo, ...p };
      guardar(KEY, nuevo);
      return nuevo;
    });
  const setFecha = (f: string) => {
    setFechaS(f);
    try {
      sessionStorage.setItem('circulo-fecha', f);
      sessionStorage.setItem('circulo-sesion', hoy());
    } catch {}
  };
  const escribir = (parte: number, txt: string) => {
    const nuevo = { ...notas, [fecha]: { ...(notas[fecha] || {}), [parte]: txt, cambiado: Date.now() } };
    setNotas(nuevo);
    return guardar(KEYN, nuevo);
  };

  // Tema, tamaño y color de la barra del sistema.
  // «Auto» sigue el modo claro u oscuro del iPhone.
  const oscuro = useOscuro();
  const fondo: Fondo = prep.tema === 'auto' ? (oscuro ? 'noche' : 'blanco') : prep.tema;
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    raiz.dataset.tema = fondo;
    raiz.classList.toggle('just', prep.alinear !== 'left');
    raiz.style.setProperty('--fs', prep.fs + 'px');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', COLOR[fondo]);
  }, [fondo, prep.fs, prep.alinear]);

  // Solo la barra fija reserva espacio encima de la lectura.
  useLayoutEffect(() => {
    const el = cabecera.current!;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--hh', el.offsetHeight + 'px'));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setPanel(false);
    window.scrollTo(0, 0);
  }, [h]);

  // El panel Aa se cierra al tocar fuera; ese toque no abre lo que haya debajo.
  useEffect(() => {
    const abajo = (e: PointerEvent) => {
      if (!panel || (e.target as Element).closest('.panel, .round')) return;
      setPanel(false);
      tragar.current = true;
      setTimeout(() => (tragar.current = false), 600);
    };
    const clic = (e: MouseEvent) => {
      if (!tragar.current) return;
      tragar.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const tecla = (e: KeyboardEvent) => {
      if (panel && e.key === 'Escape') {
        setPanel(false);
        cabecera.current?.querySelector<HTMLButtonElement>('.round')?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', abajo);
    document.addEventListener('click', clic, true);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', abajo);
      document.removeEventListener('click', clic, true);
      document.removeEventListener('keydown', tecla);
    };
  }, [panel]);

  const m = h.match(/^parte-([1-8])$/);
  const actual = m ? +m[1] - 1 : -1;

  // Flechas del teclado para pasar de parte.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (actual < 0 || (e.target as Element).matches('textarea,input')) return;
      if (e.key === 'ArrowRight') location.hash = actual < 7 ? 'parte-' + (actual + 2) : 'inicio';
      if (e.key === 'ArrowLeft' && actual > 0) location.hash = 'parte-' + actual;
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [actual]);

  const enInicio = !h || h === 'inicio';
  const gestion = esGestor(h);
  const destino = h === 'preguntas' ? 'preparar' : gestion ? 'preguntas' : 'inicio';
  const titulo = gestion ? 'Preguntas' : actual >= 0 ? PARTES[actual].t : h === 'preparar' ? 'Preparar' : h === 'notas' ? 'Mis notas' : h === 'copias' ? 'Copias de seguridad' : '';
  useEffect(() => {
    document.title = (titulo ? titulo + ' · ' : '') + 'Círculo de estudios';
  }, [titulo]);
  const tab = gestion || h === 'preparar' ? 'preparar' : h === 'notas' ? 'notas' : h === 'parte-5' ? 'examen' : 'inicio';

  let contenido: ReactNode;
  if (actual >= 0) {
    const p = PARTES[actual];
    const n = actual + 1;
    contenido = (
      <section className="parte">
        <p className="kk">PARTE {p.n}</p>
        <h1>{p.t}</h1>
        <Orn />
        {n === 1 && <Invocacion />}
        {n === 3 && <PlanDeVida />}
        {n === 5 && <Examen preguntas={preguntas} prep={prep} cambiar={cambiar} />}
        {n === 8 && <Preces />}
        {n === 2 && <Evangelio key={fecha} fecha={fecha} rotulo={fechaLarga(fecha)} />}
        {n === 4 && (
          <NotaDirector
            clave="norma"
            titulo="Comentario de alguna Norma o Costumbre, o de algún aspecto del espíritu de la Obra"
            prep={prep}
          />
        )}
        {n === 6 && (
          <NotaDirector clave="lectura" titulo="Lectura y comentario de algún libro espiritual o charla" prep={prep} />
        )}
        {n === 7 && <NotaDirector clave="asuntos" titulo="Charla sobre asuntos de la Obra" prep={prep} />}
        {CON_NOTAS.includes(n) && (
          <CajaNotas parte={n} fecha={fecha} setFecha={setFecha} notas={notas} escribir={escribir} />
        )}
        {n === 2 && <NotaDirector clave="evangelio" titulo="Comentario del Evangelio" prep={prep} />}
      </section>
    );
  } else if (h === 'preparar') contenido = <Preparar preguntas={preguntas} prep={prep} cambiar={cambiar} />;
  else if (gestion) contenido = <GestorPreguntas ruta={h} preguntas={preguntas} actualizar={setPreguntas} />;
  else if (h === 'notas')
    contenido = (
      <MisNotas
        notas={notas}
        fecha={fecha}
        abrir={(f) => {
          setFecha(f);
          location.hash = 'parte-' + (conTexto(notas[f]).at(-1) || 2);
        }}
        borrar={(f) => {
          const nuevo = { ...notas };
          delete nuevo[f];
          setNotas(nuevo);
          guardar(KEYN, nuevo);
        }}
        empezar={(f) => {
          setFecha(f);
          location.hash = 'parte-1';
        }}
      />
    );
  else if (h === 'copias') contenido = (
    <Copias servicio={copias} contenido="La copia del día incluye tus preguntas del examen, tus notas, la preparación del Círculo y los ajustes. Guarda el archivo descargado en un lugar privado." />
  );
  else contenido = <Inicio preguntas={preguntas} prep={prep} />;

  return (
    <div
      onClick={(e) => {
        // Al empezar o abrir directamente el Evangelio desde la portada se usa la fecha de hoy.
        if ((e.target as Element).closest('[data-empezar]')) setFecha(hoy());
      }}
    >
      <header ref={cabecera}>
        <div className="in">
          {enInicio ? (
            <div className="brand">
              <Marca />
            </div>
          ) : (
            <>
              <button className="back" type="button" aria-label={gestion ? 'Volver a ' + destino : 'Volver al inicio'} onClick={() => (location.hash = destino)}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
                {gestion ? 'Atrás' : 'Inicio'}
              </button>
              <div className="ht">{titulo}</div>
            </>
          )}
          <button
            className="round"
            type="button"
            aria-controls={panel ? "ajustes" : undefined}
            aria-expanded={panel}
            aria-label="Tamaño de letra y fondo"
            onClick={() => setPanel(!panel)}
          >
            Aa
          </button>
        </div>
        {panel && (
          <div id="ajustes" className={'panel' + (cerrando ? ' cerrando' : '')}>
            <div className="seg">
              <span>Tamaño de letra</span>
              <div className="pista">
                {TAM.map(([v, l], i) => (
                  <button
                    key={v}
                    type="button"
                    data-f={i}
                    aria-label={l}
                    aria-pressed={prep.fs === v}
                    onClick={() => cambiar({ fs: v })}
                  >
                    A
                  </button>
                ))}
              </div>
            </div>
            <div className="seg">
              <span>Fondo</span>
              <div className="pista">
                {TEMAS.map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={prep.tema === v}
                    title={v === 'auto' ? 'Claro u oscuro según el iPhone' : undefined}
                    aria-label={v === 'auto' ? 'Automático: claro u oscuro según el iPhone' : undefined}
                    onClick={() => cambiar({ tema: v })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="seg">
              <span>Texto</span>
              <div className="pista">
                {(
                  [
                    ['justify', 'Justificado'],
                    ['left', 'A la izquierda'],
                  ] as const
                ).map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={(prep.alinear ?? 'justify') === v}
                    onClick={() => cambiar({ alinear: v })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <a className="ir-copias" href="#copias" onClick={() => setPanel(false)}>
              Copias de seguridad <span aria-hidden="true">›</span>
            </a>
            <small className="version-app">Versión {version}</small>
          </div>
        )}
      </header>
      <main>
        <div key={gestion ? 'preguntas' : h || 'inicio'} className={'vista ' + dir}>
          {contenido}
        </div>
      </main>
      {actual >= 0 && (
        <nav className="pn" aria-label="Partes del Círculo">
          <div className="in">
            <button type="button" disabled={actual === 0} onClick={() => (location.hash = 'parte-' + actual)}>
              {actual ? '‹ ' + PARTES[actual - 1].n : ''}
            </button>
            <div className="dots" aria-hidden="true">
              {PARTES.map((_, i) => (
                <i key={i} className={i === actual ? 'on' : ''} />
              ))}
            </div>
            <button
              type="button"
              className="next"
              onClick={() => (location.hash = actual < 7 ? 'parte-' + (actual + 2) : 'inicio')}
            >
              {actual < 7 ? PARTES[actual + 1].n + ' ›' : 'Terminar'}
            </button>
          </div>
        </nav>
      )}
      <nav className="tabs" aria-label="Secciones">
        {(
          [
            ['inicio', '#inicio', 'Círculo', 'M21.5 12a9.5 9.5 0 1 1-19 0a9.5 9.5 0 1 1 19 0M12 7.2v9.6M9 10.6h6'],
            ['examen', '#parte-5', 'Examen', 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2'],
            ['notas', '#notas', 'Mis notas', 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4'],
            ['preparar', '#preparar', 'Preparar', 'M5 4h10l4 4v12H5zM14 4v5h5M8.5 13h7M8.5 16.5h5'],
          ] as const
        ).map(([id, href, nombre, d]) => (
          <a key={id} href={href} className={tab === id ? 'on' : ''} aria-current={tab === id ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={d} />
            </svg>
            <span>{nombre}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

// Mientras se escribe, las barras de abajo se ocultan: con el teclado abierto tapaban el recuadro.
document.addEventListener('focusin', (e) => {
  if ((e.target as Element).matches?.('textarea, input:not([type=checkbox]):not([type=date])'))
    document.body.classList.add('escribiendo');
});
document.addEventListener('focusout', () =>
  setTimeout(() => {
    if (!document.activeElement?.matches('textarea, input:not([type=checkbox]):not([type=date])'))
      document.body.classList.remove('escribiendo');
  }, 50),
);

// Safari ignora user-scalable=no: se bloquea el gesto de pinza (el doble toque lo evita touch-action).
for (const t of ['gesturestart', 'gesturechange', 'gestureend'])
  document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener('selectstart', (e) => {
  if (!(e.target as Element).closest?.('textarea,input')) e.preventDefault();
});

const raiz = document.getElementById('root')!;
createRoot(raiz).render(<App />);
vigilarSilabas(raiz);

// Funcionamiento sin conexión.
if ('serviceWorker' in navigator && window.isSecureContext && import.meta.env.PROD) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((registro) => vigilarActualizaciones(registro, 'Círculo'))
      .catch(() => {});
  });
}
