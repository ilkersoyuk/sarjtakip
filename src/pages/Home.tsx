import { Link } from 'react-router-dom'
import { Bell, CalendarClock, Plus } from 'lucide-react'
import { Badge, Button, Card, Empty, Logo, Ring, Stat } from '@/components/ui'
import { activeSessionFor, useStore } from '@/store/useStore'
import { formatClock, sessionProgress } from '@/lib/calc'
import { useNow } from '@/lib/hooks'
import CarArt from '@/components/CarArt'
import { bodyFor } from '@/data/catalog'
import { fmtDateTime, fmtMoney, fmtNum, fmtRelDay } from '@/lib/util'

export default function HomePage() {
  const { vehicles, sessions, settings, notifications, profile } = useStore()
  const vehicle =
    vehicles.find((v) => v.id === settings.activeVehicleId && !v.archived) ??
    vehicles.find((v) => !v.archived)
  const active = activeSessionFor(sessions, vehicle?.id)
  const now = useNow(1000)
  const unread = notifications.filter((n) => !n.read).length
  const last = sessions.find((s) => s.status === 'completed' || s.status === 'ended_early')
  const p = active ? sessionProgress(active, now) : null

  return (
    <>
      <header className="safe-top flex items-center justify-between pb-4 pt-6">
        <Logo size={24} />
        <Link
          to="/notifications"
          aria-label={`Bildirimler${unread ? `, ${unread} okunmamış` : ''}`}
          className="relative flex h-12 w-12 items-center justify-center rounded-full bg-surface"
        >
          <Bell className="h-6 w-6" />
          {unread > 0 && <span className="absolute right-2 top-2 h-3 w-3 rounded-full bg-brand" />}
        </Link>
      </header>
      <h1 className="mb-1 text-[28px] font-extrabold">Merhaba {profile?.nickname}</h1>

      {!vehicle ? (
        <Empty
          title="Araç yok"
          text="Başlamak için bir araç ekle."
          action={
            <Link to="/garage/new">
              <Button small>Araç ekle</Button>
            </Link>
          }
        />
      ) : (
        <p className="mb-5 text-sm text-muted">
          Aktif araç · {vehicle.nickname || `${vehicle.brand} ${vehicle.model}`}
        </p>
      )}

      {vehicle && (
        <div className="mb-4 rounded-card bg-gradient-to-b from-raised/60 to-surface px-8 py-3">
          <CarArt
            body={vehicle.body ?? bodyFor(vehicle.brand, vehicle.model)}
            className="mx-auto h-24 w-full max-w-[260px]"
          />
        </div>
      )}

      {vehicle && active && p && (
        <Link to={`/charge/active/${active.id}`} className="block">
          <Card className="space-y-4">
            <Badge tone={p.paused ? 'warn' : p.done ? 'ok' : 'brand'}>
              {p.paused
                ? 'Duraklatıldı'
                : p.done
                  ? 'Hedefe ulaşılmış olmalı · doğrula'
                  : 'Takip aktif · tahmini'}
            </Badge>
            <Ring pct={p.pct} target={active.targetPct} size={152}>
              <span className="num text-[38px] font-extrabold leading-none">
                %{fmtNum(p.pct, 0)}
              </span>
              <span className="mt-1 text-help text-muted">
                hedef %{fmtNum(active.targetPct, 0)}
              </span>
            </Ring>
            <div className="grid grid-cols-2 gap-4">
              <Stat
                label="Kalan süre"
                value={p.paused || p.done ? '—' : formatClock(p.remainingSec)}
              />
              <Stat
                label="Tahmini bitiş"
                value={
                  p.paused ? '—' : fmtRelDay(p.done ? active.estimate.endAt : p.expectedEndAt, now)
                }
              />
            </div>
            <p className="text-help text-muted">Araçtan canlı veri alınmaz; değerler tahminidir.</p>
          </Card>
        </Link>
      )}

      {vehicle && !active && (
        <Card className="space-y-4">
          <p className="text-lg font-bold">Aktif şarj yok</p>
          <p className="text-sm text-muted">
            Başlangıç ve hedef doluluğu gir; ne zaman hazır olacağını hesapla.
          </p>
          <Link to="/charge">
            <Button>
              <Plus className="h-5 w-5" /> Yeni şarj hesapla
            </Button>
          </Link>
        </Card>
      )}

      {vehicle && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to="/plan" className="rounded-card bg-surface p-4 active:bg-raised">
            <CalendarClock className="mb-2 h-6 w-6 text-brand" aria-hidden />
            <p className="font-bold">Sabaha hazır olsun</p>
            <p className="text-help text-muted">En geç başlangıcı bul</p>
          </Link>
          <Link to="/history" className="rounded-card bg-surface p-4 active:bg-raised">
            <p className="num mb-2 text-2xl font-bold">
              {
                sessions.filter((s) => s.status === 'completed' || s.status === 'ended_early')
                  .length
              }
            </p>
            <p className="font-bold">Şarj geçmişi</p>
            <p className="text-help text-muted">
              {last ? `Son: ${fmtDateTime(last.startedAt)}` : 'Henüz kayıt yok'}
            </p>
          </Link>
        </div>
      )}
      {last && (
        <Card className="mt-4">
          <p className="text-help text-muted">Son şarj maliyeti</p>
          <p className="num text-2xl font-bold">
            {fmtMoney(
              (last.measuredGridKwh ?? last.estimate.gridKwh) * last.pricePerKwh,
              last.currency,
            )}
          </p>
          <p className="text-help text-muted">
            {last.measuredGridKwh ? 'Ölçülen enerjiye göre' : 'Tahmini'}
          </p>
        </Card>
      )}
    </>
  )
}
