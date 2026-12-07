import type { BodyType } from '@/data/catalog'

export type ThemeMode = 'dark' | 'light' | 'system'
export type ChargerKind = 'home-socket' | 'portable-evse' | 'wallbox-1p' | 'wallbox-3p'
export type SessionStatus = 'tracking' | 'paused' | 'completed' | 'ended_early'

export interface Vehicle {
  id: string
  brand: string
  model: string
  year?: number
  version?: string
  netKwh: number
  grossKwh?: number
  acLimitKw?: number
  phases: 1 | 3
  nickname?: string
  body?: BodyType
  color?: string
  defaultTarget?: number
  consumptionKwh100?: number
  archived: boolean
  createdAt: string
}

export interface Charger {
  id: string
  name: string
  kind: ChargerKind
  voltage: number
  amps: number
  phases: 1 | 3
  powerLimitKw?: number
}

export interface Tariff {
  id: string
  pricePerKwh: number
  currency: string
  validFrom: string
}

/** Akım/duraklatma zaman dilimi. endAt boşsa dilim hâlâ açıktır. */
export interface Segment {
  startAt: string
  endAt?: string
  amps: number
  paused: boolean
}

export interface Estimate {
  durationMin: number
  endAt: string
  batteryKwh: number
  gridKwh: number
  cost: number
  gridKw: number
}

export interface ChargeSession {
  id: string
  vehicleId: string
  status: SessionStatus
  startPct: number
  targetPct: number
  voltage: number
  amps: number
  efficiency: number
  pricePerKwh: number
  currency: string
  startedAt: string
  timezone: string
  /** Kayıt anındaki kapasite anlık görüntüsü (eski kayıtlar bozulmasın). */
  capacityKwh: number
  acLimitKw?: number
  measuredKw?: number
  estimate: Estimate
  segments: Segment[]
  /** Kullanıcının araçtan okuduğu gerçek doluluk güncellemeleri. */
  corrections: { at: string; pct: number }[]
  endedAt?: string
  endPct?: number
  measuredGridKwh?: number
  interrupted: boolean
  calibrated: boolean
}

export interface Settings {
  theme: ThemeMode
  safetyMarginMin: number
  defaultChargerId?: string
  activeVehicleId?: string
  reminders: boolean
  currency: string
}

export interface Profile {
  nickname: string
  createdAt: string
}

export interface AppNotification {
  id: string
  title: string
  body: string
  at: string
  read: boolean
  key: string
}
