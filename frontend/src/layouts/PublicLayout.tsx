import * as React from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { LogOut, Menu, QrCode, Search, ShoppingBag, User, X } from 'lucide-react'
import { BrandLogo } from '@/components/common/BrandLogo'
import { HeaderSearch } from '@/components/common/HeaderSearch'
import { UserAccountMenu } from '@/components/common/UserAccountMenu'
import { Button } from '@/components/ui/button'
import { useLogout } from '@/features/auth/hooks'
import { useModalDialog } from '@/hooks/useModalDialog'
import { useAuthStore } from '@/stores/auth.store'
import { useCartStore } from '@/stores/cart.store'
import { UserRole } from '@/types/enums'

const CartDrawer = React.lazy(() =>
  import('@/components/common/CartDrawer').then((m) => ({ default: m.CartDrawer })),
)

function buildPrimaryNav(role: UserRole | undefined) {
  const items = [
    { to: '/', label: 'Trang chủ', end: true },
    { to: '/artworks', label: 'Bộ sưu tập', end: false },
    { to: '/map', label: 'Bản đồ xưởng', end: false },
    { to: '/news', label: 'Tin tức', end: false },
  ]
  if (role === UserRole.ARTISAN) {
    items.push({ to: '/artisan/invitations', label: 'Báo giá sỉ', end: false })
  } else if (role !== UserRole.ADMIN) {
    // Khách chưa đăng nhập hoặc Buyer -> vào khu vực báo giá sỉ của Buyer
    items.push({ to: '/buyer', label: 'Báo giá sỉ', end: false })
  }
  return items
}

function getMobilePrimaryAction(role: UserRole | undefined) {
  if (role === UserRole.ADMIN) {
    return { to: '/admin', label: 'Trang quản trị làng nghề' }
  }
  if (role === UserRole.ARTISAN) {
    return { to: '/artisan', label: 'Quản lý xưởng & báo giá' }
  }
  return { to: '/buyer/rfqs/new', label: 'Gửi yêu cầu đặt in sỉ (RFQ)' }
}

export function Logo() {
  return (
    <Link to="/" aria-label="Làng Tranh Đông Hồ — Trang chủ" className="shrink-0 focus-visible:outline-offset-4">
      <BrandLogo tone="color" size="sm" className="xl:hidden" />
      <BrandLogo tone="color" size="md" className="hidden xl:inline-flex" />
    </Link>
  )
}

export function PublicLayout() {
  const location = useLocation()
  const routeKey = `${location.pathname}${location.search}`
  const isHomePage = location.pathname === '/'
  const hideFooter = location.pathname === '/login' || location.pathname === '/register'
  const loginHref =
    !isHomePage && !hideFooter ? `/login?redirect=${encodeURIComponent(routeKey)}` : '/login'
  const drawerRef = React.useRef<HTMLDialogElement>(null)
  const user = useAuthStore((s) => s.user)
  const canCreateRfq = !user || user.role === UserRole.BUYER
  const logout = useLogout()
  const items = useCartStore((s) => s.items)
  const isCartOpen = useCartStore((s) => s.isOpen)
  const openCart = useCartStore((s) => s.openCart)

  const navItems = React.useMemo(() => buildPrimaryNav(user?.role), [user?.role])
  const mobilePrimaryAction = getMobilePrimaryAction(user?.role)
  const secondaryLinks = React.useMemo(
    () => [
      ...navItems,
      { to: '/workshops', label: 'Xưởng tranh', end: false },
      { to: '/trace/DH-2026-001', label: 'Truy xuất QR', end: false },
    ],
    [navItems],
  )

  const [openDrawerAt, setOpenDrawerAt] = React.useState<string | null>(null)
  const [openSearchAt, setOpenSearchAt] = React.useState<string | null>(null)
  const drawerOpen = openDrawerAt === routeKey
  const mobileSearchOpen = openSearchAt === routeKey

  useModalDialog(drawerRef, drawerOpen, true)

  const totalItems = React.useMemo(
    () => items.reduce((sum, entry) => sum + entry.quantity, 0),
    [items],
  )

  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [routeKey])

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>

      {/* Frosted warm giấy dó sticky header (balanced 2-zone layout, max-w-[1400px]) */}
      <header className="sticky top-0 z-[1000] border-b border-border/80 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-[74px] max-w-[1400px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-8 lg:gap-8 xl:px-10">
          {/* Left zone: Brand mark + archival divider + 4 primary navigation links */}
          <div className="flex min-w-0 shrink-0 items-center gap-4 lg:gap-6 xl:gap-8">
            <Logo />

            <span aria-hidden="true" className="hidden h-6 w-px bg-border lg:block" />

            <nav aria-label="Điều hướng chính" className="hidden items-center gap-4 lg:flex xl:gap-6">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative inline-flex min-h-10 items-center whitespace-nowrap text-sm font-medium transition-colors xl:text-[15px] ${
                      isActive
                        ? 'text-primary after:absolute after:inset-x-0 after:bottom-1 after:h-[1.5px] after:bg-primary'
                        : 'text-foreground/85 hover:text-primary'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {canCreateRfq && (
                <NavLink
                  to="/buyer/rfqs/new"
                  className={({ isActive }) =>
                    `relative inline-flex min-h-10 items-center whitespace-nowrap text-sm font-medium transition-colors xl:text-[15px] ${
                      isActive
                        ? 'text-primary after:absolute after:inset-x-0 after:bottom-1 after:h-[1.5px] after:bg-primary'
                        : 'text-foreground/85 hover:text-primary'
                    }`
                  }
                >
                  Đặt in sỉ
                </NavLink>
              )}
            </nav>
          </div>

          {/* Right zone: Flexible product search (home only) + hairline divider + Cart & Account pair */}
          <div className="flex flex-1 items-center justify-end gap-1.5 sm:gap-2.5 lg:gap-3">
            {isHomePage && (
              <>
                <div className="hidden md:block md:w-56 lg:flex-1 lg:max-w-[260px] xl:max-w-[340px]">
                  <HeaderSearch variant="desktop" />
                </div>

                <button
                  type="button"
                  onClick={() => setOpenSearchAt((prev) => (prev === routeKey ? null : routeKey))}
                  aria-label={mobileSearchOpen ? 'Đóng tìm kiếm sản phẩm' : 'Mở tìm kiếm sản phẩm'}
                  aria-expanded={mobileSearchOpen}
                  className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary md:hidden cursor-pointer"
                >
                  {mobileSearchOpen ? (
                    <X className="size-4" aria-hidden="true" />
                  ) : (
                    <Search className="size-4" aria-hidden="true" />
                  )}
                </button>

                <span aria-hidden="true" className="hidden h-5 w-px bg-border/80 lg:block" />
              </>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={openCart}
                aria-label={`Mở giỏ hàng (${totalItems} sản phẩm)`}
                title="Giỏ hàng"
                className="relative flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary cursor-pointer"
              >
                <ShoppingBag className="size-4" aria-hidden="true" />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-bold leading-none text-primary-foreground shadow-sm tabular-nums">
                    {totalItems > 99 ? '99+' : totalItems}
                  </span>
                )}
              </button>

              {user ? (
                <UserAccountMenu user={user} />
              ) : (
                <Link
                  to={loginHref}
                  aria-label="Đăng nhập hoặc đăng ký tài khoản"
                  title="Đăng nhập / Đăng ký"
                  className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  <User className="size-4" aria-hidden="true" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => setOpenDrawerAt(routeKey)}
                aria-label="Mở trình đơn điều hướng"
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-primary hover:text-primary lg:hidden cursor-pointer"
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Expandable mobile product search bar (home only) */}
        {isHomePage && mobileSearchOpen && (
          <div className="border-t border-border/70 bg-background px-4 py-3 md:hidden">
            <HeaderSearch variant="mobile" onSelect={() => setOpenSearchAt(null)} />
          </div>
        )}
      </header>

      {/* Mobile navigation drawer using native modal <dialog> */}
      <dialog
        ref={drawerRef}
        aria-label="Trình đơn di động"
        onClose={() => setOpenDrawerAt(null)}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-dvh w-[min(86vw,21rem)] border-l border-border bg-background p-0 text-foreground shadow-[var(--primitive-shadow-panel)] lg:hidden"
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <BrandLogo tone="color" size="sm" />
            <button
              type="button"
              onClick={() => setOpenDrawerAt(null)}
              aria-label="Đóng trình đơn"
              autoFocus
              className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary cursor-pointer"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Điều hướng di động" className="flex-1 overflow-y-auto px-4 py-5">
            <ul className="space-y-1.5">
              {secondaryLinks.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-muted'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-2.5 border-t border-border p-5">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setOpenDrawerAt(null)
                  openCart()
                }}
              >
                <ShoppingBag className="size-3.5" aria-hidden="true" />
                Giỏ ({totalItems})
              </Button>
              {user ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    logout()
                    setOpenDrawerAt(null)
                  }}
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  Đăng xuất
                </Button>
              ) : (
                <Button asChild variant="outline" size="sm">
                  <Link to={loginHref} onClick={() => setOpenDrawerAt(null)}>
                    <User className="size-3.5" aria-hidden="true" />
                    Đăng nhập
                  </Link>
                </Button>
              )}
            </div>
<<<<<<< HEAD
            {canCreateRfq && (
              <Button asChild className="antique-btn antique-btn-primary h-10 w-full rounded-[3px]">
                <Link to="/buyer/rfqs/new" onClick={() => setOpenDrawerAt(null)}>
                  Gửi yêu cầu đặt in sỉ (RFQ)
                </Link>
              </Button>
            )}
=======
            <Button asChild className="antique-btn antique-btn-primary h-10 w-full rounded-[3px]">
              <Link to={mobilePrimaryAction.to} onClick={() => setOpenDrawerAt(null)}>
                {mobilePrimaryAction.label}
              </Link>
            </Button>
>>>>>>> origin/fix/buyer-nav-flow
          </div>
        </div>
      </dialog>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Poetic Dark Woodblock Ink Footer */}
      {!hideFooter && (
        <footer className="bg-foreground text-background pt-20 pb-10">
          <div className="mx-auto max-w-[1400px] px-5 sm:px-10">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-8">
                <p className="editorial-eyebrow text-hoe">Hoàng Cầm viết về Làng Hồ</p>
                <blockquote className="mt-5 font-serif text-3xl italic font-medium leading-[1.24] tracking-tight text-background sm:text-5xl lg:text-[3.25rem]">
                  <span className="block">&ldquo;Tranh Đông Hồ gà lợn nét tươi trong</span>
                  <span className="mt-1 block">Màu dân tộc sáng bừng trên giấy điệp&rdquo;</span>
                </blockquote>
              </div>

              <div className="flex flex-col gap-6 lg:col-span-4 lg:items-end">
                <BrandLogo
                  tone="reversed"
                  size="md"
                  subtitle="Song Hồ · Thuận Thành · Bắc Ninh"
                />
                <div className="w-full lg:max-w-xs">
                  <p className="editorial-eyebrow text-background/80 lg:text-right">
                    Mã lô QR đang công bố
                  </p>
                  <ul className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    {[
                      { code: 'DH-2026-001', title: 'Đám cưới chuột' },
                      { code: 'DH-2026-002', title: 'Lợn đàn' },
                      { code: 'DH-2026-003', title: 'Gà Đại Cát' },
                      { code: 'DH-2026-004', title: 'Lý ngư vọng nguyệt' },
                    ].map((item) => (
                      <li key={item.code}>
                        <Link
                          to={`/trace/${item.code}`}
                          className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-background/95 hover:border-hoe hover:text-hoe-light transition-colors"
                        >
                          <QrCode className="size-3.5 shrink-0 text-hoe" aria-hidden="true" />
                          <span className="min-w-0 truncate">
                            <strong translate="no" className="block font-mono text-[11px]">
                              {item.code}
                            </strong>
                            <span className="block truncate font-[family-name:var(--font-artwork)] text-[11.5px] font-semibold text-background/80">
                              {item.title}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-14 flex flex-col justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center">
              <nav
                aria-label="Điều hướng chân trang"
                className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-background/80"
              >
                {secondaryLinks.map((item) => (
                  <Link key={item.to} to={item.to} className="hover:text-hoe-light transition-colors">
                    {item.label}
                  </Link>
                ))}
              </nav>
              <p className="text-xs text-background/75">
                © 2026 vCraft Đông Hồ · Tinh hoa làng nghề, muôn phương lan toả
              </p>
            </div>
          </div>
        </footer>
      )}

      {isCartOpen && (
        <React.Suspense fallback={null}>
          <CartDrawer />
        </React.Suspense>
      )}
    </div>
  )
}
