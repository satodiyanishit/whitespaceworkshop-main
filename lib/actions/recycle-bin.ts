'use server'

import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import { liveInvoiceWhere, loadCaseMoney } from '@/lib/billing/server'
import { PAYMENT_MODE_LABEL } from '@/lib/billing/status'
import { inrExact } from '@/lib/format'

/**
 * The recycle bin: everything anyone has deleted, from every user.
 *
 * Deleting sets `deletedAt` rather than removing the row (see deleteTask and
 * deleteTodo), so the whole app hides it while a Super Admin can put it back
 * — or clear it out for good, which is the only real delete in the app.
 *
 * Super Admin only, in every function here.
 */

export type DeletedKind = 'task' | 'todo' | 'client' | 'quotation' | 'invoice' | 'payment' | 'project' | 'service'

export type DeletedItem = {
  kind: DeletedKind
  id: string
  title: string
  /** Where it came from — a task's project, a todo's owner. */
  context: string
  deletedAt: Date
  deletedByName: string
  ownerNames: string
}

export async function listDeletedItems(): Promise<DeletedItem[]> {
  await requireRole(['SUPER_ADMIN'])

  const [tasks, todos, clients, quotations, projects, services, invoices, payments] = await Promise.all([
    db.task.findMany({
      where: { deletedAt: { not: null } },
      include: {
        project: { select: { title: true } },
        deletedBy: { select: { name: true } },
        assignees: { include: { user: { select: { name: true } } } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.todo.findMany({
      where: { deletedAt: { not: null } },
      include: {
        user: { select: { name: true } },
        deletedBy: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.client.findMany({
      where: { deletedAt: { not: null } },
      include: {
        createdBy: { select: { name: true } },
        deletedBy: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.quotation.findMany({
      where: { deletedAt: { not: null } },
      include: {
        createdBy: { select: { name: true } },
        deletedBy: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.project.findMany({
      where: { deletedAt: { not: null } },
      include: {
        client: { select: { name: true, companyName: true } },
        createdBy: { select: { name: true } },
        deletedBy: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.service.findMany({
      where: { deletedAt: { not: null } },
      include: {
        createdBy: { select: { name: true } },
        deletedBy: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.invoice.findMany({
      where: { deletedAt: { not: null } },
      include: {
        createdBy: { select: { name: true } },
        deletedBy: { select: { name: true } },
      },
      orderBy: { deletedAt: 'desc' },
    }),
    db.payment.findMany({
      where: { deletedAt: { not: null } },
      include: {
        createdBy: { select: { name: true } },
        deletedBy: { select: { name: true } },
        billingCase: {
          select: {
            quotation: { select: { quotationNumber: true, clientName: true } },
            invoices: { select: { invoiceNumber: true, clientName: true }, orderBy: { createdAt: 'desc' }, take: 1 },
          },
        },
      },
      orderBy: { deletedAt: 'desc' },
    }),
  ])

  const items: DeletedItem[] = [
    ...tasks.map((task) => ({
      kind: 'task' as const,
      id: task.id,
      title: task.title,
      context: task.project.title,
      deletedAt: task.deletedAt!,
      deletedByName: task.deletedBy?.name ?? 'Someone',
      ownerNames:
        task.assignees.length === 0
          ? 'Unassigned'
          : task.assignees.map((a) => a.user.name).join(', '),
    })),
    ...clients.map((client) => ({
      kind: 'client' as const,
      id: client.id,
      title: client.name,
      context: client.companyName ?? 'Client',
      deletedAt: client.deletedAt!,
      deletedByName: client.deletedBy?.name ?? 'Someone',
      ownerNames: `Added by ${client.createdBy.name}`,
    })),
    ...projects.map((project) => ({
      kind: 'project' as const,
      id: project.id,
      title: project.title,
      context: project.client.companyName || project.client.name,
      deletedAt: project.deletedAt!,
      deletedByName: project.deletedBy?.name ?? 'Someone',
      ownerNames: `Created by ${project.createdBy.name}`,
    })),
    ...quotations.map((quotation) => ({
      kind: 'quotation' as const,
      id: quotation.id,
      title: quotation.quotationNumber,
      context: quotation.clientName,
      deletedAt: quotation.deletedAt!,
      deletedByName: quotation.deletedBy?.name ?? 'Someone',
      ownerNames: `Created by ${quotation.createdBy.name}`,
    })),
    ...invoices.map((invoice) => ({
      kind: 'invoice' as const,
      id: invoice.id,
      title: invoice.invoiceNumber,
      context: invoice.clientName,
      deletedAt: invoice.deletedAt!,
      deletedByName: invoice.deletedBy?.name ?? 'Someone',
      ownerNames: `Created by ${invoice.createdBy.name}`,
    })),
    ...payments.map((payment) => {
      const doc = payment.billingCase.invoices[0]
      const quo = payment.billingCase.quotation
      return {
        kind: 'payment' as const,
        id: payment.id,
        title: `${inrExact(Number(payment.amount))} · ${PAYMENT_MODE_LABEL[payment.mode]}`,
        context: [doc?.invoiceNumber ?? quo?.quotationNumber, doc?.clientName ?? quo?.clientName].filter(Boolean).join(' · ') || 'Payment',
        deletedAt: payment.deletedAt!,
        deletedByName: payment.deletedBy?.name ?? 'Someone',
        ownerNames: `Added by ${payment.createdBy.name}`,
      }
    }),
    ...services.map((service) => ({
      kind: 'service' as const,
      id: service.id,
      title: service.name,
      // The description reads better here than repeating "Service".
      context: service.description?.split('\n')[0].slice(0, 60) || 'Service catalogue',
      deletedAt: service.deletedAt!,
      deletedByName: service.deletedBy?.name ?? 'Someone',
      ownerNames: `Added by ${service.createdBy.name}`,
    })),
    ...todos.map((todo) => ({
      kind: 'todo' as const,
      id: todo.id,
      title: todo.name,
      context: 'Personal todo',
      deletedAt: todo.deletedAt!,
      deletedByName: todo.deletedBy?.name ?? 'Someone',
      ownerNames: todo.user.name,
    })),
  ]

  return items.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime())
}

/** Puts an item back where it was. */
export async function restoreItem(kind: DeletedKind, id: string) {
  await requireRole(['SUPER_ADMIN'])

  const refusal = await restoreRefusal(kind, id)
  if (refusal) return { success: false as const, error: refusal }

  const data = { deletedAt: null, deletedById: null }
  const where = { id, deletedAt: { not: null } }
  const { count } =
    kind === 'invoice'
      ? await db.invoice.updateMany({ where, data })
      : kind === 'payment'
        ? await db.payment.updateMany({ where, data })
        : kind === 'task'
      ? await db.task.updateMany({ where, data })
      : kind === 'todo'
        ? await db.todo.updateMany({ where, data })
        : kind === 'quotation'
          ? await db.quotation.updateMany({ where, data })
          : kind === 'project'
            ? await db.project.updateMany({ where, data })
            : kind === 'service'
              ? await db.service.updateMany({ where, data })
              : await db.client.updateMany({ where, data })

  if (count === 0) {
    return { success: false as const, error: 'That item is no longer in the recycle bin.' }
  }

  revalidateAfterChange(kind)
  return { success: true as const }
}

/**
 * Deletes for good. Only reachable from the recycle bin, and only for items
 * already deleted — a live record can never be destroyed by this.
 */
export async function purgeItem(kind: DeletedKind, id: string) {
  await requireRole(['SUPER_ADMIN'])

  if (kind === 'quotation' || kind === 'invoice' || kind === 'payment') {
    const result = await purgeBillingItem(kind, id)
    if (!result.success) return result
    revalidateAfterChange(kind)
    return { success: true as const }
  }

  const where = { id, deletedAt: { not: null } }
  const { count } =
    kind === 'task'
      ? await db.task.deleteMany({ where })
      : kind === 'todo'
        ? await db.todo.deleteMany({ where })
        : kind === 'project'
          ? await db.project.deleteMany({ where })
          : kind === 'service'
            ? await db.service.deleteMany({ where })
            : await db.client.deleteMany({ where })

  if (count === 0) {
    return { success: false as const, error: 'That item is no longer in the recycle bin.' }
  }

  revalidateAfterChange(kind)
  return { success: true as const }
}

/** Empties the bin — every deleted item, from every user, gone for good. */
export async function emptyRecycleBin() {
  await requireRole(['SUPER_ADMIN'])

  // Billing documents first, one by one: each takes its versions, binned
  // payments and billing case with it. One still needed by a live record
  // (an invoice made from a binned quotation…) stays in the bin.
  let billingRemoved = 0
  const binned = await Promise.all([
    db.payment.findMany({ where: { deletedAt: { not: null } }, select: { id: true } }),
    db.invoice.findMany({ where: { deletedAt: { not: null } }, select: { id: true } }),
    db.quotation.findMany({ where: { deletedAt: { not: null } }, select: { id: true } }),
  ])
  const order = [
    ...binned[0].map((r) => ['payment', r.id] as const),
    ...binned[1].map((r) => ['invoice', r.id] as const),
    ...binned[2].map((r) => ['quotation', r.id] as const),
  ]
  for (const [kind, rowId] of order) {
    if ((await purgeBillingItem(kind, rowId)).success) billingRemoved++
  }

  const [tasks, todos, projects, services, clients] = await db.$transaction([
    db.task.deleteMany({ where: { deletedAt: { not: null } } }),
    db.todo.deleteMany({ where: { deletedAt: { not: null } } }),
    db.project.deleteMany({ where: { deletedAt: { not: null } } }),
    db.service.deleteMany({ where: { deletedAt: { not: null } } }),
    db.client.deleteMany({ where: { deletedAt: { not: null } } }),
  ])

  for (const kind of ['task', 'todo', 'quotation', 'invoice', 'payment', 'project', 'service', 'client'] as const) {
    revalidateAfterChange(kind)
  }
  return {
    success: true as const,
    removed:
      billingRemoved +
      tasks.count +
      todos.count +
      projects.count +
      services.count +
      clients.count,
  }
}

const PATHS: Record<DeletedKind, string> = {
  task: '/dashboard/tasks',
  todo: '/dashboard/todos',
  client: '/dashboard/clients',
  quotation: '/dashboard/quotations',
  invoice: '/dashboard/invoices',
  payment: '/dashboard/ledger',
  project: '/dashboard/projects',
  service: '/dashboard/services',
}

function revalidateAfterChange(kind: DeletedKind) {
  revalidatePath('/dashboard/recycle-bin')
  revalidatePath(PATHS[kind])
  if (kind === 'task') revalidatePath('/dashboard/projects')
  if (kind === 'quotation' || kind === 'invoice' || kind === 'payment') {
    revalidatePath('/dashboard/quotations')
    revalidatePath('/dashboard/invoices')
    revalidatePath('/dashboard/ledger')
  }
}

/**
 * Restoring billing records must not double-bill: an invoice can't come back
 * beside another live invoice for the same quotation, and a payment can't
 * come back above what's still owed.
 */
async function restoreRefusal(kind: DeletedKind, id: string): Promise<string | null> {
  if (kind === 'invoice') {
    const inv = await db.invoice.findFirst({ where: { id, deletedAt: { not: null } }, select: { billingCaseId: true, quotationId: true } })
    if (!inv) return null
    if (inv.quotationId) {
      const q = await db.quotation.findUnique({ where: { id: inv.quotationId }, select: { deletedAt: true, quotationNumber: true } })
      if (q?.deletedAt) return `Restore quotation ${q.quotationNumber} first — this invoice was made from it.`
    }
    const other = await db.invoice.findFirst({
      where: { billingCaseId: inv.billingCaseId, id: { not: id }, ...liveInvoiceWhere },
      select: { invoiceNumber: true },
    })
    if (other) return `Invoice ${other.invoiceNumber} has since been made for the same quotation — cancel it before restoring this one.`
  }
  if (kind === 'payment') {
    const p = await db.payment.findFirst({ where: { id, deletedAt: { not: null } }, select: { billingCaseId: true, amount: true } })
    if (!p) return null
    const money = await loadCaseMoney(db, p.billingCaseId)
    if (!money || money.billedFrom === 'none') return 'The quotation or invoice this payment was for is in the recycle bin — restore it first.'
    if (Math.round(Number(p.amount) * 100) > money.balance) {
      return `Restoring it would take the payments past what’s owed (${inrExact(Math.max(money.balance, 0) / 100)} left).`
    }
  }
  return null
}

/**
 * Deletes a binned quotation, invoice or payment for good, with what hangs
 * off it: versions, binned payments, and its billing case once nothing else
 * uses it. Refused while something live still depends on it.
 */
async function purgeBillingItem(
  kind: 'quotation' | 'invoice' | 'payment',
  id: string
): Promise<{ success: true } | { success: false; error: string }> {
  const gone = { success: false as const, error: 'That item is no longer in the recycle bin.' }

  if (kind === 'payment') {
    const { count } = await db.payment.deleteMany({ where: { id, deletedAt: { not: null } } })
    return count ? { success: true } : gone
  }

  if (kind === 'invoice') {
    const inv = await db.invoice.findFirst({ where: { id, deletedAt: { not: null } }, select: { billingCaseId: true, quotationId: true } })
    if (!inv) return gone
    await db.$transaction(async (tx) => {
      await tx.documentVersion.deleteMany({ where: { documentType: 'INVOICE', documentId: id } })
      await tx.invoice.delete({ where: { id } })
      await dropCaseIfUnused(tx, inv.billingCaseId)
    })
    return { success: true }
  }

  const q = await db.quotation.findFirst({ where: { id, deletedAt: { not: null } }, select: { billingCaseId: true } })
  if (!q) return gone
  const invoice = await db.invoice.findFirst({ where: { quotationId: id }, select: { invoiceNumber: true, deletedAt: true } })
  if (invoice) {
    return {
      success: false,
      error: invoice.deletedAt
        ? `Delete invoice ${invoice.invoiceNumber} for good first — it was made from this quotation.`
        : `Invoice ${invoice.invoiceNumber} was made from this quotation, so it has to stay.`,
    }
  }
  await db.$transaction(async (tx) => {
    // A project keeps existing without its quotation.
    await tx.project.updateMany({ where: { quotationId: id }, data: { quotationId: null } })
    await tx.documentVersion.deleteMany({ where: { documentType: 'QUOTATION', documentId: id } })
    await tx.quotation.delete({ where: { id } })
    await dropCaseIfUnused(tx, q.billingCaseId)
  })
  return { success: true }
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0]

/** A case with no documents left: its binned payments go, then the case. */
async function dropCaseIfUnused(tx: Tx, billingCaseId: string) {
  const [quotations, invoices, livePayments] = await Promise.all([
    tx.quotation.count({ where: { billingCaseId } }),
    tx.invoice.count({ where: { billingCaseId } }),
    tx.payment.count({ where: { billingCaseId, deletedAt: null } }),
  ])
  if (quotations > 0 || invoices > 0 || livePayments > 0) return
  await tx.payment.deleteMany({ where: { billingCaseId } })
  await tx.billingCase.delete({ where: { id: billingCaseId } })
}
