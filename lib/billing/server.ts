import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import {
  DEFAULT_COMPANY,
  defaultTemplate,
  mergeOver,
  type Company,
  type CompanyIdentity,
  type TemplateKey,
  type TemplateKind,
  type TemplateTexts,
} from '@/lib/billing/content'
import {
  computeProposalTotals,
  computeTotals,
  paiseToDecimalString,
  toPaise,
  type Totals,
} from '@/lib/billing/money'

/**
 * Server-side plumbing shared by the quotation, invoice and payment actions.
 * Not a 'use server' module — nothing here is callable from the browser; the
 * actions that use it do their own role checks first.
 */

type Tx = Prisma.TransactionClient
type Reader = Tx | typeof db

/* ------------------------------------------------------------ settings -- */

export const companySettingKey = (identity: CompanyIdentity) => `company.${identity}`
export const templateSettingKey = (key: TemplateKey) => `template.${key}`

/** The studio details for one identity: saved settings over the built-ins. */
export async function loadCompany(identity: CompanyIdentity, client: Reader = db): Promise<Company> {
  const row = await client.documentSetting.findUnique({ where: { key: companySettingKey(identity) } })
  return mergeOver(DEFAULT_COMPANY[identity], row?.value)
}

/** One template's texts: saved settings over the built-ins. */
export async function loadTexts<K extends TemplateKind>(
  kind: K,
  identity: CompanyIdentity,
  client: Reader = db
): Promise<TemplateTexts[K]> {
  const row = await client.documentSetting.findUnique({
    where: { key: templateSettingKey(`${kind}.${identity}`) },
  })
  return mergeOver(defaultTemplate(kind, identity), row?.value)
}

/** What a new document of this kind starts from, for both identities. */
export async function loadStarterContent<K extends 'quotation' | 'invoice' | 'proposal'>(kind: K) {
  const [gstCompany, plainCompany, gstTexts, plainTexts] = await Promise.all([
    loadCompany('gst'),
    loadCompany('plain'),
    loadTexts(kind, 'gst'),
    loadTexts(kind, 'plain'),
  ])
  return {
    gst: { company: gstCompany, texts: gstTexts },
    plain: { company: plainCompany, texts: plainTexts },
  }
}

/* ----------------------------------------------------------- sequences -- */

export type SequenceKey = 'quotation' | 'invoice'

export const SEQUENCE_DEFAULTS: Record<SequenceKey, { prefix: string; nextNumber: number; padding: number }> = {
  quotation: { prefix: 'WSW', nextNumber: 1, padding: 4 },
  invoice: { prefix: 'INV', nextNumber: 1, padding: 4 },
}

export const formatSequenceNumber = (prefix: string, n: number, padding: number) =>
  `${prefix}${String(n).padStart(padding, '0')}`

async function numberTaken(client: Reader, key: SequenceKey, number: string) {
  // Deleted documents keep their number (it's unique, and they can be
  // restored), so they count as taken too.
  return key === 'quotation'
    ? (await client.quotation.count({ where: { quotationNumber: number } })) > 0
    : (await client.invoice.count({ where: { invoiceNumber: number } })) > 0
}

/**
 * Takes the next number in a sequence. Inside a transaction, the row lock
 * means two people saving at the same moment can never get the same number.
 * Numbers already used (typed by hand earlier) are skipped.
 */
export async function takeNumber(tx: Tx, key: SequenceKey): Promise<string> {
  const d = SEQUENCE_DEFAULTS[key]
  await tx.$executeRaw`
    INSERT IGNORE INTO DocumentSequence (\`key\`, prefix, nextNumber, padding, updatedAt)
    VALUES (${key}, ${d.prefix}, ${d.nextNumber}, ${d.padding}, NOW(3))`
  const rows = await tx.$queryRaw<{ prefix: string; nextNumber: number | bigint; padding: number | bigint }[]>`
    SELECT prefix, nextNumber, padding FROM DocumentSequence WHERE \`key\` = ${key} FOR UPDATE`
  const { prefix } = rows[0]
  const padding = Number(rows[0].padding)
  let n = Number(rows[0].nextNumber)
  let number = formatSequenceNumber(prefix, n, padding)
  for (let guard = 0; await numberTaken(tx, key, number); guard++) {
    if (guard > 10_000) throw new Error('Could not find a free document number')
    n += 1
    number = formatSequenceNumber(prefix, n, padding)
  }
  await tx.documentSequence.update({ where: { key }, data: { nextNumber: n + 1 } })
  return number
}

/** The number the next document would get, for showing in the editor. */
export async function peekNumber(key: SequenceKey): Promise<string> {
  const row = await db.documentSequence.findUnique({ where: { key } })
  const { prefix, nextNumber, padding } = row ?? SEQUENCE_DEFAULTS[key]
  let n = nextNumber
  let number = formatSequenceNumber(prefix, n, padding)
  for (let guard = 0; guard < 1000 && (await numberTaken(db, key, number)); guard++) {
    n += 1
    number = formatSequenceNumber(prefix, n, padding)
  }
  return number
}

/** A number typed by hand: refused if any other document already has it. */
export async function numberIsFree(client: Reader, key: SequenceKey, number: string, exceptId?: string) {
  if (key === 'quotation') {
    const hit = await client.quotation.findUnique({ where: { quotationNumber: number }, select: { id: true } })
    return !hit || hit.id === exceptId
  }
  const hit = await client.invoice.findUnique({ where: { invoiceNumber: number }, select: { id: true } })
  return !hit || hit.id === exceptId
}

/* ------------------------------------------------------------- pricing -- */

type PricingInput = {
  gstEnabled: boolean
  gstRate: number
  discountEnabled: boolean
  discountType: 'PERCENT' | 'AMOUNT'
  discountValue: number
}

type LineInput = {
  serviceId: string | null
  title: string
  description: string | null
  quantity: number
  unit: string | null
  rate: number
}

const dec = (paise: number) => new Prisma.Decimal(paiseToDecimalString(paise))
const decHundredths = (value: number) => new Prisma.Decimal(paiseToDecimalString(Math.round(value * 100)))

/** Rows ready for createMany, with amounts the server worked out itself. */
export function priceLines(lines: LineInput[], pricing: PricingInput) {
  const totals = computeTotals({ ...pricing, lines })
  const rows = lines.map((line, i) => ({
    sortOrder: i,
    title: line.title,
    description: line.description,
    quantity: decHundredths(line.quantity),
    unit: line.unit,
    rate: dec(toPaise(line.rate)),
    amount: dec(totals.lineAmounts[i]),
    serviceId: line.serviceId,
  }))
  return { rows, totals }
}

export function priceProposal(area: number, rate: number, pricing: PricingInput) {
  return computeProposalTotals({ ...pricing, area, rate })
}

/** The stored total columns, from paise. */
export function totalsColumns(totals: Totals) {
  return {
    subtotal: dec(totals.subtotal),
    discountAmount: dec(totals.discount),
    taxableAmount: dec(totals.taxable),
    gstAmount: dec(totals.gst),
    totalAmount: dec(totals.total),
  }
}

export function pricingColumns(p: PricingInput) {
  return {
    gstEnabled: p.gstEnabled,
    gstRate: decHundredths(p.gstRate),
    discountEnabled: p.discountEnabled,
    discountType: p.discountType,
    discountValue: decHundredths(p.discountValue),
  }
}

/** Service ids that no longer exist would fail the foreign key; drop them. */
export async function keepKnownServices<T extends { serviceId: string | null }>(client: Reader, lines: T[]) {
  const ids = [...new Set(lines.map((l) => l.serviceId).filter((v): v is string => !!v))]
  if (ids.length === 0) return lines
  const found = await client.service.findMany({ where: { id: { in: ids } }, select: { id: true } })
  const known = new Set(found.map((s) => s.id))
  return lines.map((l) => (l.serviceId && !known.has(l.serviceId) ? { ...l, serviceId: null } : l))
}

/* ------------------------------------------------------------ versions -- */

/**
 * Records the document exactly as it now stands. Every save adds one, so
 * the history shows what was sent at any point; a controlled edit of an
 * issued invoice carries its reason.
 */
export async function recordVersion(
  tx: Tx,
  documentType: 'QUOTATION' | 'INVOICE',
  documentId: string,
  userId: string,
  reason?: string | null
) {
  const doc =
    documentType === 'QUOTATION'
      ? await tx.quotation.findUniqueOrThrow({
          where: { id: documentId },
          include: { items: { orderBy: { sortOrder: 'asc' } } },
        })
      : await tx.invoice.findUniqueOrThrow({
          where: { id: documentId },
          include: { items: { orderBy: { sortOrder: 'asc' } } },
        })
  const last = await tx.documentVersion.findFirst({
    where: { documentType, documentId },
    orderBy: { version: 'desc' },
    select: { version: true },
  })
  const snapshot = JSON.parse(JSON.stringify(doc)) as Prisma.InputJsonValue
  return tx.documentVersion.create({
    data: {
      documentType,
      documentId,
      version: (last?.version ?? 0) + 1,
      snapshot,
      reason: reason ?? null,
      createdById: userId,
    },
  })
}

/* ------------------------------------------------------- billing cases -- */

export const livePaymentsWhere = { deletedAt: null } as const
export const liveInvoiceWhere = { deletedAt: null, status: { not: 'CANCELLED' as const } }

export type CaseMoney = {
  /** What the client owes in all: the live invoice's total, else the quotation's. */
  billed: number
  received: number
  balance: number
  billedFrom: 'invoice' | 'quotation' | 'none'
}

/** All in paise. */
export function summarizeCase(input: {
  quotationTotal: Prisma.Decimal | null
  invoiceTotal: Prisma.Decimal | null
  payments: { amount: Prisma.Decimal }[]
}): CaseMoney {
  const received = input.payments.reduce((s, p) => s + toPaise(p.amount.toString()), 0)
  const billedFrom = input.invoiceTotal ? 'invoice' : input.quotationTotal ? 'quotation' : 'none'
  const billed = toPaise((input.invoiceTotal ?? input.quotationTotal)?.toString() ?? 0)
  return { billed, received, balance: billed - received, billedFrom }
}

export async function loadCaseMoney(client: Reader, billingCaseId: string, excludePaymentId?: string) {
  const bc = await client.billingCase.findUnique({
    where: { id: billingCaseId },
    include: {
      quotation: { select: { totalAmount: true, deletedAt: true } },
      invoices: { where: liveInvoiceWhere, select: { totalAmount: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      payments: {
        where: { ...livePaymentsWhere, ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}) },
        select: { amount: true },
      },
    },
  })
  if (!bc) return null
  return summarizeCase({
    quotationTotal: bc.quotation && !bc.quotation.deletedAt ? bc.quotation.totalAmount : null,
    invoiceTotal: bc.invoices[0]?.totalAmount ?? null,
    payments: bc.payments,
  })
}

export const decimalToNumber = (d: Prisma.Decimal | null | undefined) => (d ? Number(d.toString()) : 0)
