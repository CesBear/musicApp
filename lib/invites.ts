import { redis } from "@/lib/redis"

const INVITE_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 días sin usar

// Sin 0/O ni 1/I/L para que se pueda dictar: 31 símbolos × 20 ≈ 99 bits.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
const CODE_LENGTH = 20

// Los códigos se comparan en mayúsculas y sin espacios ni guiones. Los códigos viejos (8
// caracteres hex) no tienen ni espacios ni guiones, así que siguen funcionando igual.
export const normalizeInviteCode = (code: string) => code.toUpperCase().replace(/[\s-]/g, "")

const inviteKey = (code: string) => `invite:${normalizeInviteCode(code)}`

export type ClaimedInvite = { code: string; value: unknown; ttlMs: number }

function randomCode(): string {
  // Rechazo de los bytes que no caen parejo en el alfabeto: sin sesgo.
  const out: string[] = []
  const limit = 256 - (256 % ALPHABET.length)
  while (out.length < CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))) {
      if (b < limit && out.length < CODE_LENGTH) out.push(ALPHABET[b % ALPHABET.length])
    }
  }
  return out.join("")
}

export async function createInvite(): Promise<string> {
  const code = randomCode()
  await redis.set(inviteKey(code), { createdAt: new Date().toISOString() }, { ex: INVITE_TTL_SECONDS, nx: true })
  return code
}

/** ¿Existe el código (sin gastarlo)? Devuelve los ms de vida que le quedan, o null. */
export async function peekInvite(code: string): Promise<number | null> {
  const ttl = await redis.pttl(inviteKey(code))
  return ttl === -2 ? null : ttl
}

// Atomic: read + delete in one op, so a code can never be redeemed twice.
export async function claimInvite(code: string, ttlMs: number): Promise<ClaimedInvite | null> {
  const value = await redis.getdel(inviteKey(code))
  return value === null ? null : { code, value, ttlMs }
}

/** Devuelve un código gastado (el registro falló después de gastarlo) con la vida que le quedaba. */
export async function restoreInvite(claim: ClaimedInvite): Promise<void> {
  const opts = claim.ttlMs > 0 ? { px: claim.ttlMs, nx: true as const } : { nx: true as const }
  await redis.set(inviteKey(claim.code), claim.value, opts)
}
