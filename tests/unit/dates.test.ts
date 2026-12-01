// Días de práctica en hora local del alumno (lib/dates) y HTML del servidor independiente de la
// zona horaria. El servidor de Vercel corre en UTC; los alumnos, en America/Mexico_City (UTC−6):
// entre las 18:00 y las 24:00 de México el día UTC ya es el siguiente.
process.env.TZ = "America/Mexico_City"

import { describe, it, expect, vi, afterEach, beforeAll } from "vitest"
import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { localDayKey, parseDayKey, isDayKey, addDays, lastDays, sessionDayKey, practiceStats } from "@/lib/dates"

vi.mock("next/navigation", () => ({ usePathname: () => "/material/tapping-1" }))
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null }), signOut: () => {} }))

const MX = "America/Mexico_City"
const at = (iso: string) => vi.setSystemTime(new Date(iso))
// 19:30 del domingo 15 en México = 01:30 UTC del lunes 16
const EVENING_15 = "2026-11-16T01:30:00.000Z"

afterEach(() => { vi.useRealTimers(); process.env.TZ = MX })

describe("la zona horaria del test", () => {
  it("es la de México (si no, los demás tests no prueban nada)", () => {
    const d = new Date(EVENING_15)
    expect(d.getTimezoneOffset()).toBe(360)
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([15, 19, 30])
  })
})

describe("claves de día locales", () => {
  it("una sesión a las 19:30 del 15 es del 15 (toISOString decía 16)", () => {
    const d = new Date(EVENING_15)
    expect(d.toISOString().slice(0, 10)).toBe("2026-11-16")   // el bug
    expect(localDayKey(d)).toBe("2026-11-15")
    vi.useFakeTimers({ toFake: ["Date"] }); at(EVENING_15)
    expect(localDayKey()).toBe("2026-11-15")
  })
  it("parseDayKey da la medianoche local (new Date(\"AAAA-MM-DD\") es la de UTC)", () => {
    expect(new Date("2026-11-15").getDate()).toBe(14)           // 18:00 del 14 en México
    const d = parseDayKey("2026-11-15")
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 10, 15, 0])
    expect(localDayKey(parseDayKey("2026-01-05"))).toBe("2026-01-05")
    expect(isNaN(parseDayKey("15/11/2026").getTime())).toBe(true)
  })
  it("isDayKey y addDays (cambios de mes y de año)", () => {
    expect(isDayKey("2026-11-15")).toBe(true)
    expect(isDayKey("2026-02-30")).toBe(false)
    expect(isDayKey("")).toBe(false)
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28")
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
    expect(lastDays(3, "2026-11-01")).toEqual(["2026-10-30", "2026-10-31", "2026-11-01"])
  })
})

describe("sesiones guardadas antes (con día UTC)", () => {
  it("una clave UTC de la tarde se lee como el día local en que se practicó", () => {
    expect(sessionDayKey({ date: "2026-11-16", created_at: EVENING_15 })).toBe("2026-11-15")
  })
  it("no cambian: clave ya local, fecha elegida a mano, mañana, sin created_at", () => {
    expect(sessionDayKey({ date: "2026-11-15", created_at: EVENING_15 })).toBe("2026-11-15")
    expect(sessionDayKey({ date: "2026-11-10", created_at: EVENING_15 })).toBe("2026-11-10")
    expect(sessionDayKey({ date: "2026-11-16", created_at: "2026-11-16T16:00:00.000Z" })).toBe("2026-11-16")
    expect(sessionDayKey({ date: "2026-11-16" })).toBe("2026-11-16")
    expect(sessionDayKey({ date: "2026-11-16", created_at: "basura" })).toBe("2026-11-16")
  })
})

describe("estadísticas de práctica (Mi Progreso y la barra lateral usan practiceStats)", () => {
  const s = (date: string, duration_min = 30, created_at?: string) => ({ date, duration_min, created_at })

  it("«Esta semana» = últimos 7 días con hoy: 90 min (Progreso decía 60 y la barra 90)", () => {
    // Caso de la auditoría: lunes 16 a las 10:00 en México
    vi.useFakeTimers({ toFake: ["Date"] }); at("2026-11-16T16:00:00.000Z")
    const data = [s("2026-11-16"), s("2026-11-12"), s("2026-11-10"), s("2026-11-09")]
    const st = practiceStats(data)                            // hoy = localDayKey()
    expect(st.weekMinutes).toBe(90)
    expect(st.weekSessions).toBe(3)
    // El cálculo viejo de Progreso comparaba new Date("AAAA-MM-DD") (medianoche UTC) con la hora local
    const start = new Date(); start.setDate(start.getDate() - 6)
    expect(data.filter(x => new Date(x.date) >= start).reduce((a, x) => a + x.duration_min, 0)).toBe(60)
  })
  it("una sesión a las 19:30 cuenta para hoy: racha y semana", () => {
    vi.useFakeTimers({ toFake: ["Date"] }); at(EVENING_15)
    const today = localDayKey()
    const saved = s(localDayKey(), 45, EVENING_15)            // lo que guarda Entrenamiento
    const st = practiceStats([saved, s("2026-11-14", 30, "2026-11-14T15:00:00.000Z")], today)
    expect(st.minutesByDay.get("2026-11-15")).toBe(45)
    expect(st.streak).toBe(2)
    expect(st.weekMinutes).toBe(75)
  })
  it("la racha cruza sesiones viejas (día UTC) y nuevas (día local)", () => {
    const data = [
      s("2026-11-14", 30, "2026-11-14T01:30:00.000Z"),   // viejo: 19:30 del 13
      s("2026-11-15", 30, "2026-11-15T01:30:00.000Z"),   // viejo: 19:30 del 14
      s("2026-11-15", 30, EVENING_15),                   // nuevo: 19:30 del 15
    ]
    const st = practiceStats(data, "2026-11-15")
    expect([...st.minutesByDay.keys()].sort()).toEqual(["2026-11-13", "2026-11-14", "2026-11-15"])
    expect(st.streak).toBe(3)
  })
  it("la racha sigue viva el día siguiente hasta que termine: no amanece en 0", () => {
    const data = [s("2026-11-14"), s("2026-11-13"), s("2026-11-12")]
    // El 15 por la mañana, sin haber practicado aún: 3 días seguidos, en juego
    const morning = practiceStats(data, "2026-11-15")
    expect(morning.streak).toBe(3)
    expect(morning.practicedToday).toBe(false)
    // Practica el 15: suma el día
    const after = practiceStats([...data, s("2026-11-15")], "2026-11-15")
    expect(after.streak).toBe(4)
    expect(after.practicedToday).toBe(true)
    // Pasó el 15 entero sin practicar: el 16 ya se perdió
    expect(practiceStats(data, "2026-11-16").streak).toBe(0)
    expect(practiceStats([], "2026-11-16").streak).toBe(0)
  })
  it("un hueco corta la racha; fechas futuras y duraciones inválidas no suman", () => {
    const data = [s("2026-11-15"), s("2026-11-13"), s("2026-11-20", 60), { date: "2026-11-15", duration_min: NaN }]
    const st = practiceStats(data as never, "2026-11-15")
    expect(st.streak).toBe(1)
    expect(st.weekMinutes).toBe(60)
    expect(Number.isFinite(st.totalMinutes)).toBe(true)
  })
})

// ─── HTML del servidor ────────────────────────────────────────────────────────
// Si lo que se pinta depende del día local, el HTML del servidor (UTC) no coincide con la
// hidratación del navegador (México) a partir de las 18:00 → error #418 y React tira el SSR.

async function renderIn(tz: string, load: () => Promise<{ default: () => React.ReactNode }>) {
  process.env.TZ = tz
  vi.useFakeTimers({ toFake: ["Date"] }); at(EVENING_15)
  const { default: Page } = await load()
  return renderToString(createElement(Page))
}

describe("el HTML del servidor no depende de la zona horaria", () => {
  beforeAll(() => {
    // Comprobación de que cambiar TZ en caliente surte efecto en este proceso
    process.env.TZ = "UTC"
    expect(new Date(EVENING_15).getDate()).toBe(16)
    process.env.TZ = MX
    expect(new Date(EVENING_15).getDate()).toBe(15)
  })

  const pages = {
    Entrenamiento: () => import("@/app/(dashboard)/entrenamiento/page"),
    "Mi Progreso":  () => import("@/app/(dashboard)/progreso/page"),
    "barra lateral": () => import("@/components/Sidebar"),
  }
  for (const [name, load] of Object.entries(pages)) {
    it(`${name}: igual en UTC (servidor) que en México (navegador) a las 19:30`, async () => {
      const server = await renderIn("UTC", load)
      const client = await renderIn(MX, load)
      expect(client).toBe(server)
    })
  }

  it("barra lateral: en /material/tapping-1 el item activo es Material", async () => {
    const html = await renderIn(MX, pages["barra lateral"])
    const active = [...html.matchAll(/class="mc-nav-item active"[^>]*>.*?<span>([^<]+)<\/span>/g)].map(m => m[1])
    expect(active).toEqual(["Material"])
  })
})
