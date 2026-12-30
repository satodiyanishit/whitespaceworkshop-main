import { z } from 'zod'

/** Prefilled on quotation and invoice lines; each line can still change it. */
const rateFields = {
  defaultRate: z
    .number({ error: 'Rate must be a number' })
    .min(0, 'Rate can’t be negative')
    .max(9_999_999_999, 'Rate is too large')
    .nullable()
    .optional(),
  unit: z.string().trim().max(30, 'Unit is too long').optional(),
  category: z.string().trim().max(80, 'Category is too long').optional(),
}

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  ...rateFields,
})

export const updateServiceSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long').optional(),
  description: z.string().max(2000, 'Description is too long').optional(),
  isActive: z.boolean().optional(),
  ...rateFields,
})

export type CreateServiceInput = z.infer<typeof createServiceSchema>
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>
