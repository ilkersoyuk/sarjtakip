import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import { supabase, supabaseRemote } from '@/lib/cloud'
import { SyncEngine, type Entity, type Meta } from '@/lib/sync'
import { useStore } from './useStore'

export type SyncState = 'idle' | 'syncing' | 'ok' | 'error' | 'offline'

interface AuthState {
  ready: boolean
  user: User | null
  sync: SyncState
  lastSync: string | null
  error: string | null
  recovery: boolean
}

export const useAuth = create<AuthState>(() => ({
  ready: !supabase,
  user: null,
  sync: 'idle',
  lastSync: null,
  error: null,
  recovery: false,
}))

const metaKey = (uid: string) => `sarjtakip-sync-${uid}`

function snapshot(): Entity[] {
  const s = useStore.getState()
  const out: Entity[] = []
  s.vehicles.forEach((v) => out.push({ kind: 'vehicle', id: v.id, data: v }))
  s.chargers.forEach((v) => out.push({ kind: 'charger', id: v.id, data: v }))
  s.tariffs.forEach((v) => out.push({ kind: 'tariff', id: v.id, data: v }))
  s.sessions.forEach((v) => out.push({ kind: 'session', id: v.id, data: v }))
  if (s.profile) out.push({ kind: 'profile', id: 'me', data: s.profile })
  // Tema cihaza özeldir; eşitlenmez.
  const { theme: _theme, ...rest } = s.settings
  void _theme
  out.push({ kind: 'settings', id: 'me', data: rest })
  return out
}

let engine: SyncEngine | null = null
let unsub: (() => void) | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let poll: ReturnType<typeof setInterval> | null = null

export async function syncNow(): Promise<boolean> {
  if (!engine) return false
  if (!navigator.onLine) {
    useAuth.setState({ sync: 'offline' })
    return false
  }
  useAuth.setState({ sync: 'syncing', error: null })
  try {
    await engine.run()
    useAuth.setState({ sync: 'ok', lastSync: new Date().toISOString() })
    return true
  } catch (e) {
    useAuth.setState({ sync: 'error', error: (e as Error).message })
    return false
  }
}

function start(user: User, runNow = true) {
  stop()
  if (!supabase) return
  const key = metaKey(user.id)
  engine = new SyncEngine(
    {
      snapshot,
      apply: (ups, dels) => useStore.getState().applySync(ups, dels),
    },
    supabaseRemote(supabase, user.id),
    {
      load: (): Meta => {
        try {
          return JSON.parse(localStorage.getItem(key) ?? '') as Meta
        } catch {
          return { stamps: {}, since: null }
        }
      },
      save: (m) => localStorage.setItem(key, JSON.stringify(m)),
    },
  )
  const schedule = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), 2000)
  }
  unsub = useStore.subscribe(schedule)
  const onVis = () => document.visibilityState === 'visible' && void syncNow()
  const onOnline = () => void syncNow()
  document.addEventListener('visibilitychange', onVis)
  window.addEventListener('online', onOnline)
  poll = setInterval(() => void syncNow(), 60_000)
  const prevUnsub = unsub
  unsub = () => {
    prevUnsub()
    document.removeEventListener('visibilitychange', onVis)
    window.removeEventListener('online', onOnline)
  }
  if (runNow) void syncNow()
}

function stop() {
  unsub?.()
  unsub = null
  if (timer) clearTimeout(timer)
  if (poll) clearInterval(poll)
  poll = null
  engine = null
}

/** Uygulama açılışında bir kez çağrılır. */
export function initAuth() {
  if (!supabase) return
  void supabase.auth.getSession().then(({ data }) => {
    useAuth.setState({ ready: true, user: data.session?.user ?? null })
    if (data.session?.user) start(data.session.user)
  })
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') useAuth.setState({ recovery: true })
    const user = session?.user ?? null
    const prev = useAuth.getState().user
    useAuth.setState({ ready: true, user })
    if (user && (user.id !== prev?.id || !engine)) start(user)
    if (!user) stop()
  })
}

const trMsg = (m: string) => {
  const s = m.toLowerCase()
  if (s.includes('invalid login')) return 'E-posta veya şifre hatalı.'
  if (s.includes('already registered')) return 'Bu e-posta ile zaten bir hesap var.'
  if (s.includes('email not confirmed'))
    return 'E-postanı doğrulaman gerekiyor. Gelen kutunu kontrol et.'
  if (s.includes('password should be')) return 'Şifre en az 8 karakter olmalı.'
  if (s.includes('rate limit') || s.includes('too many'))
    return 'Çok fazla deneme. Biraz bekleyip tekrar dene.'
  if (s.includes('network') || s.includes('fetch'))
    return 'Bağlantı kurulamadı. İnternetini kontrol et.'
  return 'İşlem tamamlanamadı. Lütfen tekrar dene.'
}

/** Oturum açılır açılmaz motoru hazırlar; çağıran syncNow ile ilk çekmeyi bekleyebilir. */
function activate(user: User | null | undefined) {
  if (!user) return
  const prev = useAuth.getState().user
  useAuth.setState({ ready: true, user })
  if (user.id !== prev?.id || !engine) start(user, false)
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase!.auth.signInWithPassword({ email, password })
  if (error) throw new Error(trMsg(error.message))
  activate(data.user)
}

/** true: oturum açıldı, false: e-posta doğrulaması bekleniyor. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase!.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin },
  })
  if (error) throw new Error(trMsg(error.message))
  if (data.session) activate(data.user)
  return !!data.session
}

export async function resetPassword(email: string) {
  const { error } = await supabase!.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/reset`,
  })
  if (error) throw new Error(trMsg(error.message))
}

export async function updatePassword(password: string) {
  const { error } = await supabase!.auth.updateUser({ password })
  if (error) throw new Error(trMsg(error.message))
  useAuth.setState({ recovery: false })
}

/** Çıkışta yerel veri temizlenir; başka hesapla karışmasın. */
export async function signOut(clearLocal = true) {
  const uid = useAuth.getState().user?.id
  stop()
  await supabase!.auth.signOut()
  if (uid) localStorage.removeItem(metaKey(uid))
  if (clearLocal) useStore.getState().resetAll()
  useAuth.setState({ user: null, sync: 'idle', lastSync: null })
}

/** Buluttaki tüm kayıtları siler (hesap silme: auth kaydı için sunucu işlevi gerekir). */
export async function deleteCloudData() {
  const { error } = await supabase!.from('sync_records').delete().neq('id', '')
  if (error) throw new Error(trMsg(error.message))
}
