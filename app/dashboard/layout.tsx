import { redirect } from 'next/navigation'
import { after } from 'next/server'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { listMyNotifications } from '@/lib/actions/notifications'
import { notifyOverdueTodosThrottled } from '@/lib/overdue-todos'
import type { NavCounts } from '@/components/layout/sidebar'
import { AppShell } from '@/components/layout/app-shell'
import { AutoRefresh } from '@/components/layout/auto-refresh'

/**
 * The little counts beside sidebar links. Each is something waiting on the
 * person looking: their open to-dos, their open tasks, quotations sent and
 * awaiting an answer, sign-ups awaiting approval (the last two Super Admin
 * only — the document system is theirs).
 */
async function getNavCounts(userId: string, role: string): Promise<NavCounts> {
  const isSuper = role === 'SUPER_ADMIN'
  const [todos, tasks, quotations, team] = await Promise.all([
    db.todo.count({ where: { userId, isDone: false, deletedAt: null } }),
    db.task.count({
      where: { deletedAt: null, status: { not: 'DONE' }, assignees: { some: { userId } } },
    }),
    isSuper ? db.quotation.count({ where: { status: 'SENT', deletedAt: null } }) : 0,
    role === 'SUPER_ADMIN' ? db.user.count({ where: { status: 'pending' } }) : 0,
  ])
  return { todos, tasks, quotations, team }
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  const [notifications, counts, team] = await Promise.all([
    listMyNotifications(),
    getNavCounts(session.user.id, session.user.role),
    // Ids only, oldest first: the n-th person gets the n-th avatar colour.
    db.user.findMany({ select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
  ])

  // Todo reminders (19:00 IST on the due day). Runs after the page is sent so
  // it never slows a load down; throttled, and the daily cron covers idle periods.
  after(notifyOverdueTodosThrottled)

  const userName = session.user.name ?? 'User'

  return (
    <div className="flex h-dvh">
      {/* Keeps notifications and lists current without a manual reload. */}
      <AutoRefresh />
      <AppShell
        role={session.user.role}
        counts={counts}
        userId={session.user.id}
        userName={userName}
        colorOrder={team.map((u) => u.id)}
        notifications={notifications.items}
        unreadCount={notifications.unreadCount}
      >
        {children}
      </AppShell>
    </div>
  )
}
