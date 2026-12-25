import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PASSWORD_PATH, homePathFor } from '@/features/auth/hooks'
import { useAuthStore } from '@/stores/auth.store'
import type { UserRole } from '@/types/enums'

/**
 * Bảo vệ route theo vai trò.
 * - Chưa đăng nhập → /login?redirect=<trang hiện tại>
 * - Đang dùng mật khẩu tạm → trang đổi mật khẩu
 * - Sai vai trò → về trang chủ của vai trò đó
 * Backend vẫn kiểm tra quyền lần nữa (RolesGuard); đây chỉ là lớp UX.
 */
export function RequireRole({ roles }: { roles: UserRole[] }) {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }
  if (user.mustChangePassword && location.pathname !== PASSWORD_PATH) {
    return <Navigate to={PASSWORD_PATH} replace />
  }
  if (!roles.includes(user.role)) {
    return <Navigate to={homePathFor(user.role)} replace />
  }
  return <Outlet />
}
