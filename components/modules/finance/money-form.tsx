'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { addMoneyIn, addMoneyOut } from '@/lib/actions/finance'
import { inr } from '@/lib/format'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { useFormDraft } from '@/lib/use-form-draft'
import { motion } from 'motion/react'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'

export type FinanceFormOptions = {
  accounts: { id: string; name: string; type: string }[]
  incomeCategories: { id: string; name: string }[]
  expenseCategories: { id: string; name: string }[]
  clients: { id: string; name: string }[]
  projects: { id: string; title: string; clientId: string }[]
}

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Card', 'Other']

/** Today as YYYY-MM-DD in the studio's own timezone. */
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
 * One form for both directions — the wording, the account label and the
 * category list change with `mode`, everything else is shared.
 */
export function MoneyForm({
  mode,
  options,
  onClose,
}: {
  mode: 'in' | 'out'
  options: FinanceFormOptions
  onClose: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const isIn = mode === 'in'

  // Money in and money out keep separate drafts, so a half-typed expense
  // survives a refresh without turning up in the next receipt.
  const { values, update, clear } = useFormDraft(`finance:${mode}`, {
    date: today(),
    amount: '',
    accountId: options.accounts[0]?.id ?? '',
    categoryId: '',
    counterparty: '',
    clientId: '',
    projectId: '',
    paymentMethod: '',
    reference: '',
    description: '',
    notes: '',
    attachmentUrl: '',
    isOwnerCapital: false,
  })
  const {
    date,
    amount,
    accountId,
    categoryId,
    counterparty,
    clientId,
    projectId,
    paymentMethod,
    reference,
    description,
    notes,
    attachmentUrl,
    isOwnerCapital,
  } = values

  const categories = isIn ? options.incomeCategories : options.expenseCategories
  // Picking a client narrows the project list to that client's projects.
  const projects = useMemo(
    () => (clientId ? options.projects.filter((p) => p.clientId === clientId) : options.projects),
    [clientId, options.projects]
  )

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount greater than zero.')
    if (!accountId) return setError(isIn ? 'Choose which account it was received into.' : 'Choose which account it was paid from.')
    if (description.trim().length < 2) return setError('Say what this was for.')

    const payload = {
      date: parseDate(date),
      amount: value,
      accountId,
      categoryId: categoryId || undefined,
      isOwnerCapital,
      counterparty: counterparty.trim() || undefined,
      clientId: clientId || undefined,
      projectId: projectId || undefined,
      paymentMethod: paymentMethod || undefined,
      reference: reference.trim() || undefined,
      description: description.trim(),
      notes: notes.trim() || undefined,
      attachmentUrl: attachmentUrl.trim() || undefined,
    }

    startTransition(async () => {
      try {
        const result = isIn ? await addMoneyIn(payload) : await addMoneyOut(payload)
        if (!result.success) return setError(result.error)
        clear()
        onClose()
        router.refresh()
      } catch {
        setError('Could not save that entry. Try again in a moment.')
      }
    })
  }

  const selectedAccount = options.accounts.find((a) => a.id === accountId)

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
        aria-labelledby="money-form-title"
        className="w-full max-w-2xl rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
          <h2 id="money-form-title" className="text-sm font-medium text-i-1f1f1e">
            {isIn ? 'Add money in' : 'Add expense'}
          </h2>
          <button
            type="button" onClick={onClose} aria-label="Close"
            className="rounded p-1 text-i-8a8a87 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="f-date" className={label}>
                Date <span className="text-i-3e7a2e">*</span>
              </label>
              <input id="f-date" type="date" value={date} onChange={(e) => update({ date: e.target.value })} className={field} />
            </div>
            <div>
              <label htmlFor="f-amount" className={label}>
                Amount (₹) <span className="text-i-3e7a2e">*</span>
              </label>
              <input
                id="f-amount" type="number" min="0" step="0.01" value={amount}
                onChange={(e) => update({ amount: e.target.value })} placeholder="0.00" className={field}
              />
            </div>
            <div>
              <label htmlFor="f-account" className={label}>
                {isIn ? 'Received into' : 'Paid from'} <span className="text-i-3e7a2e">*</span>
              </label>
              <SearchableSelect
                id="f-account"
                value={accountId}
                onChange={(v) => update({ accountId: v })}
                options={options.accounts.map((a) => ({ value: a.id, label: a.name }))}
              />
            </div>
          </div>

          <div>
            <label htmlFor="f-description" className={label}>
              Description <span className="text-i-3e7a2e">*</span>
            </label>
            <input
              id="f-description" value={description} onChange={(e) => update({ description: e.target.value })}
              placeholder={isIn ? 'e.g. Part payment for lobby design' : 'e.g. Office electricity bill'}
              className={field}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-category" className={label}>
                {isIn ? 'Income category' : 'Expense category'}
              </label>
              <SearchableSelect
                id="f-category"
                value={categoryId}
                onChange={(v) => update({ categoryId: v })}
                disabled={isOwnerCapital}
                emptyLabel="No category"
                options={categories.map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div>
              <label htmlFor="f-counterparty" className={label}>
                {isIn ? 'Received from' : 'Vendor / payee'}
              </label>
              <input
                id="f-counterparty" value={counterparty} onChange={(e) => update({ counterparty: e.target.value })}
                className={field}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-client" className={label}>Client</label>
              <SearchableSelect
                id="f-client"
                value={clientId}
                onChange={(next) => update({ clientId: next, projectId: '' })}
                emptyLabel="No client"
                options={options.clients.map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div>
              <label htmlFor="f-project" className={label}>Project</label>
              <SearchableSelect
                id="f-project"
                value={projectId}
                onChange={(v) => update({ projectId: v })}
                emptyLabel="No project"
                options={projects.map((p) => ({ value: p.id, label: p.title }))}
              />
              <p className="mt-1 text-xs text-i-8a8a87">Links this to the project&apos;s finances.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="f-method" className={label}>{isIn ? 'Payment type' : 'Payment method'}</label>
              <SearchableSelect
                id="f-method"
                value={paymentMethod}
                onChange={(v) => update({ paymentMethod: v })}
                emptyLabel="Not recorded"
                options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))}
              />
            </div>
            <div>
              <label htmlFor="f-reference" className={label}>Reference / txn ID</label>
              <input id="f-reference" value={reference} onChange={(e) => update({ reference: e.target.value })} className={field} />
            </div>
            <div>
              <label htmlFor="f-attachment" className={label}>
                {isIn ? 'Payment proof' : 'Bill'} <span className="font-normal text-i-8a8a87">(link)</span>
              </label>
              <input
                id="f-attachment" value={attachmentUrl} onChange={(e) => update({ attachmentUrl: e.target.value })}
                placeholder="https://…" className={field}
              />
            </div>
          </div>

          <div>
            <label htmlFor="f-notes" className={label}>Notes</label>
            <textarea id="f-notes" rows={2} value={notes} onChange={(e) => update({ notes: e.target.value })} className={field} />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-l-ececea bg-s-f7f7f6 p-3">
            <input
              type="checkbox" checked={isOwnerCapital}
              onChange={(e) =>
                update({
                  isOwnerCapital: e.target.checked,
                  ...(e.target.checked ? { categoryId: '' } : {}),
                })
              }
              className="mt-0.5 h-4 w-4 shrink-0 accent-i-2a2a29"
            />
            <span>
              <span className="block text-xs text-i-8a8a87">
                {selectedAccount ? `${selectedAccount.name} still ${isIn ? 'goes up' : 'goes down'}` : 'The account still changes'},
                but it stays out of Profit &amp; Loss.
              </span>
            </span>
          </label>

          {amount && Number(amount) > 0 && selectedAccount && (
            <p className="rounded-lg bg-s-f7f7f6 px-3.5 py-2.5 text-xs text-i-6e6e6b">
              {selectedAccount.name} {isIn ? 'increases' : 'decreases'} by{' '}
              <strong className="tabular-nums">{inr(Number(amount))}</strong>, and so does the total balance.
            </p>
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
              {pending ? 'Saving…' : isIn ? 'Save money in' : 'Save expense'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
