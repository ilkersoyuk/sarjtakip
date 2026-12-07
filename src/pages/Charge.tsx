import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pause, Play, Square } from 'lucide-react'
import { toast } from 'sonner'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Notice,
  PageHeader,
  Ring,
  Row,
  Segmented,
  Select,
  Stat,
} from '@/components/ui'
import { activeSessionFor, currentTariff, useStore } from '@/store/useStore'
import {
  AMP_OPTIONS,
  CALIBRATION_TEXT,
  CalcError,
  calculate,
  calibration,
  compareCurrents,
  efficiencyRange,
  formatClock,
  formatDuration,
  sessionProgress,
  timeline,
  STD_EFFICIENCY,
  type CalcInput,
} from '@/lib/calc'
import { useNow, zNum, zOptNum } from '@/lib/hooks'
import { fmtMoney, fmtNum, fmtRelDay, fmtTime, fromLocalInput, toLocalInput } from '@/lib/util'
import type { Vehicle } from '@/lib/types'

const schema = z.object({
  vehicleId: z.string().min(1, 'Araç seç.'),
  startPct: zNum('Başlangıç', { min: 0, max: 100 }),
  targetPct: zNum('Hedef', { min: 1, max: 100 }),
  customAmps: z.string(),
  customVolt: z.string(),
  startAt: z.string().min(1, 'Başlangıç zamanı zorunlu.'),
  efficiencyPct: zNum('Verim', { min: 1, max: 100 }),
  price: zNum('Fiyat', { min: 0 }),
  measuredKw: zOptNum('Ölçülen güç', { gt: 0, max: 50 }),
})
type In = z.input<typeof schema>
type Out = z.output<typeof schema>

interface Result {
  input: CalcInput
  vehicle: Vehicle
  measuredKw?: number
  estimate: ReturnType<typeof calculate>
  calibrationLabel: string
}

export function ChargePage() {
  const { vehicles, chargers, settings, tariffs, sessions, startSession } = useStore()
  const nav = useNavigate()
  const usable = vehicles.filter((v) => !v.archived)
  const vehicle0 = usable.find((v) => v.id === settings.activeVehicleId) ?? usable[0]
  const charger0 = chargers.find((c) => c.id === settings.defaultChargerId)
  const tariff = currentTariff(tariffs)

  const [amps, setAmps] = useState<number | 'custom'>(
    charger0 && (AMP_OPTIONS as readonly number[]).includes(charger0.amps)
      ? charger0.amps
      : charger0
        ? 'custom'
        : 10,
  )
  const [volt, setVolt] = useState<220 | 230 | 'custom'>(
    charger0?.voltage === 230 ? 230 : charger0 && charger0.voltage !== 220 ? 'custom' : 220,
  )
  const [chargerId, setChargerId] = useState(charger0?.id ?? '')
  const [result, setResult] = useState<Result | null>(null)
  const [formError, setFormError] = useState('')

  const cal = vehicle0 ? calibration(sessions, vehicle0.id) : null
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(schema),
    defaultValues: {
      vehicleId: vehicle0?.id ?? '',
      startPct: '',
      targetPct: String(vehicle0?.defaultTarget ?? 80),
      customAmps: charger0 ? String(charger0.amps) : '',
      customVolt: charger0 ? String(charger0.voltage) : '',
      startAt: toLocalInput(new Date()),
      efficiencyPct: fmtNum((cal?.efficiency ?? STD_EFFICIENCY) * 100, 0),
      price: tariff ? String(tariff.pricePerKwh).replace('.', ',') : '',
      measuredKw: '',
    },
  })
  const vehicleId = watch('vehicleId')
  const vehicle = usable.find((v) => v.id === vehicleId) ?? vehicle0
  const active = activeSessionFor(sessions, vehicle?.id)

  // Araç değişince hedef ve verim varsayılanlarını güncelle.
  useEffect(() => {
    if (!vehicle) return
    const c = calibration(sessions, vehicle.id)
    setValue('efficiencyPct', fmtNum(c.efficiency * 100, 0))
    if (vehicle.defaultTarget) setValue('targetPct', String(vehicle.defaultTarget))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle?.id])

  if (!vehicle) {
    return (
      <>
        <PageHeader title="Yeni şarj" />
        <Empty
          title="Önce bir araç ekle"
          text="Şarj hesaplamak için kayıtlı bir araç gerekir."
          action={
            <Link to="/garage/new">
              <Button small>Araç ekle</Button>
            </Link>
          }
        />
      </>
    )
  }
  if (active) return <Navigate to={`/charge/active/${active.id}`} replace />

  const pickCharger = (id: string) => {
    setChargerId(id)
    const c = chargers.find((x) => x.id === id)
    if (!c) return
    setAmps((AMP_OPTIONS as readonly number[]).includes(c.amps) ? c.amps : 'custom')
    setValue('customAmps', String(c.amps))
    setVolt(c.voltage === 220 ? 220 : c.voltage === 230 ? 230 : 'custom')
    setValue('customVolt', String(c.voltage))
  }

  const onSubmit = (d: Out) => {
    setFormError('')
    const a = amps === 'custom' ? Number(d.customAmps.replace(',', '.')) : amps
    const v = volt === 'custom' ? Number(d.customVolt.replace(',', '.')) : volt
    if (!Number.isFinite(a) || a < 1 || a > 63)
      return setFormError('Akım 1–63 A aralığında geçerli bir sayı olmalı.')
    if (!Number.isFinite(v) || v < 100 || v > 260)
      return setFormError('Gerilim 100–260 V aralığında olmalı.')
    const chosen = usable.find((x) => x.id === d.vehicleId)!
    const input: CalcInput = {
      capacityKwh: chosen.netKwh,
      startPct: d.startPct,
      targetPct: d.targetPct,
      voltage: v,
      amps: a,
      efficiency: d.efficiencyPct / 100,
      pricePerKwh: d.price,
      startAt: fromLocalInput(d.startAt),
      acLimitKw: chosen.acLimitKw,
      measuredKw: d.measuredKw,
    }
    try {
      setResult({
        input,
        vehicle: chosen,
        measuredKw: d.measuredKw,
        estimate: calculate(input),
        calibrationLabel: CALIBRATION_TEXT[calibration(sessions, chosen.id).label],
      })
      window.scrollTo(0, 0)
    } catch (e) {
      setFormError(e instanceof CalcError ? e.message : 'Hesaplama yapılamadı.')
    }
  }

  if (result) {
    return (
      <Summary
        result={result}
        onBack={() => setResult(null)}
        onStart={() => {
          try {
            const s = startSession({
              vehicleId: result.vehicle.id,
              startPct: result.input.startPct,
              targetPct: result.input.targetPct,
              voltage: result.input.voltage,
              amps: result.input.amps,
              efficiency: result.input.efficiency,
              pricePerKwh: result.input.pricePerKwh,
              startAt: result.input.startAt,
              measuredKw: result.measuredKw,
            })
            toast.success('Takip başladı')
            nav(`/charge/active/${s.id}`, { replace: true })
          } catch (e) {
            toast.error((e as Error).message)
          }
        }}
      />
    )
  }

  return (
    <>
      <PageHeader title="Yeni şarj" subtitle="Kayıtlı araç ve cihaz seçili" />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Field label="Araç" error={errors.vehicleId?.message}>
          <Select {...register('vehicleId')}>
            {usable.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nickname || `${v.brand} ${v.model}`}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Başlangıç (%)" error={errors.startPct?.message}>
            <Input {...register('startPct')} inputMode="decimal" placeholder="19" />
          </Field>
          <Field label="Hedef (%)" error={errors.targetPct?.message}>
            <Input {...register('targetPct')} inputMode="decimal" />
          </Field>
        </div>
        {chargers.length > 0 && (
          <Field label="Şarj cihazı">
            <Select value={chargerId} onChange={(e) => pickCharger(e.target.value)}>
              <option value="">Elle gir</option>
              {chargers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.voltage} V / {c.amps} A
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div>
          <p className="mb-1.5 text-sm font-semibold text-muted">Akım</p>
          <Segmented
            label="Akım"
            value={amps}
            onChange={setAmps}
            options={[
              ...AMP_OPTIONS.map((a) => ({ value: a as number | 'custom', label: `${a} A` })),
              { value: 'custom', label: 'Özel' },
            ]}
          />
          {amps === 'custom' && (
            <div className="mt-3">
              <Input
                {...register('customAmps')}
                inputMode="decimal"
                placeholder="Amper"
                aria-label="Özel akım (A)"
              />
            </div>
          )}
          {amps === 16 && (
            <p className="mt-2 text-help text-warn">
              16 A bir hesaplama girdisidir; ev prizinde uzun süre çekmenin güvenli olduğu anlamına
              gelmez.
            </p>
          )}
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-muted">Gerilim</p>
          <Segmented
            label="Gerilim"
            value={volt}
            onChange={setVolt}
            options={[
              { value: 220 as 220 | 230 | 'custom', label: '220 V' },
              { value: 230, label: '230 V' },
              { value: 'custom', label: 'Özel' },
            ]}
          />
          {volt === 'custom' && (
            <div className="mt-3">
              <Input
                {...register('customVolt')}
                inputMode="decimal"
                placeholder="Volt"
                aria-label="Özel gerilim (V)"
              />
            </div>
          )}
        </div>
        <Field label="Başlangıç tarihi ve saati" error={errors.startAt?.message}>
          <Input type="datetime-local" {...register('startAt')} />
        </Field>
        <details className="rounded-card-sm bg-surface p-4">
          <summary className="min-h-[48px] cursor-pointer py-3 font-semibold">
            Gelişmiş ayarlar
          </summary>
          <div className="space-y-4 pt-2">
            <Field
              label="Verim (%)"
              error={errors.efficiencyPct?.message}
              hint={cal ? CALIBRATION_TEXT[cal.label] : undefined}
            >
              <Input {...register('efficiencyPct')} inputMode="decimal" />
            </Field>
            <Field
              label={`Fiyat (${settings.currency}/kWh)`}
              error={errors.price?.message}
              hint={
                tariff
                  ? undefined
                  : 'Tarife tanımlı değil; Profil → Elektrik tarifesi’nden ekleyebilirsin.'
              }
            >
              <Input {...register('price')} inputMode="decimal" placeholder="3,00" />
            </Field>
            <Field
              label="Ölçülen güç (kW, isteğe bağlı)"
              error={errors.measuredKw?.message}
              hint="Doğrulanmış gerçek kW varsa V × A yerine kullanılır."
            >
              <Input {...register('measuredKw')} inputMode="decimal" />
            </Field>
          </div>
        </details>
        {formError && (
          <p role="alert" className="text-sm text-bad">
            {formError}
          </p>
        )}
        <Button type="submit">Şarj süresini hesapla</Button>
      </form>
    </>
  )
}

function Summary({
  result,
  onBack,
  onStart,
}: {
  result: Result
  onBack: () => void
  onStart: () => void
}) {
  const { input, estimate: e, vehicle } = result
  const currency = useStore((s) => s.settings.currency)
  const range = useMemo(() => efficiencyRange(input), [input])
  const compare = useMemo(() => compareCurrents(input), [input])
  const line = useMemo(
    () =>
      timeline(input, Math.max(30, Math.ceil(e.durationMin / 8 / 30) * 30)).map((p) => ({
        t: fmtTime(p.at),
        pct: Math.round(p.pct * 10) / 10,
      })),
    [input, e.durationMin],
  )
  const limited =
    input.acLimitKw !== undefined &&
    input.measuredKw === undefined &&
    (input.voltage * input.amps) / 1000 > input.acLimitKw
  return (
    <>
      <PageHeader
        title="Şarj özeti"
        back={false}
        subtitle={`${vehicle.nickname || `${vehicle.brand} ${vehicle.model}`} · %${fmtNum(input.startPct, 0)} → %${fmtNum(input.targetPct, 0)}`}
      />
      <Card className="space-y-5">
        <Stat
          big
          label="Tahmini bitiş"
          value={fmtRelDay(e.endAt)}
          sub={`Toplam süre ${formatDuration(e.durationMin)}`}
        />
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Batarya enerjisi" value={`${fmtNum(e.batteryKwh, 2)} kWh`} />
          <Stat label="Şebeke enerjisi" value={`${fmtNum(e.gridKwh, 2)} kWh`} />
        </div>
        <Row strong label="Tahmini maliyet" value={fmtMoney(e.cost, currency)} />
        <Row
          label="Şarj gücü"
          value={`${fmtNum(e.gridKw, 2)} kW · ${input.voltage} V / ${input.amps} A`}
        />
        <Row
          label="Verim senaryosu (%80–95)"
          value={`${fmtTime(range.early)} – ${fmtTime(range.late)}`}
        />
        <Row label="Tahmin türü" value={result.calibrationLabel} />
      </Card>
      <div className="mt-4 space-y-3">
        {limited && (
          <Notice>
            Araç AC sınırı ({fmtNum(input.acLimitKw!, 1)} kW) nedeniyle güç sınırlandı.
          </Notice>
        )}
        {input.amps >= 16 && (
          <Notice tone="warn">
            <b>Güvenlik:</b> 16 A seçeneği, sıradan ev prizinde uzun süre 16 A çekmenin güvenli
            olduğu anlamına gelmez. Üretici talimatı, uygun EVSE ve uzman elektrikçi tarafından
            doğrulanmış tesisat sınırları esas alınır.
          </Notice>
        )}
        <Notice>
          Bu değerler tahmindir; araçtan canlı veri alınmaz. Düşük güç, sıcaklık, yardımcı
          tüketiciler ve yüksek doluluk sonucu değiştirebilir. Bu bir garanti ya da istatistiksel
          güven aralığı değildir.
        </Notice>
      </div>
      <Card className="mt-4">
        <h2 className="mb-3 font-bold">Akım karşılaştırması</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="pb-2 font-semibold">Akım</th>
              <th className="pb-2 font-semibold">Güç</th>
              <th className="pb-2 font-semibold">Süre</th>
            </tr>
          </thead>
          <tbody>
            {compare.map((c) => (
              <tr key={c.amps} className={c.amps === input.amps ? 'font-bold text-brand' : ''}>
                <td className="num py-1.5">{c.amps} A</td>
                <td className="num">{fmtNum(c.kw, 2)} kW</td>
                <td className="num">{formatDuration(c.durationMin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-help text-muted">
          Teorik: %{fmtNum(input.efficiency * 100, 0)} verim, PF=1, sabit güç varsayımı.
        </p>
      </Card>
      <Card className="mt-4">
        <h2 className="mb-2 font-bold">Zaman çizelgesi (tahmini doluluk)</h2>
        <div className="h-48" role="img" aria-label="Zamana göre tahmini doluluk grafiği">
          <ResponsiveContainer>
            <AreaChart data={line} margin={{ left: -20, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(var(--brand))" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="rgb(var(--brand))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="t"
                tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(v) => [`%${v}`, 'Doluluk']}
                contentStyle={{
                  background: 'rgb(var(--raised))',
                  border: 0,
                  borderRadius: 12,
                  color: 'rgb(var(--fg))',
                }}
              />
              <Area
                type="monotone"
                dataKey="pct"
                stroke="rgb(var(--brand))"
                strokeWidth={2}
                fill="url(#g)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <p className="mt-4 text-help text-muted">
        Hesaplama geçmişe otomatik kaydedilmez. Takibi başlattığında kayıt oluşur.
      </p>
      <div className="mt-4 space-y-3">
        <Button onClick={onStart}>Şarj takibini başlat</Button>
        <Button variant="secondary" onClick={onBack}>
          Değerleri düzenle
        </Button>
      </div>
    </>
  )
}

export function ActivePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const { sessions, vehicles, togglePause, changeAmps, changeTarget, correctPct, finishSession } =
    useStore()
  const s = sessions.find((x) => x.id === id)
  const now = useNow(1000)
  const [modal, setModal] = useState<null | 'finish' | 'correct' | 'target'>(null)
  const [pctIn, setPctIn] = useState('')
  const [kwhIn, setKwhIn] = useState('')
  const [err, setErr] = useState('')

  if (!s) return <Navigate to="/charge" replace />
  if (s.status === 'completed' || s.status === 'ended_early')
    return <Navigate to={`/history/${s.id}`} replace />
  const vehicle = vehicles.find((v) => v.id === s.vehicleId)
  const p = sessionProgress(s, now)
  const open = s.segments[s.segments.length - 1]
  const curAmps = open.amps
  const state = p.paused
    ? 'Duraklatıldı'
    : p.done
      ? 'Hedef saati geçti · doğrulama bekliyor'
      : p.overdue
        ? 'Planlanan saat geçti'
        : 'Takip aktif · tahmini değerler'
  const tone = p.paused ? 'warn' : p.done ? 'ok' : 'brand'

  const parse = (v: string) => Number(v.trim().replace(',', '.'))
  const submitPct = (kind: 'correct' | 'target') => {
    const n = parse(pctIn)
    if (pctIn.trim() === '' || !Number.isFinite(n) || n < 0 || n > 100)
      return setErr('0–100 arasında geçerli bir yüzde gir.')
    if (kind === 'target' && n <= p.pct)
      return setErr('Hedef, mevcut tahmini doluluktan büyük olmalı.')
    if (kind === 'correct') correctPct(s.id, n)
    else changeTarget(s.id, n)
    setModal(null)
    setErr('')
    toast.success(kind === 'correct' ? 'Gerçek doluluk kaydedildi' : 'Hedef güncellendi')
  }
  const submitFinish = () => {
    const n = parse(pctIn)
    if (pctIn.trim() === '' || !Number.isFinite(n) || n < 0 || n > 100)
      return setErr('Bitiş yüzdesi 0–100 arasında olmalı.')
    let kwh: number | undefined
    if (kwhIn.trim() !== '') {
      kwh = parse(kwhIn)
      if (!Number.isFinite(kwh) || kwh <= 0) return setErr('Ölçülen enerji 0’dan büyük olmalı.')
    }
    finishSession(s.id, { endPct: n, measuredGridKwh: kwh, early: !p.done })
    toast.success('Şarj kaydedildi')
    nav(`/history/${s.id}`, { replace: true })
  }
  const openModal = (m: 'finish' | 'correct' | 'target') => {
    setErr('')
    setKwhIn('')
    setPctIn(m === 'target' ? String(s.targetPct) : fmtNum(p.pct, 0))
    setModal(m)
  }

  return (
    <>
      <PageHeader
        title="Aktif şarj"
        subtitle={vehicle ? vehicle.nickname || `${vehicle.brand} ${vehicle.model}` : undefined}
        back="/"
      />
      <Card className="space-y-5">
        <Badge tone={tone}>{state}</Badge>
        <Ring pct={p.pct} target={s.targetPct}>
          <span className="num text-[44px] font-extrabold leading-none">%{fmtNum(p.pct, 0)}</span>
          <span className="mt-1 text-help text-muted">hedef %{fmtNum(s.targetPct, 0)}</span>
        </Ring>
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Kalan süre" value={p.paused ? '—' : formatClock(p.remainingSec)} />
          <Stat label="Tahmini bitiş" value={p.paused ? '—' : fmtRelDay(p.expectedEndAt, now)} />
        </div>
        <Row
          label="Akım / gerilim"
          value={p.paused ? `Duraklatıldı (${curAmps} A)` : `${curAmps} A / ${s.voltage} V`}
        />
      </Card>
      <Card className="mt-4 space-y-3">
        <h2 className="font-bold">Gerçek dolulukla düzelt</h2>
        <p className="text-sm text-muted">
          Araçta okuduğun yüzdeyi girersen tahmin buna göre yenilenir.
        </p>
        <Button variant="secondary" small onClick={() => openModal('correct')}>
          Gerçek doluluğu güncelle
        </Button>
      </Card>
      <Card className="mt-4 space-y-3">
        <h2 className="font-bold">Akımı değiştir</h2>
        <Segmented
          label="Akım"
          value={curAmps}
          onChange={(a) => changeAmps(s.id, a)}
          options={[
            ...AMP_OPTIONS.map((a) => ({ value: a as number, label: `${a} A` })),
            ...(!(AMP_OPTIONS as readonly number[]).includes(curAmps)
              ? [{ value: curAmps, label: `${curAmps} A` }]
              : []),
          ]}
        />
        <Button variant="secondary" small onClick={() => openModal('target')}>
          Hedefi değiştir (%{fmtNum(s.targetPct, 0)})
        </Button>
      </Card>
      <div className="mt-4 space-y-3">
        <Notice>
          Takibi duraklatmak gerçek şarjı durdurmaz; yalnızca tahmini sayacı durdurur.
        </Notice>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => togglePause(s.id)}>
            {p.paused ? (
              <>
                <Play className="h-5 w-5" /> Devam
              </>
            ) : (
              <>
                <Pause className="h-5 w-5" /> Duraklat
              </>
            )}
          </Button>
          <Button variant={p.done ? 'primary' : 'danger'} onClick={() => openModal('finish')}>
            <Square className="h-5 w-5" /> {p.done ? 'Doğrula ve bitir' : 'Erken bitir'}
          </Button>
        </div>
      </div>

      <Modal
        open={modal === 'correct' || modal === 'target'}
        onClose={() => setModal(null)}
        title={modal === 'target' ? 'Hedefi değiştir' : 'Gerçek doluluk'}
      >
        <Field
          label={modal === 'target' ? 'Yeni hedef (%)' : 'Araçta okuduğun yüzde (%)'}
          error={err}
        >
          <Input
            value={pctIn}
            onChange={(e) => setPctIn(e.target.value)}
            inputMode="decimal"
            autoFocus
          />
        </Field>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setModal(null)}>
            Vazgeç
          </Button>
          <Button onClick={() => submitPct(modal === 'target' ? 'target' : 'correct')}>
            Kaydet
          </Button>
        </div>
      </Modal>
      <Modal
        open={modal === 'finish'}
        onClose={() => setModal(null)}
        title={p.done ? 'Şarjı doğrula' : 'Şarjı erken bitir'}
      >
        <p className="text-sm text-muted">Gerçek sonucu girersen sonraki tahminler kişiselleşir.</p>
        <Field label="Araçta görünen bitiş yüzdesi (%)" error={err}>
          <Input
            value={pctIn}
            onChange={(e) => setPctIn(e.target.value)}
            inputMode="decimal"
            autoFocus
          />
        </Field>
        <Field
          label="Ölçülen şebeke enerjisi (kWh, isteğe bağlı)"
          hint="Akıllı priz veya sayaçtan okunan değer."
        >
          <Input value={kwhIn} onChange={(e) => setKwhIn(e.target.value)} inputMode="decimal" />
        </Field>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setModal(null)}>
            Vazgeç
          </Button>
          <Button onClick={submitFinish}>Bitir</Button>
        </div>
      </Modal>
    </>
  )
}
