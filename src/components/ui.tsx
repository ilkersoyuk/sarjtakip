import {
  forwardRef,
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react'
import { ChevronLeft, TriangleAlert, Info, Zap } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/util'

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center gap-2 font-num font-extrabold tracking-tight"
      style={{ fontSize: size }}
    >
      <Zap
        className="text-brand"
        style={{ width: size, height: size }}
        fill="currentColor"
        aria-hidden
      />
      <span>
        ŞarjTakip<span className="text-brand">.</span>
      </span>
    </span>
  )
}

export function Card({
  className,
  children,
  ...p
}: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-card bg-surface p-5', className)} {...p}>
      {children}
    </div>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  small?: boolean
}
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'primary', small, className, ...p },
  ref,
) {
  const v = {
    primary: 'bg-brand text-on-brand font-bold',
    secondary: 'bg-raised text-fg font-semibold',
    ghost: 'bg-transparent text-fg font-semibold',
    danger: 'bg-bad/15 text-bad font-semibold',
  }[variant]
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex w-full items-center justify-center gap-2 rounded-card-sm transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100',
        small ? 'min-h-[48px] px-4 text-[15px]' : 'h-14 px-5 text-base',
        v,
        className,
      )}
      {...p}
    />
  )
})

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-muted">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-help text-muted">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-help text-bad">
          {error}
        </span>
      )}
    </label>
  )
}

const inputCls =
  'h-14 w-full rounded-card-sm border border-transparent bg-raised px-4 text-base text-fg placeholder:text-muted/70 focus:border-brand'
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...p }, ref) {
    return <input ref={ref} className={cn(inputCls, className)} {...p} />
  },
)
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, ...p }, ref) {
    return <select ref={ref} className={cn(inputCls, className)} {...p} />
  },
)

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-[48px] min-w-[56px] flex-1 rounded-card-sm px-3 text-[15px] font-semibold transition',
            o.value === value ? 'bg-brand text-on-brand' : 'bg-raised text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-8 w-14 shrink-0 rounded-full transition',
        checked ? 'bg-brand' : 'bg-raised',
      )}
    >
      <span
        className={cn(
          'absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all',
          checked ? 'left-7' : 'left-1',
        )}
      />
    </button>
  )
}

export function Stat({
  label,
  value,
  sub,
  big,
}: {
  label: string
  value: ReactNode
  sub?: string
  big?: boolean
}) {
  return (
    <div>
      <p className="text-help text-muted">{label}</p>
      <p className={cn('num font-bold', big ? 'text-[48px] leading-none' : 'text-[24px]')}>
        {value}
      </p>
      {sub && <p className="mt-1 text-help text-muted">{sub}</p>}
    </div>
  )
}

export function Badge({
  children,
  tone = 'muted',
}: {
  children: ReactNode
  tone?: 'muted' | 'ok' | 'warn' | 'bad' | 'brand'
}) {
  const t = {
    muted: 'bg-raised text-muted',
    ok: 'bg-ok/15 text-ok',
    warn: 'bg-warn/15 text-warn',
    bad: 'bg-bad/15 text-bad',
    brand: 'bg-brand/15 text-brand',
  }[tone]
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-3 py-1 text-help font-semibold', t)}
    >
      {children}
    </span>
  )
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn'
  children: ReactNode
}) {
  const Icon = tone === 'warn' ? TriangleAlert : Info
  return (
    <div
      role={tone === 'warn' ? 'alert' : 'note'}
      className={cn(
        'flex gap-3 rounded-card-sm p-4 text-sm',
        tone === 'warn' ? 'bg-warn/15 text-warn' : 'bg-raised text-muted',
      )}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="text-fg/90">{children}</div>
    </div>
  )
}

export function Empty({
  title,
  text,
  action,
}: {
  title: string
  text: string
  action?: ReactNode
}) {
  return (
    <Card className="space-y-3 py-8 text-center">
      <p className="text-lg font-bold">{title}</p>
      <p className="text-sm text-muted">{text}</p>
      {action}
    </Card>
  )
}

export function PageHeader({
  title,
  subtitle,
  back,
  right,
}: {
  title: string
  subtitle?: string
  back?: boolean | string
  right?: ReactNode
}) {
  const nav = useNavigate()
  return (
    <header className="safe-top mb-6 flex items-start gap-3 pt-6">
      {back && (
        <button
          onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}
          aria-label="Geri"
          className="-ml-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full active:bg-raised"
        >
          <ChevronLeft className="h-7 w-7" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] font-extrabold leading-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="modal-title"
      className="m-auto w-[calc(100%-40px)] max-w-md rounded-card bg-surface p-0 text-fg"
    >
      {open && (
        <div className="space-y-4 p-6">
          <h2 id="modal-title" className="text-xl font-bold">
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  )
}

export function Confirm({
  open,
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
  danger,
}: {
  open: boolean
  title: string
  text: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
  danger?: boolean
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-muted">{text}</p>
      <div className="flex gap-3">
        <Button variant="secondary" onClick={onClose}>
          Vazgeç
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export function Row({
  label,
  value,
  strong,
}: {
  label: string
  value: ReactNode
  strong?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-raised py-3 last:border-0">
      <span className="text-sm text-muted">{label}</span>
      <span className={cn('num text-right', strong ? 'text-lg font-bold' : 'font-semibold')}>
        {value}
      </span>
    </div>
  )
}

/** Dairesel ilerleme göstergesi; merkezde içerik. */
export function Ring({
  pct,
  target,
  size = 176,
  children,
}: {
  pct: number
  target?: number
  size?: number
  children?: ReactNode
}) {
  const r = (size - 20) / 2
  const c = 2 * Math.PI * r
  const clamp = (n: number) => Math.max(0, Math.min(100, n))
  const tAngle = target !== undefined ? (clamp(target) / 100) * 2 * Math.PI - Math.PI / 2 : 0
  return (
    <div
      className="relative mx-auto"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Tahmini doluluk"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--raised))"
          strokeWidth="10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--brand))"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamp(pct) / 100)}
          style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      {target !== undefined && (
        <span
          className="absolute h-3 w-3 rounded-full border-2 border-bg bg-fg"
          style={{
            left: size / 2 + r * Math.cos(tAngle) - 6,
            top: size / 2 + r * Math.sin(tAngle) - 6,
          }}
          aria-hidden
        />
      )}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  )
}
