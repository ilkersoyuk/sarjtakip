import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  Empty,
  Field,
  Input,
  Notice,
  PageHeader,
  Row,
  Select,
  Stat,
} from '@/components/ui'
import { useStore } from '@/store/useStore'
import {
  CalcError,
  calibration,
  formatDuration,
  latestStart,
  STD_EFFICIENCY,
  type CalcInput,
} from '@/lib/calc'
import { fmtMoney, fmtRelDay, fromLocalInput, toLocalInput } from '@/lib/util'
import { currentTariff } from '@/store/useStore'
import { addDays, setHours, setMinutes } from 'date-fns'

const num = (s: string) => Number(s.trim().replace(',', '.'))

export default function Plan() {
  const { vehicles, chargers, settings, sessions, tariffs } = useStore()
  const usable = vehicles.filter((v) => !v.archived)
  const charger = chargers.find((c) => c.id === settings.defaultChargerId)
  const [vid, setVid] = useState(settings.activeVehicleId ?? usable[0]?.id ?? '')
  const [cur, setCur] = useState('')
  const [tgt, setTgt] = useState('80')
  const [dep, setDep] = useState(toLocalInput(setMinutes(setHours(addDays(new Date(), 1), 7), 30)))
  const [amps, setAmps] = useState(String(charger?.amps ?? 10))
  const [volt, setVolt] = useState(String(charger?.voltage ?? 220))
  const [margin, setMargin] = useState(String(settings.safetyMarginMin))
  const [out, setOut] = useState<null | { plan: ReturnType<typeof latestStart>; cost: number }>(
    null,
  )
  const [err, setErr] = useState('')

  if (usable.length === 0)
    return (
      <>
        <PageHeader title="Sabaha hazır olsun" back="/" />
        <Empty
          title="Araç yok"
          text="Planlama için önce araç ekle."
          action={
            <Link to="/garage/new">
              <Button small>Araç ekle</Button>
            </Link>
          }
        />
      </>
    )

  const go = () => {
    setErr('')
    setOut(null)
    const v = usable.find((x) => x.id === vid)
    if (!v) return setErr('Araç seç.')
    const s = num(cur),
      t = num(tgt),
      a = num(amps),
      vv = num(volt),
      m = num(margin)
    if (cur.trim() === '' || !Number.isFinite(s) || s < 0 || s > 100)
      return setErr('Mevcut doluluk 0–100 olmalı.')
    if (!Number.isFinite(t) || t < 1 || t > 100 || t <= s)
      return setErr('Hedef, mevcut doluluktan büyük ve en fazla 100 olmalı.')
    if (!Number.isFinite(a) || a < 1 || a > 63) return setErr('Akım 1–63 A olmalı.')
    if (!Number.isFinite(vv) || vv < 100 || vv > 260) return setErr('Gerilim 100–260 V olmalı.')
    if (!Number.isFinite(m) || m < 0 || m > 600) return setErr('Güvenlik payı 0–600 dk olmalı.')
    const departure = fromLocalInput(dep)
    if (Number.isNaN(departure.getTime())) return setErr('Hareket zamanı geçersiz.')
    const eff = calibration(sessions, v.id).efficiency || STD_EFFICIENCY
    const price = currentTariff(tariffs)?.pricePerKwh ?? 0
    const input: CalcInput = {
      capacityKwh: v.netKwh,
      startPct: s,
      targetPct: t,
      voltage: vv,
      amps: a,
      efficiency: eff,
      pricePerKwh: price,
      startAt: new Date(),
      acLimitKw: v.acLimitKw,
    }
    try {
      const plan = latestStart(input, departure, m)
      const gridKwh = (v.netKwh * (t - s)) / 100 / eff
      setOut({ plan, cost: gridKwh * price })
    } catch (e) {
      setErr(e instanceof CalcError ? e.message : 'Hesaplanamadı.')
    }
  }

  return (
    <>
      <PageHeader
        title="Sabaha hazır olsun"
        back="/"
        subtitle="En geç ne zaman şarja başlamalısın?"
      />
      <div className="space-y-4">
        <Field label="Araç">
          <Select value={vid} onChange={(e) => setVid(e.target.value)}>
            {usable.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nickname || `${v.brand} ${v.model}`}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mevcut doluluk (%)">
            <Input
              value={cur}
              onChange={(e) => setCur(e.target.value)}
              inputMode="decimal"
              placeholder="40"
            />
          </Field>
          <Field label="Hedef (%)">
            <Input value={tgt} onChange={(e) => setTgt(e.target.value)} inputMode="decimal" />
          </Field>
          <Field label="Akım (A)">
            <Input value={amps} onChange={(e) => setAmps(e.target.value)} inputMode="decimal" />
          </Field>
          <Field label="Gerilim (V)">
            <Input value={volt} onChange={(e) => setVolt(e.target.value)} inputMode="decimal" />
          </Field>
        </div>
        <Field label="Hareket zamanı">
          <Input type="datetime-local" value={dep} onChange={(e) => setDep(e.target.value)} />
        </Field>
        <Field label="Güvenlik zaman payı (dk)">
          <Input value={margin} onChange={(e) => setMargin(e.target.value)} inputMode="numeric" />
        </Field>
        {err && (
          <p role="alert" className="text-sm text-bad">
            {err}
          </p>
        )}
        <Button onClick={go}>Planla</Button>
      </div>
      {out && (
        <div className="mt-6 space-y-3">
          <Card className="space-y-4">
            {out.plan.feasible ? (
              <Stat big label="En geç başlangıç" value={fmtRelDay(out.plan.latestStart)} />
            ) : (
              <Notice tone="warn">
                Mevcut koşullarda hedefe yetişilmeyebilir. Şimdi başlasan bile hedefe yaklaşık{' '}
                {formatDuration(out.plan.shortfallMin)} geç ulaşılır. Daha yüksek akım veya daha
                düşük hedef dene.
              </Notice>
            )}
            <Row label="Şarj süresi" value={formatDuration(out.plan.durationMin)} />
            <Row
              label="Tahmini maliyet"
              value={out.cost > 0 ? fmtMoney(out.cost, settings.currency) : 'Tarife yok'}
            />
          </Card>
          <Notice>
            Bu işlev aracı otomatik başlatmaz; yalnızca planlama önerisidir. Şarjı sen başlatırsın.
          </Notice>
        </div>
      )}
    </>
  )
}
