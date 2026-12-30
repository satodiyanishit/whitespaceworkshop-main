import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getQuotationDetail } from '@/lib/actions/quotations'
import { pdfTitle, quotationDocument } from '@/lib/billing/to-document'
import { PrintHost } from '@/components/documents/print-host'

/**
 * A quotation or proposal, print-ready. Outside /dashboard so there's no app
 * shell; proxy.ts and getQuotationDetail both keep it Super Admin only.
 */

type Params = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params
  const q = await getQuotationDetail(id)
  return { title: q ? pdfTitle(q.number, q.clientName) : 'Quotation' }
}

export default async function QuotationPrintPage({ params }: Params) {
  const { id } = await params
  const q = await getQuotationDetail(id)
  if (!q) notFound()
  return <PrintHost doc={quotationDocument(q)} backHref={`/dashboard/quotations/${q.id}`} backLabel="Back to quotation" />
}
