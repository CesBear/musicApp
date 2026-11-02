<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Teoría musical — reglas para cualquier cambio

Esta app enseña teoría: un dato equivocado es un bug aunque compile. Antes de tocar escalas, acordes, tríadas, progresiones o sus textos:

- **Notas deletreadas, nunca de una tabla cromática.** Cada grado lleva su letra (Do menor = C D Eb F G Ab Bb). Usá `spellScaleOn`, `spellNote`, `bestRootName` (`data/scales.ts`) o `keyScaleNotes` (`data/circle.ts`); `NOTE_NAMES` solo sirve para selectores cromáticos. Pasale `noteNames` y `degrees` al `Fretboard`.
- **Grados desde el intervalo, no desde la posición en un array.** Cada escala trae su fórmula en `degrees` ("#4" en la Lidia, "b5" en la Locria); colores y etiquetas salen de ahí.
- **Acordes completos y tocables.** La 3ª y la 7ª no se omiten (solo la 5ª). Una digitación tiene que poder tocarse: lo comprueba `fingeringProblems` (`tests/helpers/music.ts`).
- **Convenciones de guitarra:** cuerda 1 = e aguda; posiciones de escala = sistemas reales (boxes, 3 notas por cuerda).
- **Cada corrección de teoría deja un test** en `tests/unit/theory.test.ts` (o `harmony.test.ts`) que falle con el bug. No relajes un test para que pase. Corré `npm test`; `scripts/ship.sh` no despliega si falla.
- Para una revisión completa: `/review-music`.
