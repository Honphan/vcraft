import { api, withSessionLock } from '@/lib/api-client'
import type { User } from '@/types/api'
import type { ChangePasswordInput, LoginInput, RegisterInput } from './schemas'

export interface LoginResponse {
  user: User
  accessToken: string
}

export const authApi = {
  login: (body: LoginInput) => withSessionLock(() => api.post<LoginResponse>('/auth/login', body).then((r) => r.data)),
  register: (body: Omit<RegisterInput, 'confirmPassword'>) =>
    api.post<User>('/auth/register', body).then((r) => r.data),
  changePassword: (body: Omit<ChangePasswordInput, 'confirmPassword'>) =>
    api.post<LoginResponse>('/auth/change-password', body).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
  logout: () => withSessionLock(() => api.post('/auth/logout', {}, { headers: { 'X-Vcraft-Session': '1' } })),
}
