// Validación de email + contraseña para el login (la usa el `authorize` de auth.ts). Vive aparte
// de auth.ts para poder probarla sin cargar NextAuth.
import { createHash, timingSafeEqual } from "node:crypto"
import { checkUserCredentials } from "@/lib/users"
import { LIMITS, clientIp, rateLimit } from "@/lib/ratelimit"

export type AuthorizedUser = { id: string; name: string; email: string }

// Comparación en tiempo constante: se comparan los SHA-256 (mismo largo siempre), así ni el
// contenido ni el largo de la contraseña se filtran por el tiempo de respuesta.
const sameSecret = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest())

const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.length > 0

/**
 * Usuario si las credenciales son válidas, null si no, "rate_limited" si esa IP ya hizo
 * demasiados intentos con ese email. Nunca lanza por un cuerpo mal formado.
 */
export async function checkCredentials(
  credentials: Partial<Record<string, unknown>> | undefined,
  request?: Request,
): Promise<AuthorizedUser | null | "rate_limited"> {
  const rawEmail = credentials?.email
  const password = credentials?.password
  // Solo strings no vacíos: sin campos no hay login (antes `undefined === undefined` entraba).
  if (!nonEmpty(rawEmail) || !nonEmpty(password)) return null
  const email = rawEmail.trim()
  if (!email || email.length > 254 || password.length > 1024) return null

  const ip = request ? clientIp(request.headers) : "unknown"
  const { limit, windowSec } = LIMITS.login
  if (!(await rateLimit("login", `${ip}|${email.toLowerCase()}`, limit, windowSec)).ok) return "rate_limited"

  // Cuenta única original (.env): solo si las DOS variables existen y no están vacías.
  const legacyEmail = process.env.ALLOWED_EMAIL?.trim()
  const legacyPassword = process.env.ALLOWED_PASSWORD
  if (nonEmpty(legacyEmail) && nonEmpty(legacyPassword) && email.toLowerCase() === legacyEmail.toLowerCase()) {
    if (sameSecret(password, legacyPassword)) return { id: "1", name: "Estudiante", email }
  }

  // Usuarios registrados con código de invitación (si el email no existe, igual corre bcrypt)
  const user = await checkUserCredentials(email, password)
  return user ? { id: user.id, name: user.name, email: user.email } : null
}
