import { format } from 'date-fns'
import { tr } from 'date-fns/locale'

export const uid = () => crypto.randomUUID()
export const nowIso = () => new Date().toISOString()
export const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul'

const nf = (d: number) =>
  new Intl.NumberFormat('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const fmtNum = (n: number, d = 1) => nf(d).format(n)
export const fmtKwh = (n: number) => `${fmtNum(n, 2)} kWh`
export const fmtPct = (n: number, d = 0) => `%${fmtNum(n, d)}`
export function fmtMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(n)
}
export const fmtTime = (d: Date | string) => format(new Date(d), 'HH:mm')
export const fmtDate = (d: Date | string) => format(new Date(d), 'd MMM yyyy', { locale: tr })
export const fmtDateTime = (d: Date | string) => format(new Date(d), 'd MMM, HH:mm', { locale: tr })

/** Bugün/yarın/dün etiketiyle saat. */
export function fmtRelDay(d: Date | string, now = new Date()): string {
  const x = new Date(d)
  const day = (v: Date) => new Date(v.getFullYear(), v.getMonth(), v.getDate()).getTime()
  const diff = Math.round((day(x) - day(now)) / 86_400_000)
  const t = fmtTime(x)
  if (diff === 0) return `Bugün ${t}`
  if (diff === 1) return `Yarın ${t}`
  if (diff === -1) return `Dün ${t}`
  return fmtDateTime(x)
}

/** datetime-local girişi için yerel biçim. */
export const toLocalInput = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm")
export const fromLocalInput = (s: string) => new Date(s)

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
