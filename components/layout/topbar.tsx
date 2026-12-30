'use client'

import { AnimatePresence, motion } from 'motion/react'
import { POPOVER } from '@/components/ui/motion'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { Menu } from 'lucide-react'
import { NotificationBell, type NotificationItem } from './notification-bell'
import { initials, useAvatarColor } from '@/components/ui/avatar'

/** Page title from the first path segment under /dashboard. */
const TITLES: Record<string, string> = {
  '': 'Dashboard',
  todos: 'Todo list',
  quotations: 'Quotations',
  invoices: 'Invoices',
  ledger: 'Ledger',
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
  onMenu,
}: {
  userId: string
  userName: string
  notifications: NotificationItem[]
  unreadCount: number
  /** Opens the sidebar drawer (below lg). */
  onMenu?: () => void
}) {
  const pathname = usePathname()
  const section = pathname.replace(/^\/dashboard\/?/, '').split('/')[0]
  const title = TITLES[section] ?? 'Dashboard'

  const [menuOpen, setMenuOpen] = useState(false)
  const myColor = useAvatarColor(userId)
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
    <header className="flex shrink-0 items-center gap-2 px-4 pb-3 pt-4 sm:gap-3 sm:px-6 sm:pb-4 sm:pt-[22px] lg:px-7">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open menu"
        className="-ml-1 rounded-lg p-2 text-i-3a3a39 transition hover:bg-s-ffffff lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-medium tracking-tight sm:text-[22px]">{title}</h1>

      <NotificationBell items={notifications} unreadCount={unreadCount} />

      <div className="relative" ref={menu}>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Account menu"
          aria-expanded={menuOpen}
          title={userName}
          className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[13px] font-medium text-white"
          style={{ background: myColor }}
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
