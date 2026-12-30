import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getInvoiceDetail } from '@/lib/actions/invoices'
import { invoiceDocument, pdfTitle } from '@/lib/billing/to-document'
import { PrintHost } from '@/components/documents/print-host'

/** An invoice, print-ready. Super Admin only (proxy.ts and getInvoiceDetail). */

type Params = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params
  const inv = await getInvoiceDetail(id)
  return { title: inv ? pdfTitle(inv.number, inv.clientName) : 'Invoice' }
}

export default async function InvoicePrintPage({ params }: Params) {
  const { id } = await params
  const inv = await getInvoiceDetail(id)
  if (!inv) notFound()
  return <PrintHost doc={invoiceDocument(inv)} backHref={`/dashboard/invoices/${inv.id}`} backLabel="Back to invoice" />
}
