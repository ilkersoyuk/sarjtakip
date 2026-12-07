import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Card, Confirm, Field, Logo, Notice, PageHeader, Row } from '@/components/ui'
import { useStore } from '@/store/useStore'
import { download, fmtDate } from '@/lib/util'
import { sessionEnergy } from './History'
import { cloudEnabled } from '@/lib/cloud'
import { deleteCloudData, signOut, useAuth } from '@/store/useAuth'

interface BIPEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: string }>
}

export function Install() {
  const [evt, setEvt] = useState<BIPEvent | null>(null)
  const standalone = matchMedia('(display-mode: standalone)').matches
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault()
      setEvt(e as BIPEvent)
    }
    window.addEventListener('beforeinstallprompt', h)
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])
  return (
    <>
      <PageHeader title="Telefona kurulum" back="/profile" />
      {standalone && (
        <div className="mb-4">
          <Notice>ŞarjTakip zaten ana ekrandan çalışıyor.</Notice>
        </div>
      )}
      {evt && (
        <div className="mb-4">
          <Button
            onClick={async () => {
              await evt.prompt()
              setEvt(null)
            }}
          >
            <Download className="h-5 w-5" /> Uygulamayı yükle
          </Button>
        </div>
      )}
      <div className="space-y-4">
        <Card>
          <h2 className="mb-2 font-bold">iPhone (Safari)</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Safari’de siteyi aç.</li>
            <li>Paylaş düğmesine dokun.</li>
            <li>“Ana Ekrana Ekle”yi seç.</li>
            <li>Bildirim için uygulamayı ana ekrandan aç (iOS 16.4+).</li>
          </ol>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Android (Chrome)</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Chrome’da siteyi aç.</li>
            <li>Menü → “Uygulamayı yükle” veya “Ana ekrana ekle”.</li>
            <li>Yüklendikten sonra çevrimdışı da hesaplama yapabilirsin.</li>
          </ol>
        </Card>
      </div>
    </>
  )
}

const FAQ: [string, string][] = [
  [
    'Tahminler ne kadar doğru?',
    'Standart %90 verim, tek faz ve sabit güç varsayımıyla hesaplanır. Gerçek şarjları kaydettikçe (özellikle ölçülen kWh ile) tahmin aracına göre kişiselleşir. Garanti değildir.',
  ],
  [
    'Araçla bağlantı kuruluyor mu?',
    'Hayır. Araçtan canlı veri alınmaz ve şarj cihazı kontrol edilmez. Gerçek doluluğu sen girersin.',
  ],
  ['Takibi duraklatırsam şarj durur mu?', 'Hayır. Duraklatma yalnızca tahmini sayacı durdurur.'],
  [
    'Sayaç uygulama kapalıyken çalışır mı?',
    'Sayaç başlangıç zaman damgasından hesaplanır; uygulamayı yeniden açtığında doğru değeri gösterir.',
  ],
  [
    '16 A güvenli mi?',
    '16 A yalnızca bir hesaplama seçeneğidir. Prizin ve tesisatın sınırlarını üretici talimatı ve uzman elektrikçi belirler.',
  ],
  [
    'Verilerim nerede?',
    'Bu sürümde yalnızca bu cihazın tarayıcı depolamasında. Tarayıcı verisini silersen kayıtlar da silinir; düzenli dışa aktarmanı öneririz.',
  ],
]
export function Help() {
  return (
    <>
      <PageHeader title="Yardım" back="/profile" />
      <div className="space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="rounded-card-sm bg-surface p-4">
            <summary className="min-h-[48px] cursor-pointer py-3 font-semibold">{q}</summary>
            <p className="pb-2 text-sm text-muted">{a}</p>
          </details>
        ))}
      </div>
    </>
  )
}

const SUPPORT = import.meta.env.VITE_SUPPORT_EMAIL as string | undefined
export function Feedback() {
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const send = async () => {
    if (text.trim().length < 5) return setErr('Lütfen birkaç cümle yaz.')
    setErr('')
    if (SUPPORT) {
      window.location.href = `mailto:${SUPPORT}?subject=${encodeURIComponent('ŞarjTakip geri bildirimi')}&body=${encodeURIComponent(text)}`
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Metin panoya kopyalandı')
    } catch {
      toast.error('Kopyalanamadı')
    }
  }
  return (
    <>
      <PageHeader title="Geri bildirim" back="/profile" subtitle="Öneri veya hata bildir" />
      <div className="space-y-4">
        <Field label="Mesajın" error={err}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            maxLength={2000}
            className="w-full rounded-card-sm bg-raised p-4 text-base focus:outline focus:outline-brand"
          />
        </Field>
        <p className="text-help text-muted">Kişisel araç verilerin mesaja otomatik eklenmez.</p>
        <Button onClick={send}>{SUPPORT ? 'E-posta ile gönder' : 'Metni kopyala'}</Button>
        {!SUPPORT && <Notice>Destek e-postası henüz tanımlı değil; metni kopyalayıp ilet.</Notice>}
      </div>
    </>
  )
}

export function Privacy() {
  const state = useStore()
  const nav = useNavigate()
  const [del, setDel] = useState(false)
  const exportJson = () => {
    const { profile, vehicles, chargers, tariffs, sessions, settings } = state
    download(
      `sarjtakip-yedek-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(
        { app: 'ŞarjTakip', version: 1, profile, vehicles, chargers, tariffs, sessions, settings },
        null,
        2,
      ),
      'application/json',
    )
  }
  const exportCsv = () => {
    const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [
      [
        'baslangic',
        'bitis',
        'arac',
        'baslangic_yuzde',
        'bitis_yuzde',
        'akim_A',
        'gerilim_V',
        'enerji_kWh',
        'enerji_tipi',
        'birim_fiyat',
        'maliyet',
        'para_birimi',
      ],
    ]
    for (const s of state.sessions.filter(
      (x) => x.status === 'completed' || x.status === 'ended_early',
    )) {
      const v = state.vehicles.find((x) => x.id === s.vehicleId)
      const e = sessionEnergy(s)
      rows.push([
        s.startedAt,
        s.endedAt ?? '',
        v ? `${v.brand} ${v.model}` : '',
        String(s.startPct),
        String(s.endPct ?? ''),
        String(s.amps),
        String(s.voltage),
        e.kwh.toFixed(2),
        e.measured ? 'olculen' : 'tahmini',
        String(s.pricePerKwh),
        (e.kwh * s.pricePerKwh).toFixed(2),
        s.currency,
      ])
    }
    download(
      'sarjtakip-sarjlar.csv',
      '﻿' + rows.map((r) => r.map(q).join(',')).join('\n'),
      'text/csv;charset=utf-8',
    )
  }
  return (
    <>
      <PageHeader title="Gizlilik ve hesap" back="/profile" />
      <Card className="mb-4 space-y-2 text-sm text-muted">
        <h2 className="text-base font-bold text-fg">Verilerin</h2>
        <p>
          ŞarjTakip yalnızca ihtiyaç duyduğu veriyi saklar: takma ad, araç marka/model/kapasite,
          şarj cihazı ve tarife ayarları, şarj kayıtları. Plaka ve şasi numarası alınmaz.
        </p>
        <p>
          Bu sürümde tüm veriler yalnızca bu cihazdaki tarayıcı depolamasında tutulur; bir sunucuya
          gönderilmez, reklam veya izleme aracı kullanılmaz.
        </p>
      </Card>
      <div className="space-y-3">
        <Button variant="secondary" onClick={exportJson}>
          <Download className="h-5 w-5" /> Verilerimi indir (JSON)
        </Button>
        <Button variant="secondary" onClick={exportCsv}>
          <Download className="h-5 w-5" /> Şarj kayıtlarını indir (CSV)
        </Button>
        <Button variant="danger" onClick={() => setDel(true)}>
          <Trash2 className="h-5 w-5" /> Tüm verilerimi sil
        </Button>
      </div>
      <Confirm
        open={del}
        danger
        title="Tüm veriler silinsin mi?"
        confirmLabel="Hepsini sil"
        onClose={() => setDel(false)}
        text="Profil, araçlar, cihazlar, tarifeler ve tüm şarj kayıtları bu cihazdan kalıcı olarak silinir. Geri alınamaz. Önce yedek indirmeni öneririz."
        onConfirm={async () => {
          if (cloudEnabled && useAuth.getState().user) {
            try {
              await deleteCloudData()
              await signOut(false)
            } catch {
              toast.error('Bulut verisi silinemedi. Bağlantını kontrol edip tekrar dene.')
              return
            }
          }
          state.resetAll()
          localStorage.removeItem('sarjtakip-v1')
          const regs = await navigator.serviceWorker?.getRegistrations?.()
          await Promise.all((regs ?? []).map((r) => r.unregister()))
          nav('/welcome', { replace: true })
          toast.success('Tüm veriler silindi')
        }}
      />
    </>
  )
}

export function About() {
  return (
    <>
      <PageHeader title="Hakkında" back="/profile" />
      <Card className="space-y-4">
        <Logo size={28} />
        <Row label="Sürüm" value="1.0.0" />
        <Row label="Derleme" value={fmtDate(new Date())} />
        <p className="text-sm text-muted">
          ŞarjTakip, evde elektrikli araç şarj edenler için bir tahmin ve takip asistanıdır. Çalışan
          bir şarj kontrol sistemi, doğrulanmış araç kataloğu veya elektrik tesisatı onayı değildir.
          Tüm değerler tahmindir.
        </p>
      </Card>
    </>
  )
}
