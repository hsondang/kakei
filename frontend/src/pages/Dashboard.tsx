import { useEffect, useState } from 'react'
import {
  getBalanceHistory,
  getIncomeExpense,
  getRecentTransactions,
  getSummary,
} from '../api/dashboard'
import BalanceLineChart from '../components/charts/BalanceLineChart'
import IncomeExpenseBarChart from '../components/charts/IncomeExpenseBarChart'
import RecentTransactionsTable from '../components/tables/RecentTransactionsTable'
import LoadingSpinner from '../components/common/LoadingSpinner'
import type {
  BalanceHistoryResponse,
  DashboardSummary,
  IncomeExpenseResponse,
  RecentTransaction,
} from '../types'

function SummaryCard({
  label,
  value,
  sub,
  color,
}: {
  label: string
  value: string
  sub?: string
  color?: string
}) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-sm border border-gray-100">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${color ?? 'text-gray-800'}`}>
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-gray-400">{sub}</p>}
    </div>
  )
}

function formatMoney(val: string | number): string {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [balanceHistory, setBalanceHistory] = useState<BalanceHistoryResponse | null>(null)
  const [incomeExpense, setIncomeExpense] = useState<IncomeExpenseResponse | null>(null)
  const [recent, setRecent] = useState<RecentTransaction[]>([])
  const [year, setYear] = useState(new Date().getFullYear())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      setLoading(true)
      try {
        const [s, bh, ie, r] = await Promise.all([
          getSummary(),
          getBalanceHistory(),
          getIncomeExpense(year),
          getRecentTransactions(10),
        ])
        setSummary(s)
        setBalanceHistory(bh)
        setIncomeExpense(ie)
        setRecent(r)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [year])

  if (loading) {
    return <LoadingSpinner size="lg" className="mt-20" />
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryCard
          label="Total Balance"
          value={`$${formatMoney(summary?.total_balance ?? 0)}`}
          sub={`${summary?.accounts.length ?? 0} accounts`}
        />
        <SummaryCard
          label="Income YTD"
          value={`$${formatMoney(summary?.ytd_income ?? 0)}`}
          color="text-green-600"
        />
        <SummaryCard
          label="Expenses YTD"
          value={`$${formatMoney(Math.abs(parseFloat(String(summary?.ytd_expense ?? 0))))}`}
          color="text-red-600"
        />
        <SummaryCard
          label="Net YTD"
          value={`$${formatMoney(summary?.ytd_net ?? 0)}`}
          color={parseFloat(String(summary?.ytd_net ?? 0)) >= 0 ? 'text-green-600' : 'text-red-600'}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Balance history */}
        <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100">
          <h2 className="mb-4 text-base font-semibold text-gray-700">Balance History</h2>
          <BalanceLineChart series={balanceHistory?.series ?? []} />
        </div>

        {/* Income vs Expense */}
        <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-700">Income vs Expenses</h2>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-600"
            >
              {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <IncomeExpenseBarChart monthly={incomeExpense?.monthly ?? []} />
        </div>
      </div>

      {/* Recent transactions */}
      <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100">
        <h2 className="mb-4 text-base font-semibold text-gray-700">Recent Transactions</h2>
        <RecentTransactionsTable transactions={recent} />
      </div>
    </div>
  )
}
