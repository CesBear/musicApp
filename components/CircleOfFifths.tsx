"use client"

import { useState, type KeyboardEvent } from "react"
import { CIRCLE_NOTES, CIRCLE_FUNC_COLOR, keyScaleNotes } from "@/data/circle"
import { spokenNote } from "@/data/scales"
import { alpha } from "@/lib/color"
import { circleChords, type Func } from "@/lib/harmony"

// Color de cada grado según su función armónica (la misma que en Progresiones)
const funcColor = (f: Func) => CIRCLE_FUNC_COLOR[f === "color" ? "D" : f]

// «Bbm» → «Si bemol menor», para lectores de pantalla
const keyLabel = (name: string, kind: "major" | "minor") => `${spokenNote(name.replace(/m$/, ""))} ${kind === "major" ? "mayor" : "menor"}`
const activate = (e: KeyboardEvent, fn: () => void) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn() }
}

export type CircleSelection = {
  name: string
  kind: "major" | "minor"
  rootIdx: number
  sharps: number
  hue: number
}

interface Props {
  selected: CircleSelection | null
  onSelect: (s: CircleSelection | null) => void
}

export default function CircleOfFifths({ selected, onSelect }: Props) {
  const [hovered, setHovered] = useState<{ idx: number; kind: "major" | "minor" } | null>(null)

  const cx = 300, cy = 300
  const outerR = 268, midR = 188, innerR = 122

  const polar = (r: number, angleDeg: number) => {
    const a = ((angleDeg - 90) * Math.PI) / 180
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
  }
  const arcPath = (r1: number, r2: number, startAngle: number, endAngle: number) => {
    const s1 = polar(r2, startAngle), e1 = polar(r2, endAngle)
    const s2 = polar(r1, endAngle),  e2 = polar(r1, startAngle)
    return `M ${s1.x} ${s1.y} A ${r2} ${r2} 0 0 1 ${e1.x} ${e1.y} L ${s2.x} ${s2.y} A ${r1} ${r1} 0 0 0 ${e2.x} ${e2.y} Z`
  }

  const selectedNote = CIRCLE_NOTES.find(n => n.major === selected?.name || n.minor === selected?.name)
  const selIdx       = selected ? CIRCLE_NOTES.findIndex(n => n.major === selected.name || n.minor === selected.name) : -1
  const selMajorIdx  = selected?.kind === "major" ? selIdx : -1
  const selMinorIdx  = selected?.kind === "minor" ? selIdx : -1
  const hasSelection = selMajorIdx >= 0 || selMinorIdx >= 0

  // Los 7 acordes de la tonalidad: grado, función y nombre deletreado de cada casilla resaltada
  // (en Re mayor la casilla «Db» muestra vii° C#°, no «Db»)
  const focusMap = hasSelection && selected ? circleChords(selected.name, selected.kind) : new Map<number, never>()

  // Sets for opacity tiers
  const nearSet = new Set<number>()
  const dimSet  = new Set<number>()
  if (selMajorIdx >= 0) {
    nearSet.add((selMajorIdx +  1) % 12)
    nearSet.add((selMajorIdx + 11) % 12)
    dimSet.add( (selMajorIdx +  5) % 12)
  }
  if (selMinorIdx >= 0) {
    nearSet.add((selMinorIdx +  1) % 12)
    nearSet.add((selMinorIdx + 11) % 12)
    dimSet.add( (selMinorIdx +  5) % 12)
  }

  const selectMajor = (idx: number, hue: number) => {
    const n = CIRCLE_NOTES[idx]
    onSelect(selected?.kind === "major" && selected.name === n.major ? null : { name: n.major, kind: "major", rootIdx: n.rootIdx, sharps: n.sharps, hue })
  }
  const selectMinor = (idx: number, hue: number) => {
    const n = CIRCLE_NOTES[idx]
    onSelect(selected?.kind === "minor" && selected.name === n.minor ? null : { name: n.minor, kind: "minor", rootIdx: (n.rootIdx + 9) % 12, sharps: n.sharps, hue })
  }

  // Scale notes for center panel
  const scaleNotes = selected
    ? keyScaleNotes(selected.name, selected.kind)
    : null

  return (
    <svg width="600" height="600" viewBox="0 0 600 600" style={{ maxWidth: "100%", display: "block" }}
      role="group" aria-label="Círculo de quintas: elige una tonalidad">
      <defs>
        <radialGradient id="cofCenter" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%"   stopColor="rgba(255,255,255,0.06)"/>
          <stop offset="100%" stopColor="rgba(255,255,255,0)"/>
        </radialGradient>
        <radialGradient id="cofRim" cx="0.5" cy="0.5" r="0.5">
          <stop offset="85%"  stopColor="rgba(255,255,255,0)"/>
          <stop offset="100%" stopColor="rgba(255,255,255,0.09)"/>
        </radialGradient>
        <style>{`
          @keyframes cofBadge { from { opacity:0 } to { opacity:1 } }
          .cof-badge { animation: cofBadge 0.2s ease forwards; }
          .cof-seg { outline: none; }
          .cof-seg:focus-visible { stroke: #fff; stroke-width: 2px; }
        `}</style>
      </defs>

      <circle cx={cx} cy={cy} r={outerR + 2} fill="url(#cofRim)" />

      {CIRCLE_NOTES.map((note, idx) => {
        const angle = idx * 30
        const gap   = 1.6
        const startMajor = angle - 15 + gap
        const endMajor   = angle + 15 - gap
        const startMinor = angle - 15 + gap * 1.5
        const endMinor   = angle + 15 - gap * 1.5

        const isSelMajor  = selected?.name === note.major
        const isSelMinor  = selected?.name === note.minor
        const isNearFocus = nearSet.has(idx)
        const isDimFocus  = dimSet.has(idx)
        const isFocused   = isSelMajor || isSelMinor || isNearFocus || isDimFocus

        const focusInfo  = focusMap.get(idx)
        const outerDeg   = focusInfo?.outer ?? null
        const innerDeg   = focusInfo?.inner ?? null
        const outerName  = outerDeg?.name ?? note.major
        const innerName  = innerDeg?.name ?? note.minor

        const isHovMajor = hovered?.idx === idx && hovered?.kind === "major"
        const isHovMinor = hovered?.idx === idx && hovered?.kind === "minor"

        const hue              = (idx * 30 + 70) % 360
        const baseColor        = `oklch(0.74 0.10 ${hue})`
        const minorColor       = `oklch(0.52 0.07 ${hue})`   // texto blanco ≥ 4.5:1
        const neighborColor    = `oklch(0.42 0.07 ${hue})`
        const neighborMinColor = `oklch(0.32 0.06 ${hue})`
        const hoverGlow        = `drop-shadow(0 0 7px oklch(0.55 0.08 ${hue} / 0.55))`

        const outerFill = isSelMajor
          ? baseColor
          : isNearFocus && outerDeg
            ? neighborColor
            : `oklch(0.30 0.04 ${hue} / 0.95)`

        const innerFill = isSelMinor
          ? minorColor
          : isNearFocus && innerDeg
            ? neighborMinColor
            : `oklch(0.22 0.03 ${hue} / 0.95)`

        const outerFilter = isSelMajor
          ? `drop-shadow(0 0 12px ${baseColor})`
          : isNearFocus ? `drop-shadow(0 0 8px ${alpha(neighborColor, 0.53)})`
          : isHovMajor  ? hoverGlow
          : undefined

        const innerFilter = isSelMinor
          ? `drop-shadow(0 0 10px ${minorColor})`
          : isNearFocus && innerDeg ? `drop-shadow(0 0 7px ${alpha(neighborMinColor, 0.67)})`
          : isHovMinor  ? hoverGlow
          : undefined

        // Atenuar solo el relleno: con la opacidad en el grupo el texto caía a 1.9:1
        const groupOpacity = !hasSelection   ? 1
          : (isSelMajor || isSelMinor || isNearFocus) ? 1
          : isDimFocus   ? 0.65
          : 0.38
        const dimmed     = hasSelection && !isFocused
        const nameAlpha  = groupOpacity === 1 ? 1 : groupOpacity === 0.65 ? 0.82 : 0.65
        const sharpsFill = isSelMajor ? "rgba(0,0,0,0.75)" : isNearFocus ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.58)"

        const outerLabel = polar(228, angle)
        const innerLabel = polar(155, angle)
        // El grado va debajo del nombre (en pantalla, no hacia el centro): en las 3 y las 9 un
        // desplazamiento radial lo montaba sobre el nombre («F#miii»)
        const outerDegPt = { x: outerLabel.x, y: outerLabel.y + 16 }
        const innerDegPt = { x: innerLabel.x, y: innerLabel.y + 13 }
        const sharpsLabel = polar(255, angle)

        return (
          <g key={note.major}>
            {/* Outer / major arc */}
            <path
              d={arcPath(midR + 4, outerR, startMajor, endMajor)}
              fill={outerFill}
              stroke={isSelMajor || isNearFocus ? outerFill : "rgba(255,255,255,0.06)"}
              strokeWidth={isSelMajor || isNearFocus ? 0 : 0.5}
              className="cof-seg"
              role="button" tabIndex={0} aria-pressed={isSelMajor} aria-label={keyLabel(note.major, "major")}
              style={{ cursor: "pointer", opacity: groupOpacity, transition: "fill 0.22s ease, filter 0.25s ease, opacity 0.25s ease", filter: outerFilter ?? (dimmed ? "blur(0.4px)" : undefined) }}
              onMouseEnter={() => setHovered({ idx, kind: "major" })}
              onMouseLeave={() => setHovered(null)}
              onClick={() => selectMajor(idx, hue)}
              onKeyDown={e => activate(e, () => selectMajor(idx, hue))}
            />
            <text x={outerLabel.x} y={outerLabel.y} textAnchor="middle" dominantBaseline="middle"
              fontSize={outerName.length > 2 ? 16 : 22} fontWeight={isSelMajor ? "600" : "500"}
              fill={isSelMajor ? "#0a0a08" : isNearFocus || isHovMajor ? "rgba(255,255,255,0.97)" : `rgba(255,255,255,${0.92 * nameAlpha})`}
              style={{ fontFamily: "var(--font-display)", fontStyle: "italic", letterSpacing: "-0.02em", pointerEvents: "none", userSelect: "none" }}>
              {outerName}
            </text>
            <text x={sharpsLabel.x} y={sharpsLabel.y} textAnchor="middle" dominantBaseline="middle"
              fontSize={9} fontWeight="600"
              fill={sharpsFill}
              style={{ fontFamily: "var(--font-mono)", pointerEvents: "none", userSelect: "none" }}>
              {note.sharps > 0 ? `${note.sharps}♯` : note.sharps < 0 ? `${Math.abs(note.sharps)}♭` : "—"}
            </text>
            {outerDeg && (
              <text key={`${selected?.name}-o-${idx}`}
                x={outerDegPt.x} y={outerDegPt.y}
                textAnchor="middle" dominantBaseline="middle"
                fontSize={outerDeg.roman.length > 2 ? 7.5 : 9} fontWeight="800"
                fill={isSelMajor ? "rgba(0,0,0,0.75)" : funcColor(outerDeg.func).text}
                className="cof-badge"
                style={{
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.04em",
                  pointerEvents: "none", userSelect: "none",
                  filter: isSelMajor ? undefined
                    : `drop-shadow(0 0 5px ${funcColor(outerDeg.func).glow}) drop-shadow(0 1px 3px rgba(0,0,0,0.95))`,
                }}>
                {outerDeg.roman}
              </text>
            )}

            {/* Inner / minor arc */}
            <path
              d={arcPath(innerR + 4, midR - 4, startMinor, endMinor)}
              fill={innerFill}
              stroke={isSelMinor || (isNearFocus && innerDeg) ? innerFill : "rgba(255,255,255,0.06)"}
              strokeWidth={isSelMinor || (isNearFocus && innerDeg) ? 0 : 0.5}
              className="cof-seg"
              role="button" tabIndex={0} aria-pressed={isSelMinor} aria-label={keyLabel(note.minor, "minor")}
              style={{ cursor: "pointer", opacity: groupOpacity, transition: "fill 0.22s ease, filter 0.25s ease, opacity 0.25s ease", filter: innerFilter ?? (dimmed ? "blur(0.4px)" : undefined) }}
              onMouseEnter={() => setHovered({ idx, kind: "minor" })}
              onMouseLeave={() => setHovered(null)}
              onClick={() => selectMinor(idx, hue)}
              onKeyDown={e => activate(e, () => selectMinor(idx, hue))}
            />
            <text x={innerLabel.x} y={innerLabel.y} textAnchor="middle" dominantBaseline="middle"
              fontSize={innerName.length > 3 ? 12 : 14} fontWeight="500"
              fill={isSelMinor ? "rgba(255,255,255,0.95)" : isNearFocus && innerDeg ? "rgba(255,255,255,0.88)" : `rgba(255,255,255,${0.8 * nameAlpha})`}
              style={{ fontFamily: "var(--font-display)", fontStyle: "italic", letterSpacing: "-0.02em", pointerEvents: "none", userSelect: "none" }}>
              {innerName}
            </text>
            {innerDeg && (
              <text key={`${selected?.name}-i-${idx}`}
                x={innerDegPt.x} y={innerDegPt.y}
                textAnchor="middle" dominantBaseline="middle"
                fontSize={innerDeg.roman.length > 2 ? 7.5 : 9} fontWeight="800"
                fill={isSelMinor ? "rgba(255,255,255,0.95)" : funcColor(innerDeg.func).text}
                className="cof-badge"
                style={{
                  fontFamily: "var(--font-mono)",
                  letterSpacing: "0.04em",
                  pointerEvents: "none", userSelect: "none",
                  filter: isSelMinor ? undefined
                    : `drop-shadow(0 0 5px ${funcColor(innerDeg.func).glow}) drop-shadow(0 1px 3px rgba(0,0,0,0.95))`,
                }}>
                {innerDeg.roman}
              </text>
            )}
          </g>
        )
      })}

      {/* Center */}
      <circle cx={cx} cy={cy} r={innerR} fill="oklch(0.17 0.006 60)" stroke="rgba(255,255,255,0.105)" strokeWidth={1}
        onClick={() => selected && onSelect(null)}
        style={{ cursor: selected ? "pointer" : "default" }} />
      <circle cx={cx} cy={cy} r={innerR - 1} fill="url(#cofCenter)" style={{ pointerEvents: "none" }} />

      {selected ? (
        <g style={{ pointerEvents: "none" }}>
          <text x={cx} y={cy - 28} textAnchor="middle"
            fontSize={selected.name.length > 2 ? 28 : 34} fontWeight="700"
            fill="rgba(255,255,255,0.92)"
            style={{ fontFamily: "var(--font-display)", fontStyle: "italic", letterSpacing: "-0.02em" }}>
            {selected.name}
          </text>
          <text x={cx} y={cy - 6} textAnchor="middle" fontSize={9} fontWeight="600"
            fill="rgba(255,255,255,0.56)"
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.14em" }}>
            {selected.kind === "major" ? "MAYOR" : "MENOR"}
            {" · "}
            {selected.sharps > 0 ? `${selected.sharps}♯` : selected.sharps < 0 ? `${Math.abs(selected.sharps)}♭` : "NATURAL"}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" fontSize={9.5} fontWeight="500"
            fill="rgba(255,255,255,0.707)"
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.04em" }}>
            {scaleNotes?.join("  ")}
          </text>
          <text x={cx} y={cy + 34} textAnchor="middle" fontSize={8}
            style={{ fill: "var(--text-3)", fontFamily: "var(--font-mono)", letterSpacing: "0.1em" }}>
            CLICK PARA CERRAR
          </text>
        </g>
      ) : (
        <g style={{ pointerEvents: "none" }}>
          <text x={cx} y={cy - 18} textAnchor="middle" fontSize={10} fill="rgba(255,255,255,0.45)" fontWeight="500"
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.18em" }}>SENTIDO HORARIO</text>
          <text x={cx} y={cy + 3} textAnchor="middle" fontSize={28}
            fill="rgba(255,255,255,0.85)"
            style={{ fontFamily: "var(--font-display)", fontStyle: "italic", letterSpacing: "-0.02em" }}>↻ 5tas</text>
          <text x={cx} y={cy + 24} textAnchor="middle" fontSize={10} fill="rgba(255,255,255,0.45)" fontWeight="500"
            style={{ fontFamily: "var(--font-mono)", letterSpacing: "0.18em" }}>↺ 4TAS</text>
        </g>
      )}

      {selectedNote && (
        <line
          x1={cx} y1={cy}
          x2={polar(outerR, CIRCLE_NOTES.findIndex(n => n.major === selectedNote.major) * 30).x}
          y2={polar(outerR, CIRCLE_NOTES.findIndex(n => n.major === selectedNote.major) * 30).y}
          stroke="rgba(255,255,255,0.09)" strokeWidth={1} strokeDasharray="3 3"
          style={{ pointerEvents: "none" }}
        />
      )}
    </svg>
  )
}
