import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { BalanceSeries } from '../../types'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

interface Props {
  series: BalanceSeries[]
}

export default function BalanceLineChart({ series }: Props) {
  if (series.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-gray-400">
        No account snapshot data yet
      </div>
    )
  }

  // Merge all series into a single data array keyed by date
  const allDates = [...new Set(series.flatMap((s) => s.data.map((d) => d.date)))].sort()
  const merged = allDates.map((date) => {
    const row: Record<string, string | number> = { date }
    series.forEach((s) => {
      const point = s.data.find((d) => d.date === date)
      if (point) row[s.account_name] = parseFloat(point.balance)
    })
    return row
  })

  const formatCurrency = (value: number) =>
    value.toLocaleString(undefined, { style: 'decimal', maximumFractionDigits: 0 })

  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={merged} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11 }}
          tickFormatter={(d: string) => {
            const parts = d.split('-')
            return `${parts[1]}/${parts[2]}`
          }}
        />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={formatCurrency} width={70} />
        <Tooltip formatter={(v: number) => [`$${formatCurrency(v)}`, '']} />
        <Legend />
        {series.map((s, i) => (
          <Line
            key={s.account_name}
            type="monotone"
            dataKey={s.account_name}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
