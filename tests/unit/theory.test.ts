import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import {
  SCALE_TYPES, SCALE_INFO, DEGREE_COLORS, GUITAR_TUNING_MIDI, GUITAR_TUNING, ROOT_NAMES,
  getScaleNotes, degreeNumber, degreeSemitones, degreeColor, spellDegrees, degreeOf, degreesFromNames,
  spellNote, spellScale, bestRootName, spellScaleOn, notePc, getScalePositions, positionSystem, bluesParent,
  positionsByFret, spokenNote,
} from "@/data/scales"
import {
  CHORD_VOICINGS, CHORD_TYPES, TRIAD_QUALITIES, TRIAD_STRING_SETS, TRIAD_INVERSION_COLORS, computeTriads, findTriadShapes,
  spellTriad, voicingPositionLabel, ROOT_NOTES, rootToIdx,
  type ChordType, type ChordVoicing,
} from "@/data/chords"
import ChordDiagram, { diagramWindow } from "@/components/ChordDiagram"
import Fretboard from "@/components/Fretboard"
import TriadasPage from "@/app/(dashboard)/triadas/page"
import { CIRCLE_NOTES, keyScaleNotes } from "@/data/circle"
import { chordPcs, names, fingeringProblems } from "../helpers/music"

describe("afinación", () => {
  it("es E2 A2 D3 G3 B3 E4 y coincide con la tabla de clases de altura", () => {
    expect(GUITAR_TUNING_MIDI).toEqual([40, 45, 50, 55, 59, 64])
    expect(GUITAR_TUNING).toEqual(GUITAR_TUNING_MIDI.map(m => m % 12))
  })
})

const PCS: Record<string, number> = { C: 0, "C#": 1, Db: 1, "D#": 3, Eb: 3, "F#": 6, Gb: 6, Cb: 11, "B#": 0, "E#": 5, Fb: 4, "F##": 7, Bbb: 9 }

describe("escalas", () => {
  const expected: Record<string, number[]> = {
    "Mayor": [0, 2, 4, 5, 7, 9, 11], "Menor Natural": [0, 2, 3, 5, 7, 8, 10],
    "Menor Armónica": [0, 2, 3, 5, 7, 8, 11], "Menor Melódica": [0, 2, 3, 5, 7, 9, 11],
    "Pentatónica Mayor": [0, 2, 4, 7, 9], "Pentatónica Menor": [0, 3, 5, 7, 10],
    "Blues Menor": [0, 3, 5, 6, 7, 10], "Blues Mayor": [0, 2, 3, 4, 7, 9],
    "Dórica": [0, 2, 3, 5, 7, 9, 10], "Mixolidia": [0, 2, 4, 5, 7, 9, 10], "Frigia": [0, 1, 3, 5, 7, 8, 10],
    "Lidia": [0, 2, 4, 6, 7, 9, 11], "Locria": [0, 1, 3, 5, 6, 8, 10],
    "Frigia Dominante": [0, 1, 4, 5, 7, 8, 10], "Dominante Disminuida": [0, 1, 3, 4, 6, 7, 9, 10],
    "Tonos Enteros": [0, 2, 4, 6, 8, 10],
  }
  // Referencia independiente del deletreo: la escala en Do, letra por letra
  const SPELLED_IN_C: Record<string, string> = {
    "Mayor": "C D E F G A B", "Menor Natural": "C D Eb F G Ab Bb", "Menor Armónica": "C D Eb F G Ab B",
    "Menor Melódica": "C D Eb F G A B", "Pentatónica Mayor": "C D E G A", "Pentatónica Menor": "C Eb F G Bb",
    "Blues Menor": "C Eb F Gb G Bb", "Blues Mayor": "C D Eb E G A",
    "Dórica": "C D Eb F G A Bb", "Mixolidia": "C D E F G A Bb", "Frigia": "C Db Eb F G Ab Bb",
    "Lidia": "C D E F# G A B", "Locria": "C Db Eb F Gb Ab Bb",
    "Frigia Dominante": "C Db E F G Ab Bb", "Dominante Disminuida": "C Db D# E F# G A Bb",
    "Tonos Enteros": "C D E F# G# Bb",
  }
  const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  const LETTERS = "CDEFGAB"
  const rotate = (iv: number[], k: number) => iv.map(i => (i - iv[k] + 12) % 12).sort((a, b) => a - b)
  const byName = (n: string) => SCALE_TYPES.find(s => s.name === n)!

  for (const sc of SCALE_TYPES) {
    it(`${sc.name} tiene los intervalos correctos`, () => {
      expect(expected[sc.name], `escala sin referencia: ${sc.name}`).toBeDefined()
      expect(sc.intervals).toEqual(expected[sc.name])
    })
    it(`${sc.name}: cada grado deletreado nombra su intervalo y su letra`, () => {
      expect(sc.degrees).toHaveLength(sc.intervals.length)
      expect(sc.degrees.map(degreeSemitones)).toEqual(sc.intervals)
      // En Do, el grado n cae en la letra n (2 → D, b3 → Eb, #4 → F#) y suena la nota correcta
      const notes = SPELLED_IN_C[sc.name].split(" ")
      expect(notes).toHaveLength(sc.degrees.length)
      sc.degrees.forEach((d, i) => {
        const note = notes[i]
        expect(note[0], `${d} en Do`).toBe(LETTERS[degreeNumber(d) - 1])
        const alter = note.slice(1) === "#" ? 1 : note.slice(1) === "b" ? -1 : 0
        expect((LETTER_PC[note[0]] + alter + 12) % 12, `${d} = ${note}`).toBe(sc.intervals[i])
      })
    })
    it(`${sc.name} tiene ficha descriptiva`, () => {
      expect(SCALE_INFO[sc.name]).toBeDefined()
    })
  }
  it("nombres únicos y ninguna ficha huérfana", () => {
    const ns = SCALE_TYPES.map(s => s.name)
    expect(new Set(ns).size).toBe(ns.length)
    expect(Object.keys(SCALE_INFO).sort()).toEqual([...ns].sort())
  })
  it("las de 7 notas usan cada grado 1–7 una vez y coinciden con el deletreo automático", () => {
    for (const sc of SCALE_TYPES.filter(s => s.intervals.length === 7)) {
      expect(sc.degrees.map(degreeNumber), sc.name).toEqual([1, 2, 3, 4, 5, 6, 7])
      expect(spellDegrees(sc.intervals), sc.name).toEqual(sc.degrees)
    }
  })
  it("la Lidia se escribe con #4 y la Locria con b5", () => {
    expect(byName("Lidia").degrees).toContain("#4")
    expect(byName("Lidia").degrees).not.toContain("b5")
    expect(byName("Locria").degrees).toContain("b5")
    expect(spellDegrees(byName("Lidia").intervals)[3]).toBe("#4")
  })
  it("cada modo es la rotación correcta de su escala madre", () => {
    const major = byName("Mayor").intervals
    const modes: [string, number][] = [["Dórica", 1], ["Frigia", 2], ["Lidia", 3], ["Mixolidia", 4], ["Menor Natural", 5], ["Locria", 6]]
    for (const [n, k] of modes) expect(rotate(major, k), `${n} = modo ${k + 1} de la mayor`).toEqual(byName(n).intervals)
    expect(rotate(byName("Menor Armónica").intervals, 4), "Frigia Dominante = modo 5 de la armónica").toEqual(byName("Frigia Dominante").intervals)
  })
  it("las simétricas se repiten: disminuida cada 3 semitonos, tonos enteros cada 2", () => {
    const shift = (iv: number[], t: number) => iv.map(i => (i + t) % 12).sort((a, b) => a - b)
    expect(shift(byName("Dominante Disminuida").intervals, 3)).toEqual(byName("Dominante Disminuida").intervals)
    expect(shift(byName("Tonos Enteros").intervals, 2)).toEqual(byName("Tonos Enteros").intervals)
  })
  it("las de blues son su pentatónica más la nota azul", () => {
    const plus = (n: string, t: number) => [...byName(n).intervals, t].sort((a, b) => a - b)
    expect(byName("Blues Menor").intervals).toEqual(plus("Pentatónica Menor", 6))
    expect(byName("Blues Mayor").intervals).toEqual(plus("Pentatónica Mayor", 3))
  })
  it("el color sigue al grado: la 5ª es igual en la mayor y en la pentatónica", () => {
    expect(degreeColor("5")).toBe(DEGREE_COLORS[4])
    expect(degreeColor("b5")).toBe(DEGREE_COLORS[4])
    expect(degreeColor("#4")).toBe(DEGREE_COLORS[3])
    const pent = byName("Pentatónica Mayor")
    expect(pent.degrees.map(degreeColor)[pent.intervals.indexOf(7)]).toBe(DEGREE_COLORS[4])
  })
  it("La pentatónica menor = A C D E G", () => {
    const pent = byName("Pentatónica Menor")
    expect(names([...getScaleNotes(9, pent.intervals)].sort((a, b) => a - b))).toBe("C D E G A")
  })
})

describe("acordes (CHORD_VOICINGS)", () => {
  const FORMULA: Record<ChordType, number[]> = {
    major: [0, 4, 7], minor: [0, 3, 7], dom7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
    sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 2, 4, 7], "6": [0, 4, 7, 9], "9": [0, 2, 4, 7, 10],
  }
  // Notas que una forma de guitarra puede omitir sin cambiar el acorde: solo la 5ª.
  // La 3ª y la 7ª definen el acorde (sin 3ª, un "9" podría ser menor o sus).
  const OPTIONAL: Partial<Record<ChordType, number[]>> = { "9": [7], dom7: [7], maj7: [7], m7: [7], "6": [7], add9: [7] }
  const ROOT: Record<string, number> = { C: 0, "C#": 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }
  for (const [root, types] of Object.entries(CHORD_VOICINGS)) {
    for (const [type, voicings] of Object.entries(types) as [ChordType, ChordVoicing[]][]) {
      voicings.forEach((v, i) => {
        it(`${root} ${type} #${i + 1} (${v.frets.join(",")})`, () => {
          const r = ROOT[root]
          const rel = chordPcs(v.frets).map(p => (p - r + 12) % 12)
          const allowed = new Set(FORMULA[type])
          for (const iv of rel) expect(allowed.has(iv), `nota ajena al acorde: intervalo ${iv}`).toBe(true)
          const required = FORMULA[type].filter(iv => !(OPTIONAL[type] ?? []).includes(iv))
          for (const iv of required) expect(rel, `falta el intervalo ${iv}`).toContain(iv)
          expect(rel[0], "el bajo debe ser la fundamental").toBe(0)
          expect(v.frets).toHaveLength(6)
          expect(v.fingers).toHaveLength(6)
          expect(fingeringProblems(v.frets, v.fingers), "digitación imposible").toEqual([])
          const pressed = v.frets.filter(f => f > 0)
          if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed), "más de 5 trastes").toBeLessThanOrEqual(4)
          if (v.barre) for (let s = v.barre.from; s <= v.barre.to; s++) expect(v.frets[s], `la cejilla pasa por la cuerda ${s}`).toBeGreaterThanOrEqual(v.barre.fret)
        })
      })
    }
  }
})

describe("tipos de acorde (CHORD_TYPES)", () => {
  const FORMULA: Record<ChordType, number[]> = {
    major: [0, 4, 7], minor: [0, 3, 7], dom7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
    sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 2, 4, 7], "6": [0, 4, 7, 9], "9": [0, 2, 4, 7, 10],
  }
  for (const t of CHORD_TYPES) it(`${t.label}: grados = fórmula = descripción`, () => {
    expect(t.degrees.map(d => degreeSemitones(d) % 12).sort((a, b) => a - b)).toEqual(FORMULA[t.type])
    expect(t.description).toBe(t.degrees.join(" · "))
  })
  it("add9 y 6 no se agrupan como extendidos (no tienen 7ª)", () => {
    for (const t of CHORD_TYPES.filter(t => t.group === "extendidos")) expect(t.degrees, t.label).toContain("b7")
  })
})

describe("tríadas por grupo de cuerdas (Chord Builder)", () => {
  for (let root = 0; root < 12; root++) for (const q of ["major", "minor"] as const) {
    it(`raíz ${root} ${q}: cada forma tiene exactamente la tríada, digitación posible y nombre de cuerdas correcto`, () => {
      const third = q === "major" ? 4 : 3
      const shapes = computeTriads(root, q)
      expect(shapes.length).toBeGreaterThan(0)
      for (const s of shapes) {
        const rel = new Set(chordPcs(s.frets).map(p => (p - root + 12) % 12))
        expect([...rel].sort((a, b) => a - b)).toEqual([0, third, 7])
        expect(fingeringProblems(s.frets, s.fingers), `${s.label} ${s.frets}`).toEqual([])
        // "Cuerdas 1–3" = G B e: numeración de guitarra, 1 = e aguda (índice 5 aquí)
        const used = s.frets.map((f, i) => f >= 0 ? 6 - i : 0).filter(Boolean)
        expect(s.label, `${s.frets}`).toContain(`Cuerdas ${Math.min(...used)}–${Math.max(...used)}`)
        const inv = s.label!.split(" · ")[1]
        const bass = (chordPcs(s.frets)[0] - root + 12) % 12
        expect(inv).toBe(bass === 0 ? "Fundamental" : bass === third ? "1ª inv" : "2ª inv")
      }
    })
  }
})

describe("tríadas (página Tríadas)", () => {
  for (const q of TRIAD_QUALITIES) for (const set of TRIAD_STRING_SETS) it(`${q.label} en ${set.name}: notas, inversión y forma`, () => {
    for (let root = 0; root < 12; root++) {
      const shapes = findTriadShapes(root, q.intervals, set.strings)
      expect(shapes.length, `raíz ${root}`).toBeGreaterThanOrEqual(3)
      for (const sh of shapes) {
        const pcs = sh.strings.map((s, i) => (GUITAR_TUNING_MIDI[s] + sh.frets[i]) % 12)
        expect(pcs).toEqual(sh.tones.map(t => (root + q.intervals[t]) % 12))
        expect([...new Set(sh.tones)].sort()).toEqual([0, 1, 2])
        expect(sh.inversion, "la inversión la decide el bajo").toBe(sh.tones[0])
        const pitches = sh.strings.map((s, i) => GUITAR_TUNING_MIDI[s] + sh.frets[i])
        expect(pitches[1] > pitches[0] && pitches[2] > pitches[1], "de grave a aguda").toBe(true)
        expect(pitches[2] - pitches[0], "voicing cerrado: dentro de una octava").toBeLessThan(12)
        expect(Math.max(...sh.frets) - Math.min(...sh.frets)).toBeLessThanOrEqual(4)
      }
      // Las tres inversiones aparecen
      expect(new Set(shapes.map(s => s.inversion)).size).toBe(3)
    }
  })
  it("la aumentada tiene la misma forma en sus tres inversiones (en cada grupo de cuerdas)", () => {
    const aug = TRIAD_QUALITIES.find(q => q.value === "aug")!
    for (const set of TRIAD_STRING_SETS) {
      const shapes = findTriadShapes(0, aug.intervals, set.strings)
      expect(new Set(shapes.map(s => s.frets.map(f => f - s.frets[0]).join(","))).size, set.name).toBe(1)
    }
  })
  it("la disminuida NO es simétrica: C°, Eb° y F#° tienen notas distintas", () => {
    const dim = TRIAD_QUALITIES.find(q => q.value === "dim")!
    const set = (r: number) => dim.intervals.map(i => (r + i) % 12).sort((a, b) => a - b).join(",")
    expect(new Set([set(0), set(3), set(6)]).size).toBe(3)
    expect(TRIAD_QUALITIES.map(q => q.degrees.map(d => degreeSemitones(d) % 12))).toEqual(TRIAD_QUALITIES.map(q => q.intervals))
  })
})

describe("deletreo", () => {
  it("cada grado usa su letra", () => {
    expect(spellScale("C", ["1", "2", "b3", "4", "5", "b6", "b7"]).join(" ")).toBe("C D Eb F G Ab Bb")
    expect(spellScale("F", ["1", "2", "3", "4", "5", "6", "7"]).join(" ")).toBe("F G A Bb C D E")
    expect(spellScale("D#", ["1", "2", "b3", "4", "5", "b6", "b7"]).join(" ")).toBe("D# E# F# G# A# B C#")
    expect(spellNote("C#", "9")).toBe("D#")
    expect(spellNote("Eb", "b5")).toBe("Bbb")
    expect(spellNote("G#", "7")).toBe("F##")
    for (const n of ["C", "C#", "Db", "D#", "Eb", "F#", "Gb", "Cb", "B#", "E#", "Fb", "F##", "Bbb"]) expect(notePc(n), n).toBe(PCS[n])
  })
  it("tonalidades con menos alteraciones: Db, Eb, F#, Ab, Bb mayor; C#, Eb, G#, Bb menor", () => {
    const mayor = SCALE_TYPES.find(s => s.name === "Mayor")!.degrees
    const menor = SCALE_TYPES.find(s => s.name === "Menor Natural")!.degrees
    expect(ROOT_NAMES.map((_, pc) => bestRootName(pc, mayor)).join(" ")).toBe("C Db D Eb E F F# G Ab A Bb B")
    expect(ROOT_NAMES.map((_, pc) => bestRootName(pc, menor)).join(" ")).toBe("C C# D Eb E F F# G G# A Bb B")
  })
  // Convención (la de cualquier libro de armonía): la menor armónica y la melódica se llaman como
  // la menor natural sobre la misma nota, y por eso su 6ª/7ª elevadas pueden ser doble sostenido
  // (G# armónica = G# A# B C# D# E F##). Es la ÚNICA doble alteración permitida en una escala de
  // 5 o 7 notas; Ab Bb Cb Db Eb Fb G sería una tonalidad de 7 bemoles más Fb, que no existe.
  const RAISED_IN_MINOR: Record<string, string[]> = { "Menor Armónica": ["7"], "Menor Melódica": ["6", "7"] }
  const allowsDouble = (scale: string, degree: string) => (RAISED_IN_MINOR[scale] ?? []).includes(degree)
  it("escalas de 5 y 7 notas, en las 12 tonalidades: una letra por grado y sin dobles alteraciones (salvo la sensible de la menor)", () => {
    for (const sc of SCALE_TYPES.filter(s => s.intervals.length === 5 || s.intervals.length === 7)) for (let pc = 0; pc < 12; pc++) {
      const { root, notes } = spellScaleOn(pc, sc)
      expect(notes, `${root} ${sc.name}`).toEqual(spellScale(root, sc.degrees))   // nada reescrito
      notes.forEach((n, i) => {
        expect(n[0], `${root} ${sc.name}`).toBe("CDEFGAB"[("CDEFGAB".indexOf(root[0]) + degreeNumber(sc.degrees[i]) - 1) % 7])
        expect(notePc(n), `${n} en ${root} ${sc.name}`).toBe((pc + sc.intervals[i]) % 12)
        expect(n, `${root} ${sc.name}`).not.toMatch(allowsDouble(sc.name, sc.degrees[i]) ? /bb|###/ : /##|bb/)
      })
    }
  })
  it("menor armónica y melódica: el nombre de la menor natural, aunque la sensible sea doble sostenido", () => {
    const by = (n: string) => SCALE_TYPES.find(s => s.name === n)!
    for (const n of ["Menor Armónica", "Menor Melódica"]) for (let pc = 0; pc < 12; pc++)
      expect(spellScaleOn(pc, by(n)).root, `${n} en ${pc}`).toBe(spellScaleOn(pc, by("Menor Natural")).root)
    expect(spellScaleOn(8, by("Menor Armónica")).notes.join(" ")).toBe("G# A# B C# D# E F##")
    expect(spellScaleOn(8, by("Menor Melódica")).notes.join(" ")).toBe("G# A# B C# D# E# F##")
    expect(spellScaleOn(3, by("Menor Armónica")).notes.join(" ")).toBe("Eb F Gb Ab Bb Cb D")
    expect(spellScaleOn(1, by("Menor Melódica")).notes.join(" ")).toBe("C# D# E F# G# A# B#")
  })
  it("blues y simétricas: las notas suenan bien aunque se reescriba una doble alteración", () => {
    for (const sc of SCALE_TYPES) for (let pc = 0; pc < 12; pc++) {
      const { notes } = spellScaleOn(pc, sc)
      expect(notes.map(notePc), sc.name).toEqual(sc.intervals.map(i => (pc + i) % 12))
      notes.forEach((n, i) => expect(n, sc.name).not.toMatch(allowsDouble(sc.name, sc.degrees[i]) ? /bb|###/ : /##|bb/))
    }
    expect(spellScaleOn(3, SCALE_TYPES.find(s => s.name === "Blues Menor")!)).toEqual({ root: "Eb", notes: ["Eb", "Gb", "Ab", "A", "Bb", "Db"] })
    expect(spellScaleOn(9, SCALE_TYPES.find(s => s.name === "Blues Menor")!).notes.join(" ")).toBe("A C D Eb E G")
  })
  it("círculo: la escala de cada tonalidad tiene tantas alteraciones como su armadura", () => {
    for (const c of CIRCLE_NOTES) {
      for (const [name, kind] of [[c.major, "major"], [c.minor, "minor"]] as const) {
        const notes = keyScaleNotes(name, kind)
        expect(new Set(notes.map(n => n[0])).size, name).toBe(7)
        const sharps = notes.filter(n => n.endsWith("#")).length, flats = notes.filter(n => n.endsWith("b")).length
        expect(sharps - flats, name).toBe(c.sharps)
        expect(Math.min(sharps, flats), `${name}: mezcla # y b`).toBe(0)
      }
    }
    expect(keyScaleNotes("F", "major").join(" ")).toBe("F G A Bb C D E")
  })
})

describe("posiciones en el mástil", () => {
  const by = (n: string) => SCALE_TYPES.find(s => s.name === n)!
  const perString = (cells: Set<string>) => [0, 1, 2, 3, 4, 5].map(s => [...cells].filter(c => c.startsWith(`${s}-`)).map(c => +c.split("-")[1]).sort((a, b) => a - b))
  it("La pentatónica menor: los 5 boxes estándar", () => {
    const ps = getScalePositions(9, by("Pentatónica Menor"))
    expect(perString(ps[0].cells)).toEqual([[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]])
    expect(perString(ps[1].cells)).toEqual([[8, 10], [7, 10], [7, 10], [7, 9], [8, 10], [8, 10]])
    expect(ps.map(p => `${p.startFret}-${p.endFret}`)).toEqual(["5-8", "7-10", "9-13", "12-15", "14-17"])
  })
  it("Sol mayor, posición 1 a 3 notas por cuerda", () => {
    expect(perString(getScalePositions(7, by("Mayor"))[0].cells)).toEqual([[3, 5, 7], [3, 5, 7], [4, 5, 7], [4, 5, 7], [5, 7, 8], [5, 7, 8]])
  })
  it("La blues: box 1 = box pentatónico + Eb en la 5ª y 3ª cuerda", () => {
    expect(perString(getScalePositions(9, by("Blues Menor"))[0].cells)).toEqual([[5, 8], [5, 6, 7], [5, 7], [5, 7, 8], [5, 8], [5, 8]])
  })
  for (const sc of SCALE_TYPES) it(`${sc.name}: cada posición es tocable y solo tiene notas de la escala (12 tonalidades)`, () => {
    for (let pc = 0; pc < 12; pc++) {
      const ps = getScalePositions(pc, sc)
      const sys = positionSystem(sc)
      expect(ps).toHaveLength(sys === "blues" ? 5 : sc.intervals.length)
      for (const p of ps) {
        const strs = perString(p.cells)
        for (const [s, frets] of strs.entries()) {
          for (const f of frets) {
            expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThanOrEqual(24)
            expect(sc.intervals.map(i => (pc + i) % 12), `${sc.name} ${pc} ${p.label}`).toContain((GUITAR_TUNING_MIDI[s] + f) % 12)
          }
          if (frets.length) expect(frets[frets.length - 1] - frets[0], `${sc.name} ${pc} ${p.label} cuerda ${s}`).toBeLessThanOrEqual(4)
        }
        if (sys === "box" || sys === "3nps") expect(strs.map(f => f.length), `${sc.name} ${pc} ${p.label}`).toEqual(Array(6).fill(sys === "box" ? 2 : 3))
        // La posición recorre la escala completa
        const pcs = new Set([...p.cells].map(c => { const [s, f] = c.split("-").map(Number); return (GUITAR_TUNING_MIDI[s] + f) % 12 }))
        if (sys !== "window") expect(pcs.size, `${sc.name} ${pc} ${p.label}`).toBe(sc.intervals.length)
      }
    }
  })
  it("cada blues sale de su pentatónica", () => {
    expect(bluesParent(by("Blues Menor")).name).toBe("Pentatónica Menor")
    expect(bluesParent(by("Blues Mayor")).name).toBe("Pentatónica Mayor")
  })
})

describe("círculo de quintas", () => {
  it("cada paso sube una quinta justa y suma un sostenido (o quita un bemol)", () => {
    for (let i = 1; i < CIRCLE_NOTES.length; i++) {
      expect((CIRCLE_NOTES[i].rootIdx - CIRCLE_NOTES[i - 1].rootIdx + 12) % 12).toBe(7)
    }
    const acc = CIRCLE_NOTES.map(c => c.sharps)
    expect(acc).toEqual([0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1])
  })
  it("la relativa menor está una 3ª menor abajo", () => {
    const pc: Record<string, number> = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 }
    for (const c of CIRCLE_NOTES) {
      const minorRoot = pc[c.minor.replace("m", "")]
      expect((c.rootIdx - minorRoot + 12) % 12, `${c.major} / ${c.minor}`).toBe(3)
    }
  })
})

// ─── Correcciones de la auditoría de teoría (acordes, escalas, tríadas) ───────────────────────

const pitchesOf = (frets: number[]) => frets.flatMap((f, s) => f < 0 ? [] : [GUITAR_TUNING_MIDI[s] + f])

describe("tríadas del Chord Builder: cerradas y tocables", () => {
  it("las 216 (12 raíces × mayor/menor × 3 grupos × 3 inversiones): 5 trastes de mano, dentro de una octava", () => {
    let n = 0
    for (let root = 0; root < 12; root++) for (const q of ["major", "minor"] as const) {
      const shapes = computeTriads(root, q)
      expect(shapes, `raíz ${root} ${q}`).toHaveLength(9)
      for (const v of shapes) {
        n++
        const pressed = v.frets.filter(f => f > 0), p = pitchesOf(v.frets)
        if (pressed.length) expect(Math.max(...pressed) - Math.min(...pressed), `${root} ${q} ${v.label} ${v.frets}`).toBeLessThanOrEqual(4)
        expect(Math.max(...p) - Math.min(...p), `${root} ${q} ${v.label} ${v.frets}: tríada cerrada`).toBeLessThan(12)
        expect(fingeringProblems(v.frets, v.fingers), `${root} ${q} ${v.label} ${v.frets}`).toEqual([])
      }
    }
    expect(n).toBe(216)
  })
  it("la forma cerrada más grave de cada inversión", () => {
    const find = (root: number, q: "major" | "minor", label: string) => computeTriads(root, q).find(v => v.label === label)!.frets.join(",")
    expect(find(0, "minor", "Cuerdas 1–3 · 2ª inv")).toBe("-1,-1,-1,12,13,11")   // no 0-1-11: G C Eb abierto en dos octavas
    expect(find(2, "major", "Cuerdas 2–4 · Fundamental")).toBe("-1,-1,12,11,10,-1")
    expect(find(8, "major", "Cuerdas 1–3 · Fundamental")).toBe("-1,-1,-1,13,13,11") // Ab C Eb, no x-x-x-1-1-11 (Eb a la octava)
  })
  it("fingeringProblems detecta una mano abierta más de 5 trastes", () => {
    expect(fingeringProblems([-1, -1, -1, 1, 1, 11], [0, 0, 0, 1, 2, 3])).not.toEqual([])
    expect(fingeringProblems([-1, -1, -1, 12, 13, 11], [0, 0, 0, 2, 3, 1])).toEqual([])
  })
})

describe("diagrama de acorde (ChordDiagram)", () => {
  const all = ROOT_NOTES.flatMap(root => Object.entries(CHORD_VOICINGS[root]).flatMap(([type, vs]) =>
    [...vs, ...(type === "major" || type === "minor" ? computeTriads(rootToIdx(root), type) : [])].map(v => ({ root, type, v }))))
  it("dibuja un punto por cada nota pisada fuera de la cejilla, y la cejilla", () => {
    for (const { root, type, v } of all) {
      const html = renderToStaticMarkup(createElement(ChordDiagram, { voicing: v, name: root, symbol: type, size: "lg" }))
      const dots = (html.match(/<circle[^>]*opacity="0.95"/g) ?? []).length
      const underBarre = (f: number, s: number) => !!v.barre && f === v.barre.fret && s >= v.barre.from && s <= v.barre.to
      const expected = v.frets.filter((f, s) => f > 0 && !underBarre(f, s)).length
      expect(dots, `${root} ${type} ${v.frets}`).toBe(expected)
      if (v.barre) expect(html, `${root} ${type} ${v.frets}: cejilla`).toMatch(/<rect[^>]*opacity="0.92"/)
    }
  })
  it("la ventana crece hasta el traste más alto (Csus2 8-10-12-12-8-8 → 5 filas)", () => {
    expect(diagramWindow([8, 10, 12, 12, 8, 8])).toEqual({ baseFret: 8, rows: 5 })
    expect(diagramWindow([-1, 1, 3, 5, 3, 1])).toEqual({ baseFret: 1, rows: 5 })   // Bbadd9
    expect(diagramWindow([-1, 0, 2, 2, 2, 0])).toEqual({ baseFret: 1, rows: 4 })
  })
  it("las cuerdas que suenan con click también se tocan con teclado", () => {
    const v = CHORD_VOICINGS.C.major[0]   // x32010
    const html = renderToStaticMarkup(createElement(ChordDiagram, { voicing: v, name: "C", onStringPlay: () => {} }))
    expect(html.match(/role="button"/g)).toHaveLength(5)
    expect(html.match(/tabindex="0"/g)).toHaveLength(5)
    expect(html).toContain('aria-label="Tocar cuerda 5 (La), traste 3"')
    expect(html).toContain('aria-label="Tocar cuerda 1 (Mi), al aire"')
  })
})

describe("rótulo de posición del voicing", () => {
  it("ABIERTA solo con cuerdas al aire; si no, el traste más bajo pisado", () => {
    expect(voicingPositionLabel([1, 3, 3, 2, 1, 1])).toBe("TRASTE 1")      // F con cejilla
    expect(voicingPositionLabel([-1, 0, 2, 2, 2, 0])).toBe("ABIERTA")     // A
    expect(voicingPositionLabel([3, 2, 0, 0, 0, 3])).toBe("ABIERTA")      // G
    expect(voicingPositionLabel([-1, 2, 1, 2, 2, 2])).toBe("TRASTE 1")    // B9
    expect(voicingPositionLabel([-1, 1, 3, 3, 3, 1])).toBe("TRASTE 1")    // Bb
  })
  it("el Chord Builder usa ese rótulo (no el traste mínimo)", () => {
    const src = readFileSync("app/(dashboard)/chord-builder/page.tsx", "utf8")
    expect(src).toContain("voicingPositionLabel(voicing.frets)")
    expect(src).not.toMatch(/bf <= 1 \? "ABIERTA"/)
  })
})

describe("formas CAGED y digitaciones", () => {
  it("el 9 móvil x-p-(p-1)-p-p-p es forma C (sale de C7 x32310); el A9 abierto x02423, forma A", () => {
    for (const root of ROOT_NOTES) {
      const v = CHORD_VOICINGS[root]["9"].find(x => x.frets[0] === -1)!
      const p = v.frets[1]
      if (p === 0) { expect(v.frets).toEqual([-1, 0, 2, 4, 2, 3]); expect(v.shape, root).toBe("A"); continue }
      expect(v.frets, root).toEqual([-1, p, p - 1, p, p, p])
      expect(v.shape, `${root}9 ${v.frets}`).toBe("C")
    }
    expect(CHORD_VOICINGS.C["9"][0]).toMatchObject({ frets: [-1, 3, 2, 3, 3, 3], shape: "C" })
    expect(CHORD_VOICINGS.Bb["9"][0]).toMatchObject({ frets: [-1, 1, 0, 1, 1, 1], shape: "C" })
  })
  it("Am7 x02010 y Amaj7 x02120 abiertos con su digitación estándar", () => {
    expect(CHORD_VOICINGS.A.m7[0]).toMatchObject({ frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0] })
    expect(CHORD_VOICINGS.A.maj7[0]).toMatchObject({ frets: [-1, 0, 2, 1, 2, 0], fingers: [0, 0, 2, 1, 3, 0] })
  })
  it("el 6 con cejilla en la 5ª cuerda (C6 x35555): cejilla de anular, no cuatro dedos en un traste", () => {
    for (const root of ROOT_NOTES) for (const v of CHORD_VOICINGS[root]["6"].filter(x => x.frets[0] === -1 && x.frets[1] > 0)) {
      const p = v.frets[1]
      expect(v.fingers, `${root}6 ${v.frets}`).toEqual([0, 1, 3, 3, 3, 3])
      expect(v.barre, `${root}6 ${v.frets}`).toEqual({ fret: p + 2, from: 2, to: 5 })
    }
  })
  it("Fsus2 y Gsus2 en sus formas abiertas estándar (la forma E abriría 5 trastes junto a la cejuela)", () => {
    expect(CHORD_VOICINGS.F.sus2[0]).toMatchObject({ frets: [-1, -1, 3, 0, 1, 1], shape: "E" })
    expect(CHORD_VOICINGS.G.sus2[0]).toMatchObject({ frets: [3, 0, 0, 0, 3, 3], shape: "G" })
  })
})

describe("grado de cada nota según su letra", () => {
  it("degreeOf: sobre C, E es 3; sobre B, D# es 3; sobre C, D# es #2", () => {
    expect(["C", "D", "Eb", "E", "G", "A", "Bb"].map(n => degreeOf("C", n)).join(" ")).toBe("1 2 b3 3 5 6 b7")
    expect(degreeOf("B", "D#")).toBe("3")
    expect(degreeOf("C", "D#")).toBe("#2")
    expect(degreeOf("G#", "F##")).toBe("7")
  })
  it("spellDegrees no fuerza una letra por grado cuando hay b3 y 3 (C D Eb E G A Bb no tiene 'b4')", () => {
    expect(spellDegrees([0, 2, 3, 4, 7, 9, 10])).toEqual(["1", "2", "b3", "3", "5", "6", "b7"])
    expect(spellDegrees([0, 2, 4, 6, 7, 9, 11])[3]).toBe("#4")   // la Lidia sigue con #4
    expect(spellDegrees([0, 1, 3, 5, 6, 8, 10])[4]).toBe("b5")   // la Locria con b5
  })
  it("degreesFromNames lee el grado de la nota deletreada", () => {
    expect(degreesFromNames([0, 2, 3, 4, 7, 9, 10], ["C", "D", "Eb", "E", "G", "A", "Bb"])).toEqual(["1", "2", "b3", "3", "5", "6", "b7"])
    expect(degreesFromNames([0, 4, 7], ["B", "D#", "F#"])).toEqual(["1", "3", "5"])
    expect(degreesFromNames([0, 3, 4], ["C", "D#", "E"])).toEqual(["1", "#2", "3"])
  })
  it("el mástil (sin `degrees`) rotula y colorea E como 3ª en C D Eb E G A Bb", () => {
    const html = renderToStaticMarkup(createElement(Fretboard, {
      rootIdx: 0, intervals: [0, 2, 3, 4, 7, 9, 10], noteNames: ["C", "D", "Eb", "E", "G", "A", "Bb"], displayMode: "intervals",
    }))
    expect(html).not.toContain(">b4<")
    // traste 0 de la 1ª cuerda = E: círculo del color de la 3ª y rótulo "3"
    const e = html.match(/<circle cx="(\d+(?:\.\d+)?)" cy="34" r="13.5" fill="([^"]+)"[^>]*>(?:<[^t][^>]*>)*<text[^>]*>3<\/text>/)
    expect(e?.[2]).toBe(DEGREE_COLORS[2])
    // y si la nota se escribe D# sobre C, el rótulo dice #2 (no b3): grado y nombre coinciden
    const sharp2 = renderToStaticMarkup(createElement(Fretboard, {
      rootIdx: 0, intervals: [0, 3, 4, 7, 9], noteNames: ["C", "D#", "E", "G", "A"], displayMode: "intervals",
    }))
    expect(sharp2).toContain(">#2<")
    expect(sharp2).not.toContain(">b3<")
  })
})

describe("mástil de Escalas: notas atenuadas y teclado", () => {
  const pent = SCALE_TYPES.find(s => s.name === "Pentatónica Menor")!
  const pos = getScalePositions(9, pent)[0]
  const html = renderToStaticMarkup(createElement(Fretboard, {
    rootIdx: 9, intervals: pent.intervals, degrees: pent.degrees, noteNames: spellScaleOn(9, pent).notes,
    position: pos, onNoteClick: () => {},
  }))
  it("la atenuación va solo al relleno del círculo: el rótulo no se desvanece", () => {
    expect(html).not.toMatch(/<g[^>]* opacity="0\.(14|32|08)"/)
    expect(html).toContain("fill-opacity:0.14")
    // rótulos de notas fuera de la posición en tinta clara (≥ 4.4:1 sobre el ébano), no negro sobre la madera
    expect(html).toContain('fill="rgba(255,255,255,0.66)"')
  })
  it("cada nota clicable es un botón con nombre: «La, cuerda 6, traste 5»", () => {
    const notes = (html.match(/role="button"/g) ?? []).length
    expect(notes).toBeGreaterThan(50)
    expect((html.match(/tabindex="0"/g) ?? []).length).toBe(notes)
    expect(html).toContain('aria-label="La, cuerda 6, traste 5"')
    expect(html).toContain('aria-label="Mi, cuerda 1, traste 0"')
    expect(spokenNote("F##")).toBe("Fa doble sostenido")
    expect(spokenNote("Bb")).toBe("Si bemol")
  })
  it("sin onNoteClick no hay botones", () => {
    const plain = renderToStaticMarkup(createElement(Fretboard, { rootIdx: 9, intervals: pent.intervals }))
    expect(plain).not.toContain('role="button"')
  })
  it("Escalas toca la nota a su altura real (la 6ª al aire es E2 = 40), sin subir una octava", () => {
    const src = readFileSync("app/(dashboard)/escalas/page.tsx", "utf8")
    expect(src).toContain("playGuitarString(n.midi,")
    expect(src).not.toMatch(/n\.midi \+ 12/)
  })
})

describe("posiciones en orden de traste", () => {
  const by = (n: string) => SCALE_TYPES.find(s => s.name === n)!
  it("Mi pentatónica mayor: la Pos. 1 (trastes 11–14) va al final, sin saltar del 11 al 1", () => {
    const ordered = positionsByFret(getScalePositions(4, by("Pentatónica Mayor")))
    expect(ordered.map(o => o.idx + 1)).toEqual([2, 3, 4, 5, 1])
    expect(ordered.map(o => o.pos.label)).toEqual(["Pos. 2", "Pos. 3", "Pos. 4", "Pos. 5", "Pos. 1"])
  })
  it("en toda escala y tonalidad la lista sube por el mástil y conserva cada forma", () => {
    for (const sc of SCALE_TYPES) for (let pc = 0; pc < 12; pc++) {
      const ps = getScalePositions(pc, sc), ordered = positionsByFret(ps)
      expect(ordered.map(o => o.idx).sort((a, b) => a - b)).toEqual(ps.map((_, i) => i))
      ordered.forEach((o, i) => { if (i) expect(o.pos.startFret, `${sc.name} ${pc}`).toBeGreaterThanOrEqual(ordered[i - 1].pos.startFret) })
    }
  })
  it("Escalas lista las posiciones con positionsByFret", () => {
    expect(readFileSync("app/(dashboard)/escalas/page.tsx", "utf8")).toContain("positionsByFret(positions)")
  })
})

describe("textos de las escalas", () => {
  it("la pentatónica mayor suena sobre el acorde de su tónica, no sobre cualquier acorde mayor", () => {
    expect(SCALE_INFO["Pentatónica Mayor"].description).not.toMatch(/cualquier acorde mayor/)
    expect(SCALE_INFO["Pentatónica Mayor"].description).toMatch(/acorde mayor de su tónica/)
  })
  it("la menor natural no es «la base del blues» (el blues sale de acordes dominantes)", () => {
    expect(SCALE_INFO["Menor Natural"].description).not.toMatch(/blues/i)
  })
})

describe("tríadas: deletreo, octavas, colores y página", () => {
  const names = (pc: number, q: "major" | "minor" | "dim" | "aug") => { const t = spellTriad(pc, q); return `${t.root}: ${t.names.join(" ")}` }
  it("G#m, D#°, A#°, Gb+, B+, F°", () => {
    expect(names(8, "minor")).toBe("G#: G# B D#")
    expect(names(3, "dim")).toBe("D#: D# F# A")
    expect(names(10, "dim")).toBe("A#: A# C# E")
    expect(names(6, "aug")).toBe("Gb: Gb Bb D")
    expect(names(11, "aug")).toBe("B: B D# F##")
    expect(names(5, "dim")).toBe("F: F Ab Cb")
  })
  it("primera octava: R, 1ª y 2ª una vez cada una; segunda octava = la primera + 12 trastes", () => {
    for (const q of TRIAD_QUALITIES) for (const set of TRIAD_STRING_SETS) for (let root = 0; root < 12; root++) {
      const shapes = findTriadShapes(root, q.intervals, set.strings)
      const first = shapes.filter(s => Math.min(...s.frets) < 12), second = shapes.filter(s => Math.min(...s.frets) >= 12)
      const where = `${q.label} ${set.name} raíz ${root}`
      expect(first.map(s => s.inversion).sort(), where).toEqual([0, 1, 2])
      const up = new Set(first.map(s => s.frets.map(f => f + 12).join("-")))
      for (const s of second) expect(up.has(s.id), `${where}: ${s.id}`).toBe(true)
      for (const s of first) if (Math.max(...s.frets) + 12 <= 22) expect(second.map(x => x.id), `${where}: ${s.id} + 12`).toContain(s.frets.map(f => f + 12).join("-"))
    }
  })
  it("la aumentada tiene la misma forma en sus tres inversiones, en las 12 raíces", () => {
    const aug = TRIAD_QUALITIES.find(q => q.value === "aug")!
    for (let root = 0; root < 12; root++) for (const set of TRIAD_STRING_SETS) {
      const shapes = findTriadShapes(root, aug.intervals, set.strings)
      expect(new Set(shapes.map(s => s.inversion)).size, `${root} ${set.name}`).toBe(3)
      expect(new Set(shapes.map(s => s.frets.map(f => f - s.frets[0]).join(","))).size, `${root} ${set.name}`).toBe(1)
    }
  })
  it("los colores de inversión no son colores de grado", () => {
    expect(new Set(TRIAD_INVERSION_COLORS).size).toBe(3)
    for (const c of TRIAD_INVERSION_COLORS) expect(DEGREE_COLORS).not.toContain(c)
  })
  it("la página: cuerdas en minúscula, grado de cada voz en la tabla, tabla y mástil enlazados con teclado", () => {
    const html = renderToStaticMarkup(createElement(TriadasPage))
    expect(html).toContain('<span style="text-transform:none">e · B · G</span>')
    expect(html).toContain("formas cerradas de la tríada en grupos de tres cuerdas vecinas")
    expect(html).not.toContain("Todas las posiciones e inversiones")
    // A mayor en G-B-e: cada voz lleva su grado (1, 3, 5) junto a la nota
    expect(html).toMatch(/>A<\/span><span[^>]*>1<\/span>/)
    expect(html).toMatch(/>C#<\/span><span[^>]*>3<\/span>/)
    expect(html).toMatch(/>E<\/span><span[^>]*>5<\/span>/)
    expect((html.match(/class="mc-tt-col"[^>]*tabindex="0"/g) ?? []).length).toBeGreaterThan(0)
    expect((html.match(/<g [^>]*role="group" tabindex="0"/g) ?? []).length).toBeGreaterThan(0)
    for (const c of DEGREE_COLORS.slice(0, 3)) expect(html, c).not.toContain(`--inv:${c}`)
  })
  it("textos de tríadas: G#–C es una 4ª disminuida y el ejemplo de disminuida es el que muestra la página", () => {
    const src = readFileSync("app/(dashboard)/triadas/page.tsx", "utf8")
    expect(src).not.toMatch(/a la octava hay otra 3ª mayor/)
    expect(src).toMatch(/4ª disminuida/)
    expect(src).not.toMatch(/Eb° = Eb Gb Bbb/)
    expect(src).toContain(`D#° = ${spellTriad(3, "dim").names.join(" ")}`)
  })
})
