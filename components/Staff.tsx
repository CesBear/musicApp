"use client"

import { staffPos, type Clef, type Note } from "@/data/solfeo"

// Pentagrama en SVG: clave de sol, de fa o gran pentagrama, con cabezas de nota,
// plicas, líneas adicionales y alteraciones. Las claves usan la fuente Noto Music.

export interface StaffItem {
  note:     Note
  clef?:    Clef            // solo en gran pentagrama: en qué pentagrama va
  label?:   string
  color?:   string
  stem?:    boolean         // default true
  natural?: boolean         // dibuja un becuadro (♮) delante de una nota natural
}

interface Props {
  clef:       Clef | "grand" | "none"
  items:      StaffItem[]
  gap?:       number       // separación entre líneas
  spacing?:   number       // separación horizontal entre notas
  numbering?: boolean      // numera líneas y espacios (lección del pentagrama)
  minWidth?:  number
}

const INK = "rgba(255,255,255,0.86)"
const LINE = "rgba(255,255,255,0.55)"

// Noto Music está dibujada para un pentagrama de 1 em (4 espacios) cuya 1ª línea es la
// línea base (medido en el navegador). Así la espiral de la clave de sol cae en la 2ª
// línea. La clave de fa se escala a 4.5 espacios por em para que sus puntos queden en
// los espacios 3º y 4º, a cada lado de la línea de Fa; su par de puntos está 0.645 em
// sobre la línea base. Las alteraciones están dibujadas para una nota medio espacio
// sobre la línea base; `right` es dónde termina su tinta, en em.
const ACC_SIZE = 3.8                                   // en espacios por em
const ACC_GLYPH = {
  sharp:   { ch: "♯", right: 0.275 },
  flat:    { ch: "♭", right: 0.249 },
  natural: { ch: "♮", right: 0.226 },
}

export default function Staff({ clef, items, gap = 12, spacing = 46, numbering = false, minWidth = 0 }: Props) {
  const G = gap
  const top = G * 4.5                                   // aire para 3–4 líneas adicionales arriba
  const staffH = G * 4
  const between = G * 5                                 // separación entre pentagramas (gran pentagrama)
  const grand = clef === "grand"
  const bottomOf = (c: Clef) => grand ? (c === "treble" ? top + staffH : top + staffH * 2 + between) : top + staffH
  const yOf = (pos: number, c: Clef) => bottomOf(c) - pos * (G / 2)
  const itemClef = (it: StaffItem): Clef => grand ? (it.clef ?? "treble") : clef === "bass" ? "bass" : "treble"

  // A la izquierda: la llave del gran pentagrama. A la derecha: la numeración de líneas y espacios.
  const left = grand ? 16 : 8
  const x0 = clef === "none" ? 26 : left + 62
  const labelArea = numbering ? 190 : 0
  const W = Math.max(minWidth, x0 + Math.max(items.length, 1) * spacing + (numbering ? labelArea : 24))
  const lineEnd = W - 8 - labelArea

  // Las etiquetas van debajo de la nota más grave (con sus líneas adicionales), sin pisarla
  const lastBottom = bottomOf(grand ? "bass" : clef === "bass" ? "bass" : "treble")
  const lowestInk = Math.max(lastBottom, ...items.map(it => {
    const c = itemClef(it), pos = staffPos(it.note, c), y = yOf(pos, c)
    const stemDown = it.stem !== false && pos >= 4
    return stemDown ? Math.max(y + G * 3.5, yOf(4, c)) : y + G * 0.6
  }))
  const labelY = Math.max(lastBottom + G * 4, lowestInk + G * 1.7)
  const H = Math.max(lastBottom + G * 5.2, labelY + G * 1.2)

  const staves: Clef[] = grand ? ["treble", "bass"] : ["treble"]

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block", maxWidth: W, minWidth: Math.min(W, 280) }} role="img"
      aria-label="Pentagrama">
      {staves.map(st => {
        const c: Clef = grand ? st : clef === "bass" ? "bass" : "treble"
        return (
          <g key={st}>
            {[0, 2, 4, 6, 8].map(p => (
              <line key={p} x1={left} x2={lineEnd} y1={yOf(p, c)} y2={yOf(p, c)} stroke={LINE} strokeWidth={1.2} />
            ))}
            {clef !== "none" && (
              <text x={left + 6} y={c === "treble" ? yOf(0, c) : yOf(6, c) + G * 4.5 * 0.645} fill={INK}
                fontSize={c === "treble" ? G * 4 : G * 4.5}
                style={{ fontFamily: "var(--font-music)" }}>
                {c === "treble" ? "\u{1D11E}" : "\u{1D122}"}
              </text>
            )}
            {numbering && [0, 2, 4, 6, 8].map((p, i) => (
              <text key={`l${p}`} x={lineEnd + 14} y={yOf(p, c) + 4} fontSize={11.5} fill="oklch(0.80 0.15 70)"
                style={{ fontFamily: "var(--font-mono)" }}>{i + 1}ª línea</text>
            ))}
            {numbering && [1, 3, 5, 7].map((p, i) => (
              <text key={`s${p}`} x={lineEnd + 96} y={yOf(p, c) + 4} fontSize={11.5} fill="oklch(0.78 0.12 240)"
                style={{ fontFamily: "var(--font-mono)" }}>{i + 1}º espacio</text>
            ))}
          </g>
        )
      })}
      {grand && (() => {
        // Línea que une los dos pentagramas y la llave a su izquierda
        const yT = yOf(8, "treble"), yB = yOf(0, "bass"), h = yB - yT, xr = left - 5, xm = xr - 9
        return (
          <>
            <line x1={left} x2={left} y1={yT} y2={yB} stroke={LINE} strokeWidth={1.6} />
            <path fill={LINE} d={`M ${xr} ${yT}
              C ${xr - 9} ${yT + h * 0.05}, ${xr - 1} ${yT + h * 0.42}, ${xm} ${yT + h * 0.5}
              C ${xr - 1} ${yT + h * 0.58}, ${xr - 9} ${yT + h * 0.95}, ${xr} ${yB}
              C ${xr - 2} ${yT + h * 0.92}, ${xr + 6} ${yT + h * 0.6}, ${xm} ${yT + h * 0.5}
              C ${xr + 6} ${yT + h * 0.4}, ${xr - 2} ${yT + h * 0.08}, ${xr} ${yT} Z`} />
          </>
        )
      })()}

      {items.map((it, i) => {
        const c = itemClef(it)
        const pos = staffPos(it.note, c)
        const x = x0 + i * spacing + spacing / 2
        const y = yOf(pos, c)
        const color = it.color ?? INK
        const ledgers: number[] = []
        for (let p = -2; p >= pos; p -= 2) ledgers.push(p)
        for (let p = 10; p <= pos; p += 2) ledgers.push(p)
        // Plica de 3.5 espacios; si la nota tiene líneas adicionales llega hasta la línea central
        const mid = yOf(4, c)
        const stemUp = pos < 4
        const stemEnd = stemUp ? Math.min(y - G * 3.5, mid) : Math.max(y + G * 3.5, mid)
        const showStem = it.stem !== false
        const acc = it.note.acc === 1 ? ACC_GLYPH.sharp : it.note.acc === -1 ? ACC_GLYPH.flat : it.natural ? ACC_GLYPH.natural : null
        const accSize = G * ACC_SIZE
        // La alteración termina un poco antes de la cabeza, o de la línea adicional si la hay
        const accRight = x - (ledgers.length ? G * 1.25 : G * 0.82)
        return (
          <g key={i}>
            {ledgers.map(p => (
              <line key={p} x1={x - G * 1.05} x2={x + G * 1.05} y1={yOf(p, c)} y2={yOf(p, c)} stroke={LINE} strokeWidth={1.2} />
            ))}
            {acc && (
              <text x={accRight - acc.right * accSize} y={y + G * 0.5} fill={color} fontSize={accSize}
                style={{ fontFamily: "var(--font-music)" }}>
                {acc.ch}
              </text>
            )}
            <ellipse cx={x} cy={y} rx={G * 0.62} ry={G * 0.44} transform={`rotate(-20 ${x} ${y})`} fill={color} />
            {showStem && (
              stemUp
                ? <line x1={x + G * 0.56} x2={x + G * 0.56} y1={y - 1} y2={stemEnd} stroke={color} strokeWidth={1.4} />
                : <line x1={x - G * 0.56} x2={x - G * 0.56} y1={y + 1} y2={stemEnd} stroke={color} strokeWidth={1.4} />
            )}
            {it.label && (
              <text x={x} y={labelY} textAnchor="middle" fontSize={12.5} fontWeight={600} fill={color}
                style={{ fontFamily: "var(--font-mono), var(--font-music), monospace" }}>{it.label}</text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
