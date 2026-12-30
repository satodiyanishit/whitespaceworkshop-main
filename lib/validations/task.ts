import { z } from 'zod'

const taskStatusEnum = z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'])
const priorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH'])

export const createTaskSchema = z.object({
  /** A task always belongs to a project — a blank id must not reach Prisma. */
  projectId: z.string().min(1, 'Choose which project this task belongs to'),
  title: z.string().min(1, 'Title is required'),
  description: z.string().max(2000, 'Description is too long').optional(),
  /**
   * A task can be shared between several people, and every new task needs at
   * least one — work with nobody on it gets forgotten.
   */
  assigneeIds: z
    .array(z.string())
    .min(1, 'Pick at least one person to do this task')
    .max(20, 'That is a lot of people'),
  serviceId: z.string().optional(),
  priority: priorityEnum.default('MEDIUM'),
  dueDate: z.coerce.date().optional(),
})

export const updateTaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1).optional(),
  description: z.string().max(2000, 'Description is too long').optional(),
  priority: priorityEnum.optional(),
  progressPercent: z.number().min(0).max(100).optional(),
  dueDate: z.coerce.date().optional(),
})

/** Replaces the whole list — adds, removes and clears in one call. */
export const setTaskAssigneesSchema = z.object({
  id: z.string(),
  assigneeIds: z.array(z.string()).max(20, 'That is a lot of people'),
})

export const updateTaskStatusSchema = z.object({
  id: z.string(),
  status: taskStatusEnum,
})

export type CreateTaskInput = z.infer<typeof createTaskSchema>
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>
export type SetTaskAssigneesInput = z.infer<typeof setTaskAssigneesSchema>
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>
/** Orders the Tasks board can show (?sort=). 'newest' is the default. */
export const TASK_SORTS = ['newest', 'oldest', 'priority'] as const
export type TaskSort = (typeof TASK_SORTS)[number]
