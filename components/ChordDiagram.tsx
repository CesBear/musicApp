"use client"

import { useState } from "react"
import { ChordVoicing } from "@/data/chords"
import { DEGREE_COLORS } from "@/data/scales"

interface Props {
  voicing: ChordVoicing
  name: string
  symbol?: string
  size?: "xs" | "sm" | "md" | "lg"
  onPlay?: () => void
  onStringPlay?: (stringIdx: number, fret: number) => void
  hideLevel?: boolean   // oculta la etiqueta "AVANZADO" de los acordes altos en el mástil
}

// Foco de teclado (Tab), no el que deja un click: solo entonces se resalta la cuerda
const keyboardFocus = (el: Element) => { try { return el.matches(":focus-visible") } catch { return true } }

// Nombre de cada cuerda al aire (Mi grave → mi aguda), para lectores de pantalla
const STRING_NAMES = ["Mi", "La", "Re", "Sol", "Si", "Mi"]

/** Ventana de trastes del diagrama: desde la cejuela si todo cabe en los trastes 1–4; si no,
 *  desde el traste más bajo pisado. Tiene al menos 4 filas y crece hasta el traste más alto,
 *  para que ninguna nota quede fuera (Csus2 8-10-12-12-8-8 necesita 5 filas). */
export function diagramWindow(frets: number[]): { baseFret: number; rows: number } {
  const pressed  = frets.filter(f => f > 0)
  const minFret  = pressed.length > 0 ? Math.min(...pressed) : 1
  const maxFret  = pressed.length > 0 ? Math.max(...pressed) : 1
  const baseFret = maxFret <= 4 ? 1 : minFret
  return { baseFret, rows: Math.max(4, maxFret - baseFret + 1) }
}

export default function ChordDiagram({ voicing, name, symbol = "", size = "lg", onPlay, onStringPlay, hideLevel = false }: Props) {
  const [hoveredStr, setHoveredStr] = useState<number | null>(null)
  const [focusedStr, setFocusedStr] = useState<number | null>(null)
  const scale = size === "xs" ? 0.54 : size === "sm" ? 0.7 : size === "md" ? 0.88 : 1.05
  const { baseFret, rows: ROWS } = diagramWindow(voicing.frets)
  const SW = 150 * scale
  const SS = 22 * scale
  const FS = 28 * scale
  const SH = (195 + (ROWS - 4) * 28) * scale   // cada fila extra suma un traste de alto
  const LM = 22 * scale
  const TM = 36 * scale
  const R  = 8.5  * scale

  const stringX = (i: number) => LM + i * SS
  const fretY = (row: number) => TM + row * FS

  const showFretNum = baseFret > 1
  const relFret = (abs: number) => abs - baseFret + 1

  const FINGER_COLORS = ["", DEGREE_COLORS[0], DEGREE_COLORS[1], DEGREE_COLORS[2], DEGREE_COLORS[3]]
  const gradId = `chordNut-${name.replace(/[^a-z0-9]/gi, "")}-${size}`

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-baseline gap-2 flex-wrap justify-center">
        <span style={{ fontFamily: "var(--font-display)", fontSize: 38 * scale, color: "#fff", fontWeight: 400, letterSpacing: "-0.02em", lineHeight: 1 }}>{name}</span>
        {symbol && <span style={{ fontFamily: "var(--font-display)", fontSize: 22 * scale, color: "rgba(255,255,255,0.707)", fontStyle: "italic", lineHeight: 1 }}>{symbol}</span>}
        {baseFret > 5 && !hideLevel && (
          <span style={{ fontSize: 11 * scale, fontFamily: "var(--font-mono)", letterSpacing: "0.08em", color: "oklch(0.80 0.14 40)", background: "oklch(0.80 0.14 40 / 0.12)", border: "1px solid oklch(0.80 0.14 40 / 0.25)", borderRadius: 4, padding: "2px 6px", alignSelf: "center" }}>
            AVANZADO
          </span>
        )}
      </div>

      <svg width={SW} height={SH} viewBox={`0 0 ${SW} ${SH}`} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.8)"/>
            <stop offset="100%" stopColor="rgba(255,255,255,0.64)"/>
          </linearGradient>
        </defs>

        {/* X / O markers above strings */}
        {voicing.frets.map((fret, i) => {
          if (fret !== -1 && fret !== 0) return null
          return (
            <g key={i}>
              {fret === 0 && (
                <circle cx={stringX(i)} cy={TM - 14 * scale} r={6 * scale}
                  fill="none" stroke="rgba(255,255,255,0.707)" strokeWidth={1.4 * scale}/>
              )}
              {fret === -1 && (
                <g>
                  <line x1={stringX(i) - 4.5*scale} y1={TM - 18*scale} x2={stringX(i) + 4.5*scale} y2={TM - 9*scale}
                    stroke="rgba(255,255,255,0.505)" strokeWidth={1.5*scale} strokeLinecap="round"/>
                  <line x1={stringX(i) + 4.5*scale} y1={TM - 18*scale} x2={stringX(i) - 4.5*scale} y2={TM - 9*scale}
                    stroke="rgba(255,255,255,0.505)" strokeWidth={1.5*scale} strokeLinecap="round"/>
                </g>
              )}
            </g>
          )
        })}

        {/* Nut or fret number */}
        {!showFretNum ? (
          <rect x={stringX(0) - 3*scale} y={TM - 3*scale} width={5 * SS + 6*scale} height={5 * scale}
            rx={2.5*scale} fill={`url(#${gradId})`} />
        ) : (
          <text x={stringX(0) - 10 * scale} y={fretY(1) - FS / 2} textAnchor="end" dominantBaseline="middle"
            fontSize={10 * scale} fill="rgba(255,255,255,0.673)" fontWeight="500"
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.04em" }}>
            {baseFret}fr
          </text>
        )}

        {/* Fret lines */}
        {Array.from({ length: ROWS }, (_, k) => k + 1).map(row => (
          <line key={row} x1={stringX(0)} y1={fretY(row)} x2={stringX(5)} y2={fretY(row)}
            stroke="rgba(255,255,255,0.187)" strokeWidth={1.1*scale} />
        ))}

        {/* String lines */}
        {[0,1,2,3,4,5].map(i => (
          <line key={i} x1={stringX(i)} y1={TM} x2={stringX(i)} y2={fretY(ROWS)}
            stroke="rgba(255,255,255,0.429)" strokeWidth={(2.4 - i * 0.32) * scale} />
        ))}

        {/* Barre */}
        {voicing.barre && (() => {
          const row = relFret(voicing.barre.fret)
          if (row < 1 || row > ROWS) return null
          const y = fretY(row) - FS / 2
          const x1 = stringX(voicing.barre.from) - R
          const x2 = stringX(voicing.barre.to) + R
          const color = FINGER_COLORS[voicing.fingers[voicing.barre.from]] || "#fff"
          return <rect x={x1} y={y - R} width={x2 - x1} height={R * 2} rx={R} fill={color} opacity={0.92} />
        })()}

        {/* Finger dots */}
        {voicing.frets.map((fret, i) => {
          if (fret <= 0) return null
          const row = relFret(fret)
          if (row < 1 || row > ROWS) return null
          const isBarre = voicing.barre && fret === voicing.barre.fret && i >= voicing.barre.from && i <= voicing.barre.to
          if (isBarre) return null
          const x = stringX(i)
          const y = fretY(row) - FS / 2
          const color = FINGER_COLORS[voicing.fingers[i]] || "#fff"
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={R} fill={color} opacity={0.95} />
              {voicing.fingers[i] > 0 && (
                <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle"
                  fontSize={9 * scale} fontWeight="700" fill="#0c0a08"
                  style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", letterSpacing: "-0.02em" }}>
                  {voicing.fingers[i]}
                </text>
              )}
            </g>
          )
        })}

        {/* Clickable string hit areas (ratón y teclado: Tab + Enter/Espacio) */}
        {onStringPlay && voicing.frets.map((fret, i) => {
          if (fret < 0) return null
          const focused = focusedStr === i
          return (
            <rect
              key={`hit-${i}`}
              x={stringX(i) - SS / 2}
              y={0}
              width={SS}
              height={SH}
              rx={3 * scale}
              fill={hoveredStr === i || focused ? "rgba(255,255,255,0.105)" : "transparent"}
              strokeWidth={2 * scale}
              style={{ cursor: "pointer", stroke: focused ? "var(--mc-accent)" : "none" }}
              role="button"
              tabIndex={0}
              aria-label={`Tocar cuerda ${6 - i} (${STRING_NAMES[i]}), ${fret === 0 ? "al aire" : `traste ${fret}`}`}
              onMouseEnter={() => setHoveredStr(i)}
              onMouseLeave={() => setHoveredStr(null)}
              onFocus={e => { if (keyboardFocus(e.currentTarget)) setFocusedStr(i) }}
              onBlur={() => setFocusedStr(null)}
              onClick={() => onStringPlay(i, fret)}
              onKeyDown={e => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onStringPlay(i, fret) }
              }}
            />
          )
        })}
      </svg>

      {onPlay && (
        <button onClick={onPlay} className="mc-btn-ghost" style={{ fontSize: 11, marginTop: 4, padding: "6px 12px" }}>
          ▷  Rasguear
        </button>
      )}
    </div>
  )
}
