// Ajustes del amplificador y los efectos de guitarra: presets, persistencia en
// localStorage y suscripción para que la UI y el motor de audio (lib/amp.ts)
// estén siempre sincronizados. Sin dependencias de audio: se puede importar en SSR.

export type AmpPresetId = "limpio" | "crunch" | "lead" | "directo"

export interface AmpSettings {
  preset:    AmpPresetId
  amp:       boolean   // false = señal directa (sin preamp ni gabinete)
  drive:     number    // 0–1: saturación del preamp
  bass:      number    // dB, −12…12
  mid:       number
  treble:    number
  chorus:    number    // 0–1: mezcla
  delay:     number    // 0–1: mezcla
  delayTime: number    // segundos
  reverb:    number    // 0–1: mezcla
}

export const AMP_PRESETS: Record<AmpPresetId, { label: string; desc: string; settings: AmpSettings }> = {
  limpio: {
    label: "Limpio", desc: "Single coil limpio con chorus: funk-pop, pop, baladas",
    settings: { preset: "limpio", amp: true, drive: 0.12, bass: 0, mid: -2, treble: 3, chorus: 0.55, delay: 0.1, delayTime: 0.32, reverb: 0.25 },
  },
  crunch: {
    label: "Crunch", desc: "Amplificador al borde de la saturación: rock, blues",
    settings: { preset: "crunch", amp: true, drive: 0.5, bass: 1, mid: 2, treble: 1, chorus: 0, delay: 0.08, delayTime: 0.28, reverb: 0.16 },
  },
  lead: {
    label: "Lead", desc: "Saturado con delay para solos y melodías",
    settings: { preset: "lead", amp: true, drive: 0.8, bass: 0, mid: 3, treble: 0, chorus: 0, delay: 0.32, delayTime: 0.38, reverb: 0.22 },
  },
  directo: {
    label: "Directo", desc: "Sin amplificador ni efectos (el palm mute conserva su distorsión)",
    settings: { preset: "directo", amp: false, drive: 0, bass: 0, mid: 0, treble: 0, chorus: 0, delay: 0, delayTime: 0.3, reverb: 0 },
  },
}

/** Rangos válidos de cada valor numérico (los de las perillas de AmpPanel). */
export const AMP_RANGES: Record<Exclude<keyof AmpSettings, "preset" | "amp">, [number, number]> = {
  drive: [0, 1], bass: [-12, 12], mid: [-12, 12], treble: [-12, 12],
  chorus: [0, 1], delay: [0, 1], delayTime: [0.05, 2], reverb: [0, 1],
}

const KEY = "mm-amp"
const DEFAULT: AmpPresetId = "limpio"
const listeners = new Set<(s: AmpSettings) => void>()
let current: AmpSettings | null = null

const isPreset = (id: unknown): id is AmpPresetId =>
  typeof id === "string" && Object.prototype.hasOwnProperty.call(AMP_PRESETS, id)

// Lo guardado puede venir de otra versión de la app o estar corrupto: preset desconocido →
// el predeterminado; cada número, finito y dentro de su rango, si no el del preset; claves
// desconocidas fuera (si no, el panel marcaría el preset como editado).
function sanitize(saved: unknown): AmpSettings {
  const o = (saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}) as Record<string, unknown>
  const preset = isPreset(o.preset) ? o.preset : DEFAULT
  const base = AMP_PRESETS[preset].settings
  const out: AmpSettings = { ...base, preset, amp: typeof o.amp === "boolean" ? o.amp : base.amp }
  for (const k of Object.keys(AMP_RANGES) as (keyof typeof AMP_RANGES)[]) {
    const v = o[k], [lo, hi] = AMP_RANGES[k]
    if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, v))
  }
  return out
}

function load(): AmpSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return sanitize(JSON.parse(raw))
  } catch { /**/ }
  return AMP_PRESETS[DEFAULT].settings
}

export function getAmpSettings(): AmpSettings {
  if (!current) current = load()
  return current
}

export function setAmpSettings(next: Partial<AmpSettings>) {
  current = sanitize({ ...getAmpSettings(), ...next })
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /**/ }
  listeners.forEach(l => l(current!))
}

export function selectAmpPreset(id: AmpPresetId) {
  setAmpSettings(AMP_PRESETS[id].settings)
}

export function subscribeAmp(l: (s: AmpSettings) => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
