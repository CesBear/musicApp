# MaestroMusic

Estudio personal de guitarra eléctrica: teoría sobre el mástil, práctica guiada con audio y un
registro de lo que se practica. Next.js (App Router) + React, datos en Upstash Redis, desplegado en Vercel.

## Qué hay en la app

| Sección | Ruta | Para qué |
| --- | --- | --- |
| Escalas | `/escalas` | 16 escalas en las 12 tonalidades, deletreadas, con sus posiciones reales (boxes, 3 notas por cuerda) |
| Tríadas | `/triadas` | Tríadas cerradas por grupo de cuerdas y sus inversiones; tabla enlazada al mástil |
| Círculo de Quintas | `/circulo-quintas` | Armaduras, relativas, acordes diatónicos por función y cadencia principal |
| Chord Builder | `/chord-builder` | Voicings CAGED de 10 tipos de acorde con digitación y audio |
| Progresiones | `/progresiones` | Paleta de la tonalidad (diatónicos, prestados, dominantes secundarias), banda de acompañamiento y retos de improvisación con el mapa del mástil |
| Rasgueos | `/rasgueos` | Patrones por género con entrenador, metrónomo y banda; guía de géneros y teoría del ritmo |
| Solfeo | `/solfeo` | Lecciones de lectura y práctica en clave de sol, de fa y sobre el mástil |
| Entrenamiento | `/entrenamiento` | «30 Horas»: 30 sesiones guiadas en 3 niveles, por bloques con temporizador, tablatura y entrenador de oído |
| Lector GP | `/lector` | Visor de archivos Guitar Pro (alphaTab) |
| Material | `/material` | Hojas de las clases por tema y notas de cada lección |
| Mi Progreso | `/progreso` | Sesiones de práctica, racha y calendario |

Las páginas de estudio aceptan enlaces que las abren ya configuradas (`/escalas?root=9&scale=pentatonica-menor&pos=1`);
los construye y los lee `lib/deepLinks.ts`, y Entrenamiento los usa para llevar a lo que pide cada bloque.

## Desarrollo

```bash
npm install
npm run dev          # http://localhost:3000
```

Variables en `.env.local`: `AUTH_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` y,
para la cuenta principal, `ALLOWED_EMAIL` / `ALLOWED_PASSWORD`. Las demás cuentas se crean en
`/register` con un código de `npm run invite`.

## Pruebas y despliegue

```bash
npm test             # teoría, armonía, ritmo, API y audio renderizado offline (vitest)
npm run test:e2e     # navegador (Playwright) contra el build; necesita .env.local
npm run lint
npm run ship         # pruebas + build + e2e + commit + push a master + deploy a producción
```

`scripts/ship.sh` no despliega si algo falla.

## Dónde está cada cosa

- `data/` — teoría y contenido: escalas, acordes, círculo, ritmos, solfeo, plan de entrenamiento.
- `lib/` — armonía (`harmony.ts`), motor de audio (`audio.ts`, `sampler.ts`, `amp.ts`, `band.ts`), fechas y
  racha (`dates.ts`), acceso a datos (`records.ts`, `storage.ts`), login (`credentials.ts`, `users.ts`, `invites.ts`).
- `components/` — mástil, diagramas de acorde, pentagrama, tablatura, metrónomo, círculo.
- `public/alphatab/` — copia de `@coderline/alphatab/dist` (motor del Lector GP); `public/samples/` — muestras de guitarra;
  `public/clases/` — material de las clases.

Las reglas para tocar la teoría (notas deletreadas, grados desde el intervalo, acordes tocables, un test por
corrección) están en `AGENTS.md`.
