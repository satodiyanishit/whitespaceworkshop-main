import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { auth } from '@/lib/auth'
import { FinanceNav } from '@/components/modules/finance/finance-nav'

/**
 * The Finance module shell: its own tab bar, in the app's existing style.
 * Super Admin only — proxy.ts blocks the routes, and this guards the data.
 */
export default async function FinanceLayout({ children }: { children: ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/login')
  if (session.user.role !== 'SUPER_ADMIN') redirect('/dashboard')

  return (
    <div>
      <div className="mb-5">
        <p className="text-[13.5px] text-i-7a7a77">
          Accounts, money in and out, transfers and statements.
        </p>
      </div>

      <FinanceNav />

      {children}
    </div>
  )
}
