"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { BgStrings, BgPentagrama, BgEspectro, BgMastil } from "@/components/LoginBackgrounds"
import { DEGREE_COLORS } from "@/data/scales"

const BG_VARIANTS = [
  { id: "cuerdas",     label: "Cuerdas",     Component: BgStrings    },
  { id: "pentagrama",  label: "Pentagrama",  Component: BgPentagrama },
  { id: "espectro",    label: "Espectro",    Component: BgEspectro   },
  { id: "mastil",      label: "Mástil",      Component: BgMastil     },
] as const

type VariantId = typeof BG_VARIANTS[number]["id"]

// ─── Icons ────────────────────────────────────────────────────
const TuningForkIcon = ({ size = 13 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M5 2 L5 8 Q5 10 6.5 10.5 L6.5 14 L9.5 14 L9.5 10.5 Q11 10 11 8 L11 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    <line x1="8" y1="10.5" x2="8" y2="14" stroke="currentColor" strokeWidth="1.4"/>
  </svg>
)
const MailIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
    <path d="M2.5 4.5 L8 9 L13.5 4.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
  </svg>
)
const LockIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.3"/>
    <path d="M5 7 L5 5 Q5 2.5 8 2.5 Q11 2.5 11 5 L11 7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <circle cx="8" cy="10.5" r="1" fill="currentColor"/>
  </svg>
)
const ArrowIcon = ({ size = 13 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none">
    <path d="M2 6 L10 6 M7 3 L10 6 L7 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

export default function LoginPage() {
  const router = useRouter()
  const [variant, setVariant] = useState<VariantId>("cuerdas")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [forkBeat, setForkBeat] = useState(false)

  useEffect(() => {
    const id = setInterval(() => setForkBeat(b => !b), 1600)
    return () => clearInterval(id)
  }, [])

  const Active = BG_VARIANTS.find(v => v.id === variant)!.Component

  // redirect: false → signIn devuelve el resultado en vez de navegar, así un error de
  // credenciales se muestra aquí (antes recargaba /login?error=CredentialsSignin sin aviso).
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await signIn("credentials", { email, password, redirect: false })
      if (res?.ok && !res.error) {
        window.location.assign("/escalas")   // carga completa: el layout del dashboard lee la cookie nueva
        return
      }
      setError(res?.code === "rate_limited" ? "Demasiados intentos. Esperá unos minutos y probá de nuevo."
        : res?.error === "CredentialsSignin" ? "Usuario o contraseña incorrectos."
        : "No se pudo iniciar sesión. Probá de nuevo.")
    } catch {
      setError("No se pudo conectar con el servidor. Probá de nuevo.")
    }
    setLoading(false)
  }

  return (
    <div className="mc-login-stage-v2">
      <Active />
      <div className="mc-login-grid-bg" />

      <div className="mc-login-tag-top">
        <span className="mc-login-tag-dot" />
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "rgba(255,255,255,0.707)", letterSpacing: "0.08em" }}>EN VIVO · TUNING A=440</span>
      </div>

      <div className="mc-login-credit">
        Made with ❤️ by <a href="https://cesbear.com" target="_blank" rel="noopener noreferrer">CesBear</a>
      </div>

      <div className="mc-login-content-v2">
        <div className="mc-login-brand-v2">
          <div className={`mc-login-mark-v2 ${forkBeat ? "beat" : ""}`}>
            <svg width="34" height="34" viewBox="0 0 34 34" fill="none">
              <defs>
                <linearGradient id="brandStroke" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.95)"/>
                  <stop offset="100%" stopColor="rgba(255,255,255,0.707)"/>
                </linearGradient>
              </defs>
              <path d="M7 28 Q17 4 27 28" stroke="url(#brandStroke)" strokeWidth="2.2" strokeLinecap="round" fill="none"/>
              <path d="M4 19 Q17 14 30 19" stroke="rgba(255,255,255,0.673)" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
              <circle cx="17" cy="25" r="2.4" fill={DEGREE_COLORS[0]}/>
              <circle cx="17" cy="25" r="5" fill="none" stroke={DEGREE_COLORS[0]} strokeWidth="0.8" opacity={forkBeat ? 0.6 : 0.2} style={{ transition: "opacity 0.8s" }}/>
            </svg>
          </div>

          <h1 className="mc-login-title-v2">
            <span style={{ fontStyle: "italic" }}>Music</span>
            <span style={{ color: DEGREE_COLORS[0] }}>App</span>
          </h1>

          <div className="mc-login-tagline-v2">
            <span style={{ color: "var(--text-3)" }}><TuningForkIcon /></span>
            <span>Afiná. Practicá. Improvisá.</span>
          </div>
        </div>

        <form className="mc-login-card-v2" onSubmit={handleSubmit} aria-busy={loading}>
          <div className="mc-login-field-v2">
            <label htmlFor="login-user" className="sr-only">Usuario o email</label>
            <span className="mc-login-field-icon" aria-hidden="true"><MailIcon /></span>
            <input id="login-user" name="username" type="text" placeholder="usuario"
              autoComplete="username" autoCapitalize="none" spellCheck={false}
              value={email} onChange={e => { setEmail(e.target.value); setError(null) }}
              aria-invalid={error ? true : undefined} aria-describedby={error ? "login-error" : undefined}
              required />
          </div>
          <div className="mc-login-field-v2">
            <label htmlFor="login-password" className="sr-only">Contraseña</label>
            <span className="mc-login-field-icon" aria-hidden="true"><LockIcon /></span>
            <input id="login-password" name="password" type="password" placeholder="••••••••"
              autoComplete="current-password"
              value={password} onChange={e => { setPassword(e.target.value); setError(null) }}
              aria-invalid={error ? true : undefined} aria-describedby={error ? "login-error" : undefined}
              required />
          </div>

          {error && <div id="login-error" className="mc-login-error" role="alert">{error}</div>}

          <button type="submit" className="mc-login-submit-v2" disabled={loading}>
            {loading ? "Entrando…" : "Entrar al estudio"}
            {!loading && <span style={{ marginLeft: 4 }} aria-hidden="true"><ArrowIcon /></span>}
          </button>
        </form>

        <button type="button" className="mc-login-variant" onClick={() => router.push("/register")}>
          ¿Tenés un código de invitación? Registrate
        </button>

        <div className="mc-login-variant-picker">
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--text-3)", letterSpacing: "0.12em", marginRight: 4 }}>FONDO</span>
          {BG_VARIANTS.map(v => (
            <button key={v.id} type="button"
              className={`mc-login-variant ${variant === v.id ? "active" : ""}`}
              onClick={() => setVariant(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
