# Círculo de estudios

App web para seguir el guion del Círculo de estudios en el móvil, con las ocho partes paso a paso.

[Abrir la app](https://aguillenpeche.github.io/Circulo/react/) · [Versión anterior](https://aguillenpeche.github.io/Circulo/)

## Qué incluye

- **Las ocho partes**, una por pantalla: invocación al Espíritu Santo, comentario del Evangelio, lectura del plan de vida, comentario de una Norma o Costumbre, examen, lectura o plática, charla sobre asuntos de la Obra y Preces.
- **Postura marcada** en cada parte (de rodillas, de pie).
- **Examen** con las 33 preguntas, el Adiutorium, el Confíteor y el acto penitencial.
- **Confíteor** según dirija o no un sacerdote, con la forma «tibi, pater / te, pater» para los asistentes.
- **Preparar el Círculo**: notas para las partes II, IV, VI y VII, preguntas del examen que se omiten y comentarios a cada pregunta. Se guarda solo en el móvil de quien prepara.
- **Mis notas**: quien asiste puede escribir notas en el comentario del Evangelio, el de la Norma o Costumbre, el examen y la lectura, con la fecha del Círculo. En la pestaña «Mis notas» están todas, ordenadas por fecha, con buscador y botón para copiarlas. Se guardan solo en su móvil.
- **Tamaño de letra y fondo** (automático, noche o claro).

## Instalar en el móvil

- iPhone: abre el enlace en Safari → Compartir → Añadir a pantalla de inicio.
- Android: abre el enlace en Chrome → menú ⋮ → Añadir a pantalla de inicio.

## Texto

Texto del guion: Apud Collegii Romani Sanctæ Crucis · Copyright © Prælatura Sanctæ Crucis et Operis Dei, 2019 (pro manuscripto).

App de Antonio Guillén Peche.

## Versión React

La app se instala desde `react/`. El código fuente está en `fuente/` (React + Vite) y la compilación se guarda en `react/`, que GitHub Pages publica tal cual.

```sh
cd fuente
npm ci
npm test        # compila en ../react y pasa las pruebas
```

- `scripts/logotipo.py` genera el logotipo, las pantallas de arranque blancas de cada iPhone y iPad y los iconos blancos.
- Las notas, la preparación y el tamaño de letra usan las mismas claves que la versión anterior, así que se conservan en el mismo navegador.
- La cabecera de la portada usa el mismo logosímbolo que la pantalla de arranque (`fuente/scripts/logotipo.svg`).
