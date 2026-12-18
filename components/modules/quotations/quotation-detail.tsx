'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Trash2, UserPlus, UserRound, Pencil } from 'lucide-react'
import type { QuotationStatus } from '@prisma/client'
import type { QuotationDetail } from '@/lib/actions/quotations'
import {
  addQuotationItem,
  removeQuotationItem,
  setQuotationStatus,
} from '@/lib/actions/quotations'
import { inrExact, formatDate } from '@/lib/format'
import { StatusPicker } from './status-picker'
import { PrintQuotationButton } from './print-quotation-button'

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'

export function QuotationDetailView({ quotation }: { quotation: QuotationDetail }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // New line item
  const [desc, setDesc] = useState('')
  const [qty, setQty] = useState('1')
  const [rate, setRate] = useState('')

  /** Line items stay editable until the client has accepted. */
  const editable = quotation.status !== 'ACCEPTED'

  function run(fn: () => Promise<{ success: boolean; error?: string }>) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await fn()
        if (!result.success) return setError(result.error ?? 'Something went wrong.')
        router.refresh()
      } catch {
        // A record deleted elsewhere, or a dropped connection — surface it
        // inline rather than letting the error boundary take over the page.
        setError('That action could not be completed. Refresh the page and try again.')
      }
    })
  }

  function addItem(e: React.FormEvent) {
    e.preventDefault()
    if (!desc.trim()) {
      setError('Give the line item a description.')
      return
    }
    run(async () => {
      const result = await addQuotationItem(
        {
          quotationId: quotation.id,
          description: desc.trim(),
          quantity: Math.trunc(Number(qty) || 0),
          rate: Number(rate) || 0,
        }
      )
      if (result.success) {
        setDesc('')
        setQty('1')
        setRate('')
      }
      return result
    })
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-medium tracking-tight text-i-1f1f1e">
                {quotation.quotationNumber}
              </h1>
            </div>
            <p className="mt-1 text-sm text-i-1f1f1e">
              For {quotation.clientName}
              {quotation.client && (
                <Link
                  href={`/dashboard/clients/${quotation.client.id}`}
                  className="text-i-8a8a87 transition hover:text-i-3e7a2e"
                >
                  {' '}· client: {quotation.client.name}
                </Link>
              )}
            </p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              Dated {formatDate(quotation.quotationDate)} · created by {quotation.createdByName}
            </p>

            {quotation.reference ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-s-f1f1ef px-2.5 py-1 text-xs font-medium text-i-3e7a2e">
                <UserPlus className="h-3.5 w-3.5" />
                Referred by {quotation.reference}
              </p>
            ) : (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-s-f1f1ef px-2.5 py-1 text-xs font-medium text-i-6e6e6b">
                <UserRound className="h-3.5 w-3.5" />
                Direct client
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PrintQuotationButton
              quotationId={quotation.id}
              label="Download PDF"
              className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e disabled:opacity-60"
            />

            {quotation.status !== 'ACCEPTED' && (
              <Link
                href={`/dashboard/quotations/${quotation.id}/edit`}
                className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Link>
            )}

            <StatusPicker
              current={quotation.status}
              disabled={pending}
              onChange={(status: QuotationStatus) => run(() => setQuotationStatus({ id: quotation.id, status }))}
            />
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="rounded-2xl border border-l-ececea bg-s-ffffff">
        <div className="border-b border-l-f1f1ef px-5 py-3.5">
          <h2 className="text-sm font-medium text-i-1f1f1e">Line items</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-l-f1f1ef text-left text-xs text-i-8a8a87">
                <th className="px-5 py-2.5 font-medium">Description</th>
                <th className="w-20 px-3 py-2.5 font-medium">Qty</th>
                <th className="w-32 px-3 py-2.5 text-right font-medium">Rate</th>
                <th className="w-32 px-3 py-2.5 text-right font-medium">Amount</th>
                {editable && <th className="w-12 px-3 py-2.5" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-l-f1f1ef">
              {quotation.items.length === 0 ? (
                <tr>
                  <td colSpan={editable ? 5 : 4} className="px-5 py-8 text-center text-xs text-i-8a8a87">
                    No line items yet.
                  </td>
                </tr>
              ) : (
                quotation.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3 text-i-1f1f1e">{item.description}</td>
                    <td className="px-3 py-3 tabular-nums text-i-8a8a87">{item.quantity}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-i-8a8a87">
                      {inrExact(item.rate)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-i-1f1f1e">
                      {inrExact(item.amount)}
                    </td>
                    {editable && (
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          disabled={pending}
                          aria-label={`Remove ${item.description}`}
                          onClick={() => run(() => removeQuotationItem(item.id))}
                          className="rounded p-1.5 text-i-c9c9c6 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {editable && (
          <form onSubmit={addItem} className="flex flex-wrap items-end gap-2 border-t border-l-f1f1ef px-5 py-3.5">
            <div className="min-w-[200px] flex-1">
              <input
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Add a line item…"
                className={field}
              />
            </div>
            <input
              type="number" min="1" step="1" value={qty}
              onChange={(e) => setQty(e.target.value)}
              aria-label="Quantity"
              className={`${field} w-20`}
            />
            <input
              type="number" min="0" step="0.01" value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="Rate" aria-label="Rate"
              className={`${field} w-32`}
            />
            <button
              type="submit"
              disabled={pending}
              className="flex items-center gap-1.5 rounded-lg border border-l-ececea px-3 py-2 text-sm font-medium text-i-6e6e6b transition hover:border-l-d6d6d3 hover:text-i-3e7a2e disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>
        )}

        <div className="flex justify-end border-t border-l-f1f1ef px-5 py-4">
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-i-8a8a87">Subtotal</dt>
              <dd className="tabular-nums text-i-1f1f1e">{inrExact(quotation.subtotal)}</dd>
            </div>
            {quotation.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-i-8a8a87">Discount</dt>
                <dd className="tabular-nums text-i-1f1f1e">−{inrExact(quotation.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-l-f1f1ef pt-1.5">
              <dt className="font-medium text-i-1f1f1e">Total</dt>
              <dd className="text-base font-semibold tabular-nums text-i-1f1f1e">
                {inrExact(quotation.totalAmount)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {quotation.terms && (
        <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
          <h2 className="mb-2 text-sm font-medium text-i-1f1f1e">Terms &amp; notes</h2>
          <p className="whitespace-pre-wrap text-sm text-i-6e6e6b">{quotation.terms}</p>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}
    </div>
  )
}
