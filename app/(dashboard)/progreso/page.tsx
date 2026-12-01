"use client"

import { useState, useEffect, useMemo, useSyncExternalStore } from "react"
import { type PracticeSession, getPracticeSessions, addPracticeSession, deletePracticeSession } from "@/lib/storage"
import { localDayKey, isDayKey, lastDays, practiceStats, sessionDayKey } from "@/lib/dates"
import { DEGREE_COLORS } from "@/data/scales"
import { alpha } from "@/lib/color"
import { practiceLabel, isWorkoutSession } from "@/lib/practice"

const MOOD_LABELS = ["", "Frustrado", "Regular", "Bien", "Muy bien", "Excelente"]
const MOOD_COLORS = ["", "#ef4444", "#f59e0b", "#60a5fa", "#34d399", DEGREE_COLORS[0]]

const BAD = "oklch(0.74 0.17 25)"
const PAGE = 20   // sesiones del historial que se muestran de entrada y con cada «Ver más»
const noopSubscribe = () => () => {}
// El servidor no sabe qué día es para el alumno (su zona horaria): null hasta hidratar,
// así el HTML del servidor y la hidratación coinciden.
const serverToday = () => null

const emptyForm = () => ({ date: localDayKey(), duration_min: "30", what: "", notes: "", bpm: "", mood: 3 })
const byDayDesc = (a: PracticeSession, b: PracticeSession) =>
  sessionDayKey(b).localeCompare(sessionDayKey(a)) || (b.created_at ?? "").localeCompare(a.created_at ?? "")

function ErrorNote({ children }: { children: React.ReactNode }) {
  return <p role="alert" style={{ margin: 0, fontSize: 13, color: BAD }}>{children}</p>
}

export default function ProgresoPage() {
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [loading,  setLoading]  = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [error,    setError]    = useState<string | null>(null)
  const [shown,    setShown]    = useState(PAGE)
  // Borrar pide un segundo clic: la × está pegada al historial y no hay «deshacer»
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const today = useSyncExternalStore(noopSubscribe, localDayKey, serverToday)

  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    let alive = true
    getPracticeSessions()
      .then(data => { if (alive) setSessions(Array.isArray(data) ? [...data].sort(byDayDesc) : []) })
      .catch(() => { if (alive) setError("No se pudieron cargar tus sesiones. Recarga la página para intentarlo de nuevo.") })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const toggleForm = () => {
    if (!showForm) setForm(f => ({ ...f, date: localDayKey() }))
    setShowForm(v => !v)
  }

  const save = async () => {
    setSaving(true); setError(null)
    try {
      const data = await addPracticeSession({
        date:         isDayKey(form.date) ? form.date : localDayKey(),
        duration_min: parseInt(form.duration_min) || 30,
        what:         form.what || null,
        notes:        form.notes || null,
        bpm:          parseInt(form.bpm) || null,
        mood:         form.mood,
      })
      if (!data || typeof data.id !== "string") throw new Error("respuesta inválida")
      setSessions(prev => [data, ...prev].sort(byDayDesc))
      setShowForm(false)
      setForm(emptyForm())
    } catch {
      setError("No se pudo guardar la sesión. Revisa tu conexión e inténtalo de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  const del = async (id: string) => {
    setError(null); setConfirmId(null)
    try {
      await deletePracticeSession(id)
      setSessions(prev => prev.filter(s => s.id !== id))
    } catch {
      setError("No se pudo borrar la sesión. Inténtalo de nuevo.")
    }
  }

  // Misma cuenta que la barra lateral (lib/dates): días locales, últimos 7 días, racha hasta hoy
  const stats = useMemo(() => (today ? practiceStats(sessions, today) : null), [sessions, today])
  const streak    = stats?.streak ?? 0
  const weekMins  = stats?.weekMinutes ?? 0
  const weekCount = stats?.weekSessions ?? 0
  const totalMins = stats?.totalMinutes ?? 0
  const totalDays = stats?.practicedDays ?? 0
  const totalH    = Math.floor(totalMins / 60)
  const totalM    = totalMins % 60
  const avgMins   = sessions.length > 0 ? Math.round(totalMins / sessions.length) : 0
  // Últimas 12 semanas, la última casilla es hoy (vacío hasta hidratar)
  const calendar  = useMemo(() => today
    ? lastDays(84, today).map(key => ({ key, mins: stats?.minutesByDay.get(key) ?? 0, isToday: key === today }))
    : Array.from({ length: 84 }, (_, i) => ({ key: `d${i}`, mins: 0, isToday: false })), [today, stats])

  return (
    <div className="flex flex-col gap-8">
      <div className="mc-hero">
        <div>
          <div className="mc-eyebrow">Estudio · Mi Progreso</div>
          <h1 className="mc-h1">
            <span style={{ color: "rgba(255,255,255,0.95)", fontStyle: "italic" }}>Tu </span>
            <span style={{ color: DEGREE_COLORS[0] }}>evolución</span>
          </h1>
          <p className="mc-lede">Registra cada sesión de práctica y ve cómo creces semana a semana.</p>
        </div>
        <div className="mc-hero-aside">
          <button className="mc-play-btn" onClick={toggleForm}>
            {showForm ? "Cancelar" : "+ Registrar sesión"}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 12, alignItems: "stretch" }}>

        {/* Stats 2×2 */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12, flex: 1 }}>
          {[
            { label: "Racha actual",   value: `${streak}d`,  sub: streak > 0 && stats && !stats.practicedToday ? "practica hoy para no perderla"
              : streak === 1 ? "1 día consecutivo" : `${streak} días consecutivos` },
            { label: "Esta semana",    value: weekMins >= 60 ? `${Math.floor(weekMins/60)}h ${weekMins%60}m` : `${weekMins}m`, sub: `${weekCount} sesiones` },
            { label: "Total",          value: totalH > 0 ? `${totalH}h ${totalM}m` : `${totalM}m`, sub: `${sessions.length} sesiones` },
            { label: "Promedio/sesión",value: avgMins >= 60 ? `${Math.floor(avgMins/60)}h ${avgMins%60}m` : `${avgMins}m`, sub: `${totalDays} días practicados` },
          ].map(s => (
            <div key={s.label} className="mc-info-card">
              <p className="mc-info-label">{s.label}</p>
              <p style={{ fontSize: 32, fontWeight: 700, color: DEGREE_COLORS[0], fontFamily: "var(--font-mono)", lineHeight: 1.1, marginTop: 6 }}>{s.value}</p>
              <p style={{ fontSize: 11, color: "rgba(255,255,255,0.505)", marginTop: 4, fontFamily: "var(--font-mono)" }}>{s.sub}</p>
            </div>
          ))}
        </div>

        {/* Calendar heatmap */}
        <div className="mc-info-card" style={{ flexShrink: 0 }}>
          <p className="mc-info-label" style={{ marginBottom: 12 }}>Últimas 12 semanas</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 13px)", gap: 3, width: "fit-content" }}>
            {Array.from({ length: 12 }).map((_, w) => (
              <div key={w} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {calendar.slice(w * 7, w * 7 + 7).map(d => {
                  const intensity = d.mins === 0 ? 0 : d.mins < 20 ? 0.25 : d.mins < 45 ? 0.55 : 0.9
                  return (
                    <div key={d.key}
                      title={today ? `${d.key}: ${d.mins}min` : undefined}
                      style={{
                        width: 13, height: 13, borderRadius: 2,
                        background: intensity === 0
                          ? "rgba(255,255,255,0.06)"
                          : `oklch(0.80 0.15 70 / ${intensity})`,
                        outline: d.isToday ? "1.5px solid rgba(255,255,255,0.505)" : "none",
                      }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", fontFamily: "var(--font-mono)" }}>Menos</span>
            {[0.04, 0.25, 0.55, 0.9].map((op, i) => (
              <div key={i} style={{ width: 10, height: 10, borderRadius: 2,
                background: i === 0 ? "rgba(255,255,255,0.06)" : `oklch(0.80 0.15 70 / ${op})` }} />
            ))}
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", fontFamily: "var(--font-mono)" }}>Más</span>
          </div>
        </div>

      </div>

      {/* Register form */}
      {showForm && (
        <div className="mc-info-card" style={{ borderColor: "rgba(255,255,255,0.17)" }}>
          <p className="mc-info-label" style={{ marginBottom: 16 }}>Nueva sesión de práctica</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            {[
              { label: "Fecha",     key: "date",         placeholder: "", type: "date" },
              { label: "Duración (min)", key: "duration_min", placeholder: "30",     type: "number" },
              { label: "¿Qué practicaste?", key: "what",   placeholder: "Pentatónica menor, posición 1", type: "text" },
              { label: "BPM del ejercicio", key: "bpm",    placeholder: "80",        type: "number" },
            ].map(({ label, key, placeholder, type }) => (
              <div key={key}>
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.505)", marginBottom: 5, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", textTransform: "uppercase" }}>{label}</p>
                <input type={type} placeholder={placeholder} aria-label={label}
                  value={(form as Record<string, string | number>)[key] as string}
                  onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))}
                  style={{ width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.145)",
                    borderRadius: 10, padding: "9px 12px", color: "#fff", fontSize: 13, fontFamily: "var(--font-sans)" }} />
              </div>
            ))}
          </div>

          <div style={{ marginBottom: 12 }}>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.505)", marginBottom: 8, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", textTransform: "uppercase" }}>Estado de ánimo</p>
            <div style={{ display: "flex", gap: 8 }}>
              {[1,2,3,4,5].map(n => (
                <button key={n} onClick={() => setForm(p => ({ ...p, mood: n }))}
                  style={{ width: 40, height: 40, borderRadius: 10, border: `1.5px solid ${form.mood === n ? MOOD_COLORS[n] : "rgba(255,255,255,0.145)"}`,
                    background: form.mood === n ? alpha(MOOD_COLORS[n], 0.125) : "rgba(255,255,255,0.048)",
                    color: form.mood === n ? MOOD_COLORS[n] : "rgba(255,255,255,0.505)", fontSize: 13, fontWeight: 600,
                    cursor: "pointer", transition: "all 0.15s" }}>
                  {n}
                </button>
              ))}
              <span style={{ alignSelf: "center", fontSize: 12, color: "rgba(255,255,255,0.6)" }}>{MOOD_LABELS[form.mood]}</span>
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.505)", marginBottom: 5, fontFamily: "var(--font-mono)", letterSpacing: "0.1em", textTransform: "uppercase" }}>Notas</p>
            <textarea placeholder="Qué salió bien, qué mejorar..." aria-label="Notas"
              value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
              rows={3} style={{ width: "100%", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.145)",
                borderRadius: 10, padding: "9px 12px", color: "#fff", fontSize: 13, fontFamily: "var(--font-sans)", resize: "vertical" }} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <button className="mc-play-btn" onClick={save} disabled={saving}>{saving ? "Guardando..." : "Guardar sesión"}</button>
            {error && <ErrorNote>{error}</ErrorNote>}
          </div>
        </div>
      )}

      {/* History */}
      <div>
        <p className="mc-info-label" style={{ marginBottom: 12 }}>Historial</p>
        {error && !showForm && <div style={{ marginBottom: 12 }}><ErrorNote>{error}</ErrorNote></div>}
        {loading ? (
          <p style={{ color: "rgba(255,255,255,0.45)", fontSize: 13 }}>Cargando...</p>
        ) : sessions.length === 0 ? (
          <div className="mc-info-card mc-info-card-quiet" style={{ textAlign: "center", padding: 40 }}>
            <p style={{ color: "rgba(255,255,255,0.505)", fontSize: 13 }}>No hay sesiones registradas. ¡Empieza hoy!</p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {sessions.slice(0, shown).map(s => {
              const { title, detail } = practiceLabel(s)
              return (
              <div key={s.id} className="mc-info-card" style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: "12px 16px" }}>
                <div style={{ minWidth: 90 }}>
                  <p style={{ fontSize: 11, color: "rgba(255,255,255,0.56)", fontFamily: "var(--font-mono)" }}>{sessionDayKey(s)}</p>
                  <p style={{ fontSize: 13, fontWeight: 600, color: DEGREE_COLORS[0], fontFamily: "var(--font-mono)" }}>{s.duration_min}min</p>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {title && <p style={{ fontSize: 13, color: "rgba(255,255,255,0.86)", fontWeight: 500, margin: 0, overflowWrap: "anywhere" }}>{title}</p>}
                  {/* Las notas se leen completas: es donde queda qué salió bien y qué mejorar */}
                  {detail && <p style={{ fontSize: 12, color: "rgba(255,255,255,0.66)", margin: "3px 0 0", lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{detail}</p>}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                  {s.bpm && <span className="mc-mono-tag">{s.bpm} BPM</span>}
                  {s.mood && (
                    <span style={{ width: 28, height: 28, borderRadius: 8, background: alpha(MOOD_COLORS[s.mood], 0.125),
                      border: `1px solid ${alpha(MOOD_COLORS[s.mood], 0.25)}`, color: MOOD_COLORS[s.mood],
                      fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {s.mood}
                    </span>
                  )}
                  {confirmId === s.id ? (
                    <>
                      <button onClick={() => del(s.id)} className="mc-btn-ghost" style={{ color: BAD, padding: "4px 10px", fontSize: 12 }}
                        title={isWorkoutSession(s) ? "También desmarca esta hora en Entrenamiento" : undefined}>
                        {isWorkoutSession(s) ? "Borrar y desmarcar la hora" : "Borrar"}
                      </button>
                      <button onClick={() => setConfirmId(null)} className="mc-btn-ghost" style={{ padding: "4px 10px", fontSize: 12 }}>Cancelar</button>
                    </>
                  ) : (
                    <button onClick={() => setConfirmId(s.id)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.5)",
                      cursor: "pointer", fontSize: 14, padding: "4px 6px" }} title="Eliminar" aria-label={`Eliminar la sesión del ${sessionDayKey(s)}`}>×</button>
                  )}
                </div>
              </div>
              )
            })}
            {sessions.length > shown && (
              <button className="mc-btn-ghost" style={{ alignSelf: "center", marginTop: 4 }} onClick={() => setShown(n => n + PAGE)}>
                Ver {Math.min(PAGE, sessions.length - shown)} más · {sessions.length - shown} anteriores
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
