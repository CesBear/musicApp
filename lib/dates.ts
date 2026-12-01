// Días de práctica como claves "AAAA-MM-DD" en hora LOCAL del alumno.
//
// No usar toISOString().slice(0, 10): da el día en UTC, que en México cambia a las 18:00
// (una sesión a las 19:30 del 15 quedaba guardada el 16). Tampoco new Date("AAAA-MM-DD"):
// eso es la medianoche UTC, las 18:00 del día anterior en México.

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const pad = (n: number) => String(n).padStart(2, "0")

/** Día local de `d`: "2026-11-15". */
export function localDayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Medianoche local del día `key` (Invalid Date si la clave no es "AAAA-MM-DD"). */
export function parseDayKey(key: string): Date {
  const m = KEY_RE.exec(key)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(NaN)
}

/** ¿Es una clave de día válida? ("2026-02-30" no lo es) */
export function isDayKey(s: unknown): s is string {
  if (typeof s !== "string" || !KEY_RE.test(s)) return false
  const d = parseDayKey(s)
  return !isNaN(d.getTime()) && localDayKey(d) === s
}

/** El día `n` días después (o antes, si es negativo) de `key`. */
export function addDays(key: string, n: number): string {
  const m = KEY_RE.exec(key)
  if (!m) return key
  // A mediodía: inmune a los cambios de horario que caen a medianoche.
  return localDayKey(new Date(+m[1], +m[2] - 1, +m[3] + n, 12))
}

/** Los últimos `n` días hasta `today` incluido, del más antiguo al más reciente. */
export function lastDays(n: number, today: string = localDayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)))
}

type Dated = { date: string; created_at?: string | null }

/**
 * Día (local) en que se hizo una sesión guardada.
 *
 * Antes la app guardaba `date` con toISOString(), es decir, el día UTC del momento de guardar,
 * y eso sigue en los datos. Si `date` coincide con el día UTC de `created_at` (la hora del
 * servidor al guardarla), es una de esas claves: se lee el día local de `created_at`. Si no
 * coincide (fecha elegida a mano, o una clave ya local de la tarde), `date` se queda igual.
 * Para las sesiones nuevas, con clave local, el resultado es el mismo `date`.
 * No reescribe nada guardado.
 */
export function sessionDayKey(s: Dated): string {
  if (!s.created_at) return s.date
  const created = new Date(s.created_at)
  if (isNaN(created.getTime())) return s.date
  return created.toISOString().slice(0, 10) === s.date ? localDayKey(created) : s.date
}

export type PracticeLike = Dated & { duration_min: number }

export type PracticeStats = {
  minutesByDay: Map<string, number>
  /**
   * Días seguidos con práctica hasta hoy; si hoy todavía no hay práctica, hasta ayer: la racha
   * sigue viva todo el día y solo se pierde al pasar un día entero sin practicar. (Antes
   * amanecía en 0 aunque llevaras 20 días seguidos, hasta registrar la sesión del día.)
   */
  streak:        number
  /** ¿Ya hay práctica registrada hoy? Si no, la racha está «en juego». */
  practicedToday: boolean
  /** "Esta semana": los últimos 7 días, hoy incluido. */
  weekMinutes:   number
  weekSessions:  number
  totalMinutes:  number
  practicedDays: number
}

const minutesOf = (s: { duration_min: number }) =>
  typeof s.duration_min === "number" && Number.isFinite(s.duration_min) && s.duration_min > 0 ? s.duration_min : 0

/** Estadísticas de práctica: la misma cuenta para Mi Progreso y la barra lateral. */
export function practiceStats(sessions: readonly PracticeLike[], today: string = localDayKey()): PracticeStats {
  const minutesByDay = new Map<string, number>()
  const weekStart = addDays(today, -6)
  let weekMinutes = 0, weekSessions = 0, totalMinutes = 0

  for (const s of sessions) {
    const mins = minutesOf(s)
    totalMinutes += mins
    const day = sessionDayKey(s)
    if (!isDayKey(day)) continue
    minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + mins)
    if (day >= weekStart && day <= today) { weekMinutes += mins; weekSessions++ }
  }

  const practicedToday = minutesByDay.has(today)
  let streak = 0
  for (let day = practicedToday ? today : addDays(today, -1); minutesByDay.has(day); day = addDays(day, -1)) streak++

  return { minutesByDay, streak, practicedToday, weekMinutes, weekSessions, totalMinutes, practicedDays: minutesByDay.size }
}
