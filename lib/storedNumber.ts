"use client"

// Un número guardado en localStorage (p. ej. el tempo al que quedó cada ejercicio) sin romper la
// hidratación: el servidor no lo conoce, así que al hidratar vale `fallback` y justo después React
// aplica el guardado.
import { useCallback, useSyncExternalStore } from "react"

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb); window.addEventListener("storage", cb)
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb) }
}

/** Lo guardado en `key`, redondeado y acotado a [min, max]; `fallback` si no hay nada o no es un número. */
export function readStoredNumber(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = localStorage.getItem(key)
    const n = raw === null || raw.trim() === "" ? NaN : Number(raw)
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback
  } catch { return fallback }   // sin localStorage (modo privado, servidor)
}

export function useStoredNumber(key: string, fallback: number, min: number, max: number): [number, (v: number) => void] {
  const value = useSyncExternalStore(subscribe, () => readStoredNumber(key, fallback, min, max), () => fallback)
  const set = useCallback((v: number) => {
    try { localStorage.setItem(key, String(Math.min(max, Math.max(min, Math.round(v))))) } catch { /* solo en memoria no hay: se queda el anterior */ }
    listeners.forEach(l => l())
  }, [key, min, max])
  return [value, set]
}
