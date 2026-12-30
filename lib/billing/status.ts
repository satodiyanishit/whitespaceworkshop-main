/**
 * Statuses the screens show, derived from what's stored. Safe for the
 * browser — no database access here.
 *
 * - A quotation stores Draft / Sent / Approved / Rejected / Expired. One still
 *   in Draft or Sent past its "valid until" date shows as Expired without
 *   anybody having to change it.
 * - An invoice stores only Draft / Issued / Cancelled. Whether an issued one
 *   is Unpaid, Partially paid, Paid or Overdue comes from the payments on its
 *   billing case, so it can never disagree with the ledger.
 */

export type QuotationStatusValue = 'DRAFT' | 'SENT' | 'APPROVED' | 'REJECTED' | 'EXPIRED'
export type InvoiceStatusValue = 'DRAFT' | 'ISSUED' | 'CANCELLED'
export type InvoiceDisplayStatus = 'DRAFT' | 'CANCELLED' | 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERDUE'

export const QUOTATION_STATUS_LABEL: Record<QuotationStatusValue, string> = {
  DRAFT: 'Draft',
  SENT: 'Sent',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
}

export const INVOICE_STATUS_LABEL: Record<InvoiceDisplayStatus, string> = {
  DRAFT: 'Draft',
  CANCELLED: 'Cancelled',
  UNPAID: 'Unpaid',
  PARTIAL: 'Partially paid',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
}

export const PAYMENT_MODE_LABEL = {
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank transfer',
  SAVING_ACCOUNT: 'Saving account',
  CURRENT_ACCOUNT: 'Current account',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
} as const

export type PaymentModeValue = keyof typeof PAYMENT_MODE_LABEL

/** Today's date in India, as YYYY-MM-DD — the studio's calendar day. */
export function istDay(value: Date | string = new Date()) {
  const d = typeof value === 'string' ? new Date(value) : value
  return new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10)
}

export function effectiveQuotationStatus(
  status: QuotationStatusValue,
  validUntil: Date | string | null | undefined,
  today = istDay()
): QuotationStatusValue {
  if ((status === 'DRAFT' || status === 'SENT') && validUntil && istDay(validUntil) < today) {
    return 'EXPIRED'
  }
  return status
}

/** `total` and `received` in paise. */
export function invoiceDisplayStatus(
  invoice: { status: InvoiceStatusValue; dueDate: Date | string | null | undefined },
  total: number,
  received: number,
  today = istDay()
): InvoiceDisplayStatus {
  if (invoice.status === 'DRAFT') return 'DRAFT'
  if (invoice.status === 'CANCELLED') return 'CANCELLED'
  if (received >= total) return 'PAID'
  if (invoice.dueDate && istDay(invoice.dueDate) < today) return 'OVERDUE'
  return received > 0 ? 'PARTIAL' : 'UNPAID'
}
