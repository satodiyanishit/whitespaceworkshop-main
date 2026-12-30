import { notFound, redirect } from 'next/navigation'
import { getInvoiceDetail } from '@/lib/actions/invoices'
import { getEditorOptions } from '@/lib/actions/billing'
import { detailToDraft } from '@/lib/billing/draft'
import { DocumentEditor } from '@/components/modules/billing/document-editor'

/** Drafts only: an issued invoice is reopened (with a reason) first. */
export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const inv = await getInvoiceDetail(id)
  if (!inv) notFound()
  if (inv.status !== 'DRAFT') redirect(`/dashboard/invoices/${id}`)

  const options = await getEditorOptions(inv.items.map((i) => i.serviceId ?? ''))
  const initial = detailToDraft({ ...inv, date: inv.invoiceDate, endDate: inv.dueDate })

  return (
    <DocumentEditor
      mode="invoice"
      kind="ITEMIZED"
      documentId={inv.id}
      initial={initial}
      options={options}
      backHref={`/dashboard/invoices/${inv.id}`}
      lockClient={!!inv.quotation}
    />
  )
}
