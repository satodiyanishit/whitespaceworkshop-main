import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getInvoiceDetail } from '@/lib/actions/invoices'
import { InvoiceDetailView } from '@/components/modules/invoices/invoice-detail'

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const invoice = await getInvoiceDetail(id)
  if (!invoice) notFound()

  return (
    <div>
      <Link href="/dashboard/invoices" className="mb-4 inline-flex items-center gap-1.5 text-sm text-i-8a8a87 transition hover:text-i-3e7a2e">
        <ArrowLeft className="h-4 w-4" />
        Invoices
      </Link>
      <InvoiceDetailView invoice={invoice} />
    </div>
  )
}
