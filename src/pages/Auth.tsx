import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button, Field, Input, Logo, Notice } from '@/components/ui'
import { cloudEnabled } from '@/lib/cloud'
import { resetPassword, signIn, signUp, syncNow, updatePassword, useAuth } from '@/store/useAuth'
import { useStore } from '@/store/useStore'
import { cn } from '@/lib/util'

type Mode = 'login' | 'register' | 'forgot'
const emailSchema = z.string().trim().email('Geçerli bir e-posta gir.')
const passSchema = z.string().min(8, 'Şifre en az 8 karakter olmalı.').max(72, 'Şifre çok uzun.')

/** Giriş sonrası: bulut verisi çekilir; profil yoksa e-postadan takma ad üretilir. */
async function afterLogin(email: string, nav: ReturnType<typeof useNavigate>) {
  await syncNow()
  const st = useStore.getState()
  if (!st.profile) st.createProfile(email.split('@')[0].slice(0, 30) || 'Sürücü')
  nav(useStore.getState().vehicles.length ? '/' : '/garage/new?first=1', { replace: true })
}

export function AuthPage() {
  const nav = useNavigate()
  const user = useAuth((s) => s.user)
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState<{ email?: string; pass?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState('')

  if (!cloudEnabled) return <Navigate to="/welcome" replace />
  if (user && useStore.getState().profile) return <Navigate to="/" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const em = emailSchema.safeParse(email)
    const pw = mode === 'forgot' ? { success: true as const } : passSchema.safeParse(pass)
    const next = {
      email: em.success ? undefined : em.error.issues[0].message,
      pass: pw.success ? undefined : (pw as { error: z.ZodError }).error.issues[0].message,
    }
    setErr(next)
    if (next.email || next.pass) return
    setBusy(true)
    try {
      const addr = emailSchema.parse(email)
      if (mode === 'login') {
        await signIn(addr, pass)
        await afterLogin(addr, nav)
      } else if (mode === 'register') {
        const signedIn = await signUp(addr, pass)
        if (signedIn) await afterLogin(addr, nav)
        else
          setInfo(
            'Hesabın oluşturuldu. E-postana gelen bağlantıyla doğrula, sonra buradan giriş yap.',
          )
        if (!signedIn) setMode('login')
      } else {
        await resetPassword(addr)
        setInfo('Şifre sıfırlama bağlantısı e-postana gönderildi.')
      }
    } catch (x) {
      setErr({ form: (x as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const titles: Record<Mode, string> = {
    login: 'Giriş yap',
    register: 'Hesap oluştur',
    forgot: 'Şifremi unuttum',
  }
  return (
    <div className="safe-top mx-auto flex min-h-screen max-w-md flex-col px-5 pb-8 pt-10">
      <Logo size={28} />
      <h1 className="mt-8 text-[28px] font-extrabold">{titles[mode]}</h1>
      <p className="mt-2 text-sm text-muted">
        Hesapla araçların, şarj geçmişin ve ayarların tüm cihazlarında eşitlenir.
      </p>
      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <Field label="E-posta" error={err.email}>
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        {mode !== 'forgot' && (
          <Field
            label="Şifre"
            error={err.pass}
            hint={mode === 'register' ? 'En az 8 karakter.' : undefined}
          >
            <Input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
          </Field>
        )}
        {err.form && (
          <p role="alert" className="text-sm text-bad">
            {err.form}
          </p>
        )}
        {info && <Notice>{info}</Notice>}
        <Button type="submit" disabled={busy}>
          {busy ? 'Lütfen bekle…' : titles[mode]}
        </Button>
      </form>
      <div className="mt-6 flex flex-col gap-1">
        {mode === 'login' && (
          <>
            <button
              className="min-h-[48px] text-sm font-semibold text-brand"
              onClick={() => {
                setMode('forgot')
                setInfo('')
                setErr({})
              }}
            >
              Şifremi unuttum
            </button>
            <button
              className="min-h-[48px] text-sm font-semibold"
              onClick={() => {
                setMode('register')
                setInfo('')
                setErr({})
              }}
            >
              Hesabın yok mu? <span className="text-brand">Kayıt ol</span>
            </button>
          </>
        )}
        {mode !== 'login' && (
          <button
            className={cn('min-h-[48px] text-sm font-semibold text-brand')}
            onClick={() => {
              setMode('login')
              setInfo('')
              setErr({})
            }}
          >
            Girişe dön
          </button>
        )}
        {!useStore.getState().profile && (
          <button className="min-h-[48px] text-sm text-muted" onClick={() => nav('/welcome')}>
            Hesapsız devam et
          </button>
        )}
      </div>
    </div>
  )
}

export function ResetPage() {
  const nav = useNavigate()
  const recovery = useAuth((s) => s.recovery)
  const user = useAuth((s) => s.user)
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  if (!cloudEnabled) return <Navigate to="/" replace />
  if (!recovery && !user) return <Navigate to="/auth" replace />
  return (
    <div className="safe-top mx-auto max-w-md px-5 pt-10">
      <Logo size={28} />
      <h1 className="mt-8 text-[28px] font-extrabold">Yeni şifre belirle</h1>
      <form
        className="mt-6 space-y-4"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault()
          const r = passSchema.safeParse(pass)
          if (!r.success) return setErr(r.error.issues[0].message)
          try {
            await updatePassword(pass)
            toast.success('Şifren güncellendi')
            nav('/', { replace: true })
          } catch (x) {
            setErr((x as Error).message)
          }
        }}
      >
        <Field label="Yeni şifre" error={err}>
          <Input
            type="password"
            autoComplete="new-password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
        </Field>
        <Button type="submit">Şifreyi kaydet</Button>
      </form>
    </div>
  )
}
