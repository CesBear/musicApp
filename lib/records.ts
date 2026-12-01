// Registros por usuario (sesiones de práctica, lecciones) en Redis, con operaciones atómicas.
//
// Formato actual: un hash por usuario y colección, `{colección}:byid:{userId}`, con un campo por
// registro (id → JSON del registro) y un campo `__meta` que marca la migración y hace que el hash
// no desaparezca aunque se borren todos los registros. Agregar = HSET de un campo, borrar = HDEL
// de un campo: dos peticiones en paralelo ya no se pisan (antes se leía el array entero, se
// modificaba y se volvía a escribir, y la última escritura borraba a las demás).
//
// Formato anterior: un array JSON en `{colección}:{userId}`. Migración perezosa e idempotente: la
// primera vez que se toca la colección de un usuario sin hash, se copia el array a un hash
// temporal y se lo renombra al definitivo con RENAMENX dentro de MULTI/EXEC. Si dos peticiones
// migran a la vez, solo la primera crea el hash; la otra no hace nada (así un registro borrado
// después de la migración no puede "resucitar" desde la copia vieja). El array viejo no se toca:
// queda como respaldo.
//
// Altas tardías en el formato viejo: hasta el deploy (o tras un rollback) producción sigue
// escribiendo en el array; si la colección ya se migró (p. ej. desde el dev server, que usa el
// mismo Redis), esas altas no se verían. Por eso `{colección}:byid:{userId}:legacy-seen` guarda
// los ids del array que ya se tuvieron en cuenta: al listar, los ids del array que no estén ahí se
// importan una sola vez (HSETNX sobre ese hash es el «cerrojo»). Un registro borrado en el formato
// nuevo sigue en `legacy-seen`, así que no vuelve. Lo que el código viejo borre o edite después de
// la migración no se propaga (solo las altas).
import { redis } from "@/lib/redis"

export type Collection = "sessions" | "lessons"
type StoredRecord = { id: string; created_at?: string } & Record<string, unknown>

const META = "__meta"
export const legacyKey = (c: Collection, userId: string) => `${c}:${userId}`
export const hashKey   = (c: Collection, userId: string) => `${c}:byid:${userId}`
const seenKey = (c: Collection, userId: string) => `${c}:byid:${userId}:legacy-seen`
const lockKey = (c: Collection, userId: string, id: string) => `lock:${c}:${userId}:${id}`
const SEEN_INIT = "__init"   // existe desde la migración, aunque el array viejo estuviera vacío

const isRecord = (v: unknown): v is StoredRecord =>
  typeof v === "object" && v !== null && !Array.isArray(v) && typeof (v as StoredRecord).id === "string"

// Más nuevos primero, como el array de antes (que agregaba al principio).
const newestFirst = (a: StoredRecord, b: StoredRecord) =>
  String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")) || a.id.localeCompare(b.id)

async function migrateLegacy(c: Collection, userId: string): Promise<void> {
  const target = hashKey(c, userId)
  const legacy = await redis.get<unknown>(legacyKey(c, userId))   // si Redis falla, no se crea nada
  const fields = new Map<string, unknown>()
  const seen: Record<string, number> = { [SEEN_INIT]: 1 }
  let reassigned = 0
  for (const raw of Array.isArray(legacy) ? legacy : []) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) continue
    let rec = raw as StoredRecord
    if (typeof rec.id === "string" && rec.id) seen[rec.id] = 1
    // Ids repetidos (posibles con el PATCH viejo, que aceptaba `id` del cliente) o faltantes:
    // el registro se conserva con un id nuevo en vez de pisar al otro.
    if (typeof rec.id !== "string" || !rec.id || rec.id === META || fields.has(rec.id)) {
      rec = { ...rec, id: crypto.randomUUID() }
      reassigned++
    }
    fields.set(rec.id, rec)
  }
  fields.set(META, {
    migratedFrom: legacyKey(c, userId),
    migratedAt:   new Date().toISOString(),
    count:        fields.size,
    reassignedIds: reassigned,
  })
  const tmp = `${target}:migrating:${crypto.randomUUID()}`
  // Atómico: el hash definitivo aparece completo o no aparece; si otro ya migró, RENAMENX no
  // hace nada y el temporal se borra.
  await redis.multi()
    .hset(tmp, Object.fromEntries(fields))
    .renamenx(tmp, target)
    .del(tmp)
    .hset(seenKey(c, userId), seen)   // si otro migró antes, son los mismos ids: no cambia nada
    .exec()
}

/** Importa una sola vez los registros que el código viejo agregó al array después de migrar. */
async function importLateLegacy(c: Collection, userId: string): Promise<number> {
  const [legacy, seen] = await Promise.all([
    redis.get<unknown>(legacyKey(c, userId)),
    redis.hgetall<Record<string, unknown>>(seenKey(c, userId)),
  ])
  const recs = (Array.isArray(legacy) ? legacy : []).filter(isRecord).filter(r => r.id !== META)
  if (!seen) {
    // Hash migrado sin registro de ids vistos: no se sabe qué se borró después, así que solo se
    // anota el estado actual (importar todo podría resucitar borrados).
    await redis.hset(seenKey(c, userId), Object.fromEntries([[SEEN_INIT, 1], ...recs.map(r => [r.id, 1])]))
    return 0
  }
  let imported = 0
  for (const rec of recs) {
    if (rec.id in seen) continue
    if (await redis.hsetnx(seenKey(c, userId), rec.id, 1) && await redis.hsetnx(hashKey(c, userId), rec.id, rec)) imported++
  }
  return imported
}

async function ensureMigrated(c: Collection, userId: string): Promise<void> {
  if (await redis.exists(hashKey(c, userId))) return
  await migrateLegacy(c, userId)
}

export class RecordBusyError extends Error {
  constructor() { super("El registro está siendo modificado; reintentá.") }
}

// Exclusión mutua por registro para update/delete (un update es leer + escribir el registro).
async function withRecordLock<T>(c: Collection, userId: string, id: string, fn: () => Promise<T>): Promise<T> {
  const key = lockKey(c, userId, id)
  const token = crypto.randomUUID()
  for (let attempt = 0; ; attempt++) {
    if (await redis.set(key, token, { nx: true, px: 5_000 })) break
    if (attempt >= 60) throw new RecordBusyError()
    await new Promise(r => setTimeout(r, 20 + Math.random() * 30))
  }
  try {
    return await fn()
  } finally {
    // Soltar el candado no puede cambiar el resultado: si Redis falla aquí, la escritura ya se
    // hizo (responder 500 haría que la app la diera por perdida) y el candado vence solo en 5 s.
    try {
      if ((await redis.get<string>(key)) === token) await redis.del(key)
    } catch (err) {
      console.error("[records] no se pudo soltar el candado:", err)
    }
  }
}

export async function listRecords<T>(c: Collection, userId: string): Promise<T[]> {
  let all = await redis.hgetall<Record<string, unknown>>(hashKey(c, userId))
  if (!all) {
    await migrateLegacy(c, userId)
    all = await redis.hgetall<Record<string, unknown>>(hashKey(c, userId)) ?? {}
  } else if (await importLateLegacy(c, userId) > 0) {
    all = await redis.hgetall<Record<string, unknown>>(hashKey(c, userId)) ?? {}
  }
  return Object.entries(all)
    .filter(([field]) => field !== META)
    .map(([, v]) => v)
    .filter(isRecord)
    .sort(newestFirst) as unknown as T[]
}

export async function addRecord<T extends { id: string }>(c: Collection, userId: string, rec: T): Promise<T> {
  await ensureMigrated(c, userId)
  await redis.hset(hashKey(c, userId), { [rec.id]: rec })
  return rec
}

/** Borra un registro. Devuelve false si no existía. */
export async function removeRecord(c: Collection, userId: string, id: string): Promise<boolean> {
  if (id === META) return false
  return withRecordLock(c, userId, id, async () => {
    await ensureMigrated(c, userId)
    return (await redis.hdel(hashKey(c, userId), id)) > 0
  })
}

/** Aplica un cambio parcial (ya validado) a un registro. Devuelve null si no existe. */
export async function updateRecord<T extends StoredRecord>(
  c: Collection, userId: string, id: string, patch: Partial<T>,
): Promise<T | null> {
  if (id === META) return null
  return withRecordLock(c, userId, id, async () => {
    await ensureMigrated(c, userId)
    const current = await redis.hget<T>(hashKey(c, userId), id)
    if (!isRecord(current)) return null
    const next = { ...current, ...patch, id: current.id, created_at: current.created_at, updated_at: new Date().toISOString() } as T
    await redis.hset(hashKey(c, userId), { [id]: next })
    return next
  })
}
