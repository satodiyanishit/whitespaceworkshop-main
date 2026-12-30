'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2, FileText, Plus, CalendarDays, Trash2, UserPlus,
  CheckCircle2, Paperclip, RefreshCw, ExternalLink, UserRound, X,
} from 'lucide-react'
import type {
  ApprovalStatus, Priority, ProjectStatus, ProjectType, Role, TaskStatus,
} from '@prisma/client'
import { updateProjectStatus, assignUserToProject, removeAssignee } from '@/lib/actions/projects'
import { createTask, updateTaskStatus, setTaskAssignees, deleteTask } from '@/lib/actions/tasks'
import { AssigneePicker } from '@/components/modules/tasks/assignee-picker'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { inr, formatDate } from '@/lib/format'
import { istDay } from '@/lib/billing/status'
import { Chip } from '@/components/ui/kit'
import {
  ProjectStatusBadge, ProjectTypeBadge, PROJECT_STATUSES, STATUS_LABEL,
  TASK_STATUS_LABEL, TASK_STATUS_STYLE,
} from './badges'

type Detail = {
  id: string
  title: string
  type: ProjectType
  status: ProjectStatus
  startDate: Date | string | null
  createdAt: Date | string
  createdByName: string
  client: {
    id: string; name: string; companyName: string | null
    email: string | null; phone: string | null
  }
  quotation: { id: string; quotationNumber: string; reference: string | null } | null
  assignees: { userId: string; name: string; role: Role }[]
  tasks: {
    id: string; title: string; status: TaskStatus; priority: Priority
    dueDate: Date | string | null
    /** When it was last moved into Done; null for a task that isn't done. */
    completedAt: Date | string | null
    assignees: { id: string; name: string }[]
  }[]
  revisions: { id: string; itemType: string; revisionNumber: number; revisionLimit: number }[]
  approvals: {
    id: string; itemType: string; status: ApprovalStatus
    reviewedAt: Date | string | null; notes: string | null
  }[]
}

const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']
const field =
  'rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'

function Card({ title, count, action, children }: {
  title: string; count?: number; action?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-l-ececea bg-s-ffffff">
      <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
        <h2 className="text-sm font-medium text-i-1f1f1e">
          {title}
          {count !== undefined && <span className="ml-1.5 text-i-8a8a87">({count})</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ProjectDetailView({
  project, canManage, currentUserId, assignableUsers, canOpenQuotation = false,
}: {
  project: Detail
  canManage: boolean
  canOpenQuotation?: boolean
  currentUserId: string
  assignableUsers: { id: string; name: string; role: Role }[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [newTask, setNewTask] = useState('')
  // Every new task needs someone on it, here as much as on the Tasks board.
  const [newTaskAssignees, setNewTaskAssignees] = useState<string[]>([])
  // "Done only" filter, optionally between two completion dates (YYYY-MM-DD,
  // inclusive, compared as India dates so a late-evening finish counts that day).
  const [doneOnly, setDoneOnly] = useState(false)
  const [doneFrom, setDoneFrom] = useState('')
  const [doneTo, setDoneTo] = useState('')

  function run(fn: () => Promise<{ success: boolean; error?: string }>) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await fn()
        if (!result.success) return setError(result.error ?? 'Something went wrong.')
        router.refresh()
      } catch {
        // A record deleted elsewhere, or a dropped connection — surface it
        // inline rather than letting the error boundary take over the page.
        setError('That action could not be completed. Refresh the page and try again.')
      }
    })
  }

  const done = project.tasks.filter((t) => t.status === 'DONE').length
  const pct = project.tasks.length === 0 ? 0 : Math.round((done / project.tasks.length) * 100)

  const rangeBackwards = doneOnly && doneFrom !== '' && doneTo !== '' && doneFrom > doneTo
  const shownTasks = !doneOnly
    ? project.tasks
    : project.tasks.filter((t) => {
        if (t.status !== 'DONE') return false
        if (!doneFrom && !doneTo) return true
        if (!t.completedAt) return false
        const day = istDay(t.completedAt)
        return (!doneFrom || day >= doneFrom) && (!doneTo || day <= doneTo)
      })
  const clearDoneFilter = () => {
    setDoneOnly(false)
    setDoneFrom('')
    setDoneTo('')
  }


  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------------- header */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <ProjectTypeBadge type={project.type} />
              <ProjectStatusBadge status={project.status} />
            </div>
            <h1 className="text-xl font-medium tracking-tight text-i-1f1f1e">{project.title}</h1>
            <Link
              href={`/dashboard/clients/${project.client.id}`}
              className="mt-1 inline-flex items-center gap-1.5 text-sm text-i-8a8a87 transition hover:text-i-3e7a2e"
            >
              <Building2 className="h-3.5 w-3.5" />
              {project.client.name}
              {project.client.companyName && ` · ${project.client.companyName}`}
            </Link>
          </div>

          {project.quotation && !canOpenQuotation && (
            <span className="flex shrink-0 items-center gap-2 rounded-lg border border-l-ececea px-3 py-2 text-sm text-i-6e6e6b">
              <FileText className="h-3.5 w-3.5" />
              {project.quotation.quotationNumber}
            </span>
          )}
          {project.quotation && canOpenQuotation && (
            <Link
              href={`/dashboard/quotations/${project.quotation.id}`}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-l-ececea px-3 py-2 text-sm text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e"
            >
              <FileText className="h-3.5 w-3.5" />
              {project.quotation.quotationNumber}
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>

        {/* Origin — inherited from the quotation this project came from */}
        <div className="mt-3">
          {project.quotation ? (
            project.quotation.reference ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-s-f1f1ef px-2.5 py-1 text-xs font-medium text-i-3e7a2e">
                <UserPlus className="h-3.5 w-3.5" />
                Referred by {project.quotation.reference}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-s-f1f1ef px-2.5 py-1 text-xs font-medium text-i-6e6e6b">
                <UserRound className="h-3.5 w-3.5" />
                Direct client
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-s-f1f1ef px-2.5 py-1 text-xs font-medium text-i-6e6e6b">
              <UserRound className="h-3.5 w-3.5" />
              Added directly — no quotation
            </span>
          )}
        </div>

        {/* Meta */}
        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-l-f1f1ef pt-4">
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-i-8a8a87">
              <CalendarDays className="h-3 w-3" /> Start
            </dt>
            <dd className="mt-0.5 text-sm text-i-1f1f1e">{formatDate(project.startDate)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-xs text-i-8a8a87">
              <CheckCircle2 className="h-3 w-3" /> Progress
            </dt>
            <dd className="mt-0.5 text-sm tabular-nums text-i-1f1f1e">
              {done}/{project.tasks.length} · {pct}%
            </dd>
          </div>
        </dl>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-s-f1f1ef">
          <div className="h-full rounded-full bg-s-2a2a29 transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {/* ------------------------------------------------------- pipeline */}
      <Card title="Stage">
        <div className="flex flex-wrap gap-2 p-5">
          {PROJECT_STATUSES.map((s) => {
            const isCurrent = project.status === s
            const index = PROJECT_STATUSES.indexOf(s)
            const currentIndex = PROJECT_STATUSES.indexOf(project.status)
            const isPast = index < currentIndex

            return (
              <button
                key={s}
                type="button"
                disabled={!canManage || pending || isCurrent}
                onClick={() => run(() => updateProjectStatus({ id: project.id, status: s }))}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  isCurrent
                    ? 'bg-s-1f1f1e text-white'
                    : isPast
                      ? 'bg-s-e3f4dc text-i-3e7a2e hover:bg-s-d3ebc9'
                      : 'border border-l-ececea text-i-6e6e6b hover:border-l-d6d6d3 hover:text-i-3e7a2e'
                } ${!canManage || isCurrent ? 'cursor-default' : ''} disabled:opacity-100`}
              >
                {STATUS_LABEL[s]}
              </button>
            )
          })}
        </div>
        {!canManage && (
          <p className="border-t border-l-f1f1ef px-5 py-2.5 text-xs text-i-8a8a87">
            Only an Admin can move a project between stages.
          </p>
        )}
      </Card>

      {/* ----------------------------------------------------------- tasks */}
      <Card
        title="Tasks"
        count={project.tasks.length}
        action={
          project.tasks.length > 0 && (
            <Chip
              active={doneOnly}
              count={done}
              onClick={() => (doneOnly ? clearDoneFilter() : setDoneOnly(true))}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Done only
            </Chip>
          )
        }
      >
        {doneOnly && (
          <div className="flex flex-col gap-2 border-b border-l-f1f1ef bg-s-fbfbfa px-5 py-3 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="text-xs text-i-6e6e6b">Completed between</span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={doneFrom}
                max={doneTo || undefined}
                onChange={(e) => setDoneFrom(e.target.value)}
                aria-label="Completed from"
                className={`${field} h-[32px] min-w-0 flex-1 py-1 text-xs sm:w-[150px] sm:flex-none`}
              />
              <span className="text-xs text-i-8a8a87">to</span>
              <input
                type="date"
                value={doneTo}
                min={doneFrom || undefined}
                onChange={(e) => setDoneTo(e.target.value)}
                aria-label="Completed to"
                className={`${field} h-[32px] min-w-0 flex-1 py-1 text-xs sm:w-[150px] sm:flex-none`}
              />
            </div>
            <div className="flex items-center justify-between gap-2 sm:ml-auto">
              <span className="text-xs text-i-8a8a87">
                {shownTasks.length} {shownTasks.length === 1 ? 'task' : 'tasks'}
              </span>
              <button
                type="button"
                onClick={clearDoneFilter}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-i-6e6e6b transition hover:bg-s-f1f1ef hover:text-i-1f1f1e"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            </div>
          </div>
        )}

        {project.tasks.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-i-8a8a87">No tasks yet.</p>
        ) : rangeBackwards ? (
          <p className="px-5 py-8 text-center text-xs text-i-c2413a">The From date is after the To date.</p>
        ) : shownTasks.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-i-8a8a87">
            {doneFrom || doneTo ? 'No tasks were completed in those dates.' : 'No tasks are done yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-l-f1f1ef">
            {shownTasks.map((t) => {
              const isMine = t.assignees.some((a) => a.id === currentUserId)
              const canEditTask = canManage || isMine
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      t.priority === 'HIGH' ? 'bg-s-c2413a'
                        : t.priority === 'MEDIUM' ? 'bg-s-e0a040' : 'bg-s-c9c9c6'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/dashboard/tasks?task=${t.id}`}
                      className={`block truncate text-sm transition hover:text-i-3e7a2e ${
                        t.status === 'DONE' ? 'text-i-8a8a87 line-through' : 'text-i-1f1f1e'
                      }`}
                    >
                      {t.title}
                    </Link>
                    <p className="text-xs text-i-8a8a87">
                      {t.assignees.length === 0
                        ? 'Unassigned'
                        : t.assignees.map((a) => a.name).join(', ')}
                      {t.dueDate && ` · due ${formatDate(t.dueDate)}`}
                      {t.status === 'DONE' && t.completedAt && ` · done ${formatDate(t.completedAt)}`}
                    </p>
                  </div>

                  <AssigneePicker
                    selected={t.assignees.map((a) => a.id)}
                    options={assignableUsers}
                    currentUserId={currentUserId}
                    disabled={pending}
                    onChange={(ids) => run(() => setTaskAssignees({ id: t.id, assigneeIds: ids }))}
                  />

                  {canEditTask ? (
                    <SearchableSelect
                      value={t.status}
                      disabled={pending}
                      ariaLabel={`Status of ${t.title}`}
                      onChange={(v) => run(() => updateTaskStatus({ id: t.id, status: v as TaskStatus }))}
                      className="py-1 text-xs"
                      options={TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABEL[s] }))}
                    />
                  ) : (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TASK_STATUS_STYLE[t.status]}`}>
                      {TASK_STATUS_LABEL[t.status]}
                    </span>
                  )}

                  {canManage && (
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={`Delete ${t.title}`}
                      onClick={() => {
                        if (!window.confirm(`Delete "${t.title}"? This cannot be undone.`)) return
                        run(() => deleteTask(t.id))
                      }}
                      className="rounded p-1.5 text-i-c9c9c6 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {canManage && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!newTask.trim()) return
              if (newTaskAssignees.length === 0) {
                return setError('Pick at least one person to do this task.')
              }
              run(async () => {
                const r = await createTask({
                  projectId: project.id,
                  title: newTask.trim(),
                  priority: 'MEDIUM',
                  assigneeIds: newTaskAssignees,
                })
                if (r.success) {
                  setNewTask('')
                  setNewTaskAssignees([])
                }
                return r
              })
            }}
            className="flex flex-wrap gap-2 border-t border-l-f1f1ef px-5 py-3.5"
          >
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add a task…"
              className={`${field} w-full min-w-0 sm:w-auto sm:flex-1`}
            />
            <AssigneePicker
              searchFrom={2}
              selected={newTaskAssignees}
              options={assignableUsers}
              currentUserId={currentUserId}
              disabled={pending}
              onChange={setNewTaskAssignees}
            />
            <button
              type="submit"
              disabled={pending}
              className="ml-auto flex items-center gap-1.5 rounded-lg border border-l-ececea px-3 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e disabled:opacity-60 sm:ml-0"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>
        )}
      </Card>

      {/* ------------------------------------------------------- revisions */}
      {project.revisions.length > 0 && (
        <Card title="Revisions" count={project.revisions.length}>
          <ul className="divide-y divide-l-f1f1ef">
            {project.revisions.map((r) => {
              const atLimit = r.revisionNumber >= r.revisionLimit
              return (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <RefreshCw className={`h-4 w-4 shrink-0 ${atLimit ? 'text-i-c2413a' : 'text-i-c9c9c6'}`} />
                  <p className="min-w-0 flex-1 truncate text-sm text-i-1f1f1e">{r.itemType}</p>
                  <span className={`text-xs tabular-nums ${atLimit ? 'font-medium text-i-c2413a' : 'text-i-8a8a87'}`}>
                    {r.revisionNumber} of {r.revisionLimit}
                    {atLimit && ' · limit reached'}
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {/* ------------------------------------------------------- approvals */}
      {project.approvals.length > 0 && (
        <Card title="Client approvals" count={project.approvals.length}>
          <ul className="divide-y divide-l-f1f1ef">
            {project.approvals.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-i-1f1f1e">{a.itemType}</p>
                  {a.notes && <p className="truncate text-xs text-i-8a8a87">{a.notes}</p>}
                </div>
                <span className="shrink-0 text-xs text-i-8a8a87">
                  {a.reviewedAt ? formatDate(a.reviewedAt) : 'Awaiting review'}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    a.status === 'APPROVED'
                      ? 'bg-s-e3f4dc text-i-3e7a2e'
                      : a.status === 'CHANGES_REQUESTED'
                        ? 'bg-s-fbe3e1 text-i-c2413a'
                        : 'bg-s-f1f1ef text-i-6e6e6b'
                  }`}
                >
                  {a.status.replace('_', ' ').toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="px-1 text-xs text-i-8a8a87">
        Created {formatDate(project.createdAt)} by {project.createdByName}
      </p>

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}
    </div>
  )
}
