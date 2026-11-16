// Scales, intervals, modes — core music theory data
export const NOTE_NAMES      = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]
export const NOTE_NAMES_FLAT = ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"]

export const GUITAR_TUNING  = [4, 9, 2, 7, 11, 4]
// Absolute MIDI note of each open string (low E2 → high e4) — use this for
// fret-to-pitch math. GUITAR_TUNING above is pitch *class* only (0-11, for
// note-name lookups) and is missing the octave, so `40 + GUITAR_TUNING[i]`
// is NOT a valid open-string pitch except for string 0.
export const GUITAR_TUNING_MIDI = [40, 45, 50, 55, 59, 64]
export const STRING_LABELS  = ["E", "A", "D", "G", "B", "e"]

// Default spelling of each semitone as a degree. Only a fallback: semitone 6 is #4 in
// Lidia and b5 in Locria, so scales carry their own spelled `degrees`.
export const DEGREE_SYMBOLS  = ["1", "b2", "2", "b3", "3", "4", "b5", "5", "b6", "6", "b7", "7"]
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11]

// Refined degree palette — same chroma/lightness, hue-rotated. Indexed by degree
// number (1 → index 0), so the 5th is violet in every scale; see degreeColor().
export const DEGREE_COLORS = [
  "oklch(0.80 0.15 70)",   // I  amber (root)
  "oklch(0.78 0.12 240)",  // ii sky
  "oklch(0.80 0.14 150)",  // iii emerald
  "oklch(0.80 0.14 350)",  // IV rose
  "oklch(0.78 0.14 295)",  // V  violet
  "oklch(0.80 0.14 40)",   // vi orange
  "oklch(0.80 0.13 195)",  // vii teal
]

export const DEGREE_LABELS = ["I", "II", "III", "IV", "V", "VI", "VII"]

export type ScaleGroup = "major" | "minor" | "pentatonic" | "blues" | "mode" | "exotic"
// `degrees` spells the formula, one degree per interval ("#4" in Lidia, "b5" in Blues Menor).
// It drives every label and color, so it must name exactly the semitones in `intervals`.
export type ScaleType = { name: string; intervals: number[]; degrees: string[]; group: ScaleGroup }

export const SCALE_TYPES: ScaleType[] = [
  { name: "Mayor",                intervals: [0, 2, 4, 5, 7, 9, 11],     degrees: ["1", "2", "3", "4", "5", "6", "7"],             group: "major" },
  { name: "Menor Natural",        intervals: [0, 2, 3, 5, 7, 8, 10],     degrees: ["1", "2", "b3", "4", "5", "b6", "b7"],          group: "minor" },
  { name: "Menor Armónica",       intervals: [0, 2, 3, 5, 7, 8, 11],     degrees: ["1", "2", "b3", "4", "5", "b6", "7"],           group: "minor" },
  { name: "Menor Melódica",       intervals: [0, 2, 3, 5, 7, 9, 11],     degrees: ["1", "2", "b3", "4", "5", "6", "7"],            group: "minor" },
  { name: "Pentatónica Mayor",    intervals: [0, 2, 4, 7, 9],            degrees: ["1", "2", "3", "5", "6"],                       group: "pentatonic" },
  { name: "Pentatónica Menor",    intervals: [0, 3, 5, 7, 10],           degrees: ["1", "b3", "4", "5", "b7"],                     group: "pentatonic" },
  { name: "Blues Menor",          intervals: [0, 3, 5, 6, 7, 10],        degrees: ["1", "b3", "4", "b5", "5", "b7"],               group: "blues" },
  { name: "Blues Mayor",          intervals: [0, 2, 3, 4, 7, 9],         degrees: ["1", "2", "b3", "3", "5", "6"],                 group: "blues" },
  { name: "Dórica",               intervals: [0, 2, 3, 5, 7, 9, 10],     degrees: ["1", "2", "b3", "4", "5", "6", "b7"],           group: "mode" },
  { name: "Mixolidia",            intervals: [0, 2, 4, 5, 7, 9, 10],     degrees: ["1", "2", "3", "4", "5", "6", "b7"],            group: "mode" },
  { name: "Frigia",               intervals: [0, 1, 3, 5, 7, 8, 10],     degrees: ["1", "b2", "b3", "4", "5", "b6", "b7"],         group: "mode" },
  { name: "Lidia",                intervals: [0, 2, 4, 6, 7, 9, 11],     degrees: ["1", "2", "3", "#4", "5", "6", "7"],            group: "mode" },
  { name: "Locria",               intervals: [0, 1, 3, 5, 6, 8, 10],     degrees: ["1", "b2", "b3", "4", "b5", "b6", "b7"],        group: "mode" },
  { name: "Frigia Dominante",     intervals: [0, 1, 4, 5, 7, 8, 10],     degrees: ["1", "b2", "3", "4", "5", "b6", "b7"],          group: "exotic" },
  { name: "Dominante Disminuida", intervals: [0, 1, 3, 4, 6, 7, 9, 10],  degrees: ["1", "b2", "#2", "3", "#4", "5", "6", "b7"],    group: "exotic" },
  { name: "Tonos Enteros",        intervals: [0, 2, 4, 6, 8, 10],        degrees: ["1", "2", "3", "#4", "#5", "b7"],               group: "exotic" },
]

export type ScaleInfo = { mood: string; description: string; improv: string }

export const SCALE_INFO: Record<string, ScaleInfo> = {
  "Mayor":                { mood: "Bright · Estable",     description: "Optimista, completamente resuelta — la base de la música occidental.",                improv: "Progresiones I–IV–V, melodías alegres." },
  "Menor Natural":        { mood: "Dark · Melancólico",   description: "Introspectiva, dramática — muy presente en el rock, el pop y la clásica.",          improv: "i–VI–III–VII, baladas, rock alternativo." },
  "Menor Armónica":       { mood: "Exotic · Tense",       description: "Menor con séptima mayor (sensible). Tensión dramática que resuelve a la tónica con fuerza.", improv: "Acordes V7 en tonalidades menores." },
  "Menor Melódica":       { mood: "Sofisticado · Jazz",   description: "Menor con sexta y séptima mayores. En clásica solo al subir; en jazz, igual al subir y al bajar.", improv: "Jazz sobre acordes m(maj7) y m6." },
  "Pentatónica Mayor":    { mood: "Open · Vocal",         description: "Cinco notas que suenan naturales sobre el acorde mayor de su tónica.",                 improv: "Country, pop, rock mayor. La más segura." },
  "Pentatónica Menor":    { mood: "Raw · Bluesy",         description: "Las cinco notas del rock y el blues. La más usada en guitarra eléctrica.",              improv: "Hendrix, Clapton, Page. Blues en I, IV, V." },
  "Blues Menor":          { mood: "Gritty · Soulful",     description: "Pentatónica menor con la nota azul (b5). El sabor del blues clásico.",                  improv: "El b5 como nota de paso entre 4 y 5." },
  "Blues Mayor":          { mood: "Sweet · Country",      description: "Pentatónica mayor con la nota azul (b3). El lado alegre del blues.",                    improv: "Country, southern rock. La b3 como nota de paso hacia la 3 (hammer-on o slide)." },
  "Dórica":               { mood: "Cool · Jazzístico",    description: "Menor con sexta elevada. Menos oscura, con sabor funky.",                                improv: "Carlos Santana. Acordes m7 estáticos." },
  "Mixolidia":            { mood: "Dominant · Funky",     description: "Mayor con séptima bemol. El sonido del rock clásico y el blues eléctrico.",             improv: "Acordes dominantes 7. SRV." },
  "Frigia":               { mood: "Tense · Flamenco",     description: "Tercer modo de la mayor. Oscuro e intenso, sabor mediterráneo o metal.",                improv: "Riffs de metal y flamenco. El b2 lo define." },
  "Lidia":                { mood: "Dreamy · Brillante",   description: "Mayor con cuarta aumentada. Etérea, cinematográfica.",                                   improv: "Maj7#11. Atmósferas flotantes." },
  "Locria":               { mood: "Unstable · Oscuro",    description: "Único modo griego con quinta disminuida. El más inestable, casi nunca suena en reposo.",         improv: "Acordes m7b5. Metal progresivo, ii en jazz." },
  "Frigia Dominante":     { mood: "Exotic · Neoclásico",  description: "Quinto modo de la menor armónica: una frigia con tercera mayor. Sabor árabe y flamenco.", improv: "Sobre el V7 de una tonalidad menor (E7 en La menor). Yngwie, metal neoclásico." },
  "Dominante Disminuida": { mood: "Tense · Simétrica",    description: "Disminuida semitono–tono. Simétrica: el patrón se repite cada 3 trastes.",              improv: "Acordes 7b9 y 13b9. Jazz, fusión y metal." },
  "Tonos Enteros":        { mood: "Floating · Simétrica", description: "Seis notas separadas por tonos. Simétrica: solo existen dos escalas distintas.",        improv: "Acordes 7#5 (aumentados). Debussy, Allan Holdsworth." },
}

export const MAJOR_TRIADS = [
  { quality: "maj", symbol: "" },  { quality: "min", symbol: "m" },
  { quality: "min", symbol: "m" }, { quality: "maj", symbol: "" },
  { quality: "maj", symbol: "" },  { quality: "min", symbol: "m" },
  { quality: "dim", symbol: "°" },
] as const

export const MINOR_TRIADS = [
  { quality: "min", symbol: "m" },  { quality: "dim", symbol: "°" },
  { quality: "maj", symbol: "" },   { quality: "min", symbol: "m" },
  { quality: "min", symbol: "m" },  { quality: "maj", symbol: "" },
  { quality: "maj", symbol: "" },
] as const

export function getScaleNotes(rootIdx: number, intervals: number[]): Set<number> {
  return new Set(intervals.map(i => (rootIdx + i) % 12))
}

export function getNoteName(semitone: number, preferFlat = false): string {
  return preferFlat ? NOTE_NAMES_FLAT[semitone % 12] : NOTE_NAMES[semitone % 12]
}

// "b3" → 3, "#4" → 4, "9" → 9
export const degreeNumber = (degree: string) => Number(degree.replace(/[b#]/g, ""))

const alteration = (s: string) => [...s].reduce((a, ch) => a + (ch === "#" ? 1 : ch === "b" ? -1 : 0), 0)

// Semitones above the root that a spelled degree names: "b3" → 3, "#4" → 6, "9" → 2
export function degreeSemitones(degree: string): number {
  return MAJOR_SCALE[(degreeNumber(degree) - 1) % 7] + alteration(degree)
}

export const degreeColor = (degree: string) => DEGREE_COLORS[(degreeNumber(degree) - 1) % 7]

// As an interval from the root, the 1st degree reads "R"
export const intervalLabel = (degree: string) => degree === "1" ? "R" : degree

// Degrees a 7-note scale can spell, one per letter. "b4" or "#3" (and "#6", "#7", "b1"…)
// would name a pitch that has its own degree: in C D Eb E G A Bb the E is the 3rd, not a "b4".
const SCALE_DEGREE_SPELLINGS = new Set(["1", "b2", "2", "#2", "b3", "3", "4", "#4", "b5", "5", "#5", "b6", "6", "b7", "7"])

// Spell bare intervals as degrees. A 7-note scale gets one degree per letter, so
// Lidia's semitone 6 is "#4" and Locria's is "b5". A 7-note set that only fits the
// letters by bending one into its neighbour (b3 and 3 together: C D Eb E G A Bb) is
// not a heptatonic scale and, like anything else, uses DEGREE_SYMBOLS.
export function spellDegrees(intervals: number[]): string[] {
  if (intervals.length === 7) {
    const alter = intervals.map((iv, i) => iv - MAJOR_SCALE[i])
    if (alter.every(a => Math.abs(a) <= 1)) {
      const spelled = alter.map((a, i) => (a < 0 ? "b" : a > 0 ? "#" : "") + (i + 1))
      if (spelled.every(d => SCALE_DEGREE_SPELLINGS.has(d))) return spelled
    }
  }
  return intervals.map(iv => DEGREE_SYMBOLS[((iv % 12) + 12) % 12])
}

// ─── Spelling ─────────────────────────────────────────────────────────────────
// Every degree takes its own letter (the 3rd of C is some kind of E, never D#),
// so C menor is C D Eb F G Ab Bb. Accidentals stay ASCII like the rest of the UI.

// Default name of each pitch class, as guitarists usually call them
export const ROOT_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
const ENHARMONIC: Record<number, string> = { 1: "Db", 3: "D#", 6: "Gb", 8: "G#", 10: "A#" }
const LETTERS   = "CDEFGAB"

export const notePc = (name: string) => (MAJOR_SCALE[LETTERS.indexOf(name[0])] + alteration(name.slice(1)) + 12) % 12

export function spellNote(rootName: string, degree: string): string {
  const letter = LETTERS[(LETTERS.indexOf(rootName[0]) + degreeNumber(degree) - 1) % 7]
  let diff = (notePc(rootName) + degreeSemitones(degree) - MAJOR_SCALE[LETTERS.indexOf(letter)]) % 12
  diff = ((diff + 18) % 12) - 6   // −6…5: how far the target sits from the bare letter
  return letter + (diff > 0 ? "#".repeat(diff) : "b".repeat(-diff))
}

export const spellScale = (rootName: string, degrees: string[]) => degrees.map(d => spellNote(rootName, d))

// Accepts "Bb", "B♭", "F𝄪", "B𝄫"…: the UI mixes ASCII and Unicode accidentals
const asciiNote = (n: string) => n.replace(/𝄪/g, "##").replace(/𝄫/g, "bb").replace(/♯/g, "#").replace(/♭/g, "b")

/** Degree of an already spelled note above a spelled root, read from the letters:
 *  over C, E is "3" and Eb "b3" (never "b4"); over B, D# is "3" and over C, D# is "#2". */
export function degreeOf(rootName: string, note: string): string {
  const r = asciiNote(rootName), x = asciiNote(note)
  const n = (LETTERS.indexOf(x[0]) - LETTERS.indexOf(r[0]) + 7) % 7 + 1
  const a = ((notePc(x) - notePc(r) - MAJOR_SCALE[n - 1]) % 12 + 18) % 12 - 6
  return (a > 0 ? "#".repeat(a) : "b".repeat(-a)) + n
}

/** Degree of each note of a set from its spelled names (noteNames[i] goes with intervals[i]):
 *  the letters decide, so C D Eb E G A Bb reads 1 2 b3 3 5 6 b7 and the label always agrees
 *  with the note shown. Without names, or without the root among them, spellDegrees. */
export function degreesFromNames(intervals: number[], noteNames?: string[]): string[] {
  const r = intervals.findIndex(iv => ((iv % 12) + 12) % 12 === 0)
  if (!noteNames || noteNames.length !== intervals.length || r < 0) return spellDegrees(intervals)
  return noteNames.map(n => degreeOf(noteNames[r], n))
}

/** A spelled note as it is said in Spanish, for screen readers: "F##" → "Fa doble sostenido". */
export function spokenNote(note: string): string {
  const x = asciiNote(note)
  const name = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"][LETTERS.indexOf(x[0])] ?? x[0]
  const acc  = { "#": " sostenido", "##": " doble sostenido", b: " bemol", bb: " doble bemol" }[x.slice(1)] ?? ""
  return name + acc
}

// A double accidental counts as many single ones: reading Fx is far harder than F#
const accidentalCost = (notes: string[]) => notes.reduce((n, x) => n + (x.length - 1) ** 2 * (x.length > 2 ? 5 : 1), 0)

// Name the root so the scale or chord reads with the fewest accidentals; a tie keeps
// the default name. C# Mayor (7 #) becomes Db Mayor (5 b); C# menor (4 #) stays.
export function bestRootName(pc: number, degrees: string[]): string {
  const name = ROOT_NAMES[((pc % 12) + 12) % 12], alt = ENHARMONIC[((pc % 12) + 12) % 12]
  if (!alt) return name
  return accidentalCost(spellScale(alt, degrees)) < accidentalCost(spellScale(name, degrees)) ? alt : name
}

// "F##" → "G", "Bbb" → "A", "E##" → "F#"; single accidentals are left alone
export function plainEnharmonic(note: string): string {
  if (note.length < 3) return note
  const pc = notePc(note), natural = MAJOR_SCALE.indexOf(pc)
  if (natural >= 0) return LETTERS[natural]
  return note.endsWith("#") ? NOTE_NAMES[pc] : NOTE_NAMES_FLAT[pc]
}

// A scale on pitch class `pc`, spelled. Blues scales take their root name from their
// pentatonic (Eb blues, not D#), and the double accidentals that only blues and
// symmetric scales can still produce are written as the plain enharmonic (Eb blues:
// A, not Bbb). 5- and 7-note scales are never rewritten: one letter per degree.
// Harmonic and melodic minor keep the name of the natural minor on the same note, as in
// any textbook: G# menor armónica = G# A# B C# D# E F## (the leading tone is a double
// sharp), not Ab Bb Cb Db Eb Fb G, a key that doesn't exist (7 flats plus Fb).
export function spellScaleOn(pc: number, scale: ScaleType): { root: string; notes: string[] } {
  const nameFrom = scale.group === "blues" ? bluesParent(scale)
    : scale.group === "minor" ? SCALE_TYPES.find(s => s.name === "Menor Natural")!
    : scale
  const root  = bestRootName(pc, nameFrom.degrees)
  const notes = spellScale(root, scale.degrees)
  const n = scale.intervals.length
  return { root, notes: n === 5 || n === 7 ? notes : notes.map(plainEnharmonic) }
}

/** Order to list a scale's positions along the neck, lowest fret first. Each keeps its
 *  shape number (Pos. 1 = the shape that starts on the root on the low E), so in E major
 *  pentatonic, whose Pos. 1 doesn't fit at the nut and sits at frets 11–14, the list reads
 *  Pos. 2 (1–5), 3, 4, 5, 1 instead of jumping from fret 11 back to fret 1. */
export function positionsByFret<P extends { startFret: number }>(positions: P[]): { pos: P; idx: number }[] {
  return positions.map((pos, idx) => ({ pos, idx })).sort((a, b) => a.pos.startFret - b.pos.startFret || a.idx - b.idx)
}

// ─── Positions on the neck ────────────────────────────────────────────────────
// Each position is the set of cells ("string-fret", low E = string 0) a hand plays
// without shifting. Pentatonics: the five boxes (2 notes per string). 7-note scales:
// three notes per string. Blues: their pentatonic box plus the blue note inside it.
// Symmetric scales fit neither, so they get a 4-fret window, one finger per fret.

export type ScalePosition = { label: string; startFret: number; endFret: number; cells: Set<string> }
export type PositionSystem = "box" | "3nps" | "blues" | "window"

export function positionSystem(scale: ScaleType): PositionSystem {
  if (scale.group === "blues") return "blues"
  if (scale.intervals.length === 5) return "box"
  if (scale.intervals.length === 7) return "3nps"
  return "window"
}

// The pentatonic a blues scale is built on (all of its notes are in the blues scale)
export const bluesParent = (scale: ScaleType) =>
  SCALE_TYPES.find(p => p.group === "pentatonic" && p.intervals.every(i => scale.intervals.includes(i)))!

const MAX_FRET = 24

// Climb the scale from `startDegree` on the low E, `perString` notes on each string
function npsCells(rootIdx: number, intervals: number[], startDegree: number, perString: number): [number, number][] {
  const base = GUITAR_TUNING_MIDI[0] + (rootIdx - GUITAR_TUNING[0] + 12) % 12
  const cells: [number, number][] = []
  for (let n = 0; n < 6 * perString; n++) {
    const k = startDegree + n
    const pitch = base + intervals[k % intervals.length] + 12 * Math.floor(k / intervals.length)
    const string = Math.floor(n / perString)
    cells.push([string, pitch - GUITAR_TUNING_MIDI[string]])
  }
  return cells
}

// Move a pattern by octaves until it fits the neck (0–24)
function fit(cells: [number, number][]): [number, number][] {
  const lo = Math.min(...cells.map(c => c[1])), hi = Math.max(...cells.map(c => c[1]))
  const shift = lo < 0 ? 12 : hi > MAX_FRET && lo >= 12 ? -12 : 0
  return shift ? cells.map(([s, f]) => [s, f + shift]) : cells
}

function toPosition(i: number, cells: [number, number][]): ScalePosition {
  const frets = cells.map(c => c[1])
  return { label: `Pos. ${i + 1}`, startFret: Math.min(...frets), endFret: Math.max(...frets), cells: new Set(cells.map(([s, f]) => `${s}-${f}`)) }
}

export function getScalePositions(rootIdx: number, scale: ScaleType): ScalePosition[] {
  const system = positionSystem(scale)
  if (system === "box" || system === "3nps") {
    const perString = system === "box" ? 2 : 3
    return scale.intervals.map((_, k) => toPosition(k, fit(npsCells(rootIdx, scale.intervals, k, perString))))
  }
  const pcs = new Set(scale.intervals.map(i => (rootIdx + i) % 12))
  const inRange = (lo: number, hi: number) => {
    const cells: [number, number][] = []
    for (let s = 0; s < 6; s++) for (let f = Math.max(0, lo); f <= Math.min(MAX_FRET, hi); f++)
      if (pcs.has((GUITAR_TUNING[s] + f) % 12)) cells.push([s, f])
    return cells
  }
  if (system === "blues") {
    // The box of the parent pentatonic, plus every blue note that falls inside its frets
    const parent = bluesParent(scale)
    return parent.intervals.map((_, k) => {
      const box = fit(npsCells(rootIdx, parent.intervals, k, 2))
      const lo = Math.min(...box.map(c => c[1])), hi = Math.max(...box.map(c => c[1]))
      const extra = inRange(lo, hi).filter(([s, f]) => !parent.intervals.includes(((GUITAR_TUNING[s] + f - rootIdx) % 12 + 12) % 12))
      return toPosition(k, [...box, ...extra])
    })
  }
  // Window: from each scale note on the low E, the four frets under one hand
  const rootFret = (rootIdx - GUITAR_TUNING[0] + 12) % 12
  return scale.intervals.map((iv, k) => {
    let start = rootFret + iv
    if (start + 3 > MAX_FRET) start -= 12
    return toPosition(k, inRange(start, start + 3))
  })
}
