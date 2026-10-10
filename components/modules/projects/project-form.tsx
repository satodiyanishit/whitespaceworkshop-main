'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import type { ProjectType } from '@prisma/client'
import { createProject, updateProject } from '@/lib/actions/projects'
import { useFormDraft } from '@/lib/use-form-draft'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { PROJECT_TYPES, TYPE_LABEL } from './badges'

const field =
  'w-full rounded-lg border border-[#E8E5DC] bg-white px-3 py-2 text-sm text-[#26251F] outline-none transition focus:border-[#C1502E] focus:ring-2 focus:ring-[#C1502E]/20'
const label = 'mb-1.5 block text-sm font-medium text-[#26251F]'

function toDateInput(value: Date | string) {
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export type ProjectDraft = {
  id: string
  title: string
  clientId: string
  type: ProjectType
  startDate: Date | string | null
}

/** Creates a project, or edits one when `initial` is given. */
export function ProjectForm({
  clients,
  initial,
  onClose,
}: {
  clients: { id: string; name: string; companyName: string | null }[]
  initial?: ProjectDraft
  onClose: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const first = useRef<HTMLInputElement>(null)

  // A new project keeps what was typed through a refresh; an edit starts
  // from the saved values.
  const { values, update, clear } = useFormDraft(initial ? null : 'project:new', {
    title: initial?.title ?? '',
    clientId: initial?.clientId ?? '',
    // No default — the type has to be chosen deliberately.
    type: (initial?.type ?? '') as ProjectType | '',
    startDate: initial?.startDate ? toDateInput(initial.startDate) : '',
  })
  const { title, clientId, type, startDate } = values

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

    if (title.trim().length < 2) return setError('Give the project a title.')
    if (!clientId) return setError('Choose a client.')
    if (!type) return setError('Choose the project type.')

    startTransition(async () => {
      const payload = {
        title: title.trim(),
        clientId,
        type,
        startDate: startDate ? new Date(startDate) : undefined,
      }

      const result = initial
        ? await updateProject({ id: initial.id, ...payload })
        : await createProject(payload)

      if (!result.success) return setError(result.error)
      clear()
      onClose()
      if ('project' in result && result.project) {
        router.push(`/dashboard/projects/${result.project.id}`)
      }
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
        aria-labelledby="project-form-title"
        className="w-full max-w-lg rounded-xl border border-[#E8E5DC] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#F1EFE8] px-5 py-3.5">
          <h2 id="project-form-title" className="text-sm font-medium text-[#26251F]">
            New project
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
            <label htmlFor="ptitle" className={label}>
              Title <span className="text-[#C1502E]">*</span>
            </label>
            <input
              id="ptitle" ref={first} value={title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder="e.g. Joshi Store Revamp"
              className={field}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pclient" className={label}>
                Client <span className="text-[#C1502E]">*</span>
              </label>
              <SearchableSelect
                id="pclient"
                value={clientId}
                onChange={(v) => update({ clientId: v })}
                placeholder="Select a client…"
                searchFrom={2}
                options={clients.map((c) => ({
                  value: c.id,
                  label: c.companyName || c.name,
                  hint: c.companyName ? c.name : undefined,
                }))}
              />
            </div>
            <div>
              <label htmlFor="ptype" className={label}>
                Type <span className="text-[#C1502E]">*</span>
              </label>
              <SearchableSelect
                id="ptype"
                value={type}
                onChange={(v) => update({ type: v as ProjectType })}
                placeholder="Select a type…"
                searchFrom={2}
                options={PROJECT_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
              />

            </div>
          </div>

          <div>
            <label htmlFor="pstart" className={label}>
              Start date <span className="font-normal text-[#8A8778]">(optional)</span>
            </label>
            <input id="pstart" type="date" value={startDate} onChange={(e) => update({ startDate: e.target.value })} className={field} />
          </div>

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
              {pending ? 'Saving…' : initial ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
