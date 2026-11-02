"use client"

import { useState, useMemo } from "react"
import FretboardNeck from "@/components/FretboardNeck"
import { ROOT_NAMES, DEGREE_COLORS, bestRootName, spellNote } from "@/data/scales"
import { TRIAD_QUALITIES as QUALITIES, TRIAD_STRING_SETS, findTriadShapes, type TriadQuality as Quality, type TriadShape } from "@/data/chords"

const STRING_LABELS = ["E", "A", "D", "G", "B", "e"]

// De aguda a grave, como se leen en la guitarra
const STRING_SETS = [...TRIAD_STRING_SETS].map(ss => ({
  name: ss.name,
  label: [...ss.strings].reverse().map(s => STRING_LABELS[s]).join(" · "),
  strings: [...ss.strings].reverse() as [number, number, number],
}))

const INV_COLORS = [
  DEGREE_COLORS[0],  // root position   → amber
  DEGREE_COLORS[1],  // 1st inversion   → sky
  DEGREE_COLORS[2],  // 2nd inversion   → emerald
]
const INV_LABELS = ["R", "1ª", "2ª"]
const INV_NAMES  = ["Posición de raíz", "1ª inversión (3ra en el bajo)", "2ª inversión (5ta en el bajo)"]

// ─── Triad Neck SVG ──────────────────────────────────────────────────────────

const R = 12.5

function TriadNeck({ shapes, strings, names }: {
  shapes: TriadShape[]
  strings: [number, number, number]
  names: [string, string, string]   // fundamental, 3ª, 5ª ya deletreadas
}) {
  return (
    <FretboardNeck numFrets={22} activeStrings={new Set(strings)}>
      {({ sy, noteX, noteShadow }) => shapes.map(shape => {
        const color = INV_COLORS[shape.inversion]
        const sorted = [...shape.strings].sort((a, b) => a - b) as [number, number, number]

        const xs = sorted.map((_, i) => noteX(shape.frets[i]))
        const ys = sorted.map(s => sy(s))

        // Conector vertical punteado entre las tres notas de la forma
        const minY  = Math.min(...ys)
        const maxY  = Math.max(...ys)
        const lineX = (Math.min(...xs) + Math.max(...xs)) / 2

        return (
          <g key={shape.id}>
            <line x1={lineX} y1={minY} x2={lineX} y2={maxY}
              stroke={color} strokeWidth={1.5} opacity={0.5} strokeDasharray="3 2" />

            {sorted.map((s, i) => {
              const x = xs[i]
              const y = ys[i]
              const isRoot = shape.tones[i] === 0
              const name   = names[shape.tones[i]]
              return (
                <g key={s}>
                  {isRoot && (
                    <circle cx={x} cy={y} r={R + 3} fill="none"
                      stroke={color} strokeWidth={1.4} opacity={0.75} />
                  )}
                  <circle cx={x} cy={y} r={R} fill={color} filter={`url(#${noteShadow})`} />
                  <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle"
                    fontSize={name.length > 2 ? 8 : name.length > 1 ? 9 : 10.5}
                    fontWeight="700" fill="#0a0806"
                    style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", userSelect: "none" }}>
                    {name}
                  </text>
                </g>
              )
            })}

            {/* Badge de inversión sobre la nota superior */}
            <text x={xs[sorted.length - 1]} y={minY - R - 6}
              textAnchor="middle" fontSize={10} fontWeight="700" fill={color}
              style={{ fontFamily: "var(--font-mono)", pointerEvents: "none" }}>
              {INV_LABELS[shape.inversion]}
            </text>
          </g>
        )
      })}
    </FretboardNeck>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function TriadasPage() {
  const [rootIdx,    setRootIdx]    = useState(9)         // A
  const [quality,    setQuality]    = useState<Quality>("major")
  const [setIdx,     setSetIdx]     = useState(0)

  const qDef      = QUALITIES.find(q => q.value === quality)!
  const stringSet = STRING_SETS[setIdx]
  const shapes    = useMemo(
    () => findTriadShapes(rootIdx, qDef.intervals, stringSet.strings),
    [rootIdx, qDef, stringSet]
  )

  // Nombre con menos alteraciones (Ab menor → G#m) y cada nota con la letra de su grado (C° = C Eb Gb)
  const rootNote = bestRootName(rootIdx, qDef.degrees)
  const names    = qDef.degrees.map(d => spellNote(rootNote, d)) as [string, string, string]

  return (
    <div className="flex flex-col gap-8">

      {/* Hero */}
      <div className="mc-hero">
        <div>
          <div className="mc-eyebrow">Estudio · Tríadas</div>
          <h1 className="mc-h1">
            <span style={{ color: DEGREE_COLORS[0] }}>{rootNote}</span>
            <span style={{ color: "rgba(255,255,255,0.85)", fontStyle: "italic" }}>
              {qDef.symbol ? " " + qDef.label.toLowerCase() : " mayor"}
            </span>
          </h1>
          <p className="mc-lede">
            Todas las posiciones e inversiones de la tríada en el mástil.
          </p>
          <div className="mc-meta-row">
            <span className="mc-mono-tag" style={{ textTransform: "none" }}>{names.join(" · ")}</span>
            <span className="mc-meta-sep">·</span>
            <span className="mc-meta-text">{qDef.intervals.join(" · ")} semitonos</span>
            <span className="mc-meta-sep">·</span>
            <span className="mc-meta-text">{shapes.length} posiciones en {stringSet.name}</span>
          </div>
        </div>
      </div>

      {/* Root selector */}
      <div className="mc-section">
        <div className="mc-section-head">
          <span className="mc-eyebrow">Nota raíz</span>
          {rootNote !== ROOT_NAMES[rootIdx] && (
            <span className="mc-section-hint" style={{ textTransform: "none" }}>Se escribe {rootNote}{qDef.symbol}, enarmónico de {ROOT_NAMES[rootIdx]}{qDef.symbol}: menos alteraciones</span>
          )}
        </div>
        <div className="mc-note-row">
          {ROOT_NAMES.map((n, i) => (
            <button key={n} onClick={() => setRootIdx(i)}
              className={`mc-note-pill ${rootIdx === i ? "active" : ""}`}>
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Quality selector */}
      <div className="mc-section">
        <div className="mc-section-head">
          <span className="mc-eyebrow">Tipo de tríada</span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {QUALITIES.map(q => (
            <button key={q.value} onClick={() => setQuality(q.value)}
              className={`mc-chord-type ${quality === q.value ? "active" : ""}`}
              style={{ minWidth: 130 }}>
              <span className="mc-chord-type-label">{q.label}</span>
              <span className="mc-chord-type-formula">
                {q.degrees.join(" · ")}
              </span>
            </button>
          ))}
        </div>

        {/* Symmetry notes */}
        {quality === "aug" && (
          <div className="mc-info-card mc-info-card-quiet" style={{ marginTop: 12 }}>
            <p className="mc-info-label">Tríada simétrica</p>
            <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.673)", lineHeight: 1.6, marginTop: 6 }}>
              La tríada aumentada son <strong style={{ color: "rgba(255,255,255,0.86)" }}>dos terceras mayores apiladas</strong> (4+4 semitonos), y de la 5ª aumentada
              a la octava hay otra 3ª mayor: divide la octava en tres partes iguales. Por eso <strong style={{ color: "rgba(255,255,255,0.86)" }}>C+, E+ y Ab+</strong> suenan
              las mismas notas (escritas distinto: C E G#, E G# B#, Ab C E) y, en cada grupo de cuerdas, sus inversiones tienen la misma forma: solo cambia el traste.
            </p>
          </div>
        )}
        {quality === "dim" && (
          <div className="mc-info-card mc-info-card-quiet" style={{ marginTop: 12 }}>
            <p className="mc-info-label">Dos terceras menores</p>
            <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.673)", lineHeight: 1.6, marginTop: 6 }}>
              La tríada disminuida son <strong style={{ color: "rgba(255,255,255,0.86)" }}>dos terceras menores apiladas</strong> (3+3 semitonos): 1 · b3 · b5.
              No es simétrica: de la b5 a la octava hay 6 semitonos, así que <strong style={{ color: "rgba(255,255,255,0.86)" }}>C° = C Eb Gb</strong> y Eb° = Eb Gb Bbb son acordes distintos.
              Si le sumas otra 3ª menor obtienes el <strong style={{ color: "rgba(255,255,255,0.86)" }}>acorde de 7ª disminuida</strong> (C°7 = C Eb Gb Bbb): ese sí divide la octava
              en cuatro partes iguales y se repite cada 3 trastes.
            </p>
          </div>
        )}
      </div>

      {/* String set selector */}
      <div className="mc-section">
        <div className="mc-section-head">
          <span className="mc-eyebrow">Grupo de cuerdas</span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {STRING_SETS.map((ss, i) => (
            <button key={ss.label} onClick={() => setSetIdx(i)}
              className={`mc-pos-chip ${setIdx === i ? "active" : ""}`}
              style={{ fontSize: 13, padding: "8px 16px" }}>
              {ss.label}
              <span className="mc-pos-range">{ss.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Fretboard */}
      <div className="mc-section">
        <div className="mc-section-head">
          <span className="mc-eyebrow">Posiciones en el mástil — {stringSet.label}</span>
          <span className="mc-section-hint">{shapes.length} formas</span>
        </div>

        <TriadNeck shapes={shapes} strings={stringSet.strings} names={names} />

        {/* Inversion legend */}
        <div style={{ display: "flex", gap: 20, marginTop: 16, flexWrap: "wrap" }}>
          {[0, 1, 2].map(inv => (
            <div key={inv} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{
                width: 28, height: 28, borderRadius: 14,
                background: INV_COLORS[inv],
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 700, color: "#0a0806",
                fontFamily: "var(--font-mono)",
              }}>
                {INV_LABELS[inv]}
              </div>
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.64)" }}>
                {INV_NAMES[inv]}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* All positions table */}
      <div className="mc-section">
        <div className="mc-section-head">
          <span className="mc-eyebrow">Tabla de posiciones</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="mc-table">
            <thead>
              <tr>
                <th>Inversión</th>
                {[...stringSet.strings].sort((a, b) => b - a).map(str => (
                  <th key={str} style={{ textTransform: "none" }}>{STRING_LABELS[str]} ({6 - str}ª)</th>
                ))}
                <th>Notas</th>
                <th>Posición</th>
              </tr>
            </thead>
            <tbody>
              {shapes.map(s => {
                const sorted = [...s.strings].sort((a, b) => a - b) as [number,number,number]
                const fromHighest = [...sorted].reverse()
                const fretForStr = (str: number) => s.frets[sorted.indexOf(str)]
                const fret = (str: number) => {
                  const f = fretForStr(str)
                  return f === 0 ? "○" : String(f)
                }
                return (
                  <tr key={s.id}>
                    <td>
                      <span style={{ color: INV_COLORS[s.inversion], fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                        {INV_LABELS[s.inversion]}
                      </span>
                      <span style={{ color: "rgba(255,255,255,0.56)", fontSize: 11, marginLeft: 8 }}>
                        {["Raíz","3ra","5ta"][s.inversion]} en bajo
                      </span>
                    </td>
                    {fromHighest.map(str => (
                      <td key={str}>
                        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: "rgba(255,255,255,0.85)" }}>
                          {fret(str)}
                        </span>
                        <span style={{ color: "rgba(255,255,255,0.505)", fontSize: 11, marginLeft: 6 }}>
                          {names[s.tones[sorted.indexOf(str)]]}
                        </span>
                      </td>
                    ))}
                    <td>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "rgba(255,255,255,0.74)" }}>
                        {s.tones.map(t => names[t]).join(" · ")}
                      </span>
                    </td>
                    <td>
                      <span className="mc-mono-tag">
                        tr. {Math.min(...s.frets)}–{Math.max(...s.frets)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  )
}
