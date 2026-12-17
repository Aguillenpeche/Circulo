# Círculo de estudios

App web para seguir el guion del Círculo de estudios en el móvil, con las ocho partes paso a paso.

[Abrir la app](https://aguillenpeche.github.io/Circulo/react/) · [Versión anterior](https://aguillenpeche.github.io/Circulo/)

## Qué incluye

- **Las ocho partes**, una por pantalla: invocación al Espíritu Santo, comentario del Evangelio, lectura del plan de vida, comentario de una Norma o Costumbre, examen, lectura o charla, charla sobre asuntos de la Obra y Preces.
- **Postura marcada** en cada parte (de rodillas, de pie).
- **Evangelio del día** en la [parte II](https://aguillenpeche.github.io/Circulo/react/#parte-2). Se abre completo, con la cita y la fecha. Toca la cita para plegar el texto y escribir en **Mis notas**. Las notas de preparación siguen en un apartado independiente.
- **Examen** con las preguntas de [examen.json](examen.json), el Adiutorium, el Confíteor y el acto penitencial.
- **Confíteor** según dirija o no un sacerdote, con la forma «tibi, pater / te, pater» para los asistentes.
- **Preparar el Círculo**: notas para las partes II, IV, VI y VII, preguntas del examen que se omiten y comentarios a cada pregunta. Se guarda solo en el móvil de quien prepara.
- **Mis notas**: quien asiste puede escribir notas en el comentario del Evangelio, el de la Norma o Costumbre, el examen y la lectura, con la fecha del Círculo. En la pestaña «Mis notas» están todas, ordenadas por fecha, con buscador y botón para copiarlas. Se guardan solo en su móvil.
- **Tamaño de letra y fondo** (automático, noche o claro).

## Cambiar las preguntas del examen

En **Preparar → [Gestionar preguntas](https://aguillenpeche.github.io/Circulo/react/#preguntas)** puedes buscar las preguntas por texto o número. Pulsa **Añadir pregunta** o toca una de la lista para modificarla. Puedes cambiar la posición sin perder los comentarios ni las omisiones. **Borrar pregunta** pide una segunda confirmación.

**Guardar en GitHub** actualiza `examen.json` en la rama `main` para todos. Para publicar se necesita un [token específico de GitHub](https://github.com/settings/personal-access-tokens/new?name=Circulo+de+estudios&target_name=Aguillenpeche&expires_in=30&contents=write). Elige **Only select repositories**, únicamente **Circulo**, y el permiso **Contents → Read and write**. Ese permiso abarca el contenido del repositorio. Usa el token solo en el campo de acceso, nunca en el texto de una pregunta.

El editor envía las peticiones directamente a la API de GitHub. Mantiene el token en memoria mientras estás en el editor. Al pulsar **Desconectar** o salir de la sección se descarta. La autorización se puede revocar en GitHub. Si otra persona ha modificado el archivo, la aplicación conserva lo que estabas escribiendo para que puedas revisar la nueva versión antes de guardar. La lista se actualiza en este dispositivo cuando GitHub confirma el cambio. Los demás lo verán al volver a abrir la app con conexión una vez que termine la publicación.

### Edición directa del archivo

[Editar examen.json en GitHub](https://github.com/Aguillenpeche/Circulo/edit/main/examen.json). Las dos versiones de la app leen este mismo archivo público. Los cambios se aplican a todos. Los comentarios, las notas y las omisiones se guardan por separado en cada dispositivo.

- Para **editar** una pregunta, cambia únicamente el valor de `texto` y mantén el `id`.
- Para **añadir** una pregunta, inserta una línea como `{"id": 34, "texto": "¿Qué propósito concreto me he hecho?"}` en la posición que quieras. Usa siempre un número entero positivo que nunca hayas utilizado.
- Para **borrar** una pregunta, quita la línea completa. Conserva una coma entre preguntas y ninguna después de la última. Para vaciar el examen deja `[]`.
- Para **reordenar** el examen, mueve las líneas completas sin renumerar los identificadores. La aplicación calcula la numeración visible y conserva cada comentario y omisión por su `id`.

Guarda los cambios en `main`. Cuando termine la publicación en GitHub Pages, vuelve a abrir la app con conexión. Basta con cambiar el JSON. Si el archivo contiene errores o falta la conexión, se mantiene la última lista válida guardada en el dispositivo. La versión instalable incluye también una copia de partida.

## Actualizaciones

Cuando hay una versión nueva lista, al abrir la app o volver a ella puedes elegir **Actualizar ahora** o **Más tarde**. Si lo dejas para más tarde, seguirás usando la misma versión aunque cierres la app. Se te volverá a preguntar al abrirla. La primera instalación no muestra este aviso. El Evangelio se renueva por separado.

## Instalar en el móvil

- iPhone: abre el enlace en Safari → Compartir → Añadir a pantalla de inicio.
- Android: abre el enlace en Chrome → menú ⋮ → Añadir a pantalla de inicio.

## Texto

El Evangelio se toma de las [lecturas del Misal](https://aguillenpeche.github.io/MisalRomano/lecturas.json) para la fecha del Círculo. Se usa **Misa de cada día** y, si falta el pasaje, **Ciudad Redonda**. Leccionario © Conferencia Episcopal Española.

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

Abre **Aa → Copias de seguridad**. El historial incluye las notas por fecha, los comentarios y las notas de preparación, las preguntas omitidas, la elección de quién dirige y los ajustes de lectura. El texto del Evangelio se descarga por separado.

La copia del día se actualiza con los cambios mientras usas la app. En el dispositivo se conservan 12 días de uso, 12 copias manuales, el cambio anterior y 3 copias previas a restaurar. Antes de cambiar de móvil o borrar la aplicación, pulsa **Descargar copia**. El archivo incluye las notas en texto legible. Guárdalo en privado y usa **Abrir archivo** para recuperarlo. Se pide confirmación antes de sustituir los datos.
