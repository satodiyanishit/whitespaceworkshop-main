import { getLedger, type LedgerFilters } from '@/lib/actions/billing'
import { PAYMENT_MODES } from '@/lib/validations/billing'
import { LedgerView } from '@/components/modules/ledger/ledger-view'

type Search = { from?: string; to?: string; mode?: string; q?: string }

/** Client payments against quotations and invoices. Super Admin only. */
export default async function LedgerPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams
  const filters: LedgerFilters = {
    from: sp.from,
    to: sp.to,
    mode: PAYMENT_MODES.includes(sp.mode as (typeof PAYMENT_MODES)[number]) ? (sp.mode as LedgerFilters['mode']) : undefined,
    q: sp.q,
  }
  const ledger = await getLedger(filters)
  return <LedgerView ledger={ledger} filters={filters} />
}
