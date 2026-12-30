import { z } from 'zod'
import { GSTIN_PATTERN } from '@/lib/validations/billing'

/**
 * Billing details, printed on quotations and invoices. Only a Super Admin
 * sees or sets them (the document system is theirs) — the actions drop them
 * from anyone else's input.
 */
const gstin = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => v === '' || GSTIN_PATTERN.test(v), 'That GSTIN doesn’t look right — 15 characters, like 24ABCDE1234F1Z5')
  .optional()

const billingFields = {
  contactPerson: z.string().trim().max(191, 'Contact person is too long').optional(),
  gstin,
  state: z.string().trim().max(80, 'State is too long').optional(),
  stateCode: z.string().trim().max(10, 'State code is too long').optional(),
  placeOfSupply: z.string().trim().max(120, 'Place of supply is too long').optional(),
}

export const BILLING_FIELDS = Object.keys(billingFields) as (keyof typeof billingFields)[]

export const createClientSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  companyName: z.string().optional(),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  ...billingFields,
})

export const updateClientSchema = z.object({
  id: z.string(),
  name: z.string().min(2).optional(),
  companyName: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  ...billingFields,
})

export type CreateClientInput = z.infer<typeof createClientSchema>
export type UpdateClientInput = z.infer<typeof updateClientSchema>