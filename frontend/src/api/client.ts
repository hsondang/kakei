import axios from 'axios'

export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

// Inject JWT on every request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('kakei_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Auto-logout on 401
apiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('kakei_token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)
