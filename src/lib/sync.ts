/**
 * Yerel öncelikli eşitleme motoru. Her kayıt (araç, şarj, tarife, cihaz, ayar, profil) için
 * son değişiklik zamanı tutulur; çakışmada en yeni değişiklik kazanır (kayıt bazında).
 * Silmeler "mezar taşı" (deleted) olarak eşitlenir. Motor, depolama ve uzak sunucudan bağımsızdır.
 */
export interface Entity {
  kind: string
  id: string
  data: unknown
}
export interface Row extends Entity {
  updated_at: string
  deleted: boolean
  server_ts?: string
}
export interface Remote {
  pull(since: string | null): Promise<Row[]>
  push(rows: Row[]): Promise<void>
}
export interface SyncHost {
  snapshot(): Entity[]
  apply(upserts: Entity[], deletes: { kind: string; id: string }[]): void
}
interface Stamp {
  u: string // son değişiklik zamanı
  j: string // kanonik JSON ('' = silinmiş)
  d: boolean
  dirty: boolean
}
export interface Meta {
  stamps: Record<string, Stamp>
  since: string | null
}
export interface MetaStore {
  load(): Meta
  save(m: Meta): void
}

/** Anahtar sırasından bağımsız JSON (Postgres jsonb anahtarları yeniden sıralar). */
export function canon(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(v) ?? 'null'
}

const key = (kind: string, id: string) => `${kind}:${id}`
const split = (k: string) => {
  const i = k.indexOf(':')
  return { kind: k.slice(0, i), id: k.slice(i + 1) }
}

export class SyncEngine {
  private running: Promise<{ pulled: number; pushed: number }> | null = null
  constructor(
    private host: SyncHost,
    private remote: Remote,
    private store: MetaStore,
    private now: () => Date = () => new Date(),
  ) {}

  /** Eşzamanlı çağrılar tek bir çalışmaya birleştirilir. */
  run() {
    this.running ??= this.once().finally(() => (this.running = null))
    return this.running
  }

  /** Yerel değişiklikleri damgalar (ağ gerektirmez). */
  scan(meta: Meta) {
    const stamp = this.now().toISOString()
    const seen = new Set<string>()
    for (const e of this.host.snapshot()) {
      const k = key(e.kind, e.id)
      seen.add(k)
      const j = canon(e.data)
      const cur = meta.stamps[k]
      if (!cur || cur.d || cur.j !== j) meta.stamps[k] = { u: stamp, j, d: false, dirty: true }
    }
    for (const [k, s] of Object.entries(meta.stamps)) {
      if (!seen.has(k) && !s.d) meta.stamps[k] = { u: stamp, j: '', d: true, dirty: true }
    }
  }

  private async once() {
    const meta = this.store.load()
    this.scan(meta)
    this.store.save(meta)

    // 1) Çek
    const rows = await this.remote.pull(meta.since)
    const ups: Entity[] = []
    const dels: { kind: string; id: string }[] = []
    let since = meta.since
    for (const r of rows) {
      if (r.server_ts && (!since || r.server_ts > since)) since = r.server_ts
      const k = key(r.kind, r.id)
      const ru = new Date(r.updated_at).toISOString() // sunucu biçimi (+00:00) → istemci biçimi (Z)
      const cur = meta.stamps[k]
      if (cur && cur.u >= ru) continue // yerel daha yeni (veya aynı): gönderilecek
      if (r.deleted) {
        dels.push({ kind: r.kind, id: r.id })
        meta.stamps[k] = { u: ru, j: '', d: true, dirty: false }
      } else {
        ups.push({ kind: r.kind, id: r.id, data: r.data })
        meta.stamps[k] = { u: ru, j: canon(r.data), d: false, dirty: false }
      }
    }
    if (ups.length || dels.length) this.host.apply(ups, dels)
    meta.since = since
    this.store.save(meta)

    // 2) Gönder
    const dirty = Object.entries(meta.stamps).filter(([, s]) => s.dirty)
    if (dirty.length) {
      const snap = new Map(this.host.snapshot().map((e) => [key(e.kind, e.id), e]))
      const out: Row[] = dirty.map(([k, s]) => {
        const { kind, id } = split(k)
        return {
          kind,
          id,
          data: s.d ? null : (snap.get(k)?.data ?? null),
          updated_at: s.u,
          deleted: s.d,
        }
      })
      await this.remote.push(out)
      for (const [k] of dirty) meta.stamps[k] = { ...meta.stamps[k], dirty: false }
      this.store.save(meta)
    }
    return { pulled: rows.length, pushed: dirty.length }
  }
}
