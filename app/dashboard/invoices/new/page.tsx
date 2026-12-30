import { getEditorOptions } from '@/lib/actions/billing'
import { emptyDraft, withClient } from '@/lib/billing/draft'
import { DocumentEditor } from '@/components/modules/billing/document-editor'

/** An invoice made directly, without a quotation. */
export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ clientId?: string }> }) {
  const { clientId } = await searchParams
  const options = await getEditorOptions()

  let initial = emptyDraft('ITEMIZED', options.starter.invoice.plain, 15)
  const client = options.clients.find((c) => c.id === clientId)
  if (client) initial = withClient(initial, client)

  return (
    <DocumentEditor
      mode="invoice"
      kind="ITEMIZED"
      initial={initial}
      options={options}
      backHref="/dashboard/invoices"
      persistDraft={!client}
    />
  )
}
