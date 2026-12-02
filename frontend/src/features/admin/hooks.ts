import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UserStatus } from '@/types/enums'
import { adminUsersApi, type UserListParams } from './api'

export const userKeys = {
  all: ['admin-users'] as const,
  list: (params: object) => ['admin-users', params] as const,
}

export const useAdminUsers = (params: UserListParams = {}) =>
  useQuery({ queryKey: userKeys.list(params), queryFn: () => adminUsersApi.list(params) })

export function useUpdateUserStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: UserStatus }) => adminUsersApi.updateStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: userKeys.all }),
  })
}
