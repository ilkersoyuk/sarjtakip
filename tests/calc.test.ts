import { describe, expect, it } from 'vitest'
import {
  calculate,
  compareCurrents,
  latestStart,
  formatDuration,
  efficiencyRange,
  calibration,
  sessionProgress,
  CalcError,
  gridPowerKw,
  type CalcInput,
} from '../src/lib/calc'
import type { ChargeSession } from '../src/lib/types'

const base: CalcInput = {
  capacityKwh: 54,
  startPct: 19,
  targetPct: 80,
  voltage: 220,
  amps: 10,
  efficiency: 0.9,
  pricePerKwh: 3,
  startAt: new Date('2026-12-07T20:00:00'),
}

describe('hesaplama motoru – PDF kabul örneği', () => {
  it('54 kWh, %19→%80, 220V/10A, %90 → 16 sa 38 dk ve 109,80 TL', () => {
    const e = calculate(base)
    expect(e.gridKw).toBeCloseTo(2.2)
    expect(e.batteryKwh).toBeCloseTo(32.94)
    expect(e.gridKwh).toBeCloseTo(36.6)
    expect(formatDuration(e.durationMin)).toBe('16 sa 38 dk')
    expect(e.cost).toBeCloseTo(109.8)
    const end = new Date(e.endAt)
    expect([end.getDate(), end.getHours(), end.getMinutes()]).toEqual([8, 12, 38])
  })
  it('akım senaryoları (6/8/10/13/16 A)', () => {
    const r = compareCurrents(base).map((x) => formatDuration(x.durationMin))
    expect(r).toEqual(['27 sa 44 dk', '20 sa 48 dk', '16 sa 38 dk', '12 sa 48 dk', '10 sa 24 dk'])
  })
  it('verim senaryoları', () => {
    const f = (eff: number) => formatDuration(calculate({ ...base, efficiency: eff }).durationMin)
    expect([0.75, 0.8, 0.85, 0.9, 0.95].map(f)).toEqual([
      '19 sa 58 dk',
      '18 sa 43 dk',
      '17 sa 37 dk',
      '16 sa 38 dk',
      '15 sa 46 dk',
    ])
    const { early, late } = efficiencyRange(base)
    expect([early.getHours(), early.getMinutes(), late.getHours(), late.getMinutes()]).toEqual([
      11, 46, 14, 43,
    ])
  })
  it('230 V ve ölçülen kW', () => {
    expect(gridPowerKw({ voltage: 230, amps: 16 })).toBeCloseTo(3.68)
    expect(calculate({ ...base, measuredKw: 3 }).gridKw).toBe(3)
  })
  it('AC sınırı şebeke gücünü sınırlar', () => {
    expect(calculate({ ...base, amps: 16, acLimitKw: 2.5 }).gridKw).toBe(2.5)
  })
})

describe('doğrulama', () => {
  const bad = (p: Partial<CalcInput>) => () => calculate({ ...base, ...p })
  it('geçersiz girdileri reddeder', () => {
    expect(bad({ amps: 0 })).toThrow(CalcError)
    expect(bad({ amps: -5 })).toThrow(CalcError)
    expect(bad({ targetPct: 19 })).toThrow(CalcError)
    expect(bad({ targetPct: 120 })).toThrow(CalcError)
    expect(bad({ startPct: -1 })).toThrow(CalcError)
    expect(bad({ capacityKwh: 0 })).toThrow(CalcError)
    expect(bad({ efficiency: 0 })).toThrow(CalcError)
    expect(bad({ measuredKw: 0 })).toThrow(CalcError)
  })
  it('%100 hedef kabul edilir', () => {
    expect(calculate({ ...base, targetPct: 100 }).durationMin).toBeGreaterThan(0)
  })
})

describe('sabaha hazır olsun', () => {
  it('54 kWh %40→%80, 07:30 hareket, 30 dk pay → ~20:05', () => {
    const p = latestStart(
      { ...base, startPct: 40 },
      new Date('2026-12-08T07:30:00'),
      30,
      new Date('2026-12-07T12:00:00'),
    )
    expect([p.latestStart.getDate(), p.latestStart.getHours(), p.latestStart.getMinutes()]).toEqual(
      [7, 20, 5],
    )
    expect(p.feasible).toBe(true)
  })
  it('geçmişse yetişmez uyarısı', () => {
    const p = latestStart(
      base,
      new Date('2026-12-08T07:30:00'),
      30,
      new Date('2026-12-07T23:00:00'),
    )
    expect(p.feasible).toBe(false)
    expect(p.shortfallMin).toBeGreaterThan(0)
  })
})

function sess(over: Partial<ChargeSession>): ChargeSession {
  const e = calculate(base)
  return {
    id: 'x',
    vehicleId: 'v',
    status: 'tracking',
    startPct: 19,
    targetPct: 80,
    voltage: 220,
    amps: 10,
    efficiency: 0.9,
    pricePerKwh: 3,
    currency: 'TRY',
    startedAt: base.startAt.toISOString(),
    timezone: 'Europe/Istanbul',
    capacityKwh: 54,
    estimate: e,
    segments: [{ startAt: base.startAt.toISOString(), amps: 10, paused: false }],
    corrections: [],
    interrupted: false,
    calibrated: false,
    ...over,
  }
}

describe('aktif takip', () => {
  it('yeniden açılan sayaç saatten doğru hesaplanır', () => {
    const p = sessionProgress(sess({}), new Date('2026-12-08T08:00:00')) // 12 saat sonra
    // 12 sa × 1.98 kW = 23.76 kWh → %19 + %44 = %63
    expect(p.pct).toBeCloseTo(63, 5)
    expect(Math.round(p.remainingSec / 60)).toBe(16 * 60 + 38 - 12 * 60)
  })
  it('PDF örneği: akım değişikliği ve duraklatma', () => {
    const s = sess({
      capacityKwh: 1000, // yalnız enerjiyi ölçmek için büyük kapasite
      efficiency: 1,
      segments: [
        { startAt: '2026-12-07T20:00:00', endAt: '2026-12-08T01:00:00', amps: 10, paused: false },
        { startAt: '2026-12-08T01:00:00', endAt: '2026-12-08T06:00:00', amps: 8, paused: false },
        { startAt: '2026-12-08T06:00:00', endAt: '2026-12-08T07:00:00', amps: 10, paused: true },
        { startAt: '2026-12-08T07:00:00', amps: 10, paused: false },
      ],
    })
    const p = sessionProgress(s, new Date('2026-12-08T08:00:00'))
    expect(((p.pct - 19) / 100) * 1000).toBeCloseTo(22, 5) // 11 + 8,8 + 0 + 2,2
  })
  it('hedef saati geçince tahmini hedefe ulaşıldı (doğrulama istenir)', () => {
    const p = sessionProgress(sess({}), new Date('2026-12-08T13:00:00'))
    expect(p.done).toBe(true)
    expect(p.pct).toBe(80)
  })
  it('duraklatma planı geciktirirse gecikme işaretlenir', () => {
    const s = sess({
      segments: [
        {
          startAt: base.startAt.toISOString(),
          endAt: '2026-12-08T04:00:00',
          amps: 10,
          paused: false,
        },
        { startAt: '2026-12-08T04:00:00', amps: 10, paused: true },
      ],
    })
    const p = sessionProgress(s, new Date('2026-12-08T13:00:00'))
    expect(p.overdue).toBe(true)
    expect(p.done).toBe(false)
    expect(p.paused).toBe(true)
  })
  it('kullanıcının girdiği gerçek doluluk tahmini düzeltir', () => {
    const s = sess({ corrections: [{ at: '2026-12-08T02:00:00', pct: 50 }] })
    const p = sessionProgress(s, new Date('2026-12-08T02:00:00'))
    expect(p.pct).toBeCloseTo(50, 5)
  })
})

describe('kalibrasyon', () => {
  const done = (measured: number, over: Partial<ChargeSession> = {}) =>
    sess({ status: 'completed', endPct: 80, measuredGridKwh: measured, ...over })
  it('kayıt sayısına göre etiket', () => {
    expect(calibration([], 'v').label).toBe('standard')
    expect(calibration([done(40)], 'v').label).toBe('initial')
    expect(
      calibration(
        Array.from({ length: 5 }, () => done(40)),
        'v',
      ).label,
    ).toBe('personal')
  })
  it('verim = batarya enerjisi / ölçülen şebeke enerjisi (medyan)', () => {
    const c = calibration([done(36.6), done(36.6), done(41)], 'v')
    expect(c.efficiency).toBeCloseTo(0.9, 3)
  })
  it('kesintili ve tutarsız kayıtlar dışlanır', () => {
    const c = calibration([done(36.6, { interrupted: true }), done(5), done(300)], 'v')
    expect(c.count).toBe(0)
  })
})
