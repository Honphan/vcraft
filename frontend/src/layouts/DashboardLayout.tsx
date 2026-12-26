import type { LucideIcon } from 'lucide-react'
import { KeyRound, LogOut } from 'lucide-react'
import type { ComponentType } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { PASSWORD_PATH, useLogout } from '@/features/auth/hooks'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import { LABELS } from '@/types/enums'
import { Logo } from './PublicLayout'

export interface DashboardNavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  /** Số việc đang chờ, hiện cạnh tên mục */
  badge?: ComponentType
}

/** Khung chung cho khu vực nghệ nhân / khách hàng / ban quản lý — khác nhau ở menu. */
export function DashboardLayout({ nav }: { nav: DashboardNavItem[] }) {
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const navigate = useNavigate()

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="border-b bg-sidebar md:w-60 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex h-16 items-center px-4">
          <Logo />
        </div>
        <nav aria-label="Điều hướng bảng điều khiển" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-0">
          {nav.map(({ to, label, icon: Icon, end, badge: Badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap hover:bg-sidebar-accent',
                  isActive && 'bg-sidebar-accent font-medium text-sidebar-primary',
                )
              }
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
              {Badge && <Badge />}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-end gap-3 border-b px-4">
          <div className="text-right text-sm leading-tight">
            <div className="font-medium">{user?.fullName}</div>
            <div className="text-muted-foreground">{user && LABELS[user.role]}</div>
          </div>
          <Button asChild variant="ghost" size="icon">
            <Link to={PASSWORD_PATH} aria-label="Đổi mật khẩu" title="Đổi mật khẩu">
              <KeyRound />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Đăng xuất"
            aria-label="Đăng xuất"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            <LogOut />
          </Button>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
