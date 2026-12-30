'use server'

import { revalidatePath } from 'next/cache'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { logActivity } from '@/lib/actions/activity'
import { paymentInputSchema, type PaymentInput } from '@/lib/validations/billing'
import {
  identityOf,
  resolveItemizedContent,
  resolveProposalContent,
} from '@/lib/billing/content'
import {
  decimalToNumber,
  liveInvoiceWhere,
  loadCaseMoney,
  loadCompany,
  loadStarterContent,
  loadTexts,
  peekNumber,
  summarizeCase,
} from '@/lib/billing/server'
import { paiseToDecimalString, paiseToNumber, toPaise } from '@/lib/billing/money'
import { istDay, type PaymentModeValue } from '@/lib/billing/status'

/**
 * Payments, payment statements and the ledger. A payment is filed against a
 * billing case, not a document: a quotation and the invoice made from it are
 * one case, so both show the same payments and the same balance.
 *
 * Kept apart from the Finance module's bank-account transactions on purpose:
 * this is what each client has paid against their documents.
 *
 * Super Admin only, every function.
 */

const SUPER = ['SUPER_ADMIN'] as const
type Result<T = object> = ({ success: true } & T) | { success: false; error: string }

const rupees = (paise: number) =>
  `₹${paiseToNumber(paise).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

async function revalidateCase(billingCaseId: string) {
  const bc = await db.billingCase.findUnique({
    where: { id: billingCaseId },
    select: { quotation: { select: { id: true } }, invoices: { select: { id: true } } },
  })
  revalidatePath('/dashboard/ledger')
  revalidatePath('/dashboard/quotations')
  revalidatePath('/dashboard/invoices')
  if (bc?.quotation) revalidatePath(`/dashboard/quotations/${bc.quotation.id}`)
  for (const inv of bc?.invoices ?? []) revalidatePath(`/dashboard/invoices/${inv.id}`)
}

/** What a payment looked like, for the audit trail. */
const paymentAudit = (p: { date: Date; mode: string; amount: Prisma.Decimal | string; reference: string | null; notes: string | null }) => ({
  date: istDay(p.date),
  mode: p.mode,
  amount: p.amount.toString(),
  reference: p.reference,
  notes: p.notes,
})

export async function addPayment(input: PaymentInput): Promise<Result<{ id: string }>> {
  const session = await requireRole([...SUPER])
  const parsed = paymentInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Check the payment.' }
  const data = parsed.data
  const amountPaise = toPaise(data.amount)

  try {
    const payment = await db.$transaction(async (tx) => {
      // One payment at a time per case, so two can't both squeeze under the balance.
      const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM BillingCase WHERE id = ${data.billingCaseId} FOR UPDATE`
      if (locked.length === 0) throw new UserError('That document no longer exists — refresh the page.')
      const money = await loadCaseMoney(tx, data.billingCaseId)
      if (!money || money.billedFrom === 'none') throw new UserError('That document no longer exists — refresh the page.')
      if (amountPaise > money.balance) {
        throw new UserError(
          money.balance <= 0
            ? 'This is already fully paid — nothing is left to receive.'
            : `That’s more than the balance due of ${rupees(money.balance)}.`
        )
      }
      return tx.payment.create({
        data: {
          billingCaseId: data.billingCaseId,
          date: data.date,
          mode: data.mode,
          amount: new Prisma.Decimal(paiseToDecimalString(amountPaise)),
          reference: data.reference,
          notes: data.notes,
          createdById: session.user.id,
        },
      })
    })
    await logActivity(session.user.id, 'PAYMENT_ADDED', 'Payment', payment.id, {
      billingCaseId: data.billingCaseId,
      ...paymentAudit(payment),
    })
    await revalidateCase(data.billingCaseId)
    return { success: true, id: payment.id }
  } catch (e) {
    return failure(e)
  }
}

export async function updatePayment(id: string, input: PaymentInput): Promise<Result> {
  const session = await requireRole([...SUPER])
  const parsed = paymentInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Check the payment.' }
  const data = parsed.data
  const amountPaise = toPaise(data.amount)

  const existing = await db.payment.findFirst({ where: { id, deletedAt: null } })
  if (!existing) return { success: false, error: 'That payment no longer exists — refresh the page.' }
  if (existing.billingCaseId !== data.billingCaseId) return { success: false, error: 'A payment can’t move to another document.' }

  try {
    const updated = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM BillingCase WHERE id = ${existing.billingCaseId} FOR UPDATE`
      const money = await loadCaseMoney(tx, existing.billingCaseId, id)
      if (!money) throw new UserError('That document no longer exists — refresh the page.')
      if (amountPaise > money.balance) {
        throw new UserError(`That’s more than the balance due of ${rupees(Math.max(money.balance, 0))}.`)
      }
      return tx.payment.update({
        where: { id },
        data: {
          date: data.date,
          mode: data.mode,
          amount: new Prisma.Decimal(paiseToDecimalString(amountPaise)),
          reference: data.reference,
          notes: data.notes,
        },
      })
    })
    await logActivity(session.user.id, 'PAYMENT_UPDATED', 'Payment', id, {
      billingCaseId: existing.billingCaseId,
      before: paymentAudit(existing),
      after: paymentAudit(updated),
    })
    await revalidateCase(existing.billingCaseId)
    return { success: true }
  } catch (e) {
    return failure(e)
  }
}

/** To the recycle bin, from where it can be restored. */
export async function deletePayment(id: string): Promise<Result> {
  const session = await requireRole([...SUPER])
  const existing = await db.payment.findFirst({ where: { id, deletedAt: null } })
  if (!existing) return { success: false, error: 'That payment has already been removed.' }

  await db.payment.update({ where: { id }, data: { deletedAt: new Date(), deletedById: session.user.id } })
  await logActivity(session.user.id, 'PAYMENT_DELETED', 'Payment', id, {
    billingCaseId: existing.billingCaseId,
    ...paymentAudit(existing),
  })
  await revalidateCase(existing.billingCaseId)
  revalidatePath('/dashboard/recycle-bin')
  return { success: true }
}

/* ------------------------------------------------------------ statement -- */

/**
 * A billing case's payment statement: against its live invoice if there is
 * one, otherwise against its quotation. The balance runs down row by row.
 */
export async function getPaymentStatement(billingCaseId: string) {
  await requireRole([...SUPER])

  const bc = await db.billingCase.findUnique({
    where: { id: billingCaseId },
    include: {
      quotation: true,
      invoices: { where: liveInvoiceWhere, orderBy: { createdAt: 'desc' }, take: 1 },
      payments: { where: { deletedAt: null }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] },
    },
  })
  if (!bc) return null
  const quotation = bc.quotation && !bc.quotation.deletedAt ? bc.quotation : null
  const invoice = bc.invoices[0] ?? null
  const doc = invoice ?? quotation
  if (!doc) return null

  const identity = identityOf(doc.gstEnabled)
  let company
  if (invoice) {
    company = resolveItemizedContent(invoice.content, {
      company: await loadCompany(identity),
      texts: await loadTexts('invoice', identity),
    }).company
  } else if (quotation!.kind === 'PROPOSAL') {
    company = resolveProposalContent(quotation!.content, {
      company: await loadCompany(identity),
      texts: await loadTexts('proposal', identity),
    }).company
  } else {
    company = resolveItemizedContent(quotation!.content, {
      company: await loadCompany(identity),
      texts: await loadTexts('quotation', identity),
    }).company
  }

  const billed = toPaise(doc.totalAmount.toString())
  let balance = billed
  const rows = bc.payments.map((p) => {
    const amount = toPaise(p.amount.toString())
    balance -= amount
    return {
      id: p.id,
      date: p.date.toISOString(),
      mode: p.mode as PaymentModeValue,
      amount: paiseToNumber(amount),
      balance: paiseToNumber(balance),
    }
  })

  return {
    billingCaseId,
    company,
    texts: await loadTexts('statement', identity),
    gstEnabled: doc.gstEnabled,
    clientName: doc.clientName,
    clientGstin: doc.clientGstin,
    projectName: doc.projectName,
    documentLabel: invoice ? ('invoice' as const) : ('quotation' as const),
    documentNumber: invoice ? invoice.invoiceNumber : quotation!.quotationNumber,
    documentHref: invoice ? `/dashboard/invoices/${invoice.id}` : `/dashboard/quotations/${quotation!.id}`,
    statementDate: new Date().toISOString(),
    billed: paiseToNumber(billed),
    received: paiseToNumber(billed - balance),
    balance: paiseToNumber(balance),
    rows,
  }
}

export type PaymentStatement = NonNullable<Awaited<ReturnType<typeof getPaymentStatement>>>

/* --------------------------------------------------------------- ledger -- */

export type LedgerFilters = {
  from?: string
  to?: string
  mode?: PaymentModeValue
  q?: string
}

const IST_OFFSET = 330 * 60_000
const istStart = (day: string) => new Date(new Date(`${day}T00:00:00Z`).getTime() - IST_OFFSET)

/** Every payment received, newest first, plus who still owes what. */
export async function getLedger(filters: LedgerFilters = {}) {
  await requireRole([...SUPER])
  const q = filters.q?.trim()
  const validDay = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined)
  const from = validDay(filters.from)
  const to = validDay(filters.to)

  const docMatch = q
    ? {
        OR: [
          { quotation: { is: { quotationNumber: { contains: q } } } },
          { quotation: { is: { clientName: { contains: q } } } },
          { invoices: { some: { invoiceNumber: { contains: q } } } },
          { invoices: { some: { clientName: { contains: q } } } },
        ],
      }
    : {}

  const [payments, cases] = await Promise.all([
    db.payment.findMany({
      where: {
        deletedAt: null,
        ...(filters.mode ? { mode: filters.mode } : {}),
        ...(from || to
          ? {
              date: {
                ...(from ? { gte: istStart(from) } : {}),
                ...(to ? { lt: new Date(istStart(to).getTime() + 86_400_000) } : {}),
              },
            }
          : {}),
        ...(q
          ? { OR: [{ reference: { contains: q } }, { notes: { contains: q } }, { billingCase: docMatch }] }
          : {}),
      },
      include: {
        createdBy: { select: { name: true } },
        billingCase: {
          include: {
            quotation: { select: { id: true, quotationNumber: true, clientName: true, projectName: true, deletedAt: true } },
            invoices: {
              where: liveInvoiceWhere,
              select: { id: true, invoiceNumber: true, clientName: true, projectName: true },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 1000,
    }),
    // Outstanding: approved quotations and issued invoices with money still due.
    db.billingCase.findMany({
      where: {
        OR: [
          { invoices: { some: { deletedAt: null, status: 'ISSUED' } } },
          { quotation: { is: { deletedAt: null, status: 'APPROVED' } } },
        ],
        ...docMatch,
      },
      include: {
        quotation: { select: { id: true, quotationNumber: true, clientName: true, projectName: true, totalAmount: true, deletedAt: true } },
        invoices: {
          where: liveInvoiceWhere,
          select: { id: true, invoiceNumber: true, clientName: true, projectName: true, totalAmount: true, dueDate: true, status: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        payments: { where: { deletedAt: null }, select: { amount: true } },
      },
    }),
  ])

  const rows = payments.map((p) => {
    const inv = p.billingCase.invoices[0]
    const quo = p.billingCase.quotation && !p.billingCase.quotation.deletedAt ? p.billingCase.quotation : null
    return {
      id: p.id,
      billingCaseId: p.billingCaseId,
      date: p.date.toISOString(),
      mode: p.mode as PaymentModeValue,
      amount: decimalToNumber(p.amount),
      reference: p.reference,
      notes: p.notes,
      createdByName: p.createdBy.name,
      clientName: inv?.clientName ?? quo?.clientName ?? '—',
      projectName: inv?.projectName ?? quo?.projectName ?? null,
      quotation: quo ? { id: quo.id, number: quo.quotationNumber } : null,
      invoice: inv ? { id: inv.id, number: inv.invoiceNumber } : null,
    }
  })

  const byMode: Partial<Record<PaymentModeValue, number>> = {}
  let receivedPaise = 0
  for (const p of payments) {
    const a = toPaise(p.amount.toString())
    receivedPaise += a
    byMode[p.mode as PaymentModeValue] = (byMode[p.mode as PaymentModeValue] ?? 0) + a
  }

  const today = istDay()
  const outstanding = cases
    .map((c) => {
      const inv = c.invoices[0] ?? null
      const quo = c.quotation && !c.quotation.deletedAt ? c.quotation : null
      // A draft invoice doesn't bill yet; fall back to the approved quotation.
      const billedInvoice = inv && inv.status === 'ISSUED' ? inv : null
      const money = summarizeCase({
        quotationTotal: quo?.totalAmount ?? null,
        invoiceTotal: billedInvoice?.totalAmount ?? null,
        payments: c.payments,
      })
      return {
        billingCaseId: c.id,
        clientName: inv?.clientName ?? quo?.clientName ?? '—',
        projectName: inv?.projectName ?? quo?.projectName ?? null,
        quotation: quo ? { id: quo.id, number: quo.quotationNumber } : null,
        invoice: inv ? { id: inv.id, number: inv.invoiceNumber, status: inv.status } : null,
        billed: paiseToNumber(money.billed),
        received: paiseToNumber(money.received),
        balance: paiseToNumber(money.balance),
        overdue: !!(billedInvoice?.dueDate && istDay(billedInvoice.dueDate) < today),
        dueDate: billedInvoice?.dueDate?.toISOString() ?? null,
      }
    })
    .filter((c) => c.balance > 0)
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.balance - a.balance)

  return {
    rows,
    truncated: payments.length === 1000,
    totals: {
      received: paiseToNumber(receivedPaise),
      count: payments.length,
      byMode: Object.fromEntries(Object.entries(byMode).map(([k, v]) => [k, paiseToNumber(v)])) as Partial<
        Record<PaymentModeValue, number>
      >,
      outstanding: outstanding.reduce((s, c) => s + c.balance, 0),
      overdue: outstanding.filter((c) => c.overdue).reduce((s, c) => s + c.balance, 0),
    },
    outstanding,
  }
}

export type Ledger = Awaited<ReturnType<typeof getLedger>>

/* --------------------------------------------------------- editor setup -- */

/**
 * Clients, services, starter texts and the next numbers, for the editor.
 * `keepServiceIds`: retired services a document being edited still uses, so
 * opening it doesn't silently unlink a line.
 */
export async function getEditorOptions(keepServiceIds: string[] = []) {
  await requireRole([...SUPER])
  const keep = keepServiceIds.filter(Boolean)

  const [clients, services, quotation, invoice, proposal, nextQuotation, nextInvoice] = await Promise.all([
    db.client.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
    db.service.findMany({
      where: { deletedAt: null, OR: [{ isActive: true }, ...(keep.length ? [{ id: { in: keep } }] : [])] },
      orderBy: { name: 'asc' },
    }),
    loadStarterContent('quotation'),
    loadStarterContent('invoice'),
    loadStarterContent('proposal'),
    peekNumber('quotation'),
    peekNumber('invoice'),
  ])

  return {
    clients: clients.map(toEditorClient),
    services: services.map(toEditorService),
    starter: { quotation, invoice, proposal },
    nextNumber: { quotation: nextQuotation, invoice: nextInvoice },
  }
}

export type EditorOptions = Awaited<ReturnType<typeof getEditorOptions>>
export type EditorClient = EditorOptions['clients'][number]
export type EditorService = EditorOptions['services'][number]

function toEditorClient(c: {
  id: string
  name: string
  companyName: string | null
  email: string | null
  phone: string | null
  address: string | null
  contactPerson: string | null
  gstin: string | null
  state: string | null
  stateCode: string | null
  placeOfSupply: string | null
}) {
  return {
    id: c.id,
    name: c.name,
    companyName: c.companyName,
    email: c.email,
    phone: c.phone,
    address: c.address,
    contactPerson: c.contactPerson,
    gstin: c.gstin,
    state: c.state,
    stateCode: c.stateCode,
    placeOfSupply: c.placeOfSupply,
  }
}

function toEditorService(s: {
  id: string
  name: string
  description: string | null
  defaultRate: Prisma.Decimal | null
  unit: string | null
  category: string | null
}) {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    defaultRate: s.defaultRate ? decimalToNumber(s.defaultRate) : null,
    unit: s.unit,
    category: s.category,
  }
}

/* -------------------------------------------------------------- errors -- */

class UserError extends Error {}

function failure(e: unknown): { success: false; error: string } {
  if (e instanceof UserError) return { success: false, error: e.message }
  console.error(e)
  return { success: false, error: 'Something went wrong saving the payment. Nothing was changed.' }
}
