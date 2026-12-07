import { useEffect, useState } from 'react'
import { z } from 'zod'

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = setInterval(tick, intervalMs)
    const vis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [intervalMs])
  return now
}

const parse = (s: string) => Number(s.trim().replace(',', '.'))

/** Zorunlu sayı (virgül ve nokta kabul edilir). */
export const zNum = (
  label: string,
  o: { min?: number; max?: number; int?: boolean; gt?: number } = {},
) =>
  z
    .string()
    .trim()
    .min(1, `${label} zorunlu.`)
    .transform(parse)
    .refine((n) => Number.isFinite(n), `${label} geçerli bir sayı olmalı.`)
    .refine((n) => o.int !== true || Number.isInteger(n), `${label} tam sayı olmalı.`)
    .refine((n) => o.gt === undefined || n > o.gt, `${label} ${o.gt}’dan büyük olmalı.`)
    .refine((n) => o.min === undefined || n >= o.min, `${label} en az ${o.min} olmalı.`)
    .refine((n) => o.max === undefined || n <= o.max, `${label} en fazla ${o.max} olabilir.`)

/** İsteğe bağlı sayı: boşsa undefined. */
export const zOptNum = (
  label: string,
  o: { min?: number; max?: number; int?: boolean; gt?: number } = {},
) =>
  z
    .string()
    .trim()
    .transform((s) => (s === '' ? undefined : parse(s)))
    .refine((n) => n === undefined || Number.isFinite(n), `${label} geçerli bir sayı olmalı.`)
    .refine(
      (n) => n === undefined || o.int !== true || Number.isInteger(n),
      `${label} tam sayı olmalı.`,
    )
    .refine(
      (n) => n === undefined || o.gt === undefined || n > o.gt,
      `${label} ${o.gt}’dan büyük olmalı.`,
    )
    .refine(
      (n) => n === undefined || o.min === undefined || n >= o.min,
      `${label} en az ${o.min} olmalı.`,
    )
    .refine(
      (n) => n === undefined || o.max === undefined || n <= o.max,
      `${label} en fazla ${o.max} olabilir.`,
    )
