'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, FileOutput, Pencil, Trash2 } from 'lucide-react'
import {
  deleteQuotation,
  duplicateQuotation,
  setQuotationStatus,
  type QuotationDetail,
} from '@/lib/actions/quotations'
import { convertQuotationToInvoice } from '@/lib/actions/invoices'
import { quotationDocument } from '@/lib/billing/to-document'
import { formatDate, inrExact } from '@/lib/format'
import { Badge, Panel } from '@/components/ui/kit'
import { DocumentView, ScaledDocument } from '@/components/documents/document-view'
import { PrintDocumentButton } from '@/components/documents/print-button'
import { QuotationStatusSelect } from '@/components/modules/billing/status'
import { PaymentsPanel, VersionsPanel } from '@/components/modules/billing/payments-panel'

const btn =
  'flex items-center gap-1.5 rounded-lg border border-l-ececea bg-s-ffffff px-3 py-1.5 text-[13px] font-medium text-i-3a3a39 transition hover:border-l-d6d6d3 hover:text-i-3e7a2e disabled:opacity-50'

export function QuotationDetailView({ quotation: q }: { quotation: QuotationDetail }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function run(action: () => Promise<{ success: boolean; error?: string; id?: string }>, then?: (id?: string) => void) {
    setError(null)
    startTransition(async () => {
      try {
        const r = await action()
        if (!r.success) return setError(r.error ?? 'That could not be done.')
        if (then) then(r.id)
        else router.refresh()
      } catch {
        setError('That could not be done. Refresh the page and try again.')
      }
    })
  }

  const what = q.kind === 'PROPOSAL' ? 'proposal' : 'quotation'

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-l-ececea bg-s-ffffff px-[18px] py-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-medium tabular-nums tracking-tight">{q.number}</h1>
            <QuotationStatusSelect
              stored={q.status}
              shown={q.displayStatus}
              disabled={pending}
              onChange={(s) => run(() => setQuotationStatus(q.id, s))}
            />
            {q.kind === 'PROPOSAL' && <Badge>Proposal</Badge>}
            <Badge>{q.gstEnabled ? `GST ${q.gstRate}%` : 'Without GST'}</Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-i-7a7a77">
            {q.client ? (
              <Link href={`/dashboard/clients/${q.client.id}`} className="hover:text-i-3e7a2e">{q.clientName}</Link>
            ) : (
              q.clientName
            )}
            {q.projectName && <> · {q.projectName}</>} · {formatDate(q.quotationDate)}
            {q.validUntil && <> · valid until {formatDate(q.validUntil)}</>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!q.liveInvoiceId && (
            <Link href={`/dashboard/quotations/${q.id}/edit`} className={btn}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Link>
          )}
          <button type="button" disabled={pending} onClick={() => run(() => duplicateQuotation(q.id), (id) => id && router.push(`/dashboard/quotations/${id}/edit`))} className={btn}>
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <PrintDocumentButton url={`/print/quotations/${q.id}`} variant="print" label="Print" className={btn} />
          <PrintDocumentButton url={`/print/quotations/${q.id}`} label="Download PDF" className={btn} />
          {q.liveInvoiceId ? (
            <Link href={`/dashboard/invoices/${q.liveInvoiceId}`} className={btn}>
              <FileOutput className="h-3.5 w-3.5" /> View invoice
            </Link>
          ) : (
            <button
              type="button"
              disabled={pending || q.status === 'REJECTED'}
              title={q.status === 'REJECTED' ? 'Rejected quotations can’t be invoiced' : undefined}
              onClick={() => {
                if (!window.confirm(`Convert ${q.number} into an invoice? The client, lines, pricing and studio details are copied across; the quotation is marked Approved.`)) return
                run(() => convertQuotationToInvoice(q.id), (id) => id && router.push(`/dashboard/invoices/${id}`))
              }}
              className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3 py-1.5 text-[13px] font-medium text-white transition hover:bg-s-000000 disabled:opacity-50"
            >
              <FileOutput className="h-3.5 w-3.5" /> Convert to invoice
            </button>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => window.confirm(`Delete ${q.number}? It moves to the recycle bin.`) && run(() => deleteQuotation(q.id), () => router.push('/dashboard/quotations'))}
            aria-label={`Delete this ${what}`}
            title="Move to recycle bin"
            className="rounded-lg p-2 text-i-8a8a87 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">{error}</p>}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)]">
        <div className="min-w-0 rounded-2xl border border-l-ececea bg-s-f4f4f2 p-4">
          <ScaledDocument>
            <DocumentView doc={quotationDocument(q)} />
          </ScaledDocument>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Summary">
            <dl className="space-y-1 text-[13px] tabular-nums">
              <div className="flex justify-between"><dt className="text-i-7a7a77">Subtotal</dt><dd>{inrExact(q.totals.subtotal)}</dd></div>
              {q.discountEnabled && q.totals.discount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-i-7a7a77">Discount{q.discountType === 'PERCENT' ? ` (${q.discountValue}%)` : ''}</dt>
                  <dd>− {inrExact(q.totals.discount)}</dd>
                </div>
              )}
              {q.gstEnabled && (
                <div className="flex justify-between"><dt className="text-i-7a7a77">GST @ {q.gstRate}%</dt><dd>{inrExact(q.totals.gst)}</dd></div>
              )}
              <div className="flex justify-between border-t border-l-f1f1ef pt-1 font-medium"><dt>Total</dt><dd>{inrExact(q.totals.total)}</dd></div>
            </dl>
            {(q.reference || q.projectDescription) && (
              <div className="mt-3 space-y-1 border-t border-l-f1f1ef pt-3 text-[12.5px] text-i-7a7a77">
                {q.reference && <p>Referred by {q.reference}</p>}
                {q.projectDescription && <p className="whitespace-pre-wrap">{q.projectDescription}</p>}
              </div>
            )}
            {q.projects.length > 0 && (
              <div className="mt-3 border-t border-l-f1f1ef pt-3 text-[12.5px]">
                {q.projects.map((p) => (
                  <Link key={p.id} href={`/dashboard/projects/${p.id}`} className="block text-i-6e6e6b hover:text-i-3e7a2e">Project: {p.title}</Link>
                ))}
              </div>
            )}
          </Panel>

          <PaymentsPanel billingCaseId={q.billingCaseId} payments={q.payments} money={q.money} />

          {q.invoices.length > 0 && (
            <Panel title="Invoices">
              <ul className="space-y-1 text-[13px]">
                {q.invoices.map((i) => (
                  <li key={i.id} className="flex items-center justify-between">
                    <Link href={`/dashboard/invoices/${i.id}`} className={`tabular-nums hover:text-i-3e7a2e ${i.status === 'CANCELLED' ? 'text-i-9a9a97 line-through' : ''}`}>
                      {i.number}
                    </Link>
                    <span className="tabular-nums text-i-7a7a77">{inrExact(i.total)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <VersionsPanel versions={q.versions} />
        </div>
      </div>
    </div>
  )
}
