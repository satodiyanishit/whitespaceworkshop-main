'use client'

import { Badge, TONE_CLASS, type Tone } from '@/components/ui/kit'
import {
  INVOICE_STATUS_LABEL,
  QUOTATION_STATUS_LABEL,
  type InvoiceDisplayStatus,
  type QuotationStatusValue,
} from '@/lib/billing/status'

export const QUOTATION_TONE: Record<QuotationStatusValue, Tone> = {
  DRAFT: 'neutral',
  SENT: 'blue',
  APPROVED: 'green',
  REJECTED: 'red',
  EXPIRED: 'amber',
}

export const INVOICE_TONE: Record<InvoiceDisplayStatus, Tone> = {
  DRAFT: 'neutral',
  CANCELLED: 'neutral',
  UNPAID: 'blue',
  PARTIAL: 'amber',
  PAID: 'green',
  OVERDUE: 'red',
}

export const QUOTATION_STATUSES: QuotationStatusValue[] = ['DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED']

export function QuotationStatusBadge({ status }: { status: QuotationStatusValue }) {
  return <Badge tone={QUOTATION_TONE[status]}>{QUOTATION_STATUS_LABEL[status]}</Badge>
}

export function InvoiceStatusBadge({ status }: { status: InvoiceDisplayStatus }) {
  return (
    <Badge tone={INVOICE_TONE[status]} className={status === 'CANCELLED' ? 'line-through' : ''}>
      {INVOICE_STATUS_LABEL[status]}
    </Badge>
  )
}

/**
 * Status changed in place. `shown` is what the list displays (a sent
 * quotation past its date shows Expired); `stored` is what's saved.
 */
export function QuotationStatusSelect({
  stored,
  shown,
  disabled,
  onChange,
}: {
  stored: QuotationStatusValue
  shown: QuotationStatusValue
  disabled?: boolean
  onChange: (status: QuotationStatusValue) => void
}) {
  return (
    <select
      value={stored}
      disabled={disabled}
      aria-label="Quotation status"
      title={shown !== stored ? `Past its valid-until date — saved as ${QUOTATION_STATUS_LABEL[stored]}` : undefined}
      onChange={(e) => onChange(e.target.value as QuotationStatusValue)}
      className={`rounded-md border-0 px-2 py-0.5 text-[11.5px] outline-none transition focus:ring-2 focus:ring-l-2a2a29/30 disabled:opacity-60 ${TONE_CLASS[QUOTATION_TONE[shown]]}`}
    >
      {QUOTATION_STATUSES.map((s) => (
        <option key={s} value={s}>
          {s === stored && shown !== stored ? `${QUOTATION_STATUS_LABEL[shown]} (was ${QUOTATION_STATUS_LABEL[s]})` : QUOTATION_STATUS_LABEL[s]}
        </option>
      ))}
    </select>
  )
}
