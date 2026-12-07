import { describe, expect, it } from 'vitest'
import { SyncEngine, canon, type Entity, type Meta, type Remote, type Row } from '../src/lib/sync'

/** Postgres benzeri sunucu: kayıt başına en yeni updated_at kazanır, server_ts artar. */
class FakeServer implements Remote {
  rows = new Map<string, Row>()
  tick = 0
  async pull(since: string | null) {
    return [...this.rows.values()]
      .filter((r) => !since || r.server_ts! > since)
      .sort((a, b) => a.server_ts!.localeCompare(b.server_ts!))
  }
  async push(rows: Row[]) {
    for (const r of rows) {
      const k = `${r.kind}:${r.id}`
      const old = this.rows.get(k)
      if (old && r.updated_at < old.updated_at) continue
      // jsonb anahtar sırasını değiştirir
      const data =
        r.data && typeof r.data === 'object'
          ? Object.fromEntries(Object.entries(r.data).reverse())
          : r.data
      this.rows.set(k, { ...r, data, server_ts: String(++this.tick).padStart(8, '0') })
    }
  }
}

class Device {
  items = new Map<string, Entity>()
  meta: Meta = { stamps: {}, since: null }
  clock = 0
  engine: SyncEngine
  constructor(
    server: Remote,
    private base: number,
  ) {
    this.engine = new SyncEngine(
      {
        snapshot: () => [...this.items.values()],
        apply: (ups, dels) => {
          ups.forEach((e) => this.items.set(`${e.kind}:${e.id}`, e))
          dels.forEach((d) => this.items.delete(`${d.kind}:${d.id}`))
        },
      },
      server,
      { load: () => this.meta, save: (m) => (this.meta = m) },
      () => new Date(this.base + ++this.clock * 1000),
    )
  }
  set(kind: string, id: string, data: unknown) {
    this.items.set(`${kind}:${id}`, { kind, id, data })
  }
  del(kind: string, id: string) {
    this.items.delete(`${kind}:${id}`)
  }
  get(kind: string, id: string) {
    return this.items.get(`${kind}:${id}`)?.data
  }
}

describe('eşitleme motoru', () => {
  it('canon: anahtar sırasından bağımsız', () => {
    expect(canon({ a: 1, b: [1, { y: 2, x: 1 }] })).toBe(canon({ b: [1, { x: 1, y: 2 }], a: 1 }))
  })

  it('bir cihazdaki kayıt diğerine ulaşır, tekrar eşitlemede değişiklik gönderilmez', async () => {
    const s = new FakeServer()
    const a = new Device(s, 1_000_000),
      b = new Device(s, 1_000_000)
    a.set('vehicle', 'v1', { brand: 'Togg', netKwh: 52.4, nested: { z: 1, a: 2 } })
    await a.engine.run()
    await b.engine.run()
    expect(b.get('vehicle', 'v1')).toEqual({ brand: 'Togg', netKwh: 52.4, nested: { z: 1, a: 2 } })
    const again = await b.engine.run()
    expect(again.pushed).toBe(0) // jsonb sırası yüzünden sahte değişiklik üretmez
    expect((await a.engine.run()).pushed).toBe(0)
  })

  it('çakışmada en yeni değişiklik kazanır', async () => {
    const s = new FakeServer()
    const a = new Device(s, 1_000_000),
      b = new Device(s, 5_000_000)
    a.set('settings', 'me', { target: 80 })
    await a.engine.run()
    await b.engine.run()
    a.set('settings', 'me', { target: 70 }) // eski
    b.set('settings', 'me', { target: 90 }) // daha yeni saat
    await a.engine.run()
    await b.engine.run()
    await a.engine.run()
    expect(a.get('settings', 'me')).toEqual({ target: 90 })
    expect(b.get('settings', 'me')).toEqual({ target: 90 })
  })

  it('silme diğer cihaza yayılır ve geri gelmez', async () => {
    const s = new FakeServer()
    const a = new Device(s, 1_000_000),
      b = new Device(s, 1_000_000)
    a.set('session', 's1', { x: 1 })
    await a.engine.run()
    await b.engine.run()
    a.del('session', 's1')
    await a.engine.run()
    await b.engine.run()
    expect(b.get('session', 's1')).toBeUndefined()
    await a.engine.run()
    expect(a.get('session', 's1')).toBeUndefined()
  })

  it('iki cihazın bağımsız kayıtları birleşir (hesap açılışı)', async () => {
    const s = new FakeServer()
    const a = new Device(s, 1_000_000),
      b = new Device(s, 1_000_000)
    a.set('vehicle', 'a1', { n: 1 })
    b.set('vehicle', 'b1', { n: 2 })
    await a.engine.run()
    await b.engine.run()
    await a.engine.run()
    expect(a.get('vehicle', 'b1')).toEqual({ n: 2 })
    expect(b.get('vehicle', 'a1')).toEqual({ n: 1 })
  })

  it('çevrimdışı hata sonrası yeniden denemede değişiklik kaybolmaz', async () => {
    const s = new FakeServer()
    const a = new Device(s, 1_000_000)
    a.set('tariff', 't1', { p: 3 })
    const orig = s.push.bind(s)
    s.push = async () => {
      throw new Error('offline')
    }
    await expect(a.engine.run()).rejects.toThrow()
    s.push = orig
    await a.engine.run()
    expect(s.rows.get('tariff:t1')?.data).toEqual({ p: 3 })
  })
})
