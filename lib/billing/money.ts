/**
 * Billing arithmetic, shared by the editor's live preview and the server.
 *
 * Everything is done in whole paise (and quantities in hundredths), so no
 * float ever touches a rupee: 0.1 + 0.2 problems can't reach a total. The
 * server always recomputes from the lines with these same functions — a
 * total sent by the browser is never trusted.
 *
 * Order, as the studio wants it: lines → subtotal → discount off the
 * subtotal → taxable amount → GST on the taxable amount → total. One GST
 * line only (the studio bills inside one state).
 */

export type DiscountType = 'PERCENT' | 'AMOUNT'

export type LineInput = { quantity: number | string; rate: number | string }

export type TotalsInput = {
  lines: LineInput[]
  discountEnabled: boolean
  discountType: DiscountType
  /** A percentage (0–100) or a ₹ amount, per discountType. */
  discountValue: number | string
  gstEnabled: boolean
  /** Percent, e.g. 18. */
  gstRate: number | string
}

export type Totals = {
  /** Each line's amount, in paise, in order. */
  lineAmounts: number[]
  subtotal: number
  discount: number
  taxable: number
  gst: number
  total: number
}

/** "1,234.5" / 1234.5 → 123450 paise. Blank or junk counts as 0. */
export function toPaise(value: number | string | null | undefined): number {
  return toHundredths(value)
}

/** A quantity or percentage, to two decimal places, as an integer ×100. */
export function toHundredths(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

/** Paise back to rupees with two decimals, as Prisma's Decimal input. */
export function paiseToDecimalString(paise: number): string {
  const sign = paise < 0 ? '-' : ''
  const abs = Math.abs(paise)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

export function paiseToNumber(paise: number): number {
  return paise / 100
}

/** quantity (×100) × rate (paise) → paise, rounded half-up. */
export function lineAmount(quantity: number | string, rate: number | string): number {
  return Math.round((toHundredths(quantity) * toPaise(rate)) / 100)
}

export function computeTotals(input: TotalsInput): Totals {
  const lineAmounts = input.lines.map((l) => lineAmount(l.quantity, l.rate))
  const subtotal = lineAmounts.reduce((sum, a) => sum + a, 0)

  let discount = 0
  if (input.discountEnabled) {
    if (input.discountType === 'PERCENT') {
      const pct = Math.min(Math.max(toHundredths(input.discountValue), 0), 10000)
      discount = Math.round((subtotal * pct) / 10000)
    } else {
      discount = Math.max(toPaise(input.discountValue), 0)
    }
    // A discount can take the bill to zero, never below it.
    discount = Math.min(discount, Math.max(subtotal, 0))
  }
  const taxable = subtotal - discount

  let gst = 0
  if (input.gstEnabled) {
    const rate = Math.max(toHundredths(input.gstRate), 0)
    gst = Math.round((taxable * rate) / 10000)
  }

  return { lineAmounts, subtotal, discount, taxable, gst, total: taxable + gst }
}

/** A proposal is priced as area × rate; the rest follows the same rules. */
export function computeProposalTotals(input: Omit<TotalsInput, 'lines'> & {
  area: number | string
  rate: number | string
}): Totals {
  return computeTotals({ ...input, lines: [{ quantity: input.area, rate: input.rate }] })
}

/** What's still owed. Negative means paid in excess. */
export function balanceDue(billed: number, received: number) {
  return billed - received
}
