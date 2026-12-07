import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Bell,
  Car,
  ChevronRight,
  CircleHelp,
  Info,
  MessageSquare,
  Palette,
  PlugZap,
  Shield,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  Confirm,
  Empty,
  Field,
  Input,
  Notice,
  PageHeader,
  Row,
  Segmented,
  Toggle,
} from '@/components/ui'
import { currentTariff, useStore } from '@/store/useStore'
import { cloudEnabled } from '@/lib/cloud'
import { signOut, syncNow, useAuth } from '@/store/useAuth'
import { Cloud, CloudOff, RefreshCw } from 'lucide-react'
import { zNum, zOptNum } from '@/lib/hooks'
import { notifySupported, requestPermission } from '@/lib/notify'
import { fmtDate, fmtDateTime, fmtNum } from '@/lib/util'
import type { ChargerKind, ThemeMode } from '@/lib/types'

function AccountCard() {
  const { user, sync, lastSync, error } = useAuth()
  const nav = useNavigate()
  const [confirm, setConfirm] = useState(false)
  if (!cloudEnabled) return null
  if (!user)
    return (
      <Card className="mb-4 space-y-3">
        <div className="flex items-center gap-3">
          <CloudOff className="h-6 w-6 text-muted" aria-hidden />
          <div>
            <p className="font-bold">Hesapsız kullanım</p>
            <p className="text-help text-muted">Veriler yalnızca bu cihazda.</p>
          </div>
        </div>
        <Button small onClick={() => nav('/auth')}>
          Giriş yap / hesap oluştur
        </Button>
      </Card>
    )
  const label =
    sync === 'syncing'
      ? 'Eşitleniyor…'
      : sync === 'error'
        ? 'Eşitleme hatası'
        : sync === 'offline'
          ? 'Çevrimdışı'
          : lastSync
            ? `Eşitlendi · ${fmtDateTime(lastSync)}`
            : 'Hazır'
  return (
    <Card className="mb-4 space-y-3">
      <div className="flex items-center gap-3">
        <Cloud className="h-6 w-6 text-brand" aria-hidden />
        <div className="min-w-0">
          <p className="truncate font-bold">{user.email}</p>
          <p
            className={sync === 'error' ? 'text-help text-bad' : 'text-help text-muted'}
            role="status"
          >
            {label}
          </p>
        </div>
      </div>
      {sync === 'error' && error && <p className="text-help text-bad">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Button
          small
          variant="secondary"
          disabled={sync === 'syncing'}
          onClick={() => void syncNow()}
        >
          <RefreshCw className="h-4 w-4" /> Şimdi eşitle
        </Button>
        <Button small variant="secondary" onClick={() => setConfirm(true)}>
          Çıkış yap
        </Button>
      </div>
      <Confirm
        open={confirm}
        title="Çıkış yapılsın mı?"
        confirmLabel="Çıkış yap"
        text="Verilerin hesabında güvende kalır. Bu cihazdaki kopya silinir; tekrar giriş yapınca geri gelir."
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          const ok = await syncNow()
          if (
            !ok &&
            !window.confirm('Son değişiklikler buluta gönderilemedi. Yine de çıkış yapılsın mı?')
          )
            return
          await signOut(true)
          nav('/welcome', { replace: true })
        }}
      />
    </Card>
  )
}

export function ProfilePage() {
  const { profile, updateNickname, chargers, settings, tariffs } = useStore()
  const [name, setName] = useState(profile?.nickname ?? '')
  const [err, setErr] = useState('')
  const charger = chargers.find((c) => c.id === settings.defaultChargerId)
  const tariff = currentTariff(tariffs)
  const save = () => {
    const n = name.trim()
    if (n.length < 2 || n.length > 30) return setErr('Takma ad 2–30 karakter olmalı.')
    updateNickname(n)
    setErr('')
    toast.success('Kaydedildi')
  }
  const links = [
    {
      to: '/chargers',
      icon: PlugZap,
      label: 'Şarj cihazlarım',
      sub: charger ? `${charger.name} · ${charger.voltage} V / ${charger.amps} A` : 'Cihaz ekle',
    },
    {
      to: '/tariffs',
      icon: Wallet,
      label: 'Elektrik tarifesi',
      sub: tariff ? `${fmtNum(tariff.pricePerKwh, 2)} ${tariff.currency}/kWh` : 'Tanımlı değil',
    },
    { to: '/garage', icon: Car, label: 'Garajım', sub: 'Araçları yönet' },
    { to: '/profile/appearance', icon: Palette, label: 'Görünüm', sub: 'Tema' },
    {
      to: '/profile/notifications',
      icon: Bell,
      label: 'Bildirim ayarları',
      sub: settings.reminders ? 'Açık' : 'Kapalı',
    },
    { to: '/install', icon: Smartphone, label: 'Telefona kurulum rehberi', sub: 'Ana ekrana ekle' },
    { to: '/help', icon: CircleHelp, label: 'Yardım', sub: 'Sık sorulanlar' },
    { to: '/feedback', icon: MessageSquare, label: 'Geri bildirim', sub: 'Öneri ve hata' },
    { to: '/privacy', icon: Shield, label: 'Gizlilik ve hesap', sub: 'Veri dışa aktarma, silme' },
    { to: '/about', icon: Info, label: 'Hakkında', sub: 'Sürüm 1.0.0' },
  ]
  return (
    <>
      <PageHeader title="Profil" subtitle="Kişisel ayarların" />
      <AccountCard />
      <Card className="mb-4 space-y-3">
        <Field label="Takma ad" error={err}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </Field>
        <Button small variant="secondary" onClick={save}>
          Kaydet
        </Button>
      </Card>
      <ul className="space-y-2">
        {links.map(({ to, icon: I, label, sub }) => (
          <li key={to}>
            <Link
              to={to}
              className="flex min-h-[64px] items-center gap-4 rounded-card-sm bg-surface px-4 py-3"
            >
              <I className="h-6 w-6 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block truncate text-help text-muted">{sub}</span>
              </span>
              <ChevronRight className="h-5 w-5 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

export function Appearance() {
  const { settings, updateSettings } = useStore()
  return (
    <>
      <PageHeader title="Görünüm" back="/profile" />
      <Card className="space-y-3">
        <p className="font-semibold">Tema</p>
        <Segmented<ThemeMode>
          label="Tema"
          value={settings.theme}
          onChange={(theme) => updateSettings({ theme })}
          options={[
            { value: 'dark', label: 'Koyu' },
            { value: 'light', label: 'Açık' },
            { value: 'system', label: 'Sistem' },
          ]}
        />
      </Card>
    </>
  )
}

export function NotificationSettings() {
  const { settings, updateSettings } = useStore()
  const [perm, setPerm] = useState<string>(
    notifySupported() ? Notification.permission : 'unsupported',
  )
  const ask = async () => {
    const r = await requestPermission()
    setPerm(r)
    if (r === 'granted') toast.success('Bildirim izni verildi')
    else if (r === 'denied') toast.error('İzin reddedildi. Tarayıcı ayarlarından açabilirsin.')
  }
  return (
    <>
      <PageHeader title="Bildirim ayarları" back="/profile" />
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold">Hedef hatırlatması</p>
            <p className="text-help text-muted">Tahmini hedefe ulaşılınca uyar</p>
          </div>
          <Toggle
            label="Hedef hatırlatması"
            checked={settings.reminders}
            onChange={(reminders) => updateSettings({ reminders })}
          />
        </div>
        <Row
          label="Tarayıcı izni"
          value={
            perm === 'granted' ? (
              <Badge tone="ok">Verildi</Badge>
            ) : perm === 'denied' ? (
              <Badge tone="bad">Reddedildi</Badge>
            ) : perm === 'unsupported' ? (
              <Badge>Desteklenmiyor</Badge>
            ) : (
              <Badge>İstenmedi</Badge>
            )
          }
        />
        {perm === 'default' && (
          <Button small onClick={ask}>
            Bildirim izni iste
          </Button>
        )}
        <Field
          label="Varsayılan güvenlik zaman payı (dk)"
          hint="“Sabaha hazır olsun” hesabında kullanılır."
        >
          <Input
            defaultValue={settings.safetyMarginMin}
            inputMode="numeric"
            onBlur={(e) => {
              const n = Number(e.target.value)
              if (Number.isFinite(n) && n >= 0 && n <= 600)
                updateSettings({ safetyMarginMin: Math.round(n) })
              else e.target.value = String(settings.safetyMarginMin)
            }}
          />
        </Field>
      </Card>
      <div className="mt-4">
        <Notice>
          Bildirimler tarayıcı ve cihaz iznine bağlıdır; uygulama kapalıyken zamanında teslim
          edilmeyebilir. Tam zamanında teslim garantisi verilmez. Hedefe ulaşıldığında bildirim
          merkezinde de görürsün.
        </Notice>
      </div>
    </>
  )
}

const KINDS: { value: ChargerKind; label: string }[] = [
  { value: 'home-socket', label: 'Ev prizi' },
  { value: 'portable-evse', label: 'Taşınabilir EVSE' },
  { value: 'wallbox-1p', label: 'Wallbox (tek faz)' },
  { value: 'wallbox-3p', label: 'Wallbox (üç faz)' },
]
const cs = z.object({
  name: z.string().trim().min(1, 'Ad zorunlu.').max(40),
  voltage: zNum('Gerilim', { min: 100, max: 260 }),
  amps: zNum('Akım', { min: 1, max: 63 }),
  powerLimitKw: zOptNum('Güç sınırı', { gt: 0, max: 50 }),
})

export function Chargers() {
  const { chargers, settings, addCharger, updateSettings, deleteCharger } = useStore()
  const [kind, setKind] = useState<ChargerKind>('home-socket')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof cs>, unknown, z.output<typeof cs>>({
    resolver: zodResolver(cs),
    defaultValues: { name: '', voltage: '220', amps: '10', powerLimitKw: '' },
  })
  const submit = (d: z.output<typeof cs>) => {
    addCharger({
      name: d.name,
      kind,
      voltage: d.voltage,
      amps: d.amps,
      phases: kind === 'wallbox-3p' ? 3 : 1,
      powerLimitKw: d.powerLimitKw,
    })
    reset({ name: '', voltage: '220', amps: '10', powerLimitKw: '' })
    toast.success('Cihaz eklendi')
  }
  return (
    <>
      <PageHeader
        title="Şarj cihazlarım"
        back="/profile"
        subtitle="Kayıtlı ayarlar; fiziksel cihaz kontrol edilmez."
      />
      {chargers.length === 0 ? (
        <Empty
          title="Cihaz yok"
          text="Evdeki prizi veya wallbox’ını tanımla; her şarjda otomatik gelsin."
        />
      ) : (
        <ul className="mb-6 space-y-2">
          {chargers.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-card-sm bg-surface p-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{c.name}</p>
                <p className="num text-sm text-muted">
                  {KINDS.find((k) => k.value === c.kind)?.label} · {c.voltage} V / {c.amps} A
                </p>
                {settings.defaultChargerId === c.id ? (
                  <Badge tone="brand">Varsayılan</Badge>
                ) : (
                  <button
                    className="min-h-[48px] text-sm font-semibold text-brand"
                    onClick={() => updateSettings({ defaultChargerId: c.id })}
                  >
                    Varsayılan yap
                  </button>
                )}
              </div>
              <button
                aria-label={`${c.name} cihazını sil`}
                className="flex h-12 w-12 items-center justify-center rounded-full text-bad active:bg-raised"
                onClick={() => deleteCharger(c.id)}
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Card>
        <h2 className="mb-3 font-bold">Yeni şarj profili</h2>
        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          <Field label="Ad" error={errors.name?.message}>
            <Input {...register('name')} placeholder="Evdeki priz" />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-muted">Tür</p>
            <Segmented label="Tür" value={kind} onChange={setKind} options={KINDS} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Gerilim (V)" error={errors.voltage?.message}>
              <Input {...register('voltage')} inputMode="decimal" />
            </Field>
            <Field label="Akım (A)" error={errors.amps?.message}>
              <Input {...register('amps')} inputMode="decimal" />
            </Field>
          </div>
          <Field label="Güç sınırı (kW, isteğe bağlı)" error={errors.powerLimitKw?.message}>
            <Input {...register('powerLimitKw')} inputMode="decimal" />
          </Field>
          <Button type="submit">Ekle</Button>
        </form>
      </Card>
    </>
  )
}

const ts = z.object({ price: zNum('Fiyat', { gt: 0, max: 1000 }) })
export function Tariffs() {
  const { tariffs, addTariff, deleteTariff, settings } = useStore()
  const cur = currentTariff(tariffs)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof ts>, unknown, z.output<typeof ts>>({
    resolver: zodResolver(ts),
    defaultValues: { price: '' },
  })
  return (
    <>
      <PageHeader
        title="Elektrik tarifesi"
        back="/profile"
        subtitle={`Birim fiyat (${settings.currency}/kWh)`}
      />
      <Card className="mb-4">
        <form
          onSubmit={handleSubmit((d) => {
            addTariff(d.price, settings.currency)
            reset()
            toast.success('Tarife kaydedildi')
          })}
          className="space-y-4"
          noValidate
        >
          <Field
            label="Yeni birim fiyat"
            error={errors.price?.message}
            hint="Yeni fiyat bugünden itibaren geçerli olur; eski kayıtlar kendi fiyatını korur."
          >
            <Input {...register('price')} inputMode="decimal" placeholder="3,00" />
          </Field>
          <Button type="submit">Kaydet</Button>
        </form>
      </Card>
      {tariffs.length > 0 && (
        <ul className="space-y-2">
          {[...tariffs].reverse().map((t) => (
            <li
              key={t.id}
              className="flex items-center justify-between rounded-card-sm bg-surface p-4"
            >
              <div>
                <p className="num font-bold">
                  {fmtNum(t.pricePerKwh, 2)} {t.currency}/kWh
                </p>
                <p className="text-help text-muted">{fmtDate(t.validFrom)}</p>
              </div>
              <div className="flex items-center gap-2">
                {cur?.id === t.id && <Badge tone="brand">Geçerli</Badge>}
                <button
                  aria-label="Tarifeyi sil"
                  className="flex h-12 w-12 items-center justify-center rounded-full text-bad"
                  onClick={() => deleteTariff(t.id)}
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
