import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { endOfWeek, startOfMonth, startOfWeek, subMonths, subWeeks } from 'date-fns'
import { Button, Card, Empty, Notice, PageHeader, Segmented, Select, Stat } from '@/components/ui'
import { useStore } from '@/store/useStore'
import { fmtMoney, fmtNum } from '@/lib/util'
import { finished, sessionEnergy } from './History'

type Period = 'month' | 'all'

export default function Analytics() {
  const { sessions, vehicles, settings } = useStore()
  const [period, setPeriod] = useState<Period>('month')
  const [vf, setVf] = useState('')
  const now = new Date()

  const all = sessions.filter(finished).filter((s) => !vf || s.vehicleId === vf)
  const thisMonth = startOfMonth(now)
  const prevMonth = subMonths(thisMonth, 1)
  const inPeriod = period === 'month' ? all.filter((s) => new Date(s.startedAt) >= thisMonth) : all

  const agg = (list: typeof all) => {
    let kwh = 0,
      cost = 0,
      minutes = 0,
      measured = 0,
      loss = 0,
      lossN = 0
    for (const s of list) {
      const e = sessionEnergy(s)
      kwh += e.kwh
      cost += e.kwh * s.pricePerKwh
      if (s.endedAt) minutes += (+new Date(s.endedAt) - +new Date(s.startedAt)) / 60000
      if (e.measured) {
        measured++
        if (s.endPct !== undefined) {
          loss += e.kwh - (s.capacityKwh * (s.endPct - s.startPct)) / 100
          lossN++
        }
      }
    }
    return { kwh, cost, minutes, measured, loss, lossN, n: list.length }
  }
  const a = agg(inPeriod)
  const monthNow = agg(all.filter((s) => new Date(s.startedAt) >= thisMonth))
  const monthPrev = agg(
    all.filter((s) => {
      const d = new Date(s.startedAt)
      return d >= prevMonth && d < thisMonth
    }),
  )

  const weeks = useMemo(() => {
    return [3, 2, 1, 0].map((i) => {
      const from = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 })
      const to = endOfWeek(from, { weekStartsOn: 1 })
      const kwh = all
        .filter((s) => {
          const d = new Date(s.startedAt)
          return d >= from && d <= to
        })
        .reduce((t, s) => t + sessionEnergy(s).kwh, 0)
      return { label: i === 0 ? 'Bu hf.' : `${i} hf. önce`, kwh: Math.round(kwh * 10) / 10 }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, vf])

  const veh = vehicles.find((v) => v.id === (vf || settings.activeVehicleId))
  const avgPrice = a.kwh > 0 ? a.cost / a.kwh : 0
  const avgEff = (() => {
    const l = inPeriod.filter((s) => s.endPct !== undefined)
    return l.length ? l.reduce((t, s) => t + s.efficiency, 0) / l.length : 0.9
  })()
  const per100 =
    veh?.consumptionKwh100 && avgPrice ? (veh.consumptionKwh100 / avgEff) * avgPrice : null
  const diff = monthPrev.cost > 0 ? ((monthNow.cost - monthPrev.cost) / monthPrev.cost) * 100 : null

  return (
    <>
      <PageHeader title="Enerji analizi" subtitle="Ölçülen ve tahmini değerler ayrı etiketlenir" />
      <div className="mb-4 space-y-3">
        <Segmented<Period>
          label="Dönem"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'month', label: 'Bu ay' },
            { value: 'all', label: 'Tümü' },
          ]}
        />
        {vehicles.length > 1 && (
          <Select value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Araç filtresi">
            <option value="">Tüm araçlar</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.brand} {v.model}
              </option>
            ))}
          </Select>
        )}
      </div>
      {a.n === 0 ? (
        <Empty
          title="Henüz veri yok"
          text={
            period === 'month'
              ? 'Bu ay tamamlanan şarj yok.'
              : 'Tamamlanan şarjların istatistikleri burada görünür.'
          }
          action={
            <Link to="/charge">
              <Button small>Yeni şarj</Button>
            </Link>
          }
        />
      ) : (
        <>
          <Card className="grid grid-cols-2 gap-5">
            <Stat label="Toplam tüketim" value={`${fmtNum(a.kwh, 1)} kWh`} />
            <Stat label="Toplam maliyet" value={fmtMoney(a.cost, settings.currency)} />
            <Stat label="Şarj sayısı" value={a.n} sub={`${fmtNum(a.minutes / 60, 0)} saat`} />
            <Stat
              label="Ort. şarj"
              value={`${fmtNum(a.kwh / a.n, 1)} kWh`}
              sub={`${fmtNum(avgPrice, 2)} ${settings.currency}/kWh`}
            />
          </Card>
          <Card className="mt-4">
            <h2 className="mb-2 font-bold">Haftalık tüketim (kWh)</h2>
            <div className="h-44" role="img" aria-label="Son dört hafta tüketim grafiği">
              <ResponsiveContainer>
                <BarChart data={weeks} margin={{ left: -24, right: 4 }}>
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'rgb(var(--muted))', fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={false}
                    formatter={(v) => [`${v} kWh`, 'Tüketim']}
                    contentStyle={{
                      background: 'rgb(var(--raised))',
                      border: 0,
                      borderRadius: 12,
                      color: 'rgb(var(--fg))',
                    }}
                  />
                  <Bar dataKey="kwh" fill="rgb(var(--brand))" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="mt-4 space-y-4">
            <Stat
              label="Aylık fark (maliyet)"
              value={diff === null ? '—' : `${diff > 0 ? '+' : ''}${fmtNum(diff, 0)}%`}
              sub={diff === null ? 'Önceki ay verisi yok' : 'Önceki aya göre'}
            />
            <Stat
              label="Kayıplar (ölçülen şarjlar)"
              value={a.lossN ? `${fmtNum(a.loss, 1)} kWh` : '—'}
              sub={a.lossN ? `${a.lossN} ölçülü kayıttan` : 'Ölçülen enerji girilen şarj yok'}
            />
            <Stat
              label="100 km maliyeti"
              value={per100 !== null ? fmtMoney(per100, settings.currency) : '—'}
              sub={per100 === null ? 'Araç detayında tüketim (kWh/100 km) gir' : 'Tahmini'}
            />
          </Card>
          <div className="mt-4">
            <Notice>
              {a.measured} kayıt ölçülen, {a.n - a.measured} kayıt tahmini enerjiye dayanır. CSV
              dışa aktarım Profil → Gizlilik ve hesap bölümünde.
            </Notice>
          </div>
        </>
      )}
      <div className="mt-4">
        <Link to="/history">
          <Button variant="secondary">Geçmişi görüntüle</Button>
        </Link>
      </div>
    </>
  )
}
