import { listQuotations } from '@/lib/actions/quotations'
import { QuotationList } from '@/components/modules/quotations/quotation-list'
import type { QuotationStatusValue } from '@/lib/billing/status'

type Search = { status?: string; kind?: string }

const STATUSES: QuotationStatusValue[] = ['DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED']

export default async function QuotationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { status, kind } = await searchParams
  const activeStatus = STATUSES.includes(status as QuotationStatusValue) ? (status as QuotationStatusValue) : null
  const activeKind = kind === 'ITEMIZED' || kind === 'PROPOSAL' ? kind : null

  // Every quotation comes back so the figures and tab counts cover them all;
  // the tabs filter on the client. listQuotations is Super Admin only.
  const quotations = await listQuotations()

  return <QuotationList quotations={quotations} activeStatus={activeStatus} activeKind={activeKind} />
}
