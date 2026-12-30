import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight, FileText } from 'lucide-react'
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

      {/* The document system is Super Admin only — proxy.ts guards the page too. */}
      {session.user.role === 'SUPER_ADMIN' && (
        <Link
          href="/dashboard/settings/documents"
          className="mb-4 flex items-center gap-3 rounded-2xl border border-l-ececea bg-s-ffffff p-5 transition hover:border-l-d6d6d3"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-s-3a3a39 text-white">
            <FileText className="h-[17px] w-[17px]" />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-medium text-i-1f1f1e">Documents</span>
            <span className="block text-xs text-i-8a8a87">
              Studio details, terms and every printed text on quotations, proposals, invoices and statements; numbering.
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-i-9a9a97" />
        </Link>
      )}

      <ChangePasswordForm />
    </div>
  )
}
