import { apiClient } from './client'

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export async function login(password: string): Promise<TokenResponse> {
  const { data } = await apiClient.post<TokenResponse>('/auth/login', { password })
  return data
}
