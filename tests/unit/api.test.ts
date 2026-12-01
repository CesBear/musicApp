// Pruebas del servidor: rutas /api/* y la validación del login (lib/credentials, lo que llama el
// `authorize` de NextAuth), llamadas de verdad, contra un Redis en memoria
// (tests/helpers/fakeRedis.ts) que intercala las peticiones en paralelo como la red. Nunca se
// conecta al Redis real: lib/redis está reemplazado y las credenciales de Upstash se borran del
// entorno antes de importar nada. `auth()` (la sesión) se simula: NextAuth no carga en vitest.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import bcrypt from "bcryptjs"

const state = vi.hoisted(() => {
  delete process.env.UPSTASH_REDIS_REST_URL
  delete process.env.UPSTASH_REDIS_REST_TOKEN
  delete process.env.ALLOWED_EMAIL
  delete process.env.ALLOWED_PASSWORD
  return { session: null as null | { user: Record<string, unknown> } }
})

vi.mock("@/lib/redis", async () => {
  const { createFakeRedis } = await import("../helpers/fakeRedis")
  return { redis: createFakeRedis() }
})
vi.mock("@/auth", () => ({ auth: vi.fn(async () => state.session) }))

import { redis } from "@/lib/redis"
import { checkCredentials } from "@/lib/credentials"
import * as sessions from "@/app/api/sessions/route"
import * as sessionById from "@/app/api/sessions/[id]/route"
import * as lessons from "@/app/api/lessons/route"
import * as lessonById from "@/app/api/lessons/[id]/route"
import * as register from "@/app/api/register/route"
import { createInvite } from "@/lib/invites"
import type { FakeRedis } from "../helpers/fakeRedis"
import type { Lesson, PracticeSession } from "@/lib/storage"

const R = redis as unknown as FakeRedis
const ORIGIN = "http://localhost:3999"

const jsonReq = (method: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/api/x`, { method, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) })
const rawReq = (method: string, body: string) =>
  new Request(`${ORIGIN}/api/x`, { method, headers: { "content-type": "application/json" }, body })
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })
const loginReq = (ip = "203.0.113.7") =>
  new Request(`${ORIGIN}/api/auth/callback/credentials`, { method: "POST", headers: { "x-forwarded-for": ip } })

const practice = (over: Partial<PracticeSession> = {}) => ({
  date: "2026-11-16", duration_min: 60, what: "Vai30h:tecnica:c1", notes: "30 Horas · Hora 1", bpm: null, mood: null, ...over,
})
const lessonBody = (over: Partial<Lesson> = {}) => ({
  week: "Semana 13", title: "Pentatónica", date: "20 May 2026", duration: "60 min",
  focus: null, homework: 2, notes: null, status: "current" as Lesson["status"], ...over,
})

// Corre un escenario en paralelo varias veces: una con latencia fija (los read-modify-write en
// paralelo se pisan siempre) y otras con latencia al azar (intercalados distintos).
async function underRaces(scenario: () => Promise<void>) {
  for (const jitter of [false, true, true, true, true, true]) {
    R._reset()
    R._setLatency(4, jitter)
    await scenario()
  }
}

const getSessions = async () => (await (await sessions.GET()).json()) as PracticeSession[]
const getLessons  = async () => (await (await lessons.GET()).json()) as Lesson[]
const postSession = async (over: Partial<PracticeSession> = {}) =>
  (await (await sessions.POST(jsonReq("POST", practice(over)))).json()) as PracticeSession
const postLesson = async (over: Partial<Lesson> = {}) =>
  (await (await lessons.POST(jsonReq("POST", lessonBody(over)))).json()) as Lesson

beforeEach(() => {
  R._reset()
  state.session = { user: { id: "u1", name: "Ana", email: "ana@x.com" } }
  delete process.env.ALLOWED_EMAIL
  delete process.env.ALLOWED_PASSWORD
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

// ─── 2. Login ────────────────────────────────────────────────────────────────

describe("login (authorize)", () => {
  it("sin ALLOWED_EMAIL/ALLOWED_PASSWORD, un POST que solo trae csrfToken NO inicia sesión", async () => {
    // Lo que NextAuth pasa a authorize: el cuerpo del form, sin email ni password
    expect(await checkCredentials({ csrfToken: "x", callbackUrl: "/escalas" }, loginReq())).toBeNull()
    expect(await checkCredentials({}, loginReq())).toBeNull()
    expect(await checkCredentials(undefined)).toBeNull()
  })

  it("variables vacías tampoco habilitan la cuenta legacy", async () => {
    process.env.ALLOWED_EMAIL = ""
    process.env.ALLOWED_PASSWORD = ""
    expect(await checkCredentials({}, loginReq())).toBeNull()
    expect(await checkCredentials({ email: "", password: "" }, loginReq())).toBeNull()
  })

  it("con las variables puestas, un cuerpo sin email devuelve null (no revienta → error=Configuration)", async () => {
    process.env.ALLOWED_EMAIL = "profe@x.com"
    process.env.ALLOWED_PASSWORD = "clave-del-profe"
    await expect(checkCredentials({ password: "clave-del-profe" }, loginReq())).resolves.toBeNull()
    await expect(checkCredentials({ email: ["profe@x.com"], password: "clave-del-profe" }, loginReq())).resolves.toBeNull()
  })

  it("la cuenta legacy entra solo con su contraseña exacta", async () => {
    process.env.ALLOWED_EMAIL = "profe@x.com"
    process.env.ALLOWED_PASSWORD = "clave-del-profe"
    expect(await checkCredentials({ email: "profe@x.com", password: "clave-del-profe" }, loginReq()))
      .toEqual({ id: "1", name: "Estudiante", email: "profe@x.com" })
    expect(await checkCredentials({ email: "profe@x.com", password: "clave-del-profX" }, loginReq())).toBeNull()
    expect(await checkCredentials({ email: "profe@x.com", password: "clave" }, loginReq())).toBeNull()
  })

  it("un email que no existe igual pasa por bcrypt (no se puede medir si la cuenta existe)", async () => {
    const compare = vi.spyOn(bcrypt, "compare")
    expect(await checkCredentials({ email: "nadie@x.com", password: "lo-que-sea" }, loginReq())).toBeNull()
    expect(compare).toHaveBeenCalledTimes(1)
  })

  it("usuario registrado: entra con su contraseña, no con otra", async () => {
    R._seed("invite:CODIGOVALIDO1234567", { createdAt: "x" })
    const res = await register.POST(jsonReq("POST", { name: "Ana", email: "Ana@X.com", password: "secreto1", code: "codigovalido1234567" }))
    expect(res.status).toBe(200)
    expect(await checkCredentials({ email: "ana@x.com", password: "secreto1" }, loginReq())).toMatchObject({ email: "ana@x.com", name: "Ana" })
    expect(await checkCredentials({ email: "ana@x.com", password: "secreto2" }, loginReq())).toBeNull()
  })

  it("limita los intentos por IP + email (10 cada 15 min) y después de la ventana vuelve a dejar", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-11-16T10:00:00Z"))
    process.env.ALLOWED_EMAIL = "profe@x.com"
    process.env.ALLOWED_PASSWORD = "clave-del-profe"
    for (let i = 0; i < 10; i++) {
      expect(await checkCredentials({ email: "profe@x.com", password: `mala-${i}` }, loginReq("198.51.100.1"))).toBeNull()
    }
    // El intento 11 se rechaza aunque la contraseña sea la correcta
    await expect(checkCredentials({ email: "profe@x.com", password: "clave-del-profe" }, loginReq("198.51.100.1")))
      .resolves.toBe("rate_limited")
    // Otra IP, u otro email desde la misma IP, no están bloqueados
    expect(await checkCredentials({ email: "profe@x.com", password: "clave-del-profe" }, loginReq("198.51.100.2"))).not.toBeNull()
    expect(await checkCredentials({ email: "otro@x.com", password: "x" }, loginReq("198.51.100.1"))).toBeNull()
    // Pasada la ventana
    vi.setSystemTime(new Date("2026-11-16T10:15:01Z"))
    expect(await checkCredentials({ email: "profe@x.com", password: "clave-del-profe" }, loginReq("198.51.100.1"))).not.toBeNull()
  })

  it("si Redis falla en el limitador, deja pasar (fail-open) en vez de bloquear a todos", async () => {
    process.env.ALLOWED_EMAIL = "profe@x.com"
    process.env.ALLOWED_PASSWORD = "clave-del-profe"
    vi.spyOn(console, "error").mockImplementation(() => {})
    R._failOn(cmd => cmd === "incr")
    expect(await checkCredentials({ email: "profe@x.com", password: "clave-del-profe" }, loginReq())).not.toBeNull()
  })
})

// ─── 3. Escrituras atómicas + migración ──────────────────────────────────────

describe("sesiones de práctica: sin escrituras perdidas", () => {
  it("borrar 2 de 3 en paralelo (Promise.all de entrenamiento) borra las 2", () => underRaces(async () => {
    const c = await postSession({ what: "c" })
    const b = await postSession({ what: "b" })
    const a = await postSession({ what: "a" })
    await Promise.all([a, b].map(s => sessionById.DELETE(jsonReq("DELETE", null), ctx(s.id))))
    expect((await getSessions()).map(s => s.id)).toEqual([c.id])
  }))

  it("5 POST en paralelo guardan las 5", () => underRaces(async () => {
    const created = await Promise.all([1, 2, 3, 4, 5].map(i => postSession({ what: `t${i}` })))
    const stored = await getSessions()
    expect(stored).toHaveLength(5)
    expect(new Set(stored.map(s => s.id))).toEqual(new Set(created.map(s => s.id)))
  }))

  it("orden: más nuevas primero, como antes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const ids: string[] = []
    for (let i = 0; i < 4; i++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 10, 16, 10, i)))
      ids.push((await postSession({ what: `n${i}` })).id)
    }
    expect((await getSessions()).map(s => s.id)).toEqual(ids.reverse())
  })
})

describe("migración desde el array viejo", () => {
  const legacy = [
    { id: "s3", date: "2026-11-03", duration_min: 30, what: "c", notes: null, bpm: 90, mood: 4, created_at: "2026-11-03T10:00:00.000Z" },
    { id: "s2", date: "2026-11-02", duration_min: 45, what: "b", notes: "x", bpm: null, mood: null, created_at: "2026-11-02T10:00:00.000Z" },
    { id: "s1", date: "2026-11-01", duration_min: 60, what: "a", notes: null, bpm: null, mood: 3, created_at: "2026-11-01T10:00:00.000Z" },
  ]

  it("GET devuelve exactamente el array viejo (mismo orden y forma) y el array queda de respaldo", async () => {
    R._seed("sessions:u1", legacy)
    expect(await getSessions()).toEqual(legacy)
    expect(await getSessions()).toEqual(legacy)        // idempotente: no duplica
    expect(R._peek("sessions:u1")).toEqual(legacy)     // la clave vieja no se toca
  })

  it("lo borrado después de migrar no resucita desde la copia vieja", async () => {
    R._seed("sessions:u1", legacy)
    await sessionById.DELETE(jsonReq("DELETE", null), ctx("s2"))
    expect((await getSessions()).map(s => s.id)).toEqual(["s3", "s1"])
    expect((await getSessions()).map(s => s.id)).toEqual(["s3", "s1"])
    // Borrar todo deja la colección vacía (no vuelve a migrar el array viejo)
    await Promise.all(["s3", "s1"].map(id => sessionById.DELETE(jsonReq("DELETE", null), ctx(id))))
    expect(await getSessions()).toEqual([])
  })

  it("migración concurrente con borrados y altas en paralelo: nada se pierde ni resucita", () => underRaces(async () => {
    R._seed("sessions:u1", legacy)
    const [, , , , , added] = await Promise.all([
      sessions.GET(),
      sessionById.DELETE(jsonReq("DELETE", null), ctx("s1")),
      sessions.GET(),
      sessionById.DELETE(jsonReq("DELETE", null), ctx("s2")),
      sessions.GET(),
      postSession({ what: "nueva" }),
    ])
    const ids = (await getSessions()).map(s => s.id).sort()
    expect(ids).toEqual([added.id, "s3"].sort())
  }))

  it("altas del código viejo después de migrar (producción antes del deploy, o un rollback) aparecen; lo borrado no vuelve", async () => {
    R._seed("sessions:u1", legacy)
    expect(await getSessions()).toEqual(legacy)                       // migra (p. ej. desde el dev server)
    await sessionById.DELETE(jsonReq("DELETE", null), ctx("s2"))      // borrado en el formato nuevo
    const late = { ...legacy[0], id: "s4", what: "d", created_at: "2026-11-04T10:00:00.000Z" }
    R._seed("sessions:u1", [late, ...legacy])                        // el código viejo agrega al array
    expect((await getSessions()).map(s => s.id)).toEqual(["s4", "s3", "s1"])
    expect((await getSessions()).map(s => s.id)).toEqual(["s4", "s3", "s1"])   // una sola vez
    await sessionById.DELETE(jsonReq("DELETE", null), ctx("s4"))      // y una vez importada se puede borrar
    expect((await getSessions()).map(s => s.id)).toEqual(["s3", "s1"])
  })

  it("dos GET en paralelo importan una alta tardía una sola vez", () => underRaces(async () => {
    R._seed("sessions:u1", legacy)
    await getSessions()
    const late = { ...legacy[0], id: "s4", created_at: "2026-11-04T10:00:00.000Z" }
    R._seed("sessions:u1", [late, ...legacy])
    const [a, b] = await Promise.all([getSessions(), getSessions()])
    expect(a.length + b.length).toBeGreaterThanOrEqual(7)            // al menos uno ya la ve
    expect((await getSessions()).map(s => s.id)).toEqual(["s4", "s3", "s2", "s1"])
  }))

  it("ids repetidos en el array viejo (PATCH viejo) se conservan los dos", async () => {
    R._seed("lessons:u1", [
      { ...lessonBody({ title: "A" }), id: "dup", created_at: "2026-01-02T00:00:00.000Z", updated_at: "x" },
      { ...lessonBody({ title: "B" }), id: "dup", created_at: "2026-01-01T00:00:00.000Z", updated_at: "x" },
    ])
    const got = await getLessons()
    expect(got.map(l => l.title)).toEqual(["A", "B"])
    expect(new Set(got.map(l => l.id)).size).toBe(2)
  })

  it("si Redis falla al leer el array viejo, no se crea un hash vacío", async () => {
    R._seed("sessions:u1", legacy)
    R._failOn(cmd => cmd === "get")
    await expect(sessions.GET()).rejects.toThrow()
    R._failOn(() => false)
    expect(await getSessions()).toEqual(legacy)
  })
})

describe("lecciones: sin escrituras perdidas", () => {
  it("PATCH de una y DELETE de otra en paralelo: se aplican los dos", () => underRaces(async () => {
    const l1 = await postLesson({ title: "L1" })
    const l2 = await postLesson({ title: "L2" })
    await Promise.all([
      lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx(l1.id)),
      lessonById.DELETE(jsonReq("DELETE", null), ctx(l2.id)),
    ])
    const got = await getLessons()
    expect(got.map(l => [l.id, l.status])).toEqual([[l1.id, "done"]])
  }))

  it("PATCH y DELETE de la misma lección en paralelo: no resucita", () => underRaces(async () => {
    const l = await postLesson()
    await Promise.all([
      lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx(l.id)),
      lessonById.DELETE(jsonReq("DELETE", null), ctx(l.id)),
    ])
    expect(await getLessons()).toEqual([])
  }))

  it("dos PATCH de campos distintos de la misma lección en paralelo: se aplican los dos", () => underRaces(async () => {
    const l = await postLesson()
    await Promise.all([
      lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx(l.id)),
      lessonById.PATCH(jsonReq("PATCH", { notes: "repasar" }), ctx(l.id)),
    ])
    expect(await getLessons()).toMatchObject([{ id: l.id, status: "done", notes: "repasar" }])
  }))

  it("si falla soltar el candado, el cambio ya hecho no se reporta como error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const l = await postLesson()
    R._failOn((cmd, args) => (cmd === "del" || cmd === "get") && String(args[0]).startsWith("lock:"))
    const res = await lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx(l.id))
    expect(res.status).toBe(200)
    R._failOn(() => false)
    expect(await getLessons()).toMatchObject([{ id: l.id, status: "done" }])
  })

  it("3 POST en paralelo guardan las 3", () => underRaces(async () => {
    await Promise.all(["a", "b", "c"].map(title => postLesson({ title })))
    expect((await getLessons()).map(l => l.title).sort()).toEqual(["a", "b", "c"])
  }))
})

// ─── 5. Validación ───────────────────────────────────────────────────────────

describe("validación de cuerpos", () => {
  it("JSON roto, null, array o string → 400 (no 500)", async () => {
    for (const body of ["{", "null", "[]", '"abc"', "42"]) {
      expect((await sessions.POST(rawReq("POST", body))).status, body).toBe(400)
      expect((await lessons.POST(rawReq("POST", body))).status, body).toBe(400)
      expect((await register.POST(rawReq("POST", body))).status, body).toBe(400)
    }
    const l = await postLesson()
    expect((await lessonById.PATCH(rawReq("PATCH", "{"), ctx(l.id))).status).toBe(400)
    expect((await lessonById.PATCH(rawReq("PATCH", "null"), ctx(l.id))).status).toBe(400)
    expect(await getSessions()).toEqual([])
  })

  it("POST de sesión: solo los campos conocidos; id/created_at los pone el servidor", async () => {
    const res = await sessions.POST(jsonReq("POST", { ...practice(), id: "mio", created_at: "1970", evil: { x: 1 }, materials: [] }))
    const s = await res.json()
    expect(Object.keys(s).sort()).toEqual(["bpm", "created_at", "date", "duration_min", "id", "mood", "notes", "what"])
    expect(s.id).not.toBe("mio")
    expect(s.created_at).not.toBe("1970")
  })

  it("POST de sesión con tipos o rangos inválidos → 400", async () => {
    for (const bad of [
      { duration_min: "30" }, { duration_min: NaN }, { duration_min: 1e9 }, { duration_min: 2.5 },
      { date: "ayer" }, { date: 20261116 }, { mood: 9 }, { bpm: -1 }, { what: "x".repeat(501) }, { notes: 5 },
    ]) {
      const res = await sessions.POST(jsonReq("POST", { ...practice(), ...bad }))
      expect(res.status, JSON.stringify(bad)).toBe(400)
    }
    expect(await getSessions()).toEqual([])
  })

  it("los cuerpos que mandan Progreso y Entrenamiento se aceptan tal cual", async () => {
    const progreso = { date: "2026-11-16", duration_min: 30, what: "Escalas", notes: null, bpm: 80, mood: 3 }
    const entrenamiento = { date: "2026-11-16", duration_min: 60, what: "Vai30h:tec:c1:2", notes: "30 Horas · Hora 2 · Técnica: X", bpm: null, mood: null }
    for (const body of [progreso, entrenamiento]) {
      const res = await sessions.POST(jsonReq("POST", body))
      expect(res.status).toBe(200)
      expect(await res.json()).toMatchObject(body)
    }
  })

  it("PATCH de lección no puede cambiar id/created_at ni meter campos ajenos", async () => {
    const l1 = await postLesson({ title: "L1" })
    const l2 = await postLesson({ title: "L2" })
    const res = await lessonById.PATCH(jsonReq("PATCH", { id: l1.id, created_at: "1970", evil: { x: 1 }, status: "done" }), ctx(l2.id))
    expect(res.status).toBe(200)
    const got = await getLessons()
    expect(new Set(got.map(l => l.id)).size).toBe(2)
    const after = got.find(l => l.title === "L2")!
    expect(after).toMatchObject({ id: l2.id, created_at: l2.created_at, status: "done" })
    expect(after).not.toHaveProperty("evil")
  })

  it("PATCH con valor fuera del enum → 400; lección inexistente → 404", async () => {
    const l = await postLesson()
    expect((await lessonById.PATCH(jsonReq("PATCH", { status: "hecho" }), ctx(l.id))).status).toBe(400)
    expect((await lessonById.PATCH(jsonReq("PATCH", { homework: "2" }), ctx(l.id))).status).toBe(400)
    expect((await lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx("no-existe"))).status).toBe(404)
    expect((await lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx("__meta"))).status).toBe(404)
  })

  it("POST de lección: el cuerpo del formulario de Material se guarda con la forma de siempre", async () => {
    const body = lessonBody({ focus: "Blues en A", notes: "n" })
    const l = await postLesson(body)
    expect(l).toMatchObject(body)
    expect(Object.keys(l).sort()).toEqual(
      ["created_at", "date", "duration", "focus", "homework", "id", "notes", "status", "title", "updated_at", "week"])
  })
})

// ─── 6. Sesión sin user.id ───────────────────────────────────────────────────

describe("sesión sin user.id (tokens viejos)", () => {
  it("todas las rutas responden 401 y no escriben en una clave compartida", async () => {
    state.session = { user: {} }
    expect((await sessions.GET()).status).toBe(401)
    expect((await sessions.POST(jsonReq("POST", practice()))).status).toBe(401)
    expect((await sessionById.DELETE(jsonReq("DELETE", null), ctx("x"))).status).toBe(401)
    expect((await lessons.GET()).status).toBe(401)
    expect((await lessons.POST(jsonReq("POST", lessonBody()))).status).toBe(401)
    expect((await lessonById.PATCH(jsonReq("PATCH", { status: "done" }), ctx("x"))).status).toBe(401)
    expect((await lessonById.DELETE(jsonReq("DELETE", null), ctx("x"))).status).toBe(401)
    expect([...R._store.keys()].filter(k => k.includes("undefined"))).toEqual([])
    state.session = null
    expect((await sessions.GET()).status).toBe(401)
  })
})

// ─── 4 + 7. Registro ─────────────────────────────────────────────────────────

describe("registro", () => {
  const reg = (body: Record<string, unknown>, ip = "192.0.2.10") => register.POST(jsonReq("POST", body, { "x-forwarded-for": ip }))
  const user = (over: Record<string, unknown> = {}) => ({ name: "Ana", email: "ana@x.com", password: "secreto1", code: "CODIGOVALIDO1234567", ...over })

  it("con un código falso no revela si el email ya tiene cuenta", async () => {
    R._seed("user:conocido@x.com", { id: "z", email: "conocido@x.com", name: "Z", passwordHash: "x", createdAt: "x" })
    const a = await reg(user({ email: "conocido@x.com", code: "NOPE" }))
    const b = await reg(user({ email: "nadie@x.com", code: "NOPE" }))
    expect([a.status, b.status]).toEqual([400, 400])
    expect((await a.json()).error).toBe((await b.json()).error)
  })

  it("email ya registrado con código válido → 409 y el código NO se gasta", async () => {
    R._seed("user:ana@x.com", { id: "z", email: "ana@x.com", name: "Z", passwordHash: "x", createdAt: "x" })
    R._seed("invite:CODIGOVALIDO1234567", { createdAt: "x" })
    expect((await reg(user())).status).toBe(409)
    expect(R._peek("invite:CODIGOVALIDO1234567")).not.toBeNull()
  })

  it("dos registros simultáneos del mismo email: uno solo gana, el otro 409 y recupera su código", () => underRaces(async () => {
    R._seed("invite:AAAAAAAAAAAAAAAAAAAA", { createdAt: "x" })
    R._seed("invite:BBBBBBBBBBBBBBBBBBBB", { createdAt: "x" })
    const [r1, r2] = await Promise.all([
      reg(user({ email: "Same@x.com", password: "clave-uno", code: "AAAAAAAAAAAAAAAAAAAA" }), "192.0.2.1"),
      reg(user({ email: "same@x.com", password: "clave-dos", code: "BBBBBBBBBBBBBBBBBBBB" }), "192.0.2.2"),
    ])
    expect([r1.status, r2.status].sort()).toEqual([200, 409])
    const winner = r1.status === 200 ? "clave-uno" : "clave-dos"
    const loser  = r1.status === 200 ? "clave-dos" : "clave-uno"
    expect(await checkCredentials({ email: "same@x.com", password: winner }, loginReq())).not.toBeNull()
    expect(await checkCredentials({ email: "same@x.com", password: loser }, loginReq())).toBeNull()
    const loserCode = r1.status === 200 ? "BBBBBBBBBBBBBBBBBBBB" : "AAAAAAAAAAAAAAAAAAAA"
    expect(R._peek(`invite:${loserCode}`)).not.toBeNull()
  }))

  it("email registrado en paralelo y falla devolver el código: sigue siendo 409, no 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    R._setLatency(4, false)
    R._seed("invite:AAAAAAAAAAAAAAAAAAAA", { createdAt: "x" })
    R._seed("invite:BBBBBBBBBBBBBBBBBBBB", { createdAt: "x" })
    R._failOn((cmd, args) => cmd === "set" && String(args[0]).startsWith("invite:"))
    const [r1, r2] = await Promise.all([
      reg(user({ email: "same@x.com", code: "AAAAAAAAAAAAAAAAAAAA" }), "192.0.2.1"),
      reg(user({ email: "same@x.com", code: "BBBBBBBBBBBBBBBBBBBB" }), "192.0.2.2"),
    ])
    expect([r1.status, r2.status].sort()).toEqual([200, 409])
  })

  it("si crear el usuario falla, el código vuelve a quedar disponible (con su vencimiento)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    R._seed("invite:CODIGOVALIDO1234567", { createdAt: "x" })
    await R.expire("invite:CODIGOVALIDO1234567", 3600)
    R._failOn((cmd, args) => cmd === "set" && String(args[0]).startsWith("user:"))
    const res = await reg(user())
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBeTruthy()
    expect(R._peek("invite:CODIGOVALIDO1234567")).not.toBeNull()
    const ttl = await R.pttl("invite:CODIGOVALIDO1234567")
    expect(ttl).toBeGreaterThan(3_500_000)
    expect(ttl).toBeLessThanOrEqual(3_600_000)
    // y con Redis sano, el mismo código sirve
    R._failOn(() => false)
    expect((await reg(user())).status).toBe(200)
  })

  it("valida los campos (email, nombre ≤ 80, contraseña 6..72 bytes)", async () => {
    R._seed("invite:CODIGOVALIDO1234567", { createdAt: "x" })
    for (const bad of [
      { email: "no-es-un-email" }, { email: `${"a".repeat(250)}@x.com` }, { name: "n".repeat(81) },
      { password: "12345" }, { password: "x".repeat(73) }, { password: "ñ".repeat(37) /* 74 bytes */ },
      { name: 5 }, { password: null }, { code: "C".repeat(65) },
    ]) {
      expect((await reg(user(bad), `192.0.2.${Math.floor(Math.random() * 200)}`)).status, JSON.stringify(bad).slice(0, 60)).toBe(400)
    }
    expect(R._peek("invite:CODIGOVALIDO1234567")).not.toBeNull()
    expect((await reg(user({ password: "x".repeat(72) }))).status).toBe(200)
  })

  it("limita los registros por IP (10 por hora)", async () => {
    for (let i = 0; i < 10; i++) expect((await reg(user({ code: "NOPE" }), "192.0.2.99")).status).toBe(400)
    const res = await reg(user({ code: "NOPE" }), "192.0.2.99")
    expect(res.status).toBe(429)
    expect(res.headers.get("retry-after")).toBeTruthy()
    expect((await reg(user({ code: "NOPE" }), "192.0.2.100")).status).toBe(400)
  })

  it("los códigos nuevos tienen ≥ 16 caracteres; los viejos de 8 siguen sirviendo", async () => {
    const code = await createInvite()
    expect(code).toMatch(/^[A-Z2-9]{20}$/)
    const grouped = code.toLowerCase().match(/.{1,5}/g)!.join("-")   // como lo imprime el script
    expect((await reg(user({ code: grouped }))).status).toBe(200)
    R._seed("invite:A1B2C3D4", { createdAt: "x" })
    expect((await reg(user({ email: "otra@x.com", code: "a1b2c3d4" }))).status).toBe(200)
    expect(R._peek("invite:A1B2C3D4")).toBeNull()
  })
})
