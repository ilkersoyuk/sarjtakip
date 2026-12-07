import type { BodyType } from '@/data/catalog'

const BODY: Record<BodyType, { body: string; glass: string }> = {
  hatch: {
    body: 'M22 74 L25 58 Q31 52 50 49 L80 31 Q88 27 102 27 L150 27 Q164 27 172 33 L196 51 Q214 55 218 63 L220 74 Z',
    glass: 'M56 48 L82 34 Q88 31 100 31 L146 31 Q156 31 162 36 L182 50 Z',
  },
  crossover: {
    body: 'M16 74 L18 57 Q24 51 44 48 L72 27 Q80 23 92 23 L156 23 Q170 23 178 30 L202 48 Q220 52 224 61 L224 74 Z',
    glass: 'M50 47 L76 30 Q82 27 92 27 L152 27 Q162 27 168 32 L190 48 Z',
  },
  suv: {
    body: 'M16 74 L18 54 Q22 48 40 45 L64 25 Q70 21 84 21 L166 21 Q178 21 186 27 L206 45 Q222 49 224 59 L224 74 Z',
    glass: 'M46 44 L68 28 Q74 25 84 25 L164 25 Q172 25 178 30 L196 44 Z',
  },
  sedan: {
    body: 'M10 74 L14 60 Q20 54 42 51 L74 32 Q82 28 96 28 L142 28 Q156 28 166 35 L190 52 Q212 56 228 62 L230 74 Z',
    glass: 'M48 50 L76 35 Q82 32 94 32 L140 32 Q150 32 158 37 L178 51 Z',
  },
  coupe: {
    body: 'M10 74 L16 62 Q24 56 50 53 L88 35 Q100 29 116 29 L148 29 Q162 31 172 39 L196 54 Q216 58 230 63 L230 74 Z',
    glass: 'M56 52 L90 38 Q100 33 114 33 L146 33 Q158 34 166 41 L182 53 Z',
  },
  wagon: {
    body: 'M12 74 L16 58 Q22 52 44 49 L74 29 Q82 26 94 26 L176 26 Q187 26 192 33 L206 51 Q222 55 228 63 L228 74 Z',
    glass: 'M50 48 L78 32 Q84 29 94 29 L174 29 Q182 29 186 35 L198 50 Z',
  },
  van: {
    body: 'M12 74 L12 40 Q12 30 24 28 L152 24 Q168 24 174 32 L198 52 Q222 56 228 63 L228 74 Z',
    glass: 'M26 32 L150 28 Q162 28 168 34 L188 50 L26 50 Z',
  },
}

export default function CarArt({
  body,
  className = '',
  accent,
}: {
  body: BodyType
  className?: string
  accent?: boolean
}) {
  const p = BODY[body]
  const id = `g-${body}`
  return (
    <svg viewBox="0 0 240 96" className={className} role="img" aria-label="Araç illüstrasyonu">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--fg))" stopOpacity="0.62" />
          <stop offset="1" stopColor="rgb(var(--fg))" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="82" rx="104" ry="5" fill="rgb(var(--fg))" opacity="0.08" />
      <path d={p.body} fill={`url(#${id})`} />
      <path d={p.glass} fill="rgb(var(--bg))" opacity="0.55" />
      {accent !== false && (
        <path
          d="M26 66 H214"
          stroke="rgb(var(--brand))"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.9"
        />
      )}
      {[64, 180].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="74" r="14" fill="rgb(var(--bg))" />
          <circle cx={cx} cy="74" r="8" fill="none" stroke="rgb(var(--muted))" strokeWidth="2" />
          <circle cx={cx} cy="74" r="2.5" fill="rgb(var(--muted))" />
        </g>
      ))}
    </svg>
  )
}
