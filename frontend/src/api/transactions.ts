import type { Transaction, TransactionCreate, TransactionUpdate } from '../types'
import { apiClient } from './client'

export async function listTransactions(params?: {
  account_number?: string
  start_date?: string
  end_date?: string
  category?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<Transaction[]> {
  const { data } = await apiClient.get<Transaction[]>('/transactions', { params })
  return data
}

export async function createTransaction(payload: TransactionCreate): Promise<Transaction> {
  const { data } = await apiClient.post<Transaction>('/transactions', payload)
  return data
}

export async function getTransaction(id: string): Promise<Transaction> {
  const { data } = await apiClient.get<Transaction>(`/transactions/${id}`)
  return data
}

export async function updateTransaction(id: string, payload: TransactionUpdate): Promise<Transaction> {
  const { data } = await apiClient.put<Transaction>(`/transactions/${id}`, payload)
  return data
}

export async function deleteTransaction(id: string): Promise<void> {
  await apiClient.delete(`/transactions/${id}`)
}

export function exportTransactionsUrl(params?: { start_date?: string; end_date?: string }): string {
  const query = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : ''
  return `/api/transactions/export${query}`
}
