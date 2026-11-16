// ─── Types ───────────────────────────────────────────────────────────────────

export type LessonMaterial = {
  id:         string
  lesson_id:  string
  kind:       "pdf" | "audio" | "tab" | "video"
  label:      string
  url:        string | null
  size:       string | null
  duration:   string | null
  created_at: string
}

export type Lesson = {
  id:         string
  week:       string
  title:      string
  date:       string
  duration:   string
  status:     "current" | "done" | "pending"
  focus:      string | null
  homework:   number
  notes:      string | null
  created_at: string
  updated_at: string
  materials?: LessonMaterial[]
}

export type PracticeSession = {
  id:           string
  date:         string
  duration_min: number
  what:         string | null
  notes:        string | null
  bpm:          number | null
  mood:         number | null
  created_at:   string
}

// ─── Errores ─────────────────────────────────────────────────────────────────

/** La API respondió con error (sesión vencida, datos inválidos, servidor caído…). */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = "ApiError"
  }
}

async function ensureOk(res: Response, action: string): Promise<void> {
  if (res.ok) return
  let detail = ""
  try {
    const body = await res.json()
    if (body && typeof body.error === "string") detail = body.error
  } catch { /* cuerpo vacío o no JSON */ }
  const why = res.status === 401 ? "tu sesión expiró, volvé a iniciar sesión"
    : detail || `el servidor respondió ${res.status}`
  throw new ApiError(`No se pudo ${action}: ${why}`, res.status)
}

/** Avisa al resto de la app (p. ej. la racha del Sidebar) que cambiaron las sesiones de práctica. */
function practiceChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("mm:practice-changed"))
}

// ─── Practice Sessions ───────────────────────────────────────────────────────

export async function getPracticeSessions(): Promise<PracticeSession[]> {
  const res = await fetch("/api/sessions")
  await ensureOk(res, "cargar las sesiones de práctica")
  return res.json()
}

export async function addPracticeSession(
  data: Omit<PracticeSession, "id" | "created_at">,
): Promise<PracticeSession> {
  const res = await fetch("/api/sessions", {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(data),
  })
  await ensureOk(res, "guardar la sesión de práctica")
  const entry: PracticeSession = await res.json()
  practiceChanged()
  return entry
}

export async function deletePracticeSession(id: string): Promise<void> {
  const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, { method: "DELETE" })
  await ensureOk(res, "borrar la sesión de práctica")
  practiceChanged()
}

// ─── Lessons ─────────────────────────────────────────────────────────────────

export async function getLessons(): Promise<Lesson[]> {
  const res = await fetch("/api/lessons")
  await ensureOk(res, "cargar las lecciones")
  return res.json()
}

export async function addLesson(
  data: Omit<Lesson, "id" | "created_at" | "updated_at" | "materials">,
): Promise<Lesson> {
  const res = await fetch("/api/lessons", {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(data),
  })
  await ensureOk(res, "guardar la lección")
  return res.json()
}

export async function updateLesson(
  id: string,
  data: Partial<Omit<Lesson, "id" | "created_at" | "materials">>,
): Promise<Lesson> {
  const res = await fetch(`/api/lessons/${encodeURIComponent(id)}`, {
    method:  "PATCH",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(data),
  })
  await ensureOk(res, "actualizar la lección")
  return res.json()
}

export async function deleteLesson(id: string): Promise<void> {
  const res = await fetch(`/api/lessons/${encodeURIComponent(id)}`, { method: "DELETE" })
  await ensureOk(res, "borrar la lección")
}

export function getLessonMaterials(_lessonId: string): LessonMaterial[] {
  return []
}
