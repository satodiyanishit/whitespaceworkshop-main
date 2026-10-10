'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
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
  const [placement, setPlacement] = useState<{ align: 'left' | 'right'; up: boolean }>({
    align: 'left',
    up: false,
  })
  const box = useRef<HTMLDivElement>(null)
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

  // Decide which way the menu opens so it stays on screen.
  useEffect(() => {
    if (!open || !trigger.current) return
    const rect = trigger.current.getBoundingClientRect()
    const area = trigger.current.closest('main')?.getBoundingClientRect()
    const leftEdge = (area?.left ?? 0) + 8
    const rightEdge = (area?.right ?? window.innerWidth) - 8
    setPlacement({
      align: rect.left + MENU_WIDTH <= rightEdge || rect.right - MENU_WIDTH < leftEdge ? 'left' : 'right',
      up: rect.bottom + MENU_MAX_HEIGHT > window.innerHeight - 8 && rect.top > MENU_MAX_HEIGHT,
    })
    setQuery('')
    // Focusing the search box is what makes this feel like a search field.
    setTimeout(() => search.current?.focus(), 0)
  }, [open])

  useEffect(() => {
    if (!open) return
    function onClick(e: MouseEvent) {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey)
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
        className={`flex w-full items-center gap-2 rounded-lg border border-[#E8E5DC] bg-white px-3 py-2 text-left text-sm text-[#26251F] outline-none transition focus-visible:border-[#C1502E] focus-visible:ring-2 focus-visible:ring-[#C1502E]/20 disabled:bg-[#FAF9F6] disabled:text-[#8A8778] ${className}`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-[#8A8778]'}`}>
          {selected ? selected.label : (emptyLabel ?? placeholder)}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#C9C6B8]" />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute z-40 w-[260px] max-w-[min(260px,90vw)] overflow-hidden rounded-lg border border-[#E8E5DC] bg-white shadow-lg ${
            placement.align === 'left' ? 'left-0' : 'right-0'
          } ${placement.up ? 'bottom-full mb-1' : 'top-full mt-1'}`}
        >
          {showSearch && (
            <div className="relative border-b border-[#F1EFE8]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8778]" />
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
                className="w-full bg-white py-2 pl-8 pr-3 text-sm text-[#26251F] outline-none placeholder:text-[#C9C6B8]"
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
              <p className="px-3 py-3 text-xs text-[#8A8778]">Nothing matches “{query}”.</p>
            ) : (
              groups.map(([group, groupOptions]) => (
                <div key={group || 'default'}>
                  {group && (
                    <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-[#C9C6B8]">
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
        </div>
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
      className={`flex w-full items-start gap-2 px-3 py-1.5 text-left text-sm transition hover:bg-[#FAF9F6] ${
        muted ? 'text-[#8A8778]' : 'text-[#26251F]'
      }`}
    >
      <Check
        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${selected ? 'text-[#C1502E]' : 'text-transparent'}`}
      />
      <span className="min-w-0">
        <span className="block truncate">{label}</span>
        {hint && <span className="block truncate text-xs text-[#8A8778]">{hint}</span>}
      </span>
    </button>
  )
}
