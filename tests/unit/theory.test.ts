import { describe, it, expect } from "vitest"
import {
  SCALE_TYPES, SCALE_INFO, DEGREE_COLORS, GUITAR_TUNING_MIDI, GUITAR_TUNING, ROOT_NAMES,
  getScaleNotes, degreeNumber, degreeSemitones, degreeColor, spellDegrees,
  spellNote, spellScale, bestRootName, spellScaleOn, notePc, getScalePositions, positionSystem, bluesParent,
} from "@/data/scales"
import {
  CHORD_VOICINGS, CHORD_TYPES, TRIAD_QUALITIES, TRIAD_STRING_SETS, computeTriads, findTriadShapes,
  type ChordType, type ChordVoicing,
} from "@/data/chords"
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
  it("escalas de 5 y 7 notas, en las 12 tonalidades: una letra por grado y sin dobles alteraciones", () => {
    for (const sc of SCALE_TYPES.filter(s => s.intervals.length === 5 || s.intervals.length === 7)) for (let pc = 0; pc < 12; pc++) {
      const { root, notes } = spellScaleOn(pc, sc)
      expect(notes, `${root} ${sc.name}`).toEqual(spellScale(root, sc.degrees))   // nada reescrito
      notes.forEach((n, i) => {
        expect(n[0], `${root} ${sc.name}`).toBe("CDEFGAB"[("CDEFGAB".indexOf(root[0]) + degreeNumber(sc.degrees[i]) - 1) % 7])
        expect(notePc(n), `${n} en ${root} ${sc.name}`).toBe((pc + sc.intervals[i]) % 12)
        expect(n, `${root} ${sc.name}`).not.toMatch(/##|bb/)
      })
    }
  })
  it("blues y simétricas: las notas suenan bien aunque se reescriba una doble alteración", () => {
    for (const sc of SCALE_TYPES) for (let pc = 0; pc < 12; pc++) {
      const { notes } = spellScaleOn(pc, sc)
      expect(notes.map(notePc), sc.name).toEqual(sc.intervals.map(i => (pc + i) % 12))
      for (const n of notes) expect(n).not.toMatch(/##|bb/)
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
