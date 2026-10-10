import { z } from 'zod'

const todoFields = {
  name: z.string().trim().min(1, 'Name is required').max(191, 'Name is too long'),
  description: z.string().max(2000, 'Description is too long').optional(),
  deadline: z.coerce.date({ error: 'Choose a deadline' }),
  /** True when a time of day was given as well as a date. */
  hasTime: z.boolean().optional().default(false),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional().default('MEDIUM'),
}

export const createTodoSchema = z.object(todoFields)

export const updateTodoSchema = z.object({ id: z.string().min(1), ...todoFields })

export type CreateTodoInput = z.input<typeof createTodoSchema>
export type UpdateTodoInput = z.input<typeof updateTodoSchema>
