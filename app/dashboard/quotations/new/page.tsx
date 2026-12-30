import { getEditorOptions } from '@/lib/actions/billing'
import { emptyDraft, withClient } from '@/lib/billing/draft'
import { DocumentEditor } from '@/components/modules/billing/document-editor'

/** New quotation, or a proposal with ?kind=proposal. From a client's page: ?clientId=. */
export default async function NewQuotationPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string; kind?: string }>
}) {
  const { clientId, kind: kindParam } = await searchParams
  const kind = kindParam === 'proposal' ? 'PROPOSAL' : 'ITEMIZED'
  const options = await getEditorOptions()

  const starter = kind === 'PROPOSAL' ? options.starter.proposal : options.starter.quotation
  let initial = emptyDraft(kind, starter.plain, 15)
  const client = options.clients.find((c) => c.id === clientId)
  if (client) initial = withClient(initial, client)

  return (
    <DocumentEditor
      mode="quotation"
      kind={kind}
      initial={initial}
      options={options}
      backHref={client ? `/dashboard/clients/${client.id}` : '/dashboard/quotations'}
      // A blank new quotation survives a refresh; one started from a client starts fresh.
      persistDraft={!client}
    />
  )
}
