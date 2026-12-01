// Enlaces que abren una página de estudio ya puesta en lo que se está practicando: la sesión
// «Pentatónica menor de La · caja 1» de Entrenamiento lleva a /escalas en La, Pentatónica Menor,
// Pos. 1, no a la escala que la página trae por defecto. Cada página lee su enlace con el
// `parse…` de aquí; lo que falte o no se entienda queda como `undefined` y la página usa su valor
// por defecto. Sin React ni window: se prueba en tests/unit/deepLinks.test.ts.
import { SCALE_TYPES } from "@/data/scales"
import { CHORD_TYPES, TRIAD_QUALITIES, TRIAD_STRING_SETS, type ChordType, type TriadQuality } from "@/data/chords"
import { ALL_PATTERNS } from "@/data/rhythms"

/** Lo que lee un enlace: URLSearchParams o el resultado de useSearchParams(), que fuera del
 *  router de Next (una prueba que dibuja la página suelta) es null: ahí no hay enlace que leer. */
export type LinkParams = { get(name: string): string | null } | null
const read = (p: LinkParams, name: string) => p?.get(name) ?? null

/** "Pentatónica Menor" → "pentatonica-menor" */
export const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")

const intParam = (p: LinkParams, name: string, min: number, max: number): number | undefined => {
  const v = read(p, name)
  if (v === null || !/^\d{1,2}$/.test(v)) return undefined
  const n = Number(v)
  return n >= min && n <= max ? n : undefined
}
/** Clase de altura de la raíz, 0 = Do … 11 = Si. */
const rootParam = (p: LinkParams) => intParam(p, "root", 0, 11)

const query = (path: string, params: Record<string, string | number | undefined>) => {
  const q = Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&")
  return q ? `${path}?${q}` : path
}
const must = <T,>(found: T | undefined, what: string): T => {
  if (found === undefined) throw new Error(`enlace a ${what}: no existe`)
  return found
}

// ─── Escalas ──────────────────────────────────────────────────────────────────

/** `position`: número de la posición como se ve en la página (Pos. 1 = 1). */
export function scaleHref(rootIdx: number, scaleName: string, position?: number): string {
  const scale = must(SCALE_TYPES.find(s => s.name === scaleName), `la escala «${scaleName}»`)
  return query("/escalas", { root: rootIdx, scale: slug(scale.name), pos: position })
}

export function parseScaleLink(p: LinkParams): { rootIdx?: number; scaleTypeIdx?: number; positionIdx?: number } {
  const wanted = read(p, "scale")
  const scaleTypeIdx = wanted === null ? -1 : SCALE_TYPES.findIndex(s => slug(s.name) === slug(wanted))
  const scale = SCALE_TYPES[scaleTypeIdx]
  // La posición solo vale junto con su escala: Pos. 6 no existe en una pentatónica
  const pos = scale ? intParam(p, "pos", 1, scale.intervals.length) : undefined
  return { rootIdx: rootParam(p), scaleTypeIdx: scale ? scaleTypeIdx : undefined, positionIdx: pos === undefined ? undefined : pos - 1 }
}

// ─── Chord Builder ────────────────────────────────────────────────────────────

export function chordHref(rootIdx: number, type: ChordType): string {
  must(CHORD_TYPES.find(t => t.type === type), `el acorde «${type}»`)
  return query("/chord-builder", { root: rootIdx, type })
}

export function parseChordLink(p: LinkParams): { rootIdx?: number; type?: ChordType } {
  const type = CHORD_TYPES.find(t => t.type === read(p, "type"))?.type
  return { rootIdx: rootParam(p), type }
}

// ─── Tríadas ──────────────────────────────────────────────────────────────────

/** `stringSet`: índice en TRIAD_STRING_SETS (0 = cuerdas 1–3). */
export function triadHref(rootIdx: number, quality: TriadQuality, stringSet?: number): string {
  must(TRIAD_QUALITIES.find(q => q.value === quality), `la tríada «${quality}»`)
  return query("/triadas", { root: rootIdx, quality, set: stringSet })
}

export function parseTriadLink(p: LinkParams): { rootIdx?: number; quality?: TriadQuality; setIdx?: number } {
  const quality = TRIAD_QUALITIES.find(q => q.value === read(p, "quality"))?.value
  return { rootIdx: rootParam(p), quality, setIdx: intParam(p, "set", 0, TRIAD_STRING_SETS.length - 1) }
}

// ─── Rasgueos ─────────────────────────────────────────────────────────────────

export function strumHref(patternId: string): string {
  must(ALL_PATTERNS.find(x => x.id === patternId), `el patrón «${patternId}»`)
  return query("/rasgueos", { pattern: patternId })
}

/** Id de un patrón que existe, o undefined. */
export function parseStrumLink(p: LinkParams): string | undefined {
  return ALL_PATTERNS.find(x => x.id === read(p, "pattern"))?.id
}

// ─── Progresiones ─────────────────────────────────────────────────────────────

export const progressionHref = (rootIdx: number, mode: "major" | "minor") => query("/progresiones", { root: rootIdx, mode })

export function parseProgressionLink(p: LinkParams): { rootIdx?: number; mode?: "major" | "minor" } {
  const m = read(p, "mode")
  return { rootIdx: rootParam(p), mode: m === "major" || m === "minor" ? m : undefined }
}
