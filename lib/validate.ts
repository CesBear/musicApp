// Validación de los cuerpos que llegan a /api/*. Nada del cliente se guarda tal cual: cada ruta
// lista los campos que acepta (con tipo, largo máximo y rango) y el resto se descarta. id,
// created_at, updated_at y materials los pone siempre el servidor.
import { NextResponse } from "next/server"
import type { Lesson, PracticeSession } from "@/lib/storage"

export const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 })

/** Lee el JSON del cuerpo; si no es un objeto (JSON roto, null, array, string…) → 400. */
export async function readJsonObject(req: Request): Promise<Record<string, unknown> | Response> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return badRequest("El cuerpo no es JSON válido.")
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return badRequest("Se esperaba un objeto JSON.")
  }
  return body as Record<string, unknown>
}

class Invalid extends Error {}
const fail = (field: string, why: string): never => { throw new Invalid(`Campo "${field}": ${why}.`) }

const str = (b: Record<string, unknown>, f: string, max: number): string => {
  const v = b[f]
  if (typeof v !== "string") return fail(f, "tiene que ser texto")
  if (v.length > max) return fail(f, `máximo ${max} caracteres`)
  return v
}
const strOrNull = (b: Record<string, unknown>, f: string, max: number): string | null =>
  b[f] === null ? null : str(b, f, max)
const int = (b: Record<string, unknown>, f: string, min: number, max: number): number => {
  const v = b[f]
  if (typeof v !== "number" || !Number.isInteger(v)) return fail(f, "tiene que ser un número entero")
  if (v < min || v > max) return fail(f, `entre ${min} y ${max}`)
  return v
}
const intOrNull = (b: Record<string, unknown>, f: string, min: number, max: number): number | null =>
  b[f] === null ? null : int(b, f, min, max)
const oneOf = <T extends string>(b: Record<string, unknown>, f: string, values: readonly T[]): T => {
  const v = b[f]
  if (typeof v !== "string" || !values.includes(v as T)) return fail(f, `tiene que ser ${values.join(" | ")}`)
  return v as T
}
const has = (b: Record<string, unknown>, f: string) => b[f] !== undefined

/** Ejecuta un parser de campos; un campo inválido → 400 con el motivo. */
function parse<T>(fn: () => T): T | Response {
  try {
    return fn()
  } catch (e) {
    if (e instanceof Invalid) return badRequest(e.message)
    throw e
  }
}

// ─── Sesiones de práctica ────────────────────────────────────────────────────

export type PracticeSessionInput = Omit<PracticeSession, "id" | "created_at">

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** POST /api/sessions — mismos campos que manda lib/storage.addPracticeSession. */
export const parsePracticeSession = (b: Record<string, unknown>) => parse<PracticeSessionInput>(() => {
  const date = str(b, "date", 10)
  if (!ISO_DAY.test(date) || Number.isNaN(Date.parse(date))) fail("date", "formato AAAA-MM-DD")
  return {
    date,
    duration_min: int(b, "duration_min", 1, 24 * 60),
    what:         has(b, "what")  ? strOrNull(b, "what", 500)    : null,
    notes:        has(b, "notes") ? strOrNull(b, "notes", 5000)  : null,
    bpm:          has(b, "bpm")   ? intOrNull(b, "bpm", 1, 1000) : null,
    mood:         has(b, "mood")  ? intOrNull(b, "mood", 1, 5)   : null,
  }
})

// ─── Lecciones ───────────────────────────────────────────────────────────────

export type LessonInput = Omit<Lesson, "id" | "created_at" | "updated_at" | "materials">

const LESSON_STATUS = ["current", "done", "pending"] as const

/** Campos editables de una lección; solo los presentes en el cuerpo. */
function lessonFields(b: Record<string, unknown>): Partial<LessonInput> {
  const out: Partial<LessonInput> = {}
  if (has(b, "week"))     out.week     = str(b, "week", 80)
  if (has(b, "title"))    out.title    = str(b, "title", 200)
  if (has(b, "date"))     out.date     = str(b, "date", 80)
  if (has(b, "duration")) out.duration = str(b, "duration", 40)
  if (has(b, "status"))   out.status   = oneOf(b, "status", LESSON_STATUS)
  if (has(b, "focus"))    out.focus    = strOrNull(b, "focus", 500)
  if (has(b, "homework")) out.homework = int(b, "homework", 0, 1000)
  if (has(b, "notes"))    out.notes    = strOrNull(b, "notes", 5000)
  return out
}

/** POST /api/lessons — los campos que falten toman el valor por defecto del formulario. */
export const parseNewLesson = (b: Record<string, unknown>) => parse<LessonInput>(() => ({
  week: "", title: "", date: "", duration: "", status: "current", focus: null, homework: 0, notes: null,
  ...lessonFields(b),
}))

/** PATCH /api/lessons/[id] — cambio parcial. */
export const parseLessonPatch = (b: Record<string, unknown>) => parse<Partial<LessonInput>>(() => lessonFields(b))

// ─── Registro ────────────────────────────────────────────────────────────────

export const PASSWORD_MIN = 6
export const PASSWORD_MAX_BYTES = 72   // bcrypt ignora en silencio lo que pase de 72 bytes
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type RegisterInput = { name: string; email: string; password: string; code: string }

export function parseRegister(b: Record<string, unknown>): RegisterInput | Response {
  const text = (f: string) => typeof b[f] === "string" ? b[f] as string : ""
  const name     = text("name").trim()
  const email    = text("email").trim().toLowerCase()
  const password = text("password")
  const code     = text("code").trim()

  if (!name || !email || !password || !code) return badRequest("Completá todos los campos.")
  if (name.length > 80) return badRequest("El nombre puede tener hasta 80 caracteres.")
  if (email.length > 254 || !EMAIL.test(email)) return badRequest("El email no es válido.")
  if (password.length < PASSWORD_MIN) return badRequest(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`)
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return badRequest(`La contraseña es demasiado larga (máximo ${PASSWORD_MAX_BYTES} caracteres).`)
  }
  if (code.length > 64) return badRequest("Código de invitación inválido o ya usado.")
  return { name, email, password, code }
}

/** Ids de registros que vienen en la URL: los genera el servidor (UUID), nunca son largos. */
export const isRecordId = (id: string) => id.length > 0 && id.length <= 100
