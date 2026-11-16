import { describe, it, expect } from "vitest"
import { render, stats } from "../helpers/offlineAudio"

// stopAllGuitarNotes() es el «stop» de Progresiones/Rasgueos: tiene que callar también lo que
// ya estaba agendado en el reloj de audio, incluidos el chuck («x») y el chug con distorsión.
describe("stopAllGuitarNotes", () => {
  const cases: [string, string, (e: Parameters<Parameters<typeof render>[2]>[0]) => void][] = [
    ["chuck (rasgueo muteado)", "directo", e => e.audio.playMutedStrum(0.1)],
    ["chug (power chord con palm mute)", "lead", e => e.audio.playChugChord(0.1, 1, true)],
  ]
  for (const samples of [true, false]) {
    for (const [name, preset, play] of cases) {
      it(`corta un ${name} agendado 0.1 s después (${samples ? "samples" : "síntesis"})`, async () => {
        const ref = stats(await render(1.2, preset, play, { samples }), 0.1, 1.2)
        expect(ref.peak, "sin stop debe sonar (si no, la prueba no mide nada)").toBeGreaterThan(0.05)
        const cut = stats(await render(1.2, preset, e => { play(e); e.audio.stopAllGuitarNotes() }, { samples }), 0.1, 1.2)
        expect(cut.peak, `pico tras stopAllGuitarNotes(): ${cut.peak.toFixed(4)} (sin stop ${ref.peak.toFixed(3)})`).toBeLessThan(0.002)
      })
    }
  }
})
