"use client"

import FretboardNeck from "@/components/FretboardNeck"
import {
  GUITAR_TUNING, GUITAR_TUNING_MIDI, DEGREE_COLORS, DEGREE_SYMBOLS, NOTE_NAMES,
  degreeColor, intervalLabel, spellDegrees,
} from "@/data/scales"

type DisplayMode = "notes" | "intervals" | "degrees"

interface FretboardProps {
  rootIdx:         number
  intervals:       number[]
  degrees?:        string[]             // grado deletreado de cada intervalo ("b3", "#4"); por defecto spellDegrees(intervals)
  noteNames?:      string[]             // nota deletreada de cada intervalo ("Eb", no "D#"); por defecto NOTE_NAMES
  position?:       { startFret: number; endFret: number; cells?: Set<string> } | null   // cells: "cuerda-traste" de la posición
  displayMode?:    DisplayMode
  focusMode?:      boolean
  highlightNotes?: Set<number> | null
  activeStrings?:  Set<number> | null   // triad string-set filter (indices 0-5, low E=0)
  emphasizeNotes?: Set<number> | null   // notas objetivo: se resaltan y el resto de la escala queda tenue
  onNoteClick?:    (n: { semi: number; fret: number; string: number; midi: number }) => void
}

export default function Fretboard({
  rootIdx, intervals, degrees, noteNames,
  position = null,
  displayMode = "notes",
  focusMode = false,
  highlightNotes = null,
  activeStrings = null,
  emphasizeNotes = null,
  onNoteClick,
}: FretboardProps) {
  const R = 13.5
  const scaleSet = new Set(intervals.map(i => (rootIdx + i) % 12))
  const degreeNames = degrees ?? spellDegrees(intervals)

  return (
    <FretboardNeck
      numFrets={24}
      activeStrings={activeStrings}
      underlay={position ? ({ sx, sy, FW, SS }) => (
        <rect
          x={sx(position.startFret) - FW + 3}
          y={sy(5) - SS * 0.5}
          width={(position.endFret - position.startFret + 1) * FW - 6}
          height={5 * SS + SS}
          rx={8} fill="rgba(255,255,255,0.07)" stroke="oklch(0.80 0.15 70 / 0.45)" strokeWidth={1} />
      ) : undefined}
    >
      {({ sy, noteX, noteShadow }) => (<>
        {/* Note dots */}
        {GUITAR_TUNING.map((openNote, s) =>
          Array.from({ length: 25 }).map((_, fret) => {
            const semi = (openNote + fret) % 12
            const norm = ((semi % 12) + 12) % 12
            if (!scaleSet.has(norm)) return null

            const isRoot      = norm === ((rootIdx % 12) + 12) % 12
            const inPos       = !position || (position.cells ? position.cells.has(`${s}-${fret}`) : fret >= position.startFret && fret <= position.endFret)
            const inChord     = !highlightNotes || highlightNotes.has(norm)
            const inStringSet = !activeStrings || activeStrings.has(s)

            let opacity = 1
            if (!inStringSet) opacity = 0
            else if (focusMode && !inPos) opacity = 0
            else if (!inPos) opacity = 0.14
            if (highlightNotes && !inChord) opacity = Math.min(opacity, 0.08)
            const emphasized = !!emphasizeNotes?.has(norm)
            if (emphasizeNotes && !emphasized) opacity = Math.min(opacity, 0.32)
            if (opacity === 0) return null

            const x = noteX(fret)
            const y = sy(s)

            // Color y etiqueta salen del grado (la 5ª es violeta en toda escala), no de la posición en `intervals`
            const rel   = ((semi - rootIdx) % 12 + 12) % 12
            const toneIdx = intervals.indexOf(rel)
            const deg   = degreeNames[toneIdx] ?? DEGREE_SYMBOLS[rel]
            const color = isRoot ? DEGREE_COLORS[0] : degreeColor(deg)

            const r = isRoot ? R + 1 : R
            const label = displayMode === "notes" ? noteNames?.[toneIdx] ?? NOTE_NAMES[norm] : displayMode === "intervals" ? intervalLabel(deg) : deg

            return (
              <g key={`${s}-${fret}`} style={{ transition: "opacity 0.22s ease", cursor: onNoteClick ? "pointer" : "default" }} opacity={opacity}
                 onClick={() => onNoteClick?.({ semi, fret, string: s, midi: GUITAR_TUNING_MIDI[s] + fret })}>
                {isRoot && <circle cx={x} cy={y} r={r + 6} fill={DEGREE_COLORS[0]} opacity={0.18} />}
                {isRoot && (
                  <circle cx={x} cy={y} r={r + 3} fill="none"
                    stroke={DEGREE_COLORS[0]} strokeWidth={1.2} opacity={0.55} />
                )}
                <circle cx={x} cy={y} r={r} fill={color} filter={`url(#${noteShadow})`} />
                {emphasized && <circle cx={x} cy={y} r={r + 2.5} fill="none" stroke="#fff" strokeWidth={2} opacity={0.9} />}
                <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle"
                  fontSize={label.length > 2 ? 8 : label.length > 1 ? 9.5 : 11}
                  fontWeight="700" fill="#0c0a08"
                  style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", userSelect: "none", letterSpacing: "-0.02em" }}>
                  {label}
                </text>
              </g>
            )
          })
        )}
      </>)}
    </FretboardNeck>
  )
}
