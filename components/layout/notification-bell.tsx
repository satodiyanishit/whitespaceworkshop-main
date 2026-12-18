'use client'

import { AnimatePresence, motion } from 'motion/react'
import { POPOVER } from '@/components/ui/motion'
import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Bell } from 'lucide-react'
import {
  markNotificationRead,
  markAllNotificationsRead,
  clearMyNotifications,
} from '@/lib/actions/notifications'
import { formatDate } from '@/lib/format'

export type NotificationItem = {
  id: string
  message: string
  isRead: boolean
  createdAt: Date | string
}

export function NotificationBell({
  items,
  unreadCount,
}: {
  items: NotificationItem[]
  unreadCount: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onClick(e: MouseEvent) {
      if (panel.current && !panel.current.contains(e.target as Node)) setOpen(false)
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

  function run(action: () => Promise<unknown>) {
    startTransition(async () => {
      await action()
      router.refresh()
    })
  }

  return (
    <div className="relative" ref={panel}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative flex h-[34px] w-[34px] items-center justify-center rounded-[9px] border border-l-e4e4e2 bg-s-ffffff text-i-1f1f1e transition hover:bg-s-f7f7f6"
      >
        <Bell className="h-[15px] w-[15px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-s-c2413a px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            {...POPOVER}
            style={{ transformOrigin: 'top right' }}
            className="absolute right-0 top-full z-40 mt-2 w-80 rounded-2xl border border-l-ececea bg-s-ffffff shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-l-f1f1ef px-4 py-3">
              <h2 className="text-sm font-medium text-i-1f1f1e">Notifications</h2>
              <span className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(markAllNotificationsRead)}
                    className="text-xs font-medium text-i-3e7a2e transition hover:text-i-000000 disabled:opacity-50"
                  >
                    Mark all read
                  </button>
                )}
                {items.length > 0 && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm('Clear all your notifications? They will be removed from your bell.')) {
                        run(clearMyNotifications)
                      }
                    }}
                    className="text-xs font-medium text-i-8a8a87 transition hover:text-i-c2413a disabled:opacity-50"
                  >
                    Clear all
                  </button>
                )}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-i-8a8a87">You're all caught up.</p>
            ) : (
              <ul className="max-h-96 divide-y divide-l-f1f1ef overflow-y-auto">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      disabled={pending || n.isRead}
                      onClick={() => run(() => markNotificationRead(n.id))}
                      className={`flex w-full gap-2.5 px-4 py-3 text-left transition ${
                        n.isRead ? 'cursor-default' : 'bg-s-f1f1ef/40 hover:bg-s-f1f1ef'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-s-2a2a29'}`}
                      />
                      <span className="min-w-0">
                        <span className={`block text-sm ${n.isRead ? 'text-i-8a8a87' : 'text-i-1f1f1e'}`}>
                          {n.message}
                        </span>
                        <span className="mt-0.5 block text-xs tabular-nums text-i-8a8a87">
                          {formatDate(n.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
