import type {
  BalanceHistoryResponse,
  DashboardSummary,
  IncomeExpenseResponse,
  RecentTransaction,
} from '../types'
import { apiClient } from './client'

export async function getSummary(): Promise<DashboardSummary> {
  const { data } = await apiClient.get<DashboardSummary>('/dashboard/summary')
  return data
}

export async function getBalanceHistory(accountName?: string): Promise<BalanceHistoryResponse> {
  const { data } = await apiClient.get<BalanceHistoryResponse>('/dashboard/balance-history', {
    params: accountName ? { account_name: accountName } : undefined,
  })
  return data
}

export async function getIncomeExpense(year?: number): Promise<IncomeExpenseResponse> {
  const { data } = await apiClient.get<IncomeExpenseResponse>('/dashboard/income-expense', {
    params: year ? { year } : undefined,
  })
  return data
}

export async function getRecentTransactions(limit = 10): Promise<RecentTransaction[]> {
  const { data } = await apiClient.get<RecentTransaction[]>('/dashboard/recent-transactions', {
    params: { limit },
  })
  return data
}
