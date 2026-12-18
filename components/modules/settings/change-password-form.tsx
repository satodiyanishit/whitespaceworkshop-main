'use client'

import { useState, useTransition } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { changeOwnPassword } from '@/lib/actions/account'

const field =
  'w-full rounded-lg border border-l-ececea bg-s-ffffff px-3 py-2 text-sm text-i-1f1f1e outline-none transition focus:border-l-2a2a29 focus:ring-2 focus:ring-l-2a2a29/20'
const label = 'mb-1.5 block text-sm font-medium text-i-1f1f1e'

export function ChangePasswordForm() {
  const [pending, startTransition] = useTransition()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setDone(false)

    startTransition(async () => {
      try {
        const result = await changeOwnPassword({ currentPassword, newPassword, confirmPassword })
        if (!result.success) return setError(result.error)
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setDone(true)
      } catch {
        setError('Could not change the password right now. Try again in a moment.')
      }
    })
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
      <h2 className="text-sm font-medium text-i-1f1f1e">Change password</h2>
      <p className="mt-0.5 mb-4 text-xs text-i-8a8a87">
        Forgotten your password and can&apos;t sign in? Ask a Super Admin to set a temporary
        one for you from Team &amp; Roles.
      </p>

      <div className="space-y-4">
        <div>
          <label htmlFor="currentPassword" className={label}>Current password</label>
          <input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={field}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="newPassword" className={label}>New password</label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={field}
            />
            <p className="mt-1 text-xs text-i-8a8a87">At least 8 characters.</p>
          </div>

          <div>
            <label htmlFor="confirmNewPassword" className={label}>Confirm new password</label>
            <input
              id="confirmNewPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={field}
            />
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-s-fbe3e1 px-3.5 py-2.5 text-sm text-i-c2413a">
          {error}
        </p>
      )}

      {done && (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-lg bg-s-e3f4dc px-3.5 py-2.5 text-sm text-i-3e7a2e">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Password changed. Use it next time you sign in.
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-s-2a2a29 px-4 py-2 text-sm font-medium text-white transition hover:bg-s-000000 disabled:opacity-60"
        >
          {pending ? 'Saving…' : 'Change password'}
        </button>
      </div>
    </form>
  )
}
