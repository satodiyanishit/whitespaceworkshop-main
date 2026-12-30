'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence } from 'motion/react'
import { AlertTriangle, CircleDollarSign, Hash, Plus, Wallet } from 'lucide-react'
import type { Ledger, LedgerFilters } from '@/lib/actions/billing'
import { PAYMENT_MODES } from '@/lib/validations/billing'
import { PAYMENT_MODE_LABEL } from '@/lib/billing/status'
import { formatDate, inr, inrExact } from '@/lib/format'
import { Badge, Panel, StatStrip } from '@/components/ui/kit'
import { PaymentForm } from '@/components/modules/billing/payments-panel'
import { PrintDocumentButton } from '@/components/documents/print-button'

const field =
  'h-[30px] rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-2.5 text-[12.5px] outline-none focus:border-l-2a2a29'

/**
 * Every payment clients have made against quotations and invoices, and who
 * still owes what. Filters live in the URL, so a filtered view can be kept.
 */
export function LedgerView({ ledger, filters }: { ledger: Ledger; filters: LedgerFilters }) {
  const router = useRouter()
  const [f, setF] = useState({ from: filters.from ?? '', to: filters.to ?? '', mode: filters.mode ?? '', q: filters.q ?? '' })
  const [paying, setPaying] = useState<{ billingCaseId: string; balance: number } | null>(null)

  function apply(next = f) {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v)
    const s = p.toString()
    router.push(s ? `/dashboard/ledger?${s}` : '/dashboard/ledger')
  }
  const filtered = !!(filters.from || filters.to || filters.mode || filters.q)

  return (
    <div className="flex flex-col gap-[18px]">
      <StatStrip
        stats={[
          { label: filtered ? 'Received (filtered)' : 'Received, all time', value: inr(ledger.totals.received), icon: Wallet },
          { label: 'Payments', value: ledger.totals.count, icon: Hash },
          { label: 'Outstanding', value: inr(ledger.totals.outstanding), icon: CircleDollarSign },
          { label: 'Overdue', value: inr(ledger.totals.overdue), icon: AlertTriangle },
        ]}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault()
          apply()
        }}
        className="flex flex-wrap items-center gap-1.5"
      >
        <label className="flex items-center gap-1.5 text-xs text-i-7a7a77">
          From <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} className={field} />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-i-7a7a77">
          to <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setF({ ...f, to: e.target.value })} className={field} />
        </label>
        <select value={f.mode} onChange={(e) => { const next = { ...f, mode: e.target.value }; setF(next); apply(next) }} aria-label="Payment mode" className={field}>
          <option value="">Every mode</option>
          {PAYMENT_MODES.map((m) => <option key={m} value={m}>{PAYMENT_MODE_LABEL[m]}</option>)}
        </select>
        <input type="search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Client, number, reference" aria-label="Search the ledger" className={`${field} w-[220px]`} />
        <button type="submit" className="h-[30px] rounded-[9px] bg-s-2a2a29 px-3 text-[12.5px] font-medium text-white transition hover:bg-s-000000">Apply</button>
        {filtered && (
          <button type="button" onClick={() => { const blank = { from: '', to: '', mode: '', q: '' }; setF(blank); apply(blank) }} className="h-[30px] px-2 text-[12.5px] text-i-7a7a77 hover:text-i-1f1f1e">
            Clear
          </button>
        )}
        <span className="flex-1" />
        <div className="flex flex-wrap gap-1">
          {Object.entries(ledger.totals.byMode).map(([m, v]) => (
            <Badge key={m}>{PAYMENT_MODE_LABEL[m as keyof typeof PAYMENT_MODE_LABEL]} · {inr(v ?? 0)}</Badge>
          ))}
        </div>
      </form>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="min-w-0 overflow-x-auto rounded-[14px] border border-l-ececea bg-s-ffffff">
          {ledger.rows.length === 0 ? (
            <p className="py-14 text-center text-sm text-i-8a8a87">{filtered ? 'No payments match these filters.' : 'No payments recorded yet — add them from a quotation or invoice.'}</p>
          ) : (
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-b border-l-f1f1ef bg-s-fbfbfa text-left text-xs text-i-8a8a87">
                  <th className="px-[18px] py-2.5 font-normal">Date</th>
                  <th className="px-3 py-2.5 font-normal">Client</th>
                  <th className="px-3 py-2.5 font-normal">Against</th>
                  <th className="px-3 py-2.5 font-normal">Mode</th>
                  <th className="px-3 py-2.5 text-right font-normal">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-l-f4f4f2">
                {ledger.rows.map((r) => (
                  <tr key={r.id} className="align-top transition hover:bg-s-fafaf9">
                    <td className="px-[18px] py-2.5 tabular-nums text-i-7a7a77">{formatDate(r.date)}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium">{r.clientName}</div>
                      {r.projectName && <div className="text-xs text-i-8a8a87">{r.projectName}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-xs tabular-nums">
                      {r.invoice && <Link href={`/dashboard/invoices/${r.invoice.id}`} className="block text-i-3a3a39 hover:text-i-3e7a2e">{r.invoice.number}</Link>}
                      {r.quotation && <Link href={`/dashboard/quotations/${r.quotation.id}`} className="block text-i-8a8a87 hover:text-i-3e7a2e">{r.quotation.number}</Link>}
                    </td>
                    <td className="px-3 py-2.5">
                      {PAYMENT_MODE_LABEL[r.mode]}
                      {r.reference && <div className="text-xs text-i-9a9a97">{r.reference}</div>}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{inrExact(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {ledger.truncated && <p className="border-t border-l-f1f1ef px-4 py-2 text-xs text-i-8a8a87">Showing the latest 1,000 — narrow the dates to see older ones.</p>}
        </div>

        <Panel title={`Outstanding (${ledger.outstanding.length})`}>
          {ledger.outstanding.length === 0 ? (
            <p className="py-3 text-[12.5px] text-i-9a9a97">Nothing owed on approved quotations or issued invoices.</p>
          ) : (
            <ul className="divide-y divide-l-f4f4f2">
              {ledger.outstanding.map((c) => (
                <li key={c.billingCaseId} className="flex items-start gap-2 py-2 text-[13px]">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.clientName}</div>
                    <div className="text-xs tabular-nums text-i-8a8a87">
                      {c.invoice ? (
                        <Link href={`/dashboard/invoices/${c.invoice.id}`} className="hover:text-i-3e7a2e">{c.invoice.number}</Link>
                      ) : c.quotation ? (
                        <Link href={`/dashboard/quotations/${c.quotation.id}`} className="hover:text-i-3e7a2e">{c.quotation.number}</Link>
                      ) : null}
                      {' · '}{inr(c.received)} of {inr(c.billed)}
                      {c.overdue && <span className="text-i-c2413a"> · overdue since {formatDate(c.dueDate)}</span>}
                    </div>
                  </div>
                  <div className={`shrink-0 text-right font-medium tabular-nums ${c.overdue ? 'text-i-c2413a' : 'text-i-a9741c'}`}>{inr(c.balance)}</div>
                  <div className="flex shrink-0 items-center">
                    <PrintDocumentButton url={`/print/statements/${c.billingCaseId}`} className="rounded p-1 text-i-9a9a97 hover:bg-s-f1f1ef hover:text-i-1f1f1e" />
                    <button type="button" onClick={() => setPaying({ billingCaseId: c.billingCaseId, balance: c.balance })} aria-label={`Add a payment from ${c.clientName}`} title="Add payment" className="rounded p-1 text-i-9a9a97 hover:bg-s-f1f1ef hover:text-i-3e7a2e">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <AnimatePresence>
        {paying && <PaymentForm billingCaseId={paying.billingCaseId} payment={null} maxAmount={paying.balance} onClose={() => setPaying(null)} />}
      </AnimatePresence>
    </div>
  )
}
