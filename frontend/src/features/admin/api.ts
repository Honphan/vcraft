import { api } from '@/lib/api-client'
import type { Paginated, PaginationParams, User } from '@/types/api'
import type { UserRole, UserStatus } from '@/types/enums'

export type UserListParams = PaginationParams & { role?: UserRole; status?: UserStatus }

export const adminUsersApi = {
  list: (params: UserListParams) => api.get<Paginated<User>>('/admin/users', { params }).then((r) => r.data),
  create: (body: { email: string; fullName: string; role: UserRole; temporaryPassword: string }) =>
    api.post<User>('/admin/users', body).then((r) => r.data),
  updateStatus: (id: string, status: UserStatus) =>
    api.patch<User>(`/admin/users/${id}/status`, { status }).then((r) => r.data),
}
