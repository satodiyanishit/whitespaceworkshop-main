import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getAccountsOverview } from '@/lib/actions/finance'
import { AccountCards } from '@/components/modules/finance/account-cards'
import { formatDate, inr } from '@/lib/format'

export default async function FinanceAccountsPage() {
  const { accounts, total } = await getAccountsOverview()

  return (
    <div className="space-y-5">
      <AccountCards accounts={accounts} total={total} />

      <div className="relative overflow-x-auto rounded-2xl border border-l-ececea bg-s-ffffff">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-l-f1f1ef text-left text-xs text-i-8a8a87">
              <th className="px-4 py-3 font-medium">Account</th>
              <th className="px-4 py-3 text-right font-medium">Opening</th>
              <th className="px-4 py-3 text-right font-medium">Money in</th>
              <th className="px-4 py-3 text-right font-medium">Money out</th>
              <th className="px-4 py-3 text-right font-medium">Balance</th>
              <th className="w-28 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-l-f1f1ef">
            {accounts.map((account) => (
              <tr key={account.id} className="transition hover:bg-s-f7f7f6">
                <td className="px-4 py-3">
                  <Link
                    href={`/dashboard/finance/accounts/${account.id}`}
                    className="font-medium text-i-1f1f1e transition hover:text-i-3e7a2e"
                  >
                    {account.name}
                  </Link>
                  <p className="text-xs text-i-8a8a87">
                    Opened {formatDate(account.openingDate)} · {account.transactionCount} entries
                  </p>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-i-6e6e6b">
                  {inr(account.openingBalance)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-i-3e7a2e">
                  {inr(account.moneyIn)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-i-c2413a">
                  {inr(account.moneyOut)}
                </td>
                <td className="px-4 py-3 text-right font-medium tabular-nums text-i-1f1f1e">
                  {inr(account.balance)}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`/dashboard/finance/accounts/${account.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-i-8a8a87 transition hover:text-i-3e7a2e"
                  >
                    Open
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-l-ececea bg-s-f7f7f6">
              <td className="px-4 py-3 text-sm font-medium text-i-1f1f1e" colSpan={4}>
                Total balance
              </td>
              <td className="px-4 py-3 text-right text-base font-semibold tabular-nums text-i-1f1f1e">
                {inr(total)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-xs text-i-8a8a87">
        Balances are worked out from the ledger every time this page loads — they can&apos;t be typed
        in or edited directly.
      </p>
    </div>
  )
}
