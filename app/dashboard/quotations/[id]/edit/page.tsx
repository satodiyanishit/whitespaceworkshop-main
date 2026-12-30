import { notFound, redirect } from 'next/navigation'
import { getQuotationDetail } from '@/lib/actions/quotations'
import { getEditorOptions } from '@/lib/actions/billing'
import { detailToDraft } from '@/lib/billing/draft'
import { DocumentEditor } from '@/components/modules/billing/document-editor'

export default async function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const q = await getQuotationDetail(id)
  if (!q) notFound()
  // Once invoiced, the invoice is the record — updateQuotation refuses too.
  if (q.liveInvoiceId) redirect(`/dashboard/quotations/${id}`)

  const options = await getEditorOptions(q.items.map((i) => i.serviceId ?? ''))
  const initial = detailToDraft({ ...q, date: q.quotationDate, endDate: q.validUntil })

  return (
    <DocumentEditor
      mode="quotation"
      kind={q.kind}
      documentId={q.id}
      initial={initial}
      options={options}
      backHref={`/dashboard/quotations/${q.id}`}
    />
  )
}
