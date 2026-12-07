import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Archive, ArchiveRestore, Check, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  Confirm,
  Empty,
  Field,
  Input,
  PageHeader,
  Segmented,
} from '@/components/ui'
import {
  BRANDS,
  CATALOG,
  CATALOG_NOTE,
  bodyFor,
  type BodyType,
  type CatalogEntry,
} from '@/data/catalog'
import CarArt from '@/components/CarArt'
import { cn } from '@/lib/util'
import { useStore } from '@/store/useStore'
import { zNum, zOptNum } from '@/lib/hooks'
import { fmtNum } from '@/lib/util'
import type { Vehicle } from '@/lib/types'

export function GarageList() {
  const vehicles = useStore((s) => s.vehicles)
  const settings = useStore((s) => s.settings)
  const setActive = useStore((s) => s.updateSettings)
  const active = vehicles.filter((v) => !v.archived)
  const archived = vehicles.filter((v) => v.archived)
  return (
    <>
      <PageHeader title="Garajım" subtitle="Kişisel araçların" />
      <div className="space-y-3">
        {active.length === 0 && (
          <Empty title="Henüz araç yok" text="Marka, model ve net kapasite ile ilk aracını ekle." />
        )}
        {active.map((v) => (
          <Card key={v.id} className="overflow-hidden p-0">
            <Link
              to={`/garage/${v.id}`}
              className="block bg-gradient-to-b from-raised/60 to-transparent px-8 pt-4"
              aria-hidden
              tabIndex={-1}
            >
              <CarArt
                body={v.body ?? bodyFor(v.brand, v.model)}
                className="mx-auto h-24 w-full max-w-[260px]"
              />
            </Link>
            <div className="flex items-center gap-3 p-4">
              <button
                onClick={() => setActive({ activeVehicleId: v.id })}
                aria-label={`${v.brand} ${v.model} aracını varsayılan yap`}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-raised"
              >
                {settings.activeVehicleId === v.id ? (
                  <Check className="h-6 w-6 text-brand" />
                ) : (
                  <span className="h-4 w-4 rounded-full border-2 border-muted" />
                )}
              </button>
              <Link to={`/garage/${v.id}`} className="flex min-w-0 flex-1 items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{v.nickname || `${v.brand} ${v.model}`}</p>
                  <p className="text-sm text-muted">
                    {v.nickname ? `${v.brand} ${v.model} · ` : ''}
                    <span className="num">{fmtNum(v.netKwh, 1)} kWh</span> net
                  </p>
                  {settings.activeVehicleId === v.id && <Badge tone="brand">Varsayılan</Badge>}
                </div>
                <ChevronRight className="h-5 w-5 text-muted" aria-hidden />
              </Link>
            </div>
          </Card>
        ))}
        <Link to="/garage/new">
          <Button>
            <Plus className="h-5 w-5" /> Yeni araç ekle
          </Button>
        </Link>
        {archived.length > 0 && (
          <div className="pt-4">
            <h2 className="mb-2 text-sm font-semibold text-muted">Arşivlenen araçlar</h2>
            {archived.map((v) => (
              <Link
                key={v.id}
                to={`/garage/${v.id}`}
                className="mb-2 flex items-center justify-between rounded-card-sm bg-surface p-4 text-muted"
              >
                {v.brand} {v.model}
                <ChevronRight className="h-5 w-5" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

const schema = z.object({
  brand: z.string().trim().min(1, 'Marka zorunlu.').max(40),
  model: z.string().trim().min(1, 'Model zorunlu.').max(60),
  netKwh: zNum('Net kapasite', { gt: 0, max: 300 }),
  year: zOptNum('Yıl', { min: 2000, max: new Date().getFullYear() + 2, int: true }),
  version: z.string().trim().max(60),
  grossKwh: zOptNum('Brüt kapasite', { gt: 0, max: 300 }),
  acLimitKw: zOptNum('AC sınırı', { gt: 0, max: 50 }),
  nickname: z.string().trim().max(30),
  defaultTarget: zOptNum('Varsayılan hedef', { min: 1, max: 100 }),
  consumptionKwh100: zOptNum('Tüketim', { gt: 0, max: 100 }),
})
type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

const s = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','))

export function VehicleForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const first = params.get('first') === '1'
  const nav = useNavigate()
  const { vehicles, addVehicle, updateVehicle, setVehicleArchived, deleteVehicle, sessions } =
    useStore()
  const existing = vehicles.find((v) => v.id === id)
  const [phases, setPhases] = useState<1 | 3>(existing?.phases ?? 1)
  const [confirmDel, setConfirmDel] = useState(false)
  const [body, setBody] = useState<BodyType>(
    existing?.body ?? bodyFor(existing?.brand ?? '', existing?.model ?? ''),
  )

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: {
      brand: existing?.brand ?? '',
      model: existing?.model ?? '',
      netKwh: s(existing?.netKwh),
      year: s(existing?.year),
      version: existing?.version ?? '',
      grossKwh: s(existing?.grossKwh),
      acLimitKw: s(existing?.acLimitKw),
      nickname: existing?.nickname ?? '',
      defaultTarget: s(existing?.defaultTarget),
      consumptionKwh100: s(existing?.consumptionKwh100),
    },
  })

  if (id && !existing)
    return (
      <>
        <PageHeader title="Araç bulunamadı" back="/garage" />
      </>
    )

  const onSubmit = (d: FormOut) => {
    const data: Omit<Vehicle, 'id' | 'archived' | 'createdAt'> = {
      brand: d.brand,
      model: d.model,
      netKwh: d.netKwh,
      year: d.year,
      version: d.version || undefined,
      grossKwh: d.grossKwh,
      acLimitKw: d.acLimitKw,
      phases,
      nickname: d.nickname || undefined,
      defaultTarget: d.defaultTarget,
      consumptionKwh100: d.consumptionKwh100,
      body,
      color: existing?.color,
    }
    if (existing) {
      updateVehicle(existing.id, data)
      toast.success('Araç güncellendi')
      nav('/garage')
    } else {
      addVehicle(data)
      toast.success('Araç eklendi')
      nav(first ? '/' : '/garage', { replace: true })
    }
  }

  const err = (k: keyof FormIn) => errors[k]?.message as string | undefined
  const hasSessions = existing && sessions.some((x) => x.vehicleId === existing.id)

  return (
    <>
      <PageHeader
        title={existing ? 'Araç detayı' : first ? 'İlk aracını ekle' : 'Yeni araç'}
        back={!first && '/garage'}
        subtitle="Plaka ve şasi numarası alınmaz."
      />
      {!existing && (
        <CatalogPicker
          onPick={(c) => {
            setValue('brand', c.brand)
            setValue('model', c.model)
            setValue('version', c.version ?? '')
            setValue('netKwh', s(c.netKwh))
            setValue('acLimitKw', s(c.acLimitKw))
            setBody(c.body)
          }}
        />
      )}
      {existing && (
        <div className="mb-6 rounded-card bg-gradient-to-b from-raised/60 to-surface px-8 py-4">
          <CarArt body={body} className="mx-auto h-28 w-full max-w-[280px]" />
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Marka *" error={err('brand')}>
            <Input {...register('brand')} autoComplete="off" />
          </Field>
          <Field label="Model *" error={err('model')}>
            <Input {...register('model')} autoComplete="off" />
          </Field>
        </div>
        <Field
          label="Net kapasite (kWh) *"
          error={err('netKwh')}
          hint="Kullanılabilir (net) kapasite; brüt değil."
        >
          <Input {...register('netKwh')} inputMode="decimal" placeholder="54" />
        </Field>
        <p className="pt-2 text-sm font-semibold text-muted">İsteğe bağlı</p>
        <Field label="Araç adı" error={err('nickname')}>
          <Input {...register('nickname')} placeholder="Örn. Aile arabası" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Yıl" error={err('year')}>
            <Input {...register('year')} inputMode="numeric" />
          </Field>
          <Field label="Versiyon" error={err('version')}>
            <Input {...register('version')} />
          </Field>
          <Field label="Brüt kapasite (kWh)" error={err('grossKwh')}>
            <Input {...register('grossKwh')} inputMode="decimal" />
          </Field>
          <Field label="AC güç sınırı (kW)" error={err('acLimitKw')}>
            <Input {...register('acLimitKw')} inputMode="decimal" />
          </Field>
          <Field label="Varsayılan hedef (%)" error={err('defaultTarget')}>
            <Input {...register('defaultTarget')} inputMode="numeric" placeholder="80" />
          </Field>
          <Field label="Tüketim (kWh/100 km)" error={err('consumptionKwh100')}>
            <Input {...register('consumptionKwh100')} inputMode="decimal" />
          </Field>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-muted">Faz</p>
          <Segmented
            label="Faz"
            value={phases}
            onChange={setPhases}
            options={[
              { value: 1, label: 'Tek faz' },
              { value: 3, label: 'Üç faz' },
            ]}
          />
          {phases === 3 && (
            <p className="mt-2 text-help text-muted">
              İlk sürüm hesaplamaları tek faz odaklıdır; güç değerini gerekirse “ölçülen kW” ile
              gir.
            </p>
          )}
        </div>
        <Button type="submit">{existing ? 'Kaydet' : 'Aracı ekle'}</Button>
      </form>
      {existing && (
        <div className="mt-6 space-y-3">
          <Button
            variant="secondary"
            onClick={() => {
              setVehicleArchived(existing.id, !existing.archived)
              toast.success(existing.archived ? 'Arşivden çıkarıldı' : 'Arşivlendi')
              nav('/garage')
            }}
          >
            {existing.archived ? (
              <ArchiveRestore className="h-5 w-5" />
            ) : (
              <Archive className="h-5 w-5" />
            )}
            {existing.archived ? 'Arşivden çıkar' : 'Arşivle (geçmiş korunur)'}
          </Button>
          <Button variant="danger" onClick={() => setConfirmDel(true)}>
            <Trash2 className="h-5 w-5" /> Aracı ve kayıtlarını sil
          </Button>
          <Confirm
            open={confirmDel}
            danger
            title="Araç silinsin mi?"
            confirmLabel="Sil"
            text={
              hasSessions
                ? 'Bu aracın tüm şarj geçmişi de silinir. Geri alınamaz. Geçmişi korumak için arşivle.'
                : 'Bu işlem geri alınamaz.'
            }
            onClose={() => setConfirmDel(false)}
            onConfirm={() => {
              deleteVehicle(existing.id)
              toast.success('Araç silindi')
              nav('/garage')
            }}
          />
        </div>
      )}
    </>
  )
}

function CatalogPicker({ onPick }: { onPick: (c: CatalogEntry) => void }) {
  const [brand, setBrand] = useState<string>('')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<CatalogEntry | null>(null)
  const list = useMemo(() => {
    const t = q.trim().toLocaleLowerCase('tr')
    return CATALOG.filter(
      (c) =>
        (!brand || c.brand === brand) &&
        (!t || `${c.brand} ${c.model} ${c.version ?? ''}`.toLocaleLowerCase('tr').includes(t)),
    )
  }, [brand, q])
  return (
    <section className="mb-6" aria-label="Araç kataloğu">
      <h2 className="mb-2 font-bold">Katalogdan seç</h2>
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Marka veya model ara"
        aria-label="Katalogda ara"
        className="mb-3"
      />
      <div
        className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1"
        role="listbox"
        aria-label="Markalar"
      >
        {['', ...BRANDS].map((b) => (
          <button
            key={b || 'all'}
            type="button"
            role="option"
            aria-selected={brand === b}
            onClick={() => setBrand(b)}
            className={cn(
              'min-h-[44px] shrink-0 rounded-full px-4 text-sm font-semibold',
              brand === b ? 'bg-brand text-on-brand' : 'bg-surface text-fg',
            )}
          >
            {b || 'Tümü'}
          </button>
        ))}
      </div>
      <div className="grid max-h-[420px] grid-cols-2 gap-3 overflow-y-auto pr-1">
        {list.length === 0 && (
          <p className="col-span-2 py-6 text-center text-sm text-muted">
            Sonuç yok. Aşağıdan elle girebilirsin.
          </p>
        )}
        {list.map((c) => {
          const sel = picked === c
          return (
            <button
              key={`${c.brand}${c.model}${c.version}`}
              type="button"
              onClick={() => {
                setPicked(c)
                onPick(c)
              }}
              aria-pressed={sel}
              className={cn(
                'rounded-card-sm bg-surface p-3 text-left transition',
                sel && 'ring-2 ring-brand',
              )}
            >
              <CarArt body={c.body} accent={sel} className="h-14 w-full" />
              <p className="mt-1 truncate text-help text-muted">{c.brand}</p>
              <p className="text-sm font-bold leading-tight">
                {c.model} {c.version}
              </p>
              <p className="num text-help text-muted">{fmtNum(c.netKwh, 1)} kWh net</p>
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-help text-muted">{CATALOG_NOTE}</p>
    </section>
  )
}
