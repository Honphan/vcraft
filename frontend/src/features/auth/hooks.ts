import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth.store'
import { UserRole } from '@/types/enums'
import { authApi } from './api'

/** Trang mặc định sau khi đăng nhập theo vai trò */
export function homePathFor(role: UserRole | undefined): string {
  switch (role) {
    case UserRole.ADMIN:
      return '/admin'
    case UserRole.ARTISAN:
      return '/artisan'
    case UserRole.BUYER:
      return '/buyer'
    default:
      return '/'
  }
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession)
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => setSession(data),
  })
}

export function useRegister() {
  return useMutation({ mutationFn: authApi.register })
}

export function useLogout() {
  const qc = useQueryClient()
  return () => {
    useAuthStore.getState().clear()
    void authApi.logout().catch(() => toast.error('Không thể thu hồi phiên trên máy chủ.'))
    qc.clear()
  }
}
