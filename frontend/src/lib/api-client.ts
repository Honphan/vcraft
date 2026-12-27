import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { sessionMarker, type Session, useAuthStore } from '@/stores/auth.store'
import type { ApiError } from '@/types/api'

export const API_URL = import.meta.env.VITE_API_URL ?? '/api'

/** Axios dùng chung. Mọi file features/<x>/api.ts đều import từ đây. */
export const api = axios.create({ baseURL: API_URL, withCredentials: true })

type SessionRequest = InternalAxiosRequestConfig & { _retry?: boolean; _userId?: string }

// Gắn access token vào mọi request
api.interceptors.request.use((config: SessionRequest) => {
  config._userId = useAuthStore.getState().user?.id
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Khi gặp 401: gọi /auth/refresh một lần (dùng chung cho các request song song) rồi thử lại
let refreshing: Promise<string | null> | null = null

// Tuần tự hóa các thao tác đổi cookie giữa những tab cùng origin khi trình duyệt hỗ trợ.
export function withSessionLock<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('vcraft-session', work) : work()
}

async function refreshAccessToken(): Promise<string | null> {
  if (!localStorage.getItem(sessionMarker)) return null
  const previous = useAuthStore.getState()
  try {
    const { data } = await axios.post<Session>(
      `${API_URL}/auth/refresh`,
      {},
      { withCredentials: true, headers: { 'X-Vcraft-Session': '1' }, timeout: 10000 },
    )
    // Không phát lại thao tác của tài khoản cũ khi tab khác vừa đổi tài khoản.
    if (useAuthStore.getState() !== previous || !localStorage.getItem(sessionMarker)) return null
    if (previous.user && previous.user.id !== data.user.id) {
      previous.clear()
      return null
    }
    previous.setSession(data)
    return data.accessToken
  } catch (err) {
    if (
      useAuthStore.getState() === previous &&
      axios.isAxiosError(err) &&
      [401, 403].includes(err.response?.status ?? 0)
    )
      previous.clear()
    return null
  }
}

export function restoreSession() {
  // Xóa dữ liệu token của phiên bản cũ.
  localStorage.removeItem('vcraft-auth')
  refreshing ??= withSessionLock(refreshAccessToken).finally(() => {
    refreshing = null
  })
  return refreshing
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as SessionRequest | undefined
    const isAuthCall = /^\/auth\/(login|register|logout|me|forgot-password|reset-password)$/.test(
      original?.url ?? '',
    )
    if (error.response?.status !== 401 || !original || original._retry || isAuthCall) {
      return Promise.reject(error)
    }
    // Không tự gửi lại request nếu người dùng đã đăng xuất hoặc đổi phiên.
    const { accessToken: current, user } = useAuthStore.getState()
    if (!current || original._userId !== user?.id) return Promise.reject(error)
    original._retry = true
    // 401 về muộn: request song song khác đã làm mới token thì dùng luôn token đó
    const isStale = original.headers.Authorization !== `Bearer ${current}`
    const token = isStale ? current : await restoreSession()
    if (!token) return Promise.reject(error)
    original.headers.Authorization = `Bearer ${token}`
    return api(original)
  },
)

// Tài khoản được cấp mật khẩu tạm: RequireRole sẽ đưa tới trang đổi mật khẩu
api.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isAxiosError<ApiError>(error) && error.response?.data?.code === 'PASSWORD_CHANGE_REQUIRED') {
    const { user, setUser } = useAuthStore.getState()
    if (user && !user.mustChangePassword) setUser({ ...user, mustChangePassword: true })
  }
  return Promise.reject(error)
})

export const isNotFound = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 404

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
