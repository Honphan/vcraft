import { Link, NavLink, Outlet } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { homePathFor } from '@/features/auth/hooks'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'

const NAV = [
  { to: '/artworks', label: 'Triển lãm' },
  { to: '/workshops', label: 'Xưởng tranh' },
  { to: '/map', label: 'Bản đồ làng' },
  { to: '/news', label: 'Tin làng' },
]

export function Logo() {
  return (
    <Link to="/" className="flex items-baseline gap-2">
      <span className="font-heading text-2xl font-bold text-primary">vCraft</span>
      <span className="hidden text-xs uppercase tracking-widest text-muted-foreground sm:inline">
        Tranh Đông Hồ
      </span>
    </Link>
  )
}

export function PublicLayout() {
  const user = useAuthStore((s) => s.user)

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-[1000] border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Logo />
          <nav className="flex items-center gap-1 overflow-x-auto text-sm">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 whitespace-nowrap hover:bg-muted',
                    isActive && 'font-medium text-primary',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          {user ? (
            <Button asChild variant="outline" size="sm">
              <Link to={homePathFor(user.role)}>{user.fullName}</Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to="/login">Đăng nhập</Link>
            </Button>
          )}
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-muted-foreground">
          <p className="font-heading text-base text-foreground">Tinh hoa làng nghề, muôn phương lan toả</p>
          <p className="mt-1">Làng tranh dân gian Đông Hồ · Song Hồ, Thuận Thành, Bắc Ninh</p>
        </div>
      </footer>
    </div>
  )
}
