'use server'

import { revalidatePath } from 'next/cache'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { logActivity } from '@/lib/actions/activity'
import { quotationInputSchema, type QuotationInput } from '@/lib/validations/billing'
import {
  identityOf,
  resolveItemizedContent,
  resolveProposalContent,
  toJson,
  type ItemizedContent,
  type ProposalContent,
} from '@/lib/billing/content'
import {
  decimalToNumber,
  keepKnownServices,
  liveInvoiceWhere,
  loadCompany,
  loadTexts,
  numberIsFree,
  priceLines,
  priceProposal,
  pricingColumns,
  recordVersion,
  summarizeCase,
  takeNumber,
  totalsColumns,
} from '@/lib/billing/server'
import { effectiveQuotationStatus, type QuotationStatusValue } from '@/lib/billing/status'
import { paiseToNumber } from '@/lib/billing/money'

/**
 * Quotations and proposals (a proposal is a quotation priced by area).
 *
 * Super Admin only, every function — the whole document system is. Each
 * quotation opens its own billing case, which is where its payments, and the
 * invoice it may become, are filed.
 */

const SUPER = ['SUPER_ADMIN'] as const

type Result<T = object> = ({ success: true } & T) | { success: false; error: string }

function firstIssue(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? 'Check the form and try again.'
}

function revalidateQuotation(id?: string) {
  revalidatePath('/dashboard/quotations')
  if (id) revalidatePath(`/dashboard/quotations/${id}`)
  revalidatePath('/dashboard/ledger')
}

/** Parsed input → the columns every save writes. */
async function buildWrite(data: ReturnType<typeof quotationInputSchema.parse>) {
  const client = await db.client.findFirst({ where: { id: data.clientId, deletedAt: null }, select: { id: true } })
  if (!client) return { error: 'That client no longer exists — pick another one.' } as const

  const identity = identityOf(data.gstEnabled)
  const pricing = {
    gstEnabled: data.gstEnabled,
    gstRate: data.gstEnabled ? data.gstRate : data.gstRate || 18,
    discountEnabled: data.discountEnabled,
    discountType: data.discountType,
    discountValue: data.discountEnabled ? data.discountValue : 0,
  }

  let rows: ReturnType<typeof priceLines>['rows'] = []
  let content: ItemizedContent | ProposalContent
  let totals
  if (data.kind === 'PROPOSAL') {
    totals = priceProposal(data.projectArea ?? 0, data.areaRate ?? 0, pricing)
    content = resolveProposalContent(data.content, {
      company: await loadCompany(identity),
      texts: await loadTexts('proposal', identity),
    })
  } else {
    const priced = priceLines(await keepKnownServices(db, data.items), pricing)
    rows = priced.rows
    totals = priced.totals
    content = resolveItemizedContent(data.content, {
      company: await loadCompany(identity),
      texts: await loadTexts('quotation', identity),
    })
  }

  const columns = {
    kind: data.kind,
    clientId: data.clientId,
    clientName: data.clientName,
    clientAddress: data.clientAddress,
    clientPhone: data.clientPhone,
    clientEmail: data.clientEmail,
    clientGstin: data.clientGstin,
    clientState: data.clientState,
    clientStateCode: data.clientStateCode,
    placeOfSupply: data.placeOfSupply,
    projectName: data.projectName,
    reference: data.reference,
    projectDescription: data.projectDescription,
    quotationDate: data.quotationDate,
    validUntil: data.validUntil ?? null,
    ...pricingColumns(pricing),
    projectArea: data.kind === 'PROPOSAL' ? new Prisma.Decimal(String(data.projectArea ?? 0)) : null,
    areaRate: data.kind === 'PROPOSAL' ? new Prisma.Decimal(String(data.areaRate ?? 0)) : null,
    areaUnit: data.kind === 'PROPOSAL' ? (data.areaUnit ?? 'Sq. Ft.') : null,
    ...totalsColumns(totals),
    content: toJson(content) as Prisma.InputJsonValue,
  }
  return { columns, rows } as const
}

export async function createQuotation(input: QuotationInput): Promise<Result<{ id: string; number: string }>> {
  const session = await requireRole([...SUPER])
  const parsed = quotationInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) }

  const built = await buildWrite(parsed.data)
  if ('error' in built) return { success: false, error: built.error! }

  try {
    const quotation = await db.$transaction(async (tx) => {
      let number = parsed.data.number
      if (number) {
        if (!(await numberIsFree(tx, 'quotation', number))) throw new UserError(`${number} is already used by another quotation.`)
      } else {
        number = await takeNumber(tx, 'quotation')
      }
      const billingCase = await tx.billingCase.create({ data: { clientId: parsed.data.clientId } })
      const created = await tx.quotation.create({
        data: {
          ...built.columns,
          quotationNumber: number,
          billingCaseId: billingCase.id,
          createdById: session.user.id,
          items: { create: built.rows },
        },
      })
      await recordVersion(tx, 'QUOTATION', created.id, session.user.id)
      return created
    })

    await logActivity(session.user.id, 'QUOTATION_CREATED', 'Quotation', quotation.id, {
      number: quotation.quotationNumber,
      total: quotation.totalAmount.toString(),
    })
    revalidateQuotation()
    return { success: true, id: quotation.id, number: quotation.quotationNumber }
  } catch (e) {
    return failure(e)
  }
}

export async function updateQuotation(id: string, input: QuotationInput): Promise<Result> {
  const session = await requireRole([...SUPER])
  const parsed = quotationInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: firstIssue(parsed.error) }

  const existing = await db.quotation.findFirst({
    where: { id, deletedAt: null },
    include: { invoices: { where: liveInvoiceWhere, select: { invoiceNumber: true } } },
  })
  if (!existing) return { success: false, error: 'That quotation no longer exists — refresh the page.' }
  if (existing.invoices.length > 0) {
    return {
      success: false,
      error: `This quotation is now invoice ${existing.invoices[0].invoiceNumber} — edit the invoice instead.`,
    }
  }
  if (existing.kind !== parsed.data.kind) {
    return { success: false, error: 'A quotation can’t switch between itemised and proposal — duplicate it instead.' }
  }

  const built = await buildWrite(parsed.data)
  if ('error' in built) return { success: false, error: built.error! }

  try {
    await db.$transaction(async (tx) => {
      const number = parsed.data.number ?? existing.quotationNumber
      if (number !== existing.quotationNumber && !(await numberIsFree(tx, 'quotation', number, id))) {
        throw new UserError(`${number} is already used by another quotation.`)
      }
      await tx.quotationItem.deleteMany({ where: { quotationId: id } })
      await tx.quotation.update({
        where: { id },
        data: { ...built.columns, quotationNumber: number, items: { create: built.rows } },
      })
      if (existing.clientId !== parsed.data.clientId) {
        await tx.billingCase.update({ where: { id: existing.billingCaseId }, data: { clientId: parsed.data.clientId } })
      }
      await recordVersion(tx, 'QUOTATION', id, session.user.id)
    })
    await logActivity(session.user.id, 'QUOTATION_UPDATED', 'Quotation', id, { number: existing.quotationNumber })
    revalidateQuotation(id)
    return { success: true }
  } catch (e) {
    return failure(e)
  }
}

/** A fresh draft with the same lines and texts, a new number and today's date. */
export async function duplicateQuotation(id: string): Promise<Result<{ id: string }>> {
  const session = await requireRole([...SUPER])
  const source = await db.quotation.findFirst({ where: { id, deletedAt: null }, include: { items: true } })
  if (!source) return { success: false, error: 'That quotation no longer exists — refresh the page.' }

  const today = new Date()
  const validDays =
    source.validUntil ? Math.round((source.validUntil.getTime() - source.quotationDate.getTime()) / 86_400_000) : null

  const copy = await db.$transaction(async (tx) => {
    const number = await takeNumber(tx, 'quotation')
    const billingCase = await tx.billingCase.create({ data: { clientId: source.clientId } })
    const {
      id: _id,
      quotationNumber: _n,
      billingCaseId: _b,
      createdAt: _c,
      updatedAt: _u,
      deletedAt: _d,
      deletedById: _db,
      createdById: _cb,
      status: _s,
      items,
      content,
      ...rest
    } = source
    void [_id, _n, _b, _c, _u, _d, _db, _cb, _s]
    const created = await tx.quotation.create({
      data: {
        ...rest,
        content: content ?? Prisma.JsonNull,
        quotationNumber: number,
        billingCaseId: billingCase.id,
        status: 'DRAFT',
        quotationDate: today,
        validUntil: validDays !== null ? new Date(today.getTime() + validDays * 86_400_000) : null,
        createdById: session.user.id,
        items: {
          create: items.map(({ id: _i, quotationId: _q, ...item }) => {
            void [_i, _q]
            return item
          }),
        },
      },
    })
    await recordVersion(tx, 'QUOTATION', created.id, session.user.id, `Duplicated from ${source.quotationNumber}`)
    return created
  })

  await logActivity(session.user.id, 'QUOTATION_DUPLICATED', 'Quotation', copy.id, {
    from: source.quotationNumber,
    number: copy.quotationNumber,
  })
  revalidateQuotation()
  return { success: true, id: copy.id }
}

export async function setQuotationStatus(id: string, status: QuotationStatusValue): Promise<Result> {
  const session = await requireRole([...SUPER])
  if (!['DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED'].includes(status)) {
    return { success: false, error: 'Unknown status.' }
  }
  const existing = await db.quotation.findFirst({ where: { id, deletedAt: null }, select: { status: true } })
  if (!existing) return { success: false, error: 'That quotation no longer exists — refresh the page.' }
  if (existing.status === status) return { success: true }

  await db.quotation.update({ where: { id }, data: { status } })
  await logActivity(session.user.id, 'QUOTATION_STATUS_CHANGED', 'Quotation', id, { from: existing.status, to: status })
  revalidateQuotation(id)
  return { success: true }
}

/**
 * To the recycle bin. Refused while an invoice made from it is still live, or
 * while payments are filed against it — those would lose their document.
 */
export async function deleteQuotation(id: string): Promise<Result> {
  const session = await requireRole([...SUPER])
  const q = await db.quotation.findFirst({
    where: { id, deletedAt: null },
    include: {
      invoices: { where: { deletedAt: null }, select: { invoiceNumber: true } },
      billingCase: { select: { _count: { select: { payments: { where: { deletedAt: null } } } } } },
    },
  })
  if (!q) return { success: false, error: 'That quotation has already been deleted.' }
  if (q.invoices.length > 0) {
    return { success: false, error: `Invoice ${q.invoices[0].invoiceNumber} was made from this quotation — delete the invoice first.` }
  }
  const payments = q.billingCase._count.payments
  if (payments > 0) {
    return {
      success: false,
      error: `${payments} payment${payments === 1 ? ' is' : 's are'} recorded against this quotation — remove ${payments === 1 ? 'it' : 'them'} from its payment statement first.`,
    }
  }

  await db.quotation.update({ where: { id }, data: { deletedAt: new Date(), deletedById: session.user.id } })
  await logActivity(session.user.id, 'QUOTATION_DELETED', 'Quotation', id, { number: q.quotationNumber })
  revalidateQuotation(id)
  revalidatePath('/dashboard/recycle-bin')
  return { success: true }
}

/* --------------------------------------------------------------- reads -- */

export type QuotationListFilters = {
  q?: string
  status?: QuotationStatusValue
  kind?: 'ITEMIZED' | 'PROPOSAL'
  gst?: 'gst' | 'plain'
}

export async function listQuotations(filters: QuotationListFilters = {}) {
  await requireRole([...SUPER])

  const q = filters.q?.trim()
  const rows = await db.quotation.findMany({
    where: {
      deletedAt: null,
      ...(filters.kind ? { kind: filters.kind } : {}),
      ...(filters.gst ? { gstEnabled: filters.gst === 'gst' } : {}),
      ...(q
        ? {
            OR: [
              { quotationNumber: { contains: q } },
              { clientName: { contains: q } },
              { projectName: { contains: q } },
              { reference: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      invoices: { where: liveInvoiceWhere, select: { id: true, invoiceNumber: true, totalAmount: true } },
      billingCase: { select: { payments: { where: { deletedAt: null }, select: { amount: true } } } },
    },
    orderBy: [{ quotationDate: 'desc' }, { createdAt: 'desc' }],
  })

  const list = rows.map((r) => {
    const money = summarizeCase({
      quotationTotal: r.totalAmount,
      invoiceTotal: r.invoices[0]?.totalAmount ?? null,
      payments: r.billingCase.payments,
    })
    return {
      id: r.id,
      number: r.quotationNumber,
      kind: r.kind,
      clientName: r.clientName,
      projectName: r.projectName,
      reference: r.reference,
      date: r.quotationDate.toISOString(),
      validUntil: r.validUntil?.toISOString() ?? null,
      status: r.status,
      displayStatus: effectiveQuotationStatus(r.status, r.validUntil),
      gstEnabled: r.gstEnabled,
      total: decimalToNumber(r.totalAmount),
      received: paiseToNumber(money.received),
      balance: paiseToNumber(money.balance),
      invoice: r.invoices[0] ? { id: r.invoices[0].id, number: r.invoices[0].invoiceNumber } : null,
    }
  })
  return filters.status ? list.filter((r) => r.displayStatus === filters.status) : list
}

export type QuotationListRow = Awaited<ReturnType<typeof listQuotations>>[number]

/** Everything the detail, editor and print screens need, as plain values. */
export async function getQuotationDetail(id: string) {
  await requireRole([...SUPER])

  const q = await db.quotation.findFirst({
    where: { id, deletedAt: null },
    include: {
      items: { orderBy: { sortOrder: 'asc' }, include: { service: { select: { name: true } } } },
      client: { select: { id: true, name: true, companyName: true, deletedAt: true } },
      createdBy: { select: { name: true } },
      projects: { where: { deletedAt: null }, select: { id: true, title: true } },
      invoices: {
        where: { deletedAt: null },
        select: { id: true, invoiceNumber: true, status: true, totalAmount: true, invoiceDate: true },
        orderBy: { createdAt: 'desc' },
      },
      billingCase: {
        include: {
          payments: {
            where: { deletedAt: null },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
            include: { createdBy: { select: { name: true } } },
          },
        },
      },
    },
  })
  if (!q) return null

  const versions = await db.documentVersion.findMany({
    where: { documentType: 'QUOTATION', documentId: id },
    select: { id: true, version: true, reason: true, createdAt: true, createdBy: { select: { name: true } } },
    orderBy: { version: 'desc' },
  })

  const identity = identityOf(q.gstEnabled)
  const content =
    q.kind === 'PROPOSAL'
      ? resolveProposalContent(q.content, {
          company: await loadCompany(identity),
          texts: await loadTexts('proposal', identity),
        })
      : resolveItemizedContent(q.content, {
          company: await loadCompany(identity),
          texts: await loadTexts('quotation', identity),
        })

  const liveInvoice = q.invoices.find((i) => i.status !== 'CANCELLED') ?? null
  const money = summarizeCase({
    quotationTotal: q.totalAmount,
    invoiceTotal: liveInvoice?.totalAmount ?? null,
    payments: q.billingCase.payments,
  })

  return {
    id: q.id,
    number: q.quotationNumber,
    kind: q.kind,
    billingCaseId: q.billingCaseId,
    status: q.status,
    displayStatus: effectiveQuotationStatus(q.status, q.validUntil),
    client: q.client && !q.client.deletedAt ? { id: q.client.id, name: q.client.name, companyName: q.client.companyName } : null,
    clientId: q.clientId,
    clientName: q.clientName,
    clientAddress: q.clientAddress,
    clientPhone: q.clientPhone,
    clientEmail: q.clientEmail,
    clientGstin: q.clientGstin,
    clientState: q.clientState,
    clientStateCode: q.clientStateCode,
    placeOfSupply: q.placeOfSupply,
    projectName: q.projectName,
    reference: q.reference,
    projectDescription: q.projectDescription,
    quotationDate: q.quotationDate.toISOString(),
    validUntil: q.validUntil?.toISOString() ?? null,
    gstEnabled: q.gstEnabled,
    gstRate: decimalToNumber(q.gstRate),
    discountEnabled: q.discountEnabled,
    discountType: q.discountType,
    discountValue: decimalToNumber(q.discountValue),
    projectArea: q.projectArea ? decimalToNumber(q.projectArea) : null,
    areaRate: q.areaRate ? decimalToNumber(q.areaRate) : null,
    areaUnit: q.areaUnit,
    items: q.items.map((i) => ({
      id: i.id,
      serviceId: i.serviceId,
      serviceName: i.service?.name ?? null,
      title: i.title,
      description: i.description,
      quantity: decimalToNumber(i.quantity),
      unit: i.unit,
      rate: decimalToNumber(i.rate),
      amount: decimalToNumber(i.amount),
    })),
    totals: {
      subtotal: decimalToNumber(q.subtotal),
      discount: decimalToNumber(q.discountAmount),
      taxable: decimalToNumber(q.taxableAmount),
      gst: decimalToNumber(q.gstAmount),
      total: decimalToNumber(q.totalAmount),
    },
    content,
    createdByName: q.createdBy.name,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
    projects: q.projects,
    invoices: q.invoices.map((i) => ({
      id: i.id,
      number: i.invoiceNumber,
      status: i.status,
      total: decimalToNumber(i.totalAmount),
      date: i.invoiceDate.toISOString(),
    })),
    liveInvoiceId: liveInvoice?.id ?? null,
    money: {
      billed: paiseToNumber(money.billed),
      received: paiseToNumber(money.received),
      balance: paiseToNumber(money.balance),
      billedFrom: money.billedFrom,
    },
    payments: q.billingCase.payments.map((p) => ({
      id: p.id,
      date: p.date.toISOString(),
      mode: p.mode,
      amount: decimalToNumber(p.amount),
      reference: p.reference,
      notes: p.notes,
      createdByName: p.createdBy.name,
    })),
    versions: versions.map((v) => ({
      id: v.id,
      version: v.version,
      reason: v.reason,
      createdAt: v.createdAt.toISOString(),
      createdByName: v.createdBy.name,
    })),
  }
}

export type QuotationDetail = NonNullable<Awaited<ReturnType<typeof getQuotationDetail>>>

/* -------------------------------------------------------------- errors -- */

/** A refusal meant for the person, thrown out of a transaction to roll it back. */
class UserError extends Error {}

function failure(e: unknown): { success: false; error: string } {
  if (e instanceof UserError) return { success: false, error: e.message }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    return { success: false, error: 'That document number is already taken — try saving again.' }
  }
  console.error(e)
  return { success: false, error: 'Something went wrong saving the quotation. Nothing was changed.' }
}
