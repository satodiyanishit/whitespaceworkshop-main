import { listQuotations } from '@/lib/actions/quotations'
import { QuotationList } from '@/components/modules/quotations/quotation-list'

type Search = { status?: string }

const VALID = ['REMINDER', 'ACCEPTED', 'NOT_ACCEPTED'] as const
type Status = (typeof VALID)[number]

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  const { status } = await searchParams
  const active = VALID.includes(status as Status) ? (status as Status) : undefined

  // Every quotation comes back so the figures and tab counts cover them all;
  // the status tab filters on the client.
  const rows = await listQuotations()

  // Decimals can't cross into a client component, so flatten them here.
  const quotations = rows.map((q) => ({
    id: q.id,
    quotationNumber: q.quotationNumber,
    status: q.status,
    clientName: q.clientName,
    reference: q.reference,
    itemCount: q.items.length,
    totalAmount: Number(q.totalAmount),
    createdAt: q.createdAt,
  }))

  return (
    <div>
      <QuotationList quotations={quotations} activeStatus={active ?? null} />
    </div>
  )
}
