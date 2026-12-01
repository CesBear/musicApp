import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import fs from "fs"
import path from "path"
import { ALL_PATTERNS, OPEN_CHORDS, CATEGORIES } from "@/data/rhythms"
import { playStroke } from "@/lib/rhythmAudio"

// ─── Arnés: React mínimo (hooks) + motor de audio espiado + reloj falso ─────────
// Ejecuta los componentes reales (Metronome, página de Rasgueos) sin DOM: el JSX queda
// como árbol {type, props}, el reloj de audio sale de Date.now() (falseado por vi.useFakeTimers)
// y cada llamada al motor de audio se registra con su tiempo.
const H = vi.hoisted(() => {
  type Hook = { v?: unknown; deps?: unknown[]; cleanup?: (() => void) | void; ref?: { current: unknown } }
  const S = { hooks: [] as Hook[], idx: 0, pending: [] as (() => void)[], dirty: false, renderFn: null as null | (() => unknown), tree: null as unknown, inRender: false }
  const same = (a?: unknown[], b?: unknown[]) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]))
  function rerender() {
    let n = 0
    do {
      S.dirty = false; S.idx = 0; S.pending = []
      S.tree = S.renderFn!()
      const effs = S.pending; S.pending = []
      for (const e of effs) e()
      if (++n > 50) throw new Error("render loop")
    } while (S.dirty)
  }
  function useState<T>(init: T | (() => T)) {
    const i = S.idx++
    if (!S.hooks[i]) S.hooks[i] = { v: typeof init === "function" ? (init as () => T)() : init }
    const h = S.hooks[i]
    const set = (u: T | ((p: T) => T)) => {
      const nv = typeof u === "function" ? (u as (p: T) => T)(h.v as T) : u
      if (!Object.is(nv, h.v)) { h.v = nv; S.dirty = true; if (!S.inRender && S.renderFn) rerender() }
    }
    return [h.v as T, set] as const
  }
  function useRef<T>(init: T) { const i = S.idx++; if (!S.hooks[i]) S.hooks[i] = { ref: { current: init } }; return S.hooks[i].ref as { current: T } }
  function useCallback<T>(fn: T, deps: unknown[]) {
    const i = S.idx++; const h = S.hooks[i]
    if (h && same(h.deps, deps)) return h.v as T
    S.hooks[i] = { v: fn, deps }; return fn
  }
  function useEffect(fn: () => void | (() => void), deps?: unknown[]) {
    const i = S.idx++; const h = S.hooks[i]
    if (h && deps && same(h.deps, deps)) return
    const prev = h?.cleanup
    S.hooks[i] = { deps, cleanup: undefined }
    S.pending.push(() => { S.inRender = true; if (prev) prev(); S.hooks[i].cleanup = fn(); S.inRender = false })
  }
  const react = { useState, useRef, useCallback, useEffect, useMemo: <T,>(fn: () => T) => fn() }
  const jsx = (type: unknown, props: Record<string, unknown>) => ({ type, props })
  const jsxRuntime = { Fragment: Symbol("Fragment"), jsx, jsxs: jsx, jsxDEV: jsx }
  function mount(fn: () => unknown) { unmount(); S.renderFn = fn; rerender() }
  function unmount() {
    for (const h of S.hooks) if (h && typeof h.cleanup === "function") h.cleanup()
    S.hooks = []; S.renderFn = null; S.tree = null
  }

  // Motor de audio: cada llamada queda registrada con la hora del reloj falso
  const calls: { fn: string; at: number; args: unknown[] }[] = []
  let t0 = 0
  const audioNow = () => (Date.now() - t0) / 1000
  const spy = (fn: string) => (...args: unknown[]) => { calls.push({ fn, at: audioNow(), args }) }
  const audio = {
    playGuitarString: spy("playGuitarString"), playMutedStrum: spy("playMutedStrum"), playChugChord: spy("playChugChord"),
    playMetronomeClick: spy("playMetronomeClick"), playChord: spy("playChord"), stopAllGuitarNotes: spy("stopAllGuitarNotes"),
    getAudioTime: audioNow, getVisualLatencyMs: () => 0,
  }
  const band = { playBandStep: spy("playBandStep"), setBandVolume: spy("setBandVolume"), stopBand: spy("stopBand") }
  return { react, jsxRuntime, mount, unmount, tree: () => S.tree, calls, audio, band, resetClock: () => { t0 = Date.now(); calls.length = 0 } }
})
vi.mock("react", () => ({ ...H.react, default: H.react }))
vi.mock("react/jsx-runtime", () => H.jsxRuntime)
vi.mock("react/jsx-dev-runtime", () => H.jsxRuntime)
// La página de Rasgueos lee su enlace (?pattern=…) con useSearchParams, que necesita el router de Next
// y el React real: aquí se abre sin enlace.
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }))
vi.mock("@/lib/audio", async orig => ({ ...(await orig<object>()), ...H.audio }))
vi.mock("@/lib/band", async orig => ({ ...(await orig<object>()), ...H.band }))

type Node = { type: unknown; props: Record<string, unknown> & { children?: unknown } }
const text = (n: unknown): string =>
  n == null || typeof n === "boolean" ? "" : typeof n === "string" || typeof n === "number" ? String(n)
  : Array.isArray(n) ? n.map(text).join("") : text((n as Node).props?.children)
function findAll(n: unknown, pred: (n: Node) => boolean, out: Node[] = []): Node[] {
  if (!n || typeof n !== "object") return out
  if (Array.isArray(n)) { for (const c of n) findAll(c, pred, out); return out }
  if (pred(n as Node)) out.push(n as Node)
  return findAll((n as Node).props?.children, pred, out)
}
const buttons = () => findAll(H.tree(), n => n.type === "button")
function press(match: string | RegExp) {
  const b = buttons().find(n => typeof match === "string" ? text(n).trim() === match : match.test(text(n)))
  if (!b) throw new Error(`no hay botón ${match}`)
  ;(b.props.onClick as () => void)()
}
const clicks = () => H.calls.filter(c => c.fn === "playMetronomeClick").map(c => ({ type: c.args[0] as string, when: c.args[1] as number, at: c.at }))

// Las funciones de lib/audio.ts reciben el momento como «segundos desde ahora».
// Pasarles la hora absoluta del reloj de audio (getAudioTime() / ctx.currentTime)
// retrasa cada nota tantos segundos como lleve abierta la página. Este bug ya pasó
// dos veces (Solfeo y el entrenador de intervalos); esta prueba lo detecta en el código.
const ROOTS = ["app", "components", "lib"]
const RELATIVE_FNS = ["playTone", "playGuitarString", "playMutedStrum", "playChugChord", "scheduleChord"]

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? files(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : []
  })
}

describe("tiempos relativos del motor de audio", () => {
  it("nadie pasa la hora absoluta del reloj de audio como 'when'", () => {
    const offenders: string[] = []
    for (const f of ROOTS.flatMap(files)) {
      const src = fs.readFileSync(f, "utf8")
      for (const fn of RELATIVE_FNS) {
        const re = new RegExp(`(?<!function )\\b${fn}\\(([^;]*?)\\)`, "g")
        for (const m of src.matchAll(re)) {
          const args = m[1]
          // variables locales con la hora absoluta, como "const t0 = getAudioTime()"
          const absVars = [...src.matchAll(/const (\w+)\s*=\s*(?:getAudioTime\(\)|\w+\.currentTime)\b/g)].map(x => x[1])
          if (/getAudioTime\b|currentTime/.test(args) || absVars.some(v => new RegExp(`\\b${v}\\b`).test(args))) {
            const line = src.slice(0, m.index).split("\n").length
            offenders.push(`${f}:${line}  ${m[0]}`)
          }
        }
      }
    }
    expect(offenders, offenders.join("\n")).toEqual([])
  })
})

// ─── Tablatura ────────────────────────────────────────────────────────────────

describe("tablatura (TabDiagram) con reloj falso", () => {
  beforeEach(() => { vi.useFakeTimers(); H.resetClock() })
  afterEach(() => { H.unmount(); vi.useRealTimers() })

  const tab = (id: string, fret: number) => ({ id, title: id, steps: [{ notes: [{ string: 0, fret }] }] })
  const tabButtons = () => buttons().filter(b => /TOCAR|PARAR/.test(text(b)))
  const notes = () => H.calls.filter(c => c.fn === "playGuitarString").map(c => c.args[0] as number)
  const stops = () => H.calls.filter(c => c.fn === "stopAllGuitarNotes").length

  async function mountTwo() {
    const { default: TabDiagram } = await import("@/components/TabDiagram")
    const T = TabDiagram as (p: { exercise: ReturnType<typeof tab>; bpm: number }) => unknown
    H.mount(() => [T({ exercise: tab("a", 1), bpm: 120 }), T({ exercise: tab("b", 5), bpm: 120 })])
  }

  it("tocar otra tablatura para la que estaba sonando (antes se apilaban los dos loops)", async () => {
    await mountTwo()
    ;(tabButtons()[0].props.onClick as () => void)()
    vi.advanceTimersByTime(1000)
    expect(new Set(notes())).toEqual(new Set([41]))            // Mi grave, traste 1
    H.calls.length = 0
    ;(tabButtons()[1].props.onClick as () => void)()
    vi.advanceTimersByTime(2000)
    expect(new Set(notes()), "solo debe sonar la segunda").toEqual(new Set([45]))
    expect(tabButtons().map(b => text(b).trim())).toEqual(["▶ TOCAR", "◼ PARAR"])
  })

  it("PARAR corta las notas ya agendadas y no deja ninguna nueva", async () => {
    await mountTwo()
    ;(tabButtons()[0].props.onClick as () => void)()
    vi.advanceTimersByTime(500)
    expect(stops()).toBe(0)
    ;(tabButtons()[0].props.onClick as () => void)()
    expect(stops()).toBe(1)
    H.calls.length = 0
    vi.advanceTimersByTime(2000)
    expect(notes()).toEqual([])
  })

  it("desmontar una tablatura que no sonaba no corta el audio de nadie", async () => {
    await mountTwo()
    H.unmount()
    expect(stops()).toBe(0)
  })
})

// ─── Metrónomo ────────────────────────────────────────────────────────────────

describe("metrónomo con reloj falso", () => {
  beforeEach(() => { vi.useFakeTimers(); H.resetClock() })
  afterEach(() => { H.unmount(); vi.useRealTimers() })

  it("cambiar la subdivisión mientras suena no corre la fase del pulso", async () => {
    const { default: Metronome } = await import("@/components/Metronome")
    H.mount(() => (Metronome as () => unknown)())
    press("Play")
    vi.advanceTimersByTime(3100)
    press("♩♪")                       // corcheas a mitad de un pulso (80 BPM: pulso de 0.75 s)
    vi.advanceTimersByTime(3100)
    press("♩")                        // y de vuelta a negras
    vi.advanceTimersByTime(3800)
    const cs = clicks()
    const beat = 60 / 80, t0 = cs[0].when
    expect(cs.length).toBeGreaterThan(12)
    for (const c of cs) {
      const pos = (c.when - t0) / beat                      // en pulsos desde el primero
      const frac = Math.abs(pos - Math.round(pos))
      if (c.type === "sub") expect(Math.abs(frac - 0.5), `sub en ${pos.toFixed(2)}`).toBeLessThan(1e-6)
      else expect(frac, `${c.type} en ${pos.toFixed(2)} (fuera del pulso)`).toBeLessThan(1e-6)
    }
    expect(cs.some(c => c.type === "sub")).toBe(true)
  })

  it("todos los controles tienen nombre accesible y los conmutadores, aria-pressed", async () => {
    const { default: Metronome } = await import("@/components/Metronome")
    H.mount(() => (Metronome as () => unknown)())
    for (const b of buttons()) {
      const name = (b.props["aria-label"] as string | undefined) ?? text(b)
      expect(/\p{L}/u.test(name), `botón «${text(b)}» sin nombre accesible`).toBe(true)
    }
    for (const sym of ["♩", "♩♪"]) {
      const b = buttons().find(n => text(n).trim() === sym)!
      expect(typeof b.props["aria-pressed"], `${sym} aria-pressed`).toBe("boolean")
    }
    const slider = findAll(H.tree(), n => n.type === "input" && n.props.type === "range")[0]
    expect(slider.props["aria-label"]).toBeTruthy()
    // La pista «click = acento / normal / mute» con contraste suficiente (sin opacidad extra)
    const hint = findAll(H.tree(), n => n.type === "span" && /click = acento/.test(text(n)))[0]
    expect((hint.props.style as { opacity?: number }).opacity ?? 1).toBe(1)
  })
})

// ─── Página de Rasgueos ───────────────────────────────────────────────────────

describe("rasgueos: scheduler con reloj falso", () => {
  const listeners: Record<string, ((e: unknown) => void)[]> = {}
  class FakeEl { tagName = ""; isContentEditable = false }
  class HTMLButtonElement extends FakeEl { tagName = "BUTTON" }
  class HTMLInputElement extends FakeEl { tagName = "INPUT" }
  const g = globalThis as Record<string, unknown>

  beforeEach(async () => {
    vi.useFakeTimers(); H.resetClock()
    for (const k in listeners) delete listeners[k]
    g.window = {
      addEventListener: (t: string, fn: (e: unknown) => void) => { (listeners[t] ??= []).push(fn) },
      removeEventListener: (t: string, fn: (e: unknown) => void) => { listeners[t] = (listeners[t] ?? []).filter(f => f !== fn) },
    }
    g.requestAnimationFrame = () => 0
    g.HTMLButtonElement = HTMLButtonElement; g.HTMLInputElement = HTMLInputElement
    const { default: Page } = await import("@/app/(dashboard)/rasgueos/page")
    H.mount(() => (Page as () => unknown)())
  })
  afterEach(() => {
    H.unmount(); vi.useRealTimers()
    delete g.window; delete g.requestAnimationFrame; delete g.HTMLButtonElement; delete g.HTMLInputElement
  })

  function select(id: string) {
    const p = ALL_PATTERNS.find(x => x.id === id)!
    press(CATEGORIES.find(c => c.patterns.includes(p))!.label)
    press(new RegExp(`^${p.label.replace(/[()+.*?]/g, "\\$&")}`))
    return p
  }
  const key = (type: "keydown" | "keyup", target: FakeEl, extra: Record<string, unknown> = {}) => {
    let prevented = false
    const e = { code: "Space", key: " ", target, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
      preventDefault: () => { prevented = true }, ...extra }
    for (const fn of listeners[type] ?? []) fn(e)
    return prevented
  }
  const playing = () => buttons().some(b => /PARAR/.test(text(b)))

  it("el texto cuenta los patrones reales", () => {
    expect(text(H.tree())).toContain(`${ALL_PATTERNS.length} patrones`)
  })

  it("huapango: el click y el conteo siguen los pulsos de 6/8 + 3/4", () => {
    const p = select("huapango")
    press(/BANDA ON/)                   // sin banda el click sigue sonando sobre el patrón
    press(/TOCAR/)
    const d = 60 / (70 * p.subsPerBeat)
    vi.advanceTimersByTime(2 * p.strokes.length * d * 1000 + 100)
    const cs = clicks(), t0 = cs[0].when
    const pos = cs.map(c => `${c.type === "accent" ? "A" : ""}${Math.round((c.when - t0) / d)}`)
    // compás de conteo + primer compás del patrón: 1 · · 2 · · | 1 · 2 · 3 ·
    expect(pos.slice(0, 10)).toEqual(["A0", "3", "A6", "8", "10", "A12", "15", "A18", "20", "22"])
  })

  it("el visor agrupa los golpes por pulso (huapango: 3+3 | 2+2+2; 4/4 en semicorcheas: 4+4+4+4)", () => {
    const groups = () => findAll(H.tree(), n => n.type === "div" && n.props["data-pulse"] !== undefined)
      .map(n => (n.props.children as unknown[]).length)
    select("huapango")
    expect(groups()).toEqual([3, 3, 2, 2, 2])
    select("pop16")
    expect(groups()).toEqual([4, 4, 4, 4])
  })

  it("6/8 se presenta como corcheas de compás compuesto, no como tresillos", () => {
    select("seis-octavos")
    const hint = text(H.tree())
    expect(hint).toContain("6/8 · corcheas (compás compuesto)")
    expect(hint).not.toContain("tresillos")
  })

  it("PARAR durante el conteo no deja clicks, notas ni timers pendientes", () => {
    select("rock")
    press(/TOCAR/)
    vi.advanceTimersByTime(200)
    press(/PARAR/)
    const stopAt = H.audio.getAudioTime()
    vi.advanceTimersByTime(4000)
    expect(clicks().length, "el conteo ya había empezado").toBeGreaterThan(0)
    expect(clicks().filter(c => c.when > stopAt + 0.15).map(c => +(c.when - stopAt).toFixed(3)), "clicks tras parar (s)").toEqual([])
    expect(H.calls.some(c => c.fn === "stopAllGuitarNotes"), "stopAllGuitarNotes").toBe(true)
    expect(H.calls.some(c => c.fn === "stopBand"), "stopBand").toBe(true)
    expect(vi.getTimerCount(), "timers vivos tras parar").toBe(0)
  })

  it("cambiar de patrón mientras suena descarta los timers visuales del anterior", () => {
    select("rock")
    press(/TOCAR/)
    // Pasado el compás de conteo (3.43 s a 70 BPM), justo antes del golpe de 5.22 s: su timer
    // visual ya está agendado (el scheduler adelanta 120 ms)
    vi.advanceTimersByTime(5150)
    const before = vi.getTimerCount()
    select("pop")                       // stop() + start() con el patrón nuevo
    press(/PARAR/)
    expect(before).toBeGreaterThan(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("espacio alterna tocar/parar aunque haya un botón enfocado, salvo al escribir", () => {
    const btn = new HTMLButtonElement()
    expect(key("keydown", btn)).toBe(true)
    expect(playing()).toBe(true)
    expect(key("keyup", btn), "el keyup no debe activar el botón enfocado").toBe(true)
    key("keydown", btn, { repeat: true })   // tecla mantenida: no reinicia
    expect(playing()).toBe(true)
    key("keydown", btn)
    expect(playing()).toBe(false)
    expect(key("keydown", new HTMLInputElement())).toBe(false)
    expect(playing()).toBe(false)
    expect(key("keydown", btn, { metaKey: true })).toBe(false)
    expect(playing()).toBe(false)
  })

  it("el control de tempo tiene nombre accesible", () => {
    const sliders = findAll(H.tree(), n => n.type === "input" && n.props.type === "range")
    expect(sliders.length).toBeGreaterThan(0)
    for (const s of sliders) expect(s.props["aria-label"], `slider min=${s.props.min}`).toBeTruthy()
  })
})

// ─── Notas que agenda cada golpe ──────────────────────────────────────────────

describe("golpes de rasgueo → notas", () => {
  beforeEach(() => { H.resetClock() })
  const p = (id: string) => ALL_PATTERNS.find(x => x.id === id)!
  const notes = () => H.calls.filter(c => c.fn === "playGuitarString").map(c => ({ midi: c.args[0] as number, when: c.args[1] as number }))
  const strike = (id: string, s: number, bar = 0) => { H.calls.length = 0; playStroke(p(id), s, bar, 1, 0, 0.15); return notes() }

  it("la subida de una octava toca las dos notas (8vaA = La2 + La3, 8vaE = Mi3 + Mi4)", () => {
    expect(strike("kiko-octavas", 3).map(n => n.midi)).toEqual([57, 45])
    expect(strike("kiko-octavas", 11).map(n => n.midi)).toEqual([64, 52])
  })

  it("en los acordes abiertos la subida sigue en las 4 cuerdas agudas", () => {
    const pat = { ...p("corcheas"), chords: ["E"] }
    const BASE = [40, 45, 50, 55, 59, 64]
    for (const [name, frets] of Object.entries(OPEN_CHORDS)) {
      if ([2, 3, 4, 5].some(si => frets[si] < 0)) continue
      H.calls.length = 0
      playStroke({ ...pat, chords: [name] }, 1, 0, 1, 0, 0.15)
      expect(notes().map(n => n.midi), name).toEqual([5, 4, 3, 2].map(si => BASE[si] + frets[si]))
    }
  })

  it("bossa: los dedos pellizcan las 3 cuerdas agudas a la vez, sin bajo ni rasgueo", () => {
    const ns = strike("bossa", 3)                      // «+» del 2 sobre Cmaj7
    expect(ns.map(n => n.midi)).toEqual([64, 59, 55])  // Mi4 Si3 Sol3
    expect(new Set(ns.map(n => n.when)).size, "simultáneas").toBe(1)
  })

  it("ii–V–I con empuje: el 1 no se repite (ya sonó en la anticipación) salvo en la primera vuelta", () => {
    expect(strike("kiko-251", 0, 0).length, "primera vuelta: suena Em7").toBe(4)
    expect(strike("kiko-251", 0, 1), "compás 2: el A9 ya sonó en la «a» del 4").toEqual([])
    expect(strike("kiko-251", 15, 0).length).toBeGreaterThan(0)
  })
})
