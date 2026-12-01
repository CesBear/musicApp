"use client"

import TabDiagram, { type TabExercise } from "@/components/TabDiagram"
import { useStoredNumber } from "@/lib/storedNumber"

const MIN_BPM = 30, MAX_BPM = 200

/**
 * Tablatura que suena, con su propio control de tempo y la meta de BPM. El tempo de cada
 * ejercicio se recuerda entre visitas: la rutina pide retomar «5 BPM por debajo de tu mejor
 * marca», y sin esto cada vez arrancaba en el tempo sugerido.
 */
export default function TabPractice({ exercise, targetBpm }: { exercise: TabExercise; targetBpm?: number }) {
  const suggested = exercise.bpmHint ?? 70
  const [bpm, setBpm] = useStoredNumber(`mm-tempo-${exercise.id}`, suggested, MIN_BPM, MAX_BPM)
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <TabDiagram exercise={exercise} bpm={bpm} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span className="mc-eyebrow">Tempo</span>
        <button className="mm-step-btn" aria-label="Bajar 5 BPM" onClick={() => setBpm(Math.max(MIN_BPM, bpm - 5))}>−5</button>
        <input type="range" min={MIN_BPM} max={MAX_BPM} value={bpm} onChange={e => setBpm(+e.target.value)} className="mc-slider" style={{ maxWidth: 220 }}
          aria-label={`Tempo de «${exercise.title}»`} aria-valuetext={`${bpm} BPM`} />
        <button className="mm-step-btn" aria-label="Subir 5 BPM" onClick={() => setBpm(Math.min(MAX_BPM, bpm + 5))}>+5</button>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--text-1)", minWidth: 64 }}>{bpm} BPM</span>
        {targetBpm && (
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: bpm >= targetBpm ? "oklch(0.80 0.16 145)" : "var(--text-3)" }}>
            {bpm >= targetBpm ? "✓ tempo de la clase" : `meta: ${targetBpm}`}
          </span>
        )}
        {bpm !== suggested && (
          <button className="mc-btn-ghost" style={{ padding: "3px 9px", fontSize: 11.5 }} onClick={() => setBpm(suggested)}
            title="Tu último tempo en este ejercicio queda guardado; esto vuelve al sugerido">
            sugerido: {suggested}
          </button>
        )}
      </div>
    </div>
  )
}
