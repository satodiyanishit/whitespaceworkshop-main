'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, KeyRound, Pencil, Plus, UserCog, X, RotateCcw } from 'lucide-react'
import type { Role } from '@prisma/client'
import { createUser, updateUser } from '@/lib/actions/users'
import { resetUserPassword } from '@/lib/actions/account'
import { formatDate } from '@/lib/format'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { useFormDraft } from '@/lib/use-form-draft'
import { Avatar } from '@/components/ui/avatar'

type Member = {
  id: string
  name: string
  email: string
  role: Role
  status: string
  createdAt: Date | string
  projectCount: number
  taskCount: number
}

const ROLES: { value: Role; label: string; hint: string }[] = [
  { value: 'EMPLOYEE', label: 'Team', hint: 'Own projects and tasks only' },
  { value: 'ADMIN', label: 'Admin', hint: 'Everything except Team & Settings' },
  { value: 'SUPER_ADMIN', label: 'Super Admin', hint: 'Full access, including this page' },
]

const STATUS_STYLE: Record<string, string> = {
  active: 'bg-s-e3f4dc text-i-3e7a2e',
  pending: 'bg-s-fbf0d9 text-i-a9741c',
  inactive: 'bg-s-f1f1ef text-i-8a8a87',
}

const field =
  'rounded-lg border border-l-ececea bg-s-ffffff px-2.5 py-1.5 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const formField =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

export function TeamList({
  users,
  currentUserId,
}: {
  users: Member[]
  currentUserId: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  // Which row's password is being reset, and what it's being set to.
  const [resetFor, setResetFor] = useState<string | null>(null)
  const [tempPassword, setTempPassword] = useState('')
  const [resetDone, setResetDone] = useState<string | null>(null)
  // Which row's name is being edited, and the name being typed.
  const [renameFor, setRenameFor] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')

  // The name, email and role survive a refresh; the password deliberately
  // does not — a password never goes into storage.
  const { values, update, clear } = useFormDraft('team:new', {
    name: '',
    email: '',
    role: 'EMPLOYEE' as Role,
  })
  const { name, email, role } = values
  const [password, setPassword] = useState('')

  const waiting = users.filter((u) => u.status === 'pending')

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setError(null)
    startTransition(async () => {
      try {
        const result = await action()
        if (!result.success) return setError(result.error ?? 'That change could not be saved.')
        router.refresh()
      } catch {
        setError('That change could not be saved. Refresh the page and try again.')
      }
    })
  }

  function openReset(userId: string) {
    setError(null)
    setResetDone(null)
    setResetFor(userId)
    // A readable one-off they can type, then change themselves in Settings.
    setTempPassword(`wsw-${Math.random().toString(36).slice(2, 8)}-${Math.random().toString(36).slice(2, 6)}`)
  }

  function submitReset(e: React.FormEvent, member: Member) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await resetUserPassword({ userId: member.id, newPassword: tempPassword })
      if (!result.success) return setError(result.error)
      setResetFor(null)
      setResetDone(`${member.name}'s password is now: ${tempPassword}  —  pass it on; they can change it in Settings.`)
    })
  }

  function submitNewUser(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await createUser({ name, email, password, role })
      if (!result.success) return setError(result.error)
      clear()
      setPassword('')
      setAdding(false)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-i-8a8a87">
          {waiting.length > 0
            ? `${waiting.length} sign-up${waiting.length === 1 ? '' : 's'} waiting for approval`
            : `${users.length} ${users.length === 1 ? 'person' : 'people'}`}
        </p>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center gap-1.5 rounded-lg bg-s-2a2a29 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-s-000000"
          >
            <Plus className="h-4 w-4" />
            Add person
          </button>
        )}
      </div>

      {adding && (
        <form onSubmit={submitNewUser} className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
          <h2 className="mb-4 text-sm font-medium text-i-1f1f1e">Add a person</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tname" className={label}>Full name</label>
              <input id="tname" value={name} onChange={(e) => update({ name: e.target.value })} className={formField} />
            </div>
            <div>
              <label htmlFor="temail" className={label}>Email</label>
              <input id="temail" type="email" value={email} onChange={(e) => update({ email: e.target.value })} className={formField} />
            </div>
            <div>
              <label htmlFor="tpassword" className={label}>Temporary password</label>
              <input
                id="tpassword" type="text" value={password} minLength={8}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className={formField}
              />
              <p className="mt-1 text-xs text-i-8a8a87">Share it with them to sign in.</p>
            </div>
            <div>
              <label htmlFor="trole" className={label}>Role</label>
              <SearchableSelect
                id="trole"
                value={role}
                onChange={(v) => update({ role: v as Role })}
                options={ROLES.map((r) => ({ value: r.value, label: r.label, hint: r.hint }))}
              />
            </div>
          </div>
          <p className="mt-3 text-xs text-i-8a8a87">
            People added here can sign in straight away — no approval needed.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-lg border border-l-ececea px-3.5 py-2 text-sm font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60"
            >
              {pending ? 'Adding…' : 'Add person'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      {resetDone && (
        <p role="status" className="rounded-lg bg-s-e3f4dc px-3.5 py-2.5 text-sm text-i-3e7a2e">
          {resetDone}
        </p>
      )}

      {users.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-l-ececea bg-s-ffffff py-16 text-center">
          <UserCog className="h-6 w-6 text-i-c9c9c6" />
          <p className="text-sm font-medium text-i-1f1f1e">Nobody here yet</p>
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-l-ececea bg-s-ffffff">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-l-f1f1ef text-left text-xs text-i-8a8a87">
                <th className="px-4 py-3 font-medium">Person</th>
                <th className="px-4 py-3 font-medium">Joined</th>
                <th className="px-4 py-3 font-medium">Work</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="w-44 px-4 py-3 font-medium">Role</th>
                <th className="w-28 px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-l-f1f1ef">
              {users.map((u) => {
                const isSelf = u.id === currentUserId

                return (
                  <tr key={u.id} className="transition hover:bg-s-f7f7f6">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar person={u} size={30} ring={false} />
                        <div className="min-w-0">
                          {renameFor === u.id ? (
                            <form
                              className="flex items-center gap-1"
                              onSubmit={(e) => {
                                e.preventDefault()
                                const next = renameValue.trim()
                                if (next === u.name) return setRenameFor(null)
                                setError(null)
                                startTransition(async () => {
                                  try {
                                    const r = await updateUser({ id: u.id, name: next })
                                    if (!r.success) return setError(r.error ?? 'That name could not be saved.')
                                    setRenameFor(null)
                                    router.refresh()
                                  } catch {
                                    setError('That name could not be saved. Refresh the page and try again.')
                                  }
                                })
                              }}
                            >
                              <input
                                autoFocus
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onKeyDown={(e) => e.key === 'Escape' && setRenameFor(null)}
                                aria-label={`New name for ${u.name}`}
                                className={`${field} h-[30px] w-44 py-1`}
                              />
                              <button
                                type="submit"
                                disabled={pending || renameValue.trim().length < 2}
                                aria-label="Save name"
                                className="rounded-md p-1.5 text-i-3e7a2e transition hover:bg-s-e3f4dc disabled:opacity-40"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenameFor(null)}
                                aria-label="Cancel"
                                className="rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-f1f1ef"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : (
                            <p className="group/name flex items-center gap-1 font-medium text-i-1f1f1e">
                              {u.name}
                              {isSelf && <span className="text-xs font-normal text-i-8a8a87">(you)</span>}
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => {
                                  setError(null)
                                  setRenameValue(u.name)
                                  setRenameFor(u.id)
                                }}
                                title="Change name"
                                aria-label={`Change name of ${u.name}`}
                                className="rounded p-1 text-i-c9c9c6 opacity-0 transition hover:bg-s-f1f1ef hover:text-i-1f1f1e focus:opacity-100 group-hover/name:opacity-100 pointer-coarse:opacity-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            </p>
                          )}
                          <p className="text-xs text-i-8a8a87">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-i-8a8a87">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-xs text-i-8a8a87">
                      {u.projectCount} project{u.projectCount === 1 ? '' : 's'} · {u.taskCount} task
                      {u.taskCount === 1 ? '' : 's'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[u.status] ?? STATUS_STYLE.inactive}`}>
                        {u.status === 'pending' ? 'Awaiting approval' : u.status === 'active' ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <SearchableSelect
                        value={u.role}
                        disabled={pending || isSelf}
                        ariaLabel={`Role for ${u.name}`}
                        onChange={(v) => run(() => updateUser({ id: u.id, role: v as Role }))}
                        options={ROLES.map((r) => ({ value: r.value, label: r.label }))}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => openReset(u.id)}
                        title="Set a temporary password"
                        aria-label={`Reset password for ${u.name}`}
                        className="rounded-md p-1.5 text-i-8a8a87 transition hover:bg-s-f1f1ef hover:text-i-3e7a2e disabled:opacity-50"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      {isSelf ? (
                        <span className="text-xs text-i-c9c9c6">—</span>
                      ) : u.status === 'active' ? (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => run(() => updateUser({ id: u.id, status: 'inactive' }))}
                          className="inline-flex items-center gap-1 rounded-lg border border-l-ececea px-2.5 py-1.5 text-xs font-medium text-i-6e6e6b transition hover:border-l-c2413a/40 hover:text-i-c2413a disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Deactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => run(() => updateUser({ id: u.id, status: 'active' }))}
                          className="inline-flex items-center gap-1 rounded-lg bg-s-3e7a2e px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-s-2f5f22 disabled:opacity-50"
                        >
                          {u.status === 'pending' ? <Check className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                          {u.status === 'pending' ? 'Approve' : 'Restore'}
                        </button>
                      )}
                      </div>

                      {resetFor === u.id && (
                        <form
                          onSubmit={(e) => submitReset(e, u)}
                          className="mt-2 flex items-center justify-end gap-2"
                        >
                          <input
                            value={tempPassword}
                            onChange={(e) => setTempPassword(e.target.value)}
                            aria-label={`Temporary password for ${u.name}`}
                            minLength={8}
                            className={`${field} w-48 text-left`}
                          />
                          <button
                            type="submit"
                            disabled={pending}
                            className="rounded-lg bg-s-2a2a29 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-s-000000 disabled:opacity-50"
                          >
                            Set
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetFor(null)}
                            className="rounded-lg border border-l-ececea px-2.5 py-1.5 text-xs font-medium text-i-6e6e6b transition hover:bg-s-f7f7f6"
                          >
                            Cancel
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-i-8a8a87">
        {ROLES.map((r) => `${r.label}: ${r.hint}`).join(' · ')}
      </p>
    </div>
  )
}
