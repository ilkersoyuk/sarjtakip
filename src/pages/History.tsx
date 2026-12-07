import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  Confirm,
  Empty,
  Notice,
  PageHeader,
  Row,
  Select,
} from '@/components/ui'
import { useStore } from '@/store/useStore'
import { formatDuration, sessionEfficiency } from '@/lib/calc'
import { fmtDateTime, fmtKwh, fmtMoney, fmtNum, fmtPct } from '@/lib/util'
import type { ChargeSession } from '@/lib/types'

export const finished = (s: ChargeSession) => s.status === 'completed' || s.status === 'ended_early'
/** Ölçülen enerji varsa onu, yoksa tahmini; hangisi olduğunu da döner. */
export const sessionEnergy = (s: ChargeSession) =>
  s.measuredGridKwh !== undefined
    ? { kwh: s.measuredGridKwh, measured: true }
    : {
        kwh:
          s.endPct !== undefined
            ? (s.capacityKwh * Math.max(0, s.endPct - s.startPct)) / 100 / s.efficiency
            : s.estimate.gridKwh,
        measured: false,
      }

export function HistoryList() {
  const { sessions, vehicles } = useStore()
  const [vf, setVf] = useState('')
  const list = sessions.filter(finished).filter((s) => !vf || s.vehicleId === vf)
  return (
    <>
      <PageHeader title="Şarj geçmişi" back="/analytics" />
      {vehicles.length > 1 && (
        <div className="mb-4">
          <Select value={vf} onChange={(e) => setVf(e.target.value)} aria-label="Araç filtresi">
            <option value="">Tüm araçlar</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.brand} {v.model}
              </option>
            ))}
          </Select>
        </div>
      )}
      {list.length === 0 ? (
        <Empty title="Kayıt yok" text="Takibi bitirdiğin şarjlar burada listelenir." />
      ) : (
        <ul className="space-y-3">
          {list.map((s) => {
            const e = sessionEnergy(s)
            return (
              <li key={s.id}>
                <Link
                  to={`/history/${s.id}`}
                  className="flex items-center gap-3 rounded-card bg-surface p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{fmtDateTime(s.startedAt)}</p>
                    <p className="num text-sm text-muted">
                      {fmtPct(s.startPct)} → {fmtPct(s.endPct ?? s.targetPct)} · {fmtNum(e.kwh, 1)}{' '}
                      kWh
                    </p>
                  </div>
                  <span className="num font-bold">
                    {fmtMoney(e.kwh * s.pricePerKwh, s.currency)}
                  </span>
                  <ChevronRight className="h-5 w-5 text-muted" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export function HistoryDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { sessions, vehicles, deleteSession } = useStore()
  const [del, setDel] = useState(false)
  const s = sessions.find((x) => x.id === id)
  if (!s) return <PageHeader title="Kayıt bulunamadı" back="/history" />
  const v = vehicles.find((x) => x.id === s.vehicleId)
  const e = sessionEnergy(s)
  const eff = sessionEfficiency(s)
  const actualMin = s.endedAt
    ? Math.round((+new Date(s.endedAt) - +new Date(s.startedAt)) / 60000)
    : undefined
  return (
    <>
      <PageHeader
        title="Şarj detayı"
        back="/history"
        subtitle={v ? `${v.brand} ${v.model}` : 'Silinmiş araç'}
      />
      <Card>
        <div className="mb-3 flex gap-2">
          <Badge tone={s.status === 'completed' ? 'ok' : 'warn'}>
            {s.status === 'completed' ? 'Tamamlandı' : 'Erken bitirildi'}
          </Badge>
          {s.interrupted && <Badge>Kesintili</Badge>}
        </div>
        <Row label="Başlangıç" value={fmtDateTime(s.startedAt)} />
        <Row label="Bitiş" value={s.endedAt ? fmtDateTime(s.endedAt) : '—'} />
        <Row label="Doluluk" value={`${fmtPct(s.startPct)} → ${fmtPct(s.endPct ?? s.targetPct)}`} />
        <Row label="Akım / gerilim (başlangıç)" value={`${s.amps} A / ${s.voltage} V`} />
        <Row label="Tahmini süre" value={formatDuration(s.estimate.durationMin)} />
        <Row
          label="Gerçekleşen süre"
          value={actualMin !== undefined ? formatDuration(actualMin) : '—'}
        />
        <Row
          label={e.measured ? 'Şebeke enerjisi (ölçülen)' : 'Şebeke enerjisi (tahmini)'}
          value={fmtKwh(e.kwh)}
        />
        <Row label="Birim fiyat" value={`${fmtNum(s.pricePerKwh, 2)} ${s.currency}/kWh`} />
        <Row
          strong
          label={e.measured ? 'Maliyet' : 'Maliyet (tahmini)'}
          value={fmtMoney(e.kwh * s.pricePerKwh, s.currency)}
        />
        <Row label="Verim (kayıt)" value={fmtPct(s.efficiency * 100)} />
        <Row label="Ölçümden hesaplanan verim" value={eff ? fmtPct(eff * 100, 1) : '—'} />
      </Card>
      {!e.measured && (
        <div className="mt-3">
          <Notice>Ölçülen şebeke enerjisi girilmediği için enerji ve maliyet tahminidir.</Notice>
        </div>
      )}
      <div className="mt-4">
        <Button variant="danger" onClick={() => setDel(true)}>
          <Trash2 className="h-5 w-5" /> Kaydı sil
        </Button>
      </div>
      <Confirm
        open={del}
        danger
        title="Kayıt silinsin mi?"
        text="Bu işlem geri alınamaz; istatistikler de güncellenir."
        confirmLabel="Sil"
        onClose={() => setDel(false)}
        onConfirm={() => {
          deleteSession(s.id)
          toast.success('Kayıt silindi')
          nav('/history', { replace: true })
        }}
      />
    </>
  )
}
