'use server'

import { revalidatePath } from 'next/cache'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { requireRole } from '@/lib/auth'
import {
  createServiceSchema,
  updateServiceSchema,
  type CreateServiceInput,
  type UpdateServiceInput,
} from '@/lib/validations/service'

/**
 * Everyone can read the catalogue — Employees pick services on their own
 * tasks — but only Admins and above can add, rename or retire one.
 */
export async function listServices(options?: { activeOnly?: boolean }) {
  await requireRole(['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE'])

  return db.service.findMany({
    where: { deletedAt: null, ...(options?.activeOnly ? { isActive: true } : {}) },
    include: { _count: { select: { tasks: true, quotationItems: true, invoiceItems: true } } },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  })
}

/** Blank unit/category → NULL; the rate as a Decimal. */
function serviceData<T extends { defaultRate?: number | null; unit?: string; category?: string }>(data: T) {
  const { defaultRate, unit, category, ...rest } = data
  return {
    ...rest,
    ...(defaultRate !== undefined
      ? { defaultRate: defaultRate === null ? null : new Prisma.Decimal(defaultRate.toFixed(2)) }
      : {}),
    ...(unit !== undefined ? { unit: unit || null } : {}),
    ...(category !== undefined ? { category: category || null } : {}),
  }
}

/** Decimals can't cross to the browser; send the rate as a number. */
function plainService<T extends { defaultRate: Prisma.Decimal | null }>(service: T) {
  return { ...service, defaultRate: service.defaultRate ? Number(service.defaultRate.toString()) : null }
}

/** The default rate is pricing — the document system's, so Super Admin only. */
function withoutRateUnlessSuper<T extends { defaultRate?: number | null }>(data: T, role: string): T {
  if (role === 'SUPER_ADMIN') return data
  const { defaultRate: _drop, ...rest } = data
  void _drop
  return rest as T
}

export async function createService(input: CreateServiceInput) {
  const session = await requireRole(['SUPER_ADMIN', 'ADMIN'])

  const parsed = createServiceSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0].message }
  }

  const service = await db.service.create({
    data: { ...serviceData(withoutRateUnlessSuper(parsed.data, session.user.role)), createdById: session.user.id },
  })

  revalidatePath('/dashboard/services')
  return { success: true as const, service: plainService(service) }
}

/**
 * Also used to retire and restore a service (isActive). Retiring is the right
 * move for a service that has been used: tasks and quotation lines keep
 * pointing at it, so history still reads correctly. See deleteService.
 */
export async function updateService(input: UpdateServiceInput) {
  const session = await requireRole(['SUPER_ADMIN', 'ADMIN'])

  const parsed = updateServiceSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0].message }
  }

  const { id, ...data } = parsed.data

  try {
    const service = await db.service.update({ where: { id, deletedAt: null }, data: serviceData(withoutRateUnlessSuper(data, session.user.role)) })

    revalidatePath('/dashboard/services')
    return { success: true as const, service: plainService(service) }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return { success: false as const, error: 'That service no longer exists — refresh the page.' }
    }
    throw error
  }
}

/**
 * Soft delete — the service moves to the recycle bin (see
 * lib/actions/recycle-bin.ts) rather than being removed.
 *
 * Refused while any task or quotation line still points at the service: those
 * records print the service name, so deleting it would blank out history.
 * Retiring (isActive = false) is the move there — it drops the service from
 * every picker and leaves the existing records alone.
 */
export async function deleteService(id: string) {
  const session = await requireRole(['SUPER_ADMIN', 'ADMIN'])

  const service = await db.service.findFirst({
    where: { id, deletedAt: null },
    include: { _count: { select: { tasks: true, quotationItems: true, invoiceItems: true } } },
  })

  if (!service) {
    return { success: false as const, error: 'That service no longer exists — refresh the page.' }
  }

  const { tasks, quotationItems, invoiceItems } = service._count
  if (tasks > 0 || quotationItems > 0 || invoiceItems > 0) {
    const parts = [
      tasks > 0 ? `${tasks} task${tasks === 1 ? '' : 's'}` : null,
      quotationItems > 0
        ? `${quotationItems} quotation line${quotationItems === 1 ? '' : 's'}`
        : null,
      invoiceItems > 0 ? `${invoiceItems} invoice line${invoiceItems === 1 ? '' : 's'}` : null,
    ].filter(Boolean) as string[]
    const used = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]

    return {
      success: false as const,
      error: `“${service.name}” is used by ${used}, so it can't be deleted. Retire it instead — it disappears from the pickers and those records keep reading correctly.`,
    }
  }

  await db.service.update({
    where: { id },
    data: { deletedAt: new Date(), deletedById: session.user.id },
  })

  revalidatePath('/dashboard/services')
  return { success: true as const }
}
