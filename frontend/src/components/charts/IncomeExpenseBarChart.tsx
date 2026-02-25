import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { MonthlyData } from '../../types'

interface Props {
  monthly: MonthlyData[]
}

export default function IncomeExpenseBarChart({ monthly }: Props) {
  const data = monthly.map((m) => ({
    name: m.month_name,
    Income: parseFloat(m.income),
    Expense: parseFloat(m.expense),
  }))

  const formatK = (v: number) =>
    v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v.toFixed(0)}`

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={formatK} width={60} />
        <Tooltip
          formatter={(value: number, name: string) => [`$${value.toLocaleString()}`, name]}
        />
        <Legend />
        <Bar dataKey="Income" fill="#22c55e" radius={[3, 3, 0, 0]} />
        <Bar dataKey="Expense" fill="#ef4444" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
