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
    include: { _count: { select: { tasks: true, quotationItems: true } } },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  })
}

export async function createService(input: CreateServiceInput) {
  const session = await requireRole(['SUPER_ADMIN', 'ADMIN'])

  const parsed = createServiceSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0].message }
  }

  const service = await db.service.create({
    data: { ...parsed.data, createdById: session.user.id },
  })

  revalidatePath('/dashboard/services')
  return { success: true as const, service }
}

/**
 * Also used to retire and restore a service (isActive). Retiring is the right
 * move for a service that has been used: tasks and quotation lines keep
 * pointing at it, so history still reads correctly. See deleteService.
 */
export async function updateService(input: UpdateServiceInput) {
  await requireRole(['SUPER_ADMIN', 'ADMIN'])

  const parsed = updateServiceSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0].message }
  }

  const { id, ...data } = parsed.data

  try {
    const service = await db.service.update({ where: { id, deletedAt: null }, data })

    revalidatePath('/dashboard/services')
    return { success: true as const, service }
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
    include: { _count: { select: { tasks: true, quotationItems: true } } },
  })

  if (!service) {
    return { success: false as const, error: 'That service no longer exists — refresh the page.' }
  }

  const { tasks, quotationItems } = service._count
  if (tasks > 0 || quotationItems > 0) {
    const used = [
      tasks > 0 ? `${tasks} task${tasks === 1 ? '' : 's'}` : null,
      quotationItems > 0
        ? `${quotationItems} quotation line${quotationItems === 1 ? '' : 's'}`
        : null,
    ]
      .filter(Boolean)
      .join(' and ')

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
