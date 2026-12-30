'use server'

import { revalidatePath } from 'next/cache'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { logActivity } from '@/lib/actions/activity'
import { invoiceInputSchema, reasonSchema, type InvoiceInput } from '@/lib/validations/billing'
import {
  identityOf,
  resolveItemizedContent,
  resolveProposalContent,
  toJson,
} from '@/lib/billing/content'
import {
  decimalToNumber,
  keepKnownServices,
  liveInvoiceWhere,
  loadCompany,
  loadTexts,
  numberIsFree,
  priceLines,
  pricingColumns,
  recordVersion,
  summarizeCase,
  takeNumber,
  totalsColumns,
} from '@/lib/billing/server'
import { invoiceDisplayStatus, type InvoiceDisplayStatus } from '@/lib/billing/status'
import { paiseToNumber, toPaise } from '@/lib/billing/money'

/**
 * Invoices. Made directly, or converted from a quotation — then it shares
 * the quotation's billing case, so both show the same payments.
 *
 * Draft → Issued → (Cancelled). An issued invoice is locked: changing it
 * means reopening it with a reason, which is kept in its version history.
 * Whether it's paid is never stored — it's read off the payments.
 *
 * Super Admin only, every function.
 */

const SUPER = ['SUPER_ADMIN'] as const
type Result<T = object> = ({ success: true } & T) | { success: false; error: string }

const DAY = 86_400_000
const DEFAULT_DUE_DAYS = 15

class UserError extends Error {}

function failure(e: unknown): { success: false; error: string } {
  if (e instanceof UserError) return { success: false, error: e.message }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    return { success: false, error: 'That invoice number is already taken — try saving again.' }
  }
  console.error(e)
  return { success: false, error: 'Something went wrong saving the invoice. Nothing was changed.' }
}

function revalidateInvoice(id?: string, quotationId?: string | null) {
  revalidatePath('/dashboard/invoices')
  if (id) revalidatePath(`/dashboard/invoices/${id}`)
  revalidatePath('/dashboard/quotations')
  if (quotationId) revalidatePath(`/dashboard/quotations/${quotationId}`)
  revalidatePath('/dashboard/ledger')
}

async function buildWrite(data: ReturnType<typeof invoiceInputSchema.parse>) {
  const client = await db.client.findFirst({ where: { id: data.clientId, deletedAt: null }, select: { id: true } })
  if (!client) return { error: 'That client no longer exists — pick another one.' } as const

  const identity = identityOf(data.gstEnabled)
  const pricing = {
    gstEnabled: data.gstEnabled,
    gstRate: data.gstRate || 18,
    discountEnabled: data.discountEnabled,
    discountType: data.discountType,
    discountValue: data.discountEnabled ? data.discountValue : 0,
  }
  const { rows, totals } = priceLines(await keepKnownServices(db, data.items), pricing)
  const content = resolveItemizedContent(data.content, {
    company: await loadCompany(identity),
    texts: await loadTexts('invoice', identity),
  })

  return {
    rows,
    columns: {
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
      invoiceDate: data.invoiceDate,
      dueDate: data.dueDate ?? null,
      ...pricingColumns(pricing),
      ...totalsColumns(totals),
      content: toJson(content) as Prisma.InputJsonValue,
    },
  } as const
}

/** A new invoice that didn't come from a quotation: it opens its own billing case. */
export async function createInvoice(input: InvoiceInput): Promise<Result<{ id: string; number: string }>> {
  const session = await requireRole([...SUPER])
  const parsed = invoiceInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Check the form.' }

  const built = await buildWrite(parsed.data)
  if ('error' in built) return { success: false, error: built.error! }

  try {
    const invoice = await db.$transaction(async (tx) => {
      let number = parsed.data.number
      if (number) {
        if (!(await numberIsFree(tx, 'invoice', number))) throw new UserError(`${number} is already used by another invoice.`)
      } else {
        number = await takeNumber(tx, 'invoice')
      }
      const billingCase = await tx.billingCase.create({ data: { clientId: parsed.data.clientId } })
      const created = await tx.invoice.create({
        data: {
          ...built.columns,
          invoiceNumber: number,
          billingCaseId: billingCase.id,
          createdById: session.user.id,
          items: { create: built.rows },
        },
      })
      await recordVersion(tx, 'INVOICE', created.id, session.user.id)
      return created
    })
    await logActivity(session.user.id, 'INVOICE_CREATED', 'Invoice', invoice.id, {
      number: invoice.invoiceNumber,
      total: invoice.totalAmount.toString(),
    })
    revalidateInvoice()
    return { success: true, id: invoice.id, number: invoice.invoiceNumber }
  } catch (e) {
    return failure(e)
  }
}

/** Only a draft can be edited. An issued one has to be reopened first. */
export async function updateInvoice(id: string, input: InvoiceInput): Promise<Result> {
  const session = await requireRole([...SUPER])
  const parsed = invoiceInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Check the form.' }

  const existing = await db.invoice.findFirst({ where: { id, deletedAt: null } })
  if (!existing) return { success: false, error: 'That invoice no longer exists — refresh the page.' }
  if (existing.status !== 'DRAFT') {
    return {
      success: false,
      error:
        existing.status === 'ISSUED'
          ? 'This invoice has been issued — reopen it for revision (with a reason) before editing.'
          : 'A cancelled invoice can’t be edited.',
    }
  }
  // Converted invoices stay with their quotation's client and case.
  if (existing.quotationId && existing.clientId && parsed.data.clientId !== existing.clientId) {
    return { success: false, error: 'This invoice came from a quotation, so its client can’t change.' }
  }

  const built = await buildWrite(parsed.data)
  if ('error' in built) return { success: false, error: built.error! }

  try {
    await db.$transaction(async (tx) => {
      const number = parsed.data.number ?? existing.invoiceNumber
      if (number !== existing.invoiceNumber && !(await numberIsFree(tx, 'invoice', number, id))) {
        throw new UserError(`${number} is already used by another invoice.`)
      }
      // Payments already taken can't end up above the new total.
      const received = await tx.payment.aggregate({
        where: { billingCaseId: existing.billingCaseId, deletedAt: null },
        _sum: { amount: true },
      })
      const receivedPaise = toPaise(received._sum.amount?.toString() ?? 0)
      if (receivedPaise > toPaise(built.columns.totalAmount.toString())) {
        throw new UserError(
          `₹${paiseToNumber(receivedPaise).toLocaleString('en-IN')} has already been received — the invoice total can’t go below that.`
        )
      }
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } })
      await tx.invoice.update({
        where: { id },
        data: { ...built.columns, invoiceNumber: number, items: { create: built.rows } },
      })
      if (!existing.quotationId && existing.clientId !== parsed.data.clientId) {
        await tx.billingCase.update({ where: { id: existing.billingCaseId }, data: { clientId: parsed.data.clientId } })
      }
      await recordVersion(tx, 'INVOICE', id, session.user.id)
    })
    await logActivity(session.user.id, 'INVOICE_UPDATED', 'Invoice', id, { number: existing.invoiceNumber })
    revalidateInvoice(id, existing.quotationId)
    return { success: true }
  } catch (e) {
    return failure(e)
  }
}

/**
 * Quotation → invoice: client, lines, pricing and the studio details copied
 * across; the texts become the invoice template's. Refused if the quotation
 * already has an invoice that isn't cancelled.
 */
export async function convertQuotationToInvoice(quotationId: string): Promise<Result<{ id: string }>> {
  const session = await requireRole([...SUPER])

  const q = await db.quotation.findFirst({
    where: { id: quotationId, deletedAt: null },
    include: { items: { orderBy: { sortOrder: 'asc' } } },
  })
  if (!q) return { success: false, error: 'That quotation no longer exists — refresh the page.' }
  if (q.status === 'REJECTED') {
    return { success: false, error: 'This quotation was rejected — set it back to Approved before invoicing it.' }
  }

  const identity = identityOf(q.gstEnabled)
  const quotationCompany =
    q.kind === 'PROPOSAL'
      ? resolveProposalContent(q.content, { company: await loadCompany(identity), texts: await loadTexts('proposal', identity) }).company
      : resolveItemizedContent(q.content, { company: await loadCompany(identity), texts: await loadTexts('quotation', identity) }).company
  const content = { company: quotationCompany, texts: await loadTexts('invoice', identity) }

  // A proposal is priced by area: on the invoice that becomes one line.
  const items =
    q.kind === 'PROPOSAL'
      ? [
          {
            sortOrder: 0,
            title: 'Professional Design Fees',
            description: q.projectName ? `${q.projectName} — as per proposal ${q.quotationNumber}` : `As per proposal ${q.quotationNumber}`,
            quantity: q.projectArea ?? new Prisma.Decimal(1),
            unit: q.areaUnit,
            rate: q.areaRate ?? new Prisma.Decimal(0),
            amount: q.subtotal,
            serviceId: null,
          },
        ]
      : q.items.map((i) => ({
          sortOrder: i.sortOrder,
          title: i.title,
          description: i.description,
          quantity: i.quantity,
          unit: i.unit,
          rate: i.rate,
          amount: i.amount,
          serviceId: i.serviceId,
        }))

  try {
    const invoice = await db.$transaction(async (tx) => {
      // Locks the case, so two clicks at once can't make two invoices.
      await tx.$queryRaw`SELECT id FROM BillingCase WHERE id = ${q.billingCaseId} FOR UPDATE`
      const already = await tx.invoice.findFirst({
        where: { billingCaseId: q.billingCaseId, ...liveInvoiceWhere },
        select: { invoiceNumber: true },
      })
      if (already) throw new UserError(`This quotation has already been converted — invoice ${already.invoiceNumber}.`)

      const number = await takeNumber(tx, 'invoice')
      const invoiceDate = new Date()
      const created = await tx.invoice.create({
        data: {
          invoiceNumber: number,
          billingCaseId: q.billingCaseId,
          quotationId: q.id,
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
          invoiceDate,
          dueDate: new Date(invoiceDate.getTime() + DEFAULT_DUE_DAYS * DAY),
          gstEnabled: q.gstEnabled,
          gstRate: q.gstRate,
          discountEnabled: q.discountEnabled,
          discountType: q.discountType,
          discountValue: q.discountValue,
          subtotal: q.subtotal,
          discountAmount: q.discountAmount,
          taxableAmount: q.taxableAmount,
          gstAmount: q.gstAmount,
          totalAmount: q.totalAmount,
          content: toJson(content) as Prisma.InputJsonValue,
          createdById: session.user.id,
          items: { create: items },
        },
      })
      if (q.status !== 'APPROVED') await tx.quotation.update({ where: { id: q.id }, data: { status: 'APPROVED' } })
      await recordVersion(tx, 'INVOICE', created.id, session.user.id, `Converted from quotation ${q.quotationNumber}`)
      return created
    })
    await logActivity(session.user.id, 'QUOTATION_CONVERTED', 'Invoice', invoice.id, {
      quotation: q.quotationNumber,
      invoice: invoice.invoiceNumber,
    })
    revalidateInvoice(invoice.id, q.id)
    return { success: true, id: invoice.id }
  } catch (e) {
    return failure(e)
  }
}

export async function issueInvoice(id: string): Promise<Result> {
  const session = await requireRole([...SUPER])
  const inv = await db.invoice.findFirst({ where: { id, deletedAt: null }, select: { status: true, invoiceNumber: true, quotationId: true } })
  if (!inv) return { success: false, error: 'That invoice no longer exists — refresh the page.' }
  if (inv.status !== 'DRAFT') return { success: false, error: 'Only a draft invoice can be issued.' }

  await db.$transaction(async (tx) => {
    await tx.invoice.update({ where: { id }, data: { status: 'ISSUED', issuedAt: new Date() } })
    await recordVersion(tx, 'INVOICE', id, session.user.id, 'Issued')
  })
  await logActivity(session.user.id, 'INVOICE_ISSUED', 'Invoice', id, { number: inv.invoiceNumber })
  revalidateInvoice(id, inv.quotationId)
  return { success: true }
}

/** Issued → draft again, so it can be corrected. The reason stays in its history. */
export async function reopenInvoice(id: string, reason: string): Promise<Result> {
  const session = await requireRole([...SUPER])
  const parsedReason = reasonSchema.safeParse(reason)
  if (!parsedReason.success) return { success: false, error: parsedReason.error.issues[0].message }

  const inv = await db.invoice.findFirst({ where: { id, deletedAt: null }, select: { status: true, invoiceNumber: true, quotationId: true } })
  if (!inv) return { success: false, error: 'That invoice no longer exists — refresh the page.' }
  if (inv.status !== 'ISSUED') return { success: false, error: 'Only an issued invoice can be reopened.' }

  await db.$transaction(async (tx) => {
    await tx.invoice.update({ where: { id }, data: { status: 'DRAFT' } })
    await recordVersion(tx, 'INVOICE', id, session.user.id, `Reopened for revision: ${parsedReason.data}`)
  })
  await logActivity(session.user.id, 'INVOICE_REOPENED', 'Invoice', id, { number: inv.invoiceNumber, reason: parsedReason.data })
  revalidateInvoice(id, inv.quotationId)
  return { success: true }
}

/**
 * Cancelled invoices stay on record (and in the numbering) but stop counting:
 * the case's balance falls back to the quotation. An invoice made directly
 * can't be cancelled while it has payments — they'd be owed against nothing.
 */
export async function cancelInvoice(id: string, reason: string): Promise<Result> {
  const session = await requireRole([...SUPER])
  const parsedReason = reasonSchema.safeParse(reason)
  if (!parsedReason.success) return { success: false, error: parsedReason.error.issues[0].message }

  const inv = await db.invoice.findFirst({
    where: { id, deletedAt: null },
    select: {
      status: true,
      invoiceNumber: true,
      quotationId: true,
      billingCase: { select: { _count: { select: { payments: { where: { deletedAt: null } } } } } },
    },
  })
  if (!inv) return { success: false, error: 'That invoice no longer exists — refresh the page.' }
  if (inv.status === 'CANCELLED') return { success: false, error: 'This invoice is already cancelled.' }
  if (!inv.quotationId && inv.billingCase._count.payments > 0) {
    return { success: false, error: 'Payments are recorded against this invoice — remove them from its payment statement first.' }
  }

  await db.$transaction(async (tx) => {
    await tx.invoice.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: parsedReason.data },
    })
    await recordVersion(tx, 'INVOICE', id, session.user.id, `Cancelled: ${parsedReason.data}`)
  })
  await logActivity(session.user.id, 'INVOICE_CANCELLED', 'Invoice', id, { number: inv.invoiceNumber, reason: parsedReason.data })
  revalidateInvoice(id, inv.quotationId)
  return { success: true }
}

/**
 * To the recycle bin — drafts and cancelled invoices only; an issued invoice
 * has gone to the client, so it's cancelled instead. A direct invoice with
 * payments is refused, as with cancelling.
 */
export async function deleteInvoice(id: string): Promise<Result> {
  const session = await requireRole([...SUPER])
  const inv = await db.invoice.findFirst({
    where: { id, deletedAt: null },
    select: {
      status: true,
      invoiceNumber: true,
      quotationId: true,
      billingCase: { select: { _count: { select: { payments: { where: { deletedAt: null } } } } } },
    },
  })
  if (!inv) return { success: false, error: 'That invoice has already been deleted.' }
  if (inv.status === 'ISSUED') return { success: false, error: 'An issued invoice can’t be deleted — cancel it instead.' }
  if (!inv.quotationId && inv.billingCase._count.payments > 0) {
    return { success: false, error: 'Payments are recorded against this invoice — remove them from its payment statement first.' }
  }

  await db.invoice.update({ where: { id }, data: { deletedAt: new Date(), deletedById: session.user.id } })
  await logActivity(session.user.id, 'INVOICE_DELETED', 'Invoice', id, { number: inv.invoiceNumber })
  revalidateInvoice(id, inv.quotationId)
  revalidatePath('/dashboard/recycle-bin')
  return { success: true }
}

/* --------------------------------------------------------------- reads -- */

export type InvoiceListFilters = {
  q?: string
  status?: InvoiceDisplayStatus
  gst?: 'gst' | 'plain'
}

export async function listInvoices(filters: InvoiceListFilters = {}) {
  await requireRole([...SUPER])
  const q = filters.q?.trim()

  const rows = await db.invoice.findMany({
    where: {
      deletedAt: null,
      ...(filters.gst ? { gstEnabled: filters.gst === 'gst' } : {}),
      ...(q
        ? {
            OR: [
              { invoiceNumber: { contains: q } },
              { clientName: { contains: q } },
              { projectName: { contains: q } },
              { quotation: { quotationNumber: { contains: q } } },
            ],
          }
        : {}),
    },
    include: {
      quotation: { select: { id: true, quotationNumber: true } },
      billingCase: { select: { payments: { where: { deletedAt: null }, select: { amount: true } } } },
    },
    orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
  })

  const list = rows.map((r) => {
    const money = summarizeCase({ quotationTotal: null, invoiceTotal: r.totalAmount, payments: r.billingCase.payments })
    return {
      id: r.id,
      number: r.invoiceNumber,
      clientName: r.clientName,
      projectName: r.projectName,
      date: r.invoiceDate.toISOString(),
      dueDate: r.dueDate?.toISOString() ?? null,
      status: r.status,
      displayStatus: invoiceDisplayStatus(r, money.billed, money.received),
      gstEnabled: r.gstEnabled,
      total: decimalToNumber(r.totalAmount),
      received: paiseToNumber(money.received),
      balance: paiseToNumber(money.balance),
      quotation: r.quotation ? { id: r.quotation.id, number: r.quotation.quotationNumber } : null,
    }
  })
  return filters.status ? list.filter((r) => r.displayStatus === filters.status) : list
}

export type InvoiceListRow = Awaited<ReturnType<typeof listInvoices>>[number]

export async function getInvoiceDetail(id: string) {
  await requireRole([...SUPER])

  const inv = await db.invoice.findFirst({
    where: { id, deletedAt: null },
    include: {
      items: { orderBy: { sortOrder: 'asc' }, include: { service: { select: { name: true } } } },
      client: { select: { id: true, name: true, companyName: true, deletedAt: true } },
      quotation: { select: { id: true, quotationNumber: true, deletedAt: true } },
      createdBy: { select: { name: true } },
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
  if (!inv) return null

  const versions = await db.documentVersion.findMany({
    where: { documentType: 'INVOICE', documentId: id },
    select: { id: true, version: true, reason: true, createdAt: true, createdBy: { select: { name: true } } },
    orderBy: { version: 'desc' },
  })

  const identity = identityOf(inv.gstEnabled)
  const content = resolveItemizedContent(inv.content, {
    company: await loadCompany(identity),
    texts: await loadTexts('invoice', identity),
  })
  const money = summarizeCase({
    quotationTotal: null,
    invoiceTotal: inv.status === 'CANCELLED' ? null : inv.totalAmount,
    payments: inv.billingCase.payments,
  })

  return {
    id: inv.id,
    number: inv.invoiceNumber,
    billingCaseId: inv.billingCaseId,
    status: inv.status,
    displayStatus: invoiceDisplayStatus(inv, toPaise(inv.totalAmount.toString()), money.received),
    quotation: inv.quotation && !inv.quotation.deletedAt ? { id: inv.quotation.id, number: inv.quotation.quotationNumber } : null,
    client: inv.client && !inv.client.deletedAt ? { id: inv.client.id, name: inv.client.name, companyName: inv.client.companyName } : null,
    clientId: inv.clientId,
    clientName: inv.clientName,
    clientAddress: inv.clientAddress,
    clientPhone: inv.clientPhone,
    clientEmail: inv.clientEmail,
    clientGstin: inv.clientGstin,
    clientState: inv.clientState,
    clientStateCode: inv.clientStateCode,
    placeOfSupply: inv.placeOfSupply,
    projectName: inv.projectName,
    reference: inv.reference,
    invoiceDate: inv.invoiceDate.toISOString(),
    dueDate: inv.dueDate?.toISOString() ?? null,
    issuedAt: inv.issuedAt?.toISOString() ?? null,
    cancelledAt: inv.cancelledAt?.toISOString() ?? null,
    cancelReason: inv.cancelReason,
    gstEnabled: inv.gstEnabled,
    gstRate: decimalToNumber(inv.gstRate),
    discountEnabled: inv.discountEnabled,
    discountType: inv.discountType,
    discountValue: decimalToNumber(inv.discountValue),
    items: inv.items.map((i) => ({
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
      subtotal: decimalToNumber(inv.subtotal),
      discount: decimalToNumber(inv.discountAmount),
      taxable: decimalToNumber(inv.taxableAmount),
      gst: decimalToNumber(inv.gstAmount),
      total: decimalToNumber(inv.totalAmount),
    },
    content,
    createdByName: inv.createdBy.name,
    createdAt: inv.createdAt.toISOString(),
    updatedAt: inv.updatedAt.toISOString(),
    money: {
      billed: paiseToNumber(money.billed),
      received: paiseToNumber(money.received),
      balance: paiseToNumber(money.balance),
      billedFrom: money.billedFrom,
    },
    payments: inv.billingCase.payments.map((p) => ({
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

export type InvoiceDetail = NonNullable<Awaited<ReturnType<typeof getInvoiceDetail>>>
