import { redirect } from 'next/navigation'
import { after } from 'next/server'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { listMyNotifications } from '@/lib/actions/notifications'
import { notifyOverdueTodosThrottled } from '@/lib/overdue-todos'
import { Sidebar, type NavCounts } from '@/components/layout/sidebar'
import { Topbar } from '@/components/layout/topbar'
import { AutoRefresh } from '@/components/layout/auto-refresh'

/**
 * The little counts beside sidebar links. Each is something waiting on the
 * person looking: their open to-dos, their open tasks, quotations still out
 * (Admin+), sign-ups awaiting approval (Super Admin).
 */
async function getNavCounts(userId: string, role: string): Promise<NavCounts> {
  const isAdmin = role !== 'EMPLOYEE'
  const [todos, tasks, quotations, team] = await Promise.all([
    db.todo.count({ where: { userId, isDone: false, deletedAt: null } }),
    db.task.count({
      where: { deletedAt: null, status: { not: 'DONE' }, assignees: { some: { userId } } },
    }),
    isAdmin ? db.quotation.count({ where: { status: 'REMINDER', deletedAt: null } }) : 0,
    role === 'SUPER_ADMIN' ? db.user.count({ where: { status: 'pending' } }) : 0,
  ])
  return { todos, tasks, quotations, team }
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  const [notifications, counts] = await Promise.all([
    listMyNotifications(),
    getNavCounts(session.user.id, session.user.role),
  ])

  // Todo reminders (19:00 IST on the due day). Runs after the page is sent so
  // it never slows a load down; throttled, and the daily cron covers idle periods.
  after(notifyOverdueTodosThrottled)

  const userName = session.user.name ?? 'User'

  return (
    <div className="flex h-screen">
      {/* Keeps notifications and lists current without a manual reload. */}
      <AutoRefresh />
      <div className="flex w-full overflow-hidden">
        <Sidebar role={session.user.role} counts={counts} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-l-[24px] bg-s-panel shadow-[-8px_0_30px_rgba(120,95,60,.08)]">
          <Topbar
            userId={session.user.id}
            userName={userName}
            notifications={notifications.items}
            unreadCount={notifications.unreadCount}
          />
          <main className="flex-1 overflow-y-auto px-7 pb-8 pt-1">{children}</main>
        </div>
      </div>
    </div>
  )
}
