import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getFinanceOverview } from '@/lib/actions/finance'
import { AccountCards } from '@/components/modules/finance/account-cards'
import { BalanceReveal } from '@/components/modules/finance/balance-reveal'
import { TransactionTable } from '@/components/modules/finance/transaction-table'
import { inr } from '@/lib/format'

const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })

export default async function FinanceOverviewPage() {
  const { accounts, total, month, recent, topExpenses } = await getFinanceOverview()
  const thisMonth = MONTH.format(new Date())

  return (
    <div className="space-y-5">
      <BalanceReveal>
        <div className="space-y-3">
          <AccountCards accounts={accounts} total={total} />

          <div className="grid gap-3 sm:grid-cols-3">
            <Tile label={`Money in · ${thisMonth}`} value={inr(month.income)} tone="text-i-3e7a2e" />
            <Tile label={`Money out · ${thisMonth}`} value={inr(month.expense)} tone="text-i-c2413a" />
            <Tile
              label={month.net >= 0 ? 'Net profit this month' : 'Net loss this month'}
              value={inr(Math.abs(month.net))}
              tone={month.net >= 0 ? 'text-i-1f1f1e' : 'text-i-c2413a'}
            />
          </div>
        </div>
      </BalanceReveal>

      {(month.ownerIn > 0 || month.ownerOut > 0) && (
        <p className="rounded-lg bg-s-f7f7f6 px-3.5 py-2.5 text-xs text-i-6e6e6b">
          Also this month: owner capital in {inr(month.ownerIn)}, owner drawings {inr(month.ownerOut)}.
          Neither counts towards profit.
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-i-1f1f1e">Recent transactions</h2>
            <Link
              href="/dashboard/finance/statements"
              className="flex items-center gap-1 text-xs font-medium text-i-3e7a2e hover:underline"
            >
              Full statement
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <TransactionTable rows={recent} emptyMessage="No transactions recorded yet" />
        </section>

        <section>
          <h2 className="mb-3 text-sm font-medium text-i-1f1f1e">Top expenses · {thisMonth}</h2>
          <div className="rounded-2xl border border-l-ececea bg-s-ffffff">
            {topExpenses.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-i-8a8a87">
                Nothing spent yet this month.
              </p>
            ) : (
              <ul className="divide-y divide-l-f1f1ef">
                {topExpenses.map((row) => (
                  <li key={row.name} className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm text-i-1f1f1e">{row.name}</span>
                    <span className="text-sm tabular-nums text-i-6e6e6b">{inr(row.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-2xl border border-l-ececea bg-s-ffffff p-4">
      <p className={`text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
      <p className="mt-0.5 text-xs text-i-8a8a87">{label}</p>
    </div>
  )
}
