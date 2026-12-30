'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Search, FolderKanban, Pencil, Trash2, Calendar } from 'lucide-react'
import type { ProjectStatus, ProjectType } from '@prisma/client'
import { deleteProject } from '@/lib/actions/projects'
import { ProjectForm, type ProjectDraft } from './project-form'
import {
  ProjectStatusBadge,
  ProjectTypeBadge,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  STATUS_LABEL,
  TYPE_LABEL,
} from './badges'
import { AvatarStack, Chip, ChipDivider, ProgressBar } from '@/components/ui/kit'
import { formatDateShort, inr } from '@/lib/format'
import { AnimatePresence } from 'motion/react'

type Row = {
  id: string
  title: string
  type: ProjectType
  status: ProjectStatus
  clientId: string
  clientName: string
  startDate: Date | string | null
  deadline: Date | string | null
  taskCount: number
  doneTasks: number
  /** Super Admin only — null for everyone else, stripped on the server. */
  projectValue: number | null
  assignees: { id: string; name: string }[]
}

function buildHref(type: ProjectType | null, status: ProjectStatus | null) {
  const params = new URLSearchParams()
  if (type) params.set('type', type)
  if (status) params.set('status', status)
  const qs = params.toString()
  return qs ? `/dashboard/projects?${qs}` : '/dashboard/projects'
}

export function ProjectList({
  projects,
  clients,
  canManage,
  activeType,
  activeStatus,
}: {
  projects: Row[]
  clients: { id: string; name: string; companyName: string | null }[]
  canManage: boolean
  activeType: ProjectType | null
  activeStatus: ProjectStatus | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProjectDraft | null>(null)

  function remove(project: Row) {
    if (
      !window.confirm(
        `Delete "${project.title}"? It moves to the recycle bin, where a Super Admin can restore it.`
      )
    )
      return
    setError(null)
    startTransition(async () => {
      try {
        const result = await deleteProject(project.id)
        if (!result.success) return setError(result.error)
        router.refresh()
      } catch {
        setError('Could not delete that project. Refresh the page and try again.')
      }
    })
  }

  const visible = projects.filter((p) => {
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return p.title.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q)
  })

  const pill = (active: boolean) =>
    `rounded-md px-3 py-1.5 text-sm transition ${
      active ? 'bg-s-1f1f1e font-medium text-white' : 'text-i-6e6e6b hover:bg-s-f7f7f6'
    }`

  return (
    <div>
      <div className="mb-[18px] flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip active={activeType === null} href={buildHref(null, activeStatus)}>
            All types
          </Chip>
          {PROJECT_TYPES.map((t) => (
            <Chip key={t} active={activeType === t} href={buildHref(t, activeStatus)}>
              {TYPE_LABEL[t]}
            </Chip>
          ))}
          <span className="flex-1" />

          <label className="flex h-[30px] w-[220px] items-center gap-1.5 rounded-[9px] border border-l-e2e2e0 bg-s-ffffff px-2.5 text-[12.5px] focus-within:border-l-2a2a29">
            <Search className="h-[13px] w-[13px] shrink-0 text-i-9a9a97" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search project or client"
              aria-label="Search project or client"
              className="w-full bg-transparent outline-none placeholder:text-i-9a9a97"
            />
          </label>

          {canManage && (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="flex h-[30px] items-center gap-1.5 rounded-[9px] bg-s-2a2a29 px-3 text-[12.5px] font-medium text-white transition hover:bg-s-000000"
            >
              <Plus className="h-3.5 w-3.5" />
              New project
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip dark active={activeStatus === null} href={buildHref(activeType, null)}>
            All stages
          </Chip>
          {PROJECT_STATUSES.map((st) => (
            <Chip dark key={st} active={activeStatus === st} href={buildHref(activeType, st)}>
              {STATUS_LABEL[st]}
            </Chip>
          ))}

        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-l-dadad8 py-16 text-center">
          <FolderKanban className="h-6 w-6 text-i-c9c9c6" />
          <div>
            <p className="text-sm font-medium text-i-1f1f1e">
              {projects.length === 0 ? 'No projects here' : 'Nothing matches that search'}
            </p>
            <p className="mt-0.5 text-xs text-i-8a8a87">
              {projects.length === 0
                ? canManage
                  ? 'Accept a quotation to create one, or add a project directly.'
                  : 'You have not been assigned to a project yet.'
                : 'Try a different project or client name.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
          {visible.map((p) => {
            const pct = p.taskCount === 0 ? 0 : Math.round((p.doneTasks / p.taskCount) * 100)
            return (
              <article
                key={p.id}
                className="group relative flex flex-col gap-3 rounded-[14px] border border-l-ececea bg-s-ffffff px-4 py-3.5 transition hover:shadow-[0_2px_10px_rgba(0,0,0,.06)]"
              >
                <div className="flex items-center gap-1.5">
                  <ProjectTypeBadge type={p.type} />
                  <ProjectStatusBadge status={p.status} />
                  <span className="flex-1" />
                  {p.projectValue !== null && (
                    <span className="text-xs tabular-nums text-i-5e5e5b transition group-hover:opacity-0">
                      {inr(p.projectValue)}
                    </span>
                  )}
                  {canManage && (
                    <div className="absolute right-3 top-3 flex items-center gap-0.5 rounded-md bg-s-ffffff opacity-0 transition group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          setEditing({
                            id: p.id,
                            title: p.title,
                            clientId: p.clientId,
                            type: p.type,
                            startDate: p.startDate,
                          })
                        }
                        title="Edit"
                        aria-label={`Edit ${p.title}`}
                        className="rounded p-1 text-i-9a9a97 transition hover:bg-s-f1f1ef hover:text-i-1f1f1e disabled:opacity-40"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => remove(p)}
                        title="Move to recycle bin"
                        aria-label={`Delete ${p.title}`}
                        className="rounded p-1 text-i-9a9a97 transition hover:bg-s-fbe3e1 hover:text-i-c2413a disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <Link href={`/dashboard/projects/${p.id}`} className="block">
                  <div className="text-[14.5px] font-medium tracking-tight transition group-hover:text-i-3e7a2e">
                    {p.title}
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-i-9a9a97">{p.clientName}</div>
                </Link>

                <div className="flex items-center gap-2.5">
                  <ProgressBar pct={pct} />
                  <span className="text-[11.5px] tabular-nums text-i-7a7a77">
                    {p.doneTasks}/{p.taskCount}
                  </span>
                </div>

                <div className="flex items-center gap-2 border-t border-l-f1f1ef pt-2.5">
                  {p.assignees.length > 0 ? (
                    <AvatarStack people={p.assignees} max={4} />
                  ) : (
                    <span className="text-[11.5px] text-i-9a9a97">No one assigned</span>
                  )}
                  <span className="flex-1" />
                  {p.deadline && (
                    <span className="flex items-center gap-1 text-[11.5px] text-i-7a7a77">
                      <Calendar className="h-3 w-3" />
                      {formatDateShort(p.deadline)}
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <AnimatePresence>
        {formOpen && <ProjectForm clients={clients} onClose={() => setFormOpen(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {editing && (
          <ProjectForm clients={clients} initial={editing} onClose={() => setEditing(null)} />
        )}
      </AnimatePresence>
    </div>
  )
}
