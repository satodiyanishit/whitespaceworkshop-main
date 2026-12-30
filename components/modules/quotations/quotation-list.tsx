'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Search, Pencil, Trash2, Send, FileCheck, Clock, TrendingUp, Plus, Copy, Ruler } from 'lucide-react'
import { deleteQuotation, duplicateQuotation, setQuotationStatus, type QuotationListRow } from '@/lib/actions/quotations'
import { formatDate, inr } from '@/lib/format'
import { Badge, Chip, ChipDivider, StatStrip } from '@/components/ui/kit'
import { QuotationStatusSelect } from '@/components/modules/billing/status'
import { PrintDocumentButton } from '@/components/documents/print-button'
import { QUOTATION_STATUS_LABEL, type QuotationStatusValue } from '@/lib/billing/status'

const TABS: (QuotationStatusValue | null)[] = [null, 'DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED']

const iconBtn =
  'rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-f1f1ef hover:text-i-3e7a2e disabled:opacity-50'

export function QuotationList({
  quotations,
  activeStatus,
  activeKind,
}: {
  quotations: QuotationListRow[]
  activeStatus: QuotationStatusValue | null
  activeKind: 'ITEMIZED' | 'PROPOSAL' | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  function run(action: () => Promise<{ success: boolean; error?: string; id?: string }>, then?: (id?: string) => void) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (!result.success) return setError(result.error ?? 'That change could not be saved.')
        if (then) then(result.id)
        else router.refresh()
      } catch {
        setError('That change could not be saved. Refresh the page and try again.')
      }
    })
  }

  function remove(q: QuotationListRow) {
    if (!window.confirm(`Delete ${q.number}? It moves to the recycle bin, where it can be restored.`)) return
    run(() => deleteQuotation(q.id))
  }

  function duplicate(q: QuotationListRow) {
    run(
      () => duplicateQuotation(q.id),
      (id) => id && router.push(`/dashboard/quotations/${id}/edit`)
    )
  }

  const ofKind = activeKind ? quotations.filter((q) => q.kind === activeKind) : quotations
  const count = (s: QuotationStatusValue) => ofKind.filter((q) => q.displayStatus === s).length
  const decided = count('APPROVED') + count('REJECTED')
  const winRate = decided === 0 ? '—' : `${Math.round((count('APPROVED') / decided) * 100)}%`

  const href = (status: QuotationStatusValue | null, kind: typeof activeKind) => {
    const p = new URLSearchParams()
    if (status) p.set('status', status)
    if (kind) p.set('kind', kind)
    const s = p.toString()
    return s ? `/dashboard/quotations?${s}` : '/dashboard/quotations'
  }

  const needle = query.trim().toLowerCase()
  const visible = ofKind.filter((q) => {
    if (activeStatus && q.displayStatus !== activeStatus) return false
    if (!needle) return true
    return [q.number, q.clientName, q.projectName, q.reference, q.invoice?.number]
      .some((v) => (v ?? '').toLowerCase().includes(needle))
  })

  return (
    <div className="flex flex-col gap-[18px]">
      <StatStrip
        stats={[
          { label: 'Sent, awaiting reply', value: count('SENT'), icon: Send },
          { label: 'Approved', value: count('APPROVED'), icon: FileCheck },
          { label: 'Expired', value: count('EXPIRED'), icon: Clock },
          { label: 'Win rate', value: winRate, icon: TrendingUp },
        ]}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((s) => (
          <Chip
            key={s ?? 'all'}
            dark
            active={activeStatus === s}
            count={s ? count(s) : ofKind.length}
            href={href(s, activeKind)}
          >
            {s ? QUOTATION_STATUS_LABEL[s] : 'All'}
          </Chip>
        ))}
        <ChipDivider />
        <Chip active={activeKind === 'ITEMIZED'} href={href(activeStatus, activeKind === 'ITEMIZED' ? null : 'ITEMIZED')}>
          Itemised
        </Chip>
        <Chip active={activeKind === 'PROPOSAL'} href={href(activeStatus, activeKind === 'PROPOSAL' ? null : 'PROPOSAL')}>
          Proposals
        </Chip>
      </div>

      {/* Search on the left, the two "new" actions together on the right. */}
      <div className="-mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-[34px] w-full items-center gap-1.5 rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-2.5 text-[12.5px] focus-within:border-l-2a2a29 sm:w-[260px]">
          <Search className="h-[13px] w-[13px] shrink-0 text-i-9a9a97" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Number, client, project"
            aria-label="Search quotations"
            className="w-full bg-transparent outline-none placeholder:text-i-9a9a97"
          />
        </label>

        <div className="flex gap-2">
          <Link
            href="/dashboard/quotations/new?kind=proposal"
            className="flex h-[34px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-3.5 text-[12.5px] font-medium text-i-3a3a39 transition hover:border-l-d6d6d3 hover:bg-s-f7f7f6 sm:flex-none"
          >
            <Ruler className="h-3.5 w-3.5" />
            New proposal
          </Link>
          <Link
            href="/dashboard/quotations/new"
            className="flex h-[34px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] bg-s-2a2a29 px-3.5 text-[12.5px] font-medium text-white transition hover:bg-s-000000 sm:flex-none"
          >
            <Plus className="h-3.5 w-3.5" />
            New quotation
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-l-dadad8 py-16 text-center">
          <FileText className="h-6 w-6 text-i-c9c9c6" />
          <div>
            <p className="text-sm font-medium text-i-1f1f1e">
              {quotations.length === 0 ? 'No quotations yet' : 'Nothing matches'}
            </p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              {quotations.length === 0
                ? 'Create one to send a client a priced breakdown — or a proposal priced by area.'
                : 'Try another filter, number or client name.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-[14px] border border-l-ececea bg-s-ffffff">
          <table className="w-full min-w-[980px] text-[13px]">
            <thead>
              <tr className="border-b border-l-f1f1ef bg-s-fbfbfa text-left text-xs text-i-8a8a87">
                <th className="px-[18px] py-2.5 font-normal">Number</th>
                <th className="px-3 py-2.5 font-normal">Client</th>
                <th className="px-3 py-2.5 font-normal">Date</th>
                <th className="px-3 py-2.5 font-normal">Valid until</th>
                <th className="px-3 py-2.5 font-normal">Status</th>
                <th className="px-3 py-2.5 text-right font-normal">Total</th>
                <th className="px-3 py-2.5 text-right font-normal">Balance</th>
                <th className="w-36 px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-l-f4f4f2">
              {visible.map((q) => (
                <tr key={q.id} className="group transition hover:bg-s-fafaf9">
                  <td className="px-[18px] py-3">
                    <Link
                      href={`/dashboard/quotations/${q.id}`}
                      className="tabular-nums text-i-3a3a39 transition group-hover:text-i-3e7a2e"
                    >
                      {q.number}
                    </Link>
                    <div className="mt-0.5 flex gap-1">
                      {q.kind === 'PROPOSAL' && <Badge>Proposal</Badge>}
                      {q.gstEnabled && <Badge>GST</Badge>}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium">{q.clientName}</div>
                    {q.projectName && <div className="text-xs text-i-8a8a87">{q.projectName}</div>}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-i-7a7a77">{formatDate(q.date)}</td>
                  <td className={`px-3 py-3 tabular-nums ${q.displayStatus === 'EXPIRED' ? 'text-i-a9741c' : 'text-i-7a7a77'}`}>
                    {formatDate(q.validUntil)}
                  </td>
                  <td className="px-3 py-3">
                    <QuotationStatusSelect
                      stored={q.status}
                      shown={q.displayStatus}
                      disabled={pending}
                      onChange={(status) => run(() => setQuotationStatus(q.id, status))}
                    />
                    {q.invoice && (
                      <Link href={`/dashboard/invoices/${q.invoice.id}`} className="mt-1 block text-xs text-i-8a8a87 hover:text-i-3e7a2e">
                        → {q.invoice.number}
                      </Link>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">{inr(q.total)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {q.received > 0 ? (
                      <span className={q.balance > 0 ? 'text-i-a9741c' : 'text-i-3e7a2e'}>
                        {q.balance > 0 ? inr(q.balance) : 'Paid'}
                      </span>
                    ) : (
                      <span className="text-i-c9c9c6">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-0.5">
                      {q.invoice ? (
                        <span title="Invoiced — edit the invoice instead" className="rounded-md p-1.5 text-i-e0e0de">
                          <Pencil className="h-4 w-4" />
                        </span>
                      ) : (
                        <Link href={`/dashboard/quotations/${q.id}/edit`} title="Edit" aria-label={`Edit ${q.number}`} className={iconBtn}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      )}
                      <button type="button" disabled={pending} onClick={() => duplicate(q)} title="Duplicate" aria-label={`Duplicate ${q.number}`} className={iconBtn}>
                        <Copy className="h-4 w-4" />
                      </button>
                      <PrintDocumentButton url={`/print/quotations/${q.id}`} className={iconBtn} />
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => remove(q)}
                        title="Move to recycle bin"
                        aria-label={`Delete ${q.number}`}
                        className="rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
