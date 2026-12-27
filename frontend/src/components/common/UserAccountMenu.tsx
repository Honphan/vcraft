import * as React from 'react'
import {
  Building2,
  ClipboardList,
  FilePlus2,
  Image,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Newspaper,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Undo2,
  Users,
} from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PASSWORD_PATH, useLogout } from '@/features/auth/hooks'
import type { User } from '@/types/api'
import { LABELS, UserRole } from '@/types/enums'

interface AccountLinkItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

function getUserInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'ĐH'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getMenuItems(role: UserRole): AccountLinkItem[] {
  switch (role) {
    case UserRole.BUYER:
      return [
        { to: '/buyer/orders', label: 'Đơn hàng của tôi', icon: ShoppingBag },
        { to: '/buyer', label: 'Yêu cầu báo giá sỉ (RFQ)', icon: ClipboardList },
        { to: '/buyer/rfqs/new', label: 'Tạo yêu cầu báo giá mới', icon: FilePlus2 },
      ]
    case UserRole.ARTISAN:
      return [
        { to: '/artisan', label: 'Tổng quan xưởng', icon: LayoutDashboard },
        { to: '/artisan/profile', label: 'Hồ sơ xưởng', icon: Building2 },
        { to: '/artisan/artworks', label: 'Tác phẩm của xưởng', icon: Image },
        { to: '/artisan/batches', label: 'Lô sản xuất & QR', icon: QrCode },
        { to: '/artisan/orders', label: 'Đơn bán lẻ', icon: ShoppingBag },
        { to: '/artisan/refunds', label: 'Hoàn tiền', icon: Undo2 },
        { to: '/artisan/invitations', label: 'Yêu cầu báo giá sỉ', icon: ClipboardList },
      ]
    case UserRole.ADMIN:
      return [
        { to: '/admin', label: 'Duyệt hồ sơ xưởng', icon: ShieldCheck },
        { to: '/admin/rfqs', label: 'Điều phối đơn sỉ', icon: ClipboardList },
        { to: '/admin/orders', label: 'Đơn bán lẻ', icon: ShoppingBag },
        { to: '/admin/refunds', label: 'Hoàn tiền', icon: Undo2 },
        { to: '/admin/users', label: 'Quản lý tài khoản', icon: Users },
        { to: '/admin/news', label: 'Tin tức cộng đồng', icon: Newspaper },
      ]
  }
}

/** Menu tài khoản xổ xuống trên Header công khai cho người dùng đã đăng nhập. */
export function UserAccountMenu({ user }: { user: User }) {
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogout()
  const routeKey = `${location.pathname}${location.search}`
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [openAt, setOpenAt] = React.useState<string | null>(null)
  const open = openAt === routeKey

  React.useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenAt(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenAt(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const menuItems = [
    ...getMenuItems(user.role),
    { to: PASSWORD_PATH, label: 'Đổi mật khẩu', icon: KeyRound },
  ]

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpenAt((prev) => (prev === routeKey ? null : routeKey))}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Mở menu tài khoản ${user.fullName}`}
        title={user.fullName}
        className="relative flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary cursor-pointer"
      >
        <span className="flex size-full items-center justify-center rounded-full bg-primary font-serif text-xs font-bold text-primary-foreground">
          {getUserInitials(user.fullName)}
        </span>
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-background bg-cham"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Lối tắt tài khoản"
          className="absolute top-full right-0 z-[1050] mt-2 w-64 overflow-hidden rounded-xl border border-frame-border bg-card text-card-foreground shadow-[var(--primitive-shadow-panel)]"
        >
          <div className="border-b border-border/80 bg-muted/40 px-4 py-3">
            <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <span className="mt-1.5 inline-block rounded-full border border-primary/25 bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {LABELS[user.role] ?? user.role}
            </span>
          </div>

          <div className="p-1.5">
            {menuItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                role="menuitem"
                onClick={() => setOpenAt(null)}
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted hover:text-primary"
              >
                <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </Link>
            ))}
          </div>

          <div className="border-t border-border/80 p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenAt(null)
                logout()
                toast.success('Đã đăng xuất')
                navigate('/')
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 cursor-pointer"
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
