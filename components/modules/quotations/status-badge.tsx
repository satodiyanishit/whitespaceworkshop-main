import type { QuotationStatus } from '@prisma/client'

export const QUOTATION_STATUS_STYLE: Record<QuotationStatus, string> = {
  REMINDER: 'bg-s-fbf0d9 text-i-a9741c',
  ACCEPTED: 'bg-s-e3f4dc text-i-3e7a2e',
  NOT_ACCEPTED: 'bg-s-fbe3e1 text-i-c2413a',
}

export const QUOTATION_STATUS_LABEL: Record<QuotationStatus, string> = {
  REMINDER: 'Reminder',
  ACCEPTED: 'Accepted',
  NOT_ACCEPTED: 'Not accepted',
}

export const QUOTATION_STATUSES: QuotationStatus[] = ['REMINDER', 'ACCEPTED', 'NOT_ACCEPTED']

export function StatusBadge({ status }: { status: QuotationStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${QUOTATION_STATUS_STYLE[status]}`}>
      {QUOTATION_STATUS_LABEL[status]}
    </span>
  )
}
