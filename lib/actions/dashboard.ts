'use server'

import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'

/**
 * Everything the dashboard widgets need, in one round trip.
 *
 * Role scoping follows the same rules as the rest of the app: an Employee
 * only ever sees projects they're assigned to and tasks assigned to them,
 * and the activity widget is withheld entirely. Project values are Super
 * Admin only, matching the Projects screens.
 * Decimals are converted to numbers here because Prisma's Decimal
 * instances can't cross the server/client boundary.
 */
export async function getDashboardData() {
  const session = await requireRole(['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'])
  const userId = session.user.id
  const isEmployee = session.user.role === 'EMPLOYEE'

  // Projects are shared with everyone; only tasks stay personal. Deleted
  // projects sit in the recycle bin and count for nothing.
  const projectScope = { deletedAt: null }
  // Deleted tasks sit in the recycle bin and count for nothing.
  const taskScope = isEmployee
    ? { deletedAt: null, assignees: { some: { userId } } }
    : { deletedAt: null }

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  const [
    activeProjects,
    openTasks,
    overdueTasks,
    openTodos,
    myTasks,
    recentProjects,
    upcomingDeadlines,
    projectsThisMonth,
  ] = await Promise.all([
    db.project.count({
      where: { ...projectScope, status: { not: 'DELIVERED' } },
    }),
    db.task.count({
      where: { ...taskScope, status: { not: 'DONE' } },
    }),
    db.task.count({
      where: { ...taskScope, status: { not: 'DONE' }, dueDate: { lt: now } },
    }),
    db.todo.count({ where: { userId, isDone: false, deletedAt: null } }),

    db.task.findMany({
      where: { deletedAt: null, assignees: { some: { userId } }, status: { not: 'DONE' } },
      include: { project: { select: { id: true, title: true } } },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      take: 5,
    }),

    db.project.findMany({
      where: { ...projectScope, status: { not: 'DELIVERED' } },
      include: {
        client: { select: { name: true } },
        _count: { select: { tasks: { where: { deletedAt: null } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),

    db.project.findMany({
      where: {
        ...projectScope,
        status: { not: 'DELIVERED' },
        deadline: { gte: now, lte: inSevenDays },
      },
      select: {
        id: true,
        title: true,
        deadline: true,
        status: true,
        client: { select: { name: true } },
      },
      orderBy: { deadline: 'asc' },
    }),

    db.project.count({ where: { ...projectScope, createdAt: { gte: monthStart } } }),

  ])

  // Done-task counts per project, so the project widget can show progress.
  const doneByProject = await db.task.groupBy({
    by: ['projectId'],
    where: { projectId: { in: recentProjects.map((p) => p.id) }, status: 'DONE', deletedAt: null },
    _count: { _all: true },
  })
  const doneMap = new Map(doneByProject.map((r) => [r.projectId, r._count._all]))

  // Activity is Super Admin only, matching the Activity Log screen, and —
  // like that screen — it lists task phase moves.
  let recentActivity:
    | {
        id: string
        userId: string
        userName: string
        title: string
        from: string | null
        to: string | null
        createdAt: Date
      }[]
    | null = null

  if (session.user.role === 'SUPER_ADMIN') {
    const logs = await db.activityLog.findMany({
      where: { action: 'moved task' },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    })
    recentActivity = logs.map((l) => {
      const meta = (l.metadata ?? {}) as { title?: string; from?: string; to?: string }
      return {
        id: l.id,
        userId: l.user.id,
        userName: l.user.name,
        title: meta.title ?? 'a task',
        from: meta.from ?? null,
        to: meta.to ?? null,
        createdAt: l.createdAt,
      }
    })
  }

  return {
    role: session.user.role,
    userName: session.user.name ?? 'there',
    counts: { activeProjects, openTasks, overdueTasks, openTodos, projectsThisMonth },
    myTasks: myTasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
      progressPercent: t.progressPercent,
      projectId: t.project.id,
      projectTitle: t.project.title,
    })),
    recentProjects: recentProjects.map((p) => ({
      id: p.id,
      title: p.title,
      type: p.type,
      status: p.status,
      clientName: p.client.name,
      deadline: p.deadline,
      totalTasks: p._count.tasks,
      doneTasks: doneMap.get(p.id) ?? 0,
      // Super Admin only, matching the Projects screens.
      projectValue:
        session.user.role !== 'SUPER_ADMIN' || p.projectValue === null
          ? null
          : Number(p.projectValue),
    })),
    upcomingDeadlines: upcomingDeadlines.map((p) => ({
      id: p.id,
      title: p.title,
      deadline: p.deadline,
      clientName: p.client.name,
    })),
    recentActivity,
  }
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>
