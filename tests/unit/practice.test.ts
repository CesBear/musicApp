import { describe, expect, it } from "vitest"
import { practiceLabel, isWorkoutSession, WORKOUT_TAG_PREFIX } from "@/lib/practice"
import { WORKOUT_PLAN, TAG_PREFIX } from "@/data/workout"

describe("cómo se muestra una sesión en el historial de Mi Progreso", () => {
  // El bug: el historial pintaba `what` tal cual, y las horas de Entrenamiento salían como
  // "Vai30h:ejercicios:c0" en vez de "30 Horas · Hora 1 · Técnica: Un dedo por traste".
  it("una hora de Entrenamiento muestra su nombre, nunca la etiqueta interna", () => {
    for (const p of WORKOUT_PLAN) {
      // Lo mismo que guarda Entrenamiento al marcar la hora
      const saved = { what: p.tag, notes: `30 Horas · Hora ${p.hour} · ${p.cat.title}: ${p.session.title}` }
      const { title, detail } = practiceLabel(saved)
      expect(title).toBe(saved.notes)
      expect(title).not.toContain(WORKOUT_TAG_PREFIX)
      expect(detail).toBeNull()
      expect(isWorkoutSession(saved)).toBe(true)
    }
  })
  it("también con la etiqueta de la versión anterior y sin notas", () => {
    expect(practiceLabel({ what: WORKOUT_PLAN[0].legacyTag, notes: null }).title).toBe("30 Horas · sesión de entrenamiento")
    expect(practiceLabel({ what: "Vai30h:tecnica:c1", notes: "  " }).title).not.toContain("Vai30h")
  })
  it("una sesión registrada a mano muestra qué se practicó y sus notas", () => {
    expect(practiceLabel({ what: "Pentatónica menor, posición 1", notes: "El meñique llega tarde" }))
      .toEqual({ title: "Pentatónica menor, posición 1", detail: "El meñique llega tarde" })
    expect(practiceLabel({ what: null, notes: "solo notas" })).toEqual({ title: null, detail: "solo notas" })
    expect(practiceLabel({ what: "", notes: null })).toEqual({ title: null, detail: null })
    expect(isWorkoutSession({ what: "Vai en vivo", notes: null })).toBe(false)
  })
  it("Entrenamiento y Mi Progreso usan el mismo prefijo", () => {
    expect(TAG_PREFIX).toBe(WORKOUT_TAG_PREFIX)
    for (const p of WORKOUT_PLAN) expect(p.tag.startsWith(WORKOUT_TAG_PREFIX)).toBe(true)
  })
})
