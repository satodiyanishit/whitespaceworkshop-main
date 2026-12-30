'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { addPayment, deletePayment, updatePayment } from '@/lib/actions/billing'
import { PAYMENT_MODES } from '@/lib/validations/billing'
import { PAYMENT_MODE_LABEL, istDay, type PaymentModeValue } from '@/lib/billing/status'
import { formatDate, formatDateTime, inrExact } from '@/lib/format'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'
import { Panel } from '@/components/ui/kit'
import { PrintDocumentButton } from '@/components/documents/print-button'

export type PaymentRow = {
  id: string
  date: string
  mode: PaymentModeValue
  amount: number
  reference: string | null
  notes: string | null
  createdByName: string
}

export type CaseMoneyView = { billed: number; received: number; balance: number; billedFrom: 'invoice' | 'quotation' | 'none' }

/**
 * The payment statement of a billing case: what's billed, what's come in,
 * what's left — the same on the quotation and on the invoice made from it.
 */
export function PaymentsPanel({
  billingCaseId,
  payments,
  money,
  canAdd = true,
}: {
  billingCaseId: string
  payments: PaymentRow[]
  money: CaseMoneyView
  canAdd?: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<PaymentRow | 'new' | null>(null)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function remove(p: PaymentRow) {
    if (!window.confirm(`Remove the ${inrExact(p.amount)} payment of ${formatDate(p.date)}? It moves to the recycle bin.`)) return
    setError(null)
    startTransition(async () => {
      const r = await deletePayment(p.id)
      if (!r.success) return setError(r.error)
      router.refresh()
    })
  }

  let running = money.billed

  return (
    <Panel
      title="Payments"
      action={
        <div className="flex items-center gap-1">
          <PrintDocumentButton
            url={`/print/statements/${billingCaseId}`}
            label="Statement"
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-i-7a7a77 transition hover:bg-s-f1f1ef hover:text-i-3e7a2e"
          />
          {canAdd && money.balance > 0 && (
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="flex items-center gap-1 rounded-md bg-s-2a2a29 px-2 py-1 text-xs font-medium text-white transition hover:bg-s-000000"
            >
              <Plus className="h-3.5 w-3.5" /> Add payment
            </button>
          )}
        </div>
      }
    >
      <dl className="mb-3 grid grid-cols-3 gap-2 text-[12.5px]">
        <div className="rounded-lg bg-s-fafaf9 px-2.5 py-2">
          <dt className="text-i-8a8a87">Billed</dt>
          <dd className="font-medium tabular-nums">{inrExact(money.billed)}</dd>
          <dd className="text-[11px] text-i-9a9a97">{money.billedFrom === 'invoice' ? 'Invoice total' : 'Quotation total'}</dd>
        </div>
        <div className="rounded-lg bg-s-fafaf9 px-2.5 py-2">
          <dt className="text-i-8a8a87">Received</dt>
          <dd className="font-medium tabular-nums text-i-3e7a2e">{inrExact(money.received)}</dd>
        </div>
        <div className="rounded-lg bg-s-fafaf9 px-2.5 py-2">
          <dt className="text-i-8a8a87">Balance due</dt>
          <dd className={`font-medium tabular-nums ${money.balance > 0 ? 'text-i-a9741c' : 'text-i-3e7a2e'}`}>
            {money.balance > 0 ? inrExact(money.balance) : 'Paid in full'}
          </dd>
        </div>
      </dl>

      {error && <p role="alert" className="mb-2 rounded-lg bg-s-fbe3e1 px-3 py-2 text-[12.5px] text-i-c2413a">{error}</p>}

      {payments.length === 0 ? (
        <p className="py-3 text-center text-[12.5px] text-i-9a9a97">No payments recorded yet.</p>
      ) : (
        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-[11px] text-i-9a9a97">
              <th className="py-1 font-normal">Date</th>
              <th className="py-1 font-normal">Mode</th>
              <th className="py-1 text-right font-normal">Amount</th>
              <th className="py-1 text-right font-normal">Balance</th>
              <th className="w-14" />
            </tr>
          </thead>
          <tbody className="divide-y divide-l-f4f4f2">
            {payments.map((p) => {
              running -= p.amount
              return (
                <tr key={p.id} className="group align-top">
                  <td className="py-1.5 tabular-nums">{formatDate(p.date)}</td>
                  <td className="py-1.5">
                    {PAYMENT_MODE_LABEL[p.mode]}
                    {p.reference && <div className="text-[11px] text-i-9a9a97">{p.reference}</div>}
                    {p.notes && <div className="text-[11px] text-i-9a9a97">{p.notes}</div>}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{inrExact(p.amount)}</td>
                  <td className="py-1.5 text-right tabular-nums text-i-7a7a77">{inrExact(running)}</td>
                  <td className="py-1 text-right">
                    <span className="inline-flex opacity-0 transition group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
                      <button type="button" onClick={() => setEditing(p)} disabled={pending} aria-label="Edit payment" title={`Added by ${p.createdByName}`} className="rounded p-1 text-i-9a9a97 hover:bg-s-f1f1ef hover:text-i-1f1f1e">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => remove(p)} disabled={pending} aria-label="Remove payment" className="rounded p-1 text-i-9a9a97 hover:bg-s-fbe3e1 hover:text-i-c2413a">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <AnimatePresence>
        {editing && (
          <PaymentForm
            billingCaseId={billingCaseId}
            payment={editing === 'new' ? null : editing}
            // Editing a payment frees its own amount back up.
            maxAmount={money.balance + (editing === 'new' ? 0 : editing.amount)}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>
    </Panel>
  )
}

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

export function PaymentForm({
  billingCaseId,
  payment,
  maxAmount,
  onClose,
}: {
  billingCaseId: string
  payment: PaymentRow | null
  maxAmount: number
  onClose: () => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const first = useRef<HTMLInputElement>(null)
  const [v, setV] = useState({
    date: payment ? istDay(payment.date) : istDay(),
    mode: (payment?.mode ?? 'UPI') as PaymentModeValue,
    amount: payment ? String(payment.amount) : String(Math.max(maxAmount, 0)),
    reference: payment?.reference ?? '',
    notes: payment?.notes ?? '',
  })

  useEffect(() => {
    first.current?.focus()
    first.current?.select()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const amount = Number(v.amount.replace(/,/g, ''))
    if (!Number.isFinite(amount) || amount <= 0) return setError('Enter the amount received.')
    if (Math.round(amount * 100) > Math.round(maxAmount * 100)) {
      return setError(`That’s more than the balance due of ${inrExact(maxAmount)}.`)
    }
    startTransition(async () => {
      const input = { billingCaseId, date: v.date, mode: v.mode, amount, reference: v.reference, notes: v.notes }
      const r = payment ? await updatePayment(payment.id, input) : await addPayment(input)
      if (!r.success) return setError(r.error)
      onClose()
      router.refresh()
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
        aria-labelledby="payment-form-title"
        className="w-full max-w-md rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-l-f1f1ef px-5 py-3.5">
          <h2 id="payment-form-title" className="text-sm font-medium text-i-1f1f1e">{payment ? 'Edit payment' : 'Add payment'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-i-8a8a87 transition hover:bg-s-f7f7f6 hover:text-i-1f1f1e">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-amount" className={label}>Amount (₹)</label>
              <input id="pay-amount" ref={first} inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} className={`${field} tabular-nums`} />
              <p className="mt-1 text-[11.5px] text-i-9a9a97">Balance due: {inrExact(maxAmount)}</p>
            </div>
            <div>
              <label htmlFor="pay-date" className={label}>Date</label>
              <input id="pay-date" type="date" value={v.date} max={istDay()} onChange={(e) => setV({ ...v, date: e.target.value })} className={field} />
            </div>
          </div>
          <div>
            <span className={label}>Mode</span>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={v.mode === m}
                  onClick={() => setV({ ...v, mode: m })}
                  className={`rounded-full border px-3 py-1 text-[12.5px] transition ${
                    v.mode === m ? 'border-l-2a2a29 bg-s-2a2a29 text-white' : 'border-l-e2e2e0 bg-s-ffffff text-i-3a3a39 hover:border-l-d6d6d3'
                  }`}
                >
                  {PAYMENT_MODE_LABEL[m]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="pay-ref" className={label}>Reference</label>
            <input id="pay-ref" value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} placeholder="UTR, cheque no., …" className={field} />
          </div>
          <div>
            <label htmlFor="pay-notes" className={label}>Notes</label>
            <textarea id="pay-notes" rows={2} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} className={field} />
          </div>
          {error && <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6">Cancel</button>
            <button type="submit" disabled={pending} className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60">
              {pending ? 'Saving…' : payment ? 'Save changes' : 'Add payment'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

export type VersionRow = { id: string; version: number; reason: string | null; createdAt: string; createdByName: string }

/** Every save is a version; reasons appear where an issued document was changed. */
export function VersionsPanel({ versions }: { versions: VersionRow[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? versions : versions.slice(0, 5)
  return (
    <Panel title="History">
      {versions.length === 0 ? (
        <p className="text-[12.5px] text-i-9a9a97">No saved versions yet.</p>
      ) : (
        <ol className="space-y-2">
          {shown.map((v) => (
            <li key={v.id} className="flex gap-2.5 text-[12.5px]">
              <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-s-f1f1ef px-1 text-[10.5px] tabular-nums text-i-6e6e6b">v{v.version}</span>
              <div className="min-w-0">
                <div className="text-i-3a3a39">{v.reason ?? (v.version === 1 ? 'Created' : 'Saved')}</div>
                <div className="text-[11px] text-i-9a9a97">{v.createdByName} · {formatDateTime(v.createdAt)}</div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {versions.length > 5 && (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-xs text-i-7a7a77 hover:text-i-3e7a2e">
          {all ? 'Show fewer' : `Show all ${versions.length}`}
        </button>
      )}
    </Panel>
  )
}

/** Asks why — for reopening or cancelling an issued invoice. */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  onConfirm: (reason: string) => Promise<{ success: boolean; error?: string }>
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const r = await onConfirm(reason)
      if (!r.success) return setError(r.error ?? 'That could not be saved.')
      onClose()
      router.refresh()
    })
  }

  return (
    <motion.div
      {...MODAL_OVERLAY}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-s-overlay/40 p-4 sm:p-8"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div {...MODAL_PANEL} role="dialog" aria-modal="true" aria-labelledby="reason-title" className="w-full max-w-md rounded-2xl border border-l-ececea bg-s-ffffff shadow-xl">
        <form onSubmit={submit} className="space-y-4 p-5">
          <div>
            <h2 id="reason-title" className="text-sm font-medium text-i-1f1f1e">{title}</h2>
            <p className="mt-1 text-[13px] text-i-7a7a77">{description}</p>
          </div>
          <textarea autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" aria-label="Reason" className={field} />
          {error && <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6">Back</button>
            <button
              type="submit"
              disabled={pending}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition disabled:opacity-60 ${danger ? 'bg-s-c2413a hover:opacity-90' : 'bg-s-2a2a29 hover:bg-s-000000'}`}
            >
              {pending ? 'Saving…' : confirmLabel}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
