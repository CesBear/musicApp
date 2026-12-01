"use client"

import { useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import type { CircleSelection } from "@/components/CircleOfFifths"
const CircleOfFifths = dynamic(() => import("@/components/CircleOfFifths"), { ssr: false })
import { CIRCLE_NOTES, CIRCLE_FUNC_COLOR, keyScaleNotes } from "@/data/circle"
import { DEGREE_COLORS, SCALE_TYPES, degreeColor } from "@/data/scales"
import { mainCadence } from "@/lib/harmony"
import { progressionHref } from "@/lib/deepLinks"

export default function CirculoQuintasPage() {
  const [selected, setSelected] = useState<CircleSelection | null>({
    name: "C", kind: "major", rootIdx: 0, sharps: 0, hue: 70,
  })

  // Deletreadas desde el nombre de la tonalidad: en F mayor la 4ª es Bb, no A#. Cada nota con su
  // grado en arábigos y su alteración (en menor: 1 2 b3 4 5 b6 b7), como en Escalas
  const notes = selected ? keyScaleNotes(selected.name, selected.kind) : []
  const degrees = SCALE_TYPES.find(s => s.name === (selected?.kind === "minor" ? "Menor Natural" : "Mayor"))!.degrees
  // Mayor: I – IV – V. Menor: i – iv – V, con el V mayor (lleva la sensible)
  const cadence = selected ? mainCadence(selected.name, selected.kind) : null

  const idx = CIRCLE_NOTES.findIndex(n => selected?.kind === "major" ? n.major === selected.name : n.minor === selected?.name)
  const note = idx >= 0 ? CIRCLE_NOTES[idx] : null
  const relativeName = selected?.kind === "major" ? note?.minor : note?.major


  return (
    <div className="flex flex-col gap-8">
      <div className="mc-hero">
        <div>
          <div className="mc-eyebrow">Estudio · Círculo de Quintas</div>
          <h1 className="mc-h1">
            <span style={{ color: "rgba(255,255,255,0.95)", fontStyle: "italic" }}>Mapa de </span>
            <span style={{ color: DEGREE_COLORS[0] }}>tonalidades</span>
          </h1>
          <p className="mc-lede">Las notas externas son mayores; las internas, sus relativas menores. Cada paso horario sube una quinta justa — y suma un sostenido en la armadura.</p>
        </div>
      </div>

      <div className="mc-circulo-grid">
        <div className="mc-circulo-stage">
          <CircleOfFifths selected={selected} onSelect={setSelected} />
        </div>

        <div className="mc-circulo-side">
          {selected ? (
            <>
              <div className="mc-info-card" style={{
                borderColor: `oklch(0.74 0.10 ${selected.hue} / 0.35)`,
                background: `oklch(0.74 0.10 ${selected.hue} / 0.06)`,
              }}>
                <p className="mc-info-label" style={{ color: `oklch(0.78 0.10 ${selected.hue})` }}>Tonalidad seleccionada</p>
                <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginTop: 6 }}>
                  <span style={{ fontFamily: "var(--font-display)", fontSize: 56, lineHeight: 1, fontStyle: "italic", letterSpacing: "-0.03em", color: "#fff" }}>{selected.name}</span>
                  <span className="mc-mono-tag">{selected.kind === "major" ? "MAYOR" : "MENOR"}</span>
                </div>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,0.707)", marginTop: 10, lineHeight: 1.5 }}>
                  Relativa {selected.kind === "major" ? "menor" : "mayor"}: <span style={{ color: "rgba(255,255,255,0.9)" }}>{relativeName}</span>
                </p>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,0.707)", marginTop: 4, lineHeight: 1.5 }}>
                  Armadura: <span style={{ color: "rgba(255,255,255,0.9)", fontFamily: "var(--font-mono)" }}>
                    {note && note.sharps > 0 ? `${note.sharps}♯` : note && note.sharps < 0 ? `${Math.abs(note.sharps)}♭` : "natural"}
                  </span>
                </p>
              </div>

              <div className="mc-info-card">
                <p className="mc-info-label">Notas de la escala</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                  {notes.map((n, i) => (
                    <div key={i} className="mc-anatomy-note" style={{ minWidth: 44 }}>
                      <span className="mc-anatomy-deg" style={{ color: degreeColor(degrees[i]) }}>{degrees[i]}</span>
                      <span className="mc-anatomy-noteName" style={{ fontSize: 14 }}>{n}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mc-info-card">
                <p className="mc-info-label">Cadencia principal · {cadence?.chords.map(c => c.roman).join(" – ")}</p>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  {cadence?.chords.map((c, i) => (
                    <div key={i} className="mc-cadence-card">
                      <span className="mc-cadence-deg">{c.roman}</span>
                      <span className="mc-cadence-name">{c.name}</span>
                    </div>
                  ))}
                </div>
                <p style={{ fontSize: 11, color: "var(--text-3)", marginTop: 10, fontFamily: "var(--font-mono)", letterSpacing: "0.04em", lineHeight: 1.5 }}>
                  {cadence?.leadingTone
                    ? `La progresión más común en menor. El V se toca mayor (de la menor armónica): su 3ª, ${cadence.leadingTone}, es la sensible que sube medio tono a la tónica.`
                    : "La progresión más común en mayor."}
                </p>
              </div>

              <div className="mc-info-card mc-info-card-quiet">
                <p className="mc-info-label">Cómo leer el círculo</p>
                <ul className="mc-tips">
                  <li>↻ Horario: sube una quinta · +1 sostenido</li>
                  <li>↺ Anti-horario: sube una cuarta · +1 bemol</li>
                  <li>Vecinos cercanos = modulación natural</li>
                  <li>
                    Color del grado:{" "}
                    {(["T", "S", "D"] as const).map((f, i) => (
                      <span key={f}>{i > 0 && " · "}<span style={{ color: CIRCLE_FUNC_COLOR[f].text }}>{CIRCLE_FUNC_COLOR[f].label}</span></span>
                    ))}
                  </li>
                </ul>
              </div>

              <Link
                href={progressionHref(selected.rootIdx, selected.kind)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  padding: "10px 16px", borderRadius: 8, textDecoration: "none",
                  border: `1px solid oklch(0.74 0.10 ${selected.hue} / 0.3)`,
                  background: `oklch(0.74 0.10 ${selected.hue} / 0.07)`,
                  color: `oklch(0.78 0.10 ${selected.hue})`,
                  fontSize: 11, fontFamily: "var(--font-mono)",
                  letterSpacing: "0.1em", fontWeight: 600,
                  transition: "all 0.15s",
                }}>
                EXPLORAR EN PROGRESIONES →
              </Link>
            </>
          ) : (
            <div className="mc-info-card mc-info-card-quiet">
              <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>Toca cualquier tonalidad para ver sus notas, relativa y cadencia principal.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
