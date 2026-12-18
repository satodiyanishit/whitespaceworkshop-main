'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Search, Pencil, Trash2, BellRing, FileCheck, FileX, TrendingUp, Plus } from 'lucide-react'
import type { QuotationStatus } from '@prisma/client'
import { deleteQuotation, setQuotationStatus } from '@/lib/actions/quotations'
import { formatDate, inr } from '@/lib/format'
import { Chip, StatStrip } from '@/components/ui/kit'
import { StatusPicker } from './status-picker'
import { PrintQuotationButton } from './print-quotation-button'

type Row = {
  id: string
  quotationNumber: string
  status: QuotationStatus
  clientName: string
  reference: string | null
  itemCount: number
  totalAmount: number
  createdAt: Date | string
}

const TABS = [
  { label: 'All', value: null },
  { label: 'Reminder', value: 'REMINDER' },
  { label: 'Accepted', value: 'ACCEPTED' },
  { label: 'Not accepted', value: 'NOT_ACCEPTED' },
] as const

export function QuotationList({
  quotations,
  activeStatus,
}: {
  quotations: Row[]
  activeStatus: QuotationStatus | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (!result.success) return setError(result.error ?? 'That change could not be saved.')
        router.refresh()
      } catch {
        setError('That change could not be saved. Refresh the page and try again.')
      }
    })
  }

  function remove(q: Row) {
    if (
      !window.confirm(
        `Delete ${q.quotationNumber}? It moves to the recycle bin, where a Super Admin can restore it.`
      )
    )
      return
    run(() => deleteQuotation(q.id))
  }

  const of = (status: QuotationStatus) => quotations.filter((q) => q.status === status)
  const sum = (rows: Row[]) => inr(rows.reduce((total, q) => total + q.totalAmount, 0))
  const reminder = of('REMINDER')
  const accepted = of('ACCEPTED')
  const declined = of('NOT_ACCEPTED')
  const decided = accepted.length + declined.length
  const winRate = decided === 0 ? '—' : `${Math.round((accepted.length / decided) * 100)}%`

  const visible = quotations.filter((q) => {
    if (activeStatus && q.status !== activeStatus) return false
    if (!query.trim()) return true
    const q2 = query.toLowerCase()
    return (
      q.quotationNumber.toLowerCase().includes(q2) ||
      q.clientName.toLowerCase().includes(q2) ||
      (q.reference ?? '').toLowerCase().includes(q2)
    )
  })

  return (
    <div className="flex flex-col gap-[18px]">
      <StatStrip
        stats={[
          { label: 'Awaiting reply', value: reminder.length, icon: BellRing, badge: sum(reminder) },
          { label: 'Accepted', value: accepted.length, icon: FileCheck, badge: sum(accepted), tone: 'green' },
          { label: 'Not accepted', value: declined.length, icon: FileX, badge: sum(declined) },
          { label: 'Win rate', value: winRate, icon: TrendingUp, badge: `of ${decided} decided` },
        ]}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((tab) => (
          <Chip
            key={tab.label}
            dark
            active={activeStatus === tab.value}
            count={tab.value ? of(tab.value).length : quotations.length}
            href={tab.value ? `/dashboard/quotations?status=${tab.value}` : '/dashboard/quotations'}
          >
            {tab.label}
          </Chip>
        ))}

        <span className="flex-1" />

        <label className="flex h-[30px] w-[240px] items-center gap-1.5 rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-2.5 text-[12.5px] focus-within:border-l-2a2a29">
          <Search className="h-[13px] w-[13px] shrink-0 text-i-9a9a97" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search quotations"
            aria-label="Search quotations"
            className="w-full bg-transparent outline-none placeholder:text-i-9a9a97"
          />
        </label>

        <Link
          href="/dashboard/quotations/new"
          className="flex h-[30px] items-center gap-1.5 rounded-[9px] bg-s-2a2a29 px-3 text-[12.5px] font-medium text-white transition hover:bg-s-000000"
        >
          <Plus className="h-3.5 w-3.5" />
          New quotation
        </Link>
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
              {quotations.length === 0 ? 'No quotations yet' : 'Nothing matches that search'}
            </p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              {quotations.length === 0
                ? 'Create one to send a client a priced breakdown.'
                : 'Try a different number or client name.'}
            </p>
          </div>
          {quotations.length === 0 && (
            <Link
              href="/dashboard/quotations/new"
              className="mt-1 rounded-lg bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
            >
              New quotation
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[14px] border border-l-ececea bg-s-ffffff">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead>
              <tr className="border-b border-l-f1f1ef bg-s-fbfbfa text-left text-xs text-i-8a8a87">
                <th className="px-[18px] py-2.5 font-normal">Number</th>
                <th className="px-3 py-2.5 font-normal">Client</th>
                <th className="px-3 py-2.5 font-normal">Reference</th>
                <th className="px-3 py-2.5 font-normal">Date</th>
                <th className="px-3 py-2.5 font-normal">Status</th>
                <th className="px-3 py-2.5 text-right font-normal">Total</th>
                <th className="w-24 px-4 py-3">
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
                      className="tabular-nums text-i-5e5e5b transition group-hover:text-i-3e7a2e"
                    >
                      {q.quotationNumber}
                    </Link>
                  </td>
                  <td className="px-3 py-3 font-medium">{q.clientName}</td>
                  <td className="px-3 py-3 text-i-7a7a77">{q.reference ?? '—'}</td>
                  <td className="px-3 py-3 tabular-nums text-i-7a7a77">{formatDate(q.createdAt)}</td>
                  <td className="px-3 py-3">
                    <StatusPicker
                      current={q.status}
                      disabled={pending}
                      onChange={(status) => run(() => setQuotationStatus({ id: q.id, status }))}
                    />
                  </td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">{inr(q.totalAmount)}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {q.status === 'ACCEPTED' ? (
                        // Accepted quotations are locked; keep the slot so icons stay aligned.
                        <span
                          title="Accepted quotations can’t be edited"
                          className="rounded-md p-1.5 text-i-e0e0de"
                        >
                          <Pencil className="h-4 w-4" />
                        </span>
                      ) : (
                        <Link
                          href={`/dashboard/quotations/${q.id}/edit`}
                          title="Edit"
                          aria-label={`Edit ${q.quotationNumber}`}
                          className="rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-f1f1ef hover:text-i-3e7a2e"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                      )}
                      <PrintQuotationButton
                        quotationId={q.id}
                        className="rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-f1f1ef hover:text-i-3e7a2e disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => remove(q)}
                        title="Move to recycle bin"
                        aria-label={`Delete ${q.quotationNumber}`}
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
