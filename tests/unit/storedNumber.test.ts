import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { readStoredNumber } from "@/lib/storedNumber"
import { WORKOUT_PLAN } from "@/data/workout"
import { TAPPING_1 } from "@/data/classes/tapping1"

describe("tempo guardado de cada ejercicio", () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it("sin nada guardado usa el tempo sugerido", () => {
    expect(readStoredNumber("mm-tempo-arana", 60, 30, 200)).toBe(60)
  })
  it("devuelve lo guardado, acotado al rango del control", () => {
    store.set("mm-tempo-arana", "85")
    expect(readStoredNumber("mm-tempo-arana", 60, 30, 200)).toBe(85)
    store.set("mm-tempo-arana", "999")
    expect(readStoredNumber("mm-tempo-arana", 60, 30, 200)).toBe(200)
    store.set("mm-tempo-arana", "3")
    expect(readStoredNumber("mm-tempo-arana", 60, 30, 200)).toBe(30)
  })
  it("basura guardada no rompe nada: vuelve al sugerido", () => {
    for (const junk of ["", "  ", "rápido", "NaN", "Infinity", "{}"]) {
      store.set("mm-tempo-arana", junk)
      expect(readStoredNumber("mm-tempo-arana", 60, 30, 200), JSON.stringify(junk)).toBe(60)
    }
  })
  it("sin localStorage (servidor, modo privado) usa el sugerido", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("denegado") } })
    expect(readStoredNumber("mm-tempo-arana", 60, 30, 200)).toBe(60)
  })
  it("ningún ejercicio comparte id con otro distinto (el tempo se guarda por id)", () => {
    const byId = new Map<string, unknown>()
    const all = [
      ...WORKOUT_PLAN.flatMap(p => p.session.blocks.flatMap(b => b.exercise ? [b.exercise] : [])),
      ...TAPPING_1.map(x => x.exercise),
    ]
    for (const e of all) {
      if (byId.has(e.id)) expect(byId.get(e.id), `id repetido: ${e.id}`).toBe(e)
      byId.set(e.id, e)
    }
    expect(byId.size).toBeGreaterThan(40)
  })
})
