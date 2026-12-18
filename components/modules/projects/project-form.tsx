'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import type { ProjectType } from '@prisma/client'
import { createProject, updateProject } from '@/lib/actions/projects'
import { useFormDraft } from '@/lib/use-form-draft'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { PROJECT_TYPES, TYPE_LABEL } from './badges'
import { motion } from 'motion/react'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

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
    <motion.div
      {...MODAL_OVERLAY}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-s-overlay/40 p-4 sm:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        {...MODAL_PANEL}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-form-title"
        className="w-full max-w-lg rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
          <h2 id="project-form-title" className="text-sm font-medium text-i-1f1f1e">
            New project
          </h2>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="rounded p-1 text-i-8a8a87 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          <div>
            <label htmlFor="ptitle" className={label}>
              Title <span className="text-i-3e7a2e">*</span>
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
                Client <span className="text-i-3e7a2e">*</span>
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
                Type <span className="text-i-3e7a2e">*</span>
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
              Start date <span className="font-normal text-i-8a8a87">(optional)</span>
            </label>
            <input id="pstart" type="date" value={startDate} onChange={(e) => update({ startDate: e.target.value })} className={field} />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button" onClick={onClose}
              className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6"
            >
              Cancel
            </button>
            <button
              type="submit" disabled={pending}
              className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60"
            >
              {pending ? 'Saving…' : initial ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
