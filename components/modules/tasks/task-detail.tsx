'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  FolderKanban, Building2, Clock, Pencil, Check, X, AlignLeft, Trash2,
} from 'lucide-react'
import type { Priority, ProjectStatus, ProjectType, Role, TaskStatus } from '@prisma/client'
import { updateTask, updateTaskStatus, setTaskAssignees, deleteTask } from '@/lib/actions/tasks'
import { AssigneePicker } from './assignee-picker'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { formatDate } from '@/lib/format'
import { TASK_STATUS_LABEL, TASK_STATUS_STYLE, TYPE_LABEL } from '../projects/badges'

export type TaskDetail = {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: Priority
  dueDate: Date | string | null
  createdAt: Date | string
  assignees: { id: string; name: string }[]
  project: {
    id: string
    title: string
    type: ProjectType
    status: ProjectStatus
    deadline: Date | string | null
    clientId: string
    clientName: string
  }
}

const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']
const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH']
const PRIORITY_LABEL: Record<Priority, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' }
const PRIORITY_STYLE: Record<Priority, string> = {
  HIGH: 'bg-s-fbe3e1 text-i-c2413a',
  MEDIUM: 'bg-s-fbf0d9 text-i-a9741c',
  LOW: 'bg-s-f1f1ef text-i-6e6e6b',
}

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'

export function TaskDetailView({
  task, canAssign, canDelete, isMine, assignableUsers, startEditing = false, onDeleted,
}: {
  task: TaskDetail
  /** Hand a task to someone else — everyone can. */
  canAssign: boolean
  /** Delete a task — Admins and above only. */
  canDelete: boolean
  isMine: boolean
  assignableUsers: { id: string; name: string; role: Role }[]
  /** Set by ?edit=1 so the board's pencil opens straight into the form. */
  startEditing?: boolean
  /** Called once the task is in the recycle bin — the modal closes itself. */
  onDeleted?: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(startEditing)

  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [dueDate, setDueDate] = useState(
    task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : ''
  )

  // Whoever owns the task can edit its detail; so can any Admin.
  const canEdit = canDelete || isMine

  function run(fn: () => Promise<{ success: boolean; error?: string }>, after?: () => void) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await fn()
        if (!result.success) return setError(result.error ?? 'Something went wrong.')
        after?.()
        router.refresh()
      } catch {
        setError('That action could not be completed. Refresh the page and try again.')
      }
    })
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return setError('The task needs a title.')

    run(
      () =>
        updateTask({
          id: task.id,
          title: title.trim(),
          description: description.trim() || undefined,
          priority,
          dueDate: dueDate ? new Date(dueDate) : undefined,
        }),
      () => setEditing(false)
    )
  }

  function remove() {
    if (!window.confirm(`Delete "${task.title}"? It moves to the recycle bin.`)) return
    setError(null)
    startTransition(async () => {
      try {
        const result = await deleteTask(task.id)
        if (!result.success) return setError(result.error ?? 'Could not delete that task.')
        onDeleted?.()
        router.refresh()
      } catch {
        setError('Could not delete that task. Refresh the page and try again.')
      }
    })
  }

  const overdue =
    task.dueDate && task.status !== 'DONE' ? new Date(task.dueDate) < new Date() : false

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TASK_STATUS_STYLE[task.status]}`}>
            {TASK_STATUS_LABEL[task.status]}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${PRIORITY_STYLE[task.priority]}`}>
            {PRIORITY_LABEL[task.priority]} priority
          </span>
        </div>

        {editing ? (
          <form onSubmit={save} className="space-y-4">
            <div>
              <label htmlFor="etitle" className="mb-1.5 block text-sm font-medium text-i-1f1f1e">
                Title
              </label>
              <input id="etitle" value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
            </div>

            <div>
              <label htmlFor="edesc" className="mb-1.5 block text-sm font-medium text-i-1f1f1e">
                Description
              </label>
              <textarea
                id="edesc" rows={6} value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What exactly needs doing?"
                className={field}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="eprio" className="mb-1.5 block text-sm font-medium text-i-1f1f1e">Priority</label>
                <SearchableSelect
                  id="eprio"
                  value={priority}
                  onChange={(v) => setPriority(v as Priority)}
                  options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))}
                />
              </div>
              <div>
                <label htmlFor="edue" className="mb-1.5 block text-sm font-medium text-i-1f1f1e">Due date</label>
                <input id="edue" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={field} />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false)
                  setTitle(task.title)
                  setDescription(task.description ?? '')
                }}
                className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
              <button
                type="submit" disabled={pending}
                className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {pending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="text-xl font-medium tracking-tight text-i-1f1f1e">{task.title}</h1>
              <div className="flex shrink-0 items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={remove}
                    className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-c2413a/40 hover:text-i-c2413a disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>

            {/* Description — the point of the screen */}
            <div className="mt-4 border-t border-l-f1f1ef pt-4">
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-i-8a8a87">
                <AlignLeft className="h-3.5 w-3.5" />
                Description
              </h2>
              {task.description ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-i-1f1f1e">
                  {task.description}
                </p>
              ) : (
                <p className="text-sm text-i-8a8a87">
                  No description yet.
                  {canEdit && ' Use Edit to explain what needs doing.'}
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Controls */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="sstatus" className="mb-1.5 block text-xs font-medium text-i-8a8a87">Stage</label>
            {canEdit ? (
              <SearchableSelect
                id="sstatus"
                value={task.status}
                disabled={pending}
                onChange={(v) => run(() => updateTaskStatus({ id: task.id, status: v as TaskStatus }))}
                options={TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABEL[s] }))}
              />
            ) : (
              <p className="text-sm text-i-1f1f1e">{TASK_STATUS_LABEL[task.status]}</p>
            )}
          </div>

          <div>
            <label htmlFor="sassignee" className="mb-1.5 block text-xs font-medium text-i-8a8a87">Assignee</label>
            {canAssign ? (
              <AssigneePicker
                size="md"
                selected={task.assignees.map((a) => a.id)}
                options={assignableUsers}
                disabled={pending}
                onChange={(ids) => run(() => setTaskAssignees({ id: task.id, assigneeIds: ids }))}
              />
            ) : (
              <p className={`text-sm ${isMine ? 'font-medium text-i-3e7a2e' : 'text-i-1f1f1e'}`}>
                {task.assignees.length === 0
                  ? 'Unassigned'
                  : task.assignees.map((a) => a.name).join(', ')}
                {isMine && ' (you)'}
              </p>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-i-8a8a87">Due</p>
            <p className={`flex items-center gap-1.5 text-sm ${overdue ? 'font-medium text-i-c2413a' : 'text-i-1f1f1e'}`}>
              <Clock className="h-3.5 w-3.5" />
              {formatDate(task.dueDate)}
              {overdue && ' · overdue'}
            </p>
          </div>
        </div>

      </div>

      {/* Context */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff">
        <div className="border-b border-l-f1f1ef px-5 py-3.5">
          <h2 className="text-sm font-medium text-i-1f1f1e">Belongs to</h2>
        </div>
        <div className="divide-y divide-l-f1f1ef">
          <Link
            href={`/dashboard/projects/${task.project.id}`}
            className="flex items-center gap-3 px-5 py-3 transition hover:bg-s-f7f7f6"
          >
            <FolderKanban className="h-4 w-4 shrink-0 text-i-c9c9c6" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-i-1f1f1e">{task.project.title}</p>
              <p className="text-xs text-i-8a8a87">
                {TYPE_LABEL[task.project.type]} · {task.project.status.toLowerCase()}
                {task.project.deadline && ` · due ${formatDate(task.project.deadline)}`}
              </p>
            </div>
          </Link>
          <Link
            href={`/dashboard/clients/${task.project.clientId}`}
            className="flex items-center gap-3 px-5 py-3 transition hover:bg-s-f7f7f6"
          >
            <Building2 className="h-4 w-4 shrink-0 text-i-c9c9c6" />
            <p className="min-w-0 flex-1 truncate text-sm text-i-1f1f1e">{task.project.clientName}</p>
          </Link>
        </div>
      </div>

      <p className="px-1 text-xs text-i-8a8a87">Created {formatDate(task.createdAt)}</p>

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}
    </div>
  )
}
