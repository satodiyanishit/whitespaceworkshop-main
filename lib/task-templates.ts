import type { ProjectType } from '@prisma/client'

export const TASK_TEMPLATES: Record<ProjectType, string[]> = {
  ARCHITECTURE: [
    'Site study',
    'Concept design',
    'Drawings',
    'Approval',
    'Working drawings',
    'Execution',
    'Handover',
  ],
  INTERIOR: [
    'Site measurement',
    'Planning',
    '3D',
    'Approval',
    'Drawing',
    'Execution',
    'Handover',
  ],
  BRANDING: [
    'Research',
    'Moodboard',
    'Logo',
    'Revision',
    'Approval',
    'Guidelines',
    'Delivery',
  ],
}
