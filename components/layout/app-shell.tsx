'use client'

import { AvatarColorProvider } from '@/components/ui/avatar'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import type { Role } from '@prisma/client'
import { Sidebar, type NavCounts } from './sidebar'
import { Topbar } from './topbar'
import type { NotificationItem } from './notification-bell'

/**
 * The dashboard frame. From `lg` up the sidebar sits beside the content;
 * below that it's a drawer opened from the top bar's menu button, so phones
 * and tablets get the full width for the page itself.
 */
export function AppShell({
  role,
  counts,
  userId,
  userName,
  colorOrder,
  notifications,
  unreadCount,
  children,
}: {
  role: Role
  counts: NavCounts
  userId: string
  userName: string
  /** Every user id, oldest account first — fixes each person's avatar colour. */
  colorOrder: string[]
  notifications: NotificationItem[]
  unreadCount: number
  children: ReactNode
}) {
  const [navOpen, setNavOpen] = useState(false)
  const close = useCallback(() => setNavOpen(false), [])
  const pathname = usePathname()

  // Picking a page closes the drawer.
  useEffect(() => {
    setNavOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!navOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navOpen])

  return (
    <AvatarColorProvider order={colorOrder}>
    <div className="flex w-full overflow-hidden">
      <Sidebar role={role} counts={counts} open={navOpen} onClose={close} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-s-panel lg:rounded-l-[24px] lg:shadow-[-8px_0_30px_rgba(120,95,60,.08)]">
        <Topbar
          userId={userId}
          userName={userName}
          notifications={notifications}
          unreadCount={unreadCount}
          onMenu={() => setNavOpen(true)}
        />
        <main className="flex-1 overflow-y-auto px-4 pb-8 pt-1 sm:px-6 lg:px-7">{children}</main>
      </div>
    </div>
    </AvatarColorProvider>
  )
}
