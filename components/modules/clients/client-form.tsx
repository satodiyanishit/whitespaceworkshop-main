'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useFormDraft } from '@/lib/use-form-draft'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { createClient, updateClient } from '@/lib/validations/clients'
import { motion } from 'motion/react'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'

export type ClientFormValues = {
  id?: string
  name: string
  companyName: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
}

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

/** Blank optional fields are sent as undefined rather than empty strings. */
function trimmed(value: string) {
  const v = value.trim()
  return v === '' ? undefined : v
}

export function ClientForm({
  initial,
  onClose,
}: {
  initial?: ClientFormValues
  onClose: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const firstField = useRef<HTMLInputElement>(null)

  const isEdit = Boolean(initial?.id)

  const { values, update, clear } = useFormDraft(isEdit ? null : 'client:new', {
    name: initial?.name ?? '',
    companyName: initial?.companyName ?? '',
    phone: initial?.phone ?? '',
    notes: initial?.notes ?? '',
  })
  const { name, companyName, phone, notes } = values

  useEffect(() => {
    firstField.current?.focus()
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.')
      return
    }

    startTransition(async () => {
      const payload = {
        name: name.trim(),
        companyName: trimmed(companyName),
        phone: trimmed(phone),
        notes: trimmed(notes),
      }

      const result = initial?.id
        ? await updateClient({ id: initial.id, ...payload })
        : await createClient(payload)

      if (!result.success) {
        setError(result.error)
        return
      }
      clear()
      onClose()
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
        aria-labelledby="client-form-title"
        className="w-full max-w-lg rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
          <h2 id="client-form-title" className="text-sm font-medium text-i-1f1f1e">
            {isEdit ? 'Edit client' : 'New client'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-i-8a8a87 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cname" className={label}>
                Name <span className="text-i-3e7a2e">*</span>
              </label>
              <input
                id="cname"
                ref={firstField}
                value={name}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="Contact person"
                className={field}
              />
            </div>
            <div>
              <label htmlFor="ccompany" className={label}>Company</label>
              <input
                id="ccompany"
                value={companyName}
                onChange={(e) => update({ companyName: e.target.value })}
                placeholder="Optional"
                className={field}
              />
            </div>
            <div>
              <label htmlFor="cphone" className={label}>Phone</label>
              <input
                id="cphone"
                value={phone}
                onChange={(e) => update({ phone: e.target.value })}
                className={field}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cnotes" className={label}>Notes</label>
            <textarea
              id="cnotes"
              rows={3}
              value={notes}
              onChange={(e) => update({ notes: e.target.value })}
              placeholder="Referral source, preferences, anything worth remembering…"
              className={field}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60"
            >
              {pending ? 'Saving…' : isEdit ? 'Save changes' : 'Create client'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
