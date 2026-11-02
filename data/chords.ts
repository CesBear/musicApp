import { GUITAR_TUNING, ROOT_NAMES } from "./scales"

export type Barre = { fret: number; from: number; to: number }

export type ChordVoicing = {
  frets:   number[]   // string 6→1 (low E to high e), -1=muted, 0=open
  fingers: number[]   // 0=none, 1=index, 2=mid, 3=ring, 4=pinky
  barre?:  Barre
  shape?:  string     // CAGED shape: "E" | "A" | "C" | "D" | "G"
  label?:  string     // custom label for triadic voicings
}

const s = (v: Omit<ChordVoicing,"shape">, shape: string): ChordVoicing => ({ ...v, shape })

// ─── E-shape generators (root on string 6 at fret p) ───────────────────────
const e     = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,2,1,0,0]:[p,p+2,p+2,p+1,p,p],       fingers: p===0?[0,2,3,1,0,0]:[1,3,4,2,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const em    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,2,0,0,0]:[p,p+2,p+2,p,p,p],           fingers: p===0?[0,2,3,0,0,0]:[1,3,4,1,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const e7    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,0,1,0,0]:[p,p+2,p,p+1,p,p],           fingers: p===0?[0,2,0,1,0,0]:[1,3,1,2,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const emaj7 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,1,1,0,0]:[p,p+2,p+1,p+1,p,p],         fingers: p===0?[0,3,1,2,0,0]:[1,4,2,3,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const em7   = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,0,0,0,0]:[p,p+2,p,p,p,p],             fingers: p===0?[0,2,0,0,0,0]:[1,2,1,1,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const esus4 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,2,2,0,0]:[p,p+2,p+2,p+2,p,p],         fingers: p===0?[0,1,2,3,0,0]:[1,2,3,4,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const esus2 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,4,4,0,0]:[p,p+2,p+4,p+4,p,p],         fingers: p===0?[0,1,3,4,0,0]:[1,2,4,4,1,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
// add9 y 6 con cejilla: el anular apoya plano en 5ª y 4ª (mismo traste, cuerdas vecinas)
const eadd9 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,2,1,0,2]:[p,p+2,p+2,p+1,p,p+2],       fingers: p===0?[0,2,3,1,0,4]:[1,3,3,2,1,4],       barre: p>0?{fret:p,from:0,to:4}:undefined })
const e6    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,2,1,2,0]:[p,p+2,p+2,p+1,p+2,p],       fingers: p===0?[0,2,3,1,4,0]:[1,3,3,2,4,1],       barre: p>0?{fret:p,from:0,to:5}:undefined })
const e9    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: p===0?[0,2,0,1,0,2]:[p,p+2,p,p+1,p,p+2],         fingers: p===0?[0,2,0,1,0,3]:[1,3,1,2,1,4],       barre: p>0?{fret:p,from:0,to:5}:undefined })

// ─── A-shape generators (root on string 5 at fret p) ───────────────────────
const a     = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+2,p+2,p],       fingers: p===0?[0,0,1,2,3,0]:[0,1,2,3,4,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const am    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+2,p+1,p],       fingers: p===0?[0,0,2,3,1,0]:[0,1,3,4,2,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const a7    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p,p+2,p],         fingers: p===0?[0,0,2,0,3,0]:[0,1,3,1,2,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const amaj7 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+1,p+2,p],       fingers: p===0?[0,0,3,1,4,0]:[0,1,3,2,4,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const am7   = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p,p+1,p],         fingers: p===0?[0,0,3,0,2,0]:[0,1,3,1,2,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const asus4 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+2,p+3,p],       fingers: p===0?[0,0,1,2,3,0]:[0,1,2,3,4,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const asus2 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+2,p,p],         fingers: p===0?[0,0,1,2,0,0]:[0,1,3,4,1,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const aadd9 = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+4,p+2,p],       fingers: p===0?[0,0,1,4,3,0]:[0,1,2,4,3,1],       barre: p>0?{fret:p,from:1,to:5}:undefined })
const a6    = (p: number): Omit<ChordVoicing,"shape"> => ({ frets: [-1,p,p+2,p+2,p+2,p+2],     fingers: p===0?[0,0,1,2,3,4]:[0,1,2,3,4,4],       barre: undefined })
// 9 con fundamental en la 5ª cuerda: R 3 b7 9 5 (x-3-2-3-3-3 = C9), anular en cejilla sobre G-B-e.
// La 3ª es la nota que no se puede omitir; la 5ª sí. Abierto: A9 = x02423; en el traste 1, Bb9 = x10111.
const a9    = (p: number): Omit<ChordVoicing,"shape"> =>
  p === 0 ? { frets: [-1,0,2,4,2,3], fingers: [0,0,1,4,2,3] }
  : p === 1 ? { frets: [-1,1,0,1,1,1], fingers: [0,1,0,2,3,4] }
  : { frets: [-1,p,p-1,p,p,p], fingers: [0,2,1,3,3,3], barre: { fret: p, from: 3, to: 5 } }

export type ChordType = "major"|"minor"|"dom7"|"maj7"|"m7"|"sus2"|"sus4"|"add9"|"6"|"9"

// Each chord has 2–3 voicings in ascending fret order (CAGED system).
// Shape labels: "E" = root on string 6 | "A" = root on string 5
//               "C" | "D" | "G" = open shapes named after their root chord
export const CHORD_VOICINGS: Record<string, Record<ChordType, ChordVoicing[]>> = {
  C: {
    major: [ s({frets:[-1,3,2,0,1,0],fingers:[0,3,2,0,1,0]},"C"),     s(a(3),"A"),     s(e(8),"E")  ],
    minor: [ s(am(3),"A"),    s(em(8),"E")  ],
    dom7:  [ s({frets:[-1,3,2,3,1,0],fingers:[0,3,2,4,1,0]},"C"),     s(a7(3),"A"),    s(e7(8),"E") ],
    maj7:  [ s({frets:[-1,3,2,0,0,0],fingers:[0,3,2,0,0,0]},"C"),     s(amaj7(3),"A"), s(emaj7(8),"E") ],
    m7:    [ s(am7(3),"A"),   s(em7(8),"E") ],
    sus2:  [ s(asus2(3),"A"), s(esus2(8),"E") ],
    sus4:  [ s(asus4(3),"A"), s(esus4(8),"E") ],
    add9:  [ s(aadd9(3),"A"), s(eadd9(8),"E") ],
    "6":   [ s(a6(3),"A"),    s(e6(8),"E")  ],
    "9":   [ s(a9(3),"A"),    s(e9(8),"E")  ],
  },
  "C#": {
    major: [ s(a(4),"A"),     s(e(9),"E")   ],
    minor: [ s(am(4),"A"),    s(em(9),"E")  ],
    dom7:  [ s(a7(4),"A"),    s(e7(9),"E")  ],
    maj7:  [ s(amaj7(4),"A"), s(emaj7(9),"E") ],
    m7:    [ s(am7(4),"A"),   s(em7(9),"E") ],
    sus2:  [ s(asus2(4),"A"), s(esus2(9),"E") ],
    sus4:  [ s(asus4(4),"A"), s(esus4(9),"E") ],
    add9:  [ s(aadd9(4),"A"), s(eadd9(9),"E") ],
    "6":   [ s(a6(4),"A"),    s(e6(9),"E")  ],
    "9":   [ s(a9(4),"A"),    s(e9(9),"E")  ],
  },
  D: {
    major: [ s({frets:[-1,-1,0,2,3,2],fingers:[0,0,0,1,3,2]},"D"),                      s(a(5),"A"),     s(e(10),"E") ],
    minor: [ s({frets:[-1,-1,0,2,3,1],fingers:[0,0,0,2,3,1]},"D"),                      s(am(5),"A"),    s(em(10),"E") ],
    dom7:  [ s({frets:[-1,-1,0,2,1,2],fingers:[0,0,0,2,1,3]},"D"),                      s(a7(5),"A"),    s(e7(10),"E") ],
    maj7:  [ s({frets:[-1,-1,0,2,2,2],fingers:[0,0,0,1,1,1],barre:{fret:2,from:3,to:5}},"D"), s(amaj7(5),"A") ],
    m7:    [ s({frets:[-1,-1,0,2,1,1],fingers:[0,0,0,2,1,1],barre:{fret:1,from:4,to:5}},"D"), s(am7(5),"A")   ],
    sus2:  [ s(asus2(5),"A"), s(esus2(10),"E") ],
    sus4:  [ s(asus4(5),"A"), s(esus4(10),"E") ],
    add9:  [ s(aadd9(5),"A"), s(eadd9(10),"E") ],
    "6":   [ s(a6(5),"A"),    s(e6(10),"E")  ],
    "9":   [ s(a9(5),"A"),    s(e9(10),"E")  ],
  },
  Eb: {
    major: [ s(a(6),"A"),     s(e(11),"E")  ],
    minor: [ s(am(6),"A"),    s(em(11),"E") ],
    dom7:  [ s(a7(6),"A"),    s(e7(11),"E") ],
    maj7:  [ s(amaj7(6),"A"), s(emaj7(11),"E") ],
    m7:    [ s(am7(6),"A"),   s(em7(11),"E") ],
    sus2:  [ s(asus2(6),"A"), s(esus2(11),"E") ],
    sus4:  [ s(asus4(6),"A"), s(esus4(11),"E") ],
    add9:  [ s(aadd9(6),"A"), s(eadd9(11),"E") ],
    "6":   [ s(a6(6),"A"),    s(e6(11),"E") ],
    "9":   [ s(a9(6),"A"),    s(e9(11),"E") ],
  },
  E: {
    major: [ s(e(0),"E"),     s(a(7),"A")   ],
    minor: [ s(em(0),"E"),    s(am(7),"A")  ],
    dom7:  [ s(e7(0),"E"),    s(a7(7),"A")  ],
    maj7:  [ s(emaj7(0),"E"), s(amaj7(7),"A") ],
    m7:    [ s(em7(0),"E"),   s(am7(7),"A") ],
    sus2:  [ s(esus2(0),"E"), s(asus2(7),"A") ],
    sus4:  [ s(esus4(0),"E"), s(asus4(7),"A") ],
    add9:  [ s(eadd9(0),"E"), s(aadd9(7),"A") ],
    "6":   [ s(e6(0),"E"),    s(a6(7),"A")  ],
    "9":   [ s(e9(0),"E"),    s(a9(7),"A")  ],
  },
  F: {
    major: [ s(e(1),"E"),     s(a(8),"A")   ],
    minor: [ s(em(1),"E"),    s(am(8),"A")  ],
    dom7:  [ s(e7(1),"E"),    s(a7(8),"A")  ],
    maj7:  [ s(emaj7(1),"E"), s(amaj7(8),"A") ],
    m7:    [ s(em7(1),"E"),   s(am7(8),"A") ],
    sus2:  [ s(esus2(1),"E"), s(asus2(8),"A") ],
    sus4:  [ s(esus4(1),"E"), s(asus4(8),"A") ],
    add9:  [ s(eadd9(1),"E"), s(aadd9(8),"A") ],
    "6":   [ s(e6(1),"E"),    s(a6(8),"A")  ],
    "9":   [ s(e9(1),"E"),    s(a9(8),"A")  ],
  },
  "F#": {
    major: [ s(e(2),"E"),     s(a(9),"A")   ],
    minor: [ s(em(2),"E"),    s(am(9),"A")  ],
    dom7:  [ s(e7(2),"E"),    s(a7(9),"A")  ],
    maj7:  [ s(emaj7(2),"E"), s(amaj7(9),"A") ],
    m7:    [ s(em7(2),"E"),   s(am7(9),"A") ],
    sus2:  [ s(esus2(2),"E"), s(asus2(9),"A") ],
    sus4:  [ s(esus4(2),"E"), s(asus4(9),"A") ],
    add9:  [ s(eadd9(2),"E"), s(aadd9(9),"A") ],
    "6":   [ s(e6(2),"E"),    s(a6(9),"A")  ],
    "9":   [ s(e9(2),"E"),    s(a9(9),"A")  ],
  },
  G: {
    major: [ s({frets:[3,2,0,0,0,3],fingers:[2,1,0,0,0,3]},"G"),  s(e(3),"E"),     s(a(10),"A") ],
    minor: [ s(em(3),"E"),    s(am(10),"A") ],
    dom7:  [ s({frets:[3,2,0,0,0,1],fingers:[3,2,0,0,0,1]},"G"),  s(e7(3),"E"),    s(a7(10),"A") ],
    maj7:  [ s({frets:[3,2,0,0,0,2],fingers:[3,2,0,0,0,1]},"G"),  s(emaj7(3),"E"), s(amaj7(10),"A") ],
    m7:    [ s(em7(3),"E"),   s(am7(10),"A") ],
    sus2:  [ s(esus2(3),"E"), s(asus2(10),"A") ],
    sus4:  [ s(esus4(3),"E"), s(asus4(10),"A") ],
    add9:  [ s(eadd9(3),"E"), s(aadd9(10),"A") ],
    "6":   [ s(e6(3),"E"),    s(a6(10),"A") ],
    "9":   [ s(e9(3),"E"),    s(a9(10),"A") ],
  },
  Ab: {
    major: [ s(e(4),"E"),     s(a(11),"A")  ],
    minor: [ s(em(4),"E"),    s(am(11),"A") ],
    dom7:  [ s(e7(4),"E"),    s(a7(11),"A") ],
    maj7:  [ s(emaj7(4),"E"), s(amaj7(11),"A") ],
    m7:    [ s(em7(4),"E"),   s(am7(11),"A") ],
    sus2:  [ s(esus2(4),"E"), s(asus2(11),"A") ],
    sus4:  [ s(esus4(4),"E"), s(asus4(11),"A") ],
    add9:  [ s(eadd9(4),"E"), s(aadd9(11),"A") ],
    "6":   [ s(e6(4),"E"),    s(a6(11),"A") ],
    "9":   [ s(e9(4),"E"),    s(a9(11),"A") ],
  },
  A: {
    major: [ s(a(0),"A"),     s(e(5),"E")   ],
    minor: [ s(am(0),"A"),    s(em(5),"E")  ],
    dom7:  [ s(a7(0),"A"),    s(e7(5),"E")  ],
    maj7:  [ s(amaj7(0),"A"), s(emaj7(5),"E") ],
    m7:    [ s(am7(0),"A"),   s(em7(5),"E") ],
    sus2:  [ s(asus2(0),"A"), s(esus2(5),"E") ],
    sus4:  [ s(asus4(0),"A"), s(esus4(5),"E") ],
    add9:  [ s(aadd9(0),"A"), s(eadd9(5),"E") ],
    "6":   [ s(a6(0),"A"),    s(e6(5),"E")  ],
    "9":   [ s(a9(0),"A"),    s(e9(5),"E")  ],
  },
  Bb: {
    major: [ s(a(1),"A"),     s(e(6),"E")   ],
    minor: [ s(am(1),"A"),    s(em(6),"E")  ],
    dom7:  [ s(a7(1),"A"),    s(e7(6),"E")  ],
    maj7:  [ s(amaj7(1),"A"), s(emaj7(6),"E") ],
    m7:    [ s(am7(1),"A"),   s(em7(6),"E") ],
    sus2:  [ s(asus2(1),"A"), s(esus2(6),"E") ],
    sus4:  [ s(asus4(1),"A"), s(esus4(6),"E") ],
    add9:  [ s(aadd9(1),"A"), s(eadd9(6),"E") ],
    "6":   [ s(a6(1),"A"),    s(e6(6),"E")  ],
    "9":   [ s(a9(1),"A"),    s(e9(6),"E")  ],
  },
  B: {
    major: [ s(a(2),"A"),     s(e(7),"E")   ],
    minor: [ s(am(2),"A"),    s(em(7),"E")  ],
    dom7:  [ s(a7(2),"A"),    s(e7(7),"E")  ],
    maj7:  [ s(amaj7(2),"A"), s(emaj7(7),"E") ],
    m7:    [ s(am7(2),"A"),   s(em7(7),"E") ],
    sus2:  [ s(asus2(2),"A"), s(esus2(7),"E") ],
    sus4:  [ s(asus4(2),"A"), s(esus4(7),"E") ],
    add9:  [ s(aadd9(2),"A"), s(eadd9(7),"E") ],
    "6":   [ s(a6(2),"A"),    s(e6(7),"E")  ],
    "9":   [ s(a9(2),"A"),    s(e9(7),"E")  ],
  },
}

// degrees: la fórmula deletreada (decide los nombres de las notas: C# 9 → D#, no Eb).
// add9 y 6 son acordes con nota añadida, no extendidos: no tienen 7ª.
export const CHORD_TYPES: { label: string; type: ChordType; symbol: string; description: string; degrees: string[]; group: string }[] = [
  { label: "Mayor",  type: "major", symbol: "",      description: "1 · 3 · 5",          degrees: ["1", "3", "5"],             group: "tríadas" },
  { label: "Menor",  type: "minor", symbol: "m",     description: "1 · b3 · 5",         degrees: ["1", "b3", "5"],            group: "tríadas" },
  { label: "sus2",   type: "sus2",  symbol: "sus2",  description: "1 · 2 · 5",          degrees: ["1", "2", "5"],             group: "tríadas" },
  { label: "sus4",   type: "sus4",  symbol: "sus4",  description: "1 · 4 · 5",          degrees: ["1", "4", "5"],             group: "tríadas" },
  { label: "add9",   type: "add9",  symbol: "add9",  description: "1 · 3 · 5 · 9",      degrees: ["1", "3", "5", "9"],        group: "añadidas" },
  { label: "6",      type: "6",     symbol: "6",     description: "1 · 3 · 5 · 6",      degrees: ["1", "3", "5", "6"],        group: "añadidas" },
  { label: "Dom 7",  type: "dom7",  symbol: "7",     description: "1 · 3 · 5 · b7",     degrees: ["1", "3", "5", "b7"],       group: "séptimas" },
  { label: "Maj 7",  type: "maj7",  symbol: "maj7",  description: "1 · 3 · 5 · 7",      degrees: ["1", "3", "5", "7"],        group: "séptimas" },
  { label: "min 7",  type: "m7",    symbol: "m7",    description: "1 · b3 · 5 · b7",    degrees: ["1", "b3", "5", "b7"],      group: "séptimas" },
  { label: "9",      type: "9",     symbol: "9",     description: "1 · 3 · 5 · b7 · 9", degrees: ["1", "3", "5", "b7", "9"],  group: "extendidos" },
]

export const ROOT_NOTES = ROOT_NAMES

export function rootToIdx(root: string): number {
  const i = ROOT_NOTES.indexOf(root)
  return i >= 0 ? i : 0
}

// Dedos para una forma sin cejilla: por traste, del más bajo al más alto (índice atrás);
// en el mismo traste, la cuerda más grave lleva el dedo menor. Al aire o muteada: 0.
export function fingersByFret(frets: number[]): number[] {
  const order = frets.map((f, s) => [f, s]).filter(([f]) => f > 0).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const fingers = new Array(frets.length).fill(0)
  order.forEach(([, s], i) => { fingers[s] = i + 1 })
  return fingers
}

// Tríadas cerradas en grupos de tres cuerdas vecinas. Cuerdas numeradas como en
// guitarra: 1 = e aguda … 6 = E grave (índice 0 = E grave en este código).
export const TRIAD_STRING_SETS: { name: string; strings: [number, number, number] }[] = [
  { name: "Cuerdas 1–3", strings: [3, 4, 5] },
  { name: "Cuerdas 2–4", strings: [2, 3, 4] },
  { name: "Cuerdas 3–5", strings: [1, 2, 3] },
  { name: "Cuerdas 4–6", strings: [0, 1, 2] },
]
const INV_LABELS = ["Fundamental", "1ª inv", "2ª inv"]

export function computeTriads(rootIdx: number, quality: "major" | "minor"): ChordVoicing[] {
  const TUNING = [40, 45, 50, 55, 59, 64]
  const third  = quality === "major" ? 4 : 3
  const T      = [rootIdx % 12, (rootIdx + third) % 12, (rootIdx + 7) % 12]
  const result: ChordVoicing[] = []
  for (const set of TRIAD_STRING_SETS.slice(0, 3)) {
    const group = set.strings
    for (let inv = 0; inv < 3; inv++) {
      const frets   = new Array(6).fill(-1)
      let prevPitch = TUNING[group[0]] - 1
      let valid = true
      for (let j = 0; j < 3; j++) {
        const s    = group[j]
        const open = TUNING[s]
        let fret   = (T[(inv + j) % 3] - open % 12 + 12) % 12
        let pitch  = open + fret
        while (pitch <= prevPitch) { fret += 12; pitch += 12 }
        if (fret > 12) { valid = false; break }
        frets[s] = fret; prevPitch = pitch
      }
      if (valid) result.push({ frets, fingers: fingersByFret(frets), label: `${set.name} · ${INV_LABELS[inv]}` })
    }
  }
  return result
}

// ─── Tríadas (página Tríadas) ─────────────────────────────────────────────────

export type TriadQuality = "major" | "minor" | "dim" | "aug"
export type Inversion = 0 | 1 | 2   // 0 = fundamental en el bajo, 1 = 3ª, 2 = 5ª

export const TRIAD_QUALITIES: { label: string; value: TriadQuality; intervals: [number, number, number]; degrees: [string, string, string]; symbol: string }[] = [
  { label: "Mayor",      value: "major", intervals: [0, 4, 7], degrees: ["1", "3", "5"],   symbol: ""  },
  { label: "Menor",      value: "minor", intervals: [0, 3, 7], degrees: ["1", "b3", "5"],  symbol: "m" },
  { label: "Disminuida", value: "dim",   intervals: [0, 3, 6], degrees: ["1", "b3", "b5"], symbol: "°" },
  { label: "Aumentada",  value: "aug",   intervals: [0, 4, 8], degrees: ["1", "3", "#5"],  symbol: "+" },
]

export interface TriadShape {
  strings:   [number, number, number]  // de grave a aguda
  frets:     [number, number, number]  // traste en cada cuerda
  tones:     [number, number, number]  // qué nota de la tríada va en cada cuerda: 0 = fundamental, 1 = 3ª, 2 = 5ª
  inversion: Inversion
  id:        string
}

/** Todas las formas de la tríada en tres cuerdas, dentro de 5 trastes (hasta el 22). */
export function findTriadShapes(root: number, intervals: [number, number, number], strings: [number, number, number]): TriadShape[] {
  const sorted = [...strings].sort((a, b) => a - b) as [number, number, number]
  const fretsFor = (iv: number, s: number) => {
    const out: number[] = []
    for (let f = ((root + iv - GUITAR_TUNING[s]) % 12 + 12) % 12; f <= 22; f += 12) out.push(f)
    return out
  }
  const shapes: TriadShape[] = []
  const seen = new Set<string>()
  const perms: [number, number, number][] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
  for (const tones of perms) {
    const options = sorted.map((s, i) => fretsFor(intervals[tones[i]], s))
    for (const f0 of options[0]) for (const f1 of options[1]) for (const f2 of options[2]) {
      if (Math.max(f0, f1, f2) - Math.min(f0, f1, f2) > 4) continue
      const id = `${f0}-${f1}-${f2}`
      if (seen.has(id)) continue
      seen.add(id)
      shapes.push({ strings: sorted, frets: [f0, f1, f2], tones, inversion: tones[0] as Inversion, id })
    }
  }
  return shapes.sort((a, b) => Math.min(...a.frets) - Math.min(...b.frets))
}
