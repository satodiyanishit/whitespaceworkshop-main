'use client'

import { AnimatePresence, motion } from 'motion/react'
import { POPOVER } from '@/components/ui/motion'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { NotificationBell, type NotificationItem } from './notification-bell'
import { avatarColor, initials } from '@/components/ui/kit'

/** Page title from the first path segment under /dashboard. */
const TITLES: Record<string, string> = {
  '': 'Dashboard',
  todos: 'Todo list',
  quotations: 'Quotations',
  clients: 'Clients',
  projects: 'Projects',
  tasks: 'Tasks',
  services: 'Services',
  finance: 'Finance',
  team: 'Team & Roles',
  activity: 'Activity Log',
  'recycle-bin': 'Recycle Bin',
  settings: 'Settings',
}

export function Topbar({
  userId,
  userName,
  notifications,
  unreadCount,
}: {
  userId: string
  userName: string
  notifications: NotificationItem[]
  unreadCount: number
}) {
  const pathname = usePathname()
  const section = pathname.replace(/^\/dashboard\/?/, '').split('/')[0]
  const title = TITLES[section] ?? 'Dashboard'

  const [menuOpen, setMenuOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    function onClick(e: MouseEvent) {
      if (menu.current && !menu.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [menuOpen])

  return (
    <header className="flex shrink-0 items-center gap-3 px-7 pb-4 pt-[22px]">
      <h1 className="flex-1 text-[22px] font-medium tracking-tight">{title}</h1>

      <NotificationBell items={notifications} unreadCount={unreadCount} />

      <div className="relative" ref={menu}>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Account menu"
          aria-expanded={menuOpen}
          title={userName}
          className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[13px] font-medium text-white"
          style={{ background: avatarColor(userId) }}
        >
          {initials(userName)}
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              {...POPOVER}
              style={{ transformOrigin: 'top right' }}
              className="absolute right-0 top-full z-40 mt-2 w-48 rounded-2xl border border-l-ececea bg-s-ffffff py-1 shadow-lg"
            >
              <p className="truncate px-3 py-2 text-xs text-i-8a8a87">{userName}</p>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full px-3 py-2 text-left text-sm text-i-1f1f1e hover:bg-s-f7f7f6"
              >
                Sign out
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  )
}
