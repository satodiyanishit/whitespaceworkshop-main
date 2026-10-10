'use client'

import type { QuotationStatus } from '@prisma/client'
import {
  QUOTATION_STATUSES,
  QUOTATION_STATUS_LABEL,
  QUOTATION_STATUS_STYLE,
} from './status-badge'

/**
 * Where a quotation stands, changed in place — on the list or on the
 * quotation itself. There's no send/accept workflow behind it any more:
 * it's simply reminder, accepted, or not accepted.
 */
export function StatusPicker({
  current,
  disabled,
  onChange,
}: {
  current: QuotationStatus
  disabled?: boolean
  onChange: (status: QuotationStatus) => void
}) {
  return (
    <select
      value={current}
      disabled={disabled}
      aria-label="Quotation status"
      onChange={(e) => onChange(e.target.value as QuotationStatus)}
      className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium outline-none transition focus:ring-2 focus:ring-[#C1502E]/30 disabled:opacity-60 ${QUOTATION_STATUS_STYLE[current]}`}
    >
      {QUOTATION_STATUSES.map((status) => (
        <option key={status} value={status}>
          {QUOTATION_STATUS_LABEL[status]}
        </option>
      ))}
    </select>
  )
}
