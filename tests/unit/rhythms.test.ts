import { describe, it, expect } from "vitest"
import { CATEGORIES, ALL_PATTERNS, OPEN_CHORDS, BASS, THEORY, GENRE_GUIDE, STYLE_VOICINGS } from "@/data/rhythms"
import { chordAt, clickAt, strokeAt } from "@/lib/rhythmAudio"
import { grooveFor } from "@/lib/band"
import { GUITAR_TUNING_MIDI } from "@/data/scales"
import { chordPcs, names } from "../helpers/music"

describe("patrones de rasgueo", () => {
  it("los ids son únicos", () => {
    const ids = ALL_PATTERNS.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  for (const p of ALL_PATTERNS) {
    describe(p.id, () => {
      it("tiene beats × subdivisión golpes", () => {
        expect(p.strokes).toHaveLength(p.beats * p.subsPerBeat)
        if (p.countLabels) expect(p.countLabels).toHaveLength(p.strokes.length)
      })
      it("respeta la regla del péndulo (abajo en número/+, arriba en e/a)", () => {
        if (p.subsPerBeat === 3 || p.fingers) return            // tresillos y con dedos no alternan igual
        p.strokes.forEach((s, i) => {
          const down = i % 2 === 0
          if (s === "U" || s === "u") expect(down, `subida en tiempo de bajada (golpe ${i})`).toBe(false)
          if (!p.allDown && p.voice !== "chug" && "DdBb".includes(s)) expect(down, `bajada en tiempo de subida (golpe ${i})`).toBe(true)
        })
      })
      it("usa acordes, bajos y riffs que existen", () => {
        for (const c of p.chords ?? []) {
          expect(OPEN_CHORDS[c], `acorde ${c}`).toBeDefined()
          if (p.strokes.some(s => "BbP".includes(s))) expect(BASS[c], `bajo de ${c}`).toBeDefined()
        }
        for (const c of Object.values(p.stepChords ?? {})) expect(OPEN_CHORDS[c], `riff ${c}`).toBeDefined()
      })
      it("las aproximaciones cromáticas usan formas movibles", () => {
        if (!p.approach?.length) return
        for (const c of p.chords ?? []) expect(OPEN_CHORDS[c].includes(0), `${c} tiene cuerdas al aire`).toBe(false)
      })
      // «Galope en tresillo» sonaba con el groove de rock: hat, bajo y bombo en corcheas rectas
      // contra los tresillos de la guitarra.
      it("la banda no toca corcheas rectas contra tresillos, ni tresillos contra corcheas", () => {
        const g = grooveFor(p)
        const hits = [...Object.values(g.drums).flat(), ...g.bass.map(b => b.at)]
        const onGrid = (at: number, per: number) => Math.abs(at * per - Math.round(at * per)) < 1e-3   // every() redondea a 4 decimales
        for (const at of hits) {
          if (p.subsPerBeat === 3) expect(onGrid(at, 3), `golpe de banda en ${at} fuera del tresillo`).toBe(true)
          else expect(onGrid(at, 4), `golpe de banda en ${at} fuera de la rejilla de semicorcheas`).toBe(true)
        }
      })
      it("tiene un groove de banda con el mismo largo de compás", () => {
        const g = grooveFor(p)
        const hits = [...Object.values(g.drums).flat(), ...g.bass.map(b => b.at)]
        for (const at of hits) expect(at).toBeLessThan(p.beats + 1e-6)
      })
    })
  }
})

describe("notas de los acordes", () => {
  const EXPECT: Record<string, string> = {
    E: "E B E G# B E", A: "A E A C# E", D: "D A D F#", G: "G B D G B G", C: "C E G C E", F: "F C F A C F",
    Am: "A E A C E", Dm: "D A D F", Em: "E B E G B E", E7: "E B D G# B E", A7: "A E G C# E", B7: "B D# A B F#",
    G7: "G B D G B F", Am7: "A E G C E", Dm7: "D A C F", Cmaj7: "C E G B E",
    E9: "E B D G# B F#", Em9: "E G D F#", Am9: "A G C E B", A9: "A G C# E B", D9: "D F# C E", Dm9: "D F C E",
    C9: "C E A# D", G13: "G F B E", "Em7·": "E B D G", "A7·": "A G C# E", Fmaj7: "F E A C", Cmaj9: "C E B D",
    Dmaj9: "D F# C# E", "E7#9": "E G# D G",
  }
  for (const [name, notes] of Object.entries(EXPECT)) {
    it(`${name} = ${notes}`, () => expect(names(chordPcs(OPEN_CHORDS[name]))).toBe(notes))
  }
  it("los bajos son fundamental y quinta (o la nota pedida)", () => {
    const N = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    for (const [chord, [[s1, f1], [s2, f2]]] of Object.entries(BASS)) {
      const root = N[(GUITAR_TUNING_MIDI[s1] + f1) % 12]
      expect(chord.startsWith(root), `${chord}: bajo ${root}`).toBe(true)
      const alt = (GUITAR_TUNING_MIDI[s2] + f2 - (GUITAR_TUNING_MIDI[s1] + f1) + 120) % 12
      expect([7, 5], `${chord}: el bajo alternado debe ser la 5ª`).toContain(alt)
    }
  })
})

describe("técnicas de golpe", () => {
  const p = (id: string) => ALL_PATTERNS.find(x => x.id === id)!
  it("el empuje toca el acorde del compás siguiente", () => {
    expect(chordAt(p("kiko-251"), 15, 0)).toBe("A9")
    expect(chordAt(p("kiko-251"), 0, 0)).toBe("Em7·")
    // «anticipación en la «a» del 4»: también en los stabs (es el ejemplo de la lección de síncopa)
    expect(chordAt(p("kiko-stabs"), 15, 0)).toBe("A9")
    expect(chordAt(p("kiko-stabs"), 15, 1)).toBe("Em9")
  })
  it("todo patrón que dice anticipar el acorde siguiente tiene push", () => {
    for (const x of ALL_PATTERNS) {
      if (!/anticipación|empuj/.test(x.desc + x.tip) || (x.chords ?? []).length < 2) continue
      expect(x.push?.length, x.id).toBeGreaterThan(0)
    }
  })
  it("si el 1 «no se vuelve a tocar», es silencio, salvo en la primera vuelta (no hay anticipación previa)", () => {
    for (const x of ALL_PATTERNS.filter(x => /no se vuelve a tocar/.test(x.tip))) {
      expect(x.strokes[0], x.id).toBe("-")
      expect(x.push, x.id).toContain(x.strokes.length - 1)
      expect(strokeAt(x, 0, 0), `${x.id}: primera vuelta`).toBe("D")
      expect(strokeAt(x, 0, 1), `${x.id}: compás 2`).toBe("-")
    }
    expect(ALL_PATTERNS.filter(x => /no se vuelve a tocar/.test(x.tip)).map(x => x.id)).toContain("kiko-251")
  })
  it("los riffs por golpe usan su propio acorde", () => {
    expect(chordAt(p("kiko-octavas"), 6, 0)).toBe("8vaC")
  })
})

describe("guía, teoría y voicings", () => {
  const ids = new Set(ALL_PATTERNS.map(x => x.id))
  it("la guía por género apunta a patrones reales", () => {
    for (const g of GENRE_GUIDE) for (const id of g.patterns) expect(ids.has(id), `${g.genre} → ${id}`).toBe(true)
  })
  it("la teoría apunta a patrones reales", () => {
    for (const t of THEORY) for (const id of t.demos) expect(ids.has(id), `${t.id} → ${id}`).toBe(true)
  })
  it("cada voicing de la galería tiene digitación coherente con sus trastes", () => {
    for (const c of CATEGORIES) for (const v of c.voicings ?? []) {
      const fr = OPEN_CHORDS[v], fi = STYLE_VOICINGS[v]?.fingers
      expect(fr && fi, v).toBeTruthy()
      fr.forEach((f, i) => expect(f > 0, `${v} cuerda ${i}`).toBe(fi[i] > 0))
    }
  })
})

// Nombre de cada golpe en semicorcheas: "1", "e1", "+1", "a1"…
const pos16 = (i: number) => (i % 4 === 0 ? "" : ["", "e", "+", "a"][i % 4]) + (Math.floor(i / 4) + 1)
const accents = (x: { strokes: string[] }) => x.strokes.flatMap((s, i) => "DU".includes(s) ? [pos16(i)] : [])

describe("los textos describen el patrón que suena", () => {
  const p = (id: string) => ALL_PATTERNS.find(x => x.id === id)!

  it("descenso IV–iii–ii–I: acentos en el 1, el 2 y la «a» del 2 y del 4", () => {
    const x = p("kiko-descenso")
    expect(x.tip).toContain("el 1, el 2 y la «a» del 2 y del 4")
    expect(accents(x)).toEqual(["1", "2", "a2", "a4"])
  })

  it("descenso IV–iii–ii–I: lo que baja por grados es lo que el texto dice", () => {
    const x = p("kiko-descenso")
    const BASE = [40, 45, 50, 55, 59, 64]
    const sounding = (c: string) => OPEN_CHORDS[c].flatMap((f, i) => f >= 0 ? [BASE[i] + f] : [])
    const byStep = (ns: number[], mod = Infinity) =>
      ns.slice(1).every((n, i) => { const d = mod === 12 ? (ns[i] - n + 12) % 12 : ns[i] - n; return d === 1 || d === 2 })
    const tops = x.chords!.map(c => Math.max(...sounding(c)))         // C4 G4 F4 D4: no bajan por grados
    const roots = x.chords!.map(c => sounding(c)[0])                  // Fa Mi Re Do (como funciones armónicas)
    if (/nota aguda[^.]*baja por grados/.test(x.tip)) expect(byStep(tops), `notas agudas ${tops}`).toBe(true)
    if (/fundamentales/.test(x.tip)) expect(byStep(roots, 12), `fundamentales ${roots}`).toBe(true)
    expect(/fundamentales|nota aguda/.test(x.tip)).toBe(true)
  })

  it("disco: el texto nombra los acentos que suenan (uno cada 3 semicorcheas)", () => {
    const x = p("disco")
    const acc = accents(x)
    expect(acc).toEqual(["1", "a1", "+2", "e3", "4", "a4"])
    const spoken = acc.slice(0, 4).map(a => a.length === 1 ? a : `«${a[0]}»`).join(", ")
    expect(x.desc).toContain(spoken)
    expect(x.desc).toContain("cada 3 semicorcheas")
  })

  it("funk-pop estilo Kiko: el texto nombra los cinco stabs que suenan", () => {
    const x = ALL_PATTERNS.find(y => y.id === "kiko-scratch")!
    const NAMES = ["", "la «e»", "el «+»", "la «a»"]
    const stabs = x.strokes.flatMap((s, i) => "DU".includes(s) ? [i] : [])
    expect(stabs).toEqual([0, 3, 6, 11, 14])
    for (const i of stabs) {
      const beat = Math.floor(i / 4) + 1, sub = i % 4
      expect(x.desc, `falta el stab del golpe ${i}`).toContain(sub === 0 ? `en el ${beat}` : `${NAMES[sub]} del ${beat}`)
    }
  })
  it("hard rock: no dice ser el patrón pop si no tiene sus mismos golpes", () => {
    const hr = ALL_PATTERNS.find(y => y.id === "hard-rock")!, pop = ALL_PATTERNS.find(y => y.id === "pop")!
    expect(hr.strokes.slice(0, 7)).toEqual(pop.strokes.slice(0, 7))
    expect(hr.strokes[7]).toBe("-")
    expect(hr.desc).toMatch(/sin la última subida/)
  })
  it("el «descanso» de un pulso es silencio (no una bajada que resuena)", () => {
    for (const x of ALL_PATTERNS) {
      if (!/(descanso|silencio) en 2 y 4|un pulso de descanso/i.test(x.desc + " " + x.tip)) continue
      const spb = x.subsPerBeat
      for (const beat of [1, 3]) {
        expect(x.strokes.slice(beat * spb, (beat + 1) * spb).join(""), `${x.id}: pulso ${beat + 1}`).toBe("-".repeat(spb))
      }
    }
  })

  it("la lección de acentos solo pone en el contratiempo patrones que tocan en el «+»", () => {
    const body = THEORY.find(t => t.id === "acentos")!.body.join(" ")
    const m = body.match(/En el contratiempo[^:]*:([^.]+)\./)
    expect(m).toBeTruthy()
    const genres = m![1].split(/,| y /).map(g => g.trim().toLowerCase()).filter(Boolean)
    for (const g of genres) {
      const x = ALL_PATTERNS.find(y => y.id === g)
      if (!x) continue
      const hits = x.strokes.flatMap((s, i) => s !== "-" ? [i] : [])
      expect(hits.every(i => i % x.subsPerBeat !== 0), `${g} toca en ${hits}`).toBe(true)
    }
  })

  it("bossa: con el pulgar en 1 y 3, el tempo es el real (el pulgar a 55–75 por minuto)", () => {
    const x = p("bossa")
    const thumbPerMin = x.bpmHint / 2
    expect(thumbPerMin).toBeGreaterThanOrEqual(55)
    expect(thumbPerMin).toBeLessThanOrEqual(75)
    const g = GENRE_GUIDE.find(y => y.genre === "Bossa nova")!
    const [lo, hi] = g.bpm.split("–").map(Number)
    expect(x.bpmHint).toBeGreaterThanOrEqual(lo)
    expect(x.bpmHint).toBeLessThanOrEqual(hi)
  })

  it("bossa: la banda toca la clave de bossa (semicorcheas 0, 3, 6, 10, 13), no la de son", () => {
    expect(grooveFor(p("bossa")).drums.R!.map(b => b * 4)).toEqual([0, 3, 6, 10, 13])
  })
})

describe("compases compuestos y pulsos del click", () => {
  const p = (id: string) => ALL_PATTERNS.find(x => x.id === id)!
  const pulses = (x: ReturnType<typeof p>) => x.strokes.flatMap((_, i) => clickAt(x, i) ? [i] : [])

  it("huapango: el click marca 1 · · 2 · · | 1 · 2 · 3 · (6/8 + 3/4)", () => {
    const x = p("huapango")
    expect(pulses(x)).toEqual([0, 3, 6, 8, 10])
    expect(x.strokes.flatMap((_, i) => clickAt(x, i) === "accent" ? [i] : [])).toEqual([0, 6])
  })

  it("sin conteo propio, el click va en cada pulso y el 1 lleva acento", () => {
    const x = p("pop16")
    expect(pulses(x)).toEqual([0, 4, 8, 12])
    expect(clickAt(x, 0)).toBe("accent")
  })

  it("en x/8 el conteo del visor es el del consejo («UNO-dos-tres, DOS-dos-tres»)", () => {
    const WORD: Record<string, string> = { "1": "UNO", "2": "DOS", "3": "TRES" }
    for (const x of ALL_PATTERNS.filter(y => /\/8/.test(y.timeSignature))) {
      expect(x.countLabels, x.id).toBeDefined()
      const spoken = x.countLabels!.map(l => WORD[l] ?? l).join("-")
      const fromTip = [...x.tip.matchAll(/«([^»]+-[^»]+)»/g)].map(m => m[1].replace(/,\s*/g, "-")).join("-")
      expect(spoken, x.id).toBe(fromTip)
    }
  })

  // «Balada 6/8» tenía los mismos golpes que «Vals 3/4» (D - D U D U): las bajadas completas en
  // las corcheas 1, 3 y 5 marcan tres pulsos, mientras el click y la banda marcan dos.
  it("en 6/8 los golpes fuertes van solo en los dos pulsos (corcheas 1 y 4), no como en el vals", () => {
    for (const x of ALL_PATTERNS.filter(y => y.timeSignature === "6/8")) {
      const strong = x.strokes.flatMap((s, i) => "DUBP".includes(s) ? [i] : [])
      expect(strong, x.id).toEqual(pulses(x))
      expect(pulses(x), x.id).toEqual([0, 3])
    }
    expect(p("seis-octavos").strokes).not.toEqual(p("vals").strokes)
    // la mitad en 6/8 del huapango sigue el mismo criterio
    expect(p("huapango").strokes.slice(0, 6).flatMap((s, i) => "DU".includes(s) ? [i] : [])).toEqual([0, 3])
  })

  it("6/8 no se llama tresillos: la división en tres es la natural del compás compuesto", () => {
    for (const t of THEORY) for (const para of t.body) {
      expect(/[Tt]resillos[^.]*6\/8/.test(para), `${t.id}: ${para}`).toBe(false)
    }
  })
})
