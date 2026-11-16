import { describe, it, expect } from "vitest"
import { boot, render, stats, SR } from "../helpers/offlineAudio"

const C = [-1, 3, 2, 0, 1, 0]
const E = [0, 2, 2, 1, 0, 0] // 6ª cuerda al aire: la primera nota cae justo en 0.02 s
const PRESETS = ["directo", "limpio", "crunch", "lead"]
const MAXED = { preset: "lead", amp: true, drive: 1, bass: 12, mid: 12, treble: 12, chorus: 1, delay: 1, delayTime: 0.38, reverb: 1 }

function rms(x: Float32Array, from: number, to: number) {
  let s = 0
  const i0 = Math.round(from * SR), i1 = Math.round(to * SR)
  for (let i = i0; i < i1; i++) s += x[i] * x[i]
  return Math.sqrt(s / (i1 - i0))
}

describe("amplificador: cambios en vivo", () => {
  // node-web-audio-api aplica la spec: reasignar WaveShaper.curve lanza InvalidStateError.
  // Si un navegador también lo aplicara, apply() abortaría ahí y el resto del amp no cambiaría.
  it("cambiar presets y perillas varias veces no lanza y deja el amp igual que si arrancara en ese preset", async () => {
    const switched = await render(1.6, "limpio", e => {
      for (const id of ["crunch", "lead", "directo", "limpio", "crunch", "lead"]) e.amp.selectAmpPreset(id as never)
      for (const d of [0.2, 1, 0.5, 0.8]) e.amp.setAmpSettings({ drive: d }) // termina en el 0.8 de Lead
      e.audio.scheduleChord(C, 0.5)
    }, { samples: false })
    const direct = await render(1.6, "lead", e => e.audio.scheduleChord(C, 0.5), { samples: false })
    const s = stats(direct, 0.5, 1.6)
    expect(s.peak).toBeGreaterThan(0.05)
    let maxDiff = 0
    for (let i = Math.round(0.5 * SR); i < direct.L.length; i++) maxDiff = Math.max(maxDiff, Math.abs(switched.L[i] - direct.L[i]), Math.abs(switched.R[i] - direct.R[i]))
    expect(maxDiff / s.peak, "diferencia con arrancar directamente en Lead").toBeLessThan(1e-3)
  })
})

describe("amplificador: primer sonido de la sesión", () => {
  // Los parámetros arrancan en su valor por defecto (1) y antes se deslizaban al preset con
  // constante de 20–50 ms: el primer acorde salía hasta un 20 % más fuerte (y con un «eco» a 0 ms).
  // Limpio va sin chorus: el LFO arranca con el contexto y 1 s después está en otra fase,
  // así que los dos acordes no serían comparables (el chorus de arranque lo cubren los demás,
  // que lo tienen en 0 y antes arrancaban con la mezcla húmeda en 1).
  for (const preset of PRESETS) {
    const amp = preset === "limpio" ? { preset, chorus: 0 } : preset
    it(`${preset}: el primer acorde suena igual que uno con el amp ya asentado`, async () => {
      const first = await render(2.4, amp, e => e.audio.playChord(E), { samples: false }) // crea el contexto: acorde a 0.02 s
      const later = await render(2.4, amp, e => e.audio.scheduleChord(E, 1.02), { samples: false })
      for (const [a, b] of [[0.02, 0.06], [0.02, 0.12], [0.02, 0.3]]) {
        const r = rms(first.L, a, b) / rms(later.L, a + 1, b + 1)
        expect(Math.abs(r - 1), `${preset} ${a}–${b} s: RMS primero/asentado = ${r.toFixed(3)}`).toBeLessThan(0.02)
      }
    })
  }
})

describe("amplificador: cambio de preset", () => {
  // Lo que hace el botón de preset de AmpPanel: selectAmpPreset + acorde de prueba, con la
  // sesión ya andando. Ganancia de entrada y compensación tienen que moverse juntas: si una
  // llega antes que la otra, el acorde sale hasta 2× más fuerte durante decenas de ms.
  async function chordAfterSwitch(start: string, to: string | null) {
    const { ctx, e, resumeRendering } = await boot(1.6, { stored: JSON.stringify({ preset: start }), samples: false })
    e.audio.getAudioTime()
    void ctx.suspend(1).then(() => {
      if (to) e.amp.selectAmpPreset(to as never)
      e.audio.playChord(E)
      void resumeRendering()
    })
    return (await ctx.startRendering()).getChannelData(0)
  }
  for (const [from, to] of [["limpio", "lead"], ["lead", "limpio"], ["limpio", "crunch"], ["crunch", "limpio"], ["directo", "lead"]]) {
    it(`${from} → ${to}: el acorde de prueba no sale con un golpe de volumen`, async () => {
      const switched = await chordAfterSwitch(from, to), steady = await chordAfterSwitch(to, null)
      for (const [a, b] of [[1.02, 1.06], [1.02, 1.12], [1.3, 1.6]]) {
        const r = rms(switched, a, b) / rms(steady, a, b)
        expect(r, `${from}→${to} ${a}–${b} s: RMS tras el cambio / preset asentado = ${r.toFixed(2)}`).toBeLessThan(1.15)
        expect(r, `${from}→${to} ${a}–${b} s: RMS tras el cambio / preset asentado = ${r.toFixed(2)}`).toBeGreaterThan(0.85)
      }
    })
  }
})

describe("amplificador: gabinete", () => {
  // En Web Audio la Q de lowpass/highpass está en dB: Q = 0.7 no es Butterworth sino una
  // resonancia de +1.7 dB. El gabinete usa filtros de pico propios para el cuerpo (110 Hz)
  // y la presencia (2.3 kHz); el HPF y los LPF solo deben recortar.
  it("los filtros de corte del gabinete no resuenan", async () => {
    const { ctx, e } = await boot(0.1, { samples: false })
    const made: BiquadFilterNode[] = []
    const create = ctx.createBiquadFilter.bind(ctx)
    ctx.createBiquadFilter = () => { const f = create(); made.push(f as unknown as BiquadFilterNode); return f }
    e.audio.getAudioTime() // construye el amplificador
    const cab = made.filter(f => (f.type === "highpass" && f.frequency.value === 85) || (f.type === "lowpass" && [5600, 7800].includes(f.frequency.value)))
    expect(cab.length).toBe(3)
    const n = 2000
    const freqs = new Float32Array(n).map((_, i) => 20 * Math.pow(1000, i / (n - 1))) // 20 Hz – 20 kHz
    for (const f of cab) {
      const mag = new Float32Array(n), ph = new Float32Array(n)
      f.getFrequencyResponse(freqs, mag, ph)
      const maxDb = 20 * Math.log10(Math.max(...mag))
      expect(maxDb, `${f.type} ${f.frequency.value} Hz (Q ${f.Q.value})`).toBeLessThan(0.25)
    }
  })
})

describe("amplificador: calibración", () => {
  it("rasgueo con samples: RMS ≈0.018–0.025 y pico ≤ 0.38 en cada preset", async () => {
    for (const p of PRESETS) {
      const s = stats(await render(4, p, e => e.audio.scheduleChord(C, 0.3, undefined, 3)), 0.3, 3.8)
      expect(s.rms, `${p} RMS`).toBeGreaterThan(0.016)
      expect(s.rms, `${p} RMS`).toBeLessThan(0.027)
      expect(s.peak, `${p} pico`).toBeLessThanOrEqual(0.38)
    }
  })

  it("con todas las perillas al máximo nada satura", async () => {
    const play: Record<string, (e: Parameters<Parameters<typeof render>[2]>[0]) => void> = {
      rasgueo: e => e.audio.scheduleChord(C, 0.3, undefined, 3),
      chug: e => { for (let i = 0; i < 16; i++) e.audio.playChugChord(0.3 + i * 0.15, 1, i % 4 === 0, 0.24, 40) },
      melodía: e => [64, 67, 69, 71, 74, 76, 79, 81].forEach((m, i) => e.audio.playGuitarString(m, 0.3 + i * 0.25, 0.11, 0.6)),
    }
    for (const [name, fn] of Object.entries(play)) {
      const s = stats(await render(4.5, MAXED, fn), 0.3, 4.3)
      expect(s.clip, `${name}: muestras ≥ 0.99`).toBe(0)
      expect(s.peak, `${name} pico`).toBeLessThan(0.6)
    }
  })
})
