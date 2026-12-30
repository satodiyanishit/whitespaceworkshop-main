/**
 * How numbers and dates read on the printed documents, matching the
 * studio's PDFs: "₹8,000.00", "₹2,50,000.00", "02 / 01 / 2027", "01".
 * Shared by the print pages and the editor's live preview.
 */

const INR = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Rupees (not paise). A zero balance prints "00.00", as in the design. */
export function printMoney(rupees: number) {
  if (rupees === 0) return '₹00.00'
  const sign = rupees < 0 ? '−' : ''
  return `${sign}₹${INR.format(Math.abs(rupees))}`
}

/** Without the ₹ — the proposal prints its discount bare. */
export function printAmount(rupees: number) {
  return INR.format(rupees)
}

/** 1 → "01", 12 → "12", 2.5 → "2.5", 5500 → "5,500". */
export function printQuantity(quantity: number) {
  if (Number.isInteger(quantity)) {
    return quantity < 100 ? String(quantity).padStart(2, '0') : quantity.toLocaleString('en-IN')
  }
  return quantity.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export function printSerial(index: number) {
  return String(index + 1).padStart(2, '0')
}

/** The date in studio time (IST), laid out by a DD / MM / YYYY pattern. */
export function printDate(value: Date | string | null | undefined, format: string) {
  if (!value) return ''
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(new Date(value))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return format.replace('DD', get('day')).replace('MM', get('month')).replace('YYYY', get('year'))
}

/** YYMM of a date in IST — the studio's project code, e.g. 2701. */
export function projectCode(value: Date | string) {
  const d = printDate(value, 'YYYY|MM').split('|')
  return `${d[0].slice(2)}${d[1]}`
}
