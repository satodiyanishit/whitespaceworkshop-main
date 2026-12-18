'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { Role } from '@prisma/client'
import { TaskDetailView, type TaskDetail } from './task-detail'
import { motion } from 'motion/react'
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/ui/motion'

/**
 * A task's full detail, opened over the board. It's driven by `?task=<id>`
 * in the URL, so it can be linked to, survives a refresh, and Back closes it.
 */
export function TaskModal({
  task,
  startEditing,
  canAssign,
  canDelete,
  isMine,
  assignableUsers,
  onClose,
}: {
  task: TaskDetail
  startEditing: boolean
  canAssign: boolean
  canDelete: boolean
  isMine: boolean
  assignableUsers: { id: string; name: string; role: Role }[]
  onClose: () => void
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    // Keep the board behind from scrolling while the modal is open.
    const main = document.querySelector('main')
    const before = main?.style.overflow
    if (main) main.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      if (main) main.style.overflow = before ?? ''
    }
  }, [onClose])

  return (
    <motion.div
      {...MODAL_OVERLAY}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-s-overlay/40 p-4 sm:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        {...MODAL_PANEL}
        role="dialog"
        aria-modal="true"
        aria-label={task.title}
        className="relative w-full max-w-3xl rounded-[20px] bg-s-f7f7f6 p-4 shadow-xl sm:p-5"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -right-2 -top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-l-e2e2e0 bg-s-ffffff text-i-6e6e6b shadow-sm transition hover:text-i-1f1f1e"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Keyed so switching task, or opening straight into edit, starts fresh. */}
        <TaskDetailView
          key={`${task.id}:${startEditing ? 'edit' : 'view'}`}
          task={task}
          startEditing={startEditing}
          canAssign={canAssign}
          canDelete={canDelete}
          isMine={isMine}
          assignableUsers={assignableUsers}
          onDeleted={onClose}
        />
      </motion.div>
    </motion.div>
  )
}
