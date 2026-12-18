import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { ChangePasswordForm } from '@/components/modules/settings/change-password-form'

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  EMPLOYEE: 'Team',
}

export default async function SettingsPage() {
  const session = await auth()
  if (!session?.user) redirect('/login')

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5">
        <p className="text-[13.5px] text-i-7a7a77">Your account.</p>
      </div>

      <div className="mb-4 rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <h2 className="text-sm font-medium text-i-1f1f1e">Signed in as</h2>
        <p className="mt-2 text-sm text-i-1f1f1e">{session.user.name}</p>
        <p className="text-xs text-i-8a8a87">
          {session.user.email} · {ROLE_LABELS[session.user.role] ?? session.user.role}
        </p>
        <p className="mt-3 text-xs text-i-8a8a87">
          Only a Super Admin can change your role, from Team &amp; Roles.
        </p>
      </div>

      <ChangePasswordForm />
    </div>
  )
}
