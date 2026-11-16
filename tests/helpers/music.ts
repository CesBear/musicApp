import { GUITAR_TUNING_MIDI } from "@/data/scales"

export const PC = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

/** Notas (clase de altura) de una forma de acorde: trastes de Mi grave → mi aguda, -1 = no suena. */
export function chordPcs(frets: number[]): number[] {
  return frets.flatMap((f, s) => f < 0 ? [] : [(GUITAR_TUNING_MIDI[s] + f) % 12])
}
export const names = (pcs: number[]) => pcs.map(p => PC[p]).join(" ")
export const midiName = (m: number) => PC[m % 12] + (Math.floor(m / 12) - 1)

/**
 * Problemas físicos de una digitación (trastes de Mi grave → mi aguda, dedos 1–4, 0 = ninguno):
 * cada nota pisada tiene dedo y las al aire no; un dedo pisa un solo traste; si un dedo cubre
 * varias cuerdas (cejilla), las del medio no pueden estar más atrás, al aire ni muteadas;
 * un dedo de número mayor no va en un traste anterior al de uno menor; la mano abarca a lo sumo
 * 5 trastes (del más bajo al más alto pisado, 4 de distancia).
 */
export function fingeringProblems(frets: number[], fingers: number[]): string[] {
  const out: string[] = []
  const pressed = frets.filter(f => f > 0)
  if (pressed.length && Math.max(...pressed) - Math.min(...pressed) > 4) out.push(`la mano abarca del traste ${Math.min(...pressed)} al ${Math.max(...pressed)}`)
  frets.forEach((f, s) => {
    if (f > 0 && !fingers[s]) out.push(`cuerda ${s} pisada sin dedo`)
    if (f <= 0 && fingers[s]) out.push(`cuerda ${s} al aire o muteada con dedo ${fingers[s]}`)
  })
  const byFinger = new Map<number, number[]>()
  fingers.forEach((d, s) => { if (d && frets[s] > 0) byFinger.set(d, [...(byFinger.get(d) ?? []), s]) })
  for (const [d, ss] of byFinger) {
    const fs = new Set(ss.map(s => frets[s]))
    if (fs.size > 1) { out.push(`dedo ${d} en dos trastes (${[...fs]})`); continue }
    const F = frets[ss[0]]
    for (let s = Math.min(...ss) + 1; s < Math.max(...ss); s++)
      if (!ss.includes(s) && !(frets[s] > F)) out.push(`dedo ${d} cubre cuerdas ${Math.min(...ss)}–${Math.max(...ss)} en traste ${F}, pero la ${s} está en ${frets[s]}`)
  }
  const ff = [...byFinger].map(([d, ss]) => [d, frets[ss[0]]]).sort((a, b) => a[0] - b[0])
  for (let i = 1; i < ff.length; i++) if (ff[i][1] < ff[i - 1][1]) out.push(`dedo ${ff[i][0]} (traste ${ff[i][1]}) detrás del dedo ${ff[i - 1][0]} (traste ${ff[i - 1][1]})`)
  return out
}
