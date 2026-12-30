'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ListTodo, Trash2, Check, Pencil, Clock, Calendar } from 'lucide-react'
import { setTodoDone, deleteTodo, createTodo } from '@/lib/actions/todos'
import { TodoForm, type TodoDraft } from './todo-form'
import type { Priority } from '@prisma/client'
import { Badge, Chip, daysFromToday, type Tone } from '@/components/ui/kit'
import { AnimatePresence, motion } from 'motion/react'
import { SPRING } from '@/components/ui/motion'

type Todo = {
  id: string
  name: string
  description: string | null
  deadline: Date | string
  hasTime: boolean
  priority: Priority
  isDone: boolean
  createdAt: Date | string
}

const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  HIGH: { label: 'High', tone: 'red' },
  MEDIUM: { label: 'Medium', tone: 'amber' },
  LOW: { label: 'Low', tone: 'neutral' },
}

/** "Today, 4:00 pm", "Yesterday", "13 Oct, 11:00 am". */
function dueLabel(t: Todo) {
  const d = new Date(t.deadline)
  const days = daysFromToday(d)
  const day =
    days === 0
      ? 'Today'
      : days === -1
        ? 'Yesterday'
        : days === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  if (!t.hasTime) return day
  return `${day}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}`
}

/** Past its deadline: the time if one was set, otherwise the whole day. */
function isOverdue(t: Todo) {
  return t.hasTime ? new Date(t.deadline).getTime() < Date.now() : daysFromToday(t.deadline) < 0
}

function dueTone(t: Todo): Tone {
  if (t.isDone) return 'green'
  if (isOverdue(t)) return 'red'
  return daysFromToday(t.deadline) === 0 ? 'amber' : 'neutral'
}

const GROUPS = [
  { id: 'overdue', label: 'Overdue', bg: 'bg-s-f6e4e1' },
  { id: 'today', label: 'Today', bg: 'bg-s-ededeb' },
  { id: 'upcoming', label: 'Upcoming', bg: 'bg-s-ededeb' },
  { id: 'done', label: 'Done', bg: 'bg-s-ddefd7' },
] as const

function groupOf(t: Todo): (typeof GROUPS)[number]['id'] {
  if (t.isDone) return 'done'
  if (isOverdue(t)) return 'overdue'
  return daysFromToday(t.deadline) === 0 ? 'today' : 'upcoming'
}

const input =
  'h-[34px] w-full rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-3 text-[13px] outline-none transition placeholder:text-i-9a9a97 focus:border-l-2a2a29'

/** Today as YYYY-MM-DD in the user's own timezone. */
function todayInputValue() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The side panel: name, deadline, priority — the description lives in the full form. */
function QuickAdd() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState('')
  const [date, setDate] = useState(todayInputValue)
  const [time, setTime] = useState('18:00')
  const [priority, setPriority] = useState<Priority>('MEDIUM')
  const [error, setError] = useState<string | null>(null)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('What needs doing?')
    if (!date) return setError('Choose a deadline.')
    const [y, m, d] = date.split('-').map(Number)
    const [hh, mm] = time ? time.split(':').map(Number) : [0, 0]
    startTransition(async () => {
      const result = await createTodo({
        name: name.trim(),
        deadline: new Date(y, m - 1, d, hh, mm),
        hasTime: Boolean(time),
        priority,
      })
      if (!result.success) return setError(result.error)
      setName('')
      router.refresh()
    })
  }

  return (
    <form
      onSubmit={submit}
      className="flex flex-[1_1_260px] flex-col gap-3 rounded-[14px] border border-l-ececea bg-s-ffffff p-4"
    >
      <h2 className="text-sm font-medium">Quick add</h2>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="What needs doing?"
        aria-label="What needs doing?"
        className={input}
      />
      <div className="flex gap-2">
        <label className={`${input} flex flex-1 items-center gap-1.5 text-[12.5px] text-i-5e5e5b`}>
          <Calendar className="h-[13px] w-[13px] shrink-0" />
          <input
            type="date"
            value={date}
            min={todayInputValue()}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Deadline date"
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </label>
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="Deadline time"
          className={`${input} w-[92px] text-[12.5px] text-i-5e5e5b`}
        />
      </div>
      <select
        value={priority}
        onChange={(e) => setPriority(e.target.value as Priority)}
        aria-label="Priority"
        className={`${input} text-[12.5px] text-i-5e5e5b`}
      >
        <option value="HIGH">High priority</option>
        <option value="MEDIUM">Medium priority</option>
        <option value="LOW">Low priority</option>
      </select>
      {error && <p className="text-xs text-i-c2413a">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="h-[34px] rounded-[9px] bg-s-2a2a29 text-[13px] text-white transition hover:bg-s-000000 disabled:opacity-60"
      >
        {pending ? 'Adding…' : 'Add to-do'}
      </button>
      <p className="text-xs leading-relaxed text-i-8a8a87">
        Your list is private. Super Admins are told once if a to-do passes its deadline unfinished.
      </p>
    </form>
  )
}

export function TodoList({
  todos,
  sort,
}: {
  todos: Todo[]
  sort: 'deadline' | 'priority'
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<TodoDraft | null>(null)

  function toggle(todo: Todo) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await setTodoDone(todo.id, !todo.isDone)
        if (!result.success) return setError(result.error)
        router.refresh()
      } catch {
        setError('Could not update that to-do. Refresh the page and try again.')
      }
    })
  }

  function remove(todo: Todo) {
    if (!window.confirm(`Delete "${todo.name}"? It moves to the recycle bin.`)) return
    setError(null)
    startTransition(async () => {
      try {
        const result = await deleteTodo(todo.id)
        if (!result.success) return setError(result.error)
        router.refresh()
      } catch {
        setError('Could not delete that to-do. Refresh the page and try again.')
      }
    })
  }

  function row(t: Todo) {
    const p = PRIORITY[t.priority]
    return (
      // Shared layoutId: ticking a to-do off glides it into the Done group.
      <motion.div
        key={t.id}
        layoutId={`todo-${t.id}`}
        layout="position"
        transition={SPRING}
        className={`group flex items-center gap-3 rounded-[10px] bg-s-ffffff px-3 py-[11px] shadow-[0_1px_2px_rgba(0,0,0,.04)] ${
          t.isDone ? 'opacity-60' : ''
        }`}
      >
        <button
          type="button"
          disabled={pending}
          onClick={() => toggle(t)}
          aria-label={t.isDone ? `Mark "${t.name}" as not done` : `Mark "${t.name}" as done`}
          className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition disabled:opacity-50 ${
            t.isDone
              ? 'border-l-3e9b47 bg-s-3e9b47 text-white'
              : 'border-l-c9c9c6 bg-s-ffffff text-transparent hover:border-l-3e9b47 hover:text-i-3e9b47'
          }`}
        >
          <Check className="h-[11px] w-[11px]" strokeWidth={3} />
        </button>

        <div className="min-w-0 flex-1">
          <div className={`text-[13.5px] ${t.isDone ? 'line-through' : ''}`}>{t.name}</div>
          {t.description && <div className="truncate text-xs text-i-9a9a97">{t.description}</div>}
        </div>

        <span className="flex shrink-0 items-center opacity-0 transition group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              setEditing({
                id: t.id,
                name: t.name,
                description: t.description,
                deadline: t.deadline,
                hasTime: t.hasTime,
                priority: t.priority,
              })
            }
            aria-label={`Edit ${t.name}`}
            className="rounded p-1 text-i-9a9a97 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e disabled:opacity-40"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => remove(t)}
            aria-label={`Delete ${t.name}`}
            className="rounded p-1 text-i-9a9a97 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </span>

        <Badge tone={p.tone} className="shrink-0">
          {p.label}
        </Badge>
        <Badge tone={dueTone(t)} className="min-w-24 shrink-0 justify-center tabular-nums">
          <Clock className="h-[11px] w-[11px]" />
          {dueLabel(t)}
        </Badge>
      </motion.div>
    )
  }

  const groups = GROUPS.map((g) => ({ ...g, items: todos.filter((t) => groupOf(t) === g.id) })).filter(
    (g) => g.items.length > 0
  )

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[12.5px] text-i-7a7a77">Sort</span>
        <Chip active={sort === 'deadline'} href="/dashboard/todos">
          Deadline
        </Chip>
        <Chip active={sort === 'priority'} href="/dashboard/todos?sort=priority">
          Priority
        </Chip>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="flex h-[30px] items-center rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-3 text-[12.5px] transition hover:border-l-d6d6d3"
        >
          New to-do with details
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-start gap-3.5">
        <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-3.5">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-l-dadad8 py-16 text-center">
              <ListTodo className="h-6 w-6 text-i-c9c9c6" />
              <div>
                <p className="text-sm font-medium">Nothing on your list</p>
                <p className="mt-0.5 text-xs text-i-8a8a87">Add a to-do with a deadline to get started.</p>
              </div>
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.id} className={`rounded-[14px] p-2 ${g.bg}`}>
                <header className="flex items-center gap-1.5 px-2 pb-2 pt-1">
                  <span className="text-[13.5px] font-medium">{g.label}</span>
                  <span className="rounded-md bg-s-e4e4e2 px-1.5 py-px text-[11px] tabular-nums text-i-5e5e5b">
                    {g.items.length}
                  </span>
                </header>
                <div className="flex flex-col gap-1.5">{g.items.map(row)}</div>
              </section>
            ))
          )}
        </div>

        <QuickAdd />
      </div>

      <AnimatePresence>
        {formOpen && <TodoForm onClose={() => setFormOpen(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {editing && <TodoForm initial={editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>
    </div>
  )
}
