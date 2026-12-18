'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, X } from 'lucide-react'
import { addTransfer } from '@/lib/actions/finance'
import { inr } from '@/lib/format'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { useFormDraft } from '@/lib/use-form-draft'
import { motion } from 'motion/react'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

function today() {
  const d = new Date()
  const pad = (v: number) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parseDate(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/**
 * Moving money between the studio's own accounts. It changes two balances
 * and leaves the total alone — and never reaches Profit & Loss.
 */
export function TransferForm({
  accounts,
  onClose,
}: {
  accounts: { id: string; name: string; type: string }[]
  onClose: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // Keeps a half-filled transfer across a refresh.
  const { values, update, clear } = useFormDraft('finance:transfer', {
    date: today(),
    amount: '',
    fromAccountId: accounts[0]?.id ?? '',
    toAccountId: accounts[1]?.id ?? '',
    reference: '',
    notes: '',
  })
  const { date, amount, fromAccountId, toAccountId, reference, notes } = values

  const from = accounts.find((a) => a.id === fromAccountId)
  const to = accounts.find((a) => a.id === toAccountId)
  const value = Number(amount)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.')
    if (fromAccountId === toAccountId) {
      return setError('Choose two different accounts — a transfer has to go somewhere else.')
    }

    startTransition(async () => {
      try {
        const result = await addTransfer({
          date: parseDate(date),
          amount: value,
          fromAccountId,
          toAccountId,
          reference: reference.trim() || undefined,
          notes: notes.trim() || undefined,
        })
        if (!result.success) return setError(result.error)
        clear()
        onClose()
        router.refresh()
      } catch {
        setError('Could not save that transfer. Try again in a moment.')
      }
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
        aria-labelledby="transfer-form-title"
        className="w-full max-w-lg rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
          <h2 id="transfer-form-title" className="text-sm font-medium text-i-1f1f1e">New transfer</h2>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="rounded p-1 text-i-8a8a87 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="t-date" className={label}>
                Date <span className="text-i-3e7a2e">*</span>
              </label>
              <input id="t-date" type="date" value={date} onChange={(e) => update({ date: e.target.value })} className={field} />
            </div>
            <div>
              <label htmlFor="t-amount" className={label}>
                Amount (₹) <span className="text-i-3e7a2e">*</span>
              </label>
              <input
                id="t-amount" type="number" min="0" step="0.01" value={amount}
                onChange={(e) => update({ amount: e.target.value })} placeholder="0.00" className={field}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="t-from" className={label}>
                From account <span className="text-i-3e7a2e">*</span>
              </label>
              <SearchableSelect
                id="t-from"
                value={fromAccountId}
                onChange={(v) => update({ fromAccountId: v })}
                options={accounts.map((a) => ({ value: a.id, label: a.name }))}
              />
            </div>
            <div>
              <label htmlFor="t-to" className={label}>
                To account <span className="text-i-3e7a2e">*</span>
              </label>
              <SearchableSelect
                id="t-to"
                value={toAccountId}
                onChange={(v) => update({ toAccountId: v })}
                options={accounts
                  .filter((a) => a.id !== fromAccountId)
                  .map((a) => ({ value: a.id, label: a.name }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor="t-reference" className={label}>Reference</label>
            <input id="t-reference" value={reference} onChange={(e) => update({ reference: e.target.value })} className={field} />
          </div>

          <div>
            <label htmlFor="t-notes" className={label}>Notes</label>
            <textarea id="t-notes" rows={2} value={notes} onChange={(e) => update({ notes: e.target.value })} className={field} />
          </div>

          {value > 0 && from && to && from.id !== to.id && (
            <div className="rounded-lg bg-s-f7f7f6 px-3.5 py-3 text-xs text-i-6e6e6b">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-i-c2413a">{from.name} −{inr(value)}</span>
                <ArrowRight className="h-3.5 w-3.5 text-i-c9c9c6" />
                <span className="font-medium text-i-3e7a2e">{to.name} +{inr(value)}</span>
              </p>
              <p className="mt-1.5">
                Total balance is unchanged, and this is neither income nor an expense.
              </p>
            </div>
          )}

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
              {pending ? 'Saving…' : 'Save transfer'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
