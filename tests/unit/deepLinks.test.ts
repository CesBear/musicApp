import { describe, expect, it } from "vitest"
import {
  slug, scaleHref, parseScaleLink, chordHref, parseChordLink, triadHref, parseTriadLink,
  strumHref, parseStrumLink, progressionHref, parseProgressionLink,
} from "@/lib/deepLinks"
import { SCALE_TYPES, getScalePositions, spellScaleOn } from "@/data/scales"
import { WORKOUT_PLAN } from "@/data/workout"

const params = (href: string) => new URLSearchParams(href.split("?")[1] ?? "")
const blocks = WORKOUT_PLAN.flatMap(p => p.session.blocks.map(b => ({ hour: p.hour, session: p.session.title, ...b })))
const linkOf = (title: string, session?: string) => {
  const b = blocks.find(x => x.title === title && (!session || x.session === session))
  if (!b?.link) throw new Error(`el bloque «${title}» no tiene enlace`)
  return b.link.href
}

describe("enlaces a Escalas", () => {
  it("ida y vuelta para todas las escalas y raíces", () => {
    for (const [i, s] of SCALE_TYPES.entries()) for (let root = 0; root < 12; root++) {
      expect(parseScaleLink(params(scaleHref(root, s.name, 1)))).toEqual({ rootIdx: root, scaleTypeIdx: i, positionIdx: 0 })
    }
  })
  it("los nombres con acento viajan sin acento", () => {
    expect(slug("Pentatónica Menor")).toBe("pentatonica-menor")
    expect(scaleHref(2, "Dórica")).toBe("/escalas?root=2&scale=dorica")
  })
  it("una escala que no existe falla al construir el enlace, no al abrirlo", () => {
    expect(() => scaleHref(0, "Pentatonica menor")).toThrow()
  })
  it("ignora lo que no entiende y deja el valor por defecto de la página", () => {
    expect(parseScaleLink(params("/escalas"))).toEqual({ rootIdx: undefined, scaleTypeIdx: undefined, positionIdx: undefined })
    expect(parseScaleLink(params("/escalas?root=12&scale=nope&pos=1"))).toEqual({ rootIdx: undefined, scaleTypeIdx: undefined, positionIdx: undefined })
    expect(parseScaleLink(params("/escalas?root=-1&scale=mayor")).rootIdx).toBeUndefined()
    expect(parseScaleLink(params("/escalas?root=9abc")).rootIdx).toBeUndefined()
  })
  it("sin router (useSearchParams() = null) no hay enlace: todo por defecto", () => {
    expect(parseScaleLink(null)).toEqual({ rootIdx: undefined, scaleTypeIdx: undefined, positionIdx: undefined })
    expect(parseChordLink(null)).toEqual({ rootIdx: undefined, type: undefined })
    expect(parseTriadLink(null)).toEqual({ rootIdx: undefined, quality: undefined, setIdx: undefined })
    expect(parseStrumLink(null)).toBeUndefined()
    expect(parseProgressionLink(null)).toEqual({ rootIdx: undefined, mode: undefined })
  })
  it("no abre una posición que la escala no tiene (Pos. 6 en una pentatónica)", () => {
    expect(parseScaleLink(params("/escalas?scale=pentatonica-menor&pos=6")).positionIdx).toBeUndefined()
    expect(parseScaleLink(params("/escalas?scale=mayor&pos=7")).positionIdx).toBe(6)
    expect(parseScaleLink(params("/escalas?pos=1")).positionIdx).toBeUndefined()
  })
})

// El bug: «Pentatónica menor de La · caja 1 → Verla en el mástil» abría /escalas a secas, que
// arranca en La pentatónica MAYOR; y «Ver Dórico» abría esa misma escala en vez de Re dórico.
describe("los enlaces de Entrenamiento abren lo que nombra el bloque", () => {
  it("la pentatónica menor de La abre en La, Pentatónica Menor, caja 1 (trastes 5–8)", () => {
    const link = parseScaleLink(params(linkOf("Conoce las notas")))
    const scale = SCALE_TYPES[link.scaleTypeIdx!]
    expect(scale.name).toBe("Pentatónica Menor")
    expect(spellScaleOn(link.rootIdx!, scale).notes).toEqual(["A", "C", "D", "E", "G"])
    const pos = getScalePositions(link.rootIdx!, scale)[link.positionIdx!]
    expect([pos.startFret, pos.endFret]).toEqual([5, 8])
  })
  it("el bloque de Re dórico abre Re Dórica (con Si natural)", () => {
    const link = parseScaleLink(params(linkOf("Re dórico")))
    const scale = SCALE_TYPES[link.scaleTypeIdx!]
    expect(scale.name).toBe("Dórica")
    expect(spellScaleOn(link.rootIdx!, scale).notes).toEqual(["D", "E", "F", "G", "A", "B", "C"])
  })
  it("«Conoce los colores» (Dm7, G7, Cmaj7) abre Dm7", () => {
    expect(parseChordLink(params(linkOf("Conoce los colores")))).toEqual({ rootIdx: 2, type: "m7" })
  })
  it("«Revisa cada acorde» (Em, Am, G, C, D) abre el primero, Em", () => {
    expect(parseChordLink(params(linkOf("Revisa cada acorde")))).toEqual({ rootIdx: 4, type: "minor" })
  })
  it("«Mayor vs menor» (Do–Mi–Sol) abre la tríada de Do mayor", () => {
    expect(parseTriadLink(params(linkOf("Mayor vs menor")))).toEqual({ rootIdx: 0, quality: "major", setIdx: undefined })
  })
  it("«Con ritmo» abre el patrón Balada", () => {
    expect(parseStrumLink(params(linkOf("Con ritmo")))).toBe("balada")
  })
  it("los bloques que hablan de Do mayor abren Progresiones en Do mayor", () => {
    const hrefs = blocks.filter(b => b.link?.href.startsWith("/progresiones")).map(b => b.link!.href)
    expect(hrefs.length).toBeGreaterThanOrEqual(3)
    for (const h of hrefs) expect(parseProgressionLink(params(h))).toEqual({ rootIdx: 0, mode: "major" })
  })
  it("ningún enlace a una página con selector llega sin decir qué abrir", () => {
    const bare = blocks.filter(b => b.link && /^\/(escalas|chord-builder|triadas|rasgueos|progresiones)$/.test(b.link.href))
    expect(bare.map(b => `hora ${b.hour} · ${b.title}`)).toEqual([])
  })
})

describe("enlaces a Chord Builder, Tríadas, Rasgueos y Progresiones", () => {
  it("ida y vuelta", () => {
    expect(parseChordLink(params(chordHref(7, "dom7")))).toEqual({ rootIdx: 7, type: "dom7" })
    expect(parseTriadLink(params(triadHref(11, "dim", 3)))).toEqual({ rootIdx: 11, quality: "dim", setIdx: 3 })
    expect(parseStrumLink(params(strumHref("shuffle")))).toBe("shuffle")
    expect(parseProgressionLink(params(progressionHref(9, "minor")))).toEqual({ rootIdx: 9, mode: "minor" })
  })
  it("valores inválidos se ignoran", () => {
    expect(parseChordLink(params("/chord-builder?root=x&type=m13"))).toEqual({ rootIdx: undefined, type: undefined })
    expect(parseTriadLink(params("/triadas?quality=sus&set=4"))).toEqual({ rootIdx: undefined, quality: undefined, setIdx: undefined })
    expect(parseStrumLink(params("/rasgueos?pattern=no-existe"))).toBeUndefined()
    expect(parseProgressionLink(params("/progresiones?root=7&mode=lydian"))).toEqual({ rootIdx: 7, mode: undefined })
  })
  it("un tipo o un patrón que no existe falla al construir el enlace", () => {
    expect(() => strumHref("no-existe")).toThrow()
    // @ts-expect-error tipo de acorde inexistente
    expect(() => chordHref(0, "m13")).toThrow()
  })
})
