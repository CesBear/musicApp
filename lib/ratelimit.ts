// Límite de intentos con ventana fija: INCR de un contador por ventana + EXPIRE la primera vez.
// La ventana va en el nombre de la clave, así que aunque el EXPIRE fallara el contador no
// bloquea más allá de su ventana.
//
// Si Redis falla, se deja pasar la petición (fail-open) y se registra el error: el login y el
// registro dependen de Redis de todos modos, así que un corte de Redis no se convierte además
// en un bloqueo de todos los usuarios por el limitador.
import { createHash } from "node:crypto"
import { redis } from "@/lib/redis"

export type RateLimitResult = { ok: boolean; count: number; limit: number; resetInSec: number }

export const LIMITS = {
  login:    { limit: 10, windowSec: 15 * 60 },   // por IP + email
  register: { limit: 10, windowSec: 60 * 60 },   // por IP
} as const

export async function rateLimit(
  name: keyof typeof LIMITS | string,
  identity: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000)
  const window = Math.floor(nowSec / windowSec)
  // La identidad (IP, email) va hasheada: claves cortas y sin datos personales en Redis.
  const id = createHash("sha256").update(identity).digest("hex").slice(0, 32)
  const key = `rl:${name}:${id}:${window}`
  const resetInSec = (window + 1) * windowSec - nowSec
  let count: number
  try {
    count = await redis.incr(key)
  } catch (err) {
    console.error(`[ratelimit] Redis no respondió (${name}); se permite la petición:`, err)
    return { ok: true, count: 0, limit, resetInSec }
  }
  if (count === 1) {
    await redis.expire(key, windowSec).catch(err => console.error(`[ratelimit] EXPIRE falló (${name}):`, err))
  }
  return { ok: count <= limit, count, limit, resetInSec }
}

/** IP del cliente. En Vercel `x-forwarded-for` lo pone la plataforma (pisa lo que mande el cliente). */
export function clientIp(headers: Headers): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return first || headers.get("x-real-ip")?.trim() || "unknown"
}
