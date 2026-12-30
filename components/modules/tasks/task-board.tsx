'use client'

import Link from 'next/link'
import { useCallback, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, SquareCheck, Pencil, Trash2, Clock, Search } from 'lucide-react'
import type { Priority, ProjectType, Role, TaskStatus } from '@prisma/client'
import { updateTaskStatus, deleteTask } from '@/lib/actions/tasks'
import { TaskForm } from './task-form'
import { TaskModal } from './task-modal'
import type { TaskDetail } from './task-detail'
import { PROJECT_TYPES, TYPE_LABEL } from '@/components/modules/projects/badges'
import { SearchableSelect } from '@/components/ui/searchable-select'
import {
  AvatarStack,
  Badge,
  Chip,
  ChipDivider,
  PriorityDot,
  daysFromToday,
  dueTone,
} from '@/components/ui/kit'
import { formatDateShort } from '@/lib/format'
import { TASK_SORTS, type TaskSort } from '@/lib/validations/task'
import { AnimatePresence, motion } from 'motion/react'
import { SPRING } from '@/components/ui/motion'

type ServiceOption = { id: string; name: string; description: string | null }

type Task = {
  id: string
  title: string
  status: TaskStatus
  priority: Priority
  dueDate: Date | string | null
  createdAt: Date | string
  projectId: string
  projectTitle: string
  projectType: ProjectType
  assignees: { id: string; name: string }[]
}

/** Each column's colour — the line across its top and its name pill. All taupe, to sit quietly in the warm theme. */
const COLUMNS: { status: TaskStatus; label: string; color: string }[] = [
  { status: 'TODO', label: 'To do', color: '#A39C90' },
  { status: 'IN_PROGRESS', label: 'In progress', color: '#A39C90' },
  { status: 'REVIEW', label: 'Review', color: '#A39C90' },
  { status: 'DONE', label: 'Done', color: '#A39C90' },
]

/** One-click filters over what's already on the board. Done tasks never count. */
const QUICK: { id: string; label: string; test: (t: Task) => boolean }[] = [
  { id: 'overdue', label: 'Overdue', test: (t) => !!t.dueDate && daysFromToday(t.dueDate) < 0 },
  { id: 'high', label: 'High priority', test: (t) => t.priority === 'HIGH' },
  {
    id: 'soon',
    label: 'Due in 3 days',
    test: (t) => !!t.dueDate && daysFromToday(t.dueDate) >= 0 && daysFromToday(t.dueDate) <= 3,
  },
]

const SORT_LABEL: Record<TaskSort, string> = {
  newest: 'Sort: Newest',
  oldest: 'Sort: Oldest',
  priority: 'Sort: Priority',
}
const PRIORITY_RANK: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }
const time = (d: Date | string) => new Date(d).getTime()
/** Priority sorts High → Low; tasks of equal priority stay newest first. */
const COMPARE: Record<TaskSort, (a: Task, b: Task) => number> = {
  newest: (a, b) => time(b.createdAt) - time(a.createdAt),
  oldest: (a, b) => time(a.createdAt) - time(b.createdAt),
  priority: (a, b) =>
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || time(b.createdAt) - time(a.createdAt),
}

/** Forces the shared select into the pill shape the filter row uses. */
const PILL_SELECT =
  'h-7! rounded-full! border-l-e2e2e0! py-0! pl-3! pr-2.5! text-[12.5px]! text-i-3a3a39! hover:border-l-d6d6d3!'

export function TaskBoard({
  tasks,
  projects,
  assignableUsers,
  services,
  canAssign,
  canDelete,
  activeType,
  onlyMine,
  activeAssignee,
  activeSort,
  showAssigneeFilter,
  currentUserId,
  openTask,
  openTaskEditing,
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
  /** A team member's id, 'unassigned', or null for everyone. */
  activeAssignee: string | null
  /** Order of the cards in every column; 'newest' is the default. */
  activeSort: TaskSort
  showAssigneeFilter: boolean
  /** The task named by ?task= in the URL, shown in the modal. */
  openTask: TaskDetail | null
  /** ?edit=1 — the modal opens straight into the edit form. */
  openTaskEditing: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null)
  const [quick, setQuick] = useState<string | null>(null)
  const [query, setQuery] = useState('')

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

  function remove(task: Task) {
    if (!window.confirm(`Delete "${task.title}"? It moves to the recycle bin.`)) return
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
    assignee?: string | null
    sort?: TaskSort
  }) {
    const params = new URLSearchParams()
    const type = next.type === undefined ? activeType : next.type
    // "Only mine" and a named person are the same filter, so setting either
    // one clears the other instead of narrowing to nothing.
    const mine = next.assignee ? false : next.mine === undefined ? onlyMine : next.mine
    const assignee =
      next.mine === true ? null : next.assignee === undefined ? activeAssignee : next.assignee

    if (type) params.set('type', type)
    if (mine) params.set('mine', '1')
    if (assignee) params.set('assignee', assignee)
    const sort = next.sort ?? activeSort
    if (sort !== 'newest') params.set('sort', sort)
    const qs = params.toString()
    return qs ? `/dashboard/tasks?${qs}` : '/dashboard/tasks'
  }

  /** The board as it is now, plus the task modal open on `id`. */
  function taskHref(id: string, edit = false) {
    const href = filterHref({})
    return `${href}${href.includes('?') ? '&' : '?'}task=${id}${edit ? '&edit=1' : ''}`
  }

  const closeTask = useCallback(() => {
    router.push(filterHref({}), { scroll: false })
    // filterHref only reads props, which this callback is rebuilt alongside.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, activeType, onlyMine, activeAssignee, activeSort])

  const open = tasks.filter((t) => t.status !== 'DONE')
  const quickDef = QUICK.find((q) => q.id === quick)
  const needle = query.trim().toLowerCase()
  const shown = tasks
    .filter(
      (t) =>
        (!quickDef || (t.status !== 'DONE' && quickDef.test(t))) &&
        (!needle ||
          t.title.toLowerCase().includes(needle) ||
          t.projectTitle.toLowerCase().includes(needle))
    )
    .sort(COMPARE[activeSort])

  return (
    <div className="flex flex-col gap-[18px]">
      {/* One row: quick filters, then mine / type / assignee, then search. */}
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK.map((q) => (
          <Chip
            key={q.id}
            dark
            active={quick === q.id}
            count={open.filter(q.test).length}
            onClick={() => setQuick((cur) => (cur === q.id ? null : q.id))}
          >
            {q.label}
          </Chip>
        ))}
        <ChipDivider />

        <Chip active={onlyMine} href={filterHref({ mine: !onlyMine })}>
          Only mine
        </Chip>

        <div className="w-36">
          <SearchableSelect
            value={activeType ?? ''}
            ariaLabel="Filter tasks by project type"
            className={PILL_SELECT}
            onChange={(v) => router.push(filterHref({ type: (v || null) as ProjectType | null }))}
            emptyLabel="All types"
            options={PROJECT_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
          />
        </div>

        {showAssigneeFilter && (
          <div className="w-48">
            <SearchableSelect
              value={activeAssignee ?? ''}
              ariaLabel="Filter tasks by who they're assigned to"
              searchFrom={4}
              className={PILL_SELECT}
              onChange={(v) => router.push(filterHref({ assignee: v || null }))}
              emptyLabel="Assignee: everyone"
              options={[
                { value: 'unassigned', label: 'Assignee: nobody yet' },
                ...assignableUsers.map((u) => ({ value: u.id, label: `Assignee: ${u.name}` })),
              ]}
            />
          </div>
        )}

        <span className="flex-1" />

        {/* Sort and search travel together, so a wrap never strands one. */}
        <div className="flex w-full items-center gap-1.5 sm:ml-auto sm:w-auto">
        <div className="w-[140px] shrink-0">
          <SearchableSelect
            value={activeSort}
            ariaLabel="Sort tasks"
            className={PILL_SELECT}
            onChange={(v) => router.push(filterHref({ sort: (v || 'newest') as TaskSort }))}
            options={TASK_SORTS.map((s) => ({ value: s, label: SORT_LABEL[s] }))}
          />
        </div>

        <label className="flex h-[30px] min-w-0 flex-1 items-center gap-1.5 sm:w-[180px] sm:flex-none rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-2.5 text-[12.5px] focus-within:border-l-2a2a29">
          <Search className="h-[13px] w-[13px] shrink-0 text-i-9a9a97" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find task"
            aria-label="Find task"
            className="w-full bg-transparent outline-none placeholder:text-i-9a9a97"
          />
        </label>
        </div>
      </div>

      {/* Only truly empty when there's nothing to show and nothing to add to. */}
      {projects.length === 0 && tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-l-dadad8 py-16 text-center">
          <SquareCheck className="h-6 w-6 text-i-c9c9c6" />
          <div>
            <p className="text-sm font-medium">No projects yet</p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              A task has to belong to a project, so create a project first.
            </p>
          </div>
          <Link
            href="/dashboard/projects"
            className="mt-1 rounded-[9px] bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
          >
            Go to Projects
          </Link>
        </div>
      ) : (
        // Phones: one column at a time, swiped sideways. Tablets: two columns
        // per row. Desktops: all four side by side, sharing the full width.
        <div className="-mx-4 snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4 pb-1.5 sm:-mx-1 sm:scroll-px-1 sm:px-1 md:mx-0 md:snap-none md:overflow-visible md:px-0">
          <div className="flex items-start gap-3 md:grid md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const items = shown.filter((t) => t.status === col.status)
              const isDone = col.status === 'DONE'
              const isOver = overColumn === col.status
              const high = items.filter((t) => t.priority === 'HIGH').length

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
                  style={{ borderTopColor: col.color }}
                  className={`flex w-[min(84vw,300px)] shrink-0 snap-start flex-col gap-2 rounded-[12px] border-t-[3px] bg-s-ededeb p-2 transition md:w-auto md:min-w-0 ${
                    isOver ? 'ring-2 ring-l-2a2a29/25' : ''
                  }`}
                >
                  <header className="flex items-center gap-1.5 whitespace-nowrap px-1.5 pb-0.5 pt-1">
                    <span
                      className="rounded-full px-2 py-px text-[11px] font-medium leading-[18px] text-i-1f1f1e"
                      // Same taupe as the line, at low opacity, so the name reads first.
                      style={{ background: `${col.color}40` }}
                    >
                      {col.label}
                    </span>
                    <span className="rounded-md bg-s-e0e0de px-1.5 text-[10.5px] leading-[18px] tabular-nums text-i-5e5e5b">
                      {items.length}
                    </span>
                    <span className="flex-1" />
                    {!isDone && high > 0 && <span className="text-[11.5px] text-i-8a8a87">{high} high</span>}
                    {col.status === 'TODO' && (
                      <button
                        type="button"
                        onClick={() => setFormOpen(true)}
                        disabled={projects.length === 0}
                        title={projects.length === 0 ? 'Create a project first' : 'New task'}
                        aria-label="New task"
                        className="flex h-5 w-5 items-center justify-center rounded-md bg-s-dcdcd9 text-i-3a3a39 transition hover:bg-s-cfcfcc disabled:opacity-50"
                      >
                        <Plus className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                    )}
                  </header>

                  {items.length === 0 && (
                    <p className="py-5 text-center text-xs text-i-9a9a97">
                      {isOver ? 'Drop here' : 'Nothing here'}
                    </p>
                  )}

                  {items.map((t) => (
                    // Same layoutId in every column: after a drop the card glides
                    // from where it was to its new column instead of jumping.
                    // The native drag stays on the <article>; motion only moves it.
                    <motion.div
                      key={t.id}
                      layoutId={`task-${t.id}`}
                      layout="position"
                      transition={SPRING}
                    >
                      <article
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
                        className={`group flex cursor-grab flex-col gap-[9px] rounded-[11px] px-3 py-[11px] transition active:cursor-grabbing ${
                          isDone
                            ? 'bg-s-ffffff/70 opacity-85'
                            : 'bg-s-ffffff shadow-[0_1px_2px_rgba(0,0,0,.05)] hover:shadow-[0_2px_8px_rgba(0,0,0,.08)]'
                        } ${dragId === t.id ? 'opacity-40' : ''}`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="mt-[7px] flex">
                            <PriorityDot priority={t.priority} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={taskHref(t.id)}
                              scroll={false}
                              draggable={false}
                              className="block text-[13.5px] font-medium leading-[1.35] transition hover:text-i-3e7a2e"
                            >
                              {t.title}
                            </Link>
                            <Link
                              href={`/dashboard/projects/${t.projectId}`}
                              draggable={false}
                              className="mt-px block truncate text-xs text-i-9a9a97 transition hover:text-i-3e7a2e"
                            >
                              {t.projectTitle}
                            </Link>
                          </div>

                          <span className="-mr-1 -mt-0.5 flex shrink-0 items-center opacity-0 transition group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
                            <Link
                              href={taskHref(t.id, true)}
                              scroll={false}
                              draggable={false}
                              aria-label={`Edit ${t.title}`}
                              className="rounded p-1 text-i-9a9a97 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Link>
                            {canDelete && (
                              <button
                                type="button"
                                disabled={pending}
                                aria-label={`Delete ${t.title}`}
                                onClick={() => remove(t)}
                                className="rounded p-1 text-i-9a9a97 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <AvatarStack people={t.assignees} />
                          <span className="text-[11.5px] text-i-9a9a97">{TYPE_LABEL[t.projectType]}</span>
                          <span className="flex-1" />
                          {t.dueDate && (
                            <Badge tone={dueTone(t.dueDate, isDone)} className="tabular-nums">
                              <Clock className="h-[11px] w-[11px]" />
                              {formatDateShort(t.dueDate)}
                            </Badge>
                          )}
                        </div>
                      </article>
                    </motion.div>
                  ))}
                </section>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      <AnimatePresence>
        {openTask && (
          <TaskModal
            task={openTask}
            startEditing={openTaskEditing}
            canAssign={canAssign}
            canDelete={canDelete}
            isMine={openTask.assignees.some((a) => a.id === currentUserId)}
            assignableUsers={assignableUsers}
            onClose={closeTask}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {formOpen && (
          <TaskForm
            projects={projects}
            assignableUsers={assignableUsers}
            services={services}
            canAssign={canAssign}
            onClose={() => setFormOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
