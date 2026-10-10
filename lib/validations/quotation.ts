import { z } from 'zod'

const quotationItemSchema = z.object({
  serviceId: z.string().optional(),
  description: z.string().min(1, 'Description is required'),
  quantity: z.number().int().positive('Quantity must be at least 1'),
  rate: z.number().nonnegative('Rate cannot be negative'),
})

export const createQuotationSchema = z.object({
  /** Who the quotation is for — free text, printed on the PDF. */
  clientName: z
    .string()
    .trim()
    .min(2, 'Enter the name this quotation is for')
    .max(120, 'Name is too long (120 characters max)'),
  /** Who referred this enquiry. Empty means it came in as a direct client. */
  reference: z.string().max(120, 'Reference is too long').optional(),
  terms: z.string().optional(),
  items: z.array(quotationItemSchema).min(1, 'Add at least one line item'),
})

/**
 * Editing re-submits the whole quotation. Discount and the printed date are
 * edit-only: a new quotation always starts at no discount, dated today.
 */
export const updateQuotationSchema = createQuotationSchema.extend({
  id: z.string(),
  discount: z.number().nonnegative('Discount cannot be negative').default(0),
  quotationDate: z.coerce.date({ error: 'Choose a quotation date' }),
})

export const addQuotationItemSchema = z.object({
  quotationId: z.string(),
  description: z.string().min(1, 'Description is required'),
  quantity: z.number().int().positive('Quantity must be at least 1'),
  rate: z.number().nonnegative('Rate cannot be negative'),
})

export const updateQuotationItemSchema = z.object({
  itemId: z.string(),
  description: z.string().min(1).optional(),
  quantity: z.number().int().positive().optional(),
  rate: z.number().nonnegative().optional(),
})

/** Reminder, accepted, or not accepted — set straight from the list. */
export const setQuotationStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['REMINDER', 'ACCEPTED', 'NOT_ACCEPTED']),
})

export type CreateQuotationInput = z.infer<typeof createQuotationSchema>
export type UpdateQuotationInput = z.infer<typeof updateQuotationSchema>
export type AddQuotationItemInput = z.infer<typeof addQuotationItemSchema>
export type UpdateQuotationItemInput = z.infer<typeof updateQuotationItemSchema>
export type SetQuotationStatusInput = z.infer<typeof setQuotationStatusSchema>
