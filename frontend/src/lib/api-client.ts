import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiError } from '@/types/api'

export const API_URL = import.meta.env.VITE_API_URL ?? '/api'

/** Axios dùng chung. Mọi file features/<x>/api.ts đều import từ đây. */
export const api = axios.create({ baseURL: API_URL })

// Gắn access token vào mọi request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Khi gặp 401: gọi /auth/refresh một lần (dùng chung cho các request song song) rồi thử lại
let refreshing: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setTokens, clear } = useAuthStore.getState()
  if (!refreshToken) return null
  try {
    const { data } = await axios.post<{ accessToken: string; refreshToken: string }>(
      `${API_URL}/auth/refresh`,
      { refreshToken },
    )
    setTokens(data)
    return data.accessToken
  } catch {
    clear()
    return null
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const isAuthCall = original?.url?.startsWith('/auth/')
    if (error.response?.status !== 401 || !original || original._retry || isAuthCall) {
      return Promise.reject(error)
    }
    original._retry = true
    refreshing ??= refreshAccessToken().finally(() => {
      refreshing = null
    })
    const token = await refreshing
    if (!token) return Promise.reject(error)
    original.headers.Authorization = `Bearer ${token}`
    return api(original)
  },
)

/** Lấy thông báo lỗi dễ đọc từ lỗi axios để hiển thị toast/form. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiError>(error)) {
    const msg = error.response?.data?.message
    if (Array.isArray(msg)) return msg.join(', ')
    if (msg) return msg
    if (!error.response) return 'Không kết nối được máy chủ'
  }
  return error instanceof Error ? error.message : 'Đã có lỗi xảy ra'
}
