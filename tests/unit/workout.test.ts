import { describe, it, expect } from "vitest"
import { WORKOUT_PLAN, TOTAL_WORKOUT_HOURS, blockMinutes } from "@/data/workout"
import { GUITAR_TUNING_MIDI } from "@/data/scales"
import { midiName } from "../helpers/music"

const notesOf = (id: string) => {
  for (const p of WORKOUT_PLAN) for (const b of p.session.blocks) if (b.exercise?.id === id)
    return b.exercise.steps.map(s => s.notes.map(x => midiName(GUITAR_TUNING_MIDI[x.string] + x.fret + (s.bend ?? 0))).join("+") || "·")
  throw new Error(`no existe ${id}`)
}

describe("30 horas", () => {
  it("son 30 sesiones con etiquetas únicas", () => {
    expect(TOTAL_WORKOUT_HOURS).toBe(30)
    expect(new Set(WORKOUT_PLAN.map(p => p.tag)).size).toBe(30)
  })
  it("cada sesión dura 60 min (y ~30 en la versión corta)", () => {
    for (const p of WORKOUT_PLAN) {
      expect(p.session.blocks.reduce((a, b) => a + b.min, 0), `hora ${p.hour}`).toBe(60)
      const short = p.session.blocks.reduce((a, b) => a + blockMinutes(b, 30), 0)
      expect(short).toBeGreaterThanOrEqual(28); expect(short).toBeLessThanOrEqual(34)
    }
  })
  it("los intervalos del entrenador de oído son válidos", () => {
    for (const p of WORKOUT_PLAN) for (const b of p.session.blocks) for (const s of b.earPool ?? []) {
      expect(s).toBeGreaterThanOrEqual(1); expect(s).toBeLessThanOrEqual(12)
    }
  })
  it("las tablaturas tienen trastes y cuerdas posibles", () => {
    for (const p of WORKOUT_PLAN) for (const b of p.session.blocks) for (const st of b.exercise?.steps ?? []) for (const x of st.notes) {
      expect(x.string).toBeGreaterThanOrEqual(0); expect(x.string).toBeLessThanOrEqual(5)
      expect(x.fret).toBeGreaterThanOrEqual(0); expect(x.fret).toBeLessThanOrEqual(22)
    }
  })
})

describe("notas de los ejercicios", () => {
  it("Do mayor en terceras", () => expect(notesOf("terceras-c").join(" ")).toBe("C3 E3 D3 F3 E3 G3 F3 A3 G3 B3 A3 C4 B3 D4 C4 E4"))
  it("tríada 1-3-5-8 llega a la octava", () => expect(notesOf("triada-1358").join(" ")).toBe("C3 E3 G3 C4 C4 G3 E3 C3"))
  it("Sol mayor en una cuerda (T T S T T T S)", () => expect(notesOf("mayor-una-cuerda").join(" ")).toBe("G3 A3 B3 C4 D4 E4 F#4 G4"))
  it("pentatónica menor de La, caja 1", () => expect(notesOf("penta-caja1").slice(0, 12).join(" ")).toBe("A2 C3 D3 E3 G3 A3 C4 D4 E4 G4 A4 C5"))
  it("riff de power chords A5–C5–D5", () => expect([...new Set(notesOf("power-riff"))].join(" ")).toBe("A2+E3 C3+G3 D3+A3"))
  it("Re dórico tiene el Si natural", () => expect(notesOf("dorico-frase")).toContain("B3"))
  it("Sol mixolidio tiene el Fa natural", () => expect(notesOf("mixolidio-frase")).toContain("F3"))
  it("los bends llegan a la nota de referencia", () => expect(notesOf("bend-referencia").join(" ")).toBe("E4 E4 A4 A4"))
  it("el tritono de G7 resuelve a Do-Mi", () => expect([...new Set(notesOf("tritono-resuelve"))].join(" ")).toBe("B2+F3 C3+E3"))
})

const exerciseOf = (id: string) => {
  for (const p of WORKOUT_PLAN) for (const b of p.session.blocks) if (b.exercise?.id === id) return b.exercise
  throw new Error(`no existe ${id}`)
}
const allExercises = () => {
  const seen = new Map<string, NonNullable<(typeof WORKOUT_PLAN)[number]["session"]["blocks"][number]["exercise"]>>()
  for (const p of WORKOUT_PLAN) for (const b of p.session.blocks) if (b.exercise) seen.set(b.exercise.id, b.exercise)
  return [...seen.values()]
}
const pc = (name: string) => name.replace(/-?\d+$/, "")

describe("correcciones de contenido", () => {
  it("un slide solo se puede hacer si todas sus notas se mueven igual (mismas cuerdas, mismo nº de trastes)", () => {
    for (const e of allExercises()) e.steps.forEach((s, i) => {
      if (s.tie !== "s" || i === 0) return
      const from = [...e.steps[i - 1].notes].sort((a, b) => a.string - b.string)
      const to   = [...s.notes].sort((a, b) => a.string - b.string)
      expect(to.map(n => n.string), `${e.id} paso ${i + 1}: cuerdas`).toEqual(from.map(n => n.string))
      const deltas = new Set(to.map((n, k) => n.fret - from[k].fret))
      expect(deltas.size, `${e.id} paso ${i + 1}: desplazamientos ${[...deltas]}`).toBe(1)
      expect([...deltas][0], `${e.id} paso ${i + 1}`).not.toBe(0)
    })
  })
  it("double stops: el segundo entra con slide paralelo Mi+La → Sol+Do, todo en la pentatónica de La menor", () => {
    const e = exerciseOf("double-stops")
    expect(e.steps.flatMap((s, i) => s.tie === "s" ? [i + 1] : [])).toEqual([2])
    expect(notesOf("double-stops").slice(0, 2)).toEqual(["E4+A4", "G4+C5"])
    expect(e.desc).toMatch(/segundo entra con slide/)
    const penta = new Set(["A", "C", "D", "E", "G"])
    for (const n of notesOf("double-stops").flatMap(x => x === "·" ? [] : x.split("+"))) expect(penta.has(pc(n)), n).toBe(true)
  })
  it("frase de lectura #1 (Sol mayor): cierra con el arpegio de Sol y termina en la tónica", () => {
    expect(notesOf("lectura-1").join(" ")).toBe("C3 D3 F#3 G3 D3 C3 A2 G2 G2 B2 D3 G3")
  })
  it("las frases de lectura en Sol mayor usan Fa♯ y terminan en Sol", () => {
    for (const id of ["lectura-1", "lectura-2"]) {
      const n = notesOf(id)
      expect(pc(n[n.length - 1]), id).toBe("G")
      expect(n.map(pc), id).toContain("F#")
      expect(n.map(pc), id).not.toContain("F")
    }
  })
  it("la cejilla de Bm es la forma de Am dos trastes arriba, y el texto lo dice", () => {
    const e = exerciseOf("cejilla-bm")
    const frets = [0, 1, 2, 3, 4, 5].map(str => e.steps[0].notes.find(n => n.string === str)?.fret ?? null)
    expect(frets).toEqual([null, 0, 2, 2, 1, 0].map(f => f === null ? null : f + 2))
    expect(e.desc).toMatch(/forma de La menor/)
  })
  it("el Lector GP no tiene reproductor: el tempo reducido se marca con el metrónomo", () => {
    for (const p of WORKOUT_PLAN) for (const b of p.session.blocks) if (b.link?.href === "/lector" && /tempo/.test(b.do))
      expect(b.do, b.title).toMatch(/metrónomo/)
  })
})
