import { NextResponse } from "next/server"
import { getUserByEmail, createUser } from "@/lib/users"
import { claimInvite, peekInvite, restoreInvite } from "@/lib/invites"
import { LIMITS, clientIp, rateLimit } from "@/lib/ratelimit"
import { parseRegister, readJsonObject } from "@/lib/validate"

const INVALID_CODE = "Código de invitación inválido o ya usado."
const EMAIL_TAKEN  = "Ya existe una cuenta con ese email."

export async function POST(req: Request) {
  const { limit, windowSec } = LIMITS.register
  const rl = await rateLimit("register", clientIp(req.headers), limit, windowSec)
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo más tarde." },
      { status: 429, headers: { "Retry-After": String(rl.resetInSec) } },
    )
  }

  const body = await readJsonObject(req)
  if (body instanceof Response) return body
  const input = parseRegister(body)
  if (input instanceof Response) return input
  const { name, email, password, code } = input

  // 1. El código primero (sin gastarlo): sin un código válido no se revela si un email existe.
  const ttlMs = await peekInvite(code)
  if (ttlMs === null) return NextResponse.json({ error: INVALID_CODE }, { status: 400 })

  // 2. Email: un registro que va a fallar no gasta el código.
  if (await getUserByEmail(email)) return NextResponse.json({ error: EMAIL_TAKEN }, { status: 409 })

  // 3. Gastar el código (GETDEL, atómico: nunca dos veces).
  const claim = await claimInvite(code, ttlMs)
  if (!claim) return NextResponse.json({ error: INVALID_CODE }, { status: 400 })

  // 4. Crear el usuario con SET NX. Si el email se registró en paralelo, o si algo falla,
  //    el código vuelve a quedar disponible.
  let created
  try {
    created = await createUser(email, password, name)
  } catch (err) {
    console.error("[register] createUser falló:", err)
    await restoreInvite(claim).catch(e => console.error("[register] no se pudo devolver el código:", e))
    return NextResponse.json({ error: "No se pudo crear la cuenta. Probá de nuevo." }, { status: 500 })
  }
  if (!created) {
    // Si devolver el código falla, la respuesta sigue siendo «email ya registrado», no un 500
    await restoreInvite(claim).catch(e => console.error("[register] no se pudo devolver el código:", e))
    return NextResponse.json({ error: EMAIL_TAKEN }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
