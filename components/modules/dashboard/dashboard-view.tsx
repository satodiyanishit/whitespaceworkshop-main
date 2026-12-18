import Link from 'next/link'
import { ArrowRight, Calendar, Clock, FolderKanban, ListTodo, SquareCheck, TriangleAlert, Inbox } from 'lucide-react'
import type { DashboardData } from '@/lib/actions/dashboard'
import { formatDateShort, formatDateTime } from '@/lib/format'
import { STATUS_LABEL, TASK_STATUS_LABEL } from '@/components/modules/projects/badges'
import {
  Avatar,
  Badge,
  Panel,
  PanelLink,
  PriorityDot,
  ProgressBar,
  StatStrip,
  daysFromToday,
  dueTone,
  type Tone,
} from '@/components/ui/kit'

function Empty({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 border-t border-l-f1f1ef py-8 text-center">
      <Inbox className="h-5 w-5 text-i-c9c9c6" />
      <p className="text-xs text-i-8a8a87">{label}</p>
    </div>
  )
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

/** "today", "tomorrow", "in 4d" — how the mockup labels a coming deadline. */
function inDays(d: Date | string) {
  const days = daysFromToday(d)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  return `in ${days}d`
}

function deadlineTone(d: Date | string): Tone {
  const days = daysFromToday(d)
  if (days <= 2) return 'red'
  if (days <= 4) return 'amber'
  return 'neutral'
}

export function DashboardView({ data, greeting }: { data: DashboardData; greeting: string }) {
  const { counts } = data
  const firstName = data.userName.split(' ')[0]

  const summary = [
    counts.overdueTasks > 0 ? `${plural(counts.overdueTasks, 'task is', 'tasks are')} past due` : 'Nothing is past due',
    data.upcomingDeadlines.length > 0
      ? `${plural(data.upcomingDeadlines.length, 'project has a deadline', 'projects have deadlines')} this week`
      : 'no project deadlines this week',
  ].join(' and ')

  return (
    <div className="flex flex-col gap-[18px]">
      <p className="-mt-2.5 text-[13.5px] text-i-7a7a77">
        {greeting}, {firstName}. {summary}.
      </p>

      <StatStrip
        stats={[
          {
            label: 'Active projects',
            value: counts.activeProjects,
            unit: 'projects',
            icon: FolderKanban,
            href: '/dashboard/projects',
            ...(counts.projectsThisMonth > 0 && { badge: `+${counts.projectsThisMonth} this month`, tone: 'green' as const }),
          },
          { label: 'Open tasks', value: counts.openTasks, unit: 'tasks', icon: SquareCheck, href: '/dashboard/tasks' },
          {
            label: 'Overdue',
            value: counts.overdueTasks,
            unit: 'tasks',
            icon: TriangleAlert,
            href: '/dashboard/tasks',
            ...(counts.overdueTasks > 0 && { badge: 'overdue', tone: 'red' as const }),
          },
          { label: 'My open todos', value: counts.openTodos, unit: 'open', icon: ListTodo, href: '/dashboard/todos' },
        ]}
      />

      <div className="flex flex-wrap items-stretch gap-3.5">
        <Panel
          title="My tasks"
          className="flex-[2_1_520px]"
          action={
            <PanelLink href="/dashboard/tasks">
              View board <ArrowRight className="h-[13px] w-[13px]" />
            </PanelLink>
          }
        >
          {data.myTasks.length === 0 ? (
            <Empty label="No open tasks assigned to you." />
          ) : (
            data.myTasks.map((t) => (
              <div key={t.id} className="flex items-center gap-3 border-t border-l-f1f1ef py-2.5">
                <PriorityDot priority={t.priority} />
                <Link href={`/dashboard/tasks?task=${t.id}`} className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] transition hover:text-i-3e7a2e">{t.title}</div>
                  <div className="truncate text-xs text-i-9a9a97">{t.projectTitle}</div>
                </Link>
                <Badge>{TASK_STATUS_LABEL[t.status]}</Badge>
                <Badge tone={dueTone(t.dueDate)} className="w-[76px] justify-center tabular-nums">
                  <Clock className="h-[11px] w-[11px]" />
                  {formatDateShort(t.dueDate)}
                </Badge>
              </div>
            ))
          )}
        </Panel>

        <Panel title="Due this week" className="flex-[1_1_280px]">
          {data.upcomingDeadlines.length === 0 ? (
            <Empty label="Nothing due in the next 7 days." />
          ) : (
            data.upcomingDeadlines.map((p) => (
              <div key={p.id} className="flex items-center gap-2.5 border-t border-l-f1f1ef py-2.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-i-9a9a97" />
                <Link href={`/dashboard/projects/${p.id}`} className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] transition hover:text-i-3e7a2e">{p.title}</div>
                  <div className="truncate text-xs text-i-9a9a97">{p.clientName}</div>
                </Link>
                {p.deadline && <Badge tone={deadlineTone(p.deadline)}>{inDays(p.deadline)}</Badge>}
              </div>
            ))
          )}
        </Panel>

        <Panel
          title="Active projects"
          className="flex-[2_1_520px]"
          action={
            <PanelLink href="/dashboard/projects">
              All projects <ArrowRight className="h-[13px] w-[13px]" />
            </PanelLink>
          }
        >
          {data.recentProjects.length === 0 ? (
            <Empty label="No active projects." />
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-x-7 gap-y-4 sm:grid-cols-2">
              {data.recentProjects.map((p) => {
                const pct = p.totalTasks === 0 ? 0 : Math.round((p.doneTasks / p.totalTasks) * 100)
                return (
                  <Link key={p.id} href={`/dashboard/projects/${p.id}`} className="group block">
                    <div className="mb-2 flex items-baseline gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-medium transition group-hover:text-i-3e7a2e">
                          {p.title}
                        </div>
                        <div className="truncate text-xs text-i-9a9a97">{p.clientName}</div>
                      </div>
                      <Badge>{STATUS_LABEL[p.status]}</Badge>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ProgressBar pct={pct} />
                      <span className="w-16 text-right text-[11.5px] tabular-nums text-i-7a7a77">
                        {p.doneTasks}/{p.totalTasks} done
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </Panel>

        {data.recentActivity && (
          <Panel
            title="Recent activity"
            className="flex-[1_1_280px]"
            action={
              <PanelLink href="/dashboard/activity">
                Log <ArrowRight className="h-[13px] w-[13px]" />
              </PanelLink>
            }
          >
            {data.recentActivity.length === 0 ? (
              <Empty label="No task moves recorded yet." />
            ) : (
              data.recentActivity.map((a) => (
                <div key={a.id} className="flex gap-2.5 border-t border-l-f1f1ef py-[9px]">
                  <Avatar person={{ id: a.userId, name: a.userName }} size={24} ring={false} />
                  <div className="min-w-0">
                    <div className="text-[13px] leading-snug">
                      <span className="font-medium">{a.userName}</span> moved{' '}
                      <span className="font-medium">{a.title}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-i-9a9a97">
                      {a.from && TASK_STATUS_LABEL[a.from as keyof typeof TASK_STATUS_LABEL]}
                      <ArrowRight className="h-[11px] w-[11px]" />
                      {a.to && TASK_STATUS_LABEL[a.to as keyof typeof TASK_STATUS_LABEL]} · {formatDateTime(a.createdAt)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </Panel>
        )}
      </div>
    </div>
  )
}
