# Círculo de estudios

App web para seguir el guion del Círculo de estudios en el móvil, con las ocho partes paso a paso.

[Abrir la app](https://antonio-guillen-peche.github.io/Circulo/react/) · [Versión anterior](https://antonio-guillen-peche.github.io/Circulo/)

## Qué incluye

- **Las ocho partes**, una por pantalla: invocación al Espíritu Santo, comentario del Evangelio, lectura del plan de vida, comentario de una Norma o Costumbre, examen, lectura o charla, charla sobre asuntos de la Obra y Preces.
- **Postura marcada** en cada parte (de rodillas, de pie).
- **Evangelio del día** en la [parte II](https://antonio-guillen-peche.github.io/Circulo/react/#parte-2). Se abre completo, con la cita y la fecha. Toca la cita para plegar el texto y escribir en **Mis notas**. Las notas de preparación siguen en un apartado independiente.
- **Examen** con las preguntas de [examen.json](examen.json), el Adiutorium, el Confíteor y el acto penitencial.
- **Confíteor** según dirija o no un sacerdote, con la forma «tibi, pater / te, pater» para los asistentes.
- **Preparar el Círculo**: notas para las partes II, IV, VI y VII, preguntas del examen que se omiten y comentarios a cada pregunta. Se guarda solo en el móvil de quien prepara.
- **Mis notas**: quien asiste puede escribir notas en el comentario del Evangelio, el de la Norma o Costumbre, el examen y la lectura, con la fecha del Círculo. En la pestaña «Mis notas» están todas, ordenadas por fecha, con buscador y botón para copiarlas. Se guardan solo en su móvil.
- **Tamaño de letra y fondo** (automático, noche o claro).

## Cambiar las preguntas del examen

En **Preparar → [Gestionar preguntas](https://antonio-guillen-peche.github.io/Circulo/react/#preguntas)**, busca por número o texto, elige una pregunta o pulsa **Añadir pregunta**. Edita el texto y su posición y pulsa **Guardar pregunta**. Para eliminarla, pulsa **Borrar pregunta** y confirma.

Los cambios se guardan en la instalación que utilizas, incluso sin conexión. Puedes personalizar el examen sin identificarte. Al cambiar el orden, cada pregunta conserva sus comentarios y omisiones. Los demás dispositivos mantienen su propio examen.

La aplicación incluye [examen.json](examen.json) como lista de partida. Las preguntas personalizadas se guardan por separado y tienen prioridad sobre la lista inicial, incluso si se han borrado todas. Cada pregunta tiene un identificador entero positivo estable y un texto. La numeración visible se calcula a partir de la posición.

## Actualizaciones

Cuando hay una versión nueva lista, al abrir la app o volver a ella puedes elegir **Actualizar ahora** o **Más tarde**. Si lo dejas para más tarde, seguirás usando la misma versión aunque cierres la app. Se te volverá a preguntar al abrirla. La primera instalación no muestra este aviso. El Evangelio se renueva por separado.

## Instalar en el móvil

- iPhone: abre el enlace en Safari → Compartir → Añadir a pantalla de inicio.
- Android: abre el enlace en Chrome → menú ⋮ → Añadir a pantalla de inicio.

## Texto

El Evangelio se toma de las [lecturas del Misal](https://antonio-guillen-peche.github.io/MisalRomano/lecturas.json) para la fecha del Círculo. Se usa **Misa de cada día** y, si falta el pasaje, **Ciudad Redonda**. Leccionario © Conferencia Episcopal Española.

La app conserva en el dispositivo hasta 60 fechas descargadas para leerlas sin conexión. Si eliges una fecha sin lectura disponible, puedes seguir consultando y escribiendo tus notas. La consulta del leccionario no envía notas ni fechas seleccionadas.

Texto del guion: Apud Collegii Romani Sanctæ Crucis · Copyright © Prælatura Sanctæ Crucis et Operis Dei, 2019 (pro manuscripto).

App de Antonio Guillén Peche.

## Versión React

La app se instala desde `react/`. El código fuente está en `fuente/` (React + Vite) y la compilación se guarda en `react/`, que GitHub Pages publica tal cual.

```sh
cd fuente
npm ci
npm test        # compila en ../react y pasa las pruebas
```

- `node scripts/logotipo.mjs` usa Inkscape y el trazo de `simbolo.svg` para preparar las pantallas de arranque blancas de cada iPhone y iPad y los iconos blancos. El PNG original se conserva en `simbolo.png`.
- Las notas, la preparación y el tamaño de letra usan las mismas claves que la versión anterior, así que se conservan en el mismo navegador.
- La cabecera de la portada muestra la marca en horizontal (símbolo y nombre), como el Misal y Oraciones.

## Copias de seguridad

Abre **Aa → Copias de seguridad**. El historial incluye las notas por fecha, los comentarios y las notas de preparación, las preguntas del examen con su orden y sus omisiones, la elección de quién dirige y los ajustes de lectura. El texto del Evangelio se descarga por separado.

La copia del día se actualiza con los cambios mientras usas la app. En el dispositivo se conservan 12 días de uso, 12 copias manuales, el cambio anterior y 3 copias previas a restaurar. Antes de cambiar de móvil o borrar la aplicación, pulsa **Descargar copia**. El archivo incluye las preguntas y las notas en texto legible. Guárdalo en privado y usa **Abrir archivo** para recuperarlo. Se pide confirmación antes de sustituir los datos. Si restauras una copia anterior a la versión 1.3.2, se conservan las preguntas que tienes en ese momento.
