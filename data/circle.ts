// Circle of Fifths layout data
import { SCALE_TYPES, spellScale } from "./scales"
import type { Func } from "@/lib/harmony"

export type CircleNote = {
  major: string
  minor: string
  rootIdx: number    // semitone index of the major key
  sharps: number     // positive = sharps, negative = flats
}

export const CIRCLE_NOTES: CircleNote[] = [
  { major: "C",  minor: "Am",  rootIdx: 0,  sharps: 0  },
  { major: "G",  minor: "Em",  rootIdx: 7,  sharps: 1  },
  { major: "D",  minor: "Bm",  rootIdx: 2,  sharps: 2  },
  { major: "A",  minor: "F#m", rootIdx: 9,  sharps: 3  },
  { major: "E",  minor: "C#m", rootIdx: 4,  sharps: 4  },
  { major: "B",  minor: "G#m", rootIdx: 11, sharps: 5  },
  { major: "F#", minor: "D#m", rootIdx: 6,  sharps: 6  },
  { major: "Db", minor: "Bbm", rootIdx: 1,  sharps: -5 },
  { major: "Ab", minor: "Fm",  rootIdx: 8,  sharps: -4 },
  { major: "Eb", minor: "Cm",  rootIdx: 3,  sharps: -3 },
  { major: "Bb", minor: "Gm",  rootIdx: 10, sharps: -2 },
  { major: "F",  minor: "Dm",  rootIdx: 5,  sharps: -1 },
]

// Notes of a key, spelled from its name on the circle: F → F G A Bb C D E (never A#),
// D#m → D# E# F# G# A# B C#
export function keyScaleNotes(name: string, kind: "major" | "minor"): string[] {
  const scale = SCALE_TYPES.find(s => s.name === (kind === "major" ? "Mayor" : "Menor Natural"))!
  return spellScale(name.replace(/m$/, ""), scale.degrees)
}

// Color de cada grado en el círculo según su función armónica, la misma que usa Progresiones
// (lib/harmony DEGREE_FUNC): tónica = I iii vi · i ♭III; subdominante = ii IV · ii° iv ♭VI;
// dominante = V vii° · v ♭VII. Claros (L 0.86) para leerse ≥ 4.5:1 sobre las casillas oscuras.
export const CIRCLE_FUNC_COLOR: Record<Exclude<Func, "color">, { text: string; glow: string; label: string }> = {
  // Mismos tonos que Progresiones (tónica verde, subdominante amarillo, dominante rojo), con la
  // luminosidad alta que necesita el texto sobre las casillas (contraste ≥ 4.5:1 medido con L 0.86)
  T: { text: "oklch(0.86 0.13 150)", glow: "oklch(0.68 0.13 150 / 0.6)", label: "tónica" },
  S: { text: "oklch(0.86 0.13 95)",  glow: "oklch(0.78 0.14 90 / 0.6)",  label: "subdominante" },
  D: { text: "oklch(0.86 0.12 28)",  glow: "oklch(0.62 0.15 28 / 0.6)",  label: "dominante" },
}
