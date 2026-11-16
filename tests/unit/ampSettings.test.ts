import { describe, it, expect, vi } from "vitest"

// Lo guardado en localStorage puede venir de otra versión de la app, de una extensión o
// estar corrupto. Un preset desconocido rompía AmpPanel (AMP_PRESETS[s.preset].label) y
// con él toda la barra lateral.
async function loadWith(raw: string | null) {
  const store: Record<string, string> = raw === null ? {} : { "mm-amp": raw }
  ;(globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v },
  }
  vi.resetModules()
  return import("@/lib/ampSettings")
}

const NUMERIC = ["drive", "bass", "mid", "treble", "chorus", "delay", "delayTime", "reverb"] as const

describe("ajustes del amplificador guardados", () => {
  it("un preset desconocido vuelve al predeterminado y el panel puede mostrarlo", async () => {
    const m = await loadWith(JSON.stringify({ preset: "metal", drive: 0.9 }))
    const s = m.getAmpSettings()
    expect(Object.keys(m.AMP_PRESETS)).toContain(s.preset)
    expect(m.AMP_PRESETS[s.preset].label).toBeTruthy()
    expect(s.drive).toBe(0.9) // las perillas válidas se conservan
  })

  it("números fuera de rango, no finitos o de otro tipo se corrigen", async () => {
    const m = await loadWith('{"preset":"lead","amp":"yes","drive":"9","bass":99,"mid":null,"treble":-1e9,"chorus":-3,"delay":1e999,"delayTime":50,"reverb":0.4}')
    const s = m.getAmpSettings()
    const lead = m.AMP_PRESETS.lead.settings
    expect(s.preset).toBe("lead")
    expect(s.amp).toBe(true)
    expect(s.drive).toBe(lead.drive)    // texto → valor del preset
    expect(s.bass).toBe(12)             // recortado al rango
    expect(s.mid).toBe(lead.mid)        // null → valor del preset
    expect(s.treble).toBe(-12)
    expect(s.chorus).toBe(0)
    expect(s.delay).toBe(lead.delay)    // Infinity → valor del preset
    expect(s.delayTime).toBeLessThanOrEqual(2)
    expect(s.reverb).toBe(0.4)
    for (const k of NUMERIC) expect(Number.isFinite(s[k]), k).toBe(true)
  })

  it("JSON roto o de otra forma → preset predeterminado", async () => {
    for (const raw of ["{no es json", "null", "42", "[]", '"lead"', ""]) {
      const m = await loadWith(raw)
      const s = m.getAmpSettings()
      expect(s, raw).toEqual(m.AMP_PRESETS.limpio.settings)
    }
  })

  it("claves desconocidas no marcan el preset como editado", async () => {
    const m = await loadWith(JSON.stringify({ foo: 1, ...{ preset: "crunch" } }))
    const s = m.getAmpSettings()
    expect(JSON.stringify(s)).toBe(JSON.stringify(m.AMP_PRESETS.crunch.settings))
  })

  it("un ajuste propio válido se conserva", async () => {
    const m = await loadWith(JSON.stringify({ ...{ preset: "crunch" }, drive: 0.7, bass: -3 }))
    const s = m.getAmpSettings()
    expect(s).toEqual({ ...m.AMP_PRESETS.crunch.settings, drive: 0.7, bass: -3 })
  })
})

describe("descripción de los presets", () => {
  it("Directo no promete «sin efectos» a secas: el chug con palm mute conserva su distorsión", async () => {
    const m = await loadWith(null)
    expect(m.AMP_PRESETS.directo.desc).toMatch(/palm mute/i)
  })
})
