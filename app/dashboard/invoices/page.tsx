import { listInvoices } from '@/lib/actions/invoices'
import { InvoiceList } from '@/components/modules/invoices/invoice-list'
import type { InvoiceDisplayStatus } from '@/lib/billing/status'

const STATUSES: InvoiceDisplayStatus[] = ['DRAFT', 'UNPAID', 'PARTIAL', 'OVERDUE', 'PAID', 'CANCELLED']

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  const active = STATUSES.includes(status as InvoiceDisplayStatus) ? (status as InvoiceDisplayStatus) : null
  const invoices = await listInvoices()
  return <InvoiceList invoices={invoices} activeStatus={active} />
}
