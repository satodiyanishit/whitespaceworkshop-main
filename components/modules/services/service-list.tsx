'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Pencil, Layers, Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import { createService, updateService, deleteService } from '@/lib/actions/services'
import { formatDateShort, inrExact } from '@/lib/format'
import { useFormDraft } from '@/lib/use-form-draft'

type Service = {
  id: string
  name: string
  description: string | null
  isActive: boolean
  createdAt: Date | string
  taskCount: number
  /** Quotation and invoice lines. */
  quotationCount: number
  unit: string | null
  category: string | null
  /** Null unless the viewer may see rates. */
  defaultRate: number | null
}

type FormValues = { name: string; description: string; unit: string; category: string; defaultRate: string }
const EMPTY: FormValues = { name: '', description: '', unit: '', category: '', defaultRate: '' }

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

export function ServiceList({
  services,
  canManage,
  showRates = false,
}: {
  services: Service[]
  canManage: boolean
  /** Super Admin: default rates for quotation and invoice lines. */
  showRates?: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  // null = form closed, 'new' = creating, otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null)

  // A new service keeps what was typed across a refresh. An edit starts from
  // the saved values every time, and is held separately so that opening an
  // edit never overwrites the half-typed new service.
  const draft = useFormDraft<FormValues>('service:new', EMPTY)
  const [edit, setEdit] = useState<FormValues>(EMPTY)

  const isNew = editing === 'new'
  const values = isNew ? draft.values : edit
  const { name, description } = values

  function setField(patch: Partial<FormValues>) {
    if (isNew) return draft.update(patch)
    setEdit((current) => ({ ...current, ...patch }))
  }

  function openForm(service?: Service) {
    setError(null)
    setEditing(service?.id ?? 'new')
    setEdit({
      name: service?.name ?? '',
      description: service?.description ?? '',
      unit: service?.unit ?? '',
      category: service?.category ?? '',
      defaultRate: service?.defaultRate != null ? String(service.defaultRate) : '',
    })
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) return setError('Give the service a name.')

    const rate = values.defaultRate.trim() === '' ? null : Number(values.defaultRate.replace(/,/g, ''))
    if (rate !== null && !Number.isFinite(rate)) return setError('The rate must be a number.')
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      unit: values.unit,
      category: values.category,
      ...(showRates ? { defaultRate: rate } : {}),
    }

    startTransition(async () => {
      const result =
        editing === 'new'
          ? await createService(payload)
          : await updateService({ id: editing!, ...payload })

      if (!result.success) return setError(result.error)
      if (editing === 'new') draft.clear()
      setEditing(null)
      router.refresh()
    })
  }

  function remove(service: Service) {
    const used = [
      service.taskCount > 0
        ? `${service.taskCount} task${service.taskCount === 1 ? '' : 's'}`
        : null,
      service.quotationCount > 0
        ? `${service.quotationCount} quotation/invoice line${service.quotationCount === 1 ? '' : 's'}`
        : null,
    ]
      .filter(Boolean)
      .join(' and ')

    // The server refuses this too — saying so here saves a round trip.
    if (used) {
      return setError(
        `“${service.name}” is used by ${used}, so it can’t be deleted. Retire it instead — it disappears from the pickers and those records keep reading correctly.`
      )
    }
    if (!window.confirm(`Delete “${service.name}”? It moves to the recycle bin.`)) return

    setError(null)
    startTransition(async () => {
      try {
        const result = await deleteService(service.id)
        if (!result.success) return setError(result.error)
        router.refresh()
      } catch {
        setError('Could not delete that service. Refresh the page and try again.')
      }
    })
  }

  function toggleActive(service: Service) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await updateService({ id: service.id, isActive: !service.isActive })
        if (!result.success) return setError(result.error)
        router.refresh()
      } catch {
        setError('Could not update that service. Refresh the page and try again.')
      }
    })
  }

  return (
    <div className="space-y-4">
      {canManage && editing === null && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => openForm()}
            className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
          >
            <Plus className="h-4 w-4" />
            New service
          </button>
        </div>
      )}

      {canManage && editing !== null && (
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-l-ececea bg-s-ffffff p-5">
          <h2 className="text-sm font-medium text-i-1f1f1e">
            {editing === 'new' ? 'New service' : 'Edit service'}
          </h2>
          <div>
            <label htmlFor="sname" className={label}>
              Name <span className="text-i-3e7a2e">*</span>
            </label>
            <input
              id="sname"
              autoFocus
              value={name}
              onChange={(e) => setField({ name: e.target.value })}
              placeholder="e.g. Monthly social media calendar"
              className={field}
            />
          </div>
          <div>
            <label htmlFor="sdesc" className={label}>
              Description <span className="font-normal text-i-8a8a87">(optional)</span>
            </label>
            <textarea
              id="sdesc"
              rows={3}
              value={description}
              onChange={(e) => setField({ description: e.target.value })}
              placeholder="What's included — this is copied onto quotation lines."
              className={field}
            />
          </div>
          <div className={`grid gap-4 ${showRates ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {showRates && (
              <div>
                <label htmlFor="srate" className={label}>Default rate (₹)</label>
                <input id="srate" inputMode="decimal" value={values.defaultRate} onChange={(e) => setField({ defaultRate: e.target.value })} className={`${field} tabular-nums`} />
              </div>
            )}
            <div>
              <label htmlFor="sunit" className={label}>Unit</label>
              <input id="sunit" value={values.unit} onChange={(e) => setField({ unit: e.target.value })} placeholder="nos, sq. ft., month" className={field} />
            </div>
            <div>
              <label htmlFor="scat" className={label}>Category</label>
              <input id="scat" value={values.category} onChange={(e) => setField({ category: e.target.value })} placeholder="Branding, Interior…" className={field} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60"
            >
              {pending ? 'Saving…' : editing === 'new' ? 'Create service' : 'Save changes'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      {services.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-l-ececea bg-s-ffffff py-16 text-center">
          <Layers className="h-6 w-6 text-i-c9c9c6" />
          <div>
            <p className="text-sm font-medium text-i-1f1f1e">No services yet</p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              {canManage
                ? 'Add the work you offer repeatedly so it can be picked on tasks and quotations.'
                : 'An Admin hasn’t added any services yet.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-l-ececea bg-s-ffffff">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-l-f1f1ef text-left text-xs text-i-8a8a87">
                <th className="px-5 py-2.5 font-medium">Service</th>
                {showRates && <th className="w-28 px-3 py-2.5 text-right font-medium">Rate</th>}
                <th className="w-20 px-3 py-2.5 text-right font-medium">Tasks</th>
                <th className="w-28 px-3 py-2.5 text-right font-medium">Doc lines</th>
                <th className="w-28 px-3 py-2.5 font-medium">Added</th>
                <th className="w-24 px-3 py-2.5 font-medium">Status</th>
                {canManage && <th className="w-28 px-3 py-2.5" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-l-f1f1ef">
              {services.map((s) => (
                <tr key={s.id} className={s.isActive ? '' : 'text-i-8a8a87'}>
                  <td className="px-5 py-3">
                    <p className={s.isActive ? 'font-medium text-i-1f1f1e' : 'font-medium'}>{s.name}</p>
                    {(s.category || s.unit) && (
                      <p className="mt-0.5 text-[11.5px] text-i-9a9a97">{[s.category, s.unit && `per ${s.unit}`].filter(Boolean).join(' · ')}</p>
                    )}
                    {s.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-i-8a8a87">{s.description}</p>
                    )}
                  </td>
                  {showRates && (
                    <td className="px-3 py-3 text-right tabular-nums">{s.defaultRate !== null ? inrExact(s.defaultRate) : '—'}</td>
                  )}
                  <td className="px-3 py-3 text-right tabular-nums">{s.taskCount}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{s.quotationCount}</td>
                  <td className="px-3 py-3 tabular-nums text-i-8a8a87">{formatDateShort(s.createdAt)}</td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        s.isActive ? 'bg-s-e3f4dc text-i-3e7a2e' : 'bg-s-f1f1ef text-i-8a8a87'
                      }`}
                    >
                      {s.isActive ? 'Active' : 'Retired'}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-3 py-3">
                      <span className="flex justify-end gap-0.5">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => openForm(s)}
                          aria-label={`Edit ${s.name}`}
                          className="rounded p-1.5 text-i-c9c9c6 transition hover:bg-s-f7f7f6 hover:text-i-3e7a2e disabled:opacity-40"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => toggleActive(s)}
                          aria-label={s.isActive ? `Retire ${s.name}` : `Restore ${s.name}`}
                          title={s.isActive ? 'Retire — hides it from pickers' : 'Restore'}
                          className="rounded p-1.5 text-i-c9c9c6 transition hover:bg-s-f7f7f6 hover:text-i-3e7a2e disabled:opacity-40"
                        >
                          {s.isActive ? (
                            <Archive className="h-3.5 w-3.5" />
                          ) : (
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => remove(s)}
                          aria-label={`Delete ${s.name}`}
                          title="Delete — only while nothing uses it"
                          className="rounded p-1.5 text-i-c9c9c6 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
