'use client'

import { createContext, useContext } from 'react'

/**
 * Profile colours. Everyone on the team gets their own: the dashboard layout
 * hands over the team in sign-up order, and the n-th person gets the n-th
 * colour — so nobody shares one until there are more people than colours,
 * and a newcomer never changes anyone else's. A colour is a profile's
 * identity, not a theme surface, so these stay raw hex (white text on all).
 */
export const AVATAR_COLORS = [
  '#D9739B', // rose
  '#6C8EEF', // blue
  '#E0A040', // amber
  '#4FB5A5', // teal
  '#B57EDC', // violet
  '#E07A5F', // coral
  '#6E9E4A', // leaf
  '#4A5FC1', // indigo
  '#C25E3F', // rust
  '#3A9BC8', // sky
  '#9A7656', // walnut
  '#2E8B6E', // pine
]

/** Fallback for anyone not in the list (shouldn't happen inside the app). */
function hashColor(key: string) {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

const ColorContext = createContext<Map<string, string> | null>(null)

/** `order`: every user id, oldest account first. */
export function AvatarColorProvider({ order, children }: { order: string[]; children: React.ReactNode }) {
  const map = new Map(order.map((id, i) => [id, AVATAR_COLORS[i % AVATAR_COLORS.length]]))
  return <ColorContext.Provider value={map}>{children}</ColorContext.Provider>
}

/** This person's colour — the same everywhere they appear. */
export function useAvatarColor(id: string) {
  return useContext(ColorContext)?.get(id) ?? hashColor(id)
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
  const background = useAvatarColor(person.id || person.name)
  return (
    <span
      className={`group/avatar relative flex shrink-0 cursor-default items-center justify-center rounded-full font-medium text-white hover:z-10 ${
        ring ? 'border-2 border-l-ffffff' : ''
      } ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)), background }}
    >
      {initials(person.name)}
      <AvatarTooltip>{person.name}</AvatarTooltip>
    </span>
  )
}

/** Name shown under an avatar while it's hovered. */
export function AvatarTooltip({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-0 top-full z-20 mt-1.5 whitespace-nowrap rounded-md bg-s-1f1f1e px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-sm transition group-hover/avatar:opacity-100"
    >
      {children}
    </span>
  )
}
