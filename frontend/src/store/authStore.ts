import { create } from 'zustand'

interface AuthState {
  token: string | null
  setToken: (token: string) => void
  clearToken: () => void
  isAuthenticated: () => boolean
}

const TOKEN_KEY = 'kakei_token'

export const useAuthStore = create<AuthState>()((set, get) => ({
  token: localStorage.getItem(TOKEN_KEY),

  setToken: (token: string) => {
    localStorage.setItem(TOKEN_KEY, token)
    set({ token })
  },

  clearToken: () => {
    localStorage.removeItem(TOKEN_KEY)
    set({ token: null })
  },

  isAuthenticated: () => Boolean(get().token),
}))
