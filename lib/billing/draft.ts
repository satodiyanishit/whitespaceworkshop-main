/**
 * The document editor's working copy, shared by quotations, proposals and
 * invoices. Numbers are kept as the strings being typed (so "12." survives a
 * keystroke) and converted on the way out — to the live preview, and to the
 * server, which recomputes every total itself anyway.
 */

import type { ItemizedContent, ProposalContent } from '@/lib/billing/content'
import { computeProposalTotals, computeTotals, paiseToNumber, type Totals } from '@/lib/billing/money'
import { projectCode } from '@/lib/billing/print-format'
import { istDay } from '@/lib/billing/status'
import type { ItemizedDocData } from '@/components/documents/itemized-document'
import type { ProposalDocData } from '@/components/documents/proposal-document'

export type DocKind = 'ITEMIZED' | 'PROPOSAL'

export type DraftLine = {
  key: string
  serviceId: string | null
  title: string
  description: string
  quantity: string
  unit: string
  rate: string
}

export type DocumentDraft = {
  /** Blank on a new document: the next number in the sequence is used. */
  number: string
  /** YYYY-MM-DD. */
  date: string
  /** Valid until (quotation) or due date (invoice); '' for none. */
  endDate: string
  clientId: string
  clientName: string
  clientAddress: string
  clientPhone: string
  clientEmail: string
  clientGstin: string
  clientState: string
  clientStateCode: string
  placeOfSupply: string
  projectName: string
  /** Once typed into, the project name stops following the client. */
  projectNameTouched: boolean
  reference: string
  projectDescription: string
  gstEnabled: boolean
  gstRate: string
  discountEnabled: boolean
  discountType: 'PERCENT' | 'AMOUNT'
  discountValue: string
  items: DraftLine[]
  projectArea: string
  areaRate: string
  areaUnit: string
  content: ItemizedContent | ProposalContent
}

export const num = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return 0
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

const str = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v))

let keySeq = 0
export const newLineKey = () => `l${Date.now().toString(36)}${(keySeq++).toString(36)}`

export const blankLine = (): DraftLine => ({
  key: newLineKey(),
  serviceId: null,
  title: '',
  description: '',
  quantity: '1',
  unit: '',
  rate: '',
})

const addDays = (day: string, days: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** "2701 - Mr. Shivam Khunt": the month code, then the client. */
export const defaultProjectName = (date: string, clientName: string) =>
  clientName.trim() ? `${projectCode(`${date || istDay()}T00:00:00Z`)} - ${clientName.trim()}` : ''

export function emptyDraft(
  kind: DocKind,
  content: ItemizedContent | ProposalContent,
  endDays: number,
  today = istDay()
): DocumentDraft {
  return {
    number: '',
    date: today,
    endDate: addDays(today, endDays),
    clientId: '',
    clientName: '',
    clientAddress: '',
    clientPhone: '',
    clientEmail: '',
    clientGstin: '',
    clientState: '',
    clientStateCode: '',
    placeOfSupply: '',
    projectName: '',
    projectNameTouched: false,
    reference: '',
    projectDescription: '',
    gstEnabled: false,
    gstRate: '18',
    discountEnabled: false,
    discountType: 'AMOUNT',
    discountValue: '',
    items: kind === 'ITEMIZED' ? [blankLine()] : [],
    projectArea: '',
    areaRate: '',
    areaUnit: 'Sq. Ft.',
    content,
  }
}

/** A saved quotation or invoice, back into the editor's shape. */
export function detailToDraft(d: {
  number: string
  date: string
  endDate: string | null
  clientId: string | null
  clientName: string
  clientAddress: string | null
  clientPhone: string | null
  clientEmail: string | null
  clientGstin: string | null
  clientState: string | null
  clientStateCode: string | null
  placeOfSupply: string | null
  projectName: string | null
  reference: string | null
  projectDescription?: string | null
  gstEnabled: boolean
  gstRate: number
  discountEnabled: boolean
  discountType: 'PERCENT' | 'AMOUNT'
  discountValue: number
  items: { serviceId: string | null; title: string; description: string | null; quantity: number; unit: string | null; rate: number }[]
  projectArea?: number | null
  areaRate?: number | null
  areaUnit?: string | null
  content: ItemizedContent | ProposalContent
}): DocumentDraft {
  return {
    number: d.number,
    date: istDay(d.date),
    endDate: d.endDate ? istDay(d.endDate) : '',
    clientId: d.clientId ?? '',
    clientName: d.clientName,
    clientAddress: str(d.clientAddress),
    clientPhone: str(d.clientPhone),
    clientEmail: str(d.clientEmail),
    clientGstin: str(d.clientGstin),
    clientState: str(d.clientState),
    clientStateCode: str(d.clientStateCode),
    placeOfSupply: str(d.placeOfSupply),
    projectName: str(d.projectName),
    projectNameTouched: true,
    reference: str(d.reference),
    projectDescription: str(d.projectDescription),
    gstEnabled: d.gstEnabled,
    gstRate: str(d.gstRate),
    discountEnabled: d.discountEnabled,
    discountType: d.discountType,
    discountValue: d.discountEnabled ? str(d.discountValue) : '',
    items: d.items.map((i) => ({
      key: newLineKey(),
      serviceId: i.serviceId,
      title: i.title,
      description: str(i.description),
      quantity: str(i.quantity),
      unit: str(i.unit),
      rate: str(i.rate),
    })),
    projectArea: str(d.projectArea),
    areaRate: str(d.areaRate),
    areaUnit: d.areaUnit ?? 'Sq. Ft.',
    content: d.content,
  }
}

const pricing = (d: DocumentDraft) => ({
  gstEnabled: d.gstEnabled,
  gstRate: num(d.gstRate),
  discountEnabled: d.discountEnabled,
  discountType: d.discountType,
  discountValue: num(d.discountValue),
})

/** In paise — the same arithmetic the server uses. */
export function draftTotals(d: DocumentDraft, kind: DocKind): Totals {
  return kind === 'PROPOSAL'
    ? computeProposalTotals({ ...pricing(d), area: num(d.projectArea), rate: num(d.areaRate) })
    : computeTotals({ ...pricing(d), lines: d.items.map((l) => ({ quantity: num(l.quantity), rate: num(l.rate) })) })
}

const totalsInRupees = (t: Totals) => ({
  subtotal: paiseToNumber(t.subtotal),
  discount: paiseToNumber(t.discount),
  gst: paiseToNumber(t.gst),
  total: paiseToNumber(t.total),
})

export function toItemizedDocData(d: DocumentDraft, numberFallback: string): ItemizedDocData {
  const totals = draftTotals(d, 'ITEMIZED')
  return {
    number: d.number || numberFallback,
    date: `${d.date || istDay()}T00:00:00Z`,
    clientName: d.clientName,
    clientGstin: d.clientGstin || null,
    projectName: d.projectName || null,
    gstEnabled: d.gstEnabled,
    gstRate: num(d.gstRate),
    discountEnabled: d.discountEnabled && totals.discount > 0,
    items: d.items
      .map((l, i) => ({
        title: l.title,
        description: l.description || null,
        quantity: num(l.quantity),
        unit: l.unit || null,
        rate: num(l.rate),
        amount: paiseToNumber(totals.lineAmounts[i] ?? 0),
      }))
      // The empty spare row isn't printed (amounts were taken before filtering).
      .filter((l) => l.title.trim() || l.description || l.rate > 0),
    totals: totalsInRupees(totals),
    content: d.content as ItemizedContent,
  }
}

export function toProposalDocData(d: DocumentDraft, numberFallback: string): ProposalDocData {
  const totals = draftTotals(d, 'PROPOSAL')
  return {
    number: d.number || numberFallback,
    date: `${d.date || istDay()}T00:00:00Z`,
    clientName: d.clientName,
    clientGstin: d.clientGstin || null,
    projectName: d.projectName || null,
    gstEnabled: d.gstEnabled,
    gstRate: num(d.gstRate),
    discountEnabled: d.discountEnabled && totals.discount > 0,
    area: num(d.projectArea),
    areaUnit: d.areaUnit || 'Sq. Ft.',
    rate: num(d.areaRate),
    totals: totalsInRupees(totals),
    content: d.content as ProposalContent,
  }
}

const common = (d: DocumentDraft) => ({
  number: d.number.trim() || undefined,
  clientId: d.clientId,
  clientName: d.clientName,
  clientAddress: d.clientAddress,
  clientPhone: d.clientPhone,
  clientEmail: d.clientEmail,
  clientGstin: d.clientGstin,
  clientState: d.clientState,
  clientStateCode: d.clientStateCode,
  placeOfSupply: d.placeOfSupply,
  projectName: d.projectName,
  reference: d.reference,
  gstEnabled: d.gstEnabled,
  gstRate: num(d.gstRate),
  discountEnabled: d.discountEnabled,
  discountType: d.discountType,
  discountValue: num(d.discountValue),
  content: d.content,
})

const lines = (d: DocumentDraft) =>
  d.items
    // A row left completely empty is just the spare one at the bottom.
    .filter((l) => l.title.trim() || l.description.trim() || num(l.rate) > 0)
    .map((l) => ({
      serviceId: l.serviceId,
      title: l.title,
      description: l.description,
      quantity: num(l.quantity),
      unit: l.unit,
      rate: num(l.rate),
    }))

export function toQuotationInput(d: DocumentDraft, kind: DocKind) {
  return {
    ...common(d),
    kind,
    projectDescription: d.projectDescription,
    quotationDate: d.date,
    validUntil: d.endDate || null,
    items: kind === 'ITEMIZED' ? lines(d) : [],
    projectArea: kind === 'PROPOSAL' ? num(d.projectArea) : null,
    areaRate: kind === 'PROPOSAL' ? num(d.areaRate) : null,
    areaUnit: kind === 'PROPOSAL' ? d.areaUnit : null,
  }
}

export function toInvoiceInput(d: DocumentDraft) {
  return {
    ...common(d),
    invoiceDate: d.date,
    dueDate: d.endDate || null,
    items: lines(d),
  }
}

/** A client picked: their details are copied onto the document. */
export function withClient(
  d: DocumentDraft,
  c: {
    id: string
    name: string
    companyName: string | null
    address: string | null
    phone: string | null
    email: string | null
    gstin: string | null
    state: string | null
    stateCode: string | null
    placeOfSupply: string | null
  }
): DocumentDraft {
  const printed = c.companyName || c.name
  return {
    ...d,
    clientId: c.id,
    clientName: printed,
    clientAddress: c.address ?? '',
    clientPhone: c.phone ?? '',
    clientEmail: c.email ?? '',
    clientGstin: c.gstin ?? '',
    clientState: c.state ?? '',
    clientStateCode: c.stateCode ?? '',
    placeOfSupply: c.placeOfSupply ?? '',
    projectName: d.projectNameTouched ? d.projectName : defaultProjectName(d.date, printed),
  }
}
