import type { ProjectStatus, ProjectType, TaskStatus } from '@prisma/client'

export const PROJECT_STATUSES: ProjectStatus[] = [
  'BRIEF',
  'CONCEPT',
  'DRAFT',
  'REVISION',
  'FINAL',
  'DELIVERED',
]

export const PROJECT_TYPES: ProjectType[] = ['ARCHITECTURE', 'INTERIOR', 'BRANDING']

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  BRIEF: 'Brief',
  CONCEPT: 'Concept',
  DRAFT: 'Draft',
  REVISION: 'Revision',
  FINAL: 'Final',
  DELIVERED: 'Delivered',
}

export const TYPE_LABEL: Record<ProjectType, string> = {
  ARCHITECTURE: 'Architecture',
  INTERIOR: 'Interior',
  BRANDING: 'Branding',
}

const STATUS_STYLE: Record<ProjectStatus, string> = {
  BRIEF: 'bg-s-f1f1ef text-i-6e6e6b',
  CONCEPT: 'bg-s-f1f1ef text-i-6e6e6b',
  DRAFT: 'bg-s-e4ecfb text-i-3d63b8',
  REVISION: 'bg-s-fbf0d9 text-i-a9741c',
  FINAL: 'bg-s-e3f4dc text-i-3e7a2e',
  DELIVERED: 'bg-s-e3f4dc text-i-3e7a2e',
}

/** The dot beside a project's type. */
export const TYPE_COLOR: Record<ProjectType, string> = {
  ARCHITECTURE: '#4F8FD9',
  INTERIOR: '#C98A4B',
  BRANDING: '#8B6FD6',
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-[11.5px] ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}

export function ProjectTypeBadge({ type }: { type: ProjectType }) {
  return (
    <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-md bg-s-f4f4f2 px-2 py-0.5 text-[11.5px] text-i-3a3a39">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: TYPE_COLOR[type] }} />
      {TYPE_LABEL[type]}
    </span>
  )
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  REVIEW: 'Review',
  DONE: 'Done',
}

export const TASK_STATUS_STYLE: Record<TaskStatus, string> = {
  TODO: 'bg-s-f1f1ef text-i-6e6e6b',
  IN_PROGRESS: 'bg-s-e4ecfb text-i-3d63b8',
  REVIEW: 'bg-s-fbf0d9 text-i-a9741c',
  DONE: 'bg-s-e3f4dc text-i-3e7a2e',
}
