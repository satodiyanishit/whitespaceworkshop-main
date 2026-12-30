/**
 * The redesign's shared pieces — avatars, chips, tone badges, the stat strip
 * and the progress bar — so every screen draws them the same way.
 */
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

/* ------------------------------------------------------------------ tones -- */

export type Tone = 'red' | 'amber' | 'neutral' | 'green' | 'blue'

export const TONE_CLASS: Record<Tone, string> = {
  red: 'bg-s-fbe3e1 text-i-c2413a',
  amber: 'bg-s-fbf0d9 text-i-a9741c',
  neutral: 'bg-s-f1f1ef text-i-6e6e6b',
  green: 'bg-s-e3f4dc text-i-3e7a2e',
  blue: 'bg-s-e4ecfb text-i-3d63b8',
}

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: Tone
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] ${TONE_CLASS[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export const PRIORITY_COLOR = {
  HIGH: '#D9483B',
  MEDIUM: '#E0A040',
  LOW: '#C9C9C6',
} as const

export function PriorityDot({ priority }: { priority: keyof typeof PRIORITY_COLOR }) {
  return (
    <span
      role="img"
      aria-label={`${priority.toLowerCase()} priority`}
      title={`${priority[0]}${priority.slice(1).toLowerCase()} priority`}
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={{ background: PRIORITY_COLOR[priority] }}
    />
  )
}

/* ---------------------------------------------------------------- avatars -- */

const AVATAR_COLORS = ['#E07A5F', '#6C8EEF', '#B57EDC', '#4FB5A5', '#E0A040', '#D9739B']

/** Same person, same colour, everywhere — keyed on their id (or name). */
export function avatarColor(key: string) {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

/** "Shivam Khunt" → "SK"; a single name gives one letter. */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (parts[0][0] + last).toUpperCase()
}

type Person = { id: string; name: string }

export function Avatar({
  person,
  size = 22,
  ring = true,
  className = '',
}: {
  person: Person
  size?: number
  ring?: boolean
  className?: string
}) {
  return (
    <span
      className={`group/avatar relative flex shrink-0 cursor-default items-center justify-center rounded-full font-medium text-white hover:z-10 ${
        ring ? 'border-2 border-l-ffffff' : ''
      } ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.42)),
        background: avatarColor(person.id || person.name),
      }}
    >
      {initials(person.name)}
      <Tooltip>{person.name}</Tooltip>
    </span>
  )
}

/** Name shown under an avatar while it's hovered. */
function Tooltip({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-0 top-full z-20 mt-1.5 whitespace-nowrap rounded-md bg-s-1f1f1e px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition group-hover/avatar:opacity-100"
    >
      {children}
    </span>
  )
}

/** Overlapping avatars; anyone past `max` folds into a "+N" circle. */
export function AvatarStack({ people, max = 3, size = 22 }: { people: Person[]; max?: number; size?: number }) {
  if (people.length === 0) return null
  const shown = people.slice(0, max)
  const rest = people.slice(max)
  return (
    <span className="flex" aria-label={`Assigned to ${people.map((p) => p.name).join(', ')}`}>
      {shown.map((p, i) => (
        <Avatar key={p.id} person={p} size={size} className={i ? '-ml-1.5' : ''} />
      ))}
      {rest.length > 0 && (
        <span
          className="group/avatar relative -ml-1.5 flex shrink-0 cursor-default items-center justify-center rounded-full border-2 border-l-ffffff bg-s-e4e4e2 font-medium text-i-5e5e5b hover:z-10"
          style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)) }}
        >
          +{rest.length}
          <Tooltip>{rest.map((p) => p.name).join(', ')}</Tooltip>
        </span>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------ chips -- */

/**
 * Filter pill. `dark` is the strong style (quick filters, status filters);
 * the default is the soft grey used for type filters.
 */
export function Chip({
  active,
  href,
  onClick,
  count,
  dark = false,
  children,
}: {
  active: boolean
  href?: string
  onClick?: () => void
  count?: number
  dark?: boolean
  children: React.ReactNode
}) {
  const look = dark
    ? active
      ? 'border-l-2a2a29 bg-s-2a2a29 text-white'
      : 'border-l-e2e2e0 bg-s-ffffff text-i-3a3a39 hover:border-l-d6d6d3'
    : active
      ? 'border-l-d6d6d3 bg-s-e9e9e7 text-i-3a3a39'
      : 'border-l-e2e2e0 bg-s-ffffff text-i-3a3a39 hover:border-l-d6d6d3'
  const cls = `flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full border text-[12.5px] transition ${
    count === undefined ? 'px-3' : 'pl-3 pr-1.5'
  } ${look}`
  const inner = (
    <>
      {children}
      {count !== undefined && (
        <span
          className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[11px] tabular-nums ${
            dark && active ? 'bg-s-ffffff text-i-3a3a39' : 'bg-s-ececea text-i-3a3a39'
          }`}
        >
          {count}
        </span>
      )}
    </>
  )
  if (href) {
    return (
      <Link href={href} aria-current={active ? 'true' : undefined} className={cls} scroll={false}>
        {inner}
      </Link>
    )
  }
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cls}>
      {inner}
    </button>
  )
}

export function ChipDivider() {
  return <span aria-hidden className="mx-1.5 hidden h-[18px] w-px bg-s-e0e0de sm:block" />
}

/* ------------------------------------------------------------- stat strip -- */

export type Stat = {
  label: string
  value: React.ReactNode
  unit?: string
  icon: LucideIcon
  badge?: string
  tone?: Tone
  href?: string
}

/** The white band of four figures at the top of a screen. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <section className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-y-3.5 overflow-hidden rounded-2xl border border-l-ececea bg-s-ffffff py-4 pr-1 shadow-[0_1px_2px_rgba(0,0,0,.03)]">
      {stats.map((s) => {
        const Icon = s.icon
        const body = (
          <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-s-3a3a39 text-white">
              <Icon className="h-[17px] w-[17px]" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] text-i-7a7a77">{s.label}</div>
              <div className="text-[22px] font-medium tracking-tight tabular-nums">
                {s.value}{' '}
                {s.unit && <span className="text-sm font-normal text-i-7a7a77">{s.unit}</span>}
              </div>
            </div>
            {s.badge && (
              <span
                className={`mb-1 shrink-0 self-end whitespace-nowrap rounded-md px-[7px] py-0.5 text-[11px] ${TONE_CLASS[s.tone ?? 'neutral']}`}
              >
                {s.badge}
              </span>
            )}
          </>
        )
        const cls = '-ml-px flex items-center gap-3 border-l border-l-efefed px-[18px] py-0.5'
        return s.href ? (
          <Link key={s.label} href={s.href} className={`${cls} transition hover:opacity-80`}>
            {body}
          </Link>
        ) : (
          <div key={s.label} className={cls}>
            {body}
          </div>
        )
      })}
    </section>
  )
}

/* -------------------------------------------------------------- bits ------ */

export function ProgressBar({ pct, color = '#8FCB4A' }: { pct: number; color?: string }) {
  return (
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-s-efefed">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

/** White rounded panel — the mockup's card. */
export function Panel({
  title,
  action,
  className = '',
  children,
}: {
  title?: string
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={`min-w-0 rounded-2xl border border-l-ececea bg-s-ffffff px-[18px] py-4 ${className}`}>
      {(title || action) && (
        <div className="mb-2 flex items-center">
          {title && <h2 className="flex-1 text-sm font-medium">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-1 text-[12.5px] text-i-7a7a77 transition hover:text-i-3e7a2e">
      {children}
    </Link>
  )
}

/* ------------------------------------------------------------- due dates -- */

const DAY = 24 * 60 * 60 * 1000

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Whole days from today to `d`: 0 today, negative once it's past. */
export function daysFromToday(d: Date | string) {
  return Math.round((startOfDay(new Date(d)) - startOfDay(new Date())) / DAY)
}

/** Red once past, amber within three days, grey otherwise; green when done. */
export function dueTone(d: Date | string | null, done = false): Tone {
  if (done) return 'green'
  if (!d) return 'neutral'
  const days = daysFromToday(d)
  if (days < 0) return 'red'
  if (days <= 3) return 'amber'
  return 'neutral'
}
