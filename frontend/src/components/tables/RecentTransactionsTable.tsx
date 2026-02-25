import { format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import type { RecentTransaction } from '../../types'

interface Props {
  transactions: RecentTransaction[]
}

export default function RecentTransactionsTable({ transactions }: Props) {
  if (transactions.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-gray-400">
        No transactions yet.{' '}
        <Link to="/transactions" className="text-blue-600 hover:underline">
          Add one
        </Link>
      </p>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs font-medium uppercase tracking-wide text-gray-500">
            <th className="pb-2 pr-4">Date</th>
            <th className="pb-2 pr-4">Account</th>
            <th className="pb-2 pr-4">Description</th>
            <th className="pb-2 pr-4">Category</th>
            <th className="pb-2 pr-4 text-right">Amount</th>
            <th className="pb-2">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {transactions.map((t) => {
            const amount = parseFloat(t.amount)
            const isCredit = amount >= 0
            return (
              <tr key={t.transaction_id} className="hover:bg-gray-50">
                <td className="py-2 pr-4 text-gray-500 whitespace-nowrap">
                  {format(parseISO(t.timestamp), 'MMM d, yyyy')}
                </td>
                <td className="py-2 pr-4 font-mono text-xs text-gray-500">{t.account_number}</td>
                <td className="py-2 pr-4 max-w-[180px] truncate text-gray-700">{t.description}</td>
                <td className="py-2 pr-4">
                  {t.category ? (
                    <span className="inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 capitalize">
                      {t.category}
                    </span>
                  ) : (
                    <span className="text-gray-300">—</span>
                  )}
                </td>
                <td
                  className={`py-2 pr-4 text-right font-medium tabular-nums ${
                    isCredit ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {isCredit ? '+' : ''}
                  {amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  {' '}
                  <span className="text-xs font-normal text-gray-400">{t.currency}</span>
                </td>
                <td className="py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.status === 'completed'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-yellow-100 text-yellow-700'
                    }`}
                  >
                    {t.status}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="mt-4 text-right">
        <Link to="/transactions" className="text-sm text-blue-600 hover:underline">
          View all transactions →
        </Link>
      </div>
    </div>
  )
}
