'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { POPOVER } from './motion'
import { Check, ChevronDown, Search } from 'lucide-react'

export type SelectOption = {
  value: string
  label: string
  /** Second line in the list — a client's company, a project's client. */
  hint?: string
  /** Groups options under a heading, like an optgroup. */
  group?: string
}

const MENU_WIDTH = 260
const MENU_MAX_HEIGHT = 280

/**
 * A select you can type into. Used everywhere a value is picked from a list
 * — clients, projects, services, accounts, categories, people — so a long
 * list is searchable instead of scrolled.
 *
 * It looks like the app's native selects: same border, height and focus
 * ring. The search box only appears once the list is long enough to need
 * it, so a three-item list still behaves like a plain dropdown.
 *
 * The menu is portalled to <body> with fixed coordinates taken from the
 * trigger, so a parent with overflow hidden/auto (a table wrapper, a card, a
 * modal) can't clip it into a scroll box. It follows the trigger on scroll.
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  emptyLabel,
  disabled,
  id,
  ariaLabel,
  className = '',
  searchFrom = 6,
}: {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  /** Label for the "nothing selected" choice; omit to make a choice required. */
  emptyLabel?: string
  disabled?: boolean
  id?: string
  ariaLabel?: string
  className?: string
  /** Show the search box once there are at least this many options. */
  searchFrom?: number
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [pos, setPos] = useState<React.CSSProperties | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)

  const selected = options.find((o) => o.value === value)
  const showSearch = options.length >= searchFrom

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.hint ?? '').toLowerCase().includes(q)
    )
  }, [options, query])

  /** Pin the menu under (or above) the trigger, kept on screen. */
  const place = useCallback(() => {
    if (!trigger.current) return
    const rect = trigger.current.getBoundingClientRect()
    const width = Math.max(rect.width, Math.min(MENU_WIDTH, window.innerWidth * 0.9))
    const alignLeft = rect.left + width <= window.innerWidth - 8 || rect.right - width < 8
    const up = rect.bottom + MENU_MAX_HEIGHT > window.innerHeight - 8 && rect.top > MENU_MAX_HEIGHT
    setPos({
      width,
      ...(alignLeft ? { left: rect.left } : { right: window.innerWidth - rect.right }),
      ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    })
  }, [])

  // The portal needs <body>, which only exists once we're in the browser.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  useLayoutEffect(() => {
    // Keep the last position while closing, so the menu fades out in place.
    if (!open) return
    place()
    setQuery('')
    // Focusing the search box is what makes this feel like a search field.
    setTimeout(() => search.current?.focus(), 0)
    // Any scroll (captured, so inner scroll areas count) or resize moves it with the trigger.
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    function onClick(e: MouseEvent) {
      const target = e.target as Node
      if (box.current?.contains(target) || menu.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      // Escape closes just this menu, not the modal or form around it.
      e.stopPropagation()
      setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    // Capture phase, so this runs before a surrounding modal's Escape handler.
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  function choose(next: string) {
    onChange(next)
    setOpen(false)
  }

  // Render group headings only when the options actually use them.
  const groups = useMemo(() => {
    const seen = new Map<string, SelectOption[]>()
    for (const option of filtered) {
      const key = option.group ?? ''
      seen.set(key, [...(seen.get(key) ?? []), option])
    }
    return [...seen.entries()]
  }, [filtered])

  return (
    <div className="relative" ref={box}>
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center gap-2 rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-left text-sm text-i-1f1f1e outline-none transition focus-visible:border-l-2a2a29 focus-visible:ring-2 focus-visible:ring-l-2a2a29/20 disabled:bg-s-f7f7f6 disabled:text-i-8a8a87 ${className}`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-i-8a8a87'}`}>
          {selected ? selected.label : (emptyLabel ?? placeholder)}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-i-c9c9c6" />
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && pos && (
              <motion.div
                {...POPOVER}
                ref={menu}
                role="listbox"
                style={{ ...pos, transformOrigin: 'top' in pos ? 'top' : 'bottom' }}
                className="fixed z-[100] overflow-hidden rounded-lg border border-l-ececea bg-s-ffffff font-sans shadow-lg"
              >
                {showSearch && (
                  <div className="relative border-b border-l-f1f1ef">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-i-8a8a87" />
                    <input
                      ref={search}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        // Enter takes the first match, so typing and pressing
                        // Enter is enough.
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          if (filtered.length > 0) choose(filtered[0].value)
                        }
                      }}
                      placeholder="Search…"
                      aria-label="Search options"
                      className="w-full bg-s-ffffff py-2 pl-8 pr-3 text-sm text-i-1f1f1e outline-none placeholder:text-i-c9c9c6"
                    />
                  </div>
                )}

                <div className="max-h-60 overflow-y-auto py-1">
                  {emptyLabel && !query && (
                    <Option
                      label={emptyLabel}
                      selected={value === ''}
                      muted
                      onSelect={() => choose('')}
                    />
                  )}

                  {filtered.length === 0 ? (
                    <p className="px-3 py-3 text-xs text-i-8a8a87">Nothing matches “{query}”.</p>
                  ) : (
                    groups.map(([group, groupOptions]) => (
                      <div key={group || 'default'}>
                        {group && (
                          <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-i-c9c9c6">
                            {group}
                          </p>
                        )}
                        {groupOptions.map((option) => (
                          <Option
                            key={option.value}
                            label={option.label}
                            hint={option.hint}
                            selected={option.value === value}
                            onSelect={() => choose(option.value)}
                          />
                        ))}
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  )
}

function Option({
  label,
  hint,
  selected,
  muted,
  onSelect,
}: {
  label: string
  hint?: string
  selected: boolean
  muted?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      className={`flex w-full items-start gap-2 px-3 py-1.5 text-left text-sm transition hover:bg-s-f7f7f6 ${
        muted ? 'text-i-8a8a87' : 'text-i-1f1f1e'
      }`}
    >
      <Check
        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${selected ? 'text-i-3e7a2e' : 'text-transparent'}`}
      />
      <span className="min-w-0">
        <span className="block truncate">{label}</span>
        {hint && <span className="block truncate text-xs text-i-8a8a87">{hint}</span>}
      </span>
    </button>
  )
}
