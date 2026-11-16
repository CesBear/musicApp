"use client"

import { useState } from "react"
import FretboardNeck from "@/components/FretboardNeck"
import {
  GUITAR_TUNING, GUITAR_TUNING_MIDI, DEGREE_COLORS, DEGREE_SYMBOLS, NOTE_NAMES,
  degreeColor, degreesFromNames, intervalLabel, spokenNote,
} from "@/data/scales"

type DisplayMode = "notes" | "intervals" | "degrees"

interface FretboardProps {
  rootIdx:         number
  intervals:       number[]
  degrees?:        string[]             // grado deletreado de cada intervalo ("b3", "#4"); si falta, sale de noteNames (o de spellDegrees)
  noteNames?:      string[]             // nota deletreada de cada intervalo ("Eb", no "D#"); por defecto NOTE_NAMES
  position?:       { startFret: number; endFret: number; cells?: Set<string> } | null   // cells: "cuerda-traste" de la posición
  displayMode?:    DisplayMode
  focusMode?:      boolean
  highlightNotes?: Set<number> | null
  activeStrings?:  Set<number> | null   // triad string-set filter (indices 0-5, low E=0)
  emphasizeNotes?: Set<number> | null   // notas objetivo: se resaltan y el resto de la escala queda tenue
  onNoteClick?:    (n: { semi: number; fret: number; string: number; midi: number }) => void
}

// Etiqueta de una nota atenuada: va sobre la madera (el círculo es casi transparente), así que
// toma el color de tinta del diapasón y no el negro de las notas llenas. Contraste ≥ 4.4:1 en
// ébano y ≥ 4.9:1 en maple con el círculo al 14 % y al 32 % (medido en oklch → sRGB, WCAG).
const DIM_LABEL = { ebony: "rgba(255,255,255,0.66)", maple: "rgba(12,10,8,0.72)" } as const

// Foco de teclado (Tab), no el que deja un click: solo entonces se dibuja el aro de foco
const keyboardFocus = (el: Element) => { try { return el.matches(":focus-visible") } catch { return true } }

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
  const [focused, setFocused] = useState<string | null>(null)
  const R = 13.5
  const scaleSet = new Set(intervals.map(i => (rootIdx + i) % 12))
  // Sin `degrees`, el grado se lee de la nota deletreada: en C D Eb E G A Bb, E es "3" (no "b4")
  const degreeNames = degrees ?? degreesFromNames(intervals, noteNames)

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
      {({ sy, noteX, noteShadow, finish }) => (<>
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
            // Atenuada: solo el relleno del círculo se aclara; la etiqueta sigue legible
            // (o, si la nota es casi invisible, no se dibuja)
            const dim = opacity < 1

            const x = noteX(fret)
            const y = sy(s)

            // Color y etiqueta salen del grado (la 5ª es violeta en toda escala), no de la posición en `intervals`
            const rel   = ((semi - rootIdx) % 12 + 12) % 12
            const toneIdx = intervals.indexOf(rel)
            const deg   = degreeNames[toneIdx] ?? DEGREE_SYMBOLS[rel]
            const color = isRoot ? DEGREE_COLORS[0] : degreeColor(deg)

            const r = isRoot ? R + 1 : R
            const name  = noteNames?.[toneIdx] ?? NOTE_NAMES[norm]
            const label = displayMode === "notes" ? name : displayMode === "intervals" ? intervalLabel(deg) : deg
            const showLabel = !dim || opacity >= 0.14

            const key = `${s}-${fret}`
            const play = () => onNoteClick?.({ semi, fret, string: s, midi: GUITAR_TUNING_MIDI[s] + fret })
            const a11y = onNoteClick ? {
              role: "button",
              tabIndex: 0,
              "aria-label": `${spokenNote(name)}, cuerda ${6 - s}, traste ${fret}`,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play() }
              },
              onFocus: (e: React.FocusEvent) => { if (keyboardFocus(e.currentTarget)) setFocused(key) },
              onBlur: () => setFocused(f => f === key ? null : f),
            } : {}

            return (
              <g key={key} style={{ cursor: onNoteClick ? "pointer" : "default" }}
                 onClick={onNoteClick ? play : undefined} {...a11y}>
                {isRoot && <circle cx={x} cy={y} r={r + 6} fill={DEGREE_COLORS[0]} opacity={0.18 * opacity} />}
                {isRoot && (
                  <circle cx={x} cy={y} r={r + 3} fill="none"
                    stroke={DEGREE_COLORS[0]} strokeWidth={1.2} opacity={0.55 * opacity} />
                )}
                <circle cx={x} cy={y} r={r} fill={color} filter={dim ? undefined : `url(#${noteShadow})`}
                  style={{ fillOpacity: opacity, transition: "fill-opacity 0.22s ease" }} />
                {emphasized && <circle cx={x} cy={y} r={r + 2.5} fill="none" stroke="#fff" strokeWidth={2} opacity={0.9} />}
                {/* Aro de foco visible (el outline nativo no se dibuja en SVG en todos los navegadores) */}
                {focused === key && <circle cx={x} cy={y} r={r + 5} fill="none" strokeWidth={2.5} style={{ stroke: "var(--mc-accent)" }} />}
                {showLabel && (
                  <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle"
                    fontSize={label.length > 2 ? 8 : label.length > 1 ? 9.5 : 11}
                    fontWeight="700" fill={dim ? DIM_LABEL[finish] : "#0c0a08"}
                    style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", userSelect: "none", letterSpacing: "-0.02em" }}>
                    {label}
                  </text>
                )}
              </g>
            )
          })
        )}
      </>)}
    </FretboardNeck>
  )
}
