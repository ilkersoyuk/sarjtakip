import type { ChargeSession, Estimate, Segment } from './types'

export const AMP_OPTIONS = [6, 8, 10, 13, 16] as const
export const STD_EFFICIENCY = 0.9
const MIN = 60_000

export interface CalcInput {
  capacityKwh: number
  startPct: number
  targetPct: number
  voltage: number
  amps: number
  /** 0–1 aralığı. */
  efficiency: number
  pricePerKwh: number
  startAt: Date
  powerFactor?: number
  /** Araç AC şarj sınırı (kW). Şebeke gücünü sınırlar. */
  acLimitKw?: number
  /** Doğrulanmış gerçek şebeke gücü varsa doğrudan kullanılır. */
  measuredKw?: number
}

export class CalcError extends Error {}

export function validateInput(i: CalcInput): void {
  if (!(i.capacityKwh > 0)) throw new CalcError('Batarya kapasitesi 0’dan büyük olmalı.')
  if (i.startPct < 0 || i.startPct > 100)
    throw new CalcError('Başlangıç yüzdesi 0–100 arasında olmalı.')
  if (i.targetPct < 0 || i.targetPct > 100)
    throw new CalcError('Hedef yüzde 0–100 arasında olmalı.')
  if (i.targetPct <= i.startPct) throw new CalcError('Hedef doluluk başlangıçtan büyük olmalı.')
  if (!(i.efficiency > 0 && i.efficiency <= 1))
    throw new CalcError('Verim %1–%100 arasında olmalı.')
  if (i.pricePerKwh < 0) throw new CalcError('Fiyat negatif olamaz.')
  if (i.measuredKw === undefined) {
    if (!(i.voltage > 0)) throw new CalcError('Gerilim 0’dan büyük olmalı.')
    if (!(i.amps > 0)) throw new CalcError('Akım 0’dan büyük olmalı.')
  } else if (!(i.measuredKw > 0)) {
    throw new CalcError('Ölçülen güç 0’dan büyük olmalı.')
  }
  if (i.acLimitKw !== undefined && !(i.acLimitKw > 0))
    throw new CalcError('AC sınırı 0’dan büyük olmalı.')
}

/** P = V × I × PF / 1000 (tek faz). Ölçülen güç ve AC sınırı dikkate alınır. */
export function gridPowerKw(
  i: Pick<CalcInput, 'voltage' | 'amps' | 'powerFactor' | 'acLimitKw' | 'measuredKw'>,
): number {
  const raw = i.measuredKw ?? (i.voltage * i.amps * (i.powerFactor ?? 1)) / 1000
  return i.acLimitKw ? Math.min(raw, i.acLimitKw) : raw
}

export function calculate(i: CalcInput): Estimate {
  validateInput(i)
  const gridKw = gridPowerKw(i)
  const batteryKwh = (i.capacityKwh * (i.targetPct - i.startPct)) / 100
  const netKw = gridKw * i.efficiency
  const hours = batteryKwh / netKw
  const durationMin = Math.round(hours * 60)
  const gridKwh = batteryKwh / i.efficiency
  return {
    durationMin,
    endAt: new Date(i.startAt.getTime() + durationMin * MIN).toISOString(),
    batteryKwh,
    gridKwh,
    cost: gridKwh * i.pricePerKwh,
    gridKw,
  }
}

/** Verim senaryosu aralığı (ör. %80–%95). */
export function efficiencyRange(i: CalcInput, lo = 0.8, hi = 0.95): { early: Date; late: Date } {
  const a = calculate({ ...i, efficiency: hi })
  const b = calculate({ ...i, efficiency: lo })
  return { early: new Date(a.endAt), late: new Date(b.endAt) }
}

export function compareCurrents(i: CalcInput, amps: readonly number[] = AMP_OPTIONS) {
  return amps.map((a) => {
    const e = calculate({ ...i, amps: a, measuredKw: undefined })
    return { amps: a, kw: e.gridKw, durationMin: e.durationMin, cost: e.cost }
  })
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} dk`
  return `${h} sa ${String(m).padStart(2, '0')} dk`
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}

/** Zaman çizelgesi: her adımda tahmini doluluk (%). */
export function timeline(i: CalcInput, stepMin = 120) {
  const e = calculate(i)
  const out: { at: Date; pct: number }[] = []
  const start = i.startAt.getTime()
  for (let t = 0; t < e.durationMin; t += stepMin) {
    out.push({
      at: new Date(start + t * MIN),
      pct: i.startPct + ((i.targetPct - i.startPct) * t) / e.durationMin,
    })
  }
  out.push({ at: new Date(e.endAt), pct: i.targetPct })
  return out
}

export interface PlanResult {
  latestStart: Date
  durationMin: number
  feasible: boolean
  /** Uygun değilse hedefe kaç dakika geç ulaşılır. */
  shortfallMin: number
}

/** En geç başlangıç = hareket − süre − güvenlik payı. */
export function latestStart(
  i: CalcInput,
  departure: Date,
  marginMin: number,
  now: Date = new Date(),
): PlanResult {
  const e = calculate(i)
  const latest = new Date(departure.getTime() - (e.durationMin + marginMin) * MIN)
  const feasible = latest.getTime() >= now.getTime()
  const shortfallMin = feasible ? 0 : Math.ceil((now.getTime() - latest.getTime()) / MIN)
  return { latestStart: latest, durationMin: e.durationMin, feasible, shortfallMin }
}

/* ---------- Aktif takip ---------- */

/** Dilimlerden bataryaya eklenen enerjiyi (kWh) hesaplar. */
export function addedBatteryKwh(
  segments: Segment[],
  now: Date,
  voltage: number,
  efficiency: number,
  opts: { acLimitKw?: number; measuredKw?: number } = {},
): number {
  let kwh = 0
  for (const s of segments) {
    if (s.paused) continue
    const end = s.endAt ? new Date(s.endAt).getTime() : now.getTime()
    const ms = Math.max(0, end - new Date(s.startAt).getTime())
    const kw = gridPowerKw({
      voltage,
      amps: s.amps,
      acLimitKw: opts.acLimitKw,
      measuredKw: opts.measuredKw,
    })
    kwh += kw * efficiency * (ms / 3_600_000)
  }
  return kwh
}

export interface Progress {
  pct: number
  remainingSec: number
  expectedEndAt: Date
  overdue: boolean
  done: boolean
  paused: boolean
}

/** Sayaç, kaydedilmiş zaman damgalarından her seferinde yeniden hesaplanır. */
export function sessionProgress(s: ChargeSession, now: Date = new Date()): Progress {
  const lastCorr = s.corrections[s.corrections.length - 1]
  const basePct = lastCorr ? lastCorr.pct : s.startPct
  const baseAt = lastCorr ? new Date(lastCorr.at) : null
  const segs = baseAt ? clipSegments(s.segments, baseAt) : s.segments
  const opts = { acLimitKw: s.acLimitKw, measuredKw: s.measuredKw }
  const added = addedBatteryKwh(segs, now, s.voltage, s.efficiency, opts)
  const pct = Math.min(s.targetPct, basePct + (added / s.capacityKwh) * 100)
  const open = s.segments[s.segments.length - 1]
  const paused = !!open && !open.endAt && open.paused
  const curAmps = open && !open.paused ? open.amps : s.amps
  const kw = gridPowerKw({ voltage: s.voltage, amps: curAmps, ...opts }) * s.efficiency
  const leftKwh = Math.max(0, (s.capacityKwh * (s.targetPct - pct)) / 100)
  const remainingSec = kw > 0 ? Math.round((leftKwh / kw) * 3600) : 0
  const expectedEndAt = new Date(now.getTime() + remainingSec * 1000)
  const done = pct >= s.targetPct - 1e-9
  const planned = new Date(s.estimate.endAt)
  return {
    pct,
    remainingSec: done ? 0 : remainingSec,
    expectedEndAt,
    done,
    paused,
    // Planlanan saat geçti ama tahmini hedefe henüz ulaşılmadı (duraklatma/düşük akım).
    overdue: !done && now > planned,
  }
}

function clipSegments(segs: Segment[], from: Date): Segment[] {
  const f = from.getTime()
  return segs
    .filter((s) => !s.endAt || new Date(s.endAt).getTime() > f)
    .map((s) => (new Date(s.startAt).getTime() < f ? { ...s, startAt: from.toISOString() } : s))
}

/* ---------- Kişiselleştirilmiş tahmin ---------- */

export type CalibrationLabel = 'standard' | 'initial' | 'personal'

/** Yalnızca tutarlı, kesintisiz, ölçülmüş kayıtlar öğrenmeye girer. */
export function sessionEfficiency(s: ChargeSession): number | null {
  if (s.interrupted || (s.status !== 'completed' && s.status !== 'ended_early')) return null
  if (s.endPct === undefined || !s.measuredGridKwh || s.measuredGridKwh <= 0) return null
  const gained = (s.capacityKwh * (s.endPct - s.startPct)) / 100
  if (gained <= 0) return null
  const eff = gained / s.measuredGridKwh
  return eff >= 0.5 && eff <= 1 ? eff : null
}

export function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y)
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

export function calibration(sessions: ChargeSession[], vehicleId: string) {
  const effs = sessions
    .filter((s) => s.vehicleId === vehicleId)
    .map(sessionEfficiency)
    .filter((e): e is number => e !== null)
  const count = effs.length
  const label: CalibrationLabel = count === 0 ? 'standard' : count < 5 ? 'initial' : 'personal'
  return { count, label, efficiency: count ? median(effs) : STD_EFFICIENCY }
}

export const CALIBRATION_TEXT: Record<CalibrationLabel, string> = {
  standard: 'Standart verim (%90) ile tahmin',
  initial: 'İlk kalibrasyon',
  personal: 'Kişiselleştirilmiş tahmin',
}
