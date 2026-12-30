'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence } from 'motion/react'
import { Ban, FileText, Pencil, Send, Trash2, Undo2 } from 'lucide-react'
import { cancelInvoice, deleteInvoice, issueInvoice, reopenInvoice, type InvoiceDetail } from '@/lib/actions/invoices'
import { invoiceDocument } from '@/lib/billing/to-document'
import { formatDate, formatDateTime, inrExact } from '@/lib/format'
import { Badge, Panel } from '@/components/ui/kit'
import { DocumentView, ScaledDocument } from '@/components/documents/document-view'
import { PrintDocumentButton } from '@/components/documents/print-button'
import { InvoiceStatusBadge } from '@/components/modules/billing/status'
import { PaymentsPanel, ReasonDialog, VersionsPanel } from '@/components/modules/billing/payments-panel'

const btn =
  'flex items-center gap-1.5 rounded-lg border border-l-ececea bg-s-ffffff px-3 py-1.5 text-[13px] font-medium text-i-3a3a39 transition hover:border-l-d6d6d3 hover:text-i-3e7a2e disabled:opacity-50'

export function InvoiceDetailView({ invoice: inv }: { invoice: InvoiceDetail }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState<'reopen' | 'cancel' | null>(null)

  function run(action: () => Promise<{ success: boolean; error?: string }>, then?: () => void) {
    setError(null)
    startTransition(async () => {
      try {
        const r = await action()
        if (!r.success) return setError(r.error ?? 'That could not be done.')
        if (then) then()
        else router.refresh()
      } catch {
        setError('That could not be done. Refresh the page and try again.')
      }
    })
  }

  const cancelled = inv.status === 'CANCELLED'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-l-ececea bg-s-ffffff px-[18px] py-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-medium tabular-nums tracking-tight">{inv.number}</h1>
            <InvoiceStatusBadge status={inv.displayStatus} />
            <Badge>{inv.gstEnabled ? `GST ${inv.gstRate}%` : 'Without GST'}</Badge>
            {inv.quotation && (
              <Link href={`/dashboard/quotations/${inv.quotation.id}`} className="text-xs text-i-8a8a87 hover:text-i-3e7a2e">
                from {inv.quotation.number}
              </Link>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-i-7a7a77">
            {inv.client ? <Link href={`/dashboard/clients/${inv.client.id}`} className="hover:text-i-3e7a2e">{inv.clientName}</Link> : inv.clientName}
            {inv.projectName && <> · {inv.projectName}</>} · {formatDate(inv.invoiceDate)}
            {inv.dueDate && <> · due {formatDate(inv.dueDate)}</>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {inv.status === 'DRAFT' && (
            <>
              <Link href={`/dashboard/invoices/${inv.id}/edit`} className={btn}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Link>
              <button
                type="button"
                disabled={pending}
                onClick={() => window.confirm(`Issue ${inv.number}? It's then locked — changing it later needs a reason.`) && run(() => issueInvoice(inv.id))}
                className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3 py-1.5 text-[13px] font-medium text-white transition hover:bg-s-000000 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Issue
              </button>
            </>
          )}
          {inv.status === 'ISSUED' && (
            <button type="button" disabled={pending} onClick={() => setAsking('reopen')} className={btn}>
              <Undo2 className="h-3.5 w-3.5" /> Revise
            </button>
          )}
          <PrintDocumentButton url={`/print/invoices/${inv.id}`} variant="print" label="Print" className={btn} />
          <PrintDocumentButton url={`/print/invoices/${inv.id}`} label="Download PDF" className={btn} />
          {!cancelled && (
            <button type="button" disabled={pending} onClick={() => setAsking('cancel')} className={btn}>
              <Ban className="h-3.5 w-3.5" /> Cancel invoice
            </button>
          )}
          {inv.status !== 'ISSUED' && (
            <button
              type="button"
              disabled={pending}
              onClick={() => window.confirm(`Delete ${inv.number}? It moves to the recycle bin.`) && run(() => deleteInvoice(inv.id), () => router.push('/dashboard/invoices'))}
              aria-label="Delete this invoice"
              title="Move to recycle bin"
              className="rounded-lg p-2 text-i-8a8a87 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">{error}</p>}
      {cancelled && (
        <p className="rounded-lg bg-s-f1f1ef px-3.5 py-2.5 text-sm text-i-6e6e6b">
          Cancelled {formatDateTime(inv.cancelledAt)}{inv.cancelReason ? ` — ${inv.cancelReason}` : ''}. It no longer counts towards what the client owes.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)]">
        <div className="min-w-0 rounded-2xl border border-l-ececea bg-s-f4f4f2 p-4">
          <ScaledDocument>
            <DocumentView doc={invoiceDocument(inv)} />
          </ScaledDocument>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Summary">
            <dl className="space-y-1 text-[13px] tabular-nums">
              <div className="flex justify-between"><dt className="text-i-7a7a77">Subtotal</dt><dd>{inrExact(inv.totals.subtotal)}</dd></div>
              {inv.discountEnabled && inv.totals.discount > 0 && (
                <div className="flex justify-between"><dt className="text-i-7a7a77">Discount</dt><dd>− {inrExact(inv.totals.discount)}</dd></div>
              )}
              {inv.gstEnabled && (
                <div className="flex justify-between"><dt className="text-i-7a7a77">GST @ {inv.gstRate}%</dt><dd>{inrExact(inv.totals.gst)}</dd></div>
              )}
              <div className="flex justify-between border-t border-l-f1f1ef pt-1 font-medium"><dt>Total</dt><dd>{inrExact(inv.totals.total)}</dd></div>
            </dl>
            {inv.issuedAt && <p className="mt-3 border-t border-l-f1f1ef pt-3 text-[12.5px] text-i-7a7a77">Issued {formatDateTime(inv.issuedAt)}</p>}
            {inv.quotation && (
              <Link href={`/dashboard/quotations/${inv.quotation.id}`} className="mt-2 flex items-center gap-1 text-[12.5px] text-i-6e6e6b hover:text-i-3e7a2e">
                <FileText className="h-3.5 w-3.5" /> Quotation {inv.quotation.number}
              </Link>
            )}
          </Panel>

          <PaymentsPanel billingCaseId={inv.billingCaseId} payments={inv.payments} money={inv.money} canAdd={!cancelled} />
          <VersionsPanel versions={inv.versions} />
        </div>
      </div>

      <AnimatePresence>
        {asking === 'reopen' && (
          <ReasonDialog
            title={`Revise ${inv.number}`}
            description="It goes back to draft so it can be edited, then issued again. The reason is kept in its history."
            confirmLabel="Reopen for revision"
            onConfirm={(reason) => reopenInvoice(inv.id, reason)}
            onClose={() => setAsking(null)}
          />
        )}
        {asking === 'cancel' && (
          <ReasonDialog
            title={`Cancel ${inv.number}`}
            description={
              inv.quotation
                ? 'It stays on record under its number but stops counting; the quotation can then be invoiced again.'
                : 'It stays on record under its number but stops counting.'
            }
            confirmLabel="Cancel invoice"
            danger
            onConfirm={(reason) => cancelInvoice(inv.id, reason)}
            onClose={() => setAsking(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
