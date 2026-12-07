import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Remote, Row } from './sync'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** URL ve anon anahtar tanımlı değilse uygulama yalnızca yerel modda çalışır. */
export const cloudEnabled = Boolean(url && key)

export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(url!, key!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'sarjtakip-auth',
      },
    })
  : null

const PAGE = 1000

export function supabaseRemote(client: SupabaseClient, userId: string): Remote {
  return {
    async pull(since) {
      const out: Row[] = []
      let cursor = since
      for (;;) {
        let q = client
          .from('sync_records')
          .select('kind,id,data,updated_at,deleted,server_ts')
          .order('server_ts', { ascending: true })
          .limit(PAGE)
        if (cursor) q = q.gt('server_ts', cursor)
        const { data, error } = await q
        if (error) throw new Error(error.message)
        const rows = (data ?? []) as Row[]
        out.push(...rows)
        if (rows.length < PAGE) break
        cursor = rows[rows.length - 1].server_ts!
      }
      return out
    },
    async push(rows) {
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200).map((r) => ({
          owner_id: userId,
          kind: r.kind,
          id: r.id,
          data: r.data,
          updated_at: r.updated_at,
          deleted: r.deleted,
        }))
        const { error } = await client
          .from('sync_records')
          .upsert(chunk, { onConflict: 'owner_id,kind,id' })
        if (error) throw new Error(error.message)
      }
    },
  }
}
