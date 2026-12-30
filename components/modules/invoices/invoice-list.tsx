'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AlertTriangle, CircleDollarSign, Plus, ReceiptText, Search, Wallet } from 'lucide-react'
import type { InvoiceListRow } from '@/lib/actions/invoices'
import { INVOICE_STATUS_LABEL, type InvoiceDisplayStatus } from '@/lib/billing/status'
import { formatDate, inr } from '@/lib/format'
import { Badge, Chip, StatStrip } from '@/components/ui/kit'
import { InvoiceStatusBadge } from '@/components/modules/billing/status'
import { PrintDocumentButton } from '@/components/documents/print-button'

const TABS: (InvoiceDisplayStatus | null)[] = [null, 'DRAFT', 'UNPAID', 'PARTIAL', 'OVERDUE', 'PAID', 'CANCELLED']

export function InvoiceList({ invoices, activeStatus }: { invoices: InvoiceListRow[]; activeStatus: InvoiceDisplayStatus | null }) {
  const [query, setQuery] = useState('')
  const count = (s: InvoiceDisplayStatus) => invoices.filter((i) => i.displayStatus === s).length
  const live = invoices.filter((i) => i.status === 'ISSUED')
  const outstanding = live.reduce((s, i) => s + Math.max(i.balance, 0), 0)
  const overdue = live.filter((i) => i.displayStatus === 'OVERDUE').reduce((s, i) => s + Math.max(i.balance, 0), 0)
  const received = invoices.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + i.received, 0)

  const needle = query.trim().toLowerCase()
  const visible = invoices.filter((i) => {
    if (activeStatus && i.displayStatus !== activeStatus) return false
    if (!needle) return true
    return [i.number, i.clientName, i.projectName, i.quotation?.number].some((v) => (v ?? '').toLowerCase().includes(needle))
  })

  return (
    <div className="flex flex-col gap-[18px]">
      <StatStrip
        stats={[
          { label: 'Issued invoices', value: live.length, icon: ReceiptText },
          { label: 'Received', value: inr(received), icon: Wallet },
          { label: 'Outstanding', value: inr(outstanding), icon: CircleDollarSign, href: '/dashboard/ledger' },
          { label: 'Overdue', value: inr(overdue), icon: AlertTriangle, tone: overdue > 0 ? 'red' : 'neutral', href: '/dashboard/invoices?status=OVERDUE' },
        ]}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((s) => (
          <Chip key={s ?? 'all'} dark active={activeStatus === s} count={s ? count(s) : invoices.length} href={s ? `/dashboard/invoices?status=${s}` : '/dashboard/invoices'}>
            {s ? INVOICE_STATUS_LABEL[s] : 'All'}
          </Chip>
        ))}
      </div>

      {/* Same toolbar as Quotations: search left, the action right. */}
      <div className="-mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-[34px] w-full items-center gap-1.5 rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-2.5 text-[12.5px] focus-within:border-l-2a2a29 sm:w-[260px]">
          <Search className="h-[13px] w-[13px] shrink-0 text-i-9a9a97" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Number, client, project" aria-label="Search invoices" className="w-full bg-transparent outline-none placeholder:text-i-9a9a97" />
        </label>
        <Link href="/dashboard/invoices/new" className="flex h-[34px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] bg-s-2a2a29 px-3.5 text-[12.5px] font-medium text-white transition hover:bg-s-000000">
          <Plus className="h-3.5 w-3.5" /> New invoice
        </Link>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-l-dadad8 py-16 text-center">
          <ReceiptText className="h-6 w-6 text-i-c9c9c6" />
          <div>
            <p className="text-sm font-medium text-i-1f1f1e">{invoices.length === 0 ? 'No invoices yet' : 'Nothing matches'}</p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              {invoices.length === 0 ? 'Convert an approved quotation, or make an invoice directly.' : 'Try another filter, number or client name.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-[14px] border border-l-ececea bg-s-ffffff">
          <table className="w-full min-w-[900px] text-[13px]">
            <thead>
              <tr className="border-b border-l-f1f1ef bg-s-fbfbfa text-left text-xs text-i-8a8a87">
                <th className="px-[18px] py-2.5 font-normal">Number</th>
                <th className="px-3 py-2.5 font-normal">Client</th>
                <th className="px-3 py-2.5 font-normal">Date</th>
                <th className="px-3 py-2.5 font-normal">Due</th>
                <th className="px-3 py-2.5 font-normal">Status</th>
                <th className="px-3 py-2.5 text-right font-normal">Total</th>
                <th className="px-3 py-2.5 text-right font-normal">Balance</th>
                <th className="w-14 px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-l-f4f4f2">
              {visible.map((i) => (
                <tr key={i.id} className="group transition hover:bg-s-fafaf9">
                  <td className="px-[18px] py-3">
                    <Link href={`/dashboard/invoices/${i.id}`} className={`tabular-nums text-i-3a3a39 transition group-hover:text-i-3e7a2e ${i.status === 'CANCELLED' ? 'line-through' : ''}`}>
                      {i.number}
                    </Link>
                    <div className="mt-0.5 flex gap-1">
                      {i.gstEnabled && <Badge>GST</Badge>}
                      {i.quotation && <span className="text-[11px] text-i-9a9a97">{i.quotation.number}</span>}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-medium">{i.clientName}</div>
                    {i.projectName && <div className="text-xs text-i-8a8a87">{i.projectName}</div>}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-i-7a7a77">{formatDate(i.date)}</td>
                  <td className={`px-3 py-3 tabular-nums ${i.displayStatus === 'OVERDUE' ? 'text-i-c2413a' : 'text-i-7a7a77'}`}>{formatDate(i.dueDate)}</td>
                  <td className="px-3 py-3"><InvoiceStatusBadge status={i.displayStatus} /></td>
                  <td className="px-3 py-3 text-right font-medium tabular-nums">{inr(i.total)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {i.status === 'CANCELLED' ? <span className="text-i-c9c9c6">—</span> : i.balance > 0 ? inr(i.balance) : <span className="text-i-3e7a2e">Paid</span>}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <PrintDocumentButton url={`/print/invoices/${i.id}`} className="rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-f1f1ef hover:text-i-3e7a2e disabled:opacity-50" />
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
