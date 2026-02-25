import type { AccountInfo, AccountSnapshot, AccountSnapshotCreate } from '../types'
import { apiClient } from './client'

export async function listAccounts(): Promise<AccountInfo[]> {
  const { data } = await apiClient.get<AccountInfo[]>('/accounts')
  return data
}

export async function listSnapshots(params?: {
  account_name?: string
  account_type?: string
  start_date?: string
  end_date?: string
  limit?: number
  offset?: number
}): Promise<AccountSnapshot[]> {
  const { data } = await apiClient.get<AccountSnapshot[]>('/accounts/snapshots', { params })
  return data
}

export async function createSnapshot(payload: AccountSnapshotCreate): Promise<AccountSnapshot> {
  const { data } = await apiClient.post<AccountSnapshot>('/accounts/snapshots', payload)
  return data
}

export async function updateSnapshot(
  id: string,
  payload: Partial<AccountSnapshotCreate>,
): Promise<AccountSnapshot> {
  const { data } = await apiClient.put<AccountSnapshot>(`/accounts/snapshots/${id}`, payload)
  return data
}

export async function deleteSnapshot(id: string): Promise<void> {
  await apiClient.delete(`/accounts/snapshots/${id}`)
}
