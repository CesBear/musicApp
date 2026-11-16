import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import {
  palette, voicingsFor, chordTones, keyScales, keyName, spellChord, fretboardMap, circleChords, mainCadence,
  PROGRESSION_PRESETS, DEGREE_FUNC, type Mode, type HarmonyChord, type ChordQuality,
} from "@/lib/harmony"
import { spellDegrees, spellScale, spellNote, plainEnharmonic, notePc, degreeOf } from "@/data/scales"
import { CIRCLE_NOTES, CIRCLE_FUNC_COLOR, keyScaleNotes } from "@/data/circle"
import CircleOfFifths from "@/components/CircleOfFifths"
import ProgresionesPage from "@/app/(dashboard)/progresiones/page"
import CirculoQuintasPage from "@/app/(dashboard)/circulo-quintas/page"
import { chordPcs, fingeringProblems } from "../helpers/music"

const MODES: Mode[] = ["major", "minor"]
const byId = (key: number, mode: Mode, sev: boolean) => Object.fromEntries(palette(key, mode, sev).map(c => [c.id, c]))

describe("paleta diatónica", () => {
  it("Do mayor: C Dm Em F G Am B°", () => {
    expect(palette(0, "major", false).filter(c => c.group === "diatonic").map(c => c.name)).toEqual(["C", "Dm", "Em", "F", "G", "Am", "B°"])
  })
  it("Do mayor con 7ª: Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7♭5", () => {
    expect(palette(0, "major", true).filter(c => c.group === "diatonic").map(c => c.name)).toEqual(["Cmaj7", "Dm7", "Em7", "Fmaj7", "G7", "Am7", "Bm7♭5"])
  })
  it("La menor: Am B° C Dm Em F G", () => {
    expect(palette(9, "minor", false).filter(c => c.group === "diatonic").map(c => c.name)).toEqual(["Am", "B°", "C", "Dm", "Em", "F", "G"])
  })
  it("Fa mayor usa bemoles: B♭, no A♯", () => {
    expect(palette(5, "major", false).find(c => c.id === "d:3")!.name).toBe("B♭")
  })
})

describe("prestados y dominantes secundarias", () => {
  it("en Do mayor: ♭VII = B♭, iv = Fm, ♭VI = A♭, ♭III = E♭", () => {
    const p = byId(0, "major", false)
    expect([p["b:♭VII"].name, p["b:iv"].name, p["b:♭VI"].name, p["b:♭III"].name]).toEqual(["B♭", "Fm", "A♭", "E♭"])
  })
  it("cada V/x es un dominante 7 una quinta arriba de su destino", () => {
    for (let key = 0; key < 12; key++) {
      const p = byId(key, "major", false)
      for (const [id, target] of [["s:V/ii", "d:1"], ["s:V/iii", "d:2"], ["s:V/IV", "d:3"], ["s:V/V", "d:4"], ["s:V/vi", "d:5"]]) {
        expect(p[id].quality).toBe("7")
        expect((p[id].rootIdx - p[target].rootIdx + 12) % 12, `${id} en ${key}`).toBe(7)
      }
    }
  })
  it("en La menor el V prestado es E (mayor, con el Sol♯)", () => {
    const v = byId(9, "minor", false)["b:V"]
    expect(v.name).toBe("E"); expect(v.tones).toContain(8)
  })
})

describe("escalas para improvisar", () => {
  it("el nombre de cada escala permite escribirla letra por letra sin dobles alteraciones (12 tonalidades)", () => {
    const ascii = (n: string) => n.replace(/♭/g, "b").replace(/♯/g, "#")
    const problems: string[] = []
    for (let key = 0; key < 12; key++) for (const mode of MODES) {
      const scales = [...keyScales(key, mode), ...[false, true].flatMap(sev => palette(key, mode, sev).map(c => c.scale))]
      for (const sc of scales) {
        const notes = spellScale(ascii(sc.name.split(" ")[0]), spellDegrees([...sc.intervals]))
        if (notes.some(n => /##|bb/.test(n)) || notes.some((n, i) => notePc(n) !== (sc.rootIdx + sc.intervals[i]) % 12))
          problems.push(`${key} ${mode}: ${sc.name} = ${notes.join(" ")}`)
      }
    }
    expect(problems, problems.slice(0, 5).join("\n")).toEqual([])
  })
  it("la escala recomendada contiene todas las notas de su acorde (12 tonalidades, mayor y menor, con y sin 7ª)", () => {
    const problems: string[] = []
    for (let key = 0; key < 12; key++) for (const mode of MODES) for (const sev of [false, true]) {
      for (const c of palette(key, mode, sev)) {
        const sc = new Set(c.scale.intervals.map(i => (c.scale.rootIdx + i) % 12))
        for (const t of c.tones) if (!sc.has(t)) problems.push(`${key} ${mode} ${c.name}: ${c.scale.name} no tiene la nota ${t}`)
      }
    }
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
  it("los diatónicos usan exactamente las notas de la tonalidad", () => {
    for (let key = 0; key < 12; key++) for (const mode of MODES) {
      const keyNotes = new Set(keyScales(key, mode)[1].intervals.map(i => (key + i) % 12))
      for (const c of palette(key, mode, false).filter(x => x.group === "diatonic")) {
        const sc = c.scale.intervals.map(i => (c.scale.rootIdx + i) % 12)
        expect(new Set(sc), `${c.name} en ${key} ${mode}`).toEqual(keyNotes)
      }
    }
  })
})

describe("voicings", () => {
  it("todo acorde de la paleta tiene al menos un voicing y sus notas son del acorde", () => {
    const problems: string[] = []
    for (let key = 0; key < 12; key++) for (const mode of MODES) for (const sev of [false, true]) {
      for (const c of palette(key, mode, sev)) {
        const vs = voicingsFor(c)
        if (!vs.length) { problems.push(`${c.name}: sin voicings`); continue }
        const tones = new Set(c.tones)
        vs.forEach((v, i) => {
          const pcs = chordPcs(v.frets)
          for (const p of pcs) if (!tones.has(p)) problems.push(`${c.name} #${i}: nota ajena ${p} (${v.frets})`)
          if (!pcs.includes(c.rootIdx)) problems.push(`${c.name} #${i}: sin fundamental`)
          if (!pcs.includes(c.tones[1])) problems.push(`${c.name} #${i}: sin 3ª`)
          if (v.frets.some(f => f > 15)) problems.push(`${c.name} #${i}: traste imposible`)
        })
      }
    }
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
  it("m7♭5 y disminuido tienen las notas correctas", () => {
    expect(chordTones(11, "m7b5")).toEqual([11, 2, 5, 9])   // B D F A
    expect(chordTones(11, "dim")).toEqual([11, 2, 5])
  })
})

describe("progresiones de ejemplo", () => {
  it("solo usan acordes que existen en la paleta", () => {
    for (const mode of MODES) {
      const ids = new Set(palette(0, mode, false).map(c => c.id))
      for (const p of PROGRESSION_PRESETS[mode]) for (const id of p.ids) expect(ids.has(id), `${p.label}: ${id}`).toBe(true)
    }
  })
})

describe("deletreo de las notas del acorde", () => {
  const p = byId(0, "major", true)
  it("E7 (V/vi en Do) = E G♯ B D, no A♭", () => expect(p["s:V/vi"].toneNames).toEqual(["E", "G♯", "B", "D"]))
  it("B♭7 (♭VII con 7ª en Do) = B♭ D F A♭", () => expect(p["b:♭VII"].toneNames).toEqual(["B♭", "D", "F", "A♭"]))
  it("Bm7♭5 = B D F A", () => expect(p["d:6"].toneNames).toEqual(["B", "D", "F", "A"]))
  it("F♯m en Re mayor = F♯ A C♯", () => expect(byId(2, "major", false)["d:2"].toneNames).toEqual(["F♯", "A", "C♯"]))
  it("E♭maj7 = E♭ G B♭ D", () => expect(byId(3, "major", true)["d:0"].toneNames).toEqual(["E♭", "G", "B♭", "D"]))
  it("cada nombre corresponde a su clase de altura (todas las tonalidades)", () => {
    const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
    for (let key = 0; key < 12; key++) for (const mode of MODES) for (const sev of [false, true]) for (const c of palette(key, mode, sev)) {
      c.toneNames.forEach((nm, i) => {
        const pc = (PC[nm[0]] + [...nm.slice(1)].reduce((a, ch) => a + (ch === "♯" ? 1 : -1), 0) + 12) % 12
        expect(pc, `${c.name}: ${nm}`).toBe(c.tones[i])
      })
    }
  })
})

// ─── Deletreo de las fundamentales (letra de la tónica + número del grado) ────────────────────

const LETTERS = "CDEFGAB"
const asc = (n: string) => n.replace(/♯/g, "#").replace(/♭/g, "b")
const uni = (n: string) => n[0] + n.slice(1).replace(/#/g, "♯").replace(/b/g, "♭")
const rootOf = (c: HarmonyChord) => asc(c.toneNames[0])
const ROMAN: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7 }
const degNum = (roman: string) => ROMAN[roman.replace(/[♭°ø]/g, "").toLowerCase()]
/** Tónica como la escribe el círculo de quintas (Re♭ mayor, Re♯ menor), en ASCII. */
const tonicOf = (key: number, mode: Mode) => {
  const n = CIRCLE_NOTES.find(c => (mode === "major" ? c.rootIdx : (c.rootIdx + 9) % 12) === key)!
  return mode === "major" ? n.major : n.minor.replace(/m$/, "")
}
const ALL = (fn: (key: number, mode: Mode, sev: boolean, p: HarmonyChord[]) => void) => {
  for (let key = 0; key < 12; key++) for (const mode of MODES) for (const sev of [false, true]) fn(key, mode, sev, palette(key, mode, sev))
}

describe("fundamentales deletreadas desde la tónica (no desde una tabla cromática)", () => {
  it("diatónicos y prestados: la letra es la de la tónica + el número del grado (12 tonalidades × mayor/menor × tríadas/7ª)", () => {
    const problems: string[] = []
    ALL((key, mode, sev, p) => {
      const tonic = tonicOf(key, mode)
      expect(keyName(key, mode)).toBe(`${uni(tonic)} ${mode === "major" ? "mayor" : "menor"}`)
      for (const c of p.filter(x => x.group !== "secondary")) {
        const deg = (c.degree.includes("♭") ? "b" : "") + degNum(c.degree)
        const exact = spellNote(tonic, deg)
        const tag = `${keyName(key, mode)}${sev ? " 7ª" : ""} ${c.degree} ${c.name}`
        if (rootOf(c) !== plainEnharmonic(exact)) problems.push(`${tag}: fundamental ${rootOf(c)}, debería ser ${exact}`)
        if (!c.name.startsWith(c.toneNames[0])) problems.push(`${tag}: el nombre no empieza por la fundamental ${c.toneNames[0]}`)
        // Una doble alteración se escribe con su enarmónico simple y el texto lo dice
        if (/##|bb/.test(exact)) { if (!c.hint.includes(uni(exact))) problems.push(`${tag}: no explica que es ${uni(exact)}`) }
        else if (exact[0] !== LETTERS[(LETTERS.indexOf(tonic[0]) + degNum(c.degree) - 1) % 7]) problems.push(`${tag}: letra ${exact[0]}`)
      }
    })
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
  it("las notas de los diatónicos son las de la escala de la tonalidad tal como la escribe el círculo", () => {
    const problems: string[] = []
    ALL((key, mode, sev, p) => {
      const notes = keyScaleNotes(tonicOf(key, mode), mode)
      for (const c of p.filter(x => x.group === "diatonic")) for (const t of c.toneNames)
        if (!notes.includes(asc(t))) problems.push(`${keyName(key, mode)} ${c.name}: ${t} no está en ${notes.join(" ")}`)
    })
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
  it("cada dominante secundaria tiene por fundamental la 5ª deletreada de su destino", () => {
    const TARGET: Record<string, string> = { "s:V/ii": "d:1", "s:V/iii": "d:2", "s:V/IV": "d:3", "s:V/V": "d:4", "s:V/vi": "d:5", "s:V/iv": "d:3", "s:V/♭III": "d:2" }
    let n = 0
    ALL((key, mode, sev, p) => {
      const by = Object.fromEntries(p.map(c => [c.id, c]))
      for (const c of p.filter(x => x.group === "secondary")) {
        n++
        expect(c.quality).toBe("7")
        expect(rootOf(c), `${keyName(key, mode)} ${c.degree}`).toBe(plainEnharmonic(spellNote(rootOf(by[TARGET[c.id]]), "5")))
      }
    })
    expect(n).toBe(12 * 2 * (5 + 2))
  })
  it("los casos que salían de la tabla cromática", () => {
    const n = (key: number, mode: Mode, id: string, sev = false) => byId(key, mode, sev)[id].name
    // Fa♯ mayor: vii° = Mi♯° (Mi♯ Sol♯ Si), no Fa° (Fa La♭ Do♭); V/iii = Mi♯7
    expect(byId(6, "major", false)["d:6"].toneNames).toEqual(["E♯", "G♯", "B"])
    expect(n(6, "major", "d:6", true)).toBe("E♯m7♭5")
    expect(n(6, "major", "s:V/iii")).toBe("E♯7")
    // Re♯ menor: ii° Mi♯°, ♭III Fa♯, ♭VII Do♯, V/♭III Do♯7
    expect([n(3, "minor", "d:1"), n(3, "minor", "d:2"), n(3, "minor", "d:6"), n(3, "minor", "s:V/♭III")]).toEqual(["E♯°", "F♯", "C♯", "C♯7"])
    // Sol♯ menor: cadencia andaluza G♯m · F♯ · E · D♯ (no G♭)
    const and = PROGRESSION_PRESETS.minor.find(p => p.style === "Cadencia andaluza")!
    expect(and.ids.map(id => byId(8, "minor", false)[id].name).join(" · ")).toBe("G♯m · F♯ · E · D♯")
    // Mi♭ y La♭ mayor: los prestados de la menor paralela llevan bemoles
    expect(n(3, "major", "b:♭VI")).toBe("C♭")
    expect([n(8, "major", "b:♭III"), n(8, "major", "b:♭VI")]).toEqual(["C♭", "F♭"])
    // Re♭ mayor: ♭VII = C♭, ♭III = F♭; ♭VI sería B𝄫 y se escribe A, diciéndolo
    expect([n(1, "major", "b:♭VII"), n(1, "major", "b:♭III"), n(1, "major", "b:♭VI")]).toEqual(["C♭", "F♭", "A"])
    expect(byId(1, "major", false)["b:♭VI"].hint).toContain("B♭♭")
  })
  it("la escala de cada acorde se nombra desde su fundamental deletreada (o explica el enarmónico)", () => {
    const problems: string[] = []
    ALL((key, mode, sev, p) => {
      const tonic = tonicOf(key, mode)
      for (const c of p) {
        const r = asc(c.scale.name.split(" ")[0])
        if (r !== rootOf(c) && r !== tonic && !c.hint.includes(`La escala se nombra desde ${uni(r)}`))
          problems.push(`${keyName(key, mode)} ${c.name}: ${c.scale.name}`)
      }
      for (const [i, c] of p.filter(x => x.group === "diatonic").entries()) {
        if (asc(c.scale.name.split(" ")[0]) !== rootOf(c)) problems.push(`${keyName(key, mode)} ${c.name}: ${c.scale.name}`)
        if (i > 0 && !c.hint.includes(`vistas desde ${c.toneNames[0]} `)) problems.push(`${keyName(key, mode)} ${c.name}: ${c.hint}`)
      }
    })
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
    expect(byId(6, "major", false)["d:6"].scale.name).toBe("E♯ locrio")
    expect(byId(3, "minor", false)["d:2"].scale.name).toBe("F♯ jónico (mayor)")
  })
  it("spellChord cuenta las dobles alteraciones: B♭♭ = La, no Si", () => {
    expect(spellChord("B♭♭", "major")).toEqual(["B♭♭", "D♭", "F♭"])
    expect(spellChord("Bbb", "major")).toEqual(["B♭♭", "D♭", "F♭"])
    expect(spellChord("F♯♯", "minor")).toEqual(["F♯♯", "A♯", "C♯♯"])   // = Sol menor (G B♭ D)
  })
})

describe("textos de ayuda", () => {
  it("la 3ª mayor «que tira» de cada V/x es la que muestra el acorde", () => {
    const problems: string[] = []
    ALL((key, mode, sev, p) => {
      for (const c of p.filter(x => ["s:V/ii", "s:V/iii", "s:V/vi"].includes(x.id)))
        if (!c.hint.includes(`la 3ª mayor ${c.toneNames[1]} es`)) problems.push(`${keyName(key, mode)} ${c.name} [${c.toneNames.join(" ")}]: ${c.hint}`)
      const v = p.find(x => x.id === "b:V")
      if (v && !v.hint.includes(`la sensible ${v.toneNames[1]} `)) problems.push(`${keyName(key, mode)} ${v.name}: ${v.hint}`)
    })
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
    expect(byId(5, "major", true)["s:V/vi"].hint).toContain("la 3ª mayor C♯ es")    // A7 en Fa mayor, no «D♭»
    expect(byId(4, "major", true)["s:V/iii"].hint).toContain("la 3ª mayor F♯♯ es")  // D♯7 en Mi mayor, no «G»
  })
})

describe("progresiones de ejemplo: etiqueta y sonido coinciden", () => {
  // Un acorde repetido seguido se escribe una vez: ii · V · I = ii V I I
  const collapse = (xs: string[]) => xs.filter((x, i) => i === 0 || x !== xs[i - 1])
  it("los grados de la etiqueta son los de sus acordes, en orden", () => {
    for (const mode of MODES) for (const p of PROGRESSION_PRESETS[mode]) {
      const by = byId(0, mode, !!p.sevenths)
      expect(p.label.split(" · "), `${mode} ${p.label}`).toEqual(collapse(p.ids.map(id => by[id].degree)))
    }
    expect(PROGRESSION_PRESETS.major.map(p => p.label)).toContain("I · IV · iv · I")
  })
  it("los ejemplos «con 7ª» se tocan con 7ª, y la página activa la 7ª al elegirlos", () => {
    for (const mode of MODES) for (const p of PROGRESSION_PRESETS[mode])
      if (/con 7ª/.test(p.style) || /ø/.test(p.label)) expect(p.sevenths, `${mode} ${p.label}`).toBe(true)
    expect(readFileSync("app/(dashboard)/progresiones/page.tsx", "utf8")).toMatch(/if \(p\.sevenths\) setSevenths\(true\)/)
  })
  it("los ids no cambian entre tríadas y 7ª (la reproducción cambia de acorde sin perder el lugar)", () => {
    for (let key = 0; key < 12; key++) for (const mode of MODES)
      expect(palette(key, mode, true).map(c => c.id)).toEqual(palette(key, mode, false).map(c => c.id))
  })
})

describe("voicings tocables", () => {
  const QUALITIES: ChordQuality[] = ["major", "minor", "dim", "maj7", "m7", "7", "m7b5"]
  it("toda forma de voicingsFor se puede digitar (12 fundamentales × 7 calidades)", () => {
    const problems: string[] = []
    for (let root = 0; root < 12; root++) for (const quality of QUALITIES)
      voicingsFor({ rootIdx: root, quality }).forEach((v, i) => {
        const pr = fingeringProblems(v.frets, v.fingers)
        if (pr.length) problems.push(`${root} ${quality} #${i} ${v.label ?? v.shape ?? ""} [${v.frets}] [${v.fingers}]: ${pr.join("; ")}`)
      })
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
  it("Fm7♭5 forma de Mi: el dedo 1 pisa la 6ª, la 2ª cuerda queda al aire", () => {
    const v = voicingsFor({ rootIdx: 5, quality: "m7b5" }).find(x => x.label === "forma de Mi")!
    expect(v.frets).toEqual([1, -1, 1, 1, 0, -1])
    expect(v.fingers).toEqual([1, 0, 2, 3, 0, 0])
  })
})

describe("mapa del mástil de Progresiones", () => {
  it("con el ♭III sobre la pentatónica de Do, Mi es «3» y Mi♭ «b3» (nunca b4)", () => {
    const eb = byId(0, "major", false)["b:♭III"]
    const m = fretboardMap(keyScales(0, "major")[0], eb.tones, [eb], false)
    expect(m.noteNames).toEqual(["C", "D", "Eb", "E", "G", "Bb", "A"].sort((a, b) => notePc(a) - notePc(b)))
    expect(m.degrees[m.noteNames.indexOf("E")]).toBe("3")
    expect(m.degrees[m.noteNames.indexOf("Eb")]).toBe("b3")
  })
  it("en «Escala del acorde» las notas del acorde se escriben como en el acorde (D♯7 en Mi mayor)", () => {
    const d7 = byId(4, "major", true)["s:V/iii"]
    const m = fretboardMap(d7.scale, d7.tones, [d7], true)
    for (const t of d7.toneNames) expect(m.noteNames).toContain(asc(t))
    expect(m.root).toBe("D#")
    expect(m.degrees[m.noteNames.indexOf("F##")]).toBe("3")
  })
  it("todo mapa: cada nombre es su nota, una letra por grado de la escala y el grado sale de la letra", () => {
    const problems: string[] = []
    ALL((key, mode, sev, p) => {
      const ks = keyScales(key, mode)
      for (const c of p) for (const nx of [null, p[0], p[p.length - 1]]) for (const view of ["pent", "key", "chord"] as const) for (const emph of [[], c.tones, nx?.tones ?? []]) {
        const scale = view === "chord" ? c.scale : view === "key" ? ks[1] : ks[0]
        const m = fretboardMap(scale, emph, [c, nx], view === "chord")
        const tag = `${keyName(key, mode)} ${c.name} ${view}`
        m.noteNames.forEach((nm, i) => {
          if (notePc(nm) !== (scale.rootIdx + m.intervals[i]) % 12) problems.push(`${tag}: ${nm}`)
          if (m.degrees[i] !== degreeOf(m.root, nm)) problems.push(`${tag}: grado ${m.degrees[i]} de ${nm}`)
        })
        const inScale = m.noteNames.filter((_, i) => scale.intervals.includes(m.intervals[i]))
        if (new Set(inScale.map(x => x[0])).size !== inScale.length) problems.push(`${tag}: letras repetidas ${inScale.join(" ")}`)
        if (view === "chord") for (const t of c.toneNames) if (!m.noteNames.includes(asc(t))) problems.push(`${tag}: ${t} escrita como ${m.noteNames.join(" ")}`)
      }
    })
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
})

describe("página de Progresiones", () => {
  const src = readFileSync("app/(dashboard)/progresiones/page.tsx", "utf8")
  it("rótulos: m7 no se rotula «M7» (que es 7ª mayor); posición del voicing compartida; grados al mástil", () => {
    expect(src).toMatch(/m7: "MEN7"/)
    expect(src).toMatch(/m7b5: "MEN7♭5"/)
    expect(src).toContain("voicingPositionLabel(voicing.frets)")
    expect(src).not.toMatch(/diagBase <= 1 \? "abierta"/)
    expect(src).toMatch(/<Fretboard[^>]*degrees=\{map\.degrees\}/)
  })
  it("lo que cambia mientras suena llega al audio; parar corta también la banda", () => {
    expect(src).toMatch(/Object\.assign\(cfg, \{ byId, voicings: \{ \.\.\.voicingIdxMap \}, reps:/)
    expect(src).toMatch(/\}, \[byId, voicingIdxMap, repeats, progression\]\)/)
    expect(src).toMatch(/stopAllGuitarNotes\(\); stopBand\(\)/)
    expect(src).toContain("!!pat.staccato, !!pat.fingers)")
  })
  it("atajos: no roban ⌘1 ni el espacio de un botón; sin efectos dentro de un updater", () => {
    expect(src).toMatch(/if \(e\.repeat \|\| e\.metaKey \|\| e\.ctrlKey \|\| e\.altKey\) return/)
    expect(src).not.toMatch(/HTMLButtonElement/)
    expect(src).toMatch(/if \(e\.code === "Space"\) \{ e\.preventDefault\(\); playRef\.current\(\) \}/)
    expect(src).not.toMatch(/setSelectedSlot\(s => \{[^}]*previewChord/)
  })
  it("se dibuja: el tempo tiene nombre accesible y cada rótulo va pegado a sus botones", () => {
    const html = renderToStaticMarkup(createElement(ProgresionesPage))
    expect(html).toMatch(/<input type="range"[^>]*aria-label="Tempo \(BPM\)"/)
    expect(html).toMatch(/role="group" aria-label="Vueltas" style="[^"]*white-space:nowrap/)
    expect(html).toMatch(/role="group" aria-label="Pulsos por acorde" style="[^"]*white-space:nowrap/)
  })
})

// ─── Círculo de quintas ─────────────────────────────────────────────────────────────────────

describe("círculo de quintas", () => {
  const segPc = (idx: number, ring: "outer" | "inner") => (CIRCLE_NOTES[idx].rootIdx + (ring === "inner" ? 9 : 0)) % 12
  it("cada casilla resaltada lleva el acorde deletreado de la tonalidad, en su clase de altura y con la función de Progresiones", () => {
    const problems: string[] = []
    for (const n of CIRCLE_NOTES) for (const mode of MODES) {
      const name = mode === "major" ? n.major : n.minor
      const key = mode === "major" ? n.rootIdx : (n.rootIdx + 9) % 12
      const notes = keyScaleNotes(name, mode)
      const p = palette(key, mode, false).filter(c => c.group === "diatonic")
      const slots = circleChords(name, mode)
      let count = 0
      for (const [idx, slot] of slots) for (const ring of ["outer", "inner"] as const) {
        const ch = slot[ring]; if (!ch) continue
        count++
        const root = ch.name.replace(/[m°]$/, "")
        const d = p.find(c => c.degree === ch.roman)!
        const tag = `${name}: ${ch.roman} ${ch.name}`
        // vii° / ii° van en el anillo exterior, en la casilla de su misma nota
        if (notePc(root) !== segPc(idx, ch.name.endsWith("°") ? "outer" : ring)) problems.push(`${tag} en la casilla ${CIRCLE_NOTES[idx].major}/${CIRCLE_NOTES[idx].minor}`)
        if (!notes.includes(root)) problems.push(`${tag}: ${root} no está en ${notes.join(" ")}`)
        if (asc(d.name) !== ch.name) problems.push(`${tag}: Progresiones lo llama ${d.name}`)
        if (ch.func !== d.func) problems.push(`${tag}: función ${ch.func}, en Progresiones ${d.func}`)
      }
      if (count !== 7) problems.push(`${name}: ${count} acordes`)
    }
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([])
  })
  it("los nombres que salían enarmónicamente mal y las funciones de iii, vii° y ii°", () => {
    const at = (name: string, mode: Mode, seg: string, ring: "outer" | "inner") =>
      circleChords(name, mode).get(CIRCLE_NOTES.findIndex(n => n.major === seg))?.[ring]
    expect(at("D", "major", "Db", "outer")).toEqual({ roman: "vii°", name: "C#°", func: "D" })
    expect(at("F#", "major", "Db", "outer")).toEqual({ roman: "V", name: "C#", func: "D" })
    expect(at("F#", "major", "Db", "inner")).toEqual({ roman: "iii", name: "A#m", func: "T" })
    expect(at("F#", "major", "F", "outer")).toEqual({ roman: "vii°", name: "E#°", func: "D" })
    expect(at("Db", "major", "F#", "outer")).toEqual({ roman: "IV", name: "Gb", func: "S" })
    expect(at("Db", "major", "F#", "inner")).toEqual({ roman: "ii", name: "Ebm", func: "S" })
    expect(at("Bm", "minor", "Db", "outer")).toEqual({ roman: "ii°", name: "C#°", func: "S" })
    expect(DEGREE_FUNC.major).toEqual(["T", "S", "T", "S", "D", "T", "D"])
    expect(DEGREE_FUNC.minor).toEqual(["T", "S", "T", "S", "D", "S", "D"])
  })
  it("se dibuja: nombres deletreados, color por función, casillas operables con teclado", () => {
    const html = renderToStaticMarkup(createElement(CircleOfFifths, {
      selected: { name: "D", kind: "major", rootIdx: 2, sharps: 2, hue: 130 }, onSelect: () => {},
    }))
    expect(html).toMatch(/>C#°<\/text>/)
    expect(html).not.toMatch(/>Db<\/text>/)
    // el vii° (dominante) y el iii (tónica) con el color de su función
    expect(html).toMatch(new RegExp(`fill="${CIRCLE_FUNC_COLOR.D.text.replace(/[()./]/g, "\\$&")}"[^>]*>vii°<`))
    expect(html).toMatch(new RegExp(`fill="${CIRCLE_FUNC_COLOR.T.text.replace(/[()./]/g, "\\$&")}"[^>]*>iii<`))
    expect((html.match(/<path[^>]*role="button"[^>]*tabindex="0"/g) ?? []).length).toBe(24)
    expect(html).toContain('aria-label="Re mayor"')
    expect(html).toContain('aria-label="Si bemol menor"')
    expect(html).toMatch(/aria-pressed="true"[^>]*aria-label="Re mayor"/)
    // la opacidad atenúa la casilla, no el texto
    expect(html).not.toMatch(/<g[^>]*style="[^"]*opacity/)
    expect(html).not.toMatch(/fill="rgba\(255,255,255,0\.3\)"/)
  })
  it("cadencia principal: I – IV – V en mayor; i – iv – V (V mayor, con la sensible) en menor", () => {
    expect(mainCadence("C", "major")).toEqual({ chords: [{ roman: "I", name: "C" }, { roman: "IV", name: "F" }, { roman: "V", name: "G" }] })
    expect(mainCadence("Am", "minor")).toEqual({ chords: [{ roman: "i", name: "Am" }, { roman: "iv", name: "Dm" }, { roman: "V", name: "E" }], leadingTone: "G#" })
    for (const n of CIRCLE_NOTES) {
      const c = mainCadence(n.minor, "minor"), tonic = n.minor.replace(/m$/, "")
      expect((notePc(tonic) - notePc(c.leadingTone!) + 12) % 12, n.minor).toBe(1)
      expect(c.leadingTone![0], n.minor).toBe(LETTERS[(LETTERS.indexOf(tonic[0]) + 6) % 7])
    }
  })
  it("la página: grados en arábigos (1 2 3…; en menor b3 b6 b7) y la cadencia del modo", () => {
    const html = renderToStaticMarkup(createElement(CirculoQuintasPage))
    expect(html).toMatch(/class="mc-anatomy-deg"[^>]*>1<\/span><span class="mc-anatomy-noteName"[^>]*>C</)
    expect(html).toMatch(/class="mc-anatomy-deg"[^>]*>7<\/span><span class="mc-anatomy-noteName"[^>]*>B</)
    expect(html).not.toMatch(/class="mc-anatomy-deg"[^>]*>VII</)
    expect(html).toContain("Cadencia principal · I – IV – V")
    const src = readFileSync("app/(dashboard)/circulo-quintas/page.tsx", "utf8")
    expect(src).toContain("mainCadence(selected.name, selected.kind)")
    expect(src).not.toMatch(/DEGREE_LABELS/)
  })
})
