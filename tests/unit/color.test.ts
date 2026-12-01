import { describe, expect, it } from "vitest"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { alpha } from "@/lib/color"
import { DEGREE_COLORS } from "@/data/scales"

describe("alpha", () => {
  it("le pone opacidad a un oklch sin romper la sintaxis", () => {
    expect(alpha("oklch(0.80 0.15 70)", 0.5)).toBe("oklch(0.80 0.15 70 / 0.5)")
    for (const c of DEGREE_COLORS) expect(alpha(c, 0.2)).toMatch(/^oklch\([\d. ]+ \/ 0\.2\)$/)
  })

  it("le pone opacidad a un hex de 6 o de 3 dígitos", () => {
    expect(alpha("#ef4444", 0.125)).toBe("#ef444420")
    expect(alpha("#fff", 1)).toBe("#ffffffff")
    expect(alpha("#000", 0)).toBe("#00000000")
  })

  it("no toca un color que ya trae su alfa ni uno que no entiende", () => {
    expect(alpha("oklch(0.80 0.15 70 / 0.4)", 0.5)).toBe("oklch(0.80 0.15 70 / 0.4)")
    expect(alpha("var(--mc-accent)", 0.5)).toBe("var(--mc-accent)")
  })

  it("acota la opacidad a 0–1", () => {
    expect(alpha("oklch(0.5 0.1 10)", 4)).toBe("oklch(0.5 0.1 10 / 1)")
    expect(alpha("#102030", -1)).toBe("#10203000")
  })
})

// El bug original: `${DEGREE_COLORS[0]}20` da "oklch(0.80 0.15 70)20", que el navegador descarta,
// y el fondo o el borde no se pintan (acentos del metrónomo, chips de Material, ánimo 5 en Mi Progreso).
describe("ningún color oklch lleva un alfa hex pegado", () => {
  const sources = (dir: string): string[] => readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(name) ? [path] : []
  })
  const root = join(import.meta.dirname, "../..")
  // `${ALGO_COLOR…}8a` o `x.color + "8a"`: solo es válido si el color es "#rrggbb"
  const OKLCH_NAMES = /DEGREE_COLORS|MOOD_COLORS|\.color\b|Color\b|ACCENT\b/
  const SUFFIX = /\$\{([^}]+)\}[0-9a-f]{2}(?![0-9a-z%.(])|([\w.[\]]+) \+ "[0-9a-f]{2}"/gi

  it.each(["app", "components"].flatMap(d => sources(join(root, d))))("%s", file => {
    const bad = [...readFileSync(file, "utf8").matchAll(SUFFIX)].filter(m => OKLCH_NAMES.test(m[1] ?? m[2]))
    expect(bad.map(m => m[0])).toEqual([])
  })
})
