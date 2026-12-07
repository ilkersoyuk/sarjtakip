import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { calculate, STD_EFFICIENCY, type CalcInput } from '@/lib/calc'
import type {
  AppNotification,
  ChargeSession,
  Charger,
  Profile,
  Segment,
  Settings,
  Tariff,
  Vehicle,
} from '@/lib/types'
import { nowIso, tz, uid } from '@/lib/util'

export interface State {
  profile: Profile | null
  vehicles: Vehicle[]
  chargers: Charger[]
  tariffs: Tariff[]
  sessions: ChargeSession[]
  notifications: AppNotification[]
  settings: Settings
}

export interface StartInput {
  vehicleId: string
  startPct: number
  targetPct: number
  voltage: number
  amps: number
  efficiency: number
  pricePerKwh: number
  startAt: Date
  measuredKw?: number
}

interface Actions {
  createProfile: (nickname: string) => void
  updateNickname: (nickname: string) => void
  addVehicle: (v: Omit<Vehicle, 'id' | 'archived' | 'createdAt'>) => Vehicle
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void
  setVehicleArchived: (id: string, archived: boolean) => void
  deleteVehicle: (id: string) => void
  addCharger: (c: Omit<Charger, 'id'>) => Charger
  updateCharger: (id: string, patch: Partial<Charger>) => void
  deleteCharger: (id: string) => void
  addTariff: (price: number, currency?: string) => void
  deleteTariff: (id: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  startSession: (input: StartInput) => ChargeSession
  togglePause: (id: string) => void
  changeAmps: (id: string, amps: number) => void
  changeTarget: (id: string, target: number) => void
  correctPct: (id: string, pct: number) => void
  finishSession: (
    id: string,
    r: { endPct: number; measuredGridKwh?: number; early: boolean },
  ) => void
  deleteSession: (id: string) => void
  pushNotification: (n: Omit<AppNotification, 'id' | 'at' | 'read'>) => boolean
  markAllRead: () => void
  clearNotifications: () => void
  resetAll: () => void
  applySync: (
    ups: { kind: string; id: string; data: unknown }[],
    dels: { kind: string; id: string }[],
  ) => void
}

const initial = (): State => ({
  profile: null,
  vehicles: [],
  chargers: [],
  tariffs: [],
  sessions: [],
  notifications: [],
  settings: { theme: 'dark', safetyMarginMin: 30, reminders: true, currency: 'TRY' },
})

const closeOpen = (segs: Segment[], at: string): Segment[] =>
  segs.map((s, i) => (i === segs.length - 1 && !s.endAt ? { ...s, endAt: at } : s))

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      const patchSession = (id: string, fn: (s: ChargeSession) => ChargeSession) =>
        set((st) => ({ sessions: st.sessions.map((s) => (s.id === id ? fn(s) : s)) }))
      const isActive = (s: ChargeSession) => s.status === 'tracking' || s.status === 'paused'

      return {
        ...initial(),
        createProfile: (nickname) =>
          set({ profile: { nickname: nickname.trim(), createdAt: nowIso() } }),
        updateNickname: (nickname) =>
          set((st) =>
            st.profile ? { profile: { ...st.profile, nickname: nickname.trim() } } : {},
          ),

        addVehicle: (v) => {
          const vehicle: Vehicle = { ...v, id: uid(), archived: false, createdAt: nowIso() }
          set((st) => ({
            vehicles: [...st.vehicles, vehicle],
            settings: st.settings.activeVehicleId
              ? st.settings
              : { ...st.settings, activeVehicleId: vehicle.id },
          }))
          return vehicle
        },
        updateVehicle: (id, patch) =>
          set((st) => ({
            vehicles: st.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)),
          })),
        setVehicleArchived: (id, archived) =>
          set((st) => {
            const vehicles = st.vehicles.map((v) => (v.id === id ? { ...v, archived } : v))
            let active = st.settings.activeVehicleId
            if (archived && active === id) active = vehicles.find((v) => !v.archived)?.id
            return { vehicles, settings: { ...st.settings, activeVehicleId: active } }
          }),
        deleteVehicle: (id) =>
          set((st) => {
            const vehicles = st.vehicles.filter((v) => v.id !== id)
            let active = st.settings.activeVehicleId
            if (active === id) active = vehicles.find((v) => !v.archived)?.id
            return {
              vehicles,
              sessions: st.sessions.filter((s) => s.vehicleId !== id),
              settings: { ...st.settings, activeVehicleId: active },
            }
          }),

        addCharger: (c) => {
          const charger = { ...c, id: uid() }
          set((st) => ({
            chargers: [...st.chargers, charger],
            settings: st.settings.defaultChargerId
              ? st.settings
              : { ...st.settings, defaultChargerId: charger.id },
          }))
          return charger
        },
        updateCharger: (id, patch) =>
          set((st) => ({
            chargers: st.chargers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          })),
        deleteCharger: (id) =>
          set((st) => {
            const chargers = st.chargers.filter((c) => c.id !== id)
            const def =
              st.settings.defaultChargerId === id ? chargers[0]?.id : st.settings.defaultChargerId
            return { chargers, settings: { ...st.settings, defaultChargerId: def } }
          }),

        addTariff: (price, currency = 'TRY') =>
          set((st) => ({
            tariffs: [
              ...st.tariffs,
              { id: uid(), pricePerKwh: price, currency, validFrom: nowIso() },
            ],
          })),
        deleteTariff: (id) => set((st) => ({ tariffs: st.tariffs.filter((t) => t.id !== id) })),
        updateSettings: (patch) => set((st) => ({ settings: { ...st.settings, ...patch } })),

        startSession: (input) => {
          const st = get()
          const vehicle = st.vehicles.find((v) => v.id === input.vehicleId)
          if (!vehicle) throw new Error('Araç bulunamadı.')
          if (st.sessions.some((s) => s.vehicleId === vehicle.id && isActive(s)))
            throw new Error('Bu araçta zaten aktif bir takip var.')
          const calc: CalcInput = {
            capacityKwh: vehicle.netKwh,
            startPct: input.startPct,
            targetPct: input.targetPct,
            voltage: input.voltage,
            amps: input.amps,
            efficiency: input.efficiency,
            pricePerKwh: input.pricePerKwh,
            startAt: input.startAt,
            acLimitKw: vehicle.acLimitKw,
            measuredKw: input.measuredKw,
          }
          const estimate = calculate(calc)
          const startedAt = input.startAt.toISOString()
          const session: ChargeSession = {
            id: uid(),
            vehicleId: vehicle.id,
            status: 'tracking',
            startPct: input.startPct,
            targetPct: input.targetPct,
            voltage: input.voltage,
            amps: input.amps,
            efficiency: input.efficiency,
            pricePerKwh: input.pricePerKwh,
            currency: st.settings.currency,
            startedAt,
            timezone: tz(),
            capacityKwh: vehicle.netKwh,
            acLimitKw: vehicle.acLimitKw,
            measuredKw: input.measuredKw,
            estimate,
            segments: [{ startAt: startedAt, amps: input.amps, paused: false }],
            corrections: [],
            interrupted: false,
            calibrated: input.efficiency !== STD_EFFICIENCY,
          }
          set((s) => ({ sessions: [session, ...s.sessions] }))
          return session
        },
        togglePause: (id) =>
          patchSession(id, (s) => {
            if (!isActive(s)) return s
            const at = nowIso()
            const open = s.segments[s.segments.length - 1]
            const pausing = !open.paused
            return {
              ...s,
              status: pausing ? 'paused' : 'tracking',
              interrupted: s.interrupted || pausing,
              segments: [
                ...closeOpen(s.segments, at),
                { startAt: at, amps: open.amps, paused: pausing },
              ],
            }
          }),
        changeAmps: (id, amps) =>
          patchSession(id, (s) => {
            if (!isActive(s)) return s
            const at = nowIso()
            const open = s.segments[s.segments.length - 1]
            if (open.amps === amps) return s
            return {
              ...s,
              amps,
              segments: [...closeOpen(s.segments, at), { startAt: at, amps, paused: open.paused }],
            }
          }),
        changeTarget: (id, target) =>
          patchSession(id, (s) => (isActive(s) ? { ...s, targetPct: target } : s)),
        correctPct: (id, pct) =>
          patchSession(id, (s) =>
            isActive(s) ? { ...s, corrections: [...s.corrections, { at: nowIso(), pct }] } : s,
          ),
        finishSession: (id, r) =>
          patchSession(id, (s) => {
            const at = nowIso()
            return {
              ...s,
              status: r.early ? 'ended_early' : 'completed',
              endedAt: at,
              endPct: r.endPct,
              measuredGridKwh: r.measuredGridKwh,
              segments: closeOpen(s.segments, at),
            }
          }),
        deleteSession: (id) => set((st) => ({ sessions: st.sessions.filter((s) => s.id !== id) })),

        pushNotification: (n) => {
          if (get().notifications.some((x) => x.key === n.key)) return false
          set((st) => ({
            notifications: [
              { ...n, id: uid(), at: nowIso(), read: false },
              ...st.notifications,
            ].slice(0, 100),
          }))
          return true
        },
        markAllRead: () =>
          set((st) => ({ notifications: st.notifications.map((n) => ({ ...n, read: true })) })),
        clearNotifications: () => set({ notifications: [] }),
        resetAll: () => set(initial()),
        applySync: (ups, dels) =>
          set((st) => {
            const next = { ...st }
            const upsert = <T extends { id: string }>(arr: T[], item: T) =>
              arr.some((x) => x.id === item.id)
                ? arr.map((x) => (x.id === item.id ? item : x))
                : [...arr, item]
            const remove = <T extends { id: string }>(arr: T[], id: string) =>
              arr.filter((x) => x.id !== id)
            for (const u of ups) {
              if (u.kind === 'vehicle') next.vehicles = upsert(next.vehicles, u.data as Vehicle)
              else if (u.kind === 'charger')
                next.chargers = upsert(next.chargers, u.data as Charger)
              else if (u.kind === 'tariff') next.tariffs = upsert(next.tariffs, u.data as Tariff)
              else if (u.kind === 'session')
                next.sessions = upsert(next.sessions, u.data as ChargeSession)
              else if (u.kind === 'profile') next.profile = u.data as Profile
              else if (u.kind === 'settings')
                next.settings = { ...(u.data as Settings), theme: st.settings.theme }
            }
            for (const d of dels) {
              if (d.kind === 'vehicle') next.vehicles = remove(next.vehicles, d.id)
              else if (d.kind === 'charger') next.chargers = remove(next.chargers, d.id)
              else if (d.kind === 'tariff') next.tariffs = remove(next.tariffs, d.id)
              else if (d.kind === 'session') next.sessions = remove(next.sessions, d.id)
            }
            next.sessions = [...next.sessions].sort((a, b) =>
              b.startedAt.localeCompare(a.startedAt),
            )
            return next
          }),
      }
    },
    {
      name: 'sarjtakip-v1',
      version: 1,
      partialize: (s) => ({
        profile: s.profile,
        vehicles: s.vehicles,
        chargers: s.chargers,
        tariffs: s.tariffs,
        sessions: s.sessions,
        notifications: s.notifications,
        settings: s.settings,
      }),
    },
  ),
)

export const activeSessionFor = (sessions: ChargeSession[], vehicleId?: string) =>
  sessions.find(
    (s) => s.vehicleId === vehicleId && (s.status === 'tracking' || s.status === 'paused'),
  )

export function currentTariff(tariffs: Tariff[], now = new Date()): Tariff | undefined {
  return [...tariffs]
    .filter((t) => new Date(t.validFrom) <= now)
    .sort((a, b) => +new Date(b.validFrom) - +new Date(a.validFrom))[0]
}
