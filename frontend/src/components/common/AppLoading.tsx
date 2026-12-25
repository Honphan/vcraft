import { BrandLogo } from './BrandLogo'

/** Màn hình chờ khi khôi phục phiên đăng nhập và tải trang đầu tiên. */
export function AppLoading() {
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
      <BrandLogo />
      <p className="text-sm text-muted-foreground">Đang tải…</p>
    </div>
  )
}
