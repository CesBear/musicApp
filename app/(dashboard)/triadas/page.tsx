"use client"

import { useState, useMemo, type CSSProperties } from "react"
import { useSearchParams } from "next/navigation"
import FretboardNeck from "@/components/FretboardNeck"
import { parseTriadLink } from "@/lib/deepLinks"
import { ROOT_NAMES, DEGREE_COLORS, STRING_LABELS } from "@/data/scales"
import {
  TRIAD_QUALITIES as QUALITIES, TRIAD_STRING_SETS, TRIAD_INVERSION_COLORS, findTriadShapes, spellTriad,
  type TriadQuality as Quality, type TriadShape,
} from "@/data/chords"

// Foco de teclado (Tab), no el que deja un click: solo entonces se dibuja el marco de foco
const keyboardFocus = (el: Element) => { try { return el.matches(":focus-visible") } catch { return true } }

// De aguda a grave, como se leen en la guitarra
const STRING_SETS = [...TRIAD_STRING_SETS].map(ss => ({
  name: ss.name,
  label: [...ss.strings].reverse().map(s => STRING_LABELS[s]).join(" · "),
  strings: [...ss.strings].reverse() as [number, number, number],
}))

// Marfil, plata, grafito: fuera de la paleta de grados (en Escalas el verde es la 3ª, no una inversión)
const INV_COLORS = TRIAD_INVERSION_COLORS
const INV_LABELS = ["R", "1ª", "2ª"]
const INV_NAMES  = ["Posición de raíz", "1ª inversión (3ra en el bajo)", "2ª inversión (5ta en el bajo)"]
const BASS_NAMES = ["Raíz", "3ra", "5ta"]

// Tamaño del nombre dentro del círculo, como en el mástil (C#, Bbb…)
const noteFontSize = (name: string) => name.length > 2 ? 8 : name.length > 1 ? 9 : 10.5

// ─── Triad Neck SVG ──────────────────────────────────────────────────────────

const R = 12.5
// Badge de inversión, como superíndice de la nota más aguda (desplazamiento desde su centro).
// Medido contra todo lo que dibuja el mástil, en las 4 calidades × 4 grupos × 12 raíces: queda
// fuera del aro de la fundamental (R + 3), de las marcas laterales y los inlays del centro del
// traste (r 5.5), del traste metálico (a FW/2 del centro) y de las notas y badges vecinos.
const BADGE_DX = 8
const BADGE_DY = 15.8

function TriadNeck({ shapes, strings, names, focusId, onFocus }: {
  shapes: TriadShape[]
  strings: [number, number, number]
  names: [string, string, string]   // fundamental, 3ª, 5ª ya deletreadas
  focusId: string | null            // forma resaltada desde la tabla (las demás se atenúan)
  onFocus: (id: string | null) => void
}) {
  const [kbFocus, setKbFocus] = useState<string | null>(null)   // forma con foco de teclado (marco visible)
  return (
    <FretboardNeck numFrets={22} activeStrings={new Set(strings)}>
      {({ sy, noteX, noteShadow, finish }) => shapes.map(shape => {
        const color = INV_COLORS[shape.inversion]
        const sorted = [...shape.strings].sort((a, b) => a - b) as [number, number, number]

        const xs = sorted.map((_, i) => noteX(shape.frets[i]))
        const ys = sorted.map(s => sy(s))

        // Conector vertical punteado entre las tres notas de la forma
        const minY  = Math.min(...ys)
        const maxY  = Math.max(...ys)
        const lineX = (Math.min(...xs) + Math.max(...xs)) / 2

        // Badge arriba a la derecha de la nota aguda: centrado encima chocaba con las marcas
        // laterales del canto (1ª cuerda) y con los inlays (centro de los trastes 3, 5, 7…).
        // Si la nota aguda es al aire, va a la izquierda para no pisar la cejuela.
        const topX = xs[sorted.length - 1]
        const openTop = shape.frets[sorted.length - 1] === 0
        const label = `${INV_NAMES[shape.inversion]}, trastes ${Math.min(...shape.frets)} a ${Math.max(...shape.frets)}: ${
          [...sorted].reverse().map((s, k) => { const i = sorted.length - 1 - k; return `${STRING_LABELS[s]} traste ${shape.frets[i]} ${names[shape.tones[i]]}` }).join(", ")}`

        return (
          <g key={shape.id}
            opacity={focusId && focusId !== shape.id ? 0.18 : 1}
            style={{ transition: "opacity 0.18s ease" }}
            role="group" tabIndex={0} aria-label={label}
            onMouseEnter={() => onFocus(shape.id)}
            onMouseLeave={() => onFocus(null)}
            onFocus={e => { onFocus(shape.id); if (keyboardFocus(e.currentTarget)) setKbFocus(shape.id) }}
            onBlur={() => { onFocus(null); setKbFocus(k => k === shape.id ? null : k) }}>
            {/* Área de hover de toda la forma: el resaltado no parpadea al pasar de una nota a otra */}
            <rect x={Math.min(...xs) - R - 4} y={minY - R - 4}
              width={Math.max(...xs) - Math.min(...xs) + 2 * R + 8} height={maxY - minY + 2 * R + 8}
              fill="transparent" rx={8} strokeWidth={2} strokeDasharray="4 3"
              style={{ stroke: kbFocus === shape.id ? "var(--mc-accent)" : "none" }} />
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
                  {/* el borde oscuro separa plata y marfil del maple claro */}
                  <circle cx={x} cy={y} r={R} fill={color} filter={`url(#${noteShadow})`}
                    stroke="rgba(10,8,6,0.45)" strokeWidth={1} />
                  <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle"
                    fontSize={noteFontSize(name)}
                    fontWeight="700" fill="#0a0806"
                    style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", userSelect: "none" }}>
                    {name}
                  </text>
                </g>
              )
            })}

            {/* Badge de inversión, arriba a la derecha de la nota aguda */}
            <text x={openTop ? topX - BADGE_DX : topX + BADGE_DX} y={minY - BADGE_DY}
              textAnchor={openTop ? "end" : "start"} fontSize={10} fontWeight="700" fill={finish === "maple" ? "#1a1612" : color}
              /* halo: en la 1ª cuerda el badge cruza el canto del diapasón (madera ↔ fondo de la página) */
              stroke={finish === "maple" ? "rgba(255,250,240,0.85)" : "rgba(10,8,6,0.85)"} strokeWidth={2.5} paintOrder="stroke"
              style={{ fontFamily: "var(--font-mono)", pointerEvents: "none" }}>
              {INV_LABELS[shape.inversion]}
            </text>
          </g>
        )
      })}
    </FretboardNeck>
  )
}

// ─── Tabla de posiciones (tablatura) ─────────────────────────────────────────
// Filas = cuerdas en el orden del mástil (aguda arriba); columnas = formas, de la
// cejuela hacia el traste 22. Cada celda: traste sobre la línea de la cuerda y la
// nota en un círculo del color de la inversión (con anillo en la fundamental),
// igual que en el mástil.

function TriadTab({ shapes, strings, names, degrees, focusId, onFocus }: {
  shapes: TriadShape[]
  strings: [number, number, number]   // de aguda a grave
  names: [string, string, string]
  degrees: [string, string, string]   // grado de fundamental, 3ª y 5ª ("1", "b3", "#5"…)
  focusId: string | null
  onFocus: (id: string | null) => void
}) {
  // Las formas que empiezan del traste 12 en adelante son las mismas, 12 trastes más arriba
  const groups = [
    { label: "Primera octava",               shapes: shapes.filter(s => Math.min(...s.frets) < 12) },
    { label: "Segunda octava · +12 trastes", shapes: shapes.filter(s => Math.min(...s.frets) >= 12) },
  ].filter(g => g.shapes.length > 0)

  return (
    <div className="mc-tt">
      <div className="mc-tt-gutter" aria-hidden>
        <div className="mc-tt-glabel" />
        <div className="mc-tt-head" />
        {strings.map(str => (
          <div key={str} className="mc-tt-string">
            {STRING_LABELS[str]}<small>{6 - str}ª</small>
          </div>
        ))}
        <div className="mc-tt-foot" />
      </div>

      {groups.map((g, gi) => (
        <div key={gi} className="mc-tt-group" style={{ flexGrow: g.shapes.length }}>
          <div className="mc-tt-glabel">{g.label}</div>
          <div className="mc-tt-cols">
            {g.shapes.map(s => {
              const lo = Math.min(...s.frets), hi = Math.max(...s.frets)
              // frets[i] y tones[i] van con strings[i]
              const cells = strings.map(str => {
                const i = s.strings.indexOf(str)
                return { str, fret: s.frets[i], tone: s.tones[i] }
              })
              return (
                <div key={s.id} className="mc-tt-col" role="group" tabIndex={0}
                  aria-label={`${INV_NAMES[s.inversion]}, trastes ${lo} a ${hi}: ${cells.map(c => `${STRING_LABELS[c.str]} traste ${c.fret} ${names[c.tone]} (${degrees[c.tone]})`).join(", ")}`}
                  data-focus={focusId === s.id || undefined}
                  style={{ "--inv": INV_COLORS[s.inversion] } as CSSProperties}
                  onMouseEnter={() => onFocus(s.id)}
                  onMouseLeave={() => onFocus(null)}
                  onFocus={() => onFocus(s.id)}
                  onBlur={() => onFocus(null)}>
                  <div className="mc-tt-head">
                    <span className="mc-tt-inv">{INV_LABELS[s.inversion]}</span>
                    <span className="mc-tt-bass">{BASS_NAMES[s.inversion]} en el bajo</span>
                  </div>
                  <div className="mc-tt-shape">
                    <span className="mc-tt-link" />
                    {cells.map(c => (
                      <div key={c.str} className="mc-tt-row">
                        <span className="mc-tt-fret">{c.fret}</span>
                        <span className={`mc-tt-note${c.tone === 0 ? " root" : ""}`}
                          style={{ fontSize: noteFontSize(names[c.tone]) }}>
                          {names[c.tone]}
                        </span>
                        {/* Grado de la voz, a la derecha de la nota (el traste va a la izquierda) */}
                        <span style={{
                          position: "absolute", left: "calc(50% + 17px)", padding: "0 3px",
                          fontFamily: "var(--font-mono)", fontSize: 11.5, fontWeight: 600, lineHeight: "16px",
                          color: "var(--text-2)", background: "var(--tt-bg)", transition: "background 0.15s",
                        }}>
                          {degrees[c.tone]}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mc-tt-foot">trastes {lo}–{hi}</div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function TriadasPage() {
  // Desde Entrenamiento: ?root=0&quality=major abre la tríada de Do mayor
  const link = parseTriadLink(useSearchParams())
  const [rootIdx,    setRootIdx]    = useState(link.rootIdx ?? 9)   // A
  const [quality,    setQuality]    = useState<Quality>(link.quality ?? "major")
  const [setIdx,     setSetIdx]     = useState(link.setIdx ?? 0)
  const [focusId,    setFocusId]    = useState<string | null>(null)   // forma bajo el cursor (tabla ↔ mástil)

  const qDef      = QUALITIES.find(q => q.value === quality)!
  const stringSet = STRING_SETS[setIdx]
  const shapes    = useMemo(
    () => findTriadShapes(rootIdx, qDef.intervals, stringSet.strings),
    [rootIdx, qDef, stringSet]
  )

  // Nombre con menos alteraciones (Ab menor → G#m) y cada nota con la letra de su grado (C° = C Eb Gb)
  const { root: rootNote, names } = spellTriad(rootIdx, quality)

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
            Las formas cerradas de la tríada en grupos de tres cuerdas vecinas, en sus tres inversiones, por todo el mástil.
          </p>
          <div className="mc-meta-row">
            <span className="mc-mono-tag" style={{ textTransform: "none" }}>{names.join(" · ")}</span>
            <span className="mc-meta-sep">·</span>
            <span className="mc-meta-text">{qDef.intervals.join(" · ")} semitonos</span>
            <span className="mc-meta-sep">·</span>
            <span className="mc-meta-text">{shapes.length} formas en {stringSet.name}</span>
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
              a la octava quedan otros 4 semitonos (en C+, de G# a C hay una 4ª disminuida, que suena igual que una 3ª mayor): divide la octava en tres partes iguales. Por eso <strong style={{ color: "rgba(255,255,255,0.86)" }}>C+, E+ y Ab+</strong> suenan
              las mismas notas (escritas distinto: C E G#, E G# B#, Ab C E) y, en cada grupo de cuerdas, sus inversiones tienen la misma forma: solo cambia el traste.
            </p>
          </div>
        )}
        {quality === "dim" && (
          <div className="mc-info-card mc-info-card-quiet" style={{ marginTop: 12 }}>
            <p className="mc-info-label">Dos terceras menores</p>
            <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.673)", lineHeight: 1.6, marginTop: 6 }}>
              La tríada disminuida son <strong style={{ color: "rgba(255,255,255,0.86)" }}>dos terceras menores apiladas</strong> (3+3 semitonos): 1 · b3 · b5.
              No es simétrica: de la b5 a la octava hay 6 semitonos, así que <strong style={{ color: "rgba(255,255,255,0.86)" }}>C° = C Eb Gb</strong> y D#° = D# F# A (3 trastes más arriba) son acordes distintos.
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
          {/* El nombre de las cuerdas no pasa a mayúsculas: "e · B · G", la e aguda no es la E grave */}
          <span className="mc-eyebrow">Posiciones en el mástil — <span style={{ textTransform: "none" }}>{stringSet.label}</span></span>
          <span className="mc-section-hint">{shapes.length} formas</span>
        </div>

        <TriadNeck shapes={shapes} strings={stringSet.strings} names={names} focusId={focusId} onFocus={setFocusId} />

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

      {/* All positions: tablatura, una columna por forma */}
      <div className="mc-section">
        <div className="mc-section-head">
          <span className="mc-eyebrow">Tabla de posiciones</span>
          <span className="mc-section-hint">Pasa el cursor (o el foco, con Tab) sobre una forma para verla en el mástil</span>
        </div>
        <TriadTab shapes={shapes} strings={stringSet.strings} names={names} degrees={qDef.degrees} focusId={focusId} onFocus={setFocusId} />
      </div>

    </div>
  )
}
