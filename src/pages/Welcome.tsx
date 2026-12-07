import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cloudEnabled } from '@/lib/cloud'
import { CalendarClock, Gauge, Wallet } from 'lucide-react'
import { Button, Field, Input, Logo } from '@/components/ui'
import CarArt from '@/components/CarArt'
import { useStore } from '@/store/useStore'

export default function Welcome() {
  const create = useStore((s) => s.createProfile)
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [err, setErr] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (n.length < 2) return setErr('Takma ad en az 2 karakter olmalı.')
    if (n.length > 30) return setErr('Takma ad en fazla 30 karakter olabilir.')
    create(n)
    nav('/garage/new?first=1', { replace: true })
  }

  return (
    <div className="safe-top mx-auto flex min-h-screen max-w-md flex-col px-5 pb-8 pt-10">
      <Logo size={32} />
      <div className="mt-8 rounded-card bg-gradient-to-b from-raised/60 to-transparent px-6 py-4">
        <CarArt body="crossover" className="mx-auto h-28 w-full max-w-[300px]" />
      </div>
      <h1 className="mt-6 text-[32px] font-extrabold leading-tight">
        Enerjini yönet. Zamanını planla.
      </h1>
      <p className="mt-3 text-muted">
        Evde elektrikli araç şarj ediyorsan, hedef dolulukta ne zaman hazır olacağını ve ne kadar
        harcayacağını tahmin et.
      </p>
      <ul className="mt-8 space-y-4">
        {[
          [CalendarClock, 'Aracım ne zaman %80 olur?', 'Akım ve verime göre tahmini bitiş zamanı.'],
          [Gauge, '6–16 A karşılaştırması', 'Farklı akımlarda teorik süreleri yan yana gör.'],
          [Wallet, 'Maliyet ve istatistik', 'Şarj başına ve aylık enerji, maliyet.'],
        ].map(([Icon, t, d]) => {
          const I = Icon as typeof Gauge
          return (
            <li key={t as string} className="flex gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card-sm bg-surface text-brand">
                <I className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <p className="font-bold">{t as string}</p>
                <p className="text-sm text-muted">{d as string}</p>
              </div>
            </li>
          )
        })}
      </ul>
      <form onSubmit={submit} className="mt-auto space-y-4 pt-10" noValidate>
        <Field
          label="Takma adın"
          error={err}
          hint="Verilerin yalnızca bu cihazda saklanır. Hesap gerekmez."
        >
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setErr('')
            }}
            placeholder="Örn. Ahmet"
            autoComplete="nickname"
            maxLength={40}
          />
        </Field>
        <Button type="submit">Başla</Button>
      </form>
      {cloudEnabled && (
        <Link
          to="/auth"
          className="mt-2 flex min-h-[48px] items-center justify-center text-sm font-semibold text-brand"
        >
          Hesabın var mı? Giriş yap veya kayıt ol
        </Link>
      )}
    </div>
  )
}
