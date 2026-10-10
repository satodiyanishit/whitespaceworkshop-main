'use client'

import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { Plus, ChevronDown } from 'lucide-react'
import { NotificationBell, type NotificationItem } from './notification-bell'

export function Topbar({
  userName,
  notifications,
  unreadCount,
}: {
  userName: string
  notifications: NotificationItem[]
  unreadCount: number
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-[#E8E5DC] bg-white px-6">
      <div />

      <div className="flex items-center gap-4">
        <NotificationBell items={notifications} unreadCount={unreadCount} />

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-[#26251F] hover:bg-[#FAF9F6]"
          >
            {userName}
            <ChevronDown className="h-4 w-4 text-[#8A8778]" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-40 rounded-lg border border-[#E8E5DC] bg-white py-1 shadow-lg">
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full px-3 py-2 text-left text-sm text-[#26251F] hover:bg-[#FAF9F6]"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
