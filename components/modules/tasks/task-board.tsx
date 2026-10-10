'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, CheckSquare, GripVertical, Pencil, Trash2 } from 'lucide-react'
import type { Priority, ProjectType, Role, TaskStatus } from '@prisma/client'
import { updateTaskStatus, setTaskAssignees, deleteTask } from '@/lib/actions/tasks'
import { TaskForm } from './task-form'
import { AssigneePicker } from './assignee-picker'
import { PROJECT_TYPES, TYPE_LABEL } from '@/components/modules/projects/badges'
import { SearchableSelect } from '@/components/ui/searchable-select'

type ServiceOption = { id: string; name: string; description: string | null }

type Task = {
  id: string
  title: string
  status: TaskStatus
  priority: Priority
  dueDate: Date | string | null
  projectId: string
  projectTitle: string
  assignees: { id: string; name: string }[]
}

const COLUMNS: { status: TaskStatus; label: string; accent: string }[] = [
  { status: 'TODO', label: 'To do', accent: 'bg-[#C9C6B8]' },
  { status: 'IN_PROGRESS', label: 'In progress', accent: 'bg-[#3B6CA8]' },
  { status: 'REVIEW', label: 'Review', accent: 'bg-[#A87A2E]' },
  { status: 'DONE', label: 'Done', accent: 'bg-[#3F7A50]' },
]

const PRIORITY_DOT: Record<Priority, string> = {
  HIGH: 'bg-[#C1443B]',
  MEDIUM: 'bg-[#D89B3C]',
  LOW: 'bg-[#C9C6B8]',
}

export function TaskBoard({
  tasks,
  projects,
  assignableUsers,
  services,
  canAssign,
  canDelete,
  currentUserId,
  activeType,
  onlyMine,
  sort,
  activeAssignee,
  showAssigneeFilter,
}: {
  tasks: Task[]
  projects: { id: string; title: string; clientName: string }[]
  assignableUsers: { id: string; name: string; role: Role }[]
  services: ServiceOption[]
  /** Hand a task to someone else — everyone can. */
  canAssign: boolean
  /** Delete a task — Admins and above only. */
  canDelete: boolean
  currentUserId: string
  /** Project type the board is filtered to, if any. */
  activeType: ProjectType | null
  onlyMine: boolean
  sort: string
  /** A team member's id, 'unassigned', or null for everyone. */
  activeAssignee: string | null
  showAssigneeFilter: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null)

  function move(taskId: string, status: TaskStatus) {
    const task = tasks.find((t) => t.id === taskId)
    if (!task || task.status === status) return

    setError(null)
    startTransition(async () => {
      try {
        const result = await updateTaskStatus({ id: taskId, status })
        if (!result.success) return setError(result.error ?? 'Could not move that task.')
        router.refresh()
      } catch {
        setError('Could not move that task. Refresh the page and try again.')
      }
    })
  }

  function reassign(taskId: string, assigneeIds: string[]) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await setTaskAssignees({ id: taskId, assigneeIds })
        if (!result.success) return setError(result.error ?? 'Could not reassign that task.')
        router.refresh()
      } catch {
        setError('Could not reassign that task. Refresh the page and try again.')
      }
    })
  }

  function remove(task: Task) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return
    setError(null)
    startTransition(async () => {
      try {
        const result = await deleteTask(task.id)
        if (!result.success) return setError(result.error ?? 'Could not delete that task.')
        router.refresh()
      } catch {
        setError('Could not delete that task. Refresh the page and try again.')
      }
    })
  }

  /** Filters live in the URL, so a filtered board can be bookmarked. */
  function filterHref(next: {
    type?: ProjectType | null
    mine?: boolean
    sort?: string
    assignee?: string | null
  }) {
    const params = new URLSearchParams()
    const type = next.type === undefined ? activeType : next.type
    const sortValue = next.sort === undefined ? sort : next.sort
    // "Only mine" and a named person are the same filter, so setting either
    // one clears the other instead of narrowing to nothing.
    const mine = next.assignee ? false : next.mine === undefined ? onlyMine : next.mine
    const assignee =
      next.mine === true ? null : next.assignee === undefined ? activeAssignee : next.assignee

    if (type) params.set('type', type)
    if (mine) params.set('mine', '1')
    if (assignee) params.set('assignee', assignee)
    if (sortValue && sortValue !== 'created') params.set('sort', sortValue)
    const qs = params.toString()
    return qs ? `/dashboard/tasks?${qs}` : '/dashboard/tasks'
  }

  const field =
    'rounded-lg border border-[#E8E5DC] bg-white px-3 py-2 text-sm text-[#26251F] outline-none transition focus:border-[#C1502E] focus:ring-2 focus:ring-[#C1502E]/20'

  return (
    <div>
      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Project type — Architecture, Interior, Branding. */}
          <nav className="flex gap-1 rounded-lg border border-[#E8E5DC] bg-white p-1">
            {[{ value: null, label: 'All' }, ...PROJECT_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))].map(
              (tab) => {
                const isActive = activeType === tab.value
                return (
                  <Link
                    key={tab.label}
                    href={filterHref({ type: tab.value as ProjectType | null })}
                    className={`rounded-md px-3 py-1.5 text-sm transition ${
                      isActive
                        ? 'bg-[#26251F] font-medium text-white'
                        : 'text-[#6B6858] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {tab.label}
                  </Link>
                )
              }
            )}
          </nav>

          <Link
            href={filterHref({ mine: !onlyMine })}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
              onlyMine
                ? 'border-[#C1502E] bg-[#FAEDE8] text-[#C1502E]'
                : 'border-[#E8E5DC] bg-white text-[#6B6858] hover:border-[#C1502E]/40 hover:text-[#C1502E]'
            }`}
          >
            Only mine
          </Link>

          {showAssigneeFilter && (
            <div className="w-52">
              <SearchableSelect
                value={activeAssignee ?? ''}
                ariaLabel="Filter tasks by who they're assigned to"
                // Searching is the point of this one, so the box shows sooner
                // than the default of six options.
                searchFrom={4}
                onChange={(v) => router.push(filterHref({ assignee: v || null }))}
                emptyLabel="Assignee: everyone"
                options={[
                  { value: 'unassigned', label: 'Assignee: nobody yet' },
                  // Prefixed so the collapsed control still says what it is,
                  // the same way the sort control does.
                  ...assignableUsers.map((u) => ({ value: u.id, label: `Assignee: ${u.name}` })),
                ]}
              />
            </div>
          )}

          <div className="w-44">
            <SearchableSelect
              value={sort}
              ariaLabel="Sort tasks"
              onChange={(v) => router.push(filterHref({ sort: v }))}
              options={[
                { value: 'created', label: 'Sort: newest' },
                { value: 'priority', label: 'Sort: priority' },
                { value: 'assignee', label: 'Sort: assignee' },
              ]}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          disabled={projects.length === 0}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#C1502E] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#A8431F] disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          New task
        </button>
      </div>

      {/* Only truly empty when there's nothing to show and nothing to add to. */}
      {projects.length === 0 && tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#E8E5DC] bg-white py-16 text-center">
          <CheckSquare className="h-6 w-6 text-[#C9C6B8]" />
          <div>
            <p className="text-sm font-medium text-[#26251F]">No projects yet</p>
            <p className="mt-0.5 text-xs text-[#8A8778]">
              A task has to belong to a project, so create a project first.
            </p>
          </div>
          <Link
            href="/dashboard/projects"
            className="mt-1 rounded-lg bg-[#C1502E] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#A8431F]"
          >
            Go to Projects
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => {
            const items = tasks.filter((t) => t.status === col.status)
            const isOver = overColumn === col.status

            return (
              <section
                key={col.status}
                onDragOver={(e) => {
                  if (!dragId) return
                  e.preventDefault()
                  setOverColumn(col.status)
                }}
                onDragLeave={() => setOverColumn((c) => (c === col.status ? null : c))}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragId) move(dragId, col.status)
                  setDragId(null)
                  setOverColumn(null)
                }}
                className={`flex min-h-[140px] flex-col rounded-xl border bg-[#FAF9F6] transition ${
                  isOver ? 'border-[#C1502E] bg-[#FAEDE8]' : 'border-[#E8E5DC]'
                }`}
              >
                <header className="flex items-center gap-2 border-b border-[#E8E5DC] px-3.5 py-3">
                  <span className={`h-1.5 w-1.5 rounded-full ${col.accent}`} />
                  <h2 className="flex-1 text-sm font-medium text-[#26251F]">{col.label}</h2>
                  <span className="text-xs tabular-nums text-[#8A8778]">{items.length}</span>
                </header>

                <div className="flex-1 space-y-2 p-2.5">
                  {items.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#C9C6B8]">
                      {isOver ? 'Drop here' : 'Nothing here'}
                    </p>
                  ) : (
                    items.map((t) => {
                      const isMine = t.assignees.some((a) => a.id === currentUserId)

                      return (
                        <article
                          key={t.id}
                          className={`group rounded-lg border border-[#E8E5DC] bg-white p-3 transition ${
                            dragId === t.id ? 'opacity-40' : 'hover:border-[#C1502E]/40'
                          }`}
                        >
                          <div className="mb-1.5 flex items-start gap-2">
                            {/* Drag lives on the handle so the card body stays clickable. */}
                            <span
                              draggable
                              onDragStart={(e) => {
                                setDragId(t.id)
                                e.dataTransfer.effectAllowed = 'move'
                                e.dataTransfer.setData('text/plain', t.id)
                              }}
                              onDragEnd={() => {
                                setDragId(null)
                                setOverColumn(null)
                              }}
                              aria-label={`Drag ${t.title}`}
                              className="mt-0.5 shrink-0 cursor-grab text-[#C9C6B8] transition hover:text-[#8A8778] active:cursor-grabbing"
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>

                            <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${PRIORITY_DOT[t.priority]}`} />

                            <Link
                              href={`/dashboard/tasks/${t.id}`}
                              draggable={false}
                              className={`flex-1 text-sm transition hover:text-[#C1502E] ${
                                t.status === 'DONE' ? 'text-[#8A8778] line-through' : 'text-[#26251F]'
                              }`}
                            >
                              {t.title}
                            </Link>
                          </div>

                          <div className="mb-1.5 flex items-center gap-2">
                            <Link
                              href={`/dashboard/projects/${t.projectId}`}
                              draggable={false}
                              className="min-w-0 flex-1 truncate text-xs text-[#8A8778] transition hover:text-[#C1502E]"
                            >
                              {t.projectTitle}
                            </Link>

                            <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                              <Link
                                href={`/dashboard/tasks/${t.id}?edit=1`}
                                draggable={false}
                                aria-label={`Edit ${t.title}`}
                                className="rounded p-1 text-[#C9C6B8] transition hover:bg-[#FAF9F6] hover:text-[#C1502E]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Link>
                              {canDelete && (
                                <button
                                  type="button"
                                  disabled={pending}
                                  aria-label={`Delete ${t.title}`}
                                  onClick={() => remove(t)}
                                  className="rounded p-1 text-[#C9C6B8] transition hover:bg-[#FBEAE6] hover:text-[#C1443B] disabled:opacity-40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </span>
                          </div>

                          <div className="mt-2.5 space-y-1.5 border-t border-[#F1EFE8] pt-2.5">
                            {canAssign ? (
                              <AssigneePicker
                                selected={t.assignees.map((a) => a.id)}
                                options={assignableUsers}
                                currentUserId={currentUserId}
                                disabled={pending}
                                onChange={(ids) => reassign(t.id, ids)}
                              />
                            ) : (
                              <span className={`text-xs ${isMine ? 'font-medium text-[#C1502E]' : 'text-[#8A8778]'}`}>
                                {t.assignees.length === 0
                                  ? 'Unassigned'
                                  : t.assignees.map((a) => a.name).join(', ')}
                              </span>
                            )}

                          </div>

                          {/* Keyboard/touch fallback — dragging alone isn't enough. */}
                          <SearchableSelect
                            value={t.status}
                            disabled={pending}
                            ariaLabel={`Stage of ${t.title}`}
                            onChange={(v) => move(t.id, v as TaskStatus)}
                            className="mt-2 px-1.5 py-1 text-xs"
                            options={COLUMNS.map((c) => ({ value: c.status, label: c.label }))}
                          />
                        </article>
                      )
                    })
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-[#FBEAE6] px-3.5 py-2.5 text-sm text-[#C1443B]">
          {error}
        </p>
      )}

      {formOpen && (
        <TaskForm
          projects={projects}
          assignableUsers={assignableUsers}
          services={services}
          canAssign={canAssign}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  )
}
