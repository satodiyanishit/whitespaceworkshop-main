import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPaymentStatement } from '@/lib/actions/billing'
import { pdfTitle, statementDocument } from '@/lib/billing/to-document'
import { PrintHost } from '@/components/documents/print-host'

/**
 * A billing case's payment statement — against its invoice if it has one,
 * otherwise its quotation. Super Admin only (proxy.ts and the action).
 */

type Params = { params: Promise<{ caseId: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { caseId } = await params
  const s = await getPaymentStatement(caseId)
  return { title: s ? pdfTitle(s.documentNumber, s.clientName, 'Payment Statement') : 'Payment statement' }
}

export default async function StatementPrintPage({ params }: Params) {
  const { caseId } = await params
  const s = await getPaymentStatement(caseId)
  if (!s) notFound()
  return <PrintHost doc={statementDocument(s)} backHref={s.documentHref} backLabel="Back" />
}
