// Redis en memoria con la misma interfaz (el subconjunto que usa la app) que el cliente REST
// de Upstash: serializa objetos a JSON al escribir y los parsea al leer, `hgetall` de un hash
// vacío devuelve null, `set` con NX devuelve null si la clave ya existe, etc.
//
// Cada comando espera una latencia aleatoria antes de ejecutarse, como un viaje de red: dos
// peticiones en paralelo se intercalan de verdad, así que un read-modify-write no atómico
// pierde escrituras igual que contra el Redis real. `multi()` ejecuta su lista de comandos de
// una sola vez, sin ceder el control en el medio (MULTI/EXEC es atómico).
//
// Nunca toca la red. `failOn` hace fallar los comandos elegidos (para probar errores de Redis).

type Entry =
  | { type: "string"; value: string; expiresAt: number | null }
  | { type: "hash"; value: Map<string, string>; expiresAt: number | null }

type SetOpts = { nx?: boolean; xx?: boolean; ex?: number; px?: number }

const serialize = (v: unknown): string => typeof v === "string" ? v : JSON.stringify(v)
const deserialize = (v: string): unknown => { try { return JSON.parse(v) } catch { return v } }

export function createFakeRedis(opts: { maxLatencyMs?: number } = {}) {
  const store = new Map<string, Entry>()
  let clockOffset = 0
  let maxLatency = opts.maxLatencyMs ?? 4
  let jitter = true
  let failOn: (cmd: string, args: unknown[]) => boolean = () => false
  const calls: string[] = []

  const now = () => Date.now() + clockOffset
  const live = (k: string): Entry | undefined => {
    const e = store.get(k)
    if (e && e.expiresAt !== null && e.expiresAt <= now()) { store.delete(k); return undefined }
    return e
  }
  const wrongType = () => new Error("WRONGTYPE Operation against a key holding the wrong kind of value")
  const hashOf = (k: string, create: boolean): Map<string, string> | undefined => {
    const e = live(k)
    if (e && e.type !== "hash") throw wrongType()
    if (e) return e.value
    if (!create) return undefined
    const value = new Map<string, string>()
    store.set(k, { type: "hash", value, expiresAt: null })
    return value
  }
  const dropIfEmpty = (k: string) => { const e = store.get(k); if (e?.type === "hash" && e.value.size === 0) store.delete(k) }

  // Comandos síncronos (el estado cambia de una sola vez)
  const sync = {
    get(k: string) {
      const e = live(k)
      if (!e) return null
      if (e.type !== "string") throw wrongType()
      return deserialize(e.value)
    },
    set(k: string, v: unknown, o: SetOpts = {}) {
      const exists = !!live(k)
      if (o.nx && exists) return null
      if (o.xx && !exists) return null
      const ttl = o.px ?? (o.ex !== undefined ? o.ex * 1000 : null)
      store.set(k, { type: "string", value: serialize(v), expiresAt: ttl === null ? null : now() + ttl })
      return "OK"
    },
    getdel(k: string) { const v = sync.get(k); store.delete(k); return v },
    del(...ks: string[]) { let n = 0; for (const k of ks) if (live(k)) { store.delete(k); n++ } return n },
    exists(...ks: string[]) { return ks.filter(k => live(k)).length },
    incr(k: string) {
      const e = live(k)
      if (e && e.type !== "string") throw wrongType()
      const n = (e ? Number(e.value) : 0) + 1
      if (!Number.isInteger(n)) throw new Error("ERR value is not an integer or out of range")
      store.set(k, { type: "string", value: String(n), expiresAt: e?.expiresAt ?? null })
      return n
    },
    expire(k: string, seconds: number) {
      const e = live(k)
      if (!e) return 0
      e.expiresAt = now() + seconds * 1000
      return 1
    },
    pttl(k: string) {
      const e = live(k)
      if (!e) return -2
      return e.expiresAt === null ? -1 : e.expiresAt - now()
    },
    hset(k: string, kv: Record<string, unknown>) {
      const entries = Object.entries(kv)
      if (entries.length === 0) throw new Error("ERR wrong number of arguments for 'hset' command")
      const h = hashOf(k, true)!
      let added = 0
      for (const [f, v] of entries) { if (!h.has(f)) added++; h.set(f, serialize(v)) }
      return added
    },
    hsetnx(k: string, f: string, v: unknown) {
      const h = hashOf(k, true)!
      if (h.has(f)) return 0
      h.set(f, serialize(v))
      return 1
    },
    hget(k: string, f: string) {
      const v = hashOf(k, false)?.get(f)
      return v === undefined ? null : deserialize(v)
    },
    hgetall(k: string) {
      const h = hashOf(k, false)
      if (!h || h.size === 0) return null
      return Object.fromEntries([...h].map(([f, v]) => [f, deserialize(v)]))
    },
    hdel(k: string, ...fs: string[]) {
      const h = hashOf(k, false)
      if (!h) return 0
      let n = 0
      for (const f of fs) if (h.delete(f)) n++
      dropIfEmpty(k)
      return n
    },
    hexists(k: string, f: string) { return hashOf(k, false)?.has(f) ? 1 : 0 },
    renamenx(src: string, dst: string) {
      const e = live(src)
      if (!e) throw new Error("ERR no such key")
      if (live(dst)) return 0
      store.delete(src)
      store.set(dst, e)
      return 1
    },
  }
  type Cmd = keyof typeof sync

  // Con jitter, cada comando tarda un tiempo al azar (explora intercalados distintos); sin jitter
  // todos tardan lo mismo, y dos read-modify-write en paralelo se pisan siempre.
  const latency = () => new Promise<void>(r => setTimeout(r, jitter ? Math.random() * maxLatency : maxLatency))
  const run = (cmd: Cmd, args: unknown[]) => {
    calls.push(cmd)
    if (failOn(cmd, args)) throw new Error(`fake redis: ${cmd} falló (simulado)`)
    return (sync[cmd] as (...a: unknown[]) => unknown)(...args)
  }

  const asyncApi = Object.fromEntries((Object.keys(sync) as Cmd[]).map(cmd =>
    [cmd, async (...args: unknown[]) => { await latency(); return run(cmd, args) }],
  )) as { [K in Cmd]: (...a: Parameters<(typeof sync)[K]>) => Promise<ReturnType<(typeof sync)[K]>> }

  function multi() {
    const queue: [Cmd, unknown[]][] = []
    const tx = new Proxy({} as Record<string, unknown>, {
      get(_t, prop: string) {
        if (prop === "exec") return async () => {
          await latency()
          calls.push("multi")
          // Atómico: todos los comandos corren sin ceder el control.
          return queue.map(([cmd, args]) => run(cmd, args))
        }
        if (!(prop in sync)) throw new Error(`fake redis: multi().${prop} no implementado`)
        return (...args: unknown[]) => { queue.push([prop as Cmd, args]); return tx }
      },
    })
    return tx as unknown as { [K in Cmd]: (...a: Parameters<(typeof sync)[K]>) => typeof tx } & { exec: () => Promise<unknown[]> }
  }

  return {
    ...asyncApi,
    multi,
    // ─── control para las pruebas ───
    _store: store,
    _calls: calls,
    _reset() { store.clear(); calls.length = 0; clockOffset = 0; failOn = () => false; maxLatency = opts.maxLatencyMs ?? 4; jitter = true },
    _advance(ms: number) { clockOffset += ms },
    _failOn(fn: (cmd: string, args: unknown[]) => boolean) { failOn = fn },
    _setLatency(ms: number, withJitter = true) { maxLatency = ms; jitter = withJitter },
    /** Escribe directo (sin latencia), como lo dejó el código anterior en producción. */
    _seed(k: string, v: unknown) { sync.set(k, v) },
    _peek(k: string) { const e = live(k); return e?.type === "hash" ? sync.hgetall(k) : e ? deserialize(e.value) : null },
  }
}

export type FakeRedis = ReturnType<typeof createFakeRedis>
