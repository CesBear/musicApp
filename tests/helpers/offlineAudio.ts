// Renderiza el motor de audio real (lib/audio.ts + samples de public/) en Node con
// node-web-audio-api. Cada render usa módulos nuevos, así cada uno tiene su propio
// AudioContext y lee el preset de amplificador que se le pase.
import fs from "fs"
import path from "path"
import { vi } from "vitest"
import { OfflineAudioContext } from "node-web-audio-api"

export const SR = 44100
const PUBLIC = path.resolve(import.meta.dirname, "../../public")

export type Engine = {
  audio: typeof import("@/lib/audio")
  rhythm: typeof import("@/lib/rhythmAudio")
  band: typeof import("@/lib/band")
  sampler: typeof import("@/lib/sampler")
  amp: typeof import("@/lib/ampSettings")
}

export type Ctx = OfflineAudioContext & BaseAudioContext & { resume(): Promise<void> }

export type BootOptions = {
  /** Lo que hay guardado en localStorage["mm-amp"] (texto crudo); null = nada. */
  stored?: string | null
  /** false = toda descarga de samples falla (404): el motor queda en la síntesis. */
  samples?: boolean
  /** Descargas que fallan aunque samples sea true. */
  failFetch?: (url: string) => boolean
}

/**
 * Módulos nuevos sobre un OfflineAudioContext nuevo, sin crear todavía el contexto del
 * motor (lo crea la primera llamada a lib/audio). `fetched` registra cada descarga.
 */
export async function boot(seconds: number, opts: BootOptions = {}) {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * seconds), SR) as unknown as Ctx
  // El motor llama a resume() en cada nota; en un render offline eso reanudaría un
  // suspend() agendado. `resumeRendering` es el resume real, para pruebas que pausan el render.
  const resumeRendering = ctx.resume.bind(ctx)
  ctx.resume = async () => {}
  const g = globalThis as Record<string, unknown>
  g.window = { AudioContext: function () { return ctx } }
  const store: Record<string, string> = {}
  if (opts.stored != null) store["mm-amp"] = opts.stored
  g.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v } }
  const fetched: string[] = []
  g.fetch = async (u: string) => {
    fetched.push(u)
    const f = path.join(PUBLIC, u)
    if (opts.samples === false || opts.failFetch?.(u) || !fs.existsSync(f)) return { ok: false, status: 404 }
    const b = fs.readFileSync(f)
    return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }
  }
  // Decodificaciones en curso: la precarga pide todo de golpe y luego decodifica en paralelo
  let decoding = 0
  const decode = ctx.decodeAudioData.bind(ctx)
  ctx.decodeAudioData = (async (b: ArrayBuffer) => {
    decoding++
    try { return await decode(b) } finally { decoding-- }
  }) as typeof ctx.decodeAudioData
  vi.resetModules()
  const e: Engine = {
    audio: await import("@/lib/audio"),
    rhythm: await import("@/lib/rhythmAudio"),
    band: await import("@/lib/band"),
    sampler: await import("@/lib/sampler"),
    amp: await import("@/lib/ampSettings"),
  }
  /** Espera a que no quede ninguna decodificación en curso (fin de la precarga). */
  const settle = async (timeoutMs = 30_000) => {
    const deadline = Date.now() + timeoutMs
    do await new Promise(r => setTimeout(r, 50))
    while (decoding > 0 && Date.now() < deadline)
  }
  return { ctx, e, fetched, settle, resumeRendering }
}

/** Espera a que la precarga deje listos samples de nota y de rasgueo muteado (o false al vencer el plazo). */
export async function waitForSamples(ctx: Ctx, e: Engine, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs
  while (!e.sampler.getGuitarSample(ctx, 57, 0.11) || !e.sampler.getMutedSample(ctx)) {
    if (Date.now() > deadline) return false
    await new Promise(r => setTimeout(r, 100))
  }
  return true
}

/**
 * `amp`: id de preset o ajustes completos guardados. Con `samples: false` todo suena con la
 * síntesis de respaldo (determinista: sirve para comparar renders muestra a muestra).
 */
export async function render(seconds: number, amp: string | Record<string, unknown>, schedule: (e: Engine) => void, opts: { samples?: boolean } = {}) {
  const stored = JSON.stringify(typeof amp === "string" ? { preset: amp } : amp)
  const { ctx, e } = await boot(seconds, { stored, samples: opts.samples })
  if (opts.samples === false) e.audio.getAudioTime()
  else {
    // Crea el contexto (dispara la precarga) y espera a que haya samples reales:
    // si no, el motor cae a la síntesis de respaldo y mediríamos otra cosa.
    e.audio.playGuitarString(40, seconds - 0.05, 0.0001)
    if (!(await waitForSamples(ctx, e))) throw new Error("los samples de guitarra no cargaron")
  }
  schedule(e)
  const buf = await ctx.startRendering()
  return { L: buf.getChannelData(0), R: buf.getChannelData(1), sr: SR }
}

export function stats(a: { L: Float32Array; R: Float32Array; sr: number }, from = 0, to = Infinity) {
  const i0 = Math.floor(from * a.sr), i1 = Math.min(a.L.length, Math.floor(to * a.sr))
  let peak = 0, ss = 0, clip = 0, lr = 0, ll = 0, rr = 0
  for (let i = i0; i < i1; i++) {
    const l = a.L[i], r = a.R[i]
    const m = Math.max(Math.abs(l), Math.abs(r))
    if (m > peak) peak = m
    if (m >= 0.99) clip++
    ss += l * l; lr += l * r; ll += l * l; rr += r * r
  }
  return { peak, rms: Math.sqrt(ss / Math.max(1, i1 - i0)), clip, correlation: lr / Math.sqrt(ll * rr || 1) }
}

/** Primer instante (s), desde `from`, en que la señal supera el umbral. */
export function onset(a: { L: Float32Array; sr: number }, from = 0, threshold = 0.01) {
  for (let i = Math.floor(from * a.sr); i < a.L.length; i++) if (Math.abs(a.L[i]) > threshold) return i / a.sr
  return Infinity
}
