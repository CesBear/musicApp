// Cómo se muestra una sesión de práctica guardada. Las horas del plan «30 Horas» se guardan con
// una etiqueta interna en `what` ("Vai30h:ejercicios:c0"), que es la que usa Entrenamiento para
// saber qué horas están hechas, y con su nombre legible en `notes`
// ("30 Horas · Hora 1 · Técnica: Un dedo por traste"). La etiqueta no es para leerla.

/** Prefijo de la etiqueta con la que Entrenamiento marca una hora hecha. */
export const WORKOUT_TAG_PREFIX = "Vai30h:"

type Labeled = { what: string | null; notes: string | null }

export const isWorkoutSession = (s: Labeled) => !!s.what?.startsWith(WORKOUT_TAG_PREFIX)

/** Título y detalle de una sesión para el historial: nunca la etiqueta interna. */
export function practiceLabel(s: Labeled): { title: string | null; detail: string | null } {
  if (isWorkoutSession(s)) return { title: s.notes?.trim() || "30 Horas · sesión de entrenamiento", detail: null }
  return { title: s.what?.trim() || null, detail: s.notes?.trim() || null }
}
