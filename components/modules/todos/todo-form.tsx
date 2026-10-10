'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import type { Priority } from '@prisma/client'
import { createTodo, updateTodo } from '@/lib/actions/todos'
import { formatDate } from '@/lib/format'
import { useFormDraft } from '@/lib/use-form-draft'
import { SearchableSelect } from '@/components/ui/searchable-select'

const field =
  'w-full rounded-lg border border-[#E8E5DC] bg-white px-3 py-2 text-sm text-[#26251F] outline-none transition focus:border-[#C1502E] focus:ring-2 focus:ring-[#C1502E]/20'
const label = 'mb-1.5 block text-sm font-medium text-[#26251F]'

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
]

/** Today as YYYY-MM-DD in the user's own timezone, for the date input's min. */
function todayInputValue() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function toDateInput(value: Date | string) {
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function toTimeInput(value: Date | string) {
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "2026-09-20" plus an optional "14:30" → local date/time. */
function parseDateTime(date: string, time: string) {
  const [y, m, d] = date.split('-').map(Number)
  if (!time) return new Date(y, m - 1, d)
  const [hh, mm] = time.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm)
}

export type TodoDraft = {
  id: string
  name: string
  description: string | null
  deadline: Date | string
  hasTime: boolean
  priority: Priority
}

/** Creates a todo, or edits one when `initial` is given. */
export function TodoForm({
  initial,
  onClose,
}: {
  initial?: TodoDraft
  onClose: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const first = useRef<HTMLInputElement>(null)

  // A new todo keeps what was typed if the page is refreshed; an edit starts
  // from the saved values every time.
  const { values, update, clear } = useFormDraft(initial ? null : 'todo:new', {
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    date: initial ? toDateInput(initial.deadline) : '',
    time: initial && initial.hasTime ? toTimeInput(initial.deadline) : '',
    priority: (initial?.priority ?? 'MEDIUM') as Priority,
  })
  const { name, description, date, time, priority } = values
  const [createdOn] = useState(() => new Date())

  useEffect(() => {
    first.current?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!name.trim()) return setError('Give the task a name.')
    if (!date) return setError('Choose a deadline.')

    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      deadline: parseDateTime(date, time),
      hasTime: Boolean(time),
      priority,
    }

    startTransition(async () => {
      const result = initial
        ? await updateTodo({ id: initial.id, ...payload })
        : await createTodo(payload)

      if (!result.success) return setError(result.error)
      clear()
      onClose()
      router.refresh()
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#1F1E1B]/40 p-4 sm:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="todo-form-title"
        className="w-full max-w-lg rounded-xl border border-[#E8E5DC] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#F1EFE8] px-5 py-3.5">
          <h2 id="todo-form-title" className="text-sm font-medium text-[#26251F]">
            {initial ? 'Edit task' : 'Create task'}
          </h2>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="rounded p-1 text-[#8A8778] transition hover:bg-[#FAF9F6] hover:text-[#26251F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          <div>
            <label htmlFor="todo-name" className={label}>
              Name <span className="text-[#C1502E]">*</span>
            </label>
            <input
              id="todo-name" ref={first} value={name}
              onChange={(e) => update({ name: e.target.value })}
              placeholder="e.g. Call vendor about tile samples"
              className={field}
            />
          </div>

          <div>
            <label htmlFor="todo-desc" className={label}>
              Description <span className="font-normal text-[#8A8778]">(optional)</span>
            </label>
            <textarea
              id="todo-desc" rows={3} value={description}
              onChange={(e) => update({ description: e.target.value })}
              placeholder="Any details you'll want to remember."
              className={field}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="todo-deadline" className={label}>
                Deadline <span className="text-[#C1502E]">*</span>
              </label>
              <input
                id="todo-deadline" type="date" value={date} min={initial ? undefined : todayInputValue()}
                onChange={(e) => update({ date: e.target.value })}
                className={field}
              />
            </div>

            <div>
              <label htmlFor="todo-time" className={label}>
                Time <span className="font-normal text-[#8A8778]">(optional)</span>
              </label>
              <input
                id="todo-time" type="time" value={time}
                onChange={(e) => update({ time: e.target.value })}
                className={field}
              />
            </div>

            <div>
              <label htmlFor="todo-priority" className={label}>Priority</label>
              <SearchableSelect
                id="todo-priority"
                value={priority}
                onChange={(v) => update({ priority: v as Priority })}
                options={PRIORITIES.map((p) => ({ value: p.value, label: p.label }))}
              />
            </div>
          </div>

          {!initial && (
            <p className="text-xs text-[#8A8778]">
              Created on {formatDate(createdOn)} — filled in automatically.
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-[#FBEAE6] px-3.5 py-2.5 text-sm text-[#C1443B]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button" onClick={onClose}
              className="rounded-lg border border-[#E8E5DC] px-3.5 py-2 text-sm font-medium text-[#6B6858] transition hover:bg-[#FAF9F6]"
            >
              Cancel
            </button>
            <button
              type="submit" disabled={pending}
              className="rounded-lg bg-[#C1502E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#A8431F] disabled:opacity-60"
            >
              {pending ? 'Saving…' : initial ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
