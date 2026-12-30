'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { createService } from '@/lib/actions/services'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'
import type { EditorService } from '@/lib/actions/billing'

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

/** "+ Add service" from inside the document editor; the new one is picked at once. */
export function ServiceQuickForm({
  onClose,
  onSaved,
}: {
  onClose: () => void
  onSaved: (service: EditorService) => void
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [v, setV] = useState({ name: '', description: '', defaultRate: '', unit: '', category: '' })
  const first = useRef<HTMLInputElement>(null)

  useEffect(() => {
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    setError(null)
    const rate = v.defaultRate.trim() === '' ? null : Number(v.defaultRate)
    if (rate !== null && !Number.isFinite(rate)) return setError('The rate must be a number.')
    startTransition(async () => {
      const result = await createService({
        name: v.name,
        description: v.description.trim() || undefined,
        defaultRate: rate,
        unit: v.unit,
        category: v.category,
      })
      if (!result.success) return setError(result.error)
      const s = result.service
      onSaved({ id: s.id, name: s.name, description: s.description, defaultRate: s.defaultRate, unit: s.unit, category: s.category })
      onClose()
    })
  }

  return (
    <motion.div
      {...MODAL_OVERLAY}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-s-overlay/40 p-4 sm:p-8"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        {...MODAL_PANEL}
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-quick-title"
        className="w-full max-w-lg rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
          <h2 id="service-quick-title" className="text-sm font-medium text-i-1f1f1e">New service</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-i-8a8a87 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div>
            <label htmlFor="sq-name" className={label}>Name <span className="text-i-3e7a2e">*</span></label>
            <input id="sq-name" ref={first} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Logo Design" className={field} />
          </div>
          <div>
            <label htmlFor="sq-desc" className={label}>Description</label>
            <textarea id="sq-desc" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder="Printed under the line's title" className={field} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="sq-rate" className={label}>Default rate (₹)</label>
              <input id="sq-rate" inputMode="decimal" value={v.defaultRate} onChange={(e) => setV({ ...v, defaultRate: e.target.value })} className={`${field} tabular-nums`} />
            </div>
            <div>
              <label htmlFor="sq-unit" className={label}>Unit</label>
              <input id="sq-unit" value={v.unit} onChange={(e) => setV({ ...v, unit: e.target.value })} placeholder="nos, sq. ft." className={field} />
            </div>
            <div>
              <label htmlFor="sq-cat" className={label}>Category</label>
              <input id="sq-cat" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} placeholder="Branding" className={field} />
            </div>
          </div>
          {error && <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6">Cancel</button>
            <button type="submit" disabled={pending} className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60">
              {pending ? 'Saving…' : 'Create service'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
