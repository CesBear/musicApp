import { describe, it, expect, vi } from "vitest"
import { boot } from "../helpers/offlineAudio"

// Los 5 chucks más suaves + 2 notas agudas: fallan 6 o 7 de las ~120 descargas de la precarga.
const FAILING = ["muted5_rr1", "muted5_rr2", "muted5_rr3", "muted5_rr4", "muted5_rr5", "a5_mf_rr1", "a5_mf_rr2"]

function peakOf(b: AudioBuffer) {
  const d = b.getChannelData(0)
  let p = 0
  for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]))
  return p
}

describe("sampler: fallos de red", () => {
  for (const nFail of [6, 7]) {
    it(`con ${nFail} descargas fallidas los samples que sí cargaron siguen sonando`, async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
      const { ctx, e, settle } = await boot(1, { failFetch: u => FAILING.slice(0, nFail).some(f => u.includes(f)) })
      e.audio.getAudioTime() // crea el contexto → precarga
      await settle()
      expect(e.sampler.getGuitarSample(ctx, 57, 0.07), "a3 mf (cargado) debe estar disponible").not.toBeNull()
      expect(e.sampler.getGuitarSample(ctx, 40, 0.11), "e2 f (cargado) debe estar disponible").not.toBeNull()
      expect(e.sampler.getMutedSample(ctx), "los chucks cargados deben estar disponibles").not.toBeNull()
      // Avisa una sola vez, no una por descarga fallida
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })
  }

  it("si no carga ningún sample, deja de pedirlos y cae a la síntesis", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const { ctx, e, fetched, settle } = await boot(1, { samples: false })
    e.audio.getAudioTime()
    await settle()
    const n = fetched.length
    expect(e.sampler.getGuitarSample(ctx, 57, 0.07)).toBeNull()
    expect(e.sampler.getMutedSample(ctx)).toBeNull()
    expect(fetched.length, "no reintenta descargas cuando no hay red").toBe(n)
    warn.mockRestore()
  })
})

describe("sampler: capas de dinámica", () => {
  it("las velocidades suaves que usa Rasgueos (4ª cuerda del arriba, golpes fantasma) suenan sampleadas sin descargas nuevas", async () => {
    const { ctx, e, fetched, settle } = await boot(1)
    e.audio.getAudioTime()
    await settle()
    const n0 = fetched.length
    // playUp: 4ª cuerda 0.060 − 3·0.005 = 0.045 · golpe fantasma ×0.42 sobre 0.09 y 0.06
    for (const gp of [0.045, 0.0378, 0.0252]) {
      const hit = e.sampler.getGuitarSample(ctx, 55, gp)
      expect(hit, `G3 a ${gp}`).not.toBeNull()
      // La capa usada se escala para que el pico de salida siga ≈ gainPeak (como la síntesis)
      const outPeak = peakOf(hit!.buffer) * hit!.gain
      expect(outPeak / gp, `pico de salida ${outPeak.toFixed(4)} para gainPeak ${gp}`).toBeGreaterThan(0.6)
      expect(outPeak / gp, `pico de salida ${outPeak.toFixed(4)} para gainPeak ${gp}`).toBeLessThan(1.6)
    }
    expect(fetched.length - n0, "descargas nuevas").toBe(0)
  })
})
