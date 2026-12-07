import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, Car, Home, User, Zap } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Toaster, toast } from 'sonner'
import { useStore } from '@/store/useStore'
import { sessionProgress } from '@/lib/calc'
import { showLocal } from '@/lib/notify'
import { cn, fmtTime } from '@/lib/util'

const items = [
  { to: '/', label: 'Ana sayfa', icon: Home, end: true },
  { to: '/garage', label: 'Garaj', icon: Car },
  { to: '/charge', label: 'Şarj', icon: Zap, center: true },
  { to: '/analytics', label: 'Analiz', icon: BarChart3 },
  { to: '/profile', label: 'Profil', icon: User },
]

/** Hedef saatine ulaşılan aktif takipler için bildirim üretir (uygulama açıkken). */
function useTargetWatcher() {
  const sessions = useStore((s) => s.sessions)
  const reminders = useStore((s) => s.settings.reminders)
  const push = useStore((s) => s.pushNotification)
  const ref = useRef(sessions)
  ref.current = sessions
  useEffect(() => {
    const check = () => {
      for (const s of ref.current) {
        if (s.status !== 'tracking') continue
        const p = sessionProgress(s)
        if (!p.done) continue
        const isNew = push({
          key: `done-${s.id}`,
          title: 'Hedef doluluğa ulaşılmış olmalı',
          body: `Tahmini ${fmtTime(s.estimate.endAt)} hedefi geçti. Araçtaki gerçek yüzdeyi kontrol edip takibi bitir.`,
        })
        if (isNew && reminders)
          void showLocal(
            'ŞarjTakip',
            'Hedef doluluğa ulaşılmış olmalı. Gerçek yüzdeyi doğrula.',
            `done-${s.id}`,
          )
      }
    }
    check()
    const id = setInterval(check, 15_000)
    const vis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [push, reminders])
}

function useUpdatePrompt() {
  const {
    needRefresh: [need],
    updateServiceWorker,
  } = useRegisterSW()
  useEffect(() => {
    if (!need) return
    toast('Yeni sürüm hazır', {
      description: 'Aktif takip verin korunur.',
      duration: Infinity,
      action: { label: 'Güncelle', onClick: () => void updateServiceWorker(true) },
    })
  }, [need, updateServiceWorker])
}

function useTheme() {
  const theme = useStore((s) => s.settings.theme)
  useEffect(() => {
    const apply = () => {
      const t =
        theme === 'system'
          ? matchMedia('(prefers-color-scheme: light)').matches
            ? 'light'
            : 'dark'
          : theme
      document.documentElement.setAttribute('data-theme', t)
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', t === 'light' ? '#F5F7F9' : '#0B1016')
    }
    apply()
    const mq = matchMedia('(prefers-color-scheme: light)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export default function Layout() {
  useTheme()
  useTargetWatcher()
  useUpdatePrompt()
  const loc = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const theme = useStore((s) => s.settings.theme)
  return (
    <div className="mx-auto min-h-screen max-w-md px-5 pb-[calc(72px+env(safe-area-inset-bottom)+24px)]">
      <main key={loc.pathname} className="fade-in">
        <Outlet />
      </main>
      <Toaster position="top-center" theme={theme === 'system' ? 'system' : theme} />
      <nav
        aria-label="Ana gezinme"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-raised bg-surface/95 backdrop-blur"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="mx-auto flex h-[72px] max-w-md items-center justify-around px-2">
          {items.map(({ to, label, icon: Icon, end, center }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[12px] font-semibold',
                    center ? '' : isActive ? 'text-brand' : 'text-muted',
                  )
                }
              >
                {({ isActive }) =>
                  center ? (
                    <span className="-mt-6 flex flex-col items-center gap-1">
                      <span
                        className={cn(
                          'flex h-14 w-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-lg',
                          isActive && 'ring-4 ring-brand/30',
                        )}
                      >
                        <Icon className="h-7 w-7" fill="currentColor" aria-hidden />
                      </span>
                      <span className={isActive ? 'text-brand' : 'text-muted'}>{label}</span>
                    </span>
                  ) : (
                    <>
                      <Icon className="h-6 w-6" aria-hidden />
                      {label}
                    </>
                  )
                }
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
