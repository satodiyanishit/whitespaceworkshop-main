import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getAccountsOverview, listTransactions } from '@/lib/actions/finance'
import { TransactionTable } from '@/components/modules/finance/transaction-table'
import { OpeningBalanceForm } from '@/components/modules/finance/opening-balance-form'
import { formatDate, inr } from '@/lib/format'

export default async function FinanceAccountPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { accounts } = await getAccountsOverview()
  const account = accounts.find((a) => a.id === id)
  if (!account) notFound()

  const transactions = await listTransactions({ accountId: id, take: 50 })

  return (
    <div className="space-y-5">
      <Link
        href="/dashboard/finance/accounts"
        className="inline-flex items-center gap-1.5 text-sm text-i-8a8a87 transition hover:text-i-3e7a2e"
      >
        <ArrowLeft className="h-4 w-4" />
        Accounts
      </Link>

      <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-5">
        <h2 className="text-sm font-medium text-i-8a8a87">{account.name}</h2>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-i-1f1f1e">
          {inr(account.balance)}
        </p>
        <p className="mt-0.5 text-xs text-i-8a8a87">Current balance</p>

        <dl className="mt-5 grid gap-4 border-t border-l-f1f1ef pt-4 sm:grid-cols-4">
          <Stat label="Opening balance" value={inr(account.openingBalance)} hint={formatDate(account.openingDate)} />
          <Stat label="Total money in" value={inr(account.moneyIn)} tone="text-i-3e7a2e" />
          <Stat label="Total money out" value={inr(account.moneyOut)} tone="text-i-c2413a" />
          <Stat label="Transactions" value={String(account.transactionCount)} />
        </dl>

        <div className="mt-4 border-t border-l-f1f1ef pt-4">
          <OpeningBalanceForm
            accountId={account.id}
            openingBalance={account.openingBalance}
            openingDate={account.openingDate}
          />
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium text-i-1f1f1e">Recent transactions</h2>
          <Link
            href={`/dashboard/finance/statements?account=${account.id}`}
            className="text-xs font-medium text-i-3e7a2e hover:underline"
          >
            Full statement
          </Link>
        </div>
        <TransactionTable rows={transactions} emptyMessage="Nothing has gone through this account yet" />
      </section>
    </div>
  )
}

function Stat({
  label,
  value,
  hint,
  tone = 'text-i-1f1f1e',
}: {
  label: string
  value: string
  hint?: string
  tone?: string
}) {
  return (
    <div>
      <dt className="text-xs text-i-8a8a87">{label}</dt>
      <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${tone}`}>{value}</dd>
      {hint && <p className="text-xs text-i-c9c9c6">{hint}</p>}
    </div>
  )
}
