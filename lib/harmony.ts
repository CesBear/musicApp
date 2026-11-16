// Armonía para Progresiones: la paleta de acordes de una tonalidad (diatónicos, con o
// sin 7ª, prestados y dominantes secundarias), sus notas, sus voicings y la escala
// recomendada para improvisar encima de cada uno. Sin dependencias de audio ni de UI.
import { NOTE_NAMES, NOTE_NAMES_FLAT, spellDegrees, spellScale, spellNote, plainEnharmonic, notePc, degreeOf } from "@/data/scales"
import { CIRCLE_NOTES, keyScaleNotes } from "@/data/circle"
import { CHORD_VOICINGS, computeTriads, type ChordVoicing } from "@/data/chords"

export type Mode = "major" | "minor"
export type ChordQuality = "major" | "minor" | "dim" | "maj7" | "m7" | "7" | "m7b5"
export type ChordGroup = "diatonic" | "borrowed" | "secondary"
export type Func = "T" | "S" | "D" | "color"

export interface ImprovScale { rootIdx: number; intervals: number[]; name: string }

export interface HarmonyChord {
  id:      string          // estable entre tonalidades: "d:2", "b:♭VII", "s:V/vi"
  degree:  string          // número romano: "ii", "♭VII", "V/vi"
  rootIdx: number
  quality: ChordQuality
  name:    string          // "Dm7", "B♭", "E7"
  group:   ChordGroup
  func:    Func
  tones:   number[]        // clases de altura: [fundamental, 3ª, 5ª, (7ª)]
  toneNames: string[]      // deletreadas por intervalo: E7 = E G♯ B D (nunca A♭)
  scale:   ImprovScale     // qué escala usar encima
  hint:    string          // por qué funciona esa escala
}

const FORMULA: Record<ChordQuality, number[]> = {
  major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6],
  maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], "7": [0, 4, 7, 10], m7b5: [0, 3, 6, 10],
}
const SUFFIX: Record<ChordQuality, string> = { major: "", minor: "m", dim: "°", maj7: "maj7", m7: "m7", "7": "7", m7b5: "m7♭5" }

export const SCALES = {
  ionian:     { name: "jónico (mayor)",      intervals: [0, 2, 4, 5, 7, 9, 11] },
  dorian:     { name: "dórico",               intervals: [0, 2, 3, 5, 7, 9, 10] },
  phrygian:   { name: "frigio",               intervals: [0, 1, 3, 5, 7, 8, 10] },
  lydian:     { name: "lidio",                intervals: [0, 2, 4, 6, 7, 9, 11] },
  mixolydian: { name: "mixolidio",            intervals: [0, 2, 4, 5, 7, 9, 10] },
  aeolian:    { name: "eólico (menor natural)", intervals: [0, 2, 3, 5, 7, 8, 10] },
  locrian:    { name: "locrio",               intervals: [0, 1, 3, 5, 6, 8, 10] },
  phrygDom:   { name: "frigio dominante (5º de la menor armónica)", intervals: [0, 1, 4, 5, 7, 8, 10] },
  majPent:    { name: "pentatónica mayor",    intervals: [0, 2, 4, 7, 9] },
  minPent:    { name: "pentatónica menor",    intervals: [0, 3, 5, 7, 10] },
} as const

export const chordTones = (rootIdx: number, q: ChordQuality) => FORMULA[q].map(i => (rootIdx + i) % 12)

// Deletreo: cada intervalo usa la letra que le toca (3ª = dos letras arriba, 5ª = cuatro, 7ª = seis)
const LETTERS = ["C", "D", "E", "F", "G", "A", "B"]
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]
const LETTER_STEPS: Record<number, number> = { 0: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 4, 9: 5, 10: 6, 11: 6 }
export function spellChord(rootName: string, q: ChordQuality): string[] {
  const rl = LETTERS.indexOf(rootName[0])
  // Cuenta cada alteración (B♭♭ = La, F♯♯ = Sol), en Unicode o ASCII
  const acc = [...rootName.slice(1)].reduce((a, ch) => a + (ch === "♯" || ch === "#" ? 1 : ch === "♭" || ch === "b" ? -1 : 0), 0)
  const rootPc = (LETTER_PC[rl] + acc + 12) % 12
  return FORMULA[q].map(iv => {
    const L = (rl + LETTER_STEPS[iv]) % 7
    let diff = (rootPc + iv - LETTER_PC[L] + 12) % 12
    if (diff > 6) diff -= 12
    return LETTERS[L] + (diff > 0 ? "♯".repeat(diff) : "♭".repeat(-diff))
  })
}

const preferFlat = (keyRoot: number, mode: Mode) => {
  // La armadura de la tonalidad mayor (o de la relativa mayor) decide sostenidos o bemoles
  const major = mode === "major" ? keyRoot : (keyRoot + 3) % 12
  return (CIRCLE_NOTES.find(c => c.rootIdx === major)?.sharps ?? 0) < 0
}
export const pcName = (pc: number, flat: boolean) => (flat ? NOTE_NAMES_FLAT : NOTE_NAMES)[((pc % 12) + 12) % 12].replace("b", "♭").replace("#", "♯")

// Las notas se calculan en ASCII ("Eb", "F#"), como en data/scales, y se muestran con ♭ y ♯
const toAscii = (n: string) => n.replace(/♯/g, "#").replace(/♭/g, "b")
/** "F#" → "F♯", "Bbb" → "B♭♭" (la letra nunca se toca: "Bb" no es "♭♭"). */
export const toUni = (n: string) => n[0] + n.slice(1).replace(/#/g, "♯").replace(/b/g, "♭")

/** Tónica como la escribe el círculo de quintas (Re♭ mayor, Re♯ menor), en ASCII. */
const tonicOf = (keyRoot: number, mode: Mode) => toAscii(pcName(keyRoot, preferFlat(keyRoot, mode)))

// La fundamental de un acorde sale de la letra de la tónica + el número del grado, nunca de
// una tabla cromática: en Fa♯ mayor el vii° es Mi♯° (Mi♯ Sol♯ Si), no Fa° (Fa La♭ Do♭).
// Una doble alteración (el ♭VI de Re♭ mayor sería Si𝄫) se escribe con su enarmónico (La).
export function degreeRoot(tonic: string, degree: string): { root: string; exact: string } {
  const exact = spellNote(toAscii(tonic), degree)
  return { root: plainEnharmonic(exact), exact }
}
const enharmonicNote = (r: { root: string; exact: string }) =>
  r.root === r.exact ? "" : ` Su nombre exacto sería ${toUni(r.exact)}; se escribe ${toUni(r.root)}, que suena igual.`

const MODE_NAMES_MAJOR = ["ionian", "dorian", "phrygian", "lydian", "mixolydian", "aeolian", "locrian"] as const
const MAJOR_DEGREES = [
  { roman: "I", deg: "1", tri: "major", sev: "maj7", func: "T" },
  { roman: "ii", deg: "2", tri: "minor", sev: "m7", func: "S" },
  { roman: "iii", deg: "3", tri: "minor", sev: "m7", func: "T" },
  { roman: "IV", deg: "4", tri: "major", sev: "maj7", func: "S" },
  { roman: "V", deg: "5", tri: "major", sev: "7", func: "D" },
  { roman: "vi", deg: "6", tri: "minor", sev: "m7", func: "T" },
  { roman: "vii°", deg: "7", tri: "dim", sev: "m7b5", func: "D" },
] as const
// Menor natural = modo eólico: los mismos acordes que la mayor relativa, empezando en el vi
const MINOR_DEGREES = [
  { roman: "i", deg: "1", tri: "minor", sev: "m7", func: "T", mode: "aeolian" },
  { roman: "ii°", deg: "2", tri: "dim", sev: "m7b5", func: "S", mode: "locrian" },
  { roman: "♭III", deg: "b3", tri: "major", sev: "maj7", func: "T", mode: "ionian" },
  { roman: "iv", deg: "4", tri: "minor", sev: "m7", func: "S", mode: "dorian" },
  { roman: "v", deg: "5", tri: "minor", sev: "m7", func: "D", mode: "phrygian" },
  { roman: "♭VI", deg: "b6", tri: "major", sev: "maj7", func: "S", mode: "lydian" },
  { roman: "♭VII", deg: "b7", tri: "major", sev: "7", func: "D", mode: "mixolydian" },
] as const

/** Función armónica de cada grado diatónico (la misma que pinta el círculo de quintas). */
export const DEGREE_FUNC: Record<Mode, Func[]> = {
  major: MAJOR_DEGREES.map(d => d.func),
  minor: MINOR_DEGREES.map(d => d.func),
}

// `root` ya deletreada (ASCII). El texto de ayuda puede depender de las notas del acorde.
function make(id: string, degree: string, root: string, quality: ChordQuality, group: ChordGroup, func: Func,
  scale: ImprovScale, hint: string | ((toneNames: string[]) => string)): HarmonyChord {
  const rootIdx = notePc(root)
  const toneNames = spellChord(toUni(root), quality)
  return { id, degree, rootIdx, quality, name: toUni(root) + SUFFIX[quality], group, func, tones: chordTones(rootIdx, quality), toneNames, scale,
    hint: typeof hint === "string" ? hint : hint(toneNames) }
}

// Escala sobre una fundamental ya deletreada (la del acorde o la tónica). Si así necesita dobles
// alteraciones se nombra con su enarmónico simple: el eólico prestado en Re♭ mayor sería
// Re♭ Mi♭ Fa♭ … Si𝄫, así que se escribe Do♯ eólico (las mismas notas).
const sc = (root: string, key: keyof typeof SCALES): ImprovScale => {
  const intervals = [...SCALES[key].intervals]
  const degrees = spellDegrees(intervals)
  const doubles = (r: string) => spellScale(r, degrees).some(n => /##|bb/.test(n))
  const pc = notePc(root)
  const name = doubles(root) ? [NOTE_NAMES[pc], NOTE_NAMES_FLAT[pc]].find(n => !doubles(n)) ?? root : root
  return { rootIdx: pc, intervals, name: `${toUni(name)} ${SCALES[key].name}` }
}
/** Si la escala se nombró desde el enarmónico de su fundamental, lo dice (Re♯7 → Mi♭ frigio dominante). */
const respelled = (root: string, s: ImprovScale) => {
  const r = s.name.split(" ")[0]
  return toAscii(r) === root ? "" : ` La escala se nombra desde ${r}, el enarmónico de ${toUni(root)}, para no escribirla con dobles alteraciones.`
}

/** Paleta de acordes de la tonalidad: 7 diatónicos + prestados + dominantes secundarias. */
export function palette(keyRoot: number, mode: Mode, sevenths: boolean): HarmonyChord[] {
  const tonic = tonicOf(keyRoot, mode)
  const on = (degree: string) => degreeRoot(tonic, degree).root
  const out: HarmonyChord[] = []
  // Dominante secundaria: el V7 del acorde que está en `target` (su 5ª, deletreada desde él)
  const secondary = (id: string, degree: string, target: string, scaleKey: keyof typeof SCALES, hint: (root: string, toneNames: string[]) => string) => {
    const root = degreeRoot(on(target), "5").root
    const s = sc(root, scaleKey)
    out.push(make(id, degree, root, "7", "secondary", "D", s, tn => hint(root, tn) + respelled(root, s)))
  }
  if (mode === "major") {
    MAJOR_DEGREES.forEach((d, i) => {
      const q = (sevenths ? d.sev : d.tri) as ChordQuality
      const modeKey = MODE_NAMES_MAJOR[i]
      const root = on(d.deg)
      out.push(make(`d:${i}`, sevenths ? d.roman.replace("°", "ø") : d.roman, root, q, "diatonic", d.func as Func,
        sc(root, modeKey), i === 0 ? "La escala de la tonalidad: todas las notas funcionan." : `Las notas de la tonalidad vistas desde ${toUni(root)} (${SCALES[modeKey].name}).`))
    })
    // Prestados de la tonalidad menor paralela: color «rock» y melancólico.
    // Como tríada (B♭ en Do) basta el mixolidio de la tónica; el B♭7 trae además el La♭,
    // que solo está en la menor natural paralela, de donde viene el acorde
    const borrowed = (id: string, degree: string, deg: string, q: ChordQuality, func: Func, scaleKey: keyof typeof SCALES, hint: string) => {
      const r = degreeRoot(tonic, deg), s = sc(tonic, scaleKey)
      out.push(make(id, degree, r.root, q, "borrowed", func, s, hint + enharmonicNote(r) + respelled(tonic, s)))
    }
    borrowed("b:♭VII", "♭VII", "b7", sevenths ? "7" : "major", "color", sevenths ? "aeolian" : "mixolydian",
      sevenths ? "Prestado de la menor paralela: menor natural de la tónica (incluye la 7ª del acorde)."
        : "Viene del modo mixolidio: sobre él, la escala de la tonalidad con la 7ª bajada (♭7).")
    borrowed("b:iv", "iv", "4", sevenths ? "m7" : "minor", "S", "aeolian", "Prestado de la menor paralela: usa la menor natural de la tónica (3ª, 6ª y 7ª bajadas).")
    borrowed("b:♭VI", "♭VI", "b6", sevenths ? "maj7" : "major", "S", "aeolian", "Prestado de la menor paralela: menor natural de la tónica.")
    borrowed("b:♭III", "♭III", "b3", sevenths ? "maj7" : "major", "T", "aeolian", "Prestado de la menor paralela: menor natural de la tónica.")
    // Dominantes secundarias: el V7 de cada acorde diatónico
    ;([["ii", "2", true], ["iii", "3", true], ["IV", "4", false], ["V", "5", false], ["vi", "6", true]] as const).forEach(([target, deg, minorTarget]) =>
      secondary(`s:V/${target}`, `V/${target}`, deg, minorTarget ? "phrygDom" : "mixolydian", (root, tn) => minorTarget
        ? `Lleva a un acorde menor: frigio dominante (la 3ª mayor ${tn[1]} es la nota que «tira»).`
        : `Lleva a un acorde mayor: mixolidio sobre ${toUni(root)}.`))
  } else {
    MINOR_DEGREES.forEach((d, i) => {
      const q = (sevenths ? d.sev : d.tri) as ChordQuality
      const root = on(d.deg)
      out.push(make(`d:${i}`, sevenths ? d.roman.replace("°", "ø") : d.roman, root, q, "diatonic", d.func as Func,
        sc(root, d.mode), i === 0 ? "La escala de la tonalidad: menor natural." : `Las notas de la tonalidad vistas desde ${toUni(root)} (${SCALES[d.mode].name}).`))
    })
    // Prestados: V mayor (de la menor armónica) y IV mayor (del dórico)
    const V = on("5"), sV = sc(V, "phrygDom")
    out.push(make("b:V", "V", V, sevenths ? "7" : "major", "borrowed", "D", sV,
      tn => `De la menor armónica: la sensible ${tn[1]} (3ª del V) resuelve a la tónica ${toUni(tonic)}, medio tono arriba.` + respelled(V, sV)))
    const sIV = sc(tonic, "dorian")
    out.push(make("b:IV", "IV", on("4"), sevenths ? "7" : "major", "borrowed", "S", sIV,
      "Del modo dórico: la tónica con la 6ª mayor (sonido Santana, funk)." + respelled(tonic, sIV)))
    secondary("s:V/iv", "V/iv", "4", "phrygDom", () => "La tónica vuelta dominante para ir al iv: frigio dominante.")
    secondary("s:V/♭III", "V/♭III", "b3", "mixolydian", () => "Es el ♭VII con 7ª: lleva al ♭III mayor. Mixolidio.")
  }
  return out
}

/** Escala general de la tonalidad y su pentatónica (la forma más fácil de empezar a improvisar). */
export function keyScales(keyRoot: number, mode: Mode): ImprovScale[] {
  const tonic = tonicOf(keyRoot, mode)
  return mode === "major"
    ? [sc(tonic, "majPent"), sc(tonic, "ionian")]
    : [sc(tonic, "minPent"), sc(tonic, "aeolian")]
}

export function keyName(keyRoot: number, mode: Mode) {
  return toUni(tonicOf(keyRoot, mode)) + (mode === "major" ? " mayor" : " menor")
}

// ─── Mapa del mástil ──────────────────────────────────────────────────────────

/** `root`: la fundamental desde la que se escribió el mapa (ASCII); puede ser el enarmónico del nombre de la escala. */
export interface FretboardMap { intervals: number[]; noteNames: string[]; degrees: string[]; root: string }

/**
 * Lo que dibuja el mástil de Progresiones: la escala elegida más las notas resaltadas del reto,
 * aunque no estén en ella (un prestado sobre la pentatónica). Todo deletreado desde una sola
 * fundamental, así cada letra aparece una vez y el grado sale de la letra (sobre Do, Mi♭ es
 * b3 y Mi es 3, nunca b4). Las notas de fuera de la escala se escriben como en su acorde.
 * `chords` = [actual, siguiente]. Con `fitChord` (la escala es la del acorde actual) la
 * fundamental se escribe como la escribe el acorde: sobre Re♯7 el mapa dice Re♯ Fa𝄪 La♯ Do♯,
 * como el acorde, aunque la escala se llame Mi♭ frigio dominante para evitar la doble alteración.
 */
export function fretboardMap(scale: ImprovScale, emphasized: number[], chords: (HarmonyChord | null | undefined)[], fitChord: boolean): FretboardMap {
  const pcOf = (iv: number) => (scale.rootIdx + iv) % 12
  const intervals = [...new Set([...scale.intervals, ...emphasized.map(t => (t - scale.rootIdx + 12) % 12)])].sort((a, b) => a - b)
  const degrees = spellDegrees([...scale.intervals])
  const named = toAscii(scale.name.split(" ")[0])
  let root = named
  const current = chords[0]
  if (fitChord && current) {
    const tones = current.toneNames.map(toAscii)
    const inScale = tones.filter(n => scale.intervals.some(iv => pcOf(iv) === notePc(n)))
    const candidates = [named, ...tones.filter(n => notePc(n) === scale.rootIdx), NOTE_NAMES[scale.rootIdx], NOTE_NAMES_FLAT[scale.rootIdx]]
    root = candidates.find(r => { const sp = spellScale(r, degrees); return inScale.every(n => sp.includes(n)) }) ?? named
  }
  const nameByPc = new Map(spellScale(root, degrees).map((n, i) => [pcOf(scale.intervals[i]), n] as const))
  for (const c of chords) c?.tones.forEach((t, i) => { if (!nameByPc.has(t)) nameByPc.set(t, toAscii(c.toneNames[i])) })
  const noteNames = intervals.map(iv => nameByPc.get(pcOf(iv)) ?? NOTE_NAMES[pcOf(iv)])
  return { intervals, noteNames, degrees: noteNames.map(n => degreeOf(root, n)), root }
}

// ─── Círculo de quintas ───────────────────────────────────────────────────────

export interface CircleChord { roman: string; name: string; func: Func }
export interface CircleSlot { outer?: CircleChord; inner?: CircleChord }

/**
 * Los 7 acordes diatónicos de una tonalidad del círculo (`name` como en CIRCLE_NOTES: "D", "F#m"):
 * en qué casilla cae cada uno (índice de CIRCLE_NOTES; anillo exterior = mayores, interior =
 * menores) y su nombre deletreado desde la escala de la tonalidad, en ASCII como el círculo.
 * La casilla es la de su clase de altura, pero el nombre es el del acorde: en Re mayor el vii°
 * cae en la casilla de «Db» y se llama C#°; en Fa♯ mayor el V cae en «Db» y se llama C#.
 * La función armónica es la misma que usa la paleta de Progresiones (DEGREE_FUNC).
 */
export function circleChords(name: string, kind: Mode): Map<number, CircleSlot> {
  const out = new Map<number, CircleSlot>()
  const s = CIRCLE_NOTES.findIndex(n => (kind === "major" ? n.major : n.minor) === name)
  if (s < 0) return out
  const notes = keyScaleNotes(name, kind)
  const degs = kind === "major" ? MAJOR_DEGREES : MINOR_DEGREES
  const chord = (i: number): CircleChord => ({
    roman: degs[i].roman, func: DEGREE_FUNC[kind][i],
    name: notes[i] + (degs[i].tri === "minor" ? "m" : degs[i].tri === "dim" ? "°" : ""),
  })
  // Vecinos en el círculo: s = tónica (y su relativa), s±1 = dominante y subdominante, s+5 = el disminuido
  const at = (offset: number) => (s + offset + 12) % 12
  if (kind === "major") {
    out.set(at(0), { outer: chord(0), inner: chord(5) })    // I, vi
    out.set(at(1), { outer: chord(4), inner: chord(2) })    // V, iii
    out.set(at(-1), { outer: chord(3), inner: chord(1) })   // IV, ii
    out.set(at(5), { outer: chord(6) })                     // vii°
  } else {
    out.set(at(0), { inner: chord(0), outer: chord(2) })    // i, ♭III
    out.set(at(1), { inner: chord(4), outer: chord(6) })    // v, ♭VII
    out.set(at(-1), { inner: chord(3), outer: chord(5) })   // iv, ♭VI
    out.set(at(5), { outer: chord(1) })                     // ii°
  }
  return out
}

/**
 * Cadencia principal de una tonalidad del círculo: I – IV – V en mayor; en menor i – iv – V,
 * con el V mayor (de la menor armónica: su 3ª es la sensible, medio tono bajo la tónica).
 * `leadingTone` solo en menor. Nombres en ASCII, como el círculo.
 */
export function mainCadence(name: string, kind: Mode): { chords: { roman: string; name: string }[]; leadingTone?: string } {
  const n = keyScaleNotes(name, kind)
  if (kind === "major") return { chords: [{ roman: "I", name: n[0] }, { roman: "IV", name: n[3] }, { roman: "V", name: n[4] }] }
  return {
    chords: [{ roman: "i", name: n[0] + "m" }, { roman: "iv", name: n[3] + "m" }, { roman: "V", name: n[4] }],
    leadingTone: spellNote(n[4], "3"),
  }
}

// ─── Voicings ─────────────────────────────────────────────────────────────────

const VOICING_TYPE: Partial<Record<ChordQuality, "major" | "minor" | "dom7" | "maj7" | "m7">> = {
  major: "major", minor: "minor", "7": "dom7", maj7: "maj7", m7: "m7",
}

/** Formas movibles para los acordes que no están en CHORD_VOICINGS (disminuido y m7♭5). */
function movable(rootIdx: number, q: "dim" | "m7b5"): ChordVoicing[] {
  const a = (rootIdx - 9 + 12) % 12, e = (rootIdx - 4 + 12) % 12
  const fa = a === 0 ? 12 : a, fe = e < 1 ? e + 12 : e
  if (q === "dim") return [{ frets: [-1, fa, fa + 1, fa + 2, fa + 1, -1], fingers: [0, 1, 2, 4, 3, 0], label: "forma de La" }]
  return [
    { frets: [-1, fa, fa + 1, fa, fa + 1, -1], fingers: [0, 1, 3, 2, 4, 0], label: "forma de La" },
    // En el traste 1 (Fm7♭5) la 5ª cae en la 2ª cuerda al aire: el dedo 1 queda libre y pisa la 6ª
    { frets: [fe, -1, fe, fe, fe - 1, -1], fingers: fe === 1 ? [1, 0, 2, 3, 0, 0] : [2, 0, 3, 4, 1, 0], label: "forma de Mi" },
  ]
}

export function voicingsFor(c: Pick<HarmonyChord, "rootIdx" | "quality">): ChordVoicing[] {
  if (c.quality === "dim" || c.quality === "m7b5") return movable(c.rootIdx, c.quality)
  const type = VOICING_TYPE[c.quality]!
  const main = CHORD_VOICINGS[NOTE_NAMES[c.rootIdx]]?.[type] ?? CHORD_VOICINGS[NOTE_NAMES_FLAT[c.rootIdx]]?.[type] ?? []
  const triads = type === "major" || type === "minor" ? computeTriads(c.rootIdx, type) : []
  return [...main, ...triads]
}

// ─── Progresiones de ejemplo ──────────────────────────────────────────────────

// `sevenths`: el ejemplo se escucha con 7ª (al elegirlo se activa «Con 7ª»). La etiqueta nombra
// los grados tal como suenan; un acorde repetido seguido se escribe una vez (ii · V · I = ii V I I).
export interface ProgressionPreset { label: string; ids: string[]; style: string; sevenths?: boolean }
export const PROGRESSION_PRESETS: Record<Mode, ProgressionPreset[]> = {
  major: [
    { label: "I · V · vi · IV", ids: ["d:0", "d:4", "d:5", "d:3"], style: "Pop" },
    { label: "I · vi · IV · V", ids: ["d:0", "d:5", "d:3", "d:4"], style: "Doo-wop / balada" },
    { label: "ii · V · I", ids: ["d:1", "d:4", "d:0", "d:0"], style: "Jazz / funk-pop (con 7ª)", sevenths: true },
    { label: "I · IV · V · I", ids: ["d:0", "d:3", "d:4", "d:0"], style: "Rock / folk" },
    { label: "I · ♭VII · IV · I", ids: ["d:0", "b:♭VII", "d:3", "d:0"], style: "Rock clásico (prestado)" },
    { label: "I · IV · iv · I", ids: ["d:0", "d:3", "b:iv", "d:0"], style: "Balada con prestado" },
    { label: "I · V/vi · vi · IV", ids: ["d:0", "s:V/vi", "d:5", "d:3"], style: "Pop con dominante secundaria" },
    { label: "I · ♭VI · ♭VII · I", ids: ["d:0", "b:♭VI", "b:♭VII", "d:0"], style: "Épico / rock de estadio" },
  ],
  minor: [
    { label: "i · ♭VII · ♭VI · V", ids: ["d:0", "d:6", "d:5", "b:V"], style: "Cadencia andaluza" },
    { label: "i · ♭VI · ♭III · ♭VII", ids: ["d:0", "d:5", "d:2", "d:6"], style: "Pop menor" },
    { label: "i · iv · v · i", ids: ["d:0", "d:3", "d:4", "d:0"], style: "Menor natural" },
    { label: "i · iv · V · i", ids: ["d:0", "d:3", "b:V", "d:0"], style: "Menor con dominante" },
    { label: "i · IV", ids: ["d:0", "b:IV"], style: "Dórico (Santana, funk)" },
    { label: "iiø · V · i", ids: ["d:1", "b:V", "d:0", "d:0"], style: "Jazz menor (con 7ª)", sevenths: true },
  ],
}

// ─── Retos de improvisación ───────────────────────────────────────────────────

/** Qué resalta el mapa del mástil mientras dura el reto. */
export type ChallengeFocus = "chord" | "third" | "root" | "next" | "scale"

export interface ImprovChallenge { id: string; title: string; how: string; tip: string; focus: ChallengeFocus }

export const IMPROV_CHALLENGES: ImprovChallenge[] = [
  { id: "notas-acorde", title: "Solo notas del acorde", focus: "chord",
    how: "Improvisa usando únicamente las notas resaltadas. Cambian con cada acorde: sigue el mapa.",
    tip: "Es el ejercicio que más rápido hace que un solo «suene a la canción»." },
  { id: "tercera", title: "Aterriza en la 3ª", focus: "third",
    how: "Toca lo que quieras, pero en cada cambio de acorde tu primera nota debe ser su 3ª (resaltada).",
    tip: "La 3ª dice si el acorde es mayor o menor: caer ahí hace que tu frase dibuje la armonía." },
  { id: "una-nota", title: "Una nota por acorde", focus: "chord",
    how: "Toca una sola nota larga por acorde, siempre del acorde. Elige la más cercana a la anterior.",
    tip: "Así nacen las melodías: moverse lo mínimo entre acordes se llama conducción de voces." },
  { id: "fundamental", title: "Empieza en la fundamental", focus: "root",
    how: "Cada frase empieza en la fundamental del acorde que suena y se aleja desde ahí.",
    tip: "La fundamental es tu ancla: desde ella cualquier salto se oye intencional." },
  { id: "anticipa", title: "Anticipa el cambio", focus: "next",
    how: "Un pulso antes de cada cambio, toca una nota del acorde siguiente (resaltado).",
    tip: "Anticipar hace que la improvisación empuje hacia adelante, como en el funk-pop." },
  { id: "pregunta", title: "Pregunta y respuesta", focus: "scale",
    how: "Toca una frase corta durante un acorde y respóndela en el siguiente. La respuesta termina en una nota del acorde.",
    tip: "Piensa en una conversación: la pregunta queda abierta, la respuesta la cierra." },
  { id: "dos-notas", title: "Ritmo con dos notas", focus: "scale",
    how: "Elige solo dos notas de la escala e improvisa variando únicamente el ritmo durante toda la vuelta.",
    tip: "Con dos notas y buen ritmo se hace música; con todas las notas y sin ritmo, no." },
  { id: "pentatonica", title: "Primero pentatónica", focus: "scale",
    how: "Una vuelta solo con la pentatónica (mapa en «Pentatónica»). Luego agrega las dos notas que faltan (mapa en «Escala completa»).",
    tip: "La pentatónica no tiene notas que choquen; las dos que se agregan son las que dan el color." },
]
