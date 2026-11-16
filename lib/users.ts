import bcrypt from "bcryptjs"
import { redis } from "@/lib/redis"

export type StoredUser = {
  id:           string
  email:        string
  name:         string
  passwordHash: string
  createdAt:    string
}

const BCRYPT_COST = 10

// Hash bcrypt (mismo costo) de una contraseña aleatoria descartada: cuando el email no existe se
// compara igual contra este hash, así la respuesta tarda lo mismo y no revela qué emails existen.
const DUMMY_HASH = "$2b$10$AQDhfRPNL7H4x3gSbFEZLuZte5SNsSx33MRCSPUWgn31codRSfV/S"

const userKey = (email: string) => `user:${email.trim().toLowerCase()}`

export async function getUserByEmail(email: string): Promise<StoredUser | null> {
  return await redis.get<StoredUser>(userKey(email))
}

/**
 * Crea el usuario solo si el email no existe (SET NX, atómico). Devuelve null si ya existía:
 * dos registros simultáneos con el mismo email no pueden pisarse.
 */
export async function createUser(email: string, password: string, name: string): Promise<StoredUser | null> {
  const user: StoredUser = {
    id:           crypto.randomUUID(),
    email:        email.trim().toLowerCase(),
    name,
    passwordHash: await bcrypt.hash(password, BCRYPT_COST),
    createdAt:    new Date().toISOString(),
  }
  const created = await redis.set(userKey(email), user, { nx: true })
  return created ? user : null
}

export async function verifyPassword(user: StoredUser, password: string): Promise<boolean> {
  return await bcrypt.compare(password, user.passwordHash)
}

/** Usuario si email y contraseña coinciden; si el email no existe, gasta el mismo tiempo. */
export async function checkUserCredentials(email: string, password: string): Promise<StoredUser | null> {
  const user = await getUserByEmail(email)
  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH)
    return null
  }
  return await verifyPassword(user, password) ? user : null
}
