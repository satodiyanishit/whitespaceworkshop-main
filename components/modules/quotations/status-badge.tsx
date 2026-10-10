import type { QuotationStatus } from '@prisma/client'

export const QUOTATION_STATUS_STYLE: Record<QuotationStatus, string> = {
  REMINDER: 'bg-[#FBF1E1] text-[#A87A2E]',
  ACCEPTED: 'bg-[#E8F1EA] text-[#3F7A50]',
  NOT_ACCEPTED: 'bg-[#FBEAE6] text-[#C1443B]',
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
