import { api } from '@/lib/api-client'
import type { User } from '@/types/api'
import type { LoginInput, RegisterInput } from './schemas'

export interface LoginResponse {
  user: User
  accessToken: string
  refreshToken: string
}

export const authApi = {
  login: (body: LoginInput) => api.post<LoginResponse>('/auth/login', body).then((r) => r.data),
  register: (body: Omit<RegisterInput, 'confirmPassword'>) =>
    api.post<User>('/auth/register', body).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),
}
