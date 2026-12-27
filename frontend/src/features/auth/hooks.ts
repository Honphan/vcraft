import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth.store'
import { UserRole } from '@/types/enums'
import { authApi } from './api'

export const PASSWORD_PATH = '/account/password'

/** Trang bảng điều khiển theo vai trò (dùng cho RequireRole & lối tắt tài khoản) */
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

/**
 * Trang đích mặc định ngay sau khi đăng nhập (khi không có ?redirect=...).
 * Khách hàng (BUYER) quay về trang trưng bày `/` thay vì bị đẩy thẳng vào trang báo giá sỉ.
 */
export function postLoginPathFor(role: UserRole | undefined): string {
  switch (role) {
    case UserRole.ADMIN:
      return '/admin'
    case UserRole.ARTISAN:
      return '/artisan'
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

export function useForgotPassword() {
  return useMutation({ mutationFn: (body: Parameters<typeof authApi.forgotPassword>[0]) => authApi.forgotPassword(body) })
}

export function useResetPassword() {
  return useMutation({ mutationFn: (body: Parameters<typeof authApi.resetPassword>[0]) => authApi.resetPassword(body) })
}

export function useChangePassword() {
  const setSession = useAuthStore((s) => s.setSession)
  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: (data) => setSession(data),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return () => {
    useAuthStore.getState().clear()
    void authApi.logout().catch(() => toast.error('Không thể thu hồi phiên trên máy chủ.'))
    qc.clear()
  }
}
