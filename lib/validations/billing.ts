import { z } from 'zod'

/**
 * Shared by the document editor and the server actions for quotations,
 * proposals, invoices and payments. Money arrives as rupees with up to two
 * decimals; the server converts to paise and recomputes every total itself.
 */

/** 2 digits state + PAN (5 letters, 4 digits, letter) + entity + Z + check. */
export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const optionalText = (max: number) =>
  z
    .string()
    .max(max, `Keep this under ${max} characters`)
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() !== '' ? v.trim() : null))

const gstin = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v && v.trim() !== '' ? v.trim().toUpperCase() : null))
  .refine((v) => v === null || GSTIN_PATTERN.test(v), 'That GSTIN doesn’t look right — it should be 15 characters, like 24ABCDE1234F1Z5')

const money = (label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .min(0, `${label} can’t be negative`)
    .max(9_999_999_999, `${label} is too large`)

export const clientSnapshotSchema = z.object({
  clientId: z.string().min(1, 'Choose a client'),
  clientName: z.string().trim().min(1, 'Enter the client’s name').max(191, 'Client name is too long'),
  clientAddress: optionalText(2000),
  clientPhone: optionalText(60),
  clientEmail: optionalText(191),
  clientGstin: gstin,
  clientState: optionalText(80),
  clientStateCode: optionalText(10),
  placeOfSupply: optionalText(120),
})

export const lineItemSchema = z.object({
  serviceId: z.string().optional().nullable().transform((v) => v || null),
  title: z.string().trim().min(1, 'Every line needs a title').max(191, 'A line title is too long'),
  description: optionalText(5000),
  quantity: z
    .number({ error: 'Quantity must be a number' })
    .positive('Quantity must be more than 0')
    .max(10_000_000, 'Quantity is too large'),
  unit: optionalText(30),
  rate: money('Rate'),
})

export const pricingSchema = z.object({
  gstEnabled: z.boolean(),
  gstRate: z.number().min(0, 'GST rate can’t be negative').max(100, 'GST rate can’t be over 100%'),
  discountEnabled: z.boolean(),
  discountType: z.enum(['PERCENT', 'AMOUNT']),
  discountValue: money('Discount'),
})

const documentNumber = z
  .string()
  .trim()
  .max(60, 'That number is too long')
  .regex(/^[A-Za-z0-9/_.-]*$/, 'Use letters, numbers, / - _ or . in the number')
  .optional()
  .transform((v) => (v ? v : undefined))

/** Content is normalised against the template defaults on the server. */
const contentSchema = z
  .unknown()
  .refine((v) => JSON.stringify(v ?? null).length < 200_000, 'The document text is too long')

export const quotationInputSchema = clientSnapshotSchema
  .merge(pricingSchema)
  .extend({
    kind: z.enum(['ITEMIZED', 'PROPOSAL']),
    /** Blank = next in the sequence (new) or unchanged (edit). */
    number: documentNumber,
    projectName: optionalText(191),
    reference: optionalText(191),
    projectDescription: optionalText(5000),
    quotationDate: z.coerce.date({ error: 'Choose the quotation date' }),
    validUntil: z.coerce.date().optional().nullable(),
    items: z.array(lineItemSchema).max(200, 'Up to 200 lines per document'),
    projectArea: z.number().min(0).max(100_000_000).optional().nullable(),
    areaRate: money('Rate per unit').optional().nullable(),
    areaUnit: optionalText(30),
    content: contentSchema,
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'ITEMIZED' && v.items.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'Add at least one line item', path: ['items'] })
    }
    if (v.kind === 'PROPOSAL' && !(v.projectArea && v.projectArea > 0)) {
      ctx.addIssue({ code: 'custom', message: 'Enter the project area', path: ['projectArea'] })
    }
    if (v.discountEnabled && v.discountType === 'PERCENT' && v.discountValue > 100) {
      ctx.addIssue({ code: 'custom', message: 'A percentage discount can’t be over 100%', path: ['discountValue'] })
    }
    if (v.validUntil && v.validUntil < v.quotationDate) {
      ctx.addIssue({ code: 'custom', message: 'Valid until can’t be before the quotation date', path: ['validUntil'] })
    }
  })

export const invoiceInputSchema = clientSnapshotSchema
  .merge(pricingSchema)
  .extend({
    number: documentNumber,
    projectName: optionalText(191),
    reference: optionalText(191),
    invoiceDate: z.coerce.date({ error: 'Choose the invoice date' }),
    dueDate: z.coerce.date().optional().nullable(),
    items: z.array(lineItemSchema).min(1, 'Add at least one line item').max(200, 'Up to 200 lines per document'),
    content: contentSchema,
  })
  .superRefine((v, ctx) => {
    if (v.discountEnabled && v.discountType === 'PERCENT' && v.discountValue > 100) {
      ctx.addIssue({ code: 'custom', message: 'A percentage discount can’t be over 100%', path: ['discountValue'] })
    }
    if (v.dueDate && v.dueDate < v.invoiceDate) {
      ctx.addIssue({ code: 'custom', message: 'The due date can’t be before the invoice date', path: ['dueDate'] })
    }
  })

export const PAYMENT_MODES = [
  'CASH',
  'UPI',
  'BANK_TRANSFER',
  'SAVING_ACCOUNT',
  'CURRENT_ACCOUNT',
  'CHEQUE',
  'OTHER',
] as const

export const paymentInputSchema = z.object({
  billingCaseId: z.string().min(1),
  date: z.coerce.date({ error: 'Choose the payment date' }),
  mode: z.enum(PAYMENT_MODES, { error: 'Choose how it was paid' }),
  amount: z
    .number({ error: 'Enter the amount received' })
    .positive('The amount must be more than 0')
    .max(9_999_999_999, 'That amount is too large'),
  reference: optionalText(191),
  notes: optionalText(2000),
})

export const reasonSchema = z
  .string()
  .trim()
  .min(3, 'Give a short reason — it goes in the document’s history')
  .max(500, 'Keep the reason under 500 characters')

export const sequenceSchema = z.object({
  key: z.enum(['quotation', 'invoice']),
  prefix: z
    .string()
    .trim()
    .max(20, 'Prefix is too long')
    .regex(/^[A-Za-z0-9/_.-]*$/, 'Use letters, numbers, / - _ or . in the prefix'),
  nextNumber: z.number().int().min(1, 'Start from 1 or more').max(99_999_999),
  padding: z.number().int().min(1).max(8),
})

export type QuotationInput = z.input<typeof quotationInputSchema>
export type InvoiceInput = z.input<typeof invoiceInputSchema>
export type PaymentInput = z.input<typeof paymentInputSchema>
export type LineItemInput = z.input<typeof lineItemSchema>
